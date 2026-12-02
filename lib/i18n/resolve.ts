import { DEFAULT_LOCALE, type Locale, isLocale, matchLocale, negotiateLocale } from "./config";

export interface LocaleSignals {
  /** `?lang=` on this request (forwarded by middleware). */
  query?: string | null;
  /** The `NEXT_LOCALE` cookie: an explicit choice on this device. */
  cookie?: string | null;
  /** The signed-in account's saved language. */
  account?: string | null;
  /** The `Accept-Language` header. */
  acceptLanguage?: string | null;
}

export type LocaleSource = "query" | "cookie" | "account" | "browser" | "default";

/**
 * Pick the language for a request. An explicit choice beats a guess: the
 * link the visitor followed, then this device's pick, then the account's
 * pick from another device, then the browser's languages, then English.
 */
export function resolveLocale(signals: LocaleSignals): { locale: Locale; source: LocaleSource } {
  const query = matchLocale(signals.query);
  if (query) return { locale: query, source: "query" };
  if (isLocale(signals.cookie)) return { locale: signals.cookie, source: "cookie" };
  if (isLocale(signals.account)) return { locale: signals.account, source: "account" };
  const browser = negotiateLocale(signals.acceptLanguage);
  if (browser) return { locale: browser, source: "browser" };
  return { locale: DEFAULT_LOCALE, source: "default" };
}

/** A stored value (account row, job payload) as a usable locale. */
export function localeOrDefault(value: string | null | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
