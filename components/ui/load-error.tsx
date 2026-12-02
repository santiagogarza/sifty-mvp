"use client";

import { Button } from "@/components/ui/button";
import { CloudOff } from "lucide-react";
import * as React from "react";

/**
 * Shown in place of a list's empty state when its first load failed and
 * nothing is cached, so a failure never reads as "you have nothing here".
 * Same shape as the empty states it replaces (dashed card, muted icon), and
 * calm on purpose: a dropped connection is not urgent.
 */
/** Network-level failures (offline, DNS, timeouts) vs. the server answering with an error. */
export function loadErrorKind(error: string | null | undefined): "network" | "server" {
  return /fetch|network|load failed|timed? ?out|offline|abort/i.test(error ?? "")
    ? "network"
    : "server";
}

const NEXT_STEP = {
  network: {
    first: "Check your connection, then try again.",
    again: "Still couldn't connect. Check your connection and try again in a moment.",
  },
  server: {
    first: "Sifty had a problem on its end. Try again in a moment.",
    again: "Still not working on Sifty's side. Try again in a minute.",
  },
};

export function LoadError({
  title,
  reassurance,
  error,
  onRetry,
  testId,
}: {
  title: string;
  /** Leads the detail line, e.g. "Nothing was deleted." */
  reassurance?: string;
  /** The failure message, used only to pick wording for its kind. */
  error?: string | null;
  onRetry: () => Promise<unknown> | unknown;
  testId?: string;
}) {
  const [retrying, setRetrying] = React.useState(false);
  const [failedRetries, setFailedRetries] = React.useState(0);
  const step = NEXT_STEP[loadErrorKind(error)];
  const detail = [reassurance, failedRetries > 0 ? step.again : step.first]
    .filter(Boolean)
    .join(" ");
  const mounted = React.useRef(true);
  React.useEffect(() => {
    // Set on every mount: Strict Mode runs cleanup and setup again in dev.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } catch {
      // The caller owns the error state; a failed retry just leaves it shown.
    } finally {
      // Still mounted after the retry settled means it did not recover.
      if (mounted.current) {
        setRetrying(false);
        setFailedRetries((n) => n + 1);
      }
    }
  };

  return (
    <div
      role="alert"
      data-testid={testId}
      className="rounded-[var(--radius-xl)] border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)]/40 px-6 py-10 text-center"
    >
      <div className="mx-auto inline-flex size-9 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--fg-muted)]">
        <CloudOff size={16} aria-hidden />
      </div>
      <p className="mt-3 text-[15px] text-[var(--fg)] tracking-[-0.01em]">{title}</p>
      <p className="mt-1.5 mx-auto max-w-prose text-[13px] leading-[1.5] text-[var(--fg-muted)]">
        {detail}
      </p>
      <div className="mt-4">
        {/* aria-disabled, not disabled: a disabled button drops keyboard focus to
            <body>, so a second Enter after a failed retry would do nothing. */}
        <Button variant="secondary" size="sm" onClick={retry} aria-disabled={retrying}>
          {retrying ? "Trying again…" : "Try again"}
        </Button>
      </div>
    </div>
  );
}
