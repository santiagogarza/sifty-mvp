import type { UserProfile } from "@/lib/domain/types";
import { createFormatter, createTranslator } from "next-intl";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE, type Locale, isLocale, localeDirection } from "./config";
import { type Messages, getMessages } from "./messages";
import { localeOrDefault, resolveLocale } from "./resolve";

/**
 * Translation outside React: route handlers, emails, push payloads, cron
 * jobs. Pure (no request scope needed), so it works in tests and in
 * background work where `getTranslations` cannot.
 */

type Namespace = keyof Messages;

export function translatorFor<N extends Namespace>(locale: Locale, namespace: N) {
  return createTranslator({ locale, messages: getMessages(locale), namespace });
}

export function formatterFor(locale: Locale, timeZone = "UTC") {
  return createFormatter({ locale, timeZone });
}

export { localeDirection, localeOrDefault };

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * The language a request should be answered in: the `?lang=` link, the
 * locale cookie, the account's saved language (when the caller has the
 * session), then `Accept-Language`.
 */
export function requestLocale(
  req?: Request | null,
  user?: Pick<UserProfile, "locale"> | null,
): Locale {
  if (!req) return localeOrDefault(user?.locale);
  let query: string | null = null;
  try {
    query = new URL(req.url).searchParams.get("lang");
  } catch {
    query = null;
  }
  return resolveLocale({
    query,
    cookie: readCookie(req.headers.get("cookie"), LOCALE_COOKIE),
    account: user?.locale ?? null,
    acceptLanguage: req.headers.get("accept-language"),
  }).locale;
}

type ErrorKey = Parameters<ReturnType<typeof translatorFor<"errors">>>[0];

/**
 * A JSON error response whose `error` is in the requester's language. The
 * client shows `error` verbatim (toasts, form errors), so every message a
 * person can see goes through here.
 */
export function apiError(
  req: Request | null | undefined,
  key: ErrorKey,
  status: number,
  options: { extra?: Record<string, unknown>; values?: Record<string, string | number> } = {},
): NextResponse {
  return NextResponse.json(
    { error: errorText(req, key, options.values), ...options.extra },
    { status },
  );
}

export function errorText(
  req: Request | null | undefined,
  key: ErrorKey,
  values?: Record<string, string | number>,
): string {
  const t = translatorFor(requestLocale(req), "errors");
  return t(key, values as never);
}

/**
 * Save this device's explicit language on the account when they differ, so
 * a choice made before signing in (or on the marketing site) also reaches
 * other devices and server-sent mail. Never fails the render.
 */
export async function syncAccountLocale(user: UserProfile): Promise<void> {
  try {
    const { cookies } = await import("next/headers");
    const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
    if (!isLocale(chosen) || chosen === user.locale) return;
    const { getRepos } = await import("@/lib/db/repos");
    await getRepos().users.setLocale(user.id, chosen);
  } catch {
    // Best effort: the cookie still drives this device.
  }
}

/**
 * The language to write to someone in when they are not looking at a page
 * (email, push): their account's saved language, else the language of the
 * request that triggered the send (sign-up, password reset), else English.
 */
export async function recipientLocale(who: {
  userId?: string | null;
  email?: string | null;
  request?: Request | null;
}): Promise<Locale> {
  let saved: string | null | undefined;
  try {
    const { getRepos } = await import("@/lib/db/repos");
    const users = getRepos().users;
    const user = who.userId
      ? await users.getById(who.userId)
      : who.email
        ? await users.getByEmail(who.email)
        : null;
    saved = user?.locale;
  } catch {
    saved = null;
  }
  if (isLocale(saved)) return saved;
  let request = who.request ?? null;
  if (!request) {
    try {
      const { headers } = await import("next/headers");
      request = new Request("http://localhost/", { headers: await headers() });
    } catch {
      request = null;
    }
  }
  return requestLocale(request);
}
