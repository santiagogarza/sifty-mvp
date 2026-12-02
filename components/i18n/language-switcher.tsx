"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LOCALE_NAMES, localeDirection, menuLocales } from "@/lib/i18n/config";
import { cn } from "@/lib/utils/cn";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { useSwitchLocale } from "./use-switch-locale";

/**
 * Compact language menu for headers and footers (marketing, auth, app top
 * bar). Each option is written in its own language and script, so a
 * visitor who can't read the current language can still find theirs.
 */
export function LanguageSwitcher({
  className,
  showLabel = true,
  align = "end",
}: {
  className?: string;
  /** Show the current language's name next to the icon (hidden on phones). */
  showLabel?: boolean;
  align?: "start" | "center" | "end";
}) {
  const t = useTranslations("common.language");
  const { active, pending, choose } = useSwitchLocale();
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5",
          "text-[13px] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
          "transition-colors disabled:cursor-progress",
          className,
        )}
        aria-label={t("change", { language: LOCALE_NAMES[active] })}
        disabled={pending}
        data-testid="language-switcher"
      >
        <Languages size={15} aria-hidden />
        {showLabel ? (
          <span lang={active} className="hidden sm:inline">
            {LOCALE_NAMES[active]}
          </span>
        ) : null}
        <ChevronDown size={12} aria-hidden className="opacity-60" />
      </PopoverTrigger>
      <PopoverContent align={align} className="w-60 max-h-[70dvh] overflow-y-auto">
        <p className="px-2.5 pb-1.5 pt-1 text-eyebrow">{t("label")}</p>
        <ul aria-label={t("label")} className="flex flex-col">
          {menuLocales(active).map((option) => {
            const isActive = option === active;
            return (
              <li key={option}>
                <button
                  type="button"
                  lang={option}
                  dir={localeDirection(option)}
                  aria-current={isActive ? "true" : undefined}
                  data-testid={`language-option-${option}`}
                  onClick={() => {
                    setOpen(false);
                    choose(option);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-2.5 py-2",
                    "text-start text-[13.5px] transition-colors",
                    isActive
                      ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                  )}
                >
                  <span>{LOCALE_NAMES[option]}</span>
                  {isActive ? (
                    <Check size={13} aria-hidden className="text-[var(--accent)]" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
