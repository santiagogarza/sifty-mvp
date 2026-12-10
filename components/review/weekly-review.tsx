"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageHeader } from "@/components/app-shell/page-header";
import { TaskListSkeleton, TaskView } from "@/components/tasks/task-view";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { REVIEW_STEP_COUNT, summarizeReviewSession } from "@/lib/review/session";
import { REVIEW_STEPS, type ReviewListStep, type ReviewStep } from "@/lib/review/steps";
import { REVIEW_STRINGS as S, format, plural } from "@/lib/review/strings";
import { type ReviewProgress, useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { useRouter } from "next/navigation";
import * as React from "react";

/** Step buttons: 44px tap targets on phones, the standard size on desktop. */
const STEP_BUTTON_CLASS = "md:h-9 md:px-3.5 md:text-[14px]";

/**
 * Guided weekly review: four stacked sections on one page. Steps reveal one
 * at a time and finished steps stay visible (and live) above the current
 * one. Progress persists in the store's `review` slice, so a reload lands
 * on the same step with the same start snapshot.
 */
export function WeeklyReview() {
  const router = useRouter();
  const { serverReady } = useFrame();
  const hydrated = useStore((s) => s.hydrated);
  const review = useStore((s) => s.review);
  const startReview = useStore((s) => s.startReview);
  const setReviewStep = useStore((s) => s.setReviewStep);
  const clearReview = useStore((s) => s.clearReview);

  // Set while "Done reviewing" navigates away, so the cleared slice is not
  // immediately refilled by the auto-start below.
  const finishingRef = React.useRef(false);

  // Snapshot only once the first server pull settled: a stale local cache
  // would otherwise count other devices' changes as review work.
  React.useEffect(() => {
    if (hydrated && serverReady && !review && !finishingRef.current) startReview();
  }, [hydrated, serverReady, review, startReview]);

  const step = review?.step ?? 1;
  const sectionRefs = React.useRef<(HTMLElement | null)[]>([]);
  const shownStepRef = React.useRef<number | null>(null);

  // Bring the newly revealed step into view (and a resumed review straight
  // to its step). The step's list takes focus itself when it has rows;
  // otherwise the section does, so focus never falls to <body>.
  React.useEffect(() => {
    if (!review) return;
    const previous = shownStepRef.current;
    shownStepRef.current = review.step;
    if (previous === review.step || (previous === null && review.step === 1)) return;
    const section = sectionRefs.current[review.step - 1];
    if (!section) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    if (!section.contains(document.activeElement)) section.focus({ preventScroll: true });
  }, [review]);

  const finish = () => {
    finishingRef.current = true;
    clearReview();
    toast(S.toast.finished);
    router.push("/today");
  };

  const startOver = () => {
    shownStepRef.current = null;
    startReview();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    sectionRefs.current[0]?.focus({ preventScroll: true });
  };

  return (
    <div className="pb-10">
      <PageHeader
        title={S.page.title}
        description={S.page.description}
        actions={
          review ? (
            <>
              <span
                data-testid="review-progress"
                aria-label={format(S.page.progressLabel, { step, total: REVIEW_STEP_COUNT })}
                className="text-num text-[13px] text-[var(--fg-muted)]"
              >
                {format(S.page.progress, { step, total: REVIEW_STEP_COUNT })}
              </span>
              <Button variant="ghost" size="lg" className={STEP_BUTTON_CLASS} onClick={startOver}>
                {S.page.startOver}
              </Button>
            </>
          ) : null
        }
      />

      {review ? (
        <ol className="flex flex-col">
          {REVIEW_STEPS.slice(0, step).map((reviewStep, index) => (
            <li key={reviewStep.id}>
              <ReviewStepSection
                ref={(el) => {
                  sectionRefs.current[index] = el;
                }}
                step={reviewStep}
                number={index + 1}
                current={index + 1 === step}
                review={review}
                onNext={() => setReviewStep(index + 2)}
                onDone={finish}
              />
            </li>
          ))}
        </ol>
      ) : (
        <ReviewSkeleton />
      )}
    </div>
  );
}

const ReviewStepSection = React.forwardRef<
  HTMLElement,
  {
    step: ReviewStep;
    number: number;
    current: boolean;
    review: ReviewProgress;
    onNext: () => void;
    onDone: () => void;
  }
>(function ReviewStepSection({ step, number, current, review, onNext, onDone }, ref) {
  const headingId = `review-step-${step.id}`;
  const copy = S.steps[step.id];

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={headingId}
      aria-current={current ? "step" : undefined}
      data-testid={headingId}
      className={cn(
        "scroll-mt-20 border-t border-[var(--border)] pt-6 pb-2 mt-2 focus:outline-none",
        "animate-fade-in",
      )}
    >
      {step.kind === "list" ? (
        <TaskView
          title={S.steps[step.id].list}
          selector={step.selector}
          emptyTitle={S.step.empty}
          section={{
            autoFocus: current,
            header: (
              <StepHeader
                headingId={headingId}
                number={number}
                title={copy.title}
                prompt={copy.prompt}
                count={<LiveCount selector={step.selector} live={current} />}
              />
            ),
          }}
        />
      ) : (
        <>
          <StepHeader
            headingId={headingId}
            number={number}
            title={copy.title}
            prompt={copy.prompt}
          />
          <ReviewSummary snapshot={review.snapshot} />
        </>
      )}

      {current ? (
        <div className="mt-5 flex">
          <Button
            variant="secondary"
            size="lg"
            className={STEP_BUTTON_CLASS}
            onClick={step.kind === "list" ? onNext : onDone}
          >
            {step.kind === "list" ? S.step.next : S.step.done}
          </Button>
        </div>
      ) : null}
    </section>
  );
});

