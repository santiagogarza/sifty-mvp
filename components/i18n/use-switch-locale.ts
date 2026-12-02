"use client";

import { setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/config";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import * as React from "react";

/**
 * Switch language: a server action stores the choice (cookie, and the
 * account when signed in), then a refresh re-renders the server tree in the
 * new language without a full reload, so open sheets and drafts survive.
 * `active` reflects the pick immediately while the refresh is in flight.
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
        router.refresh();
      });
    },
    [active, router],
  );

  return { active, pending, choose };
}
