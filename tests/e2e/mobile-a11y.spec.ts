import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page, expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

/**
 * Mobile accessibility guardrails, run with touch emulation (iPhone 13
 * metrics, coarse pointer) by the `mobile` Playwright project.
 *
 * - every visible control offers a 44×44 px touch target
 * - text fields render at 16px or more, so iOS Safari doesn't zoom on focus
 * - no horizontal overflow from 320px to 430px wide
 * - with the on-screen keyboard up, the focused field and its submit button
 *   stay visible and uncovered
 * - axe finds no WCAG 2.2 A/AA violations
 *
 * The keyboard is simulated the way `interactive-widget=resizes-content`
 * models it: the viewport loses the keyboard's height while a field is
 * focused.
 */

const PORTRAIT = { width: 390, height: 844 };
/** iOS keyboard height at 390pt wide, suggestion bar included. */
const KEYBOARD = 346;

const APP_ROUTES = [
  "/today",
  "/inbox",
  "/focus",
  "/waiting",
  "/someday",
  "/done",
  "/decisions",
  "/memory",
  "/settings",
  "/settings/billing",
  "/settings/notifications",
  "/redeem",
];
const PUBLIC_ROUTES = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/pricing",
  "/privacy",
  "/terms",
];

/**
 * Known, deferred axe findings (listed in the mobile QA PR):
 * - nested-interactive: task rows (listbox options) and board cards (dnd-kit
 *   role="button") contain their own buttons (complete, confidence). Fixing
 *   it means a grid pattern or moving row actions out, which is a design
 *   change rather than a QA fix.
 */
const DEFERRED_AXE_RULES = ["nested-interactive"];

/** Content that loads after hydration; measuring before it appears proves nothing. */
const ROUTE_READY: Record<string, string> = {
  "/memory": "textarea[aria-label='Memory']",
  "/settings/notifications": "main select",
};

/** Records made through the API; removed after each test so other specs' lists stay theirs. */
const createdTaskIds: string[] = [];
const createdMemoryIds: string[] = [];

test.afterEach(async ({ page }) => {
  for (const id of createdTaskIds.splice(0)) await page.request.delete(`/api/tasks/${id}`);
  for (const id of createdMemoryIds.splice(0)) await page.request.delete(`/api/memories/${id}`);
});

async function open(page: Page, path: string) {
  // The Memory list is empty on a fresh server, so its rows would go unmeasured.
  if (path === "/memory") await seedMemory(page);
  if (APP_ROUTES.includes(path)) await gotoApp(page, path);
  else await page.goto(path, { waitUntil: "networkidle" });
  const ready = ROUTE_READY[path];
  if (ready) await expect(page.locator(ready).first()).toBeVisible({ timeout: 30_000 });
  // The dev-only Next.js overlay button is not part of the product.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("nextjs-portal")) el.remove();
  });
}

async function seedTask(page: Page, title: string) {
  await gotoApp(page, "/inbox");
  await page.keyboard.press("c");
  await page.getByPlaceholder("What do you need to do?").fill(title);
  await page.keyboard.press("ControlOrMeta+Enter");
  // A capture opens the new task's sheet; close it before going on.
  const dialog = page.getByRole("dialog");
  await expect(page).toHaveURL(/[?&]task=/, { timeout: 30_000 });
  await expect(page.getByTestId("task-detail-body")).toBeVisible();
  // On a cold dev server the sheet can still be settling when Escape lands.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole("option", { name: new RegExp(title) })).toBeVisible();
  const res = await page.request.get("/api/tasks");
  const { tasks } = (await res.json()) as { tasks: Array<{ id: string; title: string }> };
  const created = tasks.find((t) => t.title === title);
  if (created) createdTaskIds.push(created.id);
}

/** A memory long enough to wrap onto several lines in a phone-width row. */
const LONG_MEMORY =
  "Prefers short written updates over meetings, and wants anything touching the quarterly budget flagged before Friday.";

async function seedMemory(page: Page) {
  const res = await page.request.post("/api/memories", { data: { text: LONG_MEMORY } });
  expect(res.status()).toBe(201);
  const { memory } = (await res.json()) as { memory: { id: string } };
  createdMemoryIds.push(memory.id);
}

