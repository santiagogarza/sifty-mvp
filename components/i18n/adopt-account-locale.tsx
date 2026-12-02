"use client";

import { clearLocalePick, setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import * as React from "react";

/**
 * On a device that has never picked a language, take the account's saved
 * one: store it as this device's cookie (not as a pick, so this device never
 * writes it back), then re-render in it.
 */
export function AdoptAccountLocale({ locale }: { locale: Locale }) {
  const router = useRouter();
  React.useEffect(() => {
    let cancelled = false;
    void setLocale(locale, false).then(() => {
      if (!cancelled) router.refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [locale, router]);
  return null;
}

/** The account has this device's pick now; stop offering it. */
export function ClearLocalePick() {
  React.useEffect(() => {
    void clearLocalePick();
  }, []);
  return null;
}
