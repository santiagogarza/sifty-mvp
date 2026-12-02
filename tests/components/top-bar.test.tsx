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
    const visible = capture.cloneNode(true) as HTMLElement;
    visible.querySelector("kbd")?.remove();
    expect(visible.textContent?.trim()).toBe("Capture");
  });
});
