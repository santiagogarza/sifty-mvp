import { type Page, expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

/**
 * T11 tap targets. jsdom can't evaluate `pointer: coarse`, so the sizes are
 * read from real layout: touch emulation makes the media query match.
 */

async function captureOneLiner(page: Page): Promise<string> {
  const title = `Tap target ${Date.now()}`;
  await page.keyboard.press("c");
  await page.getByPlaceholder("What do you need to do?").fill(title);
  await page.keyboard.press("ControlOrMeta+Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  return title;
}

/** The complete button's box, its ::after insets, and its row's box. */
async function measure(page: Page, title: string) {
  const row = page.getByRole("option").filter({ hasText: title });
  await expect(row).toBeVisible();
  return row.evaluate((option) => {
    const button = option.querySelector("button")!;
    const after = getComputedStyle(button, "::after");
    const b = button.getBoundingClientRect();
    const r = option.getBoundingClientRect();
    const inset = {
      top: Number.parseFloat(after.top),
      bottom: Number.parseFloat(after.bottom),
      left: Number.parseFloat(after.left),
      right: Number.parseFloat(after.right),
    };
    return {
      box: { width: b.width, height: b.height },
      inset,
      hit: {
        width: b.width - inset.left - inset.right,
        top: b.top + inset.top,
        bottom: b.bottom - inset.bottom,
      },
      row: { top: r.top, bottom: r.bottom, height: r.height },
    };
  });
}

async function toggleSizes(page: Page) {
  return page
    .getByRole("group", { name: "View mode" })
    .getByRole("button")
    .evaluateAll((buttons) =>
      buttons.map((el) => {
        const r = el.getBoundingClientRect();
        return `${r.width}x${r.height}`;
      }),
    );
}

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the complete circle is 44px wide and stays inside a one-line row; the toggle is 36px", async ({
    page,
  }) => {
    await gotoApp(page, "/inbox");
    const title = await captureOneLiner(page);
    const m = await measure(page, title);

    expect(m.box).toEqual({ width: 24, height: 24 });
    expect(m.inset).toEqual({ top: -8, bottom: -8, left: -10, right: -10 });
    expect(m.hit.width).toBe(44);
    expect(m.hit.top).toBeGreaterThanOrEqual(m.row.top - 0.5);
    expect(m.hit.bottom).toBeLessThanOrEqual(m.row.bottom + 0.5);
    expect(await toggleSizes(page)).toEqual(["36x36", "36x36"]);
  });
});

test.describe("with a mouse", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the complete circle keeps a 32px hit area and the toggle stays 24px", async ({ page }) => {
    await gotoApp(page, "/inbox");
    const title = await captureOneLiner(page);
    const m = await measure(page, title);

    expect(m.box).toEqual({ width: 24, height: 24 });
    expect(m.inset).toEqual({ top: -4, bottom: -4, left: -4, right: -4 });
    expect(m.hit.width).toBe(32);
    expect(await toggleSizes(page)).toEqual(["24x24", "24x24"]);
  });
});
