import type { Locale } from "@/lib/i18n/config";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";

let current: Locale = "en";
vi.mock("next-intl/server", () => ({
  getLocale: async () => current,
  getTranslations: async () => (key: string) => key,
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
});
