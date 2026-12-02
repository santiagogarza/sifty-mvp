import type { AccountLocaleSync } from "@/lib/i18n/server";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";

let sync: AccountLocaleSync = null;
vi.mock("@/lib/i18n/server", () => ({ syncAccountLocale: async () => sync }));
vi.mock("@/lib/auth/session", () => ({
  getSession: async () => ({ user: { id: "u1", isCreator: false }, entitlement: null }),
}));
vi.mock("@/lib/entitlements/entitlements", () => ({ paymentProblem: () => null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/components/app-shell/app-frame", () => ({
  AppFrame: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/billing/payment-failed-banner", () => ({ PaymentFailedBanner: () => null }));
vi.mock("@/components/notifications/service-worker-registrar", () => ({
  ServiceWorkerRegistrar: () => null,
}));

const { AdoptAccountLocale, ClearLocalePick } = await import(
  "@/components/i18n/adopt-account-locale"
);
const { default: AppLayout } = await import("@/app/(app)/layout");

function find(node: unknown, type: unknown): React.ReactElement<Record<string, unknown>>[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap((child) => find(child, type));
  const el = node as React.ReactElement<{ children?: unknown }>;
  const here = el.type === type ? [el as React.ReactElement<Record<string, unknown>>] : [];
  return [...here, ...find(el.props?.children, type)];
}

async function render(next: AccountLocaleSync) {
  sync = next;
  return AppLayout({ children: null });
}

describe("app layout keeps the account's language in sync", () => {
  it("adopts the account's language on a device without one", async () => {
    const tree = await render({ adopt: "ar" });
    expect(find(tree, AdoptAccountLocale).map((el) => el.props.locale)).toEqual(["ar"]);
    expect(find(tree, ClearLocalePick)).toHaveLength(0);
  });

  it("clears this device's pick once the account has it", async () => {
    const tree = await render({ clearPick: "es" });
    expect(find(tree, ClearLocalePick).map((el) => el.key)).toEqual(["es"]);
    expect(find(tree, AdoptAccountLocale)).toHaveLength(0);
  });

  it("mounts neither when there is nothing to do", async () => {
    const tree = await render(null);
    expect(find(tree, ClearLocalePick)).toHaveLength(0);
    expect(find(tree, AdoptAccountLocale)).toHaveLength(0);
  });
});
