import { type Page, expect, test } from "@playwright/test";
import { type Workspace, demoWorkspace } from "./a11y/workspace";
import { gotoApp } from "./helpers";

/**
 * The Done column's "+N more completed" link leaves the board for the full
 * Done list. Browser Back must land where the user was: the window's scroll
 * comes back on its own, so the board has to bring back its own sideways
 * scroll instead of jumping to the page's column (blank screen at 1280).
 */

const DATA_ROUTE = /\/api\/(tasks|labels|memories|decisions)(\?.*)?$/;

let workspace: Promise<Workspace> | undefined;
async function longDoneWorkspace(): Promise<Workspace> {
  const ws = await demoWorkspace();
  const template = ws.tasks.find((t) => t.lifecycle !== "done") ?? ws.tasks[0]!;
  const done = Array.from({ length: 30 }, (_, i) => ({
    ...template,
    id: `task_backdone${i}`,
    title: `Finished thing ${i + 1}`,
    lifecycle: "done" as const,
    recurrence: null,
  }));
  return { ...ws, tasks: [...ws.tasks.filter((t) => t.lifecycle !== "done"), ...done] };
}

/** Board mode, served a workspace whose Done column overflows into the link. */
async function openBoardWithLongDone(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sifty-store-v1",
      JSON.stringify({ state: { viewMode: "board" }, version: 5 }),
    );
  });
  await page.route(DATA_ROUTE, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    workspace ??= longDoneWorkspace();
    const ws = await workspace;
    const kind = new URL(route.request().url()).pathname.split("/").pop() as
      | "tasks"
      | "labels"
      | "memories"
      | "decisions";
    return route.fulfill({ json: kind === "decisions" ? ws.decisions : { [kind]: ws[kind] } });
  });
}

test.use({ viewport: { width: 1280, height: 800 } });

/** Longer than the board's spotlight (scroll plus outline), so a late spotlight would show. */
const AFTER_SPOTLIGHT_MS = 2000;

const scrollLeft = (page: Page) =>
  page.locator("[data-board-scroller]").evaluate((el) => Math.round(el.scrollLeft));

/** From the board on `path`, scroll to Done and follow its "+N more completed" link. */
async function followDoneLink(page: Page, path: string): Promise<number> {
  await gotoApp(page, path);
  const more = page.getByRole("link", { name: /more completed/ });
  await more.scrollIntoViewIfNeeded();
  await expect(more).toBeInViewport();
  const left = await scrollLeft(page);
  expect(left).toBeGreaterThan(0);
  await more.click();
  await expect(page).toHaveURL(/\/done\?view=list$/);
  await expect(page.getByRole("listbox", { name: "Tasks" })).toBeVisible();
  return left;
}

for (const path of ["/inbox", "/today"]) {
  test(`Back from the full Done list returns to the board where it was (${path})`, async ({
    page,
  }) => {
    await openBoardWithLongDone(page);
    const left = await followDoneLink(page, path);

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect.poll(() => scrollLeft(page)).toBe(left);
    await page.waitForTimeout(AFTER_SPOTLIGHT_MS);
    expect(await scrollLeft(page)).toBe(left);
    await expect(page.getByRole("link", { name: /more completed/ })).toBeInViewport();
  });
}

test("Forward then Back still returns to where the board was", async ({ page }) => {
  await openBoardWithLongDone(page);
  const left = await followDoneLink(page, "/inbox");
  await page.goBack();
  await expect.poll(() => scrollLeft(page)).toBe(left);
  await page.goForward();
  await expect(page).toHaveURL(/\/done\?view=list$/);
  await page.goBack();
  await expect.poll(() => scrollLeft(page)).toBe(left);
});

