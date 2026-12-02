// @vitest-environment jsdom
import { NotificationsPanel } from "@/components/settings/notifications-panel";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import type { PreferencesView } from "@/lib/notifications/preferences-view";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Settings → Notifications renders from server-read data, fetching only as a fallback. */

const view: PreferencesView = {
  preferences: { ...DEFAULT_PREFERENCES, timezone: "Europe/Madrid", saved: true, updatedAt: null },
  pushConfigured: false,
  pushSubscriptions: [],
  recentSends: [],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(() => new Promise<Response>(() => undefined));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NotificationsPanel", () => {
  it("renders the controls from initial data without waiting on a fetch", () => {
    render(
      <NotificationsPanel
        email="u@example.com"
        vapidPublicKey={null}
        unsubscribed={null}
        initialData={view}
      />,
    );
    expect(screen.getByTestId("notifications-panel")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Email digests" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Time zone" })).toHaveValue("Europe/Madrid");
    expect(
      screen.getByText("Device notifications aren't available yet. Email still works."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/notifications/preferences", expect.anything());
  });

  it("without initial data, shows a skeleton while it fetches", () => {
    render(<NotificationsPanel email="u@example.com" vapidPublicKey={null} unsubscribed={null} />);
    expect(screen.queryByTestId("notifications-panel")).toBeNull();
    expect(screen.getByText("Loading notification settings…")).toHaveClass("sr-only");
    expect(fetchMock).toHaveBeenCalledWith("/api/notifications/preferences", expect.anything());
  });
});
