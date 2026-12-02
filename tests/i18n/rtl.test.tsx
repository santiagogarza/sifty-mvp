import type { Locale } from "@/lib/i18n/config";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";

let current: Locale = "en";
vi.mock("next-intl/server", () => ({
  getLocale: async () => current,
  getTranslations: async () => (key: string) => key,
  getMessages: async () => (await import("@/lib/i18n/messages")).getMessages(current),
}));
vi.mock("@/app/fonts", () => ({ fontVariables: "fonts" }));
vi.mock("botid/client", () => ({ BotIdClient: () => null }));
vi.mock("@/components/observability/analytics", () => ({ Analytics: () => null }));
vi.mock("@/components/observability/sentry-client", () => ({ SentryClient: () => null }));

const { default: RootLayout } = await import("@/app/layout");

async function htmlFor(locale: Locale) {
  current = locale;
  const el = (await RootLayout({ children: null })) as React.ReactElement<{
    lang: string;
    dir: string;
  }>;
  return el.props;
}

function findProp(node: unknown, name: string): unknown {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findProp(child, name);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  const props = (node as { props?: Record<string, unknown> }).props;
  if (!props) return undefined;
  return name in props ? props[name] : findProp(props.children, name);
}

describe("root layout", () => {
  it.each([
    ["en", "ltr"],
    ["ar", "rtl"],
    ["ur", "rtl"],
    ["hi", "ltr"],
    ["zh-CN", "ltr"],
  ] as const)("<html lang=%s> gets dir=%s", async (locale, dir) => {
    expect(await htmlFor(locale)).toMatchObject({ lang: locale, dir });
  });

  it("sends the client only the namespaces client code reads", async () => {
    current = "es";
    const messages = findProp(await RootLayout({ children: null }), "messages") as Record<
      string,
      unknown
    >;
    expect(Object.keys(messages)).toEqual(expect.arrayContaining(["common", "tasks", "shell"]));
    for (const ns of ["emails", "errors", "onboarding"]) expect(messages).not.toHaveProperty(ns);
  });
});
