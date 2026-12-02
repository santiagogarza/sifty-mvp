"use client";

import { useOpenDecisionCount } from "@/components/decisions/decisions-sync";
import { STATUS_ICONS } from "@/components/tasks/status-icon";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";
import { STATUS_VIEWS } from "@/lib/domain/status";
import type { Lifecycle } from "@/lib/domain/types";
import { type Locale, localeDirection } from "@/lib/i18n/config";
import { type TaskCounts, useTaskCounts } from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { Brain, MessageCircleQuestion, Settings, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  count?: number;
}

/** Which count backs each status view. Done deliberately shows no badge. */
const STATUS_COUNT_KEY: Partial<Record<Lifecycle, keyof TaskCounts>> = {
  inbox: "inbox",
  active: "focus",
  waiting: "waiting",
  someday: "someday",
};

export function Sidebar() {
  const pathname = usePathname();
  const counts = useTaskCounts();
  const hydrated = useStore((s) => s.hydrated);
  const openDecisions = useOpenDecisionCount();
  const t = useTranslations("shell.nav");
  const tStatus = useTranslations("common.status");
  const rtl = localeDirection(useLocale() as Locale) === "rtl";

  // Today first (the smart lens / homepage), then the statuses in pipeline
  // order — the same order, words, and icons as the Status picker.
  const items: NavItem[] = [
    { label: t("today"), href: "/today", icon: Sun, count: counts.today },
    ...STATUS_VIEWS.map((view) => {
      const countKey = STATUS_COUNT_KEY[view.status];
      return {
        label: tStatus(`${view.status}.short`),
        href: view.href,
        icon: STATUS_ICONS[view.status],
        count: countKey ? counts[countKey] : undefined,
      };
    }),
  ];

  return (
    <TooltipProvider>
      <aside
        className="hidden md:flex md:flex-col md:gap-6 md:py-6 md:px-3 md:w-[212px] md:shrink-0
        border-e border-[var(--border)] bg-[var(--bg-sunken)]/50
        relative z-10"
      >
        <Link href="/today" className="flex items-center gap-2 px-2.5">
          <SiftyMark />
          <span className="text-[15px] font-medium tracking-[-0.01em]">Sifty</span>
        </Link>

        <nav className="flex flex-col gap-0.5 px-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5",
                  "text-[13.5px] text-[var(--fg-muted)]",
                  "transition-colors duration-150 ease-[var(--ease-product)]",
                  "hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                  active && "bg-[var(--surface-muted)] text-[var(--fg)]",
                )}
              >
                <Icon size={14} className="opacity-80" />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.label}</span>
                {item.count !== undefined ? <NavCount value={item.count} live={hydrated} /> : null}
              </Link>
            );
          })}
        </nav>

        {/* Decisions sits apart from the status views: it is not a place
            tasks live but the one list of things only the user can settle.
            The count is the accent color because it is actionable, where
            the status counts are just sizes. */}
        <div className="px-1">
          <div className="text-eyebrow px-2 mb-1.5">{t("waitingOnYou")}</div>
          <Link
            href="/decisions"
            data-testid="nav-decisions"
            className={cn(
              "group flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5",
              "text-[13.5px] text-[var(--fg-muted)]",
              "transition-colors duration-150 ease-[var(--ease-product)]",
              "hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
              pathname?.startsWith("/decisions") && "bg-[var(--surface-muted)] text-[var(--fg)]",
            )}
          >
            <MessageCircleQuestion size={14} className="opacity-80" />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t("decisions")}</span>
            <DecisionCount value={openDecisions} />
          </Link>
        </div>

        <div className="px-1 mt-1">
          <div className="text-eyebrow px-2 mb-1.5">{t("more")}</div>
          <div className="flex flex-col gap-0.5">
            <Link
              href="/memory"
              className={cn(
                "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13.5px]",
                "text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                pathname === "/memory" && "bg-[var(--surface-muted)] text-[var(--fg)]",
              )}
            >
              <Brain size={14} className="opacity-80" />
              <span>{t("memory")}</span>
            </Link>
            <Link
              href="/settings"
              className={cn(
                "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13.5px]",
                "text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                pathname === "/settings" && "bg-[var(--surface-muted)] text-[var(--fg)]",
              )}
            >
              <Settings size={14} className="opacity-80" />
              <span>{t("settings")}</span>
            </Link>
          </div>
        </div>

        <div className="mt-auto px-2">
          <Tooltip label={t("tipTooltip")} side={rtl ? "left" : "right"}>
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-3 text-[12px] text-[var(--fg-muted)] leading-[1.5]">
              <div className="text-eyebrow mb-1">{t("tipLabel")}</div>
              {t.rich("tipBody", {
                key: (chunks) => <span className="font-mono text-[11px]">{chunks}</span>,
              })}
            </div>
          </Tooltip>
        </div>
      </aside>
    </TooltipProvider>
  );
}

/**
 * Count badge that pulses once when the number goes up — the landing cue
 * after a capture or a filing lands in this view.
 *
 * Every increment bumps `pulseKey`, and the key change remounts the span so
 * the CSS animation restarts by construction — no timer flag that can get
 * stuck. `live` gates observation until the store has rehydrated so the
 * initial 0 → N jump on page load doesn't pulse every badge.
 */
function NavCount({ value, live }: { value: number; live: boolean }) {
  const prevRef = React.useRef<number | null>(null);
  const [pulseKey, setPulseKey] = React.useState(0);

  React.useEffect(() => {
    if (!live) return;
    const prev = prevRef.current;
    prevRef.current = value;
    if (prev !== null && value > prev) setPulseKey((k) => k + 1);
  }, [value, live]);

  if (value <= 0) return null;
  return (
    <span
      key={pulseKey}
      className={cn(
        "text-num text-[11.5px] tabular-nums text-[var(--fg-subtle)]",
        pulseKey > 0 && "animate-count-pulse",
      )}
    >
      {value}
    </span>
  );
}

/** Accent pill: an open decision is a to-do for the human, not a tally. */
export function DecisionCount({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null;
  return (
    <span
      data-testid="decisions-count"
      className={cn(
        "inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full px-1.5",
        "bg-[var(--accent)] text-[var(--accent-fg)] text-[10.5px] font-medium text-num tabular-nums",
        className,
      )}
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}

function SiftyMark() {
  return (
    <span className="relative inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[var(--accent)]/15 border border-[var(--accent)]/30">
      <span className="absolute inset-0 rounded-[6px] bg-[var(--accent)] opacity-10 blur-[6px]" />
      <span className="relative size-2 rounded-full bg-[var(--accent)]" />
    </span>
  );
}
