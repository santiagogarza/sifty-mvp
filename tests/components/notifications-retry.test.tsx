// @vitest-environment jsdom
import { NotificationsPanel, saveSection } from "@/components/settings/notifications-panel";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Settings → Notifications: load retry and save-failure feedback. */

vi.mock("@/lib/notifications/push-client", () => ({
  PushPermissionDeniedError: class extends Error {},
  getCurrentSubscription: () => Promise.resolve(null),
  isIOS: () => false,
  isStandalone: () => false,
  pushSupport: () => ({ ok: false, reason: "unsupported" }),
  subscribeToPush: vi.fn(),
  unsubscribeFromPush: vi.fn(),
}));

const SAVE_ERROR = "Couldn't save that change. Try again.";

function prefsResponse(saved: boolean) {
  return {
    preferences: { ...DEFAULT_PREFERENCES, timezone: "UTC", saved, updatedAt: null },
    pushConfigured: false,
    pushSubscriptions: [],
    recentSends: [],
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  consoleError.mockRestore();
});

const renderPanel = () =>
  render(<NotificationsPanel email="me@example.com" vapidPublicKey={null} unsubscribed={null} />);

describe("NotificationsPanel", () => {
  it("shows a load error as an alert with a retry that reloads", async () => {
    fetchMock
      .mockResolvedValueOnce(json(500, { error: "Database unavailable" }))
      .mockResolvedValueOnce(json(200, prefsResponse(true)));
    renderPanel();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Couldn't load notification settings.");
    expect(alert.textContent).not.toContain("Database unavailable");

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByTestId("notifications-panel");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("puts a failed autosave beside the section heading and rolls the switch back", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, prefsResponse(true)))
      .mockResolvedValueOnce(json(500, { error: "Database unavailable" }));
    renderPanel();

    const morning = await screen.findByRole("switch", { name: "Morning plan" });
    expect(morning.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(morning);

    const alert = await screen.findByRole("alert", {}, { timeout: 2000 });
    expect(alert.textContent).toBe(SAVE_ERROR);
    expect(alert.parentElement?.textContent).toContain("Schedule");
    expect(screen.queryByText("Database unavailable")).toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      "Saving notification preferences failed:",
      "Database unavailable",
    );
    await waitFor(() => expect(morning.getAttribute("aria-checked")).toBe("true"));
  });

  it("keeps focus on Try again while a retry fails", async () => {
    let failRetry: (r: Response) => void = () => undefined;
    fetchMock.mockResolvedValueOnce(json(500, { error: "down" })).mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        failRetry = resolve;
      }),
    );
    renderPanel();

    const retry = await screen.findByRole("button", { name: "Try again" });
    await userEvent.click(retry);
    const pending = screen.getByRole("button", { name: "Trying again…" });
    expect(pending).toBe(retry);
    expect(document.activeElement).toBe(retry);

    failRetry(json(500, { error: "down" }));
    await screen.findByRole("button", { name: "Try again" });
    expect(document.activeElement).toBe(retry);
  });

  it("clears a schedule save error after the next save succeeds, and repeats it by the footer", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, prefsResponse(true)))
      .mockResolvedValueOnce(json(500, { error: "Database unavailable" }))
      .mockImplementationOnce(async (_url: string, init: RequestInit) =>
        json(200, {
          preferences: { ...JSON.parse(String(init.body)), saved: true, updatedAt: null },
        }),
      );
    renderPanel();

    const morning = await screen.findByRole("switch", { name: "Morning plan" });
    await userEvent.click(morning);
    await screen.findByRole("alert", {}, { timeout: 2000 });
    expect(screen.getByText("Couldn't save. Try again.")).not.toBeNull();

    await waitFor(() => expect(morning.getAttribute("aria-checked")).toBe("true"));
    await userEvent.click(morning);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull(), { timeout: 2000 });
    expect(screen.queryByText("Couldn't save. Try again.")).toBeNull();
  });

  describe("scrolling a schedule error into view", () => {
    let scrollIntoView: ReturnType<typeof vi.fn>;
    beforeEach(() => {
      scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView as unknown as Element["scrollIntoView"];
    });
    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
      vi.restoreAllMocks();
    });

    const failMorningPlan = async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, prefsResponse(true)))
        .mockResolvedValueOnce(json(500, { error: "Database unavailable" }));
      renderPanel();
      await userEvent.click(await screen.findByRole("switch", { name: "Morning plan" }));
      await screen.findByRole("alert", {}, { timeout: 2000 });
    };

    it("scrolls the footer line into view when no error is on screen", async () => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        top: 2000,
        bottom: 2015,
      } as DOMRect);
      await failMorningPlan();
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" }));
    });

    it("leaves the page alone when the heading alert is already visible", async () => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        const visible = this.getAttribute("role") === "alert";
        return { top: visible ? 200 : -500, bottom: visible ? 215 : -485 } as DOMRect;
      });
      await failMorningPlan();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("leaves the page alone when only the footer line is visible", async () => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        const footer = this.textContent === "Couldn't save. Try again.";
        return { top: footer ? 600 : -500, bottom: footer ? 615 : -485 } as DOMRect;
      });
      await failMorningPlan();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("scrolls when the alert sits behind a tall sticky header", async () => {
      const header = document.createElement("header");
      document.body.prepend(header);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this === header) return { top: 0, bottom: 106 } as DOMRect;
        const alert = this.getAttribute("role") === "alert";
        return { top: alert ? 75 : 2000, bottom: alert ? 93 : 2015 } as DOMRect;
      });
      try {
        await failMorningPlan();
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" }));
      } finally {
        header.remove();
      }
    });

    it("never scrolls for a Channels error", async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, prefsResponse(true)))
        .mockResolvedValueOnce(json(500, { error: "Database unavailable" }));
      renderPanel();
      await userEvent.click(await screen.findByRole("switch", { name: "Email digests" }));
      await screen.findByRole("alert", {}, { timeout: 2000 });
      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  it("reports a failed first save beside Channels, even when the network is down", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, prefsResponse(false)))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderPanel();

    await userEvent.click(await screen.findByTestId("turn-on-reminders"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(SAVE_ERROR);
    expect(alert.parentElement?.textContent).toContain("Channels");
    expect(screen.getByTestId("turn-on-reminders")).not.toBeNull();
  });
});

describe("saveSection", () => {
  const base = { ...DEFAULT_PREFERENCES, timezone: "UTC" };
  it("maps a change to the section that holds it", () => {
    expect(saveSection(null, base)).toBe("channels");
    expect(saveSection(base, { ...base, emailEnabled: !base.emailEnabled })).toBe("channels");
    expect(saveSection(base, { ...base, morningPlanHour: 9 })).toBe("schedule");
  });
});
