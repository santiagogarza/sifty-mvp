// @vitest-environment jsdom
import { NotificationsPanel } from "@/components/settings/notifications-panel";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === "PUT"
        ? json(200, { ok: true })
        : json(200, {
            preferences: { ...DEFAULT_PREFERENCES, saved: false, updatedAt: null },
            pushConfigured: false,
            pushSubscriptions: [],
            recentSends: [],
          }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NotificationsPanel before the first save", () => {
  it("draws switches as staged and explains why, then makes them live", async () => {
    render(<NotificationsPanel email="me@example.com" vapidPublicKey={null} unsubscribed={null} />);

    const hint = await screen.findByText(
      "Nothing is scheduled yet. Pick your times, then turn on reminders.",
    );
    const morning = screen.getByRole("switch", { name: "Morning plan" });
    expect(morning.getAttribute("aria-checked")).toBe("true");
    expect(morning.getAttribute("aria-describedby")).toBe(hint.id);
    expect(morning.className).not.toContain("bg-[var(--accent)]");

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
});
