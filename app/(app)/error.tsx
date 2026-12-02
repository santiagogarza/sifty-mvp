"use client";

import { PageShell } from "@/components/app-shell/page-shell";
import { ErrorState, type RouteError } from "@/components/errors/error-state";

export default function AppError({ error, reset }: { error: RouteError; reset: () => void }) {
  return (
    <PageShell>
      <ErrorState
        error={error}
        reset={reset}
        backHref="/today"
        backLabel="Back to Today"
        className="mx-0"
      />
    </PageShell>
  );
}
