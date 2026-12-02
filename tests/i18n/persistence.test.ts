import type { UserProfile } from "@/lib/domain/types";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTestRepos } from "../setup";

type Jar = Map<string, { value: string; options?: Record<string, unknown> }>;
let jar: Jar = new Map();
let requestHeaders = new Headers();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      jar.set(name, { value, options });
    },
    delete: (name: string) => {
      jar.delete(name);
    },
  }),
  headers: async () => requestHeaders,
}));

let sessionUser: UserProfile | null = null;
vi.mock("@/lib/auth/session", () => ({
  getSession: async () => (sessionUser ? { user: sessionUser } : null),
}));

const { setLocale, clearLocalePick } = await import("@/lib/i18n/actions");
const { syncAccountLocale, recipientLocale } = await import("@/lib/i18n/server");
const { middleware } = await import("@/middleware");

async function makeUser(email: string): Promise<UserProfile> {
  return getTestRepos().users.create({ email, displayName: "Ana", isCreator: false });
}

beforeEach(() => {
  jar = new Map();
  requestHeaders = new Headers();
  sessionUser = null;
  vi.stubEnv("SIFTY_DISABLE_AUTH", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("setLocale (the switcher's server action)", () => {
  it("stores the choice in a year-long cookie when signed out", async () => {
    await setLocale("ar");
    for (const name of ["NEXT_LOCALE", "sifty-locale-picked"]) {
      expect(jar.get(name)?.value).toBe("ar");
      expect(jar.get(name)?.options).toMatchObject({
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
  });

  it("reaches the account through the app layout's sync", async () => {
    sessionUser = await makeUser("persist@example.com");
    await setLocale("ru");
    expect(jar.get("NEXT_LOCALE")?.value).toBe("ru");
    expect(await syncAccountLocale(sessionUser)).toEqual({ clearPick: "ru" });
    expect(await getTestRepos().users.getById(sessionUser.id)).toMatchObject({
      locale: "ru",
      localePicked: true,
    });
  });

  it("rejects unsupported locales without touching the cookie", async () => {
    await expect(setLocale("xx")).rejects.toThrow(/Unsupported locale/);
    expect(jar.has("NEXT_LOCALE")).toBe(false);
  });
});

describe("syncAccountLocale", () => {
  it("copies a choice made while signed out onto the account", async () => {
    const user = await makeUser("sync@example.com");
    jar.set("NEXT_LOCALE", { value: "hi" });
    jar.set("sifty-locale-picked", { value: "hi" });
    await syncAccountLocale(user);
    expect((await getTestRepos().users.getById(user.id))?.locale).toBe("hi");
  });

  it("keeps a language from a ?lang= link on this device only", async () => {
    const user = await makeUser("link@example.com");
    await getTestRepos().users.setLocale(user.id, "ru", true);
    const saved = (await getTestRepos().users.getById(user.id))!;
    jar.set("NEXT_LOCALE", { value: "ar" });
    expect(await syncAccountLocale(saved)).toBeNull();
    jar.set("sifty-locale-picked", { value: "ru" });
    expect(await syncAccountLocale(saved)).toEqual({ clearPick: "ar" });
    expect((await getTestRepos().users.getById(user.id))?.locale).toBe("ru");
  });

  it("leaves the account alone without a valid cookie", async () => {
    const user = await makeUser("nosync@example.com");
    jar.set("NEXT_LOCALE", { value: "nope" });
    expect(await syncAccountLocale(user)).toBeNull();
    expect((await getTestRepos().users.getById(user.id))?.locale ?? null).toBeNull();
  });

  it("hands a new device the account's language to adopt", async () => {
    const user = await makeUser("adopt@example.com");
    await getTestRepos().users.setLocale(user.id, "ar", true);
    const saved = await getTestRepos().users.getById(user.id);
    expect(await syncAccountLocale(saved!)).toEqual({ adopt: "ar" });
    await setLocale("ar", false);
    expect(jar.has("sifty-locale-picked")).toBe(false);
    expect(await syncAccountLocale(saved!)).toBeNull();
  });

  it("saves each pick once, so two devices don't overwrite each other", async () => {
    const user = await makeUser("two-devices@example.com");
    const account = async () => (await getTestRepos().users.getById(user.id))!;
    const render = async () => {
      if ((await syncAccountLocale(await account()))?.clearPick) await clearLocalePick();
    };
    const laptop: Jar = new Map();
    const phone: Jar = new Map();

    jar = laptop;
    await setLocale("es");
    await render();
    expect((await account()).locale).toBe("es");

    jar = phone;
    await setLocale("fr");
    await render();
    expect((await account()).locale).toBe("fr");

    jar = laptop;
    await render();
    await render();
    expect((await account()).locale).toBe("fr");
    expect(laptop.get("NEXT_LOCALE")?.value).toBe("es");
  });

  it("marks an inferred language as picked when the same one is picked", async () => {
    const user = await makeUser("same-pick@example.com");
    await getTestRepos().users.setLocale(user.id, "es", false);
    await setLocale("es");
    const saved = (await getTestRepos().users.getById(user.id))!;
    expect(await syncAccountLocale(saved)).toEqual({ clearPick: "es" });
    expect(await getTestRepos().users.getById(user.id)).toMatchObject({
      locale: "es",
      localePicked: true,
    });
  });

  it("saves each pick on one page, even when it changes twice", async () => {
    const user = await makeUser("repeat@example.com");
    const keys: string[] = [];
    for (const locale of ["es", "en", "es"]) {
      await setLocale(locale);
      const sync = await syncAccountLocale((await getTestRepos().users.getById(user.id))!);
      if (sync?.clearPick) {
        keys.push(sync.clearPick);
        await clearLocalePick();
      }
    }
    expect(keys).toEqual(["es", "en", "es"]);
    expect(jar.has("sifty-locale-picked")).toBe(false);
    expect((await getTestRepos().users.getById(user.id))?.locale).toBe("es");
  });

  it("gives an account with no language the browser's, for mail only", async () => {
    const user = await makeUser("browser@example.com");
    requestHeaders = new Headers({ "accept-language": "es-MX,es;q=0.9" });
    expect(await syncAccountLocale(user)).toBeNull();
    const saved = (await getTestRepos().users.getById(user.id))!;
    expect(saved).toMatchObject({ locale: "es", localePicked: false });
    expect(await recipientLocale({ userId: user.id })).toBe("es");

    jar = new Map();
    requestHeaders = new Headers({ "accept-language": "en-US" });
    expect(await syncAccountLocale(saved)).toBeNull();
    expect((await getTestRepos().users.getById(user.id))?.locale).toBe("es");

    const other = await makeUser("browser-de@example.com");
    requestHeaders = new Headers({ "accept-language": "de-DE" });
    await syncAccountLocale(other);
    expect((await getTestRepos().users.getById(other.id))?.locale ?? null).toBeNull();
  });
});

describe("recipientLocale (email and push)", () => {
  it("uses the account's saved language first", async () => {
    const user = await makeUser("mail@example.com");
    await getTestRepos().users.setLocale(user.id, "pt-BR", false);
    expect(await recipientLocale({ userId: user.id })).toBe("pt-BR");
    expect(await recipientLocale({ email: "mail@example.com" })).toBe("pt-BR");
  });

  it("falls back to the triggering request, then English", async () => {
    const req = new Request("https://s.test/api/auth/sign-up", {
      headers: { "accept-language": "es-AR" },
    });
    expect(await recipientLocale({ email: "new@example.com", request: req })).toBe("es");
    expect(await recipientLocale({ email: "new@example.com" })).toBe("en");
  });
});

describe("middleware ?lang=", () => {
  it("remembers the language from a link and renders this request in it", async () => {
    const res = await middleware(new NextRequest("http://localhost/pricing?lang=ar"));
    expect(res.cookies.get("NEXT_LOCALE")?.value).toBe("ar");
    expect(res.headers.get("x-middleware-request-x-sifty-locale")).toBe("ar");
    expect(res.cookies.get("sifty-locale-picked")).toBeUndefined();
  });

  it("normalizes tags and ignores unsupported ones", async () => {
    const ok = await middleware(new NextRequest("http://localhost/sign-in?lang=zh-hans"));
    expect(ok.cookies.get("NEXT_LOCALE")?.value).toBe("zh-CN");
    const bad = await middleware(new NextRequest("http://localhost/sign-in?lang=klingon"));
    expect(bad.cookies.get("NEXT_LOCALE")).toBeUndefined();
  });

  it("keeps the cookie on the sign-in redirect from a protected page", async () => {
    const res = await middleware(new NextRequest("http://localhost/today?lang=ur"));
    expect(res.status).toBe(307);
    expect(res.cookies.get("NEXT_LOCALE")?.value).toBe("ur");
  });
});
