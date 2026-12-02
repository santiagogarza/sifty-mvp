import { cn } from "@/lib/utils/cn";
import { describe, expect, it } from "vitest";

describe("cn", () => {
  it("keeps tabular numerals next to a text color", () => {
    expect(cn("text-num", "text-[var(--accent-fg)]")).toBe("text-num text-[var(--accent-fg)]");
    expect(cn("text-[var(--fg-muted)]", "text-num")).toBe("text-[var(--fg-muted)] text-num");
  });

  it("still merges conflicting text colors", () => {
    expect(cn("text-[var(--fg)]", "text-[var(--fg-muted)]")).toBe("text-[var(--fg-muted)]");
  });
});
