import { expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

// A landscape phone (iPhone 14 class) is past the `md` breakpoint, so it gets
// the desktop shell with only 390px of height.
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

test("capture keeps its actions on screen on a landscape phone", async ({ page }) => {
  await gotoApp(page, "/today");
  await page.keyboard.press("c");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.type("Call the dentist about moving the cleaning to next week");
  await dialog.getByRole("button", { name: "Add context" }).click();
  await expect(dialog.getByPlaceholder(/Anything Sifty should know/)).toBeVisible();

  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(390);
  await expect(dialog.getByRole("button", { name: "Capture", exact: true })).toBeInViewport({
    ratio: 1,
  });
  await page.keyboard.press("Escape");
});
