import { renderEmail } from "@/lib/email/templates";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { formatterFor, translatorFor } from "@/lib/i18n/server";
import { type DigestTask, formatDateKeyRange, pushPayloadFor } from "@/lib/notifications/digest";
import { CATALOGS } from "@/messages";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { missingPluralCategories } from "../../scripts/i18n/catalogs";

/** Collapses ICU's narrow and thin spaces so assertions read naturally. */
const plain = (s: string) => s.replace(/[\u202f\u2009\u00a0]/g, " ");

describe("plurals", () => {
  // CLDR categories: Russian has one/few/many, Arabic has all six.
  const ru = createTranslator({
    locale: "ru",
    messages: {
      tasks: "{count, plural, one {# задача} few {# задачи} many {# задач} other {# задачи}}",
    },
  });
  const ar = createTranslator({
    locale: "ar",
    messages: {
      tasks:
        "{count, plural, zero {لا مهام} one {مهمة واحدة} two {مهمتان} few {# مهام} many {# مهمة} other {# مهمة}}",
    },
  });

  it.each([
    [1, "1 задача"],
    [3, "3 задачи"],
    [5, "5 задач"],
    [21, "21 задача"],
    [1.5, "1,5 задачи"],
  ])("Russian %s → %s", (count, text) => {
    expect(ru("tasks", { count })).toBe(text);
  });

  it.each([
    [0, "لا مهام"],
    [1, "مهمة واحدة"],
    [2, "مهمتان"],
    [3, "3 مهام"],
    [11, "11 مهمة"],
    [100, "100 مهمة"],
  ])("Arabic %s → %s", (count, text) => {
    // CLDR's default numbering for `ar` is Latin digits; `ar-EG` style
    // Arabic-Indic digits would come from a regional locale.
    expect(ar("tasks", { count })).toBe(text);
  });

  // The catalog checks below hold whether a locale is still English or
  // already translated, so locale PRs never need to edit this file.
  const COUNTS = [0, 1, 2, 3, 5, 11, 21, 100, 101];
  const isEnglish = (locale: Locale) =>
    (CATALOGS[locale] as typeof CATALOGS.en).emails.push.onYourPlate ===
    CATALOGS.en.emails.push.onYourPlate;
  /** The words around the number, so "3 مهام" and "4 مهام" count as one form. */
  const form = (text: string) => text.replace(/[\d\u0660-\u0669\u09e6-\u09ef.,\s]+/g, " ").trim();

  it.each(LOCALES)("%s: catalog plurals render at every count", (locale) => {
    const t = translatorFor(locale, "emails");
    for (const count of COUNTS) {
      const text = t("push.onYourPlate", { count });
      expect(text).not.toMatch(/[{}]/);
      if (isEnglish(locale)) expect(text).toMatch(/task/);
    }
  });

  it.skipIf(isEnglish("ar"))("Arabic catalog uses all six plural categories", () => {
    const message = (CATALOGS.ar as typeof CATALOGS.en).emails.push.onYourPlate;
    expect(missingPluralCategories(message, "ar")).toEqual([]);
    const t = translatorFor("ar", "emails");
    // zero, one, two, few (3–10), many (11–99) read differently; `other`
    // (100) may legitimately share the `many` wording.
    const forms = [0, 1, 2, 3, 11].map((count) => form(t("push.onYourPlate", { count })));
    expect(new Set(forms).size).toBe(5);
    expect(form(t("push.onYourPlate", { count: 3 }))).toBe(
      form(t("push.onYourPlate", { count: 10 })),
    );
    expect(form(t("push.onYourPlate", { count: 11 }))).toBe(
      form(t("push.onYourPlate", { count: 99 })),
    );
  });

  it.skipIf(isEnglish("ru"))("Russian catalog uses one, few, and many", () => {
    const message = (CATALOGS.ru as typeof CATALOGS.en).emails.push.onYourPlate;
    expect(missingPluralCategories(message, "ru")).toEqual([]);
    const t = translatorFor("ru", "emails");
    const forms = [1, 3, 5].map((count) => form(t("push.onYourPlate", { count })));
    expect(new Set(forms).size).toBe(3);
    expect(form(t("push.onYourPlate", { count: 21 }))).toBe(forms[0]);
    expect(form(t("push.onYourPlate", { count: 22 }))).toBe(forms[1]);
    expect(form(t("push.onYourPlate", { count: 11 }))).toBe(forms[2]);
  });
});

