import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { CATALOGS } from "@/messages";
import { parse } from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";
import { type Tree, flatten, missingPluralCategories } from "../../scripts/i18n/catalogs";
import { checkCatalogs, readMeta, scanCode } from "../../scripts/i18n/check";

/**
 * The repo's own catalogs and code, run through the same checks as
 * `pnpm i18n:check`: structure for every locale, every rule for locales
 * whose `meta.json` says `complete`, and no hardcoded copy in components.
 */

const english = CATALOGS[DEFAULT_LOCALE] as unknown as Record<string, Tree>;
const others = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

describe("message catalogs", () => {
  it("every locale registers the same namespaces as English", () => {
    for (const locale of others) {
      expect(Object.keys(CATALOGS[locale]).sort()).toEqual(Object.keys(english).sort());
    }
  });

  it("English messages are valid ICU with the plural categories English needs", () => {
    for (const [namespace, tree] of Object.entries(english)) {
      for (const [key, message] of flatten(tree)) {
        expect(() => parse(message), `${namespace}.${key}`).not.toThrow();
        expect(missingPluralCategories(message, "en"), `${namespace}.${key}`).toEqual([]);
      }
    }
  });

  for (const locale of others) {
    const meta = readMeta(locale);
    it(`${locale} (${meta.status}) passes the catalog check`, () => {
      const issues = checkCatalogs([locale], false);
      expect(issues.map((i) => `${i.rule} ${i.key}`)).toEqual([]);
    });
  }

  it("Spanish is complete, so it is held to every rule", () => {
    expect(readMeta("es").status).toBe("complete");
  });

  const untranslated = others.find(
    (l) => (CATALOGS[l].common as { language: { label: string } }).language.label === "Language",
  );

  it.skipIf(!untranslated)("missing translations fall back to English at runtime", () => {
    const locale = untranslated ?? DEFAULT_LOCALE;
    const merged = getMessages(locale) as unknown as Record<string, Tree>;
    expect(flatten(merged.common ?? {}).size).toBe(flatten(english.common ?? {}).size);
    expect((getMessages(locale).common as { language: { label: string } }).language.label).toBe(
      "Language",
    );
  });
});

describe("code scan", () => {
  it("finds no hardcoded copy or physical CSS in app, components, or email templates", () => {
    const findings = scanCode();
    expect(findings.map((f) => `${f.file}:${f.line} ${f.rule} ${f.text}`)).toEqual([]);
  });
});
