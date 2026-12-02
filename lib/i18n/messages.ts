import { CATALOGS, type Catalog, type CatalogTree } from "@/messages";
import { DEFAULT_LOCALE, type Locale } from "./config";

export type Messages = Catalog;

/**
 * The catalog for `locale`, with every key it lacks filled in from English.
 * `pnpm i18n:check` keeps complete locales whole in CI; the merge is the
 * runtime safety net so a missing key renders English instead of a raw key
 * path while a translation is in progress.
 */
export function getMessages(locale: Locale): Messages {
  if (locale === DEFAULT_LOCALE) return CATALOGS.en;
  return mergeTrees(
    CATALOGS.en as unknown as CatalogTree,
    CATALOGS[locale] as CatalogTree,
  ) as unknown as Messages;
}

/** Namespaces only server code reads (mail, API errors, account seeding). */
export const SERVER_ONLY_NAMESPACES = ["emails", "errors", "onboarding"] as const;

/**
 * `messages` without the server-only namespaces, for the client provider:
 * whatever it receives is serialized into every page's HTML.
 */
export function clientMessages<T extends Record<string, unknown>>(
  messages: T,
): Omit<T, (typeof SERVER_ONLY_NAMESPACES)[number]> {
  const out: Record<string, unknown> = { ...messages };
  for (const ns of SERVER_ONLY_NAMESPACES) delete out[ns];
  return out as Omit<T, (typeof SERVER_ONLY_NAMESPACES)[number]>;
}

function mergeTrees(base: CatalogTree, override: CatalogTree): CatalogTree {
  const out: CatalogTree = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const fallback = base[key];
    if (fallback === undefined) continue;
    out[key] =
      typeof value === "object" && typeof fallback === "object"
        ? mergeTrees(fallback, value)
        : typeof value === typeof fallback && value !== ""
          ? value
          : fallback;
  }
  return out;
}
