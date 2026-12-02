"use client";

import { setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import * as React from "react";

/**
 * On a device that has never picked a language, take the account's saved
 * one: store it as this device's cookie, then re-render in it.
 */
export function AdoptAccountLocale({ locale }: { locale: Locale }) {
  const router = useRouter();
  React.useEffect(() => {
    let cancelled = false;
    void setLocale(locale).then(() => {
      if (!cancelled) router.refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [locale, router]);
  return null;
}
