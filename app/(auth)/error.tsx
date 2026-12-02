"use client";

import { ErrorState, type RouteError } from "@/components/errors/error-state";

export default function AuthError({ error, reset }: { error: RouteError; reset: () => void }) {
  return (
    <ErrorState
      error={error}
      reset={reset}
      backHref="/"
      backLabel="Go to Sifty"
      className="py-0 sm:py-0"
    />
  );
}
