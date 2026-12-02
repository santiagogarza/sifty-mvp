import { createFormatter, createTranslator } from "next-intl";
import type { Locale } from "./config";
import { type Messages, getMessages } from "./messages";

/**
 * Translation outside React: route handlers, emails, push payloads, cron
 * jobs, seed data. Pure (no request scope, no database), so it works in
 * tests, background work, and modules a client component also imports.
 */

type Namespace = keyof Messages;

export function translatorFor<N extends Namespace>(locale: Locale, namespace: N) {
  return createTranslator({ locale, messages: getMessages(locale), namespace });
}

export function formatterFor(locale: Locale, timeZone = "UTC") {
  return createFormatter({ locale, timeZone });
}
