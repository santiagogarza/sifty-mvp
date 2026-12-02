// @vitest-environment jsdom
import { BillingPanel } from "@/components/billing/billing-panel";
import type { Entitlement } from "@/lib/domain/types";
import { capsForTier } from "@/lib/entitlements/entitlements";
import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

function ent(tier: Entitlement["tier"], extra: Partial<Entitlement> = {}): Entitlement {
  return {
    tier,
    trialEndsAt: null,
    compedUntil: null,
    siftsToday: 0,
    caps: capsForTier(tier),
    ...extra,
  };
}

const user = { email: "u@example.com", isCreator: false };

function renderPanel(props: Partial<Parameters<typeof BillingPanel>[0]>) {
  return render(
    createElement(BillingPanel, {
      user,
      entitlement: ent("free"),
      hasSubscription: false,
      subscriptionActive: false,
      ...props,
    }),
  );
}

describe("BillingPanel", () => {
  it("free: shows the free cap and both upgrade buttons", () => {
    renderPanel({ entitlement: ent("free", { siftsToday: 2 }) });
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText(/3 of 5 free sifts left today/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upgrade — $10/month" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upgrade — $96/year (save 20%)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    expect(screen.queryByRole("button", { name: /Manage subscription/ })).toBeNull();
    expect(
      screen.getByText(/autonomous execution and connectors as they ship/),
    ).toBeInTheDocument();
  });

  it("pro: no upgrade buttons, portal available", () => {
    renderPanel({ entitlement: ent("pro"), hasSubscription: true, subscriptionActive: true });
    expect(screen.getByText(/execution and connectors as they ship/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upgrade/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Compare plans" })).toBeNull();
    expect(screen.getByRole("button", { name: /Manage subscription/ })).toBeInTheDocument();
  });

  it("comped while Stripe still bills: no second checkout, portal available", () => {
    renderPanel({ entitlement: ent("comped"), hasSubscription: true, subscriptionActive: true });
    expect(screen.getByText(/Pro via invite code/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upgrade/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Manage subscription/ })).toBeInTheDocument();
  });

  it("comped without a subscription: upgrade stays available for after the comp", () => {
    renderPanel({
      entitlement: ent("comped", { compedUntil: new Date(Date.now() + 864e5).toISOString() }),
    });
    expect(screen.getByRole("button", { name: "Upgrade — $10/month" })).toBeInTheDocument();
  });

  it("creator: no billing section at all", () => {
    renderPanel({ user: { ...user, isCreator: true }, entitlement: ent("creator") });
    expect(screen.getByText("Creator")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upgrade/ })).toBeNull();
    expect(screen.getByText(/Stripe never bills this account/)).toBeInTheDocument();
  });
});

describe("BillingPanel checkout errors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubCheckout(status: number, body: unknown) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(body), { status })),
    );
    return vi.spyOn(console, "error").mockImplementation(() => undefined);
  }

  it("shows one calm line for config and server failures, and logs the detail", async () => {
    const logged = stubCheckout(503, {
      error: "Stripe price for monthly is not configured. Set STRIPE_PRICE_MONTHLY.",
    });
    renderPanel({ entitlement: ent("trialing") });
    fireEvent.click(screen.getAllByRole("button", { name: /Upgrade/ })[0]!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Checkout isn't available right now. Try again in a minute.",
    );
    expect(screen.queryByText(/STRIPE_PRICE/)).toBeNull();
    expect(String(logged.mock.calls[0]?.[1])).toContain("STRIPE_PRICE_MONTHLY");
  });

  it("keeps the already-subscribed message, which is written for users", async () => {
    stubCheckout(409, {
      error: "You already have an active subscription. Manage it from the billing portal.",
    });
    renderPanel({ entitlement: ent("trialing") });
    fireEvent.click(screen.getAllByRole("button", { name: /Upgrade/ })[0]!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /already have an active subscription/,
    );
  });

  it("asks a signed-out user to sign in again rather than retry", async () => {
    stubCheckout(401, { error: "Not signed in." });
    renderPanel({ entitlement: ent("trialing") });
    fireEvent.click(screen.getAllByRole("button", { name: /Upgrade/ })[0]!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your session ended. Sign in again to upgrade.",
    );
    expect(screen.getByRole("link", { name: "Sign in again" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fsettings%2Fbilling",
    );
    expect(screen.queryByText(/Try again in a minute/)).toBeNull();
  });
});
