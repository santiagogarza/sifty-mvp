// @vitest-environment jsdom
import { SyncNotice } from "@/components/app-shell/app-frame";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
