import { describe, expect, it } from "vitest";
import {
  type LocaleMeta,
  type Tree,
  checkLocale,
  missingPluralCategories,
  progress,
  requiredPluralCategories,
} from "../../scripts/i18n/catalogs";
import { isCopy, physicalClasses, scanSource } from "../../scripts/i18n/scan";

/** Fixtures for the rules `pnpm i18n:check` enforces. */

const en: Record<string, Tree> = {
  app: {
    save: "Save",
    brand: "Sifty Pro",
    count: "{count, plural, one {# task} other {# tasks}}",
    hello: "Hi {name}, open <b>Today</b>",
  },
};
const inProgress: LocaleMeta = { status: "in-progress" };
const complete: LocaleMeta = { status: "complete" };
const rules = (issues: { rule: string; key: string }[]) => issues.map((i) => `${i.rule} ${i.key}`);

describe("checkLocale", () => {
  const ru: Record<string, Tree> = {
    app: {
      save: "Сохранить",
      brand: "Sifty Pro",
      count: "{count, plural, one {# задача} few {# задачи} many {# задач} other {# задачи}}",
      hello: "Привет, {name}, открой <b>Сегодня</b>",
    },
  };

  it("passes a finished translation; brand-only values may equal English", () => {
    expect(checkLocale("ru", en, ru, complete, { terms: ["Sifty Pro"] })).toEqual([]);
  });

  it("flags missing keys, English leftovers, and missing plural categories when strict", () => {
    const partial = {
      app: { save: "Save", count: "{count, plural, one {# задача} other {# задачи}}" },
    };
    expect(rules(checkLocale("ru", en, partial, complete, { terms: ["Sifty Pro"] }))).toEqual([
      "missing-key app.brand",
      "missing-key app.hello",
      "identical-to-english app.save",
      "plural-categories app.count",
    ]);
  });

  it("in-progress locales skip the strict rules, so stubs pass CI", () => {
    expect(checkLocale("ru", en, en, inProgress, { terms: ["Sifty Pro"] })).toEqual([]);
  });

  it("--locale / --strict turns the strict rules on for an in-progress locale", () => {
    const issues = checkLocale("ru", en, en, inProgress, { terms: ["Sifty Pro"], strict: true });
    expect(rules(issues)).toContain("identical-to-english app.save");
    expect(rules(issues)).toContain("plural-categories app.count");
  });

  it("the per-locale allowlist accepts legitimate identical values", () => {
    const fr = { app: { ...en.app, save: "Enregistrer" } } as Record<string, Tree>;
    const fr2 = {
      app: {
        ...(fr.app as Tree),
        hello: "Salut {name}, ouvre <b>Aujourd’hui</b>",
        count: "{count, plural, one {# tâche} other {# tâches}}",
      },
    };
    const meta: LocaleMeta = { status: "complete", identical: ["app.brand"] };
    expect(checkLocale("fr", en, fr2, meta)).toEqual([]);
  });

  it("always flags broken structure, even in progress", () => {
    const broken = {
      app: {
        save: "",
        brand: "Sifty Pro",
        count: "{count, plural, one {# x}",
        hello: "Hola {nombre}",
        extra: "x",
      },
    };
    expect(rules(checkLocale("es", en, broken, inProgress))).toEqual([
      "empty app.save",
      "invalid-icu app.count",
      "placeholder-mismatch app.hello",
      "extra-key app.extra",
    ]);
  });

  it("progress counts translated keys", () => {
    expect(progress(en, ru)).toEqual({ translated: 3, total: 4 });
  });
});

describe("plural categories", () => {
  it("knows which CLDR categories everyday counts reach", () => {
    expect(requiredPluralCategories("en")).toEqual(["one", "other"]);
    expect(requiredPluralCategories("ru").sort()).toEqual(["few", "many", "one", "other"]);
    expect(requiredPluralCategories("ar").sort()).toEqual([
      "few",
      "many",
      "one",
      "other",
      "two",
      "zero",
    ]);
    expect(requiredPluralCategories("zh-CN")).toEqual(["other"]);
    expect(requiredPluralCategories("id")).toEqual(["other"]);
    // Spanish/French "many" only applies to millions; not required.
    expect(requiredPluralCategories("es")).toEqual(["one", "other"]);
  });

  it("=0 exact matches don't stand in for a category", () => {
    expect(missingPluralCategories("{n, plural, =0 {none} other {#}}", "en")).toEqual(["{n}: one"]);
    expect(missingPluralCategories("{n, selectordinal, one {#st} other {#th}}", "en")).toEqual([]);
  });
});

describe("code scan", () => {
  const scan = (code: string) => scanSource("x.tsx", code, ["Sifty"]).map((f) => f.rule);

  it("flags JSX text, user-facing attributes, and toasts", () => {
    expect(scan("const A = () => <p>Hello there</p>;")).toEqual(["hardcoded-text"]);
    expect(scan('const A = () => <input placeholder="Search tasks" />;')).toEqual([
      "hardcoded-text",
    ]);
    expect(scan('const A = () => <button aria-label="Close dialog" />;')).toEqual([
      "hardcoded-text",
    ]);
    expect(scan('toast("Saved your changes");')).toEqual(["hardcoded-text"]);
    expect(scan('const A = (ok: boolean) => <p>{ok ? "Done" : "Not yet"}</p>;')).toEqual([
      "hardcoded-text",
      "hardcoded-text",
    ]);
  });

  it("allows translated copy, brand terms, symbols, key caps, and i18n-ignore", () => {
    expect(scan('const A = () => <p>{t("hello")}</p>;')).toEqual([]);
    expect(scan("const A = () => <span>Sifty</span>;")).toEqual([]);
    expect(scan("const A = () => <span>· — 42%</span>;")).toEqual([]);
    expect(scan("const A = () => <Kbd>esc</Kbd>;")).toEqual([]);
    expect(
      scan('const A = () => (\n  // i18n-ignore\n  <input placeholder="sifty-…" />\n);'),
    ).toEqual([]);
    expect(scan('if (status === "Pending review") {}')).toEqual([]);
  });

  it("flags physical CSS, but not direction-neutral centering", () => {
    expect(scan('const A = () => <div className="ml-2 pr-4 text-left" />;')).toEqual([
      "physical-css",
      "physical-css",
      "physical-css",
    ]);
    expect(physicalClasses("ml-2 pr-4 text-left left-1/2 ms-2")).toEqual([
      "ml-2",
      "pr-4",
      "text-left",
    ]);
    expect(scan('const A = () => <div className="ms-2 pe-4 text-start start-0" />;')).toEqual([]);
    expect(scan("const A = () => <div style={{ marginLeft: 4 }} />;")).toEqual(["physical-css"]);
  });

  it("isCopy needs a real word", () => {
    expect(isCopy("Save")).toBe(true);
    expect(isCopy("  ")).toBe(false);
    expect(isCopy("→")).toBe(false);
    expect(isCopy("Sifty Pro", ["Sifty Pro"])).toBe(false);
  });
});
