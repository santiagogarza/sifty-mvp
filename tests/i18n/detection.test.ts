import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_NAMES,
  isLocale,
  localeDirection,
  matchLocale,
  negotiateLocale,
} from "@/lib/i18n/config";
import { localeOrDefault, resolveLocale } from "@/lib/i18n/resolve";
import { errorText, requestLocale } from "@/lib/i18n/server";
import { describe, expect, it } from "vitest";

describe("registered locales", () => {
  it("are English plus the ten target languages", () => {
    expect([...LOCALES].sort()).toEqual(
      ["ar", "bn", "en", "es", "fr", "hi", "id", "pt-BR", "ru", "ur", "zh-CN"].sort(),
    );
    expect(DEFAULT_LOCALE).toBe("en");
  });

  it("each names itself in its own script", () => {
    expect(LOCALE_NAMES.ar).toBe("العربية");
    expect(LOCALE_NAMES.ru).toBe("Русский");
    expect(LOCALE_NAMES["zh-CN"]).toBe("简体中文");
    for (const locale of LOCALES) expect(LOCALE_NAMES[locale]).toBeTruthy();
  });

  it("only Arabic and Urdu are right-to-left", () => {
    const rtl = LOCALES.filter((l) => localeDirection(l) === "rtl");
    expect(rtl.sort()).toEqual(["ar", "ur"]);
  });

  it("isLocale rejects anything unregistered", () => {
    expect(isLocale("pt-BR")).toBe(true);
    expect(isLocale("pt")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("matchLocale", () => {
  it.each([
    ["pt-BR", "pt-BR"],
    ["pt-br", "pt-BR"],
    ["pt_PT", "pt-BR"],
    ["es-MX", "es"],
    ["zh", "zh-CN"],
    ["zh-Hans-SG", "zh-CN"],
    ["ar-EG", "ar"],
    ["ur-PK", "ur"],
    ["bn-IN", "bn"],
    ["id-ID", "id"],
  ])("%s → %s", (tag, locale) => {
    expect(matchLocale(tag)).toBe(locale);
  });

  it.each(["zh-TW", "zh-Hant", "zh-HK", "de", "*", "", null])(
    "%s has no supported match",
    (tag) => {
      expect(matchLocale(tag)).toBeNull();
    },
  );
});

describe("negotiateLocale (Accept-Language)", () => {
  it("honors q-values over header order", () => {
    expect(negotiateLocale("de-DE,de;q=0.9,ru;q=0.8,en;q=0.7")).toBe("ru");
    expect(negotiateLocale("en;q=0.5, hi;q=0.9")).toBe("hi");
  });

  it("keeps header order between equal weights and skips q=0", () => {
    expect(negotiateLocale("fr-CA, es")).toBe("fr");
    expect(negotiateLocale("ar;q=0, bn")).toBe("bn");
  });

  it("returns null when nothing is supported", () => {
    expect(negotiateLocale("de, it;q=0.8")).toBeNull();
    expect(negotiateLocale(null)).toBeNull();
  });
});

describe("resolveLocale", () => {
  it("prefers the ?lang link, then cookie, then account, then browser", () => {
    const all = { query: "ar", cookie: "fr", account: "ru", acceptLanguage: "hi" };
    expect(resolveLocale(all)).toEqual({ locale: "ar", source: "query" });
    expect(resolveLocale({ ...all, query: null })).toEqual({ locale: "fr", source: "cookie" });
    expect(resolveLocale({ ...all, query: null, cookie: null })).toEqual({
      locale: "ru",
      source: "account",
    });
    expect(resolveLocale({ acceptLanguage: "hi-IN,en;q=0.5" })).toEqual({
      locale: "hi",
      source: "browser",
    });
    expect(resolveLocale({})).toEqual({ locale: "en", source: "default" });
  });

  it("ignores junk in any signal and falls through", () => {
    expect(resolveLocale({ query: "xx", cookie: "<script>", acceptLanguage: "ur" }).locale).toBe(
      "ur",
    );
  });

  it("localeOrDefault coerces stored values", () => {
    expect(localeOrDefault("bn")).toBe("bn");
    expect(localeOrDefault("klingon")).toBe("en");
    expect(localeOrDefault(null)).toBe("en");
  });
});

describe("requestLocale / errorText", () => {
  const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });

  it("reads ?lang, the cookie, and Accept-Language from a route request", () => {
    expect(requestLocale(req("https://s.test/api/x?lang=ru"))).toBe("ru");
    expect(requestLocale(req("https://s.test/api/x", { cookie: "a=1; NEXT_LOCALE=ar" }))).toBe(
      "ar",
    );
    expect(requestLocale(req("https://s.test/api/x", { "accept-language": "es-AR" }))).toBe("es");
    expect(requestLocale(null, { locale: "fr" })).toBe("fr");
    expect(requestLocale(undefined)).toBe("en");
  });

  it("the account's language beats the browser but not an explicit cookie", () => {
    const r = req("https://s.test/api/x", { "accept-language": "hi" });
    expect(requestLocale(r, { locale: "id" })).toBe("id");
    const withCookie = req("https://s.test/api/x", { cookie: "NEXT_LOCALE=es" });
    expect(requestLocale(withCookie, { locale: "id" })).toBe("es");
  });

  it("API errors come back in the requester's language", () => {
    expect(errorText(req("https://s.test/api/x"), "notSignedIn")).toBe("Not signed in");
    expect(errorText(req("https://s.test/api/x?lang=es"), "notSignedIn")).toBe(
      "No has iniciado sesión",
    );
    // Untranslated locales fall back to English rather than a raw key.
    expect(errorText(req("https://s.test/api/x?lang=bn"), "notSignedIn")).toBe("Not signed in");
  });
});
