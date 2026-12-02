import { createMemoryRepos } from "@/lib/db/repos/memory";
import { seedDemoWorkspaceIfEmpty } from "@/lib/demo/seed-demo";
import type { Decision, Label, Memory, Task } from "@/lib/domain/types";
import { seedStarterWorkspaceIfEmpty } from "@/lib/onboarding/seed";

/**
 * Workspace snapshots served to the browser through route interception, so
 * every scan sees the same content no matter what the other e2e specs did to
 * the shared bypass user. Built with the real seeders against the in-memory
 * repos, so the shapes always match what `GET /api/tasks` returns.
 */
export interface Workspace {
  tasks: Task[];
  labels: Label[];
  memories: Memory[];
  decisions: { decisions: Decision[]; tasks: DecisionTask[]; count: number };
}

interface DecisionTask {
  id: string;
  title: string;
  sourceText: string;
  lifecycle: Task["lifecycle"];
}

const USER_ID = "user_a11y";

async function snapshot(seed: typeof seedDemoWorkspaceIfEmpty): Promise<Workspace> {
  const repos = createMemoryRepos();
  await seed(repos, USER_ID);
  const [tasks, labels, memories] = await Promise.all([
    repos.tasks.list(USER_ID),
    repos.labels.list(USER_ID),
    repos.memories.list(USER_ID),
  ]);
  return { tasks, labels, memories, decisions: { decisions: [], tasks: [], count: 0 } };
}

/**
 * The full demo workspace (`SIFTY_DEMO_SEED=1`) plus what the seed lacks: a
 * delegate-bucket task (urgent, not important), so its priority pill is
 * scanned, and open decisions.
 */
export async function demoWorkspace(): Promise<Workspace> {
  const ws = await snapshot(async (repos, userId) => {
    const seeded = await seedDemoWorkspaceIfEmpty(repos, userId);
    const task = await repos.tasks.create(userId, {
      sourceText: "Ask someone to pick up the dry cleaning before 6",
      sourceContext: null,
    });
    await repos.tasks.update(userId, task.id, {
      title: "Pick up the dry cleaning before 6",
      nextAction: "Ask Sam if they can grab it on the way home.",
      lifecycle: "active",
      aiStatus: "ready",
      urgency: 0.8,
      importance: 0.3,
      effort: "small",
      delegationCandidate: "person",
      confidence: 0.8,
      rationale: "Time-bound but low stakes; easy to hand off.",
    });
    return seeded;
  });
  const asking = ws.tasks.find((t) => t.clarifyingQuestion) ?? ws.tasks[0]!;
  const now = new Date().toISOString();
  const base = { status: "open", answer: null, resumeToken: null, resolvedAt: null } as const;
  const decisions: Decision[] = [
    {
      ...base,
      id: "dec_a11y_question",
      kind: "clarifying_question",
      taskId: asking.id,
      payload: {
        kind: "clarifying_question",
        question: asking.clarifyingQuestion ?? "Is this about planning it, or preparing for it?",
        options: ["Planning it", "Preparing for it", "Both"],
        siftId: "sift_a11y",
        confidence: 0.4,
      },
      createdAt: now,
      updatedAt: now,
      expiresAt: null,
    },
    {
      ...base,
      id: "dec_a11y_memory",
      kind: "memory_proposal",
      taskId: null,
      payload: {
        kind: "memory_proposal",
        text: "You move investor updates to Thursday mornings.",
        memoryKind: "preference",
        rationale: "Rescheduled 3 investor updates to Thursday",
      },
      createdAt: now,
      updatedAt: now,
      expiresAt: null,
    },
  ];
  ws.decisions = {
    decisions,
    tasks: [
      {
        id: asking.id,
        title: asking.title,
        sourceText: asking.sourceText,
        lifecycle: asking.lifecycle,
      },
    ],
    count: decisions.length,
  };
  return ws;
}

/** A brand-new account: default labels plus the three sifted examples. */
export function starterWorkspace(): Promise<Workspace> {
  return snapshot(seedStarterWorkspaceIfEmpty);
}

export function emptyWorkspace(): Workspace {
  return {
    tasks: [],
    labels: [],
    memories: [],
    decisions: { decisions: [], tasks: [], count: 0 },
  };
}
