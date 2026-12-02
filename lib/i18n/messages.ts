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
