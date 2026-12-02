// @vitest-environment jsdom
import { Toaster, dismissToast, toast, useToastStore } from "@/components/ui/toast";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Toast lifetime: auto-dismiss, manual dismiss, the action, and the cap. */

beforeEach(() => {
  vi.useFakeTimers();
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("toast", () => {
  it("auto-dismisses after six seconds", () => {
    render(<Toaster />);
    act(() => {
      toast("Snoozed until Tue, Oct 13");
    });
    expect(screen.getByTestId("toast")).toHaveTextContent("Snoozed until Tue, Oct 13");

    act(() => {
      vi.advanceTimersByTime(5_900);
    });
    expect(screen.getByTestId("toast")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByTestId("toast")).toBeNull();
  });

  it("runs the action once and closes; the close button dismisses without running it", () => {
    render(<Toaster />);
    const run = vi.fn();
    act(() => {
      toast("Moved 3 to Someday", { action: { label: "Undo", run } });
      toast("Second");
    });
    act(() => {
      screen.getByRole("button", { name: "Undo" }).click();
    });
    expect(run).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("toast")).toHaveLength(1);

    act(() => {
      screen.getByRole("button", { name: "Dismiss" }).click();
    });
    expect(screen.queryByTestId("toast")).toBeNull();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("keeps at most three, dropping the oldest", () => {
    render(<Toaster />);
    let ids: string[] = [];
    act(() => {
      ids = ["one", "two", "three", "four"].map((m) => toast(m));
    });
    const shown = screen.getAllByTestId("toast").map((el) => el.textContent);
    expect(shown).toHaveLength(3);
    expect(shown.join("|")).not.toContain("one");
    // Dismissing an already-dropped toast is a no-op, not an error.
    expect(() => dismissToast(ids[0]!)).not.toThrow();
  });
});

/** Keyboard Undo must hand focus back, or j/k stop working after it. */
describe("toast focus return", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  function Page({ showRow = true }: { showRow?: boolean }) {
    return (
      <>
        <div role="listbox" aria-label="Tasks" tabIndex={-1}>
          {showRow ? (
            <div role="option" aria-selected tabIndex={0}>
              Alpha
            </div>
          ) : null}
        </div>
        <Toaster />
      </>
    );
  }

  it("Undo by keyboard runs the action and refocuses the element focus came from", async () => {
    const user = userEvent.setup();
    const run = vi.fn();
    render(<Page />);
    const row = screen.getByRole("option", { name: "Alpha" });
    row.focus();
    act(() => {
      toast('Completed "Alpha"', { action: { label: "Undo", run } });
    });

    await user.tab();
    expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(run).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("toast")).toBeNull();
    await waitFor(() => expect(row).toHaveFocus());
  });

  it("Dismiss by keyboard also returns focus", async () => {
    const user = userEvent.setup();
    render(<Page />);
    const row = screen.getByRole("option", { name: "Alpha" });
    row.focus();
    act(() => {
      toast("Moved 1 to Someday", { action: { label: "Undo", run: vi.fn() } });
    });
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Dismiss" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(row).toHaveFocus());
  });

  it("falls back to the task list when the previous element is gone", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Page />);
    screen.getByRole("option", { name: "Alpha" }).focus();
    act(() => {
      toast('Completed "Alpha"', {
        action: { label: "Undo", run: () => rerender(<Page showRow={false} />) },
      });
    });
    await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("option")).toBeNull();
    await waitFor(() => expect(screen.getByRole("listbox", { name: "Tasks" })).toHaveFocus());
  });

  it("leaves focus alone when the action moves it somewhere real", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Page />
        <input aria-label="Title" />
      </>,
    );
    screen.getByRole("option", { name: "Alpha" }).focus();
    act(() => {
      toast("Moved 1 to Someday", {
        action: {
          label: "Open",
          run: () => screen.getByRole("textbox", { name: "Title" }).focus(),
        },
      });
    });
    await user.tab();
    await user.keyboard("{Enter}");
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveFocus();
  });

  it("returns focus when the focused toast is removed some other way", async () => {
    const user = userEvent.setup();
    render(<Page />);
    const row = screen.getByRole("option", { name: "Alpha" });
    row.focus();
    let id = "";
    act(() => {
      id = toast('Completed "Alpha"', { action: { label: "Undo", run: vi.fn() } });
    });
    await user.tab();
    expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
    act(() => {
      useToastStore.getState().dismiss(id);
    });
    await waitFor(() => expect(row).toHaveFocus());
  });

  it("forgets the saved element once focus leaves the toasts", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("option", { name: "Alpha" }).focus();
    act(() => {
      toast('Completed "Alpha"', { action: { label: "Undo", run: vi.fn() } });
    });
    await user.tab();
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => undo.blur());
    // Back in from <body>: there is no element to return to any more.
    act(() => undo.focus());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("listbox", { name: "Tasks" })).toHaveFocus());
  });
});

/** WCAG 2.2.1: a toast never times out while someone is on it. */
describe("toast timer pauses", () => {
  it("does not auto-dismiss while focused, then resumes with the time it had left", () => {
    render(
      <>
        <button type="button">Row</button>
        <Toaster />
      </>,
    );
    act(() => {
      toast('Completed "Alpha"', { action: { label: "Undo", run: vi.fn() } });
    });
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId("toast")).toBeInTheDocument();

    act(() => screen.getByRole("button", { name: "Row" }).focus());
    act(() => {
      vi.advanceTimersByTime(3_900);
    });
    expect(screen.getByTestId("toast")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByTestId("toast")).toBeNull();
  });

  it("does not auto-dismiss while the pointer is over it", () => {
    render(<Toaster />);
    act(() => {
      toast("Moved 1 to Someday");
    });
    fireEvent.pointerEnter(screen.getByTestId("toast"));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId("toast")).toBeInTheDocument();
    fireEvent.pointerLeave(screen.getByTestId("toast"));
    act(() => {
      vi.advanceTimersByTime(6_100);
    });
    expect(screen.queryByTestId("toast")).toBeNull();
  });
});
