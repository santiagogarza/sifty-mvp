"use client";

import { ErrorState, type RouteError } from "@/components/errors/error-state";

export default function MarketingError({ error, reset }: { error: RouteError; reset: () => void }) {
  return (
    <ErrorState error={error} reset={reset} backHref="/" backLabel="Go to Sifty" className="px-5" />
  );
}
