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

for (const path of ["/inbox", "/today"]) {
  test(`Back from the full Done list returns to the board where it was (${path})`, async ({
    page,
  }) => {
    await openBoardWithLongDone(page);

    await gotoApp(page, path);
    const more = page.getByRole("link", { name: /more completed/ });
    await more.scrollIntoViewIfNeeded();
    await expect(more).toBeInViewport();
    await more.click();
    await expect(page).toHaveURL(/\/done\?view=list$/);
    await expect(page.getByRole("listbox", { name: "Tasks" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("link", { name: /more completed/ })).toBeInViewport();
  });
}

test("a fresh visit from the Done list still opens on the page's column", async ({ page }) => {
  await openBoardWithLongDone(page);

  await gotoApp(page, "/inbox");
  const more = page.getByRole("link", { name: /more completed/ });
  await more.scrollIntoViewIfNeeded();
  await more.click();
  await expect(page).toHaveURL(/\/done\?view=list$/);

  await page
    .getByRole("navigation")
    .getByRole("link", { name: /^Inbox/ })
    .click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole("region", { name: "Inbox column" })).toBeInViewport();
});
