// @vitest-environment jsdom
import { NotificationsPanel } from "@/components/settings/notifications-panel";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import type { PreferencesView } from "@/lib/notifications/preferences-view";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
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
  vi.restoreAllMocks();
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

  it("never-saved account: no placeholder zone before mount, the browser's zone after", () => {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...resolved,
      timeZone: "America/Chicago",
    });
    const unsaved: PreferencesView = {
      ...view,
      preferences: { ...view.preferences, timezone: "UTC", saved: false },
    };
    const panel = (
      <NotificationsPanel
        email="u@example.com"
        vapidPublicKey={null}
        unsubscribed={null}
        initialData={unsaved}
      />
    );

    const serverHtml = renderToString(panel);
    expect(serverHtml).toContain("Reminders are off until you confirm your time zone.");
    expect(serverHtml).not.toContain("UTC");

    render(panel);
    expect(screen.getByRole("combobox", { name: "Time zone" })).toHaveValue("America/Chicago");
    expect(screen.getByRole("combobox", { name: "Time zone" })).toBeEnabled();
    expect(screen.getByText(/confirm your time zone \(America\/Chicago\)/)).toBeInTheDocument();
    expect(screen.getByTestId("turn-on-reminders")).toBeEnabled();
  });
});
