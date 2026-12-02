"use client";

import { useOpenDecisionCount } from "@/components/decisions/decisions-sync";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils/cn";
import { MessageCircleQuestion, Plus, Search } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { DecisionCount } from "./sidebar";

/**
 * Top bar — kept intentionally light. The page content owns its own H1
 * heading so the top bar is just affordances: command palette + capture.
 */
export function TopBar({
  onCapture,
  onCommand,
  title,
  subtitle,
  rightSlot,
}: {
  onCapture: () => void;
  onCommand: () => void;
  title?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20",
        "flex items-center justify-between gap-3",
        // Background and rule run into the side safe areas; the controls stay clear of
        // them. From md the sidebar holds the left edge, so only the right side extends.
        "-ml-[env(safe-area-inset-left)] -mr-[env(safe-area-inset-right)]",
        "pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))]",
        "sm:pl-[calc(1.5rem+env(safe-area-inset-left))] sm:pr-[calc(1.5rem+env(safe-area-inset-right))]",
        "md:ml-0 md:pl-8 md:pr-[calc(2rem+env(safe-area-inset-right))]",
        // Home-screen installs draw under a translucent status bar.
        "h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur",
      )}
    >
      <div className="flex min-w-0 items-baseline gap-3">
        {title ? (
          <h1 className="truncate text-[16px] font-medium tracking-[-0.01em] text-[var(--fg)]">
            {title}
          </h1>
        ) : null}
        {subtitle ? (
          <span className="hidden @xl:inline-block truncate text-[13px] text-[var(--fg-subtle)]">
            {subtitle}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        {rightSlot}
        {/* Phones have no sidebar and the bottom nav is full, so the one
            thing that must stay reachable — what is waiting on you — rides
            in the top bar. */}
        <MobileDecisionsLink />
        {/* Visible on phones too: with no sidebar there, the palette is the
            route to Waiting on / Someday / Done. */}
        <button
          type="button"
          onClick={onCommand}
          className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] transition-colors"
          aria-label="Search & jump (command palette)"
          aria-keyshortcuts="/"
        >
          <Search size={13} />
          <span className="hidden md:inline">Search & jump</span>
          <span className="hidden md:inline-flex items-center gap-1">
            <Kbd aria-hidden>/</Kbd>
          </span>
        </button>

        <Button
          variant="primary"
          onClick={onCapture}
          className="hidden md:inline-flex"
          aria-label="Capture task"
          aria-keyshortcuts="c"
        >
          <Plus size={14} strokeWidth={2.4} />
          Capture
          {/* The key is drawn, not written: aria-keyshortcuts announces it, and as
              text it would have to be part of the button's name (WCAG 2.5.3). */}
          <Kbd
            aria-hidden
            data-key="C"
            className="!h-4 ml-1 bg-[oklch(0%_0_0/0.18)] text-[var(--accent-fg)] border-[oklch(100%_0_0/0.15)] after:content-[attr(data-key)]"
          />
        </Button>
      </div>
    </header>
  );
}

function MobileDecisionsLink() {
  const count = useOpenDecisionCount();
  return (
    <Link
      href="/decisions"
      aria-label={count > 0 ? `Decisions, ${count} waiting` : "Decisions"}
      className="md:hidden relative flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] transition-colors"
    >
      <MessageCircleQuestion size={15} />
      <DecisionCount value={count} className="absolute -top-1.5 -right-1.5" />
    </Link>
  );
}
