// @vitest-environment jsdom
import { ViewModeToggle } from "@/components/tasks/view-mode-toggle";
import { useStore } from "@/lib/store/store";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("ViewModeToggle switching and size", () => {
  beforeEach(() => {
    useStore.setState({ viewMode: "list" });
  });

  it("marks the current mode pressed and switches the store on click", async () => {
    const user = userEvent.setup();
    render(<ViewModeToggle />);
    const list = screen.getByRole("button", { name: "List view" });
    const board = screen.getByRole("button", { name: "Board view" });
    expect(list).toHaveAttribute("aria-pressed", "true");
    expect(board).toHaveAttribute("aria-pressed", "false");

    await user.click(board);
    expect(useStore.getState().viewMode).toBe("board");
    expect(board).toHaveAttribute("aria-pressed", "true");
    expect(list).toHaveAttribute("aria-pressed", "false");

    await user.click(list);
    expect(useStore.getState().viewMode).toBe("list");
    expect(list).toHaveAttribute("aria-pressed", "true");
  });

  it("is 24px for a mouse and 36px on touch screens, whatever the width", () => {
    render(<ViewModeToggle />);
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("size-6", "pointer-coarse:size-9");
      expect(button.className).not.toMatch(/\bsm:size-/);
    }
  });
});
