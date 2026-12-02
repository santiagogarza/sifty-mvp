import { expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

/**
 * The board is loaded on demand (its drag-and-drop library stays out of the
 * list views' bundle), so switching to it must still land on the columns.
 */

test("switching to Board view shows the lifecycle columns", async ({ page }) => {
  await gotoApp(page, "/inbox");
  await page.getByRole("button", { name: "Board view" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible();
  for (const column of ["Inbox", "Focus", "Waiting on", "Someday", "Done"]) {
    await expect(page.getByLabel(`${column} column`)).toBeVisible();
  }
  await expect(page.getByTestId("board-load-failed")).toHaveCount(0);

  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.getByLabel("Inbox column")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Board" })).toHaveCount(0);
});