async function openTask(page: Page, title: string) {
  await page.getByRole("option", { name: new RegExp(title) }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible({ timeout: 30_000 });
  // Let the slide-in finish before measuring.
  await page.waitForTimeout(400);
  return sheet;
}

/**
 * Visible controls whose touch target (box plus any absolutely positioned
 * ::before/::after hit area) is under 44×44. Links inside running text are
 * exempt (WCAG 2.5.5 inline exception).
 */
async function smallTargets(page: Page, scope = "body") {
  return page.evaluate((scopeSel) => {
    const root = document.querySelector(scopeSel) ?? document.body;
    const sel =
      'a[href], button, input:not([type="hidden"]):not([type="range"]), select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [role="tab"]';
    const out: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") continue;
      // Visually hidden until focused (skip links).
      if (r.width <= 1 && r.height <= 1) continue;
      if (Number(cs.opacity) === 0 || el.closest("[inert]")) continue;
      if (el.closest("[aria-hidden='true']") && !el.closest("[role='dialog']")) continue;
      if (el.tagName === "A" && cs.display === "inline") {
        const own = (el.textContent ?? "").trim().length;
        const around = (el.parentElement?.textContent ?? "").trim().length;
        if (around > own + 8) continue;
      }
      let { left, top, right, bottom } = r;
      for (const pseudo of ["::before", "::after"]) {
        const ps = getComputedStyle(el, pseudo);
        if (ps.content === "none" || ps.position !== "absolute") continue;
        const px = (v: string) => (v.endsWith("px") ? Number.parseFloat(v) : 0);
        left = Math.min(left, r.left + px(ps.left));
        top = Math.min(top, r.top + px(ps.top));
        right = Math.max(right, r.right - px(ps.right));
        bottom = Math.max(bottom, r.bottom - px(ps.bottom));
      }
      const w = Math.round(right - left);
      const h = Math.round(bottom - top);
      if (w < 44 || h < 44) {
        const name =
          el.getAttribute("aria-label") ||
          (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40) ||
          el.getAttribute("placeholder") ||
          el.tagName.toLowerCase();
        out.push(`${el.tagName.toLowerCase()} "${name}" ${w}x${h}`);
      }
    }
    return out;
  }, scope);
}

async function smallFonts(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLInputElement>("input, textarea, select")]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .filter((el) => !["checkbox", "radio", "range", "hidden"].includes(el.type))
      .map((el) => ({
        name: el.getAttribute("aria-label") || el.placeholder || el.id || el.tagName,
        size: Number.parseFloat(getComputedStyle(el).fontSize),
      }))
      .filter((f) => f.size < 16)
      .map((f) => `${f.name} ${f.size}px`),
  );
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** Asserts the element is inside the visible viewport and nothing is drawn over its center. */
async function expectVisibleAndUncovered(page: Page, locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, "element has a box").not.toBeNull();
  if (!box || !viewport) return;
  expect(box.y, "top edge inside the viewport").toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, "bottom edge above the keyboard").toBeLessThanOrEqual(viewport.height);
  const coveredBy = await locator.evaluate((el) => {
    // The Next.js dev indicator is not part of the app.
    for (const portal of document.querySelectorAll("nextjs-portal")) portal.remove();
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (hit && (hit === el || el.contains(hit) || hit.contains(el))) return null;
    return hit
      ? `${hit.tagName.toLowerCase()} "${hit.textContent?.trim().slice(0, 40)}"`
      : "nothing";
  });
  expect(coveredBy, "nothing covers the element").toBeNull();
}

