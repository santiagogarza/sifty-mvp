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
export function LoadError({
  title,
  detail,
  onRetry,
  testId,
}: {
  title: string;
  detail?: string;
  onRetry: () => Promise<unknown> | unknown;
  testId?: string;
}) {
  const [retrying, setRetrying] = React.useState(false);
  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } catch {
      // The caller owns the error state; a failed retry just leaves it shown.
    } finally {
      if (mounted.current) setRetrying(false);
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
      {detail ? (
        <p className="mt-1.5 mx-auto max-w-prose text-[13px] leading-[1.5] text-[var(--fg-muted)]">
          {detail}
        </p>
      ) : null}
      <div className="mt-4">
        <Button variant="secondary" size="sm" onClick={retry} disabled={retrying}>
          {retrying ? "Trying again…" : "Try again"}
        </Button>
      </div>
    </div>
  );
}
