import { type MessageFormatElement, TYPE, parse } from "@formatjs/icu-messageformat-parser";

/**
 * Catalog checks shared by `pnpm i18n:check` and `tests/i18n`. Pure: they
 * take catalogs as data so tests can feed in fixtures.
 */

export type Tree = { [key: string]: string | Tree };

export interface LocaleMeta {
  /** `complete` locales are held to every rule in CI; `in-progress` ones only to structure. */
  status: "complete" | "in-progress";
  /** Keys whose value may legitimately equal English in this locale. */
  identical?: string[];
}

export interface Issue {
  locale: string;
  key: string;
  rule:
    | "missing-key"
    | "extra-key"
    | "empty"
    | "invalid-icu"
    | "placeholder-mismatch"
    | "plural-categories"
    | "identical-to-english";
  detail: string;
}

/** Rules that only make sense once a locale claims to be translated. */
export const STRICT_RULES: ReadonlySet<Issue["rule"]> = new Set([
  "missing-key",
  "plural-categories",
  "identical-to-english",
]);

export function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

function walk(elements: MessageFormatElement[], visit: (el: MessageFormatElement) => void): void {
  for (const el of elements) {
    visit(el);
    if (el.type === TYPE.tag) walk(el.children, visit);
    if (el.type === TYPE.plural || el.type === TYPE.select) {
      for (const option of Object.values(el.options)) walk(option.value, visit);
    }
  }
}

/** Argument names and tag names a message uses, e.g. `{count}` and `<hl>`. */
export function placeholders(message: string): string[] {
  const names = new Set<string>();
  walk(parse(message), (el) => {
    if (el.type === TYPE.literal || el.type === TYPE.pound) return;
    names.add(el.type === TYPE.tag ? `<${el.value}>` : `{${el.value}}`);
  });
  return [...names].sort();
}

/**
 * CLDR plural categories that everyday counts (0–1000) actually reach:
 * Russian one/few/many/other, Arabic zero/one/two/few/many/other, Chinese
 * and Indonesian only other. Spanish and French `many` (only for "1 million")
 * is left out; ICU falls back to `other` there.
 */
export function requiredPluralCategories(locale: string): string[] {
  const rules = new Intl.PluralRules(locale);
  const seen = new Set<string>();
  for (let n = 0; n <= 1000; n++) seen.add(rules.select(n));
  seen.add("other");
  return rules.resolvedOptions().pluralCategories.filter((c) => seen.has(c));
}

/**
 * Plural arguments whose branches miss a category the locale needs. Exact
 * matches (`=0`) don't count toward a category.
 */
export function missingPluralCategories(message: string, locale: string): string[] {
  const required = requiredPluralCategories(locale);
  const missing = new Set<string>();
  walk(parse(message), (el) => {
    if (el.type !== TYPE.plural || el.pluralType === "ordinal") return;
    for (const category of required) {
      if (!(category in el.options)) missing.add(`{${el.value}}: ${category}`);
    }
  });
  return [...missing];
}

/** Text left after removing ICU syntax, placeholders, tags, and allowed terms. */
function visibleWords(message: string, terms: readonly string[]): string {
  let text = "";
  try {
    walk(parse(message), (el) => {
      if (el.type === TYPE.literal) text += ` ${el.value}`;
    });
  } catch {
    text = message;
  }
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    text = text.split(term).join(" ");
  }
  return text.replace(/[\s\p{P}\p{S}\p{N}]+/gu, " ").trim();
}

export interface CheckOptions {
  /** Brand names, product terms, and symbols allowed to stay in English. */
  terms?: readonly string[];
  /** Apply strict rules even if the locale's meta says in-progress. */
  strict?: boolean;
}

export function checkLocale(
  locale: string,
  english: Record<string, Tree>,
  translated: Record<string, Tree>,
  meta: LocaleMeta,
  options: CheckOptions = {},
): Issue[] {
  const strict = options.strict ?? meta.status === "complete";
  const allowedIdentical = new Set(meta.identical ?? []);
  const issues: Issue[] = [];
  const add = (key: string, rule: Issue["rule"], detail: string) => {
    if (strict || !STRICT_RULES.has(rule)) issues.push({ locale, key, rule, detail });
  };

  for (const namespace of new Set([...Object.keys(english), ...Object.keys(translated)])) {
    const base = flatten(english[namespace] ?? {});
    const target = flatten(translated[namespace] ?? {});
    for (const key of base.keys()) {
      if (!target.has(key)) add(`${namespace}.${key}`, "missing-key", "not in catalog");
    }
    for (const [key, message] of target) {
      const id = `${namespace}.${key}`;
      const source = base.get(key);
      if (source === undefined) {
        add(id, "extra-key", "not in the English catalog; remove it");
        continue;
      }
      if (!message.trim()) {
        add(id, "empty", "empty string");
        continue;
      }
      try {
        parse(message);
      } catch (err) {
        add(id, "invalid-icu", err instanceof Error ? err.message : String(err));
        continue;
      }
      const want = placeholders(source).join(" ");
      const got = placeholders(message).join(" ");
      if (want !== got) add(id, "placeholder-mismatch", `expected [${want}], got [${got}]`);
      const plural = missingPluralCategories(message, locale);
      if (plural.length) add(id, "plural-categories", `add ${plural.join(", ")}`);
      if (
        locale !== "en" &&
        message === source &&
        !allowedIdentical.has(id) &&
        visibleWords(message, options.terms ?? []) !== ""
      ) {
        add(id, "identical-to-english", JSON.stringify(message.slice(0, 60)));
      }
    }
  }
  return issues;
}

/** Keys translated so far, for progress output. */
export function progress(
  english: Record<string, Tree>,
  translated: Record<string, Tree>,
): { translated: number; total: number } {
  let total = 0;
  let done = 0;
  for (const namespace of Object.keys(english)) {
    const base = flatten(english[namespace] ?? {});
    const target = flatten(translated[namespace] ?? {});
    for (const [key, source] of base) {
      total++;
      const value = target.get(key);
      if (value && value !== source) done++;
    }
  }
  return { translated: done, total };
}