/** Lets entrance animations finish so axe measures settled colors, not a fade-in. */
async function settleAnimations(page: Page) {
  // Rows synced in from parallel tests fade in mid-scan; axe would measure
  // their contrast at partial opacity.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

/** Opens the simulated keyboard: the viewport loses its height while a field is focused. */
async function openKeyboard(page: Page) {
  await page.setViewportSize({ width: PORTRAIT.width, height: PORTRAIT.height - KEYBOARD });
  // ViewportSync reacts on the next frame and re-checks after the keyboard settles.
  await page.waitForTimeout(450);
}

test.use({ viewport: PORTRAIT });

test.describe("touch targets and input sizing", () => {
  for (const path of [...APP_ROUTES, ...PUBLIC_ROUTES]) {
    test(`${path} offers 44px targets and 16px fields`, async ({ page }) => {
      await open(page, path);
      expect(await smallTargets(page)).toEqual([]);
      expect(await smallFonts(page)).toEqual([]);
    });
  }

  test("the board view offers 44px targets and passes axe", async ({ page }) => {
    // A ready task with no pills or due date makes the shortest card.
    const title = `Plain card ${Date.now()}`;
    const created = await page.request.post("/api/tasks", {
      data: { sourceText: title, aiStatus: "ready" },
    });
    expect(created.status()).toBe(201);
    const { task } = (await created.json()) as { task: { id: string } };
    createdTaskIds.push(task.id);
    await open(page, "/inbox");
    await expect(page.getByRole("option", { name: new RegExp(title) })).toBeVisible();
    const boardToggle = page.getByRole("button", { name: "Board view" });
    await boardToggle.click();
    await expect(boardToggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: new RegExp(title) })).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    await settleAnimations(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .disableRules(DEFERRED_AXE_RULES)
      .analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  test("memory rows show every line of a long memory and keep 44px actions", async ({ page }) => {
    await open(page, "/memory");
    const rows = page.getByRole("textbox", { name: "Memory", exact: true });
    await expect(rows.first()).toBeVisible();
    const clipped = await rows.evaluateAll((els) =>
      els
        .filter((el) => el.scrollHeight > el.clientHeight + 1)
        .map((el) => `${el.clientHeight}<${el.scrollHeight}`),
    );
    expect(clipped).toEqual([]);
    expect(await smallTargets(page)).toEqual([]);
    for (const name of ["Pin", "Delete memory"]) {
      const box = await page.getByRole("button", { name, exact: true }).first().boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("memory rows refit after rotating to portrait", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, "/memory");
    await expect(page.getByRole("textbox", { name: "Memory", exact: true }).first()).toBeVisible();
    await page.setViewportSize(PORTRAIT);
    await page.waitForTimeout(300);
    const clipped = await page
      .getByRole("textbox", { name: "Memory", exact: true })
      .evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 1).length);
    expect(clipped).toBe(0);
  });

  test("a decision card's answer field keeps a touch-sized height", async ({ page }) => {
    // Mocked: a real decision on the shared bypass user would change what
    // the decisions spec sees in its own inbox.
    const now = new Date().toISOString();
    await page.route("**/api/decisions", (route) =>
      route.request().method() === "GET"
        ? route.fulfill({
            json: {
              decisions: [
                {
                  id: "dec_mobile_a11y",
                  kind: "clarifying_question",
                  status: "open",
                  taskId: "task_mobile_a11y",
                  payload: {
                    kind: "clarifying_question",
                    question: "What outcome would mark this as done?",
                    options: ["A decision", "Something sent", "Something built"],
                    siftId: "sift_mobile_a11y",
                    confidence: 0.4,
                  },
                  answer: null,
                  resumeToken: "decision:dec_mobile_a11y",
                  createdAt: now,
                  updatedAt: now,
                  resolvedAt: null,
                  expiresAt: now,
                },
              ],
              tasks: [
                {
                  id: "task_mobile_a11y",
                  title: "Taxes",
                  sourceText: "Taxes",
                  lifecycle: "inbox",
                },
              ],
              count: 1,
            },
          })
        : route.continue(),
    );
    await open(page, "/decisions");
    const answer = page.getByPlaceholder(/answer…/).first();
    await expect(answer).toBeVisible();
    const box = await answer.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(await smallTargets(page)).toEqual([]);
  });

  test("a subtask's remove button is visible without hover on touch", async ({ page }) => {
    const title = `Subtask remove ${Date.now()}`;
    const created = await page.request.post("/api/tasks", {
      data: {
        sourceText: title,
        aiStatus: "ready",
        subtasks: [{ id: "st-1", title: "Only step", done: false, order: 0 }],
        editedFields: ["subtasks"],
      },
    });
    expect(created.status()).toBe(201);
    const { task } = (await created.json()) as { task: { id: string } };
    createdTaskIds.push(task.id);
    await open(page, "/inbox");
    const sheet = await openTask(page, title);
    const remove = sheet.getByRole("button", { name: "Remove subtask" }).first();
    await expect(remove).toBeVisible();
    await expect(remove).toHaveCSS("opacity", "1");
  });

  test("capture, palette, task sheet and shortcuts overlays", async ({ page }) => {
    const title = `Mobile targets ${Date.now()}`;
    await seedTask(page, title);

    await page.getByRole("button", { name: "Capture task" }).last().click();
    await expect(page.getByPlaceholder("What do you need to do?")).toBeVisible();
    expect(await smallTargets(page, "[role='dialog']")).toEqual([]);
    expect(await smallFonts(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Open command palette" }).click();
    await expect(page.getByPlaceholder("Search or run a command…")).toBeVisible();
    expect(await smallTargets(page, "[role='dialog']")).toEqual([]);
    expect(await smallFonts(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await openTask(page, title);
    expect(await smallTargets(page, "[role='dialog']")).toEqual([]);
    expect(await smallFonts(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.keyboard.press("?");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await smallTargets(page, "[role='dialog']")).toEqual([]);
  });
});

test.describe("no horizontal overflow", () => {
  test.describe.configure({ timeout: 240_000 });

  test("notification selects stay inside a 320px screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, "/settings/notifications");
    const rights = await page
      .locator("main select")
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().right)));
    expect(rights.length).toBeGreaterThan(0);
    for (const right of rights) expect(right).toBeLessThanOrEqual(320);
  });

  for (const width of [320, 375, 390, 430]) {
    test(`every screen fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      for (const path of [...APP_ROUTES, ...PUBLIC_ROUTES]) {
        await open(page, path);
        expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      }
    });
  }

  test("landscape phones keep every screen within the width", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    for (const path of [...APP_ROUTES, ...PUBLIC_ROUTES]) {
      await open(page, path);
      expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("landscape phone, which gets the sidebar layout", () => {
  test.describe.configure({ timeout: 240_000 });
  test.use({ viewport: { width: 844, height: 390 } });

  for (const theme of ["dark", "light"] as const) {
    test(`app screens keep 44px targets and pass axe (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("sifty.theme", t), theme);
      const failures: string[] = [];
      for (const path of APP_ROUTES) {
        await open(page, path);
        for (const target of await smallTargets(page)) failures.push(`${path} target ${target}`);
        await settleAnimations(page);
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .disableRules(DEFERRED_AXE_RULES)
          .analyze();
        for (const v of violations) {
          // The Capture button's visible "C" is a shortcut hint (exposed as
          // aria-keyshortcuts), not part of its label.
          const nodes = v.nodes.filter(
            (n) =>
              !(v.id === "label-content-name-mismatch" && n.html.includes('aria-keyshortcuts="c"')),
          );
          if (nodes.length) {
            failures.push(`${path} ${v.id}: ${nodes.map((n) => n.target.join(" ")).join(", ")}`);
          }
        }
      }
      expect(failures).toEqual([]);
    });
  }
});

test.describe("on-screen keyboard", () => {
  test("capture: the field and Capture button stay above the keyboard", async ({ page }) => {
    await gotoApp(page, "/inbox");
    await page.getByRole("button", { name: "Capture task" }).last().click();
    const field = page.getByPlaceholder("What do you need to do?");
    await field.fill("Book the car service before the long weekend");
    await openKeyboard(page);

    await expectVisibleAndUncovered(page, field);
    await expectVisibleAndUncovered(page, page.getByRole("button", { name: /^Capture/ }).last());
    await expect(page.locator("nav[aria-label='Primary']")).toBeHidden();
  });

  test("task sheet: a field low in the sheet scrolls into view above the keyboard", async ({
    page,
  }) => {
    const title = `Keyboard sheet ${Date.now()}`;
    await seedTask(page, title);
    const sheet = await openTask(page, title);
    const subtask = sheet.getByPlaceholder("Add a subtask");
    await subtask.focus();
    await openKeyboard(page);

    await expectVisibleAndUncovered(page, subtask);
    await expect(page.locator("nav[aria-label='Primary']")).toBeHidden();
  });

  test("memory: the new-memory field and Add button stay visible", async ({ page }) => {
    await gotoApp(page, "/memory");
    const field = page.getByRole("textbox", { name: "New memory" });
    await field.fill("I prefer meetings after 10am");
    await openKeyboard(page);

    await expectVisibleAndUncovered(page, field);
    await expectVisibleAndUncovered(page, page.getByRole("button", { name: "Add memory" }));
  });

  test("sign-in: the password field and Sign in button stay visible", async ({ page }) => {
    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill("someone@example.com");
    const password = page.getByLabel("Password");
    await password.focus();
    await openKeyboard(page);

    await expectVisibleAndUncovered(page, password);
    await expectVisibleAndUncovered(
      page,
      page.getByRole("button", { name: "Sign in", exact: true }),
    );
  });

  test("a focused field never sits under the bottom navigation", async ({ page }) => {
    await open(page, "/settings/notifications");
    const nav = page.locator("nav[aria-label='Primary']");
    await expect(nav).toBeVisible();
    const fields = page.locator("main input:visible, main select:visible, main textarea:visible");
    const field = fields.last();
    await field.focus();
    await page.waitForTimeout(400);
    const navTop = (await nav.boundingBox())?.y ?? Number.POSITIVE_INFINITY;
    const box = await field.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(navTop);
  });

  test("rotating with the keyboard up keeps the nav hidden until the keyboard closes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoApp(page, "/memory");
    const nav = page.locator("nav[aria-label='Primary']");
    await page.getByRole("textbox", { name: "New memory" }).focus();
    await page.setViewportSize({ width: 375, height: 407 });
    await page.waitForTimeout(450);
    await expect(nav).toBeHidden();

    await page.setViewportSize({ width: 667, height: 175 });
    await page.waitForTimeout(450);
    await expect(page.locator("html")).toHaveAttribute("data-keyboard", "open");
    await expect(nav).toBeHidden();

    await page.setViewportSize({ width: 667, height: 375 });
    await page.waitForTimeout(450);
    await expect(page.locator("html")).not.toHaveAttribute("data-keyboard", "open");
    await expect(nav).toBeVisible();
  });

  test("a keyboard that opens after a rotation closes normally", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoApp(page, "/memory");
    const nav = page.locator("nav[aria-label='Primary']");
    await page.getByRole("textbox", { name: "New memory" }).focus();
    await page.setViewportSize({ width: 375, height: 407 });
    await page.waitForTimeout(450);
    await expect(nav).toBeHidden();

    // The first frame after the rotation has no keyboard in it.
    await page.setViewportSize({ width: 667, height: 375 });
    await page.waitForTimeout(450);
    await page.setViewportSize({ width: 667, height: 175 });
    await page.waitForTimeout(450);
    await expect(nav).toBeHidden();

    await page.setViewportSize({ width: 667, height: 375 });
    await expect(page.locator("html")).not.toHaveAttribute("data-keyboard", "open");
    await expect(nav).toBeVisible();
  });
});

