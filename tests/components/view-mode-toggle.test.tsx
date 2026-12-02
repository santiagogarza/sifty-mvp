// @vitest-environment jsdom
import { ViewModeToggle } from "@/components/tasks/view-mode-toggle";
import { useStore } from "@/lib/store/store";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

beforeEach(() => {
  useStore.setState({ hydrated: true, viewMode: "board" });
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("ViewModeToggle", () => {
  it("shows the visit's ?view= override as pressed", () => {
    window.history.replaceState(null, "", "/done?view=list&task=t1");
    render(<ViewModeToggle />);
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Board view" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("an explicit choice saves the mode and ends the override, keeping other params", () => {
    window.history.replaceState(null, "", "/done?view=list&task=t1");
    render(<ViewModeToggle />);
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(useStore.getState().viewMode).toBe("list");
    expect(window.location.pathname + window.location.search).toBe("/done?task=t1");
  });

  it("before rehydration neither button claims to be pressed", () => {
    useStore.setState({ hydrated: false });
    render(<ViewModeToggle />);
    for (const name of ["List view", "Board view"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
    }
  });
});
