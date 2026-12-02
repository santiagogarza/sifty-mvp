import { CREATOR_EMAIL } from "@/lib/auth/session-shared";
import {
  DEFAULT_LOCALE,
  LOCALE_QUERY_PARAM,
  type Locale,
  RELEASED_LOCALES,
  isReleasedLocale,
} from "@/lib/i18n/config";

/**
 * Public-site configuration: names, URLs, and contacts the marketing and
 * legal pages render. Nothing here is secret.
 */

export const SITE_NAME = "Sifty";
export const LEGAL_ENTITY = "Waimaka, Inc";
const DEFAULT_SITE_URL = "http://localhost:3000";

/**
 * Canonical origin for absolute URLs (sitemap, OG tags, security.txt).
 * `NEXT_PUBLIC_APP_URL` wins; Vercel's production URL is the fallback so
 * preview builds without the var still emit valid absolute links.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return DEFAULT_SITE_URL;
}

/**
 * Where users and researchers reach a human. Falls back to the operator's
 * account email so the footer and security.txt never render an empty
 * contact; set `SUPPORT_EMAIL` to a shared inbox before launch.
 */
export function getSupportEmail(): string {
  const configured = process.env.SUPPORT_EMAIL?.trim();
  if (configured?.includes("@")) return configured;
  return CREATOR_EMAIL;
}

/**
 * `id` keys the processor's purpose and `region` its location label in the
 * `marketing` message catalog (`privacy.processors.*`).
 */
export interface Processor {
  id: "vercel" | "neon" | "stripe" | "resend" | "aiGateway" | "sentry";
  name: string;
  /** Where the processor is based, for the data-transfer disclosure. */
  region: "US";
}

export const PROCESSORS: Processor[] = [
  { id: "vercel", name: "Vercel", region: "US" },
  { id: "neon", name: "Neon", region: "US" },
  { id: "stripe", name: "Stripe", region: "US" },
  { id: "resend", name: "Resend", region: "US" },
  { id: "aiGateway", name: "Vercel AI Gateway", region: "US" },
  { id: "sentry", name: "Sentry", region: "US" },
];

/**
 * The URL that always renders `path` in `locale`. English is the bare path;
 * other languages add `?lang=`, which the middleware turns into the locale
 * cookie, so a shared or crawled link opens in the language it names.
 */
export function localizedPath(path: string, locale: Locale): string {
  return locale === DEFAULT_LOCALE ? path : `${path}?${LOCALE_QUERY_PARAM}=${locale}`;
}

/**
 * `canonical` plus hreflang alternates for every released locale and
 * `x-default`. A page in a locale still in translation is mostly English, so
 * its canonical is the English page.
 */
export function localeAlternates(path: string, locale: Locale) {
  const languages = Object.fromEntries(
    RELEASED_LOCALES.map((l) => [l, localizedPath(path, l)]),
  ) as Partial<Record<Locale | "x-default", string>>;
  languages["x-default"] = path;
  const canonicalLocale = isReleasedLocale(locale) ? locale : DEFAULT_LOCALE;
  return { canonical: localizedPath(path, canonicalLocale), languages };
}

/**
 * Metadata for a public page. Next replaces (not merges) a child's
 * `openGraph`/`twitter` objects, so each page must restate the shared
 * fields or share cards lose the image and site name.
 */
export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  locale: Locale;
}) {
  const ogTitle = `${input.title} — ${SITE_NAME}`;
  const alternates = localeAlternates(input.path, input.locale);
  return {
    title: input.title,
    description: input.description,
    alternates,
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      locale: input.locale,
      url: alternates.canonical,
      title: ogTitle,
      description: input.description,
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: ogTitle,
      description: input.description,
      images: ["/opengraph-image"],
    },
  };
}

/** Public routes listed in the sitemap, in display order. */
export const PUBLIC_ROUTES = ["/", "/pricing", "/privacy", "/terms", "/sign-in", "/sign-up"];
