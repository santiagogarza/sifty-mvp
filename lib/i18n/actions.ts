"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_PICKED_COOKIE, isLocale } from "./config";

const COOKIE_OPTIONS = {
  path: "/",
  maxAge: LOCALE_COOKIE_MAX_AGE,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

/**
 * Remember the language on this device (cookie). A pick from the switcher
 * (`picked`) is also marked for the signed-in app layout to copy onto the
 * account on its next render (`syncAccountLocale`), so other devices and
 * server-sent mail follow it. Kept free of auth and database imports: every
 * page with a switcher compiles this action.
 */
export async function setLocale(locale: string, picked = true): Promise<void> {
  if (!isLocale(locale)) throw new Error(`Unsupported locale: ${locale}`);
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, COOKIE_OPTIONS);
  if (picked) store.set(LOCALE_PICKED_COOKIE, locale, COOKIE_OPTIONS);
}

/** Drop the pick marker once the account has it, so the pick saves once. */
export async function clearLocalePick(): Promise<void> {
  (await cookies()).delete(LOCALE_PICKED_COOKIE);
}
