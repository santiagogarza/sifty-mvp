import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, LOCALE_HEADER } from "./config";
import { getMessages } from "./messages";
import { resolveLocale } from "./resolve";

/**
 * Per-request i18n config for next-intl (wired in `next.config.ts`).
 *
 * Sifty does not put the locale in the URL path: the language is a personal
 * preference, so links and bookmarks stay the same in every language.
 * `?lang=xx` (handled in middleware) switches it from a link, which is what
 * the hreflang alternates on public pages point at.
 */
export default getRequestConfig(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const cookie = cookieStore.get(LOCALE_COOKIE)?.value;
  const query = headerList.get(LOCALE_HEADER);
  const { locale } = resolveLocale({
    query,
    cookie,
    account: !query && !cookie ? await accountLocale() : null,
    acceptLanguage: headerList.get("accept-language"),
  });
  return { locale, messages: getMessages(locale) };
});

/**
 * The signed-in account's saved language, for a device that has no cookie
 * yet. Only reached without a locale cookie; `getSession` itself skips the
 * database when there is no session cookie.
 */
async function accountLocale(): Promise<string | null> {
  try {
    const { getSession } = await import("@/lib/auth/session");
    return (await getSession())?.user.locale ?? null;
  } catch {
    return null;
  }
}
