"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageHeader } from "@/components/app-shell/page-header";
import { PageShell } from "@/components/app-shell/page-shell";
import { DecisionsEmptyState } from "@/components/decisions/decisions-empty-state";
import { DecisionsInbox } from "@/components/decisions/decisions-inbox";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useDecisionsStore } from "@/lib/decisions/client";
import { describeWaiting } from "@/lib/decisions/copy";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

/**
 * `/decisions` — one inbox for everything waiting on the human.
 *
 * v1 carries clarifying questions from the sift. Memory proposals (2.4)
 * and approvals / draft reviews (Phase 3) land in the same list with the
 * same answer / dismiss contract.
 */
export default function DecisionsPage() {
  return (
    <PageShell title="Decisions">
      <React.Suspense fallback={null}>
        <DecisionsView />
      </React.Suspense>
    </PageShell>
  );
}

/**
 * Two quiet card shapes, shown only if loading takes long enough to notice;
 * a fast load goes straight to the inbox without a flash.
 */
function DecisionsSkeleton() {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div className="flex flex-col gap-3" data-testid="decisions-loading" aria-hidden>
      {["w-[70%]", "w-[55%]"].map((width) => (
        <div
          key={width}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:px-5 sm:py-4"
        >
          <Skeleton className="h-3 w-24 mb-3" />
          <Skeleton className={`h-4 ${width} mb-3`} />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

/** What `/api/decisions/link` says about the tap that brought the user here. */
const LINK_MESSAGES: Record<string, string> = {
  answered: "Answered — Sifty is re-sifting with your reply.",
  dismissed: "Dismissed — Sifty kept its own read.",
  used: "That question was already answered.",
  gone: "That question is no longer open.",
  busy: "Too many taps in a minute — the question is still open below.",
  expired: "That link expired. Anything still open is listed here.",
  invalid: "That link is not valid. Anything still open is listed here.",
  malformed: "That link is not valid. Anything still open is listed here.",
};

function DecisionsView() {
  const { serverReady } = useFrame();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const decisions = useDecisionsStore((s) => s.decisions);
  const tasks = useDecisionsStore((s) => s.tasks);
  const loaded = useDecisionsStore((s) => s.loaded);
  const everLoaded = useDecisionsStore((s) => s.everLoaded);
  const error = useDecisionsStore((s) => s.error);
  const refresh = useDecisionsStore((s) => s.refresh);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  // A one-tap link redirects here with `?link=`; say what happened once,
  // then drop the param so a reload does not repeat it.
  const link = search.get("link");
  React.useEffect(() => {
    if (!link) return;
    const message = LINK_MESSAGES[link];
    if (message) toast(message);
    const params = new URLSearchParams(search.toString());
    params.delete("link");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [link, pathname, router, search]);

  const focusId = search.get("focus");
  const count = decisions.length;
  const proposals = decisions.filter((d) => d.kind === "memory_proposal").length;
  const questions = count - proposals;

  return (
    <>
      <PageHeader
        eyebrow="Waiting on you"
        title="Decisions"
        description={
          count === 0
            ? "Questions Sifty could not answer on its own, and things it noticed, in one place."
            : describeWaiting(questions, proposals)
        }
      />
      {loaded && error && everLoaded ? (
        <p role="status" className="mb-3 text-[13px] text-[var(--fg-muted)]">
          Couldn't refresh. Showing what was loaded earlier.
        </p>
      ) : null}
      {loaded && error && !everLoaded ? (
        <LoadError
          testId="decisions-load-error"
          title="Couldn't load your decisions."
          reassurance="Your answers are safe."
          error={error}
          onRetry={refresh}
        />
      ) : loaded && serverReady ? (
        <DecisionsInbox
          decisions={decisions}
          tasks={tasks}
          focusId={focusId}
          emptyState={<DecisionsEmptyState />}
        />
      ) : (
        <DecisionsSkeleton />
      )}
    </>
  );
}
