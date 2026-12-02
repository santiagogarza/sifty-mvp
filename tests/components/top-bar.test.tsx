// @vitest-environment jsdom
import { TopBar } from "@/components/app-shell/top-bar";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/decisions/decisions-sync", () => ({
  useOpenDecisionCount: () => 0,
}));

afterEach(() => {
  cleanup();
});

/** SP-24: voice-control users say what they see, so each name starts with the visible text. */
describe("TopBar accessible names", () => {
  it("names the search button after its visible label", () => {
    render(<TopBar onCapture={vi.fn()} onCommand={vi.fn()} />);
    const search = screen.getByRole("button", { name: "Search & jump (command palette)" });
    expect(search).toHaveTextContent(/^Search & jump/);
    expect(search).toHaveAttribute("aria-keyshortcuts", "/");
  });

  it("names Capture so the name starts with its visible text, key hint hidden", () => {
    render(<TopBar onCapture={vi.fn()} onCommand={vi.fn()} />);
    const capture = screen.getByRole("button", { name: "Capture task" });
    expect(capture).toHaveAttribute("aria-keyshortcuts", "c");
    const kbd = capture.querySelector("kbd");
    expect(kbd).toHaveAttribute("aria-hidden", "true");
    // The key hint is CSS-generated, so the button's only text is its label.
    expect(kbd).toHaveAttribute("data-key", "C");
    expect(kbd).toHaveClass("after:content-[attr(data-key)]");
    expect(capture.textContent?.trim()).toBe("Capture");
  });
});
