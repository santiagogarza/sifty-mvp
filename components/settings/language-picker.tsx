"use client";

import { useSwitchLocale } from "@/components/i18n/use-switch-locale";
import { LOCALE_NAMES, localeDirection, menuLocales } from "@/lib/i18n/config";
import { cn } from "@/lib/utils/cn";
import { Check, Languages } from "lucide-react";

/**
 * Each offered language (`menuLocales`) as a card in Settings. Saved on this
 * device and on the account (see `useSwitchLocale`), so email and other
 * devices follow it.
 */
export function LanguagePicker() {
  const { active, pending, choose } = useSwitchLocale();

  return (
    <div className="grid grid-cols-2 gap-2 max-w-xl sm:grid-cols-3">
      {menuLocales(active).map((option) => {
        const isActive = option === active;
        return (
          <button
            key={option}
            type="button"
            lang={option}
            dir={localeDirection(option)}
            onClick={() => choose(option)}
            aria-pressed={isActive}
            disabled={pending}
            data-testid={`locale-option-${option}`}
            className={cn(
              "rounded-[var(--radius-md)] border px-3 py-3",
              "flex flex-col items-start gap-2 text-start transition-colors",
              "disabled:cursor-progress",
              isActive
                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                : "border-[var(--border)] hover:bg-[var(--surface-hover)]",
            )}
          >
            <Languages
              size={16}
              className={isActive ? "text-[var(--accent)]" : "text-[var(--fg-muted)]"}
            />
            <span className="flex items-center gap-1.5 text-[13.5px] text-[var(--fg)]">
              {LOCALE_NAMES[option]}
              {isActive ? <Check size={12} className="text-[var(--accent)]" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
