import { renderEmail } from "@/lib/email/templates";
import { formatterFor, translatorFor } from "@/lib/i18n/server";
import { type DigestTask, formatDateKeyRange, pushPayloadFor } from "@/lib/notifications/digest";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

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

  it("English catalog plurals still render under ru/ar rules until translated", () => {
    for (const locale of ["ru", "ar"] as const) {
      const t = translatorFor(locale, "emails");
      if (!/task/.test(t("push.onYourPlate", { count: 1 }))) continue;
      for (const count of [0, 1, 2, 5, 11, 101]) {
        expect(t("push.onYourPlate", { count })).toMatch(/task/);
      }
    }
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
