import { expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

/**
 * Board keyboard move end to end: Tab to a card, Space to pick it up,
 * Right to the next column, Space to drop — then the card renders in that
 * column and the server row has the new lifecycle ("active" is the Focus column).
 */

test("moves a card to the next column from the keyboard", async ({ page }) => {
  await gotoApp(page, "/inbox");
  const title = `Board key move ${Date.now()}`;
  await page.keyboard.press("c");
  await page.getByPlaceholder("What do you need to do?").fill(title);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Board view" }).click();
  const inbox = page.getByRole("region", { name: "Inbox column" });
  const focus = page.getByRole("region", { name: "Focus column" });
  const card = inbox.locator("[data-board-card]", { hasText: title });
  await expect(card).toBeVisible();

  // Tab from the view toggle until the new card has focus.
  for (let i = 0; i < 80; i++) {
    if (await card.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(card).toBeFocused();

  await page.keyboard.press("Space");
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("status").filter({ hasText: "is over Focus" })).toBeAttached();
  await page.keyboard.press("Space");

  await expect(focus.locator("[data-board-card]", { hasText: title })).toBeVisible();
  await expect(inbox.getByText(title)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect
    .poll(async () => {
      const res = await page.request.get("/api/tasks");
      const { tasks } = (await res.json()) as {
        tasks: Array<{ title: string; lifecycle: string }>;
      };
      return tasks.find((t) => t.title === title)?.lifecycle;
    })
    .toBe("active");
});
