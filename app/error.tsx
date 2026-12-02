"use client";

import { ErrorState, type RouteError } from "@/components/errors/error-state";

/** Catches failures in the route-group layouts, such as the (app) session check. */
export default function RootError({ error, reset }: { error: RouteError; reset: () => void }) {
  return (
    <main className="min-h-dvh flex items-center px-6 bg-[var(--bg)]">
      <ErrorState error={error} reset={reset} backHref="/" backLabel="Go to Sifty" />
    </main>
  );
}
