import AxeBuilder from "@axe-core/playwright";
import { type BrowserContextOptions, type Page, expect, test } from "@playwright/test";
import { type ScanWhere, applyAllowlist } from "./a11y/allowlist";
import { type Workspace, demoWorkspace, emptyWorkspace, starterWorkspace } from "./a11y/workspace";

/**
 * Accessibility regression gate: axe-core on every in-scope page and state,
 * light and dark, desktop and phone. Any serious or critical violation fails
 * unless `a11y/allowlist.ts` lists it against a pending fix.
 *
 * App pages run on the auth-bypass server with their data served from
 * `a11y/workspace.ts`; signed-out pages (landing, auth) run on the auth-on
 * server from `playwright.config.ts`.
 */

const SIGNED_OUT_URL = process.env.PLAYWRIGHT_SIGNED_OUT_URL ?? "http://localhost:3100";
const signedOutAvailable =
  !process.env.PLAYWRIGHT_BASE_URL || !!process.env.PLAYWRIGHT_SIGNED_OUT_URL;

type Result = Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"][number];

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const FAILING_IMPACTS = new Set(["serious", "critical"]);

const VIEWPORTS: Record<ScanWhere["viewport"], BrowserContextOptions> = {
  desktop: { viewport: { width: 1350, height: 940 }, deviceScaleFactor: 1 },
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  },
};
const THEMES: ScanWhere["theme"][] = ["light", "dark"];
type Theme = ScanWhere["theme"];
const opposite = (t: Theme): Theme => (t === "light" ? "dark" : "light");
/**
 * Pages also scanned with Sifty's theme opposite to the OS scheme, so styles
 * keyed to `prefers-color-scheme` instead of `data-theme` can't slip through.
 */
const MISMATCH_TARGETS = new Set(["today", "inbox", "done", "settings", "decisions"]);

type Data = "demo" | "starter" | "empty" | "loading" | "error";

interface Target {
  id: string;
  path: string;
  /** Signed-out pages run on the auth-on server and get no data fixture. */
  signedOut?: boolean;
  data?: Data;
  board?: boolean;
  action?: (page: Page, viewport: ScanWhere["viewport"]) => Promise<void>;
}

const openCapture: Target["action"] = async (page, viewport) => {
  if (viewport === "mobile") await page.getByRole("button", { name: "Capture task" }).click();
  else await page.keyboard.press("c");
  await page.getByRole("dialog").waitFor();
};

const badSignIn: Target["action"] = async (page) => {
  await page.locator("#auth-email").fill("nobody@example.com");
  await page.locator("#auth-password").fill("wrong-password-123");
  await page.locator("form button[type=submit]").first().click();
  await page.locator("[role=alert]:not(:empty), [aria-invalid=true]").first().waitFor();
};

const SHEET_TASK = "{sheet-task}";

const app = (id: string, path: string, extra: Partial<Target> = {}): Target => ({
  id,
  path,
  data: "demo",
  ...extra,
});

const LISTS = ["today", "inbox", "focus", "waiting", "someday", "done"];

const TARGETS: Target[] = [
  ...[
    ["landing", "/"],
    ["pricing", "/pricing"],
    ["privacy", "/privacy"],
    ["terms", "/terms"],
    ["sign-in", "/sign-in"],
    ["sign-up", "/sign-up"],
    ["forgot-password", "/forgot-password"],
    ["sign-in-error-param", "/sign-in?error=invalid_token"],
    ["not-found", "/this-page-does-not-exist"],
  ].map(([id, path]) => ({ id: id!, path: path!, signedOut: true })),
  { id: "sign-in-error-submit", path: "/sign-in", signedOut: true, action: badSignIn },

  ...LISTS.map((p) => app(p, `/${p}`)),
  app("board-today", "/today", { board: true }),
  app("board-inbox", "/inbox", { board: true }),
  app("task-sheet", `/today?task=${SHEET_TASK}`),
  app("capture", "/today", { action: openCapture }),
  app("decisions", "/decisions"),
  app("memory", "/memory"),
  app("settings", "/settings"),
  app("settings-notifications", "/settings/notifications"),
  app("settings-billing", "/settings/billing"),

  app("today-loading", "/today", { data: "loading" }),
  app("board-loading", "/today", { data: "loading", board: true }),
  app("today-sync-error", "/today", { data: "error" }),
  app("settings-sync-error", "/settings", { data: "error" }),

  app("onboarding-inbox", "/inbox", { data: "starter" }),
  app("onboarding-today", "/today", { data: "starter" }),
  ...[...LISTS, "decisions", "memory"].map((p) => app(`empty-${p}`, `/${p}`, { data: "empty" })),
];

const workspaces: Partial<Record<"demo" | "starter" | "empty", Promise<Workspace>>> = {};
function workspace(kind: "demo" | "starter" | "empty"): Promise<Workspace> {
  workspaces[kind] ??=
    kind === "demo"
      ? demoWorkspace()
      : kind === "starter"
        ? starterWorkspace()
        : Promise.resolve(emptyWorkspace());
  return workspaces[kind]!;
}

const DATA_ROUTE = /\/api\/(tasks|labels|memories|decisions)(\?.*)?$/;

