import { type Page, expect, test } from "@playwright/test";
import { gotoApp } from "./helpers";

/**
 * SIF-17 weekly review smoke: start from the command palette, work a task
 * inside step 1, resume after a reload, step through to Wrap up, and end
 * with "Done reviewing".
 */

async function captureAndSync(page: Page, text: string) {
  await page.keyboard.press("c");
  await page.getByPlaceholder("What do you need to do?").fill(text);
  await page.keyboard.press("ControlOrMeta+Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(async () => {
      const res = await page.request.get("/api/tasks");
      if (!res.ok()) return false;
      const { tasks } = (await res.json()) as { tasks: Array<{ sourceText: string }> };
      return tasks.some((t) => t.sourceText === text);
    })
    .toBe(true);
}

async function savedReview(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem("sifty-store-v1");
    return raw ? (JSON.parse(raw).state.review ?? null) : null;
  });
}

test("weekly review steps through to Wrap up and finishes", async ({ page }) => {
  await gotoApp(page, "/today");
  const marker = `Review smoke ${Date.now()}`;
  await captureAndSync(page, marker);

  await page.keyboard.press("/");
  await page.getByPlaceholder("Search or run a command…").fill("weekly review");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/review$/);
  await page.locator("html[data-app-ready='1']").waitFor({ state: "attached" });

  const progress = page.getByTestId("review-progress");
  await expect(progress).toHaveText("1 of 4");
  const inbox = page.getByTestId("review-step-inbox");
  await expect(inbox.getByText("Step 1 of 4")).toBeVisible();
  await expect(inbox.getByRole("heading", { name: "Clear Inbox" })).toBeVisible();

  // Completing works inside the step exactly as on /inbox.
  const row = inbox.getByRole("option", { name: new RegExp(marker) });
  await row.getByRole("button", { name: "Mark as done" }).click();
  await expect(inbox.getByRole("option", { name: new RegExp(marker) })).toHaveCount(0);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(progress).toHaveText("2 of 4");
  await expect(page.getByTestId("review-step-waiting")).toBeVisible();

  // A reload resumes the same step, with the finished step still above it.
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("html[data-app-ready='1']").waitFor({ state: "attached" });
  await expect(progress).toHaveText("2 of 4");
  await expect(page.getByTestId("review-step-inbox")).toBeVisible();
  await expect(page.getByTestId("review-step-waiting")).toHaveAttribute("aria-current", "step");

  await page.getByRole("button", { name: "Next" }).click();
  await expect(progress).toHaveText("3 of 4");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(progress).toHaveText("4 of 4");

  const summary = page.getByRole("list", { name: "Review summary" });
  await expect(summary).toContainText(/[1-9]\d* tasks? marked done/);
  await expect(summary).toContainText(/\d+ tasks? filed out of Inbox/);
  await expect(page.getByRole("button", { name: "Next" })).toHaveCount(0);

  expect(await savedReview(page)).not.toBeNull();
  await page.getByRole("button", { name: "Done reviewing" }).click();
  await expect(page).toHaveURL(/\/today$/);
  expect(await savedReview(page)).toBeNull();
});

test("the sidebar links to the weekly review", async ({ page }) => {
  await gotoApp(page, "/inbox");
  await page.getByRole("link", { name: "Weekly review" }).click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(page.getByTestId("review-progress")).toHaveText("1 of 4");
});

test.describe("weekly review on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("starts from Today, fits the width, and keeps Next above the bottom nav", async ({
    page,
  }) => {
    await gotoApp(page, "/today");
    await page.getByRole("link", { name: "Start weekly review" }).click();
    await expect(page).toHaveURL(/\/review$/);
    await expect(page.getByTestId("review-progress")).toHaveText("1 of 4");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const next = page.getByRole("button", { name: "Next" });
    await next.scrollIntoViewIfNeeded();
    const box = (await next.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    const navTop = (await page.locator("nav.fixed").boundingBox())!.y;
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bottomBox = (await next.boundingBox())!;
    expect(bottomBox.y + bottomBox.height).toBeLessThanOrEqual(navTop);
  });
});
