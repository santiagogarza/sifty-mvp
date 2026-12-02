"use client";

import { setLocale } from "@/lib/i18n/actions";
import { LOCALE_QUERY_PARAM, type Locale } from "@/lib/i18n/config";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import * as React from "react";

/**
 * Switch language: a server action stores the choice (cookie, and the
 * account when signed in), then a refresh re-renders the server tree in the
 * new language without a full reload, so open sheets and drafts survive.
 * `active` reflects the pick immediately while the refresh is in flight.
 * A `?lang=` in the address would outrank the new cookie, so it is dropped.
 */
export function useSwitchLocale() {
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [chosen, setChosen] = React.useState<Locale>(locale);
  const active = pending ? chosen : locale;

  const choose = React.useCallback(
    (next: Locale) => {
      if (next === active) return;
      setChosen(next);
      startTransition(async () => {
        await setLocale(next);
        const url = new URL(window.location.href);
        if (url.searchParams.has(LOCALE_QUERY_PARAM)) {
          url.searchParams.delete(LOCALE_QUERY_PARAM);
          router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
        } else {
          router.refresh();
        }
      });
    },
    [active, router],
  );

  return { active, pending, choose };
}
