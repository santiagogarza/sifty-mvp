import type { Lifecycle, Task } from "@/lib/domain/types";

/** Clear Inbox, Check Waiting on, Skim Someday, Wrap up. */
export const REVIEW_STEP_COUNT = 4;

/** Clamp a step number (1-based) into range. */
export function clampReviewStep(step: number): number {
  if (!Number.isFinite(step)) return 1;
  return Math.min(REVIEW_STEP_COUNT, Math.max(1, Math.trunc(step)));
}

/** Task id → status at the moment the review started. */
export type ReviewSnapshot = Readonly<Record<string, Lifecycle>>;

export interface ReviewSessionSummary {
  /** Were in Inbox at the start and now have any other status. */
  filedFromInbox: number;
  /** Were not Done at the start and are Done now. */
  markedDone: number;
  /** Were neither Someday nor Dropped at the start and are one of them now. */
  movedToSomedayOrDropped: number;
}

export function snapshotTasks(tasks: readonly Pick<Task, "id" | "lifecycle">[]): ReviewSnapshot {
  const snapshot: Record<string, Lifecycle> = {};
  for (const t of tasks) snapshot[t.id] = t.lifecycle;
  return snapshot;
}

const SHELVED: ReadonlySet<Lifecycle> = new Set(["someday", "dropped"]);

/**
 * What the review changed, from the start snapshot and the current tasks.
 *
 * Each count answers its own question, so one task can appear in more than
 * one (an Inbox task moved to Someday is both filed and shelved). Tasks
 * created during the review are not in the snapshot and tasks deleted
 * during it are not in `tasks`; neither counts.
 */
export function summarizeReviewSession(
  snapshot: ReviewSnapshot,
  tasks: readonly Pick<Task, "id" | "lifecycle">[],
): ReviewSessionSummary {
  const summary: ReviewSessionSummary = {
    filedFromInbox: 0,
    markedDone: 0,
    movedToSomedayOrDropped: 0,
  };
  for (const task of tasks) {
    const before = Object.hasOwn(snapshot, task.id) ? snapshot[task.id] : undefined;
    if (before === undefined || before === task.lifecycle) continue;
    if (before === "inbox") summary.filedFromInbox += 1;
    if (task.lifecycle === "done") summary.markedDone += 1;
    if (SHELVED.has(task.lifecycle) && !SHELVED.has(before)) summary.movedToSomedayOrDropped += 1;
  }
  return summary;
}
