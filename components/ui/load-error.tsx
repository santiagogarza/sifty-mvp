"use client";

import { Button } from "@/components/ui/button";
import { RotateCw } from "lucide-react";
import * as React from "react";

/**
 * Shown in place of a list's empty state when its first load failed, so a
 * failure never reads as "you have nothing here". Styled like the warn
 * `Notice` in Settings (thin `--warn` border, plain surface), never ember:
 * a dropped connection is not urgent.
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
  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } catch {
      // The caller owns the error state; a failed retry just leaves it shown.
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      data-testid={testId}
      className="rounded-[var(--radius-md)] border border-[var(--warn)]/40 bg-[var(--surface)] px-6 py-8 text-center"
    >
      <p className="text-[15px] text-[var(--fg)] tracking-[-0.01em]">{title}</p>
      {detail ? (
        <p className="mt-1.5 mx-auto max-w-prose text-[13px] leading-[1.5] text-[var(--fg-muted)]">
          {detail}
        </p>
      ) : null}
      <Button variant="secondary" size="sm" className="mt-4" onClick={retry} disabled={retrying}>
        <RotateCw size={13} className={retrying ? "animate-spin" : undefined} />
        {retrying ? "Trying again…" : "Try again"}
      </Button>
    </div>
  );
}
