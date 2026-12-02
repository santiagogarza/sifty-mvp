import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_LOCALE, LOCALES, LOCALE_ENGLISH_NAMES, isLocale } from "../../lib/i18n/config";
import { CATALOGS } from "../../messages";
import terms from "../../messages/terms.json";
import { type Issue, type LocaleMeta, type Tree, checkLocale, progress } from "./catalogs";
import { type Finding, scanSource } from "./scan";

/**
 * `pnpm i18n:check` — the i18n gate (part of `pnpm lint`, so CI runs it).
 *
 *   pnpm i18n:check                 code scan + every locale (complete
 *                                   locales strictly, in-progress ones for
 *                                   structure only)
 *   pnpm i18n:check --locale ru     only Russian, strictly: every key
 *                                   translated, plural categories, no
 *                                   English left (what a translation PR runs)
 *   pnpm i18n:check --strict        every locale strictly (release gate)
 *   pnpm i18n:check --scan          only the hardcoded-string / RTL scan
 */

const ROOT = path.resolve(import.meta.dirname, "../..");

/** Where user-facing copy lives. Tests, scripts, and AI prompts are out of scope. */
const SCAN_GLOBS = [
  "app/**/*.tsx",
  "app/**/*.ts",
  "components/**/*.tsx",
  "components/**/*.ts",
  "lib/email/templates/*.tsx",
];

/** Called by schedulers and webhooks, never shown to a person. */
const MACHINE_ROUTES = [
  "app/.well-known/",
  "app/api/cron/",
  "app/api/stripe/webhook/",
  "app/api/health/",
];

export function scanCode(): Finding[] {
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", ...SCAN_GLOBS],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  )
    .split("\n")
    .filter(Boolean)
    .filter((f) => !MACHINE_ROUTES.some((prefix) => f.startsWith(prefix)));
  return files.flatMap((file) =>
    scanSource(file, readFileSync(path.join(ROOT, file), "utf8"), terms.terms),
  );
}

export function readMeta(locale: string): LocaleMeta {
  if (locale === DEFAULT_LOCALE) return { status: "complete", identical: [] };
  return JSON.parse(readFileSync(path.join(ROOT, "messages", locale, "meta.json"), "utf8"));
}

export function checkCatalogs(locales: readonly string[], strict: boolean): Issue[] {
  const english = CATALOGS.en as unknown as Record<string, Tree>;
  return locales.flatMap((locale) =>
    checkLocale(
      locale,
      english,
      (CATALOGS as Record<string, Record<string, Tree>>)[locale] ?? {},
      readMeta(locale),
      { terms: terms.terms, strict: strict || undefined },
    ),
  );
}

function main(): void {
  const { values } = parseArgs({
    options: {
      locale: { type: "string", short: "l", multiple: true },
      strict: { type: "boolean", default: false },
      scan: { type: "boolean", default: false },
      quiet: { type: "boolean", short: "q", default: false },
    },
  });

  const requested = (values.locale ?? []).flatMap((l) => l.split(",")).filter(Boolean);
  for (const l of requested) {
    if (!isLocale(l)) {
      console.error(`Unknown locale "${l}". Known: ${LOCALES.join(", ")}`);
      process.exit(2);
    }
  }
  const perLocale = requested.length > 0;
  const locales = perLocale ? requested : [...LOCALES];
  const strict = values.strict || perLocale;

  const findings = values.scan || !perLocale ? scanCode() : [];
  const issues = values.scan ? [] : checkCatalogs(locales, strict);

  for (const f of findings) {
    const fix =
      f.rule === "physical-css"
        ? "use a logical class (ms-/me-/ps-/pe-/start-/end-/text-start)"
        : "move to messages/en";
    console.log(`${f.file}:${f.line}  ${f.rule}  ${f.text}  → ${fix}`);
  }

  const byLocale = new Map<string, Issue[]>();
  for (const issue of issues)
    byLocale.set(issue.locale, [...(byLocale.get(issue.locale) ?? []), issue]);
  for (const [locale, list] of byLocale) {
    console.log(
      `\n${locale} (${LOCALE_ENGLISH_NAMES[locale as keyof typeof LOCALE_ENGLISH_NAMES]}): ${list.length} issue(s)`,
    );
    const shown = values.quiet ? list.slice(0, 20) : list;
    for (const i of shown) console.log(`  ${i.rule.padEnd(22)} ${i.key}  ${i.detail}`);
    if (shown.length < list.length) console.log(`  … ${list.length - shown.length} more`);
  }

  if (!values.scan) {
    console.log("\nLocale        status        translated");
    for (const locale of locales) {
      if (locale === DEFAULT_LOCALE) continue;
      const p = progress(
        CATALOGS.en as unknown as Record<string, Tree>,
        (CATALOGS as Record<string, Record<string, Tree>>)[locale] ?? {},
      );
      const pct = p.total ? Math.floor((p.translated / p.total) * 100) : 0;
      console.log(
        `${locale.padEnd(13)} ${readMeta(locale).status.padEnd(13)} ${p.translated}/${p.total} (${pct}%)`,
      );
    }
  }

  const failed = findings.length + issues.length;
  if (failed) {
    console.error(
      `\ni18n check failed: ${findings.length} code finding(s), ${issues.length} catalog issue(s).`,
    );
    console.error("See messages/README.md for how to fix each rule.");
    process.exit(1);
  }
  console.log("\ni18n check passed.");
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) main();
