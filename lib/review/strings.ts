/**
 * Copy for the guided weekly review (`/review`), under one `review`
 * namespace. Sifty has no i18n runtime yet, so every review surface reads
 * from here instead of hardcoding text; the keys mirror what a
 * `messages/en/review.json` would hold if next-intl lands.
 *
 * Counts go through `plural()` so no string is ever built as
 * `${n} item(s)`.
 */

export type PluralForms = Readonly<
  Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
>;

export const REVIEW_STRINGS = {
  nav: {
    label: "Weekly review",
    command: "Start weekly review",
    todayLink: "Start weekly review",
  },
  page: {
    title: "Weekly review",
    description: "Four short steps to a clean slate. File what you can, let go of what you won't.",
    progress: "{step} of {total}",
    progressLabel: "Step {step} of {total}",
    startOver: "Start over",
    loading: "Loading your review",
  },
  step: {
    eyebrow: "Step {step} of {total}",
    next: "Next",
    done: "Done reviewing",
    empty: "Nothing here.",
    count: { one: "{count} left", other: "{count} left" },
    clear: "All clear",
  },
  steps: {
    inbox: {
      title: "Clear Inbox",
      prompt: "File each task into Focus, Waiting on, or Someday — or finish it.",
      list: "Inbox tasks to review",
    },
    waiting: {
      title: "Check Waiting on",
      prompt: "Nudge, reclaim, or close anything that has gone quiet.",
      list: "Waiting on tasks to review",
    },
    someday: {
      title: "Skim Someday",
      prompt: "Pull back what is ready now. Drop what no longer matters.",
      list: "Someday tasks to review",
    },
    wrap: {
      title: "Wrap up",
      prompt: "Here is what changed while you reviewed.",
    },
  },
  summary: {
    label: "Review summary",
    filed: {
      one: "{count} task filed out of Inbox",
      other: "{count} tasks filed out of Inbox",
    },
    done: { one: "{count} task marked done", other: "{count} tasks marked done" },
    shelved: {
      one: "{count} task moved to Someday or Dropped",
      other: "{count} tasks moved to Someday or Dropped",
    },
  },
  toast: {
    finished: "Weekly review done.",
  },
} as const;

const pluralRules = new Intl.PluralRules("en");

/** Fill `{name}` placeholders. Unknown placeholders are left as written. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Pick the plural form for `count` and fill `{count}`. */
export function plural(forms: PluralForms, count: number): string {
  const form = forms[pluralRules.select(count)] ?? forms.other;
  return format(form, { count });
}
