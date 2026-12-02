import { isoDaysFromNow } from "@/lib/demo/demo-data";
import type { Subtask, Task } from "@/lib/domain/types";
import { id } from "@/lib/utils/ids";

/**
 * First-run examples for a brand-new account (no demo flag involved).
 *
 * Three tasks, already sifted, that show what Sifty does to a capture —
 * a clear title, the next step, priority, effort, labels, subtasks, and a
 * visible rationale — including one deliberately ambiguous capture so the
 * "Sifty asks" path is seen before it happens to the user's own task. Each
 * carries the `Example` label so they are recognizable and removable.
 */

export const EXAMPLE_LABEL_NAME = "Example";

export interface StarterTask {
  sourceText: string;
  sourceContext: string | null;
  labelNames: string[];
  patch: {
    title: string;
    description: string | null;
    nextAction: string | null;
    lifecycle: Task["lifecycle"];
    aiStatus: Task["aiStatus"];
    aiAttempts: number;
    urgency: number;
    importance: number;
    effort: Task["effort"];
    due: string | null;
    delegationCandidate: Task["delegationCandidate"];
    confidence: number;
    clarifyingQuestion: string | null;
    rationale: string | null;
    subtasks: Subtask[];
  };
}

/**
 * `today` is the user's calendar day (`YYYY-MM-DD`): the dated example is
 * planned for it so the first screen, Today, is not empty.
 */
export function starterTasks(today: string = isoDaysFromNow(0)): StarterTask[] {
  const subtask = (title: string, order: number): Subtask => ({
    id: id("st"),
    title,
    done: false,
    order,
  });

  return [
    {
      sourceText: "reply to dana about the venue deposit, she needs a yes/no this week",
      sourceContext: null,
      labelNames: [EXAMPLE_LABEL_NAME, "Admin"],
      patch: {
        title: "Reply to Dana about the venue deposit",
        description: "She needs a yes/no this week.",
        nextAction: "Check the budget line, then send Dana a one-line answer.",
        lifecycle: "active",
        aiStatus: "ready",
        aiAttempts: 1,
        // Important, not urgent, so the first screen shows no warm "Urgent"
        // pill. It is on Today because it is planned for today, not because
        // of its priority.
        urgency: 0.4,
        importance: 0.7,
        effort: "quick",
        due: today,
        delegationCandidate: "self",
        confidence: 0.86,
        clarifyingQuestion: null,
        rationale:
          "Someone is waiting on the answer, so it is important; there is still room this week, so it is not urgent yet. One short reply today keeps it that way.",
        subtasks: [],
      },
    },
    {
      sourceText: "plan the q4 reading list — three books, one per month, mix fiction and work",
      sourceContext: null,
      labelNames: [EXAMPLE_LABEL_NAME, "Personal"],
      patch: {
        title: "Plan the Q4 reading list",
        description: "Three books, one per month; mix fiction and work.",
        nextAction: "Write down six candidates, then pick three.",
        lifecycle: "inbox",
        aiStatus: "ready",
        aiAttempts: 1,
        urgency: 0.3,
        importance: 0.6,
        effort: "small",
        due: null,
        delegationCandidate: "self",
        confidence: 0.79,
        clarifyingQuestion: null,
        rationale:
          "Important to you but not time-bound — a schedule-it task, not a today task. Broken into the three steps the capture already implies.",
        subtasks: [
          subtask("List six candidates", 0),
          subtask("Pick one per month", 1),
          subtask("Order or reserve the first one", 2),
        ],
      },
    },
    {
      sourceText: "dentist",
      sourceContext: null,
      labelNames: [EXAMPLE_LABEL_NAME, "Personal"],
      patch: {
        title: "Dentist",
        description: null,
        nextAction: null,
        lifecycle: "inbox",
        aiStatus: "ready",
        aiAttempts: 1,
        urgency: 0.4,
        importance: 0.5,
        effort: "quick",
        due: null,
        delegationCandidate: "unsure",
        confidence: 0.42,
        clarifyingQuestion: "Book an appointment, or prepare for one that's already booked?",
        rationale:
          "One word, no verb. Rather than guess, Sifty asks one question — answer it and the task gets sifted again.",
        subtasks: [],
      },
    },
  ];
}
