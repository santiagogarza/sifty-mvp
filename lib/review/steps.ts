import type { Task } from "@/lib/domain/types";
import { selectByLifecycle, selectInboxTasks } from "@/lib/store/selectors";

/**
 * The weekly review, in order. List steps use the exact selectors behind
 * /inbox, /waiting and /someday, so what a step shows (and its count)
 * always matches that page and its sidebar badge.
 */

export type ReviewStepId = "inbox" | "waiting" | "someday" | "wrap";

export interface ReviewListStep {
  id: Exclude<ReviewStepId, "wrap">;
  kind: "list";
  selector: (tasks: Task[]) => Task[];
}

export interface ReviewWrapStep {
  id: "wrap";
  kind: "wrap";
}

export type ReviewStep = ReviewListStep | ReviewWrapStep;

const selectWaiting = (tasks: Task[]) => selectByLifecycle(tasks, "waiting");
const selectSomeday = (tasks: Task[]) => selectByLifecycle(tasks, "someday");

/** Length is `REVIEW_STEP_COUNT`; the store clamps persisted steps to it. */
export const REVIEW_STEPS: readonly ReviewStep[] = [
  { id: "inbox", kind: "list", selector: selectInboxTasks },
  { id: "waiting", kind: "list", selector: selectWaiting },
  { id: "someday", kind: "list", selector: selectSomeday },
  { id: "wrap", kind: "wrap" },
];
