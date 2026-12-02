// @vitest-environment jsdom
import { NotificationsPanel } from "@/components/settings/notifications-panel";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Settings → Notifications before the first save: switches are staged, not live. */

vi.mock("@/lib/notifications/push-client", () => ({
  PushPermissionDeniedError: class extends Error {},
  getCurrentSubscription: () => Promise.resolve(null),
  isIOS: () => false,
  isStandalone: () => false,
  pushSupport: () => ({ ok: false, reason: "unsupported" }),
  subscribeToPush: vi.fn(),
  unsubscribeFromPush: vi.fn(),
}));

const BANNER = "Nothing is scheduled yet. Check your times and time zone, then turn on reminders.";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function mockFetch({ saved, putStatus = 200 }: { saved: boolean; putStatus?: number }) {
  const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === "PUT"
        ? json(putStatus, putStatus === 200 ? { ok: true } : { error: "Database unavailable" })
        : json(200, {
            preferences: { ...DEFAULT_PREFERENCES, saved, updatedAt: null },
            pushConfigured: false,
            pushSubscriptions: [],
            recentSends: [],
          }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const renderPanel = () =>
  render(<NotificationsPanel email="me@example.com" vapidPublicKey={null} unsubscribed={null} />);

function expectAllStaged(hintId: string) {
  const switches = screen.getAllByRole("switch");
  expect(switches.length).toBe(5);
  for (const sw of switches) {
    expect(sw.className).not.toContain("bg-[var(--accent)]");
    expect(sw.querySelector("svg")).toBeNull();
    expect(sw.getAttribute("aria-describedby")).toBe(hintId);
    const knob = sw.querySelector("span");
    expect(knob?.className).toContain("bg-[var(--fg-subtle)]");
    expect(knob?.className).not.toContain("bg-white");
  }
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NotificationsPanel before the first save", () => {
  it("draws every switch as staged and explains why, then makes them live", async () => {
    const fetchMock = mockFetch({ saved: false });
    renderPanel();

    const hint = await screen.findByText(BANNER);
    expect(hint.id).not.toBe("");
    expectAllStaged(hint.id);

    const morning = screen.getByRole("switch", { name: "Morning plan" });
    expect(morning.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(morning);
    expect(morning.getAttribute("aria-checked")).toBe("false");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByTestId("turn-on-reminders"));
    await waitFor(() => expect(screen.queryByTestId("turn-on-reminders")).toBeNull());
    const email = screen.getByRole("switch", { name: "Email digests" });
    expect(email.getAttribute("aria-describedby")).toBeNull();
    expect(email.className).toContain("bg-[var(--accent)]");
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).morningPlanEnabled).toBe(false);
  });

  it("keeps the switches staged when the first save fails", async () => {
    const fetchMock = mockFetch({ saved: false, putStatus: 500 });
    renderPanel();

    const hint = await screen.findByText(BANNER);
    await userEvent.click(screen.getByTestId("turn-on-reminders"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByTestId("turn-on-reminders").hasAttribute("disabled")).toBe(false),
    );
    expect(screen.getByText(BANNER)).toBe(hint);
    expectAllStaged(hint.id);
  });
});

describe("NotificationsPanel for an account that already saved", () => {
  it("renders live switches with no staged description", async () => {
    mockFetch({ saved: true });
    renderPanel();

    await screen.findByTestId("notifications-panel");
    expect(screen.queryByText(BANNER)).toBeNull();
    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBe(5);
    for (const sw of switches) {
      expect(sw.getAttribute("aria-describedby")).toBeNull();
      const on = sw.getAttribute("aria-checked") === "true";
      expect(sw.className.includes("bg-[var(--accent)]")).toBe(on);
      expect(sw.querySelector("svg") !== null).toBe(on);
      expect(sw.querySelector("span")?.className).toContain("bg-white");
    }
  });
});
