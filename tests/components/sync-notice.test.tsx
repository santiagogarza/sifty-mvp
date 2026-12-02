// @vitest-environment jsdom
import { SyncNotice } from "@/components/app-shell/app-frame";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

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
