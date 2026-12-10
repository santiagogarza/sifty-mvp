import { REVIEW_STRINGS, format, plural } from "@/lib/review/strings";
import { describe, expect, it } from "vitest";

describe("review strings", () => {
  it("picks the singular and plural forms by count", () => {
    expect(plural(REVIEW_STRINGS.summary.filed, 0)).toBe("0 tasks filed out of Inbox");
    expect(plural(REVIEW_STRINGS.summary.filed, 1)).toBe("1 task filed out of Inbox");
    expect(plural(REVIEW_STRINGS.summary.done, 2)).toBe("2 tasks marked done");
    expect(plural(REVIEW_STRINGS.summary.shelved, 1)).toBe("1 task moved to Someday or Dropped");
  });

  it("fills placeholders and leaves unknown ones alone", () => {
    expect(format(REVIEW_STRINGS.step.eyebrow, { step: 2, total: 4 })).toBe("Step 2 of 4");
    expect(format(REVIEW_STRINGS.page.progress, { step: 3, total: 4 })).toBe("3 of 4");
    expect(format("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });

  it("uses the spec'd control labels", () => {
    expect(REVIEW_STRINGS.step.next).toBe("Next");
    expect(REVIEW_STRINGS.step.done).toBe("Done reviewing");
    expect(REVIEW_STRINGS.page.startOver).toBe("Start over");
    expect(REVIEW_STRINGS.nav.command).toBe("Start weekly review");
  });
});
