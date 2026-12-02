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

test("sidebar and top bar run into the side safe areas on a notched landscape phone", async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 0, left: 47, right: 47, bottom: 21 },
  });
  await gotoApp(page, "/today");

  const sidebar = await page.locator("aside").first().boundingBox();
  expect(sidebar?.x).toBe(0);

  const header = page.locator("main > header");
  const headerBox = await header.boundingBox();
  expect(headerBox).not.toBeNull();
  expect((headerBox?.x ?? 0) + (headerBox?.width ?? 0)).toBe(844);

  const capture = await header.getByRole("button", { name: "Capture task" }).boundingBox();
  expect((capture?.x ?? 0) + (capture?.width ?? 0)).toBeLessThanOrEqual(844 - 47);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