function StepHeader({
  headingId,
  number,
  title,
  prompt,
  count,
}: {
  headingId: string;
  number: number;
  title: string;
  prompt: string;
  count?: React.ReactNode;
}) {
  return (
    <header className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-eyebrow mb-1">
          {format(S.step.eyebrow, { step: number, total: REVIEW_STEP_COUNT })}
        </div>
        <h2 id={headingId} className="text-[19px] font-medium tracking-[-0.01em] text-[var(--fg)]">
          {title}
        </h2>
        <p className="mt-1 text-[13.5px] leading-[1.5] text-[var(--fg-muted)]">{prompt}</p>
      </div>
      {count}
    </header>
  );
}

/** Same selector as the step's list, so the number always matches the rows and the sidebar. */
function LiveCount({
  selector,
  live,
}: {
  selector: ReviewListStep["selector"];
  live: boolean;
}) {
  const tasks = useStore((s) => s.tasks);
  const count = React.useMemo(() => selector(tasks).length, [tasks, selector]);
  return (
    <span
      data-testid="review-step-count"
      aria-live={live ? "polite" : undefined}
      className="mt-5 shrink-0 text-num text-[12.5px] text-[var(--fg-muted)]"
    >
      {count > 0 ? plural(S.step.count, count) : S.step.clear}
    </span>
  );
}

function ReviewSummary({ snapshot }: { snapshot: ReviewProgress["snapshot"] }) {
  const tasks = useStore((s) => s.tasks);
  const summary = React.useMemo(() => summarizeReviewSession(snapshot, tasks), [snapshot, tasks]);
  const rows = [
    { key: "filed", text: plural(S.summary.filed, summary.filedFromInbox) },
    { key: "done", text: plural(S.summary.done, summary.markedDone) },
    { key: "shelved", text: plural(S.summary.shelved, summary.movedToSomedayOrDropped) },
  ];
  return (
    <ul
      aria-label={S.summary.label}
      data-testid="review-summary"
      className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]"
    >
      {rows.map((row, i) => (
        <li
          key={row.key}
          className={cn(
            "px-4 py-3 text-[14px] text-num text-[var(--fg)]",
            i > 0 && "border-t border-[var(--border)]",
          )}
        >
          {row.text}
        </li>
      ))}
    </ul>
  );
}

function ReviewSkeleton() {
  return (
    <div aria-busy="true" className="border-t border-[var(--border)] pt-6 mt-2">
      <span className="sr-only">{S.page.loading}</span>
      <Skeleton className="h-3 w-20 mb-2" />
      <Skeleton className="h-4 w-40 mb-2" />
      <Skeleton className="h-3 w-[60%] mb-4" />
      <TaskListSkeleton />
    </div>
  );
}
