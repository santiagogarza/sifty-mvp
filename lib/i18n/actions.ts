"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_PICKED_COOKIE, isLocale } from "./config";

/**
 * Remember the language on this device (cookie). The signed-in app layout
 * copies it onto the account on its next render (`syncAccountLocale`), so
 * other devices and server-sent mail follow it too. Kept free of auth and
 * database imports: every page with a switcher compiles this action.
 */
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) throw new Error(`Unsupported locale: ${locale}`);
  const store = await cookies();
  const options = {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
  store.set(LOCALE_COOKIE, locale, options);
  store.set(LOCALE_PICKED_COOKIE, locale, options);
}
