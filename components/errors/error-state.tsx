"use client";

import { buttonVariants } from "@/components/ui/button-variants";
import { getPublicSupportEmail } from "@/lib/site/config";
import { cn } from "@/lib/utils/cn";
import { useRouter } from "next/navigation";
import * as React from "react";

export type RouteError = Error & { digest?: string };

export const ERROR_COPY = {
  documentTitle: "Something went wrong — Sifty",
  title: "This page didn't load.",
  body: "Something went wrong on our side. Trying again usually fixes it.",
  retry: "Try again",
  stuck: "Still stuck? Email",
  stuckAfter: ". A person reads every message.",
} as const;

/**
 * Logs the error and forwards client-side render errors to the browser
 * Sentry SDK when it is configured. Server errors carry a `digest` and were
 * already reported by `onRequestError` in `instrumentation.ts`.
 */
export function useReportError(error: RouteError) {
  React.useEffect(() => {
    console.error(error);
    if (error.digest || !process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error)).catch(() => {});
  }, [error]);
}

/**
 * Re-runs the failed segment. `reset()` alone only re-renders on the client,
 * so a server render error would come straight back without the refresh.
 */
export function useRetry(reset: () => void) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const retry = React.useCallback(() => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }, [router, reset]);
  return { retry, pending };
}

/** Body of every route-level error boundary (`error.tsx`). */
export function ErrorState({
  error,
  reset,
  backHref,
  backLabel,
  className,
}: {
  error: RouteError;
  reset: () => void;
  backHref: string;
  backLabel: string;
  className?: string;
}) {
  useReportError(error);
  const { retry, pending } = useRetry(reset);
  const support = getPublicSupportEmail();
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className={cn("mx-auto w-full max-w-md py-16 sm:py-24", className)}>
      <title>{ERROR_COPY.documentTitle}</title>
      <h1
        ref={headingRef}
        tabIndex={-1}
        // Inline because the global :focus-visible ring outranks utilities.
        style={{ outline: "none" }}
        className="text-display text-[32px] sm:text-[36px] text-[var(--fg)]"
      >
        {ERROR_COPY.title}
      </h1>
      <p className="mt-3 text-[15px] leading-[1.6] text-[var(--fg-muted)]">{ERROR_COPY.body}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={retry}
          disabled={pending}
          className={buttonVariants({ variant: "primary", size: "lg" })}
        >
          {ERROR_COPY.retry}
        </button>
        {/* A full load: the boundary only resets on a pathname change, and backHref is often the failing page. */}
        <a href={backHref} className={buttonVariants({ variant: "secondary", size: "lg" })}>
          {backLabel}
        </a>
      </div>
      {support ? (
        <p className="mt-6 text-[13.5px] leading-[1.6] text-[var(--fg-muted)]">
          {ERROR_COPY.stuck}{" "}
          <a
            href={`mailto:${support}`}
            className="underline underline-offset-2 hover:text-[var(--fg)]"
          >
            {support}
          </a>
          {ERROR_COPY.stuckAfter}
        </p>
      ) : null}
    </div>
  );
}
