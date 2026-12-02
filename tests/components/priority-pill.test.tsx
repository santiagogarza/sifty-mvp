// @vitest-environment jsdom
import { PriorityPill } from "@/components/tasks/priority-pill";
import { priorityPillLabel, priorityShortLabel } from "@/lib/domain/priority";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

/**
 * D11 / SIF-14: priority is a labeled pill, not a 2×2 glyph. Every bucket
 * has a plain-language label and a matching color; unranked tasks render
 * nothing in the compact (list/board) form.
 */

afterEach(() => {
  cleanup();
});

describe("priorityPillLabel", () => {
  it("names the two axes plainly", () => {
    expect(priorityPillLabel("do_now")).toBe("Urgent + important");
    expect(priorityPillLabel("schedule")).toBe("Important");
    expect(priorityPillLabel("delegate")).toBe("Urgent");
    expect(priorityPillLabel("drop")).toBe("Low priority");
    expect(priorityPillLabel("unset")).toBe("Not ranked");
  });
});

describe("priorityShortLabel", () => {
  it("gives each ranked bucket a distinct single word", () => {
    const words = (["do_now", "schedule", "delegate", "drop"] as const).map(priorityShortLabel);
    expect(words).toEqual(["Top", "Important", "Urgent", "Low"]);
    for (const w of words) expect(w).toMatch(/^\S+$/);
  });
});

describe("PriorityPill", () => {
  it("renders label, bucket, and an accessible name", () => {
    render(<PriorityPill bucket="do_now" urgency={0.72} importance={0.8} />);
    const pill = screen.getByTestId("priority-pill");
    expect(pill).toHaveTextContent("Urgent + important");
    expect(pill).toHaveAttribute("data-bucket", "do_now");
    // Named by its words (a row names itself from its cells), not an aria-label.
    expect(pill).not.toHaveAttribute("aria-label");
    expect(pill.querySelector(".sr-only")).toHaveTextContent("Priority:");
  });

  it("pill text uses the AA text tokens, not the raw fills (T4)", () => {
    const cases = [
      ["do_now", "--accent-text", "--accent"],
      ["schedule", "--ai-text", "--ai"],
      ["delegate", "--done-text", "--done"],
    ] as const;
    for (const [bucket, token, raw] of cases) {
      const { unmount } = render(<PriorityPill bucket={bucket} />);
      const pill = screen.getByTestId("priority-pill");
      expect(pill.className).toContain(`text-[var(${token})]`);
      expect(pill.className).not.toContain(`text-[var(${raw})]`);
      unmount();
    }
  });

  it("compact form hides nothing but the unranked bucket", () => {
    const { unmount } = render(<PriorityPill bucket="unset" compact />);
    expect(screen.queryByTestId("priority-pill")).toBeNull();
    unmount();
    render(<PriorityPill bucket="drop" compact />);
    expect(screen.getByTestId("priority-pill")).toHaveTextContent("Low priority");
  });

  it("compact form carries a word for phones, not just a colored dot", () => {
    render(<PriorityPill bucket="do_now" compact />);
    const pill = screen.getByTestId("priority-pill");
    expect(pill).toHaveTextContent("Top");
    expect(pill).not.toHaveAttribute("aria-label");
  });

  // jsdom can't evaluate media queries, so the phone/`sm` split is pinned by
  // its classes: word on phones only, dot and full label from `sm` up.
  it("compact form shows the word below sm and the dot and full label from sm up (T7)", () => {
    render(<PriorityPill bucket="do_now" compact />);
    const pill = screen.getByTestId("priority-pill");
    const word = [...pill.children].find((el) => el.textContent === priorityShortLabel("do_now"));
    const dot = pill.firstElementChild!;
    const label = [...pill.children].find((el) => el.textContent === priorityPillLabel("do_now"));

    expect(word).not.toBe(label);
    expect(word).toHaveClass("sm:hidden");
    expect(word).not.toHaveAttribute("aria-hidden");
    expect(dot).toHaveClass("hidden", "sm:block");
    expect(dot.textContent).toBe("");
    expect(label).toHaveClass("hidden", "sm:inline");
    expect(label).not.toHaveAttribute("aria-hidden");
  });

  it("the full form shows the dot and label at every width", () => {
    render(<PriorityPill bucket="schedule" />);
    const pill = screen.getByTestId("priority-pill");
    for (const el of pill.children) {
      expect(el.className).not.toMatch(/(^|\s)(hidden|sm:hidden)(\s|$)/);
    }
  });

  it("the full form has no phone word", () => {
    render(<PriorityPill bucket="do_now" />);
    expect(screen.getByTestId("priority-pill").textContent).toBe("Priority: Urgent + important");
  });

  it("the full form shows an unranked task as such", () => {
    render(<PriorityPill bucket="unset" />);
    expect(screen.getByTestId("priority-pill")).toHaveTextContent("Not ranked");
  });
});