async function serveData(page: Page, data: Data): Promise<void> {
  await page.route(DATA_ROUTE, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    if (data === "loading") return; // never answered: the skeleton stays up
    if (data === "error") return route.fulfill({ status: 500, json: { error: "unavailable" } });
    const ws = await workspace(data);
    const kind = new URL(route.request().url()).pathname.split("/").pop() as
      | "tasks"
      | "labels"
      | "memories"
      | "decisions";
    return route.fulfill({ json: kind === "decisions" ? ws.decisions : { [kind]: ws[kind] } });
  });
}

/** Let entrance animations finish so contrast is measured on final colors. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    // Rows mount (and start fading in) a few frames after hydration, so wait
    // for a quiet stretch (~0.5 s) rather than the animations running right now.
    let quiet = 0;
    for (let i = 0; i < 300 && quiet < 30; i++) {
      const running = document
        .getAnimations()
        .filter(
          (a) =>
            (a.playState === "running" || a.pending) &&
            a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
        );
      if (running.length) {
        quiet = 0;
        await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
      } else {
        quiet++;
      }
      await frame();
    }
  });
}

function describeViolation(v: Result): string {
  const nodes = v.nodes
    .slice(0, 5)
    .map(
      (n) =>
        `    - ${n.target.join(" ")}\n      ${n.html.slice(0, 200)}\n      ${n.failureSummary?.split("\n").join("\n      ")}`,
    )
    .join("\n");
  return `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node${v.nodes.length === 1 ? "" : "s"})\n  ${v.helpUrl}\n${nodes}`;
}

for (const target of TARGETS) {
  const schemes: Array<{ theme: Theme; os: Theme }> = THEMES.flatMap((theme) =>
    MISMATCH_TARGETS.has(target.id)
      ? [
          { theme, os: theme },
          { theme, os: opposite(theme) },
        ]
      : [{ theme, os: theme }],
  );
  for (const { theme, os } of schemes) {
    for (const viewport of Object.keys(VIEWPORTS) as ScanWhere["viewport"][]) {
      const label = os === theme ? theme : `${theme} on ${os} OS`;
      test(`a11y: ${target.id} (${label}, ${viewport})`, async ({ browser, baseURL }) => {
        test.skip(target.signedOut === true && !signedOutAvailable, "no signed-out server");
        const where: ScanWhere = { target: target.id, theme, viewport };
        const context = await browser.newContext({
          ...VIEWPORTS[viewport],
          colorScheme: os,
          baseURL: target.signedOut ? SIGNED_OUT_URL : baseURL,
        });
        await context.addInitScript(
          ({ theme, board }) => {
            localStorage.setItem("sifty.theme", theme);
            if (board) {
              localStorage.setItem(
                "sifty-store-v1",
                JSON.stringify({ state: { viewMode: "board" }, version: 5 }),
              );
            }
          },
          { theme, board: !!target.board },
        );
        const page = await context.newPage();
        try {
          let path = target.path;
          if (target.data) {
            await serveData(page, target.data);
            if (path.includes(SHEET_TASK)) {
              const { tasks } = await workspace("demo");
              const rich = tasks.find((t) => t.agentBrief) ?? tasks.find((t) => t.subtasks.length);
              path = path.replace(SHEET_TASK, (rich ?? tasks[0]!).id);
            }
          }

          if (target.data === "loading") {
            await page.goto(path, { waitUntil: "load" });
            await page.locator("html[data-app-ready='1']").waitFor({ state: "attached" });
          } else {
            await page.goto(path, { waitUntil: "networkidle" });
            if (!target.signedOut) {
              await page.locator("html[data-app-ready='1']").waitFor({ state: "attached" });
            }
          }
          if (path.includes("?task=")) await page.getByTestId("task-detail-body").waitFor();
          if (target.data === "error")
            await page
              .getByText(/can.t reach sifty/i)
              .first()
              .waitFor();
          await target.action?.(page, viewport);
          await settle(page);

          // A redirect (e.g. the signed-out server bypassing auth into the app)
          // would scan the wrong page and pass.
          expect(new URL(page.url()).pathname, "no redirect").toBe(
            new URL(path, "http://x").pathname,
          );
          expect(
            await page.evaluate(() => document.documentElement.dataset.theme ?? null),
            "theme applied",
          ).toBe(theme);

          const { violations } = await new AxeBuilder({ page })
            .withTags(TAGS)
            .exclude("nextjs-portal")
            .analyze();
          const severe = violations.filter((v) => FAILING_IMPACTS.has(v.impact ?? ""));
          const { blocking, used, over, stale } = applyAllowlist(severe, where);
          for (const [e, nodes] of used) {
            test.info().annotations.push({
              type: "allowlisted",
              description: `${e.rule} x${nodes} pending ${e.task}: ${e.reason}`,
            });
          }
          for (const e of stale) {
            test.info().annotations.push({
              type: "stale allowlist entry",
              description: `${e.rule} (${e.task}: ${e.reason}) matched nothing here`,
            });
          }

          if (blocking.length) {
            await test.info().attach("axe-violations.json", {
              body: JSON.stringify(blocking, null, 2),
              contentType: "application/json",
            });
          }
          const ceilings = over.map(
            (e) =>
              `${e.rule} (${e.task}) matched ${used.get(e)} nodes, over its maxNodes of ${e.maxNodes}: all of them block`,
          );
          expect(
            [...ceilings, ...blocking.map(describeViolation)],
            `serious/critical axe violations on ${page.url()} (see tests/e2e/a11y/allowlist.ts)`,
          ).toEqual([]);
        } finally {
          await context.close();
        }
      });
    }
  }
}