describe("Intl formatting", () => {
  const when = new Date("2026-10-12T15:30:00Z");

  it("dates and times follow the locale", () => {
    const opts = { dateStyle: "long", timeZone: "UTC" } as const;
    expect(formatterFor("en").dateTime(when, opts)).toBe("October 12, 2026");
    expect(formatterFor("es").dateTime(when, opts)).toBe("12 de octubre de 2026");
    expect(formatterFor("ru").dateTime(when, opts)).toBe("12 октября 2026 г.");
    expect(formatterFor("zh-CN").dateTime(when, opts)).toBe("2026年10月12日");
    expect(plain(formatterFor("en").dateTime(when, { timeStyle: "short", timeZone: "UTC" }))).toBe(
      "3:30 PM",
    );
    expect(formatterFor("fr").dateTime(when, { timeStyle: "short", timeZone: "UTC" })).toBe(
      "15:30",
    );
  });

  it("relative times", () => {
    const now = new Date("2026-10-12T12:00:00Z");
    const day = new Date("2026-10-10T12:00:00Z");
    expect(formatterFor("en").relativeTime(day, now)).toBe("2 days ago");
    expect(formatterFor("es").relativeTime(day, now)).toBe("hace 2 días");
    expect(formatterFor("ru").relativeTime(day, now)).toBe("2 дня назад");
  });

  it("numbers and currency", () => {
    expect(formatterFor("en").number(1234567.5)).toBe("1,234,567.5");
    expect(plain(formatterFor("fr").number(1234567.5))).toBe("1 234 567,5");
    expect(formatterFor("hi").number(1234567)).toBe("12,34,567");
    expect(formatterFor("bn").number(1234567)).toBe("১২,৩৪,৫৬৭");
    const usd = { style: "currency", currency: "USD" } as const;
    expect(formatterFor("en").number(10, usd)).toBe("$10.00");
    expect(plain(formatterFor("pt-BR").number(10, usd))).toBe("US$ 10,00");
    expect(plain(formatterFor("es").number(10, usd))).toBe("10,00 US$");
  });

  it("units and brand badges come from Intl and the catalog, not code", () => {
    const ms = { style: "unit", unit: "millisecond", unitDisplay: "short" } as const;
    expect(formatterFor("en").number(450, ms)).toBe("450 ms");
    expect(formatterFor("ur").number(450, ms)).toBe("450 ملی سیکنڈ");
    expect(formatterFor("zh-CN").number(450, ms)).toBe("450毫秒");
    for (const locale of LOCALES) {
      const t = translatorFor(locale, "settings");
      expect(t("model.provider", { provider: "anthropic" })).toBe("Anthropic");
      expect(t("model.provider", { provider: "openai" })).toBe("OpenAI");
    }
  });

  it("lists use the locale's conjunctions instead of string joins", () => {
    expect(formatterFor("en").list(["a", "b", "c"], { type: "conjunction" })).toBe("a, b, and c");
    expect(formatterFor("es").list(["a", "b", "c"], { type: "conjunction" })).toBe("a, b y c");
  });

  it("date ranges collapse the shared month", () => {
    expect(plain(formatDateKeyRange("2026-10-05", "2026-10-11", "en"))).toBe("Oct 5 – 11");
    expect(plain(formatDateKeyRange("2026-10-05", "2026-10-11", "es"))).toBe("5–11 oct");
    expect(formatDateKeyRange("2026-10-05", "2026-10-11", "ar")).toBe("5–11 أكتوبر");
  });
});

describe("server-sent copy", () => {
  it("push payloads are translated and list-joined", () => {
    const task = (id: string) => ({ id, title: `Tarea ${id}` }) as DigestTask;
    const payload = pushPayloadFor({
      kind: "morning_plan",
      locale: "es",
      name: "Ana",
      dateKey: "2026-10-12",
      dateLabel: "lunes, 12 de octubre",
      overdue: [task("a")],
      dueToday: [task("b"), task("c")],
      today: [],
      focus: [],
      inboxCount: 0,
      away: null,
      appUrl: "https://s.test",
    });
    expect(payload.title).toBe("Tu plan para hoy");
    expect(payload.body).toBe("1 vencida y 2 vencen hoy. Primero: Tarea a");
  });

  it("emails render lang and dir for the recipient's language", async () => {
    const ar = await renderEmail("verify-email", {
      name: "Ana",
      verifyUrl: "https://s.test/verify",
      locale: "ar",
    });
    expect(ar.html).toMatch(/<html[^>]*lang="ar"/);
    expect(ar.html).toMatch(/<html[^>]*dir="rtl"/);

    const es = await renderEmail("verify-email", {
      name: "Ana",
      verifyUrl: "https://s.test/verify",
      locale: "es",
    });
    expect(es.subject).toBe("Confirma tu correo para Sifty");
    expect(es.html).toMatch(/dir="ltr"/);
    expect(es.text).toContain("Hola, Ana:");
  });
});
