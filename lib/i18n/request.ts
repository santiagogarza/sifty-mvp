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
 *
 * This runs on every route, so it reads only the request: no session, no
 * database. The account's saved language reaches a new device through the
 * signed-in app layout, which turns it into the cookie (`AdoptAccountLocale`).
 */
export default getRequestConfig(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const { locale } = resolveLocale({
    query: headerList.get(LOCALE_HEADER),
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
  });
  return { locale, messages: getMessages(locale) };
});
