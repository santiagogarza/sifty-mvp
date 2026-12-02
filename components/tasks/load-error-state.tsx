"use client";

import { Button } from "@/components/ui/button";
import { CloudOff } from "lucide-react";
import * as React from "react";

/**
 * Shown in place of the empty state when the first pull failed and there is
 * nothing cached to show. "You have no tasks" would read as data loss; this
 * says what happened and offers the one useful action.
 */
export function TaskLoadErrorState({ onRetry }: { onRetry: () => Promise<void> }) {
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
    } finally {
      if (mounted.current) setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      data-testid="task-load-error"
      className="rounded-[var(--radius-xl)] border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)]/40 px-6 py-10 text-center"
    >
      <div className="mx-auto inline-flex size-9 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--fg-muted)]">
        <CloudOff size={16} aria-hidden />
      </div>
      <p className="mt-3 text-[15px] text-[var(--fg)] tracking-[-0.01em]">
        Couldn't load your tasks.
      </p>
      <p className="mt-1.5 text-[13px] text-[var(--fg-muted)] max-w-prose mx-auto leading-[1.5]">
        Check your connection, then try again.
      </p>
      <div className="mt-4">
        <Button variant="secondary" size="sm" onClick={retry} aria-disabled={retrying}>
          {retrying ? "Trying again…" : "Try again"}
        </Button>
      </div>
    </div>
  );
}
