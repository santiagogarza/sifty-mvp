import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Workspace, demoWorkspace } from "./a11y/workspace";
import { gotoApp } from "./helpers";

/**
 * Styles that only a browser can check: jsdom applies no CSS, so the unit
 * suite passes with any of these removed, yet each one is visible to users.
 */

const DATA_ROUTE = /\/api\/(tasks|labels|memories|decisions)(\?.*)?$/;

let workspace: Promise<Workspace> | undefined;
async function guardWorkspace(): Promise<Workspace> {
  const ws = await demoWorkspace();
  const template = ws.tasks.find((t) => t.lifecycle !== "done") ?? ws.tasks[0]!;
  const extra = [
    {
      ...template,
      id: "task_guarddone",
      title: "Guard done task",
      lifecycle: "done" as const,
      recurrence: null,
      completedAt: new Date().toISOString(),
    },
    {
      ...template,
      id: "task_guardunsure",
      title: "Guard unsure task",
      lifecycle: "inbox" as const,
      aiStatus: "ready" as const,
      confidence: 0.4,
      rationale: "Not sure whether this is personal or work.",
      recurrence: null,
      labelIds: ws.labels.slice(0, 1).map((l) => l.id),
    },
  ];
  return { ...ws, tasks: [...ws.tasks, ...extra] };
}

async function serveWorkspace(page: Page) {
  await page.route(DATA_ROUTE, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    workspace ??= guardWorkspace();
    const ws = await workspace;
    const kind = new URL(route.request().url()).pathname.split("/").pop() as
      | "tasks"
      | "labels"
      | "memories"
      | "decisions";
    return route.fulfill({ json: kind === "decisions" ? ws.decisions : { [kind]: ws[kind] } });
  });
}

function saveMode(page: Page, viewMode: "list" | "board") {
  return page.addInitScript((mode) => {
    localStorage.setItem(
      "sifty-store-v1",
      JSON.stringify({ state: { viewMode: mode }, version: 5 }),
    );
  }, viewMode);
}

/**
 * The name Chrome itself computes. Playwright's own name computation keeps
 * display:none text under an aria-labelledby target, which Chrome drops.
 */
async function chromeAccessibleName(page: Page, el: Locator): Promise<string> {
  await el.evaluate((node) => node.setAttribute("data-name-probe", ""));
  const cdp = await page.context().newCDPSession(page);
  try {
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "[data-name-probe]",
    });
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", {
      nodeId,
      fetchRelatives: false,
    });
    return String(nodes[0]?.name?.value ?? "");
  } finally {
    await el.evaluate((node) => node.removeAttribute("data-name-probe"));
    await cdp.detach();
  }
}

test.use({ viewport: { width: 1280, height: 800 } });

test.describe("first paint follows the saved view, before any JS runs", () => {
  for (const { saved, path, shows } of [
    { saved: "board", path: "/inbox", shows: "board" },
    { saved: "list", path: "/inbox", shows: "list" },
    { saved: "board", path: "/inbox?view=list", shows: "list" },
    { saved: "list", path: "/inbox?view=board", shows: "board" },
  ] as const) {
    test(`saved ${saved}, ${path}: ${shows} header, skeleton and pressed toggle`, async ({
      page,
    }) => {
      await saveMode(page, saved);
      await page.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort());
      await page.goto(path);

      const board = shows === "board";
      await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible({
        visible: board,
      });
      await expect(page.locator('[data-skeleton="column"]').first()).toBeVisible({
        visible: board,
      });
      await expect(page.getByTestId("task-skeleton")).toBeVisible({ visible: !board });

      const pressed = page.getByRole("button", { name: board ? "Board view" : "List view" });
      const other = page.getByRole("button", { name: board ? "List view" : "Board view" });
      const shadow = (b: typeof pressed) => b.evaluate((el) => getComputedStyle(el).boxShadow);
      expect(await shadow(pressed)).toContain("inset");
      expect(await shadow(other)).toBe("none");
    });
  }
});

test("the board's snap padding matches its gutter, so snapping keeps the first column aligned", async ({
  page,
}) => {
  await saveMode(page, "board");
  await serveWorkspace(page);
  await gotoApp(page, "/inbox");
  const scroller = page.getByRole("region", { name: "Inbox column" }).locator("xpath=..");
  const { pad, snap } = await scroller.evaluate((el) => {
    const s = getComputedStyle(el);
    return { pad: s.paddingLeft, snap: s.scrollPaddingLeft };
  });
  expect(snap).toBe(pad);
  expect(pad).toBe("32px");
});

test("a done row shows its filled circle with the check on top", async ({ page }) => {
  await saveMode(page, "list");
  await serveWorkspace(page);
  await gotoApp(page, "/done");
  const row = page.getByRole("option").filter({ hasText: "Guard done task" });
  const button = row.getByRole("button", { name: /as not done$/ });
  const { fill, checkPosition } = await button.evaluate((el) => ({
    fill: getComputedStyle(el, "::before").backgroundColor,
    checkPosition: getComputedStyle(el.querySelector("svg")!).position,
  }));
  expect(fill).not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
  expect(checkPosition).not.toBe("static");
});

test("the confidence pill draws one focus ring, behind its text", async ({ page }) => {
  await saveMode(page, "list");
  await serveWorkspace(page);
  await gotoApp(page, "/inbox");

  const rowPill = page
    .getByRole("option")
    .filter({ hasText: "Guard unsure task" })
    .getByTestId("confidence-pill");
  expect(await rowPill.evaluate((el) => getComputedStyle(el, "::before").zIndex)).toBe("-10");

  expect(await rowPill.evaluate((el) => getComputedStyle(el, "::before").boxShadow)).not.toContain(
    "0px 0px 0px 2px",
  );

  await page.getByRole("option").filter({ hasText: "Guard unsure task" }).click();
  const sheetPill = page.getByRole("dialog").getByTestId("confidence-pill");
  await expect(sheetPill).toBeVisible();
  await page.keyboard.press("Tab");
  await sheetPill.focus();
  const { outline, ring } = await sheetPill.evaluate((el) => ({
    outline: getComputedStyle(el).outlineStyle,
    ring: getComputedStyle(el, "::before").boxShadow,
  }));
  expect(outline).toBe("none");
  expect(ring).toContain("0px 0px 0px 2px");
});

test.describe("a row's name holds what it shows at each width", () => {
  for (const { width, height, phone } of [
    { width: 1280, height: 800, phone: false },
    { width: 390, height: 844, phone: true },
  ]) {
    test(`${phone ? "phone" : "desktop"}: labels are in the name only where they are on screen`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await saveMode(page, "list");
      await serveWorkspace(page);
      await gotoApp(page, "/inbox");
      const label = (await guardWorkspace()).labels[0]!.name;
      const row = page.getByRole("option").filter({ hasText: "Guard unsure task" });
      await expect(row).toBeVisible();
      const name = await chromeAccessibleName(page, row);
      expect(name).toMatch(/^Priority: \S+.* Guard unsure task Unsure/);
      if (phone) expect(name).not.toMatch(new RegExp(`\\b${label}\\b`));
      else expect(name).toMatch(new RegExp(`Unsure.* ${label}`));
    });
  }
});
