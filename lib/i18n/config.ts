import { LOCALE_STATUS } from "../../messages/status";

/**
 * Locales Sifty ships. English is the source language, the default, and the
 * fallback for any key a catalog has not translated yet. Edge-safe: imported
 * by middleware, the request config, and the client language switcher.
 */
export const LOCALES = [
  "en",
  "es",
  "zh-CN",
  "hi",
  "fr",
  "ar",
  "bn",
  "pt-BR",
  "ru",
  "ur",
  "id",
] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** next-intl's conventional cookie name; holds the explicit user choice. */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Set only by the language switcher, alongside `LOCALE_COOKIE`. A `?lang=`
 * link also sets `LOCALE_COOKIE` (for this device), but only a picked
 * language is saved on the account, so a shared link can't change which
 * language someone's mail arrives in.
 */
export const LOCALE_PICKED_COOKIE = "sifty-locale-picked";

/** `?lang=xx` on any page switches language (used by hreflang links). */
export const LOCALE_QUERY_PARAM = "lang";

/** Set by middleware when `?lang=` arrives, so the same request renders in it. */
export const LOCALE_HEADER = "x-sifty-locale";

/** Each language named in itself, so the switcher is readable in any locale. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  es: "Español",
  "zh-CN": "简体中文",
  hi: "हिन्दी",
  fr: "Français",
  ar: "العربية",
  bn: "বাংলা",
  "pt-BR": "Português (Brasil)",
  ru: "Русский",
  ur: "اردو",
  id: "Bahasa Indonesia",
};

/** English names, for tooling output and the translator guide. */
export const LOCALE_ENGLISH_NAMES: Record<Locale, string> = {
  en: "English",
  es: "Spanish",
  "zh-CN": "Chinese (Simplified)",
  hi: "Hindi",
  fr: "French",
  ar: "Arabic (Modern Standard)",
  bn: "Bengali",
  "pt-BR": "Portuguese (Brazil)",
  ru: "Russian",
  ur: "Urdu",
  id: "Indonesian",
};

const RTL_LOCALES: ReadonlySet<Locale> = new Set(["ar", "ur"]);

export type Direction = "ltr" | "rtl";

export function localeDirection(locale: Locale): Direction {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Locales whose `meta.json` says `complete`. Only these are offered
 * automatically (browser negotiation, hreflang, sitemap); a locale still in
 * translation is reachable only by choosing it (`?lang=`, the switcher), so
 * nobody is served English copy under another language's `lang`/`dir`.
 */
export const RELEASED_LOCALES: readonly Locale[] = LOCALES.filter(
  (l) => LOCALE_STATUS[l] === "complete",
);

export function isReleasedLocale(locale: Locale): boolean {
  return RELEASED_LOCALES.includes(locale);
}

const SHOW_ALL_LOCALES =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SIFTY_ALL_LOCALES === "1";

/**
 * Languages the switcher lists: released ones plus the active one. Local
 * dev, tests and deployments with `NEXT_PUBLIC_SIFTY_ALL_LOCALES=1` list
 * every locale, so translators can pick theirs while it is in progress.
 */
export function menuLocales(active: Locale, showAll = SHOW_ALL_LOCALES): readonly Locale[] {
  return showAll ? LOCALES : LOCALES.filter((l) => isReleasedLocale(l) || l === active);
}

/**
 * Map any BCP 47 tag to a supported locale: exact match first
 * (`pt-BR`), then case-insensitive (`zh-cn`), then by language with
 * regional and script variants folded in (`zh-Hans-SG` → `zh-CN`,
 * `pt-PT` → `pt-BR`, `es-MX` → `es`).
 */
export function matchLocale(
  tag: string | null | undefined,
  candidates: readonly Locale[] = LOCALES,
): Locale | null {
  if (!tag) return null;
  const clean = tag.trim().replace(/_/g, "-");
  if (!clean || clean === "*") return null;
  const lower = clean.toLowerCase();
  const exact = candidates.find((l) => l.toLowerCase() === lower);
  if (exact) return exact;
  const language = lower.split("-")[0];
  if (language === "zh") {
    // Traditional Chinese readers are better served by English than by
    // Simplified until a zh-TW catalog exists.
    if (/-(hant|tw|hk|mo)\b/.test(lower)) return null;
    return candidates.includes("zh-CN") ? "zh-CN" : null;
  }
  return candidates.find((l) => l.split("-")[0] === language) ?? null;
}

/**
 * Best released locale for an `Accept-Language` header, honoring q-values
 * and header order; null when nothing matches.
 */
export function negotiateLocale(
  header: string | null | undefined,
  candidates: readonly Locale[] = RELEASED_LOCALES,
): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const quality = q ? Number.parseFloat(q.slice(2)) : 1;
      return { tag, quality: Number.isFinite(quality) ? quality : 0, index };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);
  for (const { tag } of ranked) {
    const match = matchLocale(tag, candidates);
    if (match) return match;
  }
  return null;
}