test("a later return lands where the board was left, not where the link was clicked", async ({
  page,
}) => {
  await openBoardWithLongDone(page);
  await followDoneLink(page, "/inbox");
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);

  // Scroll back to the Inbox column, leave through the sidebar, come back.
  await page.locator("[data-board-scroller]").evaluate((el) => el.scrollTo({ left: 0 }));
  await expect.poll(() => scrollLeft(page)).toBe(0);
  await page.waitForTimeout(400);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Today/ })
    .click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.waitForTimeout(AFTER_SPOTLIGHT_MS);
  expect(await scrollLeft(page)).toBe(0);
  await expect(page.getByRole("region", { name: "Inbox column" })).toBeInViewport();

  await page.reload();
  await expect(page.getByRole("region", { name: "Inbox column" })).toBeVisible();
  await page.waitForTimeout(AFTER_SPOTLIGHT_MS);
  expect(await scrollLeft(page)).toBe(0);
});

/** Leave through the sidebar to Today, then come back with Back. */
async function sidebarTodayAndBack(page: Page) {
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Today/ })
    .click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.waitForTimeout(AFTER_SPOTLIGHT_MS);
}

test("opening and closing a card's sheet keeps the saved position", async ({ page }) => {
  await openBoardWithLongDone(page);
  const left = await followDoneLink(page, "/inbox");
  await page.goBack();
  await expect.poll(() => scrollLeft(page)).toBe(left);
  const savedLeft = () => page.evaluate(() => history.state?.siftyBoardScrollLeft);
  // No save may still be pending when the sheet opens, or a late one rewrites the key.
  await expect.poll(savedLeft).toBe(left);
  await page.waitForTimeout(400);

  await page
    .getByRole("button", { name: /Finished thing 10\b/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/inbox$/);
  await page.waitForTimeout(400);
  expect(await savedLeft()).toBe(left);

  await sidebarTodayAndBack(page);
  expect(await scrollLeft(page)).toBe(left);
});

test("after a deep link to a task, the board still saves where it is scrolled", async ({
  page,
}) => {
  await openBoardWithLongDone(page);
  await gotoApp(page, "/inbox?task=task_backdone0");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page
    .locator("[data-board-scroller]")
    .evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await page.waitForTimeout(400);
  const left = await scrollLeft(page);
  expect(left).toBeGreaterThan(0);

  await sidebarTodayAndBack(page);
  expect(await scrollLeft(page)).toBe(left);
});

test("leaving right after scrolling still saves the new position", async ({ page }) => {
  await openBoardWithLongDone(page);
  await followDoneLink(page, "/inbox");
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0);

  // Scroll, let the scroll event schedule its debounced save, then press the
  // sidebar link before that save runs: the press itself must write the entry.
  const savedAtPress = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    document.querySelector("[data-board-scroller]")!.scrollTo({ left: 0 });
    await frame();
    await frame();
    const today = [...document.querySelectorAll<HTMLAnchorElement>("nav a")].find((a) =>
      a.textContent?.trim().startsWith("Today"),
    )!;
    today.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    const saved = (history.state as Record<string, unknown> | null)?.siftyBoardScrollLeft;
    today.click();
    return saved;
  });
  expect(savedAtPress).toBe(0);

  await expect(page).toHaveURL(/\/today$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.waitForTimeout(AFTER_SPOTLIGHT_MS);
  expect(await scrollLeft(page)).toBe(0);
});

test("leaving by keyboard right after scrolling still saves the new position", async ({ page }) => {
  await openBoardWithLongDone(page);
  await followDoneLink(page, "/inbox");
  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0);

  // Enter on a link fires click but no pointerdown; the click must flush the save.
  const savedAtActivation = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    document.querySelector("[data-board-scroller]")!.scrollTo({ left: 0 });
    await frame();
    await frame();
    let saved: unknown;
    const today = [...document.querySelectorAll<HTMLAnchorElement>("nav a")].find((a) =>
      a.textContent?.trim().startsWith("Today"),
    )!;
    today.addEventListener(
      "click",
      () => {
        saved = (history.state as Record<string, unknown> | null)?.siftyBoardScrollLeft;
      },
      { once: true },
    );
    today.focus();
    today.click();
    return saved;
  });
  expect(savedAtActivation).toBe(0);
});

test("a fresh visit from the Done list still opens on the page's column", async ({ page }) => {
  await openBoardWithLongDone(page);
  await followDoneLink(page, "/inbox");

  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Inbox/ })
    .click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole("region", { name: "Inbox column" })).toBeInViewport();
});
