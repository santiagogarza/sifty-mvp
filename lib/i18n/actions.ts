"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, isLocale } from "./config";

/**
 * Remember the language on this device (cookie) and, when signed in, on the
 * account, so other devices and server-sent mail follow it too.
 */
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) throw new Error(`Unsupported locale: ${locale}`);
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  try {
    const [{ getSession }, { getRepos }] = await Promise.all([
      import("@/lib/auth/session"),
      import("@/lib/db/repos"),
    ]);
    const session = await getSession();
    if (session && session.user.locale !== locale) {
      await getRepos().users.setLocale(session.user.id, locale);
    }
  } catch (err) {
    const { reportError } = await import("@/lib/observability/report-error");
    reportError(err, { area: "i18n.setLocale" });
  }
}
