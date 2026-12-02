"use client";

import { useOpenDecisionCount } from "@/components/decisions/decisions-sync";
import { STATUS_ICONS } from "@/components/tasks/status-icon";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { STATUS_META } from "@/lib/domain/status";
import { useOverdueSlots, useTaskCounts } from "@/lib/store/selectors";
import { cn } from "@/lib/utils/cn";
import { Brain, Ellipsis, MessageCircleQuestion, Plus, Settings, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { DecisionCount } from "./sidebar";

type Icon = React.ComponentType<{ size?: number; className?: string }>;

/** Routes that live behind "More"; being on one highlights it. */
export const MORE_ROUTES = [
  "/waiting",
  "/someday",
  "/done",
  "/decisions",
  "/memory",
  "/settings",
] as const;

export function isMoreRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return MORE_ROUTES.some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

const slotClass = cn(
  "flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 px-3 py-1.5",
  "rounded-[var(--radius-sm)] text-[10.5px]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]",
);

/**
 * Mobile bottom navigation. Five slots: Today, Focus, Capture, Inbox, More.
 * The Capture slot is visually distinct — a single warm pill — because it's
 * the most-used action. More opens a bottom sheet with everything the
 * sidebar has that doesn't fit here (Waiting on, Someday, Done, Decisions,
 * Memory, Settings), and stays highlighted while you're on one of those.
 */
export function BottomNav({ onCapture }: { onCapture: () => void }) {
  const pathname = usePathname();
  const counts = useTaskCounts();
  const openDecisions = useOpenDecisionCount();
  const overdue = useOverdueSlots();

  const items = [
    { href: "/today", label: "Today", icon: Sun, count: counts.today, overdue: overdue.today },
    {
      href: "/focus",
      label: STATUS_META.active.label,
      icon: STATUS_ICONS.active,
      count: counts.focus,
      overdue: overdue.focus,
    },
    null,
    {
      href: "/inbox",
      label: STATUS_META.inbox.label,
      icon: STATUS_ICONS.inbox,
      count: counts.inbox,
      overdue: overdue.inbox,
    },
  ] as const;

  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed bottom-0 inset-x-0 z-30
      border-t border-[var(--border)] bg-[var(--bg-elevated)]/95 backdrop-blur
      pb-[max(env(safe-area-inset-bottom),8px)] pt-2
      pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <ul className="grid grid-cols-5 items-end px-2">
        {items.map((item) => {
          if (!item) {
            return (
              <li key="capture" className="flex justify-center -mt-6">
                <button
                  type="button"
                  aria-label="Capture task"
                  onClick={onCapture}
                  className="size-12 rounded-full bg-[var(--accent)] text-[var(--accent-fg)]
                  flex items-center justify-center shadow-[0_8px_24px_-6px_oklch(0%_0_0/0.5)]
                  active:translate-y-[1px] transition-transform"
                >
                  <Plus size={20} strokeWidth={2.2} />
                </button>
              </li>
            );
          }
          const active = pathname?.startsWith(item.href);
          return (
            <li key={item.href} className="flex justify-center">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(slotClass, active ? "text-[var(--fg)]" : "text-[var(--fg-subtle)]")}
              >
                <SlotIcon icon={item.icon} count={item.count} overdue={item.overdue} />
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex justify-center">
          <MoreMenu
            active={isMoreRoute(pathname)}
            pathname={pathname}
            waiting={counts.waiting}
            someday={counts.someday}
            openDecisions={openDecisions}
          />
        </li>
      </ul>
    </nav>
  );
}

function SlotIcon({ icon: Icon, count, overdue }: { icon: Icon; count: number; overdue: boolean }) {
  return (
    <span className="relative inline-flex">
      <Icon size={18} />
      {count > 0 ? (
        <span
          className={cn(
            "absolute -top-1 -right-2 min-w-[14px] h-[14px] rounded-full text-[9px] font-medium px-1 inline-flex items-center justify-center text-num",
            // Counts are sizes, not alarms: the accent is kept for overdue work.
            overdue
              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
              : "bg-[var(--surface-muted)] text-[var(--fg-muted)] ring-1 ring-[var(--border)]",
          )}
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </span>
  );
}

interface MoreItem {
  href: string;
  label: string;
  icon: Icon;
  count?: number;
  /** Decisions are a to-do for the human, so their count gets the accent. */
  actionable?: boolean;
}

function MoreMenu({
  active,
  pathname,
  waiting,
  someday,
  openDecisions,
}: {
  active: boolean;
  pathname: string | null;
  waiting: number;
  someday: number;
  openDecisions: number;
}) {
  const [open, setOpen] = React.useState(false);

  // Done shows no count, same as the sidebar: it only grows.
  const items: MoreItem[] = [
    {
      href: "/waiting",
      label: STATUS_META.waiting.label,
      icon: STATUS_ICONS.waiting,
      count: waiting,
    },
    {
      href: "/someday",
      label: STATUS_META.someday.label,
      icon: STATUS_ICONS.someday,
      count: someday,
    },
    { href: "/done", label: STATUS_META.done.label, icon: STATUS_ICONS.done },
    {
      href: "/decisions",
      label: "Decisions",
      icon: MessageCircleQuestion,
      count: openDecisions,
      actionable: true,
    },
    { href: "/memory", label: "Memory", icon: Brain },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        data-testid="nav-more"
        aria-current={active ? "true" : undefined}
        className={cn(slotClass, active ? "text-[var(--fg)]" : "text-[var(--fg-subtle)]")}
      >
        <span className="relative inline-flex">
          <Ellipsis size={18} />
          {openDecisions > 0 ? (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-1 size-2 rounded-full bg-[var(--accent)]"
            />
          ) : null}
        </span>
        <span className="leading-none">More</span>
        {openDecisions > 0 ? (
          <span className="sr-only">
            , {openDecisions} open {openDecisions === 1 ? "decision" : "decisions"}
          </span>
        ) : null}
      </SheetTrigger>
      {/* The bar shows up to md, so the sheet stays a bottom sheet through
          sm instead of switching to the side-panel layout. */}
      <SheetContent
        aria-describedby={undefined}
        data-testid="more-sheet"
        className="sm:left-0 sm:right-0 sm:top-auto sm:bottom-0 sm:w-auto sm:max-h-[88dvh]
        sm:rounded-none sm:rounded-t-[var(--radius-xl)] sm:border-l-0 sm:border-t"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
          <SheetTitle>More</SheetTitle>
          <SheetClose
            aria-label="Close"
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-[var(--radius-sm)]
            text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            <X size={16} />
          </SheetClose>
        </div>
        <nav
          aria-label="More"
          className="overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),16px)]"
        >
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const current =
                pathname === item.href || pathname?.startsWith(`${item.href}/`) === true;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] px-3",
                      "text-[15px] text-[var(--fg-muted)]",
                      "hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]",
                      current && "bg-[var(--surface-muted)] text-[var(--fg)]",
                    )}
                  >
                    <Icon size={18} className="opacity-80" />
                    <span className="flex-1">{item.label}</span>
                    {item.actionable ? (
                      <DecisionCount value={item.count ?? 0} />
                    ) : item.count ? (
                      <span className="text-num text-[13px] tabular-nums text-[var(--fg-subtle)]">
                        {item.count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
