// @vitest-environment jsdom
import { SyncNotice } from "@/components/app-shell/app-frame";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
});

describe("SyncNotice", () => {
  it("says the server is unreachable, ahead of any rejected changes", () => {
    render(<SyncNotice error="offline" rejected={2} />);
    expect(screen.getByTestId("sync-notice")).toHaveTextContent(
      "Can't reach Sifty. Saved on this device.",
    );
  });

  it("a change that failed to send says so even when the last pull was fine", () => {
    render(<SyncNotice error={null} rejected={0} unsent={1} />);
    expect(screen.getByTestId("sync-notice")).toHaveTextContent(
      "Can't reach Sifty. Saved on this device.",
    );
  });

  it("counts rejected changes, singular and plural", () => {
    const { unmount } = render(<SyncNotice error={null} rejected={1} />);
    expect(screen.getByTestId("sync-notice")).toHaveTextContent(
      "One change couldn't sync. Kept on this device.",
    );
    unmount();
    render(<SyncNotice error={null} rejected={3} />);
    expect(screen.getByTestId("sync-notice")).toHaveTextContent(
      "3 changes couldn't sync. Kept on this device.",
    );
  });

  it("renders nothing when sync is healthy", () => {
    render(<SyncNotice error={null} rejected={0} />);
    expect(screen.queryByTestId("sync-notice")).toBeNull();
  });
});

describe("SyncNotice Retry", () => {
  it("re-runs the pull once while it is in flight", async () => {
    let finish = () => {};
    const onRetry = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<SyncNotice error="offline" rejected={0} onRetry={onRetry} />);
    const button = screen.getByRole("button", { name: "Retry" });

    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Retrying…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retrying…" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("offers no Retry without a handler or for rejected changes only", () => {
    const { unmount } = render(<SyncNotice error="offline" rejected={0} />);
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    render(<SyncNotice error={null} rejected={2} onRetry={vi.fn(async () => {})} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("SyncNotice Retry focus", () => {
  it("moves focus to the task list when a successful retry removes the pill", async () => {
    function Frame() {
      const [error, setError] = React.useState<string | null>("offline");
      return (
        <>
          <div role="listbox" tabIndex={0} aria-label="Tasks" />
          <SyncNotice error={error} rejected={0} onRetry={async () => setError(null)} />
        </>
      );
    }
    render(<Frame />);
    const button = screen.getByRole("button", { name: "Retry" });
    button.focus();
    await act(async () => {
      fireEvent.click(button);
    });
    await waitFor(() => expect(screen.getByRole("listbox")).toHaveFocus());
  });

  it("falls back to the main region when there is no task list", async () => {
    function Frame() {
      const [error, setError] = React.useState<string | null>("offline");
      return (
        <main tabIndex={-1}>
          <SyncNotice error={error} rejected={0} onRetry={async () => setError(null)} />
        </main>
      );
    }
    render(<Frame />);
    const button = screen.getByRole("button", { name: "Retry" });
    button.focus();
    await act(async () => {
      fireEvent.click(button);
    });
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });
});
