import type { Repos } from "@/lib/db/repos";
import { seedDefaultLabels } from "@/lib/demo/seed-demo";
import type { Locale } from "@/lib/i18n/config";
import { recipientLocale } from "@/lib/i18n/server";
import { translatorFor } from "@/lib/i18n/translate";
import { exampleLabelSeedId } from "./example-label";
import { EXAMPLE_LABEL_KEY, starterTasks } from "./starter-tasks";

/**
 * Starter workspace for a brand-new account: the default label palette plus
 * three sifted example tasks, all named in the account's language. Strictly
 * first-run — an account with any task or memory is left alone, so deleting
 * the examples (or everything) sticks. Labels are matched by name, so a
 * returning account only gets the palette when it has no labels at all;
 * otherwise a later language change would seed a second, translated set.
 * Independent of `SIFTY_DEMO_SEED`, which replaces this with the full demo
 * workspace for local demos only.
 */
export async function seedStarterWorkspaceIfEmpty(
  repos: Repos,
  userId: string,
  locale?: Locale,
): Promise<boolean> {
  const [tasks, memories, labels] = await Promise.all([
    repos.tasks.list(userId),
    repos.memories.list(userId),
    repos.labels.list(userId),
  ]);
  const firstRun = tasks.length === 0 && memories.length === 0;
  if (!firstRun && labels.length > 0) return false;

  const lang = locale ?? (await recipientLocale({ userId }));
  const labelIdsByKey = await seedDefaultLabels(repos, userId, lang);
  if (!firstRun) return false;

  const example = await repos.labels.ensure(userId, {
    id: exampleLabelSeedId(),
    name: translatorFor(lang, "onboarding")("labels.example"),
    tone: "mist",
  });
  labelIdsByKey.set(EXAMPLE_LABEL_KEY, example.id);

  for (const starter of starterTasks(lang)) {
    const created = await repos.tasks.create(userId, {
      sourceText: starter.sourceText,
      sourceContext: starter.sourceContext,
    });
    const labelIds = starter.labelKeys
      .map((key) => labelIdsByKey.get(key))
      .filter((id): id is string => !!id);
    await repos.tasks.update(userId, created.id, { ...starter.patch, labelIds });
  }
  return true;
}
