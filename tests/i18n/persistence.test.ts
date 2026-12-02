import type { UserProfile } from "@/lib/domain/types";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTestRepos } from "../setup";

const jar = new Map<string, { value: string; options?: Record<string, unknown> }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      jar.set(name, { value, options });
    },
  }),
  headers: async () => new Headers(),
}));

let sessionUser: UserProfile | null = null;
vi.mock("@/lib/auth/session", () => ({
  getSession: async () => (sessionUser ? { user: sessionUser } : null),
}));

const { setLocale } = await import("@/lib/i18n/actions");
const { syncAccountLocale, recipientLocale } = await import("@/lib/i18n/server");
const { middleware } = await import("@/middleware");

async function makeUser(email: string): Promise<UserProfile> {
  return getTestRepos().users.create({ email, displayName: "Ana", isCreator: false });
}

beforeEach(() => {
  jar.clear();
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
    expect(await syncAccountLocale(sessionUser)).toBeNull();
    expect((await getTestRepos().users.getById(sessionUser.id))?.locale).toBe("ru");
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
    await getTestRepos().users.setLocale(user.id, "ru");
    const saved = (await getTestRepos().users.getById(user.id))!;
    jar.set("NEXT_LOCALE", { value: "ar" });
    expect(await syncAccountLocale(saved)).toBeNull();
    jar.set("sifty-locale-picked", { value: "ru" });
    expect(await syncAccountLocale(saved)).toBeNull();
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
    await getTestRepos().users.setLocale(user.id, "ar");
    const saved = await getTestRepos().users.getById(user.id);
    expect(await syncAccountLocale(saved!)).toBe("ar");
    jar.set("NEXT_LOCALE", { value: "ar" });
    expect(await syncAccountLocale(saved!)).toBeNull();
  });
});

describe("recipientLocale (email and push)", () => {
  it("uses the account's saved language first", async () => {
    const user = await makeUser("mail@example.com");
    await getTestRepos().users.setLocale(user.id, "pt-BR");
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