test.describe("axe at a mobile viewport", () => {
  test.describe.configure({ timeout: 240_000 });
  for (const theme of ["dark", "light"] as const) {
    test(`app and public screens pass WCAG A/AA (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("sifty.theme", t), theme);
      const failures: string[] = [];
      for (const path of [...APP_ROUTES, ...PUBLIC_ROUTES]) {
        await open(page, path);
        await settleAnimations(page);
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .disableRules(DEFERRED_AXE_RULES)
          .analyze();
        for (const v of violations) {
          failures.push(`${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
        }
      }
      expect(failures).toEqual([]);
    });

    test(`overlays pass WCAG A/AA (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("sifty.theme", t), theme);
      const title = `Axe overlay ${Date.now()}`;
      await seedTask(page, title);
      const failures: string[] = [];
      const check = async (label: string) => {
        await settleAnimations(page);
        const { violations } = await new AxeBuilder({ page })
          .include("[role='dialog']")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .disableRules(DEFERRED_AXE_RULES)
          .analyze();
        for (const v of violations) {
          failures.push(`${label} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
        }
      };

      await page.getByRole("button", { name: "Capture task" }).last().click();
      await expect(page.getByPlaceholder("What do you need to do?")).toBeVisible();
      await check("capture");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Open command palette" }).click();
      await expect(page.getByPlaceholder("Search or run a command…")).toBeVisible();
      await check("palette");
      await page.keyboard.press("Escape");

      await openTask(page, title);
      await check("task sheet");
      await page.keyboard.press("Escape");

      await page.keyboard.press("?");
      await expect(page.getByRole("dialog")).toBeVisible();
      await check("shortcuts");

      expect(failures).toEqual([]);
    });
  }
});
