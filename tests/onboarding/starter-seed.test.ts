import { seedStarterWorkspaceIfEmpty } from "@/lib/onboarding/seed";
import { EXAMPLE_LABEL_NAME, starterTasks } from "@/lib/onboarding/starter-tasks";
import { isTodayTask } from "@/lib/store/selectors";
import { dayKeyInTimeZone, isOverdue } from "@/lib/utils/dates";
import { describe, expect, it } from "vitest";
import { getTestRepos } from "../setup";

/**
 * First-run onboarding: a brand-new account gets three sifted example
 * tasks (no demo flag), exactly once, and deleting them sticks.
 */

async function newUser(email: string) {
  const user = await getTestRepos().users.create({
    email,
    displayName: email,
    isCreator: false,
  });
  return user.id;
}

describe("seedStarterWorkspaceIfEmpty", () => {
  it("seeds the default labels, an Example label, and three sifted tasks", async () => {
    const repos = getTestRepos();
    const userId = await newUser("fresh@example.com");

    expect(await seedStarterWorkspaceIfEmpty(repos, userId)).toBe(true);

    const [tasks, labels, memories] = await Promise.all([
      repos.tasks.list(userId),
      repos.labels.list(userId),
      repos.memories.list(userId),
    ]);
    expect(tasks).toHaveLength(3);
    expect(memories).toHaveLength(0);
    const example = labels.find((l) => l.name === EXAMPLE_LABEL_NAME);
    expect(example).toBeTruthy();
    expect(labels.length).toBeGreaterThanOrEqual(7);

    for (const task of tasks) {
      expect(task.labelIds).toContain(example!.id);
      expect(task.aiStatus).toBe("ready");
      expect(task.rationale).toBeTruthy();
      expect(task.confidence).toBeGreaterThan(0);
      expect(task.priorityBucket).not.toBe("unset");
    }
    // The first screen is Today, so one example is on it — planned for the
    // user's day, important but not urgent, so no warm "Urgent" pill shows.
    // One has subtasks, one asks a question.
    const dated = tasks.find((t) => t.lifecycle === "active" && t.due)!;
    expect(dated).toBeTruthy();
    expect(dated.priorityBucket).toBe("schedule");
    expect(
      tasks.some((t) => t.priorityBucket === "do_now" || t.priorityBucket === "delegate"),
    ).toBe(false);
    expect(isTodayTask(dated)).toBe(true);
    expect(isOverdue(dated.due)).toBe(false);
    expect(tasks.filter((t) => isTodayTask(t))).toHaveLength(1);
    expect(tasks.some((t) => t.subtasks.length === 3)).toBe(true);
    expect(tasks.some((t) => t.clarifyingQuestion && t.confidence < 0.6)).toBe(true);
    expect(tasks.filter((t) => t.lifecycle === "inbox")).toHaveLength(2);
  });

  it("plans the dated example for the visitor's day, not the server's", async () => {
    const repos = getTestRepos();
    const now = new Date();
    // Whichever of these two zones is not on the server's day today.
    const zone = ["Pacific/Kiritimati", "Pacific/Pago_Pago"].find(
      (z) => dayKeyInTimeZone(now, z) !== starterTasks()[0]!.patch.due,
    )!;
    const userId = await newUser("faraway@example.com");
    await seedStarterWorkspaceIfEmpty(repos, userId, { timeZone: zone });
    const dated = (await repos.tasks.list(userId)).find((t) => t.due)!;
    expect(dated.due).toBe(dayKeyInTimeZone(now, zone));

    const fallback = await newUser("nozone@example.com");
    await seedStarterWorkspaceIfEmpty(repos, fallback, { timeZone: "Not/AZone" });
    const fallbackDue = (await repos.tasks.list(fallback)).find((t) => t.due)!.due;
    expect(fallbackDue).toBe(starterTasks()[0]!.patch.due);
  });

  it("never touches an account that already has a task or memory", async () => {
    const repos = getTestRepos();
    const userId = await newUser("returning@example.com");
    await seedStarterWorkspaceIfEmpty(repos, userId);

    const seeded = await repos.tasks.list(userId);
    for (const t of seeded.slice(1)) await repos.tasks.delete(userId, t.id);

    expect(await seedStarterWorkspaceIfEmpty(repos, userId)).toBe(false);
    expect(await repos.tasks.list(userId)).toHaveLength(1);

    // Everything deleted, but a memory remains: still first-run-only.
    await repos.tasks.delete(userId, seeded[0]!.id);
    await repos.memories.create(userId, { text: "I prefer mornings." });
    expect(await seedStarterWorkspaceIfEmpty(repos, userId)).toBe(false);
    expect(await repos.tasks.list(userId)).toHaveLength(0);
  });

  it("starter content is self-consistent", () => {
    const tasks = starterTasks();
    expect(tasks).toHaveLength(3);
    for (const t of tasks) {
      expect(t.labelNames).toContain(EXAMPLE_LABEL_NAME);
      expect(t.patch.confidence).toBeGreaterThan(0);
      expect(t.patch.confidence).toBeLessThanOrEqual(1);
      for (const st of t.patch.subtasks) expect(st.done).toBe(false);
    }
  });
});
