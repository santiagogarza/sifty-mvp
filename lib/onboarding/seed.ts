import type { Repos } from "@/lib/db/repos";
import { isoDaysFromNow } from "@/lib/demo/demo-data";
import { seedDefaultLabels } from "@/lib/demo/seed-demo";
import { isValidTimeZone } from "@/lib/notifications/preferences";
import { dayKeyInTimeZone } from "@/lib/utils/dates";
import { id as makeId } from "@/lib/utils/ids";
import { EXAMPLE_LABEL_NAME, starterTasks } from "./starter-tasks";

/** Vercel's geo header: the visitor's IANA zone, guessed from their IP. */
export const VISITOR_TIME_ZONE_HEADER = "x-vercel-ip-timezone";

/**
 * Starter workspace for a brand-new account: the default label palette plus
 * three sifted example tasks. Strictly first-run — an account with any task
 * or memory is left alone, so deleting the examples (or everything) sticks.
 * Independent of `SIFTY_DEMO_SEED`, which replaces this with the full demo
 * workspace for local demos only.
 *
 * `timeZone` (the visitor's zone, when the request carries one) picks the
 * user's calendar day for the example planned for today; without it the
 * server's day stands in, which matches a local dev server.
 */
export async function seedStarterWorkspaceIfEmpty(
  repos: Repos,
  userId: string,
  { timeZone }: { timeZone?: string | null } = {},
): Promise<boolean> {
  const labelIdsByName = await seedDefaultLabels(repos, userId);

  const [tasks, memories] = await Promise.all([
    repos.tasks.list(userId),
    repos.memories.list(userId),
  ]);
  if (tasks.length > 0 || memories.length > 0) return false;

  const example = await repos.labels.ensure(userId, {
    id: makeId("label"),
    name: EXAMPLE_LABEL_NAME,
    tone: "mist",
  });
  labelIdsByName.set(example.name, example.id);

  const today =
    timeZone && isValidTimeZone(timeZone)
      ? dayKeyInTimeZone(new Date(), timeZone)
      : isoDaysFromNow(0);
  for (const starter of starterTasks(today)) {
    const created = await repos.tasks.create(userId, {
      sourceText: starter.sourceText,
      sourceContext: starter.sourceContext,
    });
    const labelIds = starter.labelNames
      .map((name) => labelIdsByName.get(name))
      .filter((id): id is string => !!id);
    await repos.tasks.update(userId, created.id, { ...starter.patch, labelIds });
  }
  return true;
}
