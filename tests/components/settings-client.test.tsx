// @vitest-environment jsdom
import { SettingsClient } from "@/components/settings/settings-client";
import type { Entitlement } from "@/lib/domain/types";
import { capsForTier } from "@/lib/entitlements/entitlements";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Settings: the reset-cache confirmation and who sees the AI internals. */

vi.mock("@/components/app-shell/theme-context", () => ({
  useTheme: () => ({ theme: "system", setTheme: vi.fn() }),
}));
vi.mock("@/components/app-shell/page-shell", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/app-shell/page-header", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/settings/sessions-panel", () => ({ SessionsPanel: () => null }));

function ent(tier: Entitlement["tier"]): Entitlement {
  return { tier, trialEndsAt: null, compedUntil: null, siftsToday: 0, caps: capsForTier(tier) };
}

function renderSettings(tier: Entitlement["tier"], authBypass = true) {
  return render(
    <SettingsClient
      account={{
        email: "u@example.com",
        displayName: "U",
        entitlement: ent(tier),
        authBypass,
      }}
    />,
  );
}

afterEach(() => {
  cleanup();
});

describe("SettingsClient", () => {
  it("confirms a cache reset in a dialog; Cancel keeps the cache and returns focus", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    window.localStorage.setItem("sifty-store-v1", "{}");
    renderSettings("trialing");

    const trigger = screen.getByRole("button", { name: "Reset local cache" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Reset this browser's cache?" });
    expect(dialog).toHaveTextContent(/Synced tasks, labels, and memories are not affected/);
    expect(confirmSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem("sifty-store-v1")).toBe("{}");
    expect(trigger).toHaveFocus();
  });

  it("shows the AI internals card only to the creator", () => {
    const view = renderSettings("trialing");
    expect(screen.queryByText("AI behavior")).toBeNull();
    view.unmount();
    renderSettings("creator");
    expect(screen.getByText("AI behavior")).toBeInTheDocument();
  });

  it("Reset and reload clears both local caches and reloads", async () => {
    const user = userEvent.setup();
    const reload = vi.fn();
    const realLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...realLocation, reload },
    });
    window.localStorage.setItem("sifty-store-v1", "{}");
    window.localStorage.setItem("sifty-sync-ledger-v1", "{}");
    window.localStorage.setItem("sifty.theme", "dark");
    try {
      renderSettings("trialing");
      await user.click(screen.getByRole("button", { name: "Reset local cache" }));
      await user.click(screen.getByRole("button", { name: "Reset and reload" }));
      expect(window.localStorage.getItem("sifty-store-v1")).toBeNull();
      expect(window.localStorage.getItem("sifty-sync-ledger-v1")).toBeNull();
      expect(window.localStorage.getItem("sifty.theme")).toBe("dark");
      expect(reload).toHaveBeenCalledOnce();
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: realLocation });
      window.localStorage.clear();
    }
  });

  it("explains how to enable delete, linked to the email field", async () => {
    const user = userEvent.setup();
    renderSettings("trialing", false);
    await user.click(screen.getByRole("button", { name: "Delete account…" }));
    const input = await screen.findByPlaceholderText("u@example.com");
    const hintId = input.getAttribute("aria-describedby");
    expect(hintId).toBeTruthy();
    expect(document.getElementById(hintId ?? "")).toHaveTextContent(
      "Type your email exactly to enable delete.",
    );
  });
});
