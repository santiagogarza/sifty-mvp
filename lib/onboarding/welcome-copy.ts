import type { Task } from "@/lib/domain/types";
import { isTodayTask } from "@/lib/store/selectors";

/**
 * Welcome-card copy for the example tasks: how many there are, and where
 * they live relative to the list the card sits on. Today is a lens over
 * Inbox and Focus, so a task Today shows is described as being on Today;
 * the rest are named by their status page.
 */

export interface CopyPart {
  text: string;
  href?: string;
}

export interface ExampleCopy {
  heading: string;
  /** Empty when every example is already in the list below the card. */
  location: CopyPart[];
}

interface Place {
  key: string;
  href: string;
  /** Words before the link in a sentence, e.g. "in your"; empty for states like "done". */
  lead: string;
  /** Link text as it reads mid-sentence, which can differ from the nav label. */
  phrase: string;
}

const PLACES: readonly Place[] = [
  { key: "today", href: "/today", lead: "on", phrase: "Today" },
  { key: "inbox", href: "/inbox", lead: "in your", phrase: "Inbox" },
  { key: "active", href: "/focus", lead: "in", phrase: "Focus" },
  { key: "waiting", href: "/waiting", lead: "", phrase: "waiting on someone" },
  { key: "someday", href: "/someday", lead: "saved for", phrase: "Someday" },
  { key: "done", href: "/done", lead: "", phrase: "done" },
];

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function word(n: number): string {
  return WORDS[n] ?? String(n);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isLive(t: Task): boolean {
  return t.lifecycle !== "dropped";
}

function placeOf(t: Task, now: Date): string {
  return isTodayTask(t, now) ? "today" : t.lifecycle;
}

export function exampleCopy(args: {
  examples: readonly Task[];
  /** Tasks in the list under the card; omit when every task is on screen (board). */
  here?: readonly Task[];
  now?: Date;
}): ExampleCopy {
  const now = args.now ?? new Date();
  const live = args.examples.filter(isLive);
  const total = live.length;
  const heading =
    total === 0
      ? "Example tasks, already sifted."
      : `${capitalize(word(total))} example task${total === 1 ? "" : "s"}, already sifted.`;

  if (!args.here || total === 0) return { heading, location: [] };

  const hereIds = new Set(args.here.map((t) => t.id));
  const hereCount = live.filter((t) => hereIds.has(t.id)).length;
  const elsewhere = live.filter((t) => !hereIds.has(t.id));
  if (elsewhere.length === 0) return { heading, location: [] };

  const groups = PLACES.map((place) => ({
    place,
    count: elsewhere.filter((t) => placeOf(t, now) === place.key).length,
  })).filter((g) => g.count > 0);

  const parts: CopyPart[] = [];
  let pending =
    hereCount > 0 ? `${capitalize(word(hereCount))} ${hereCount === 1 ? "is" : "are"} here; ` : "";
  groups.forEach(({ place, count }, i) => {
    if (i > 0) pending += i === groups.length - 1 ? " and " : ", ";
    let subject = word(count);
    if (i === 0) {
      subject =
        hereCount > 0
          ? `${word(count)} more`
          : count === total && total > 1
            ? total === 2
              ? "Both"
              : `All ${word(count)}`
            : capitalize(word(count));
    }
    pending += `${subject} ${count === 1 ? "is" : "are"} ${place.lead ? `${place.lead} ` : ""}`;
    parts.push({ text: pending }, { text: place.phrase, href: place.href });
    pending = "";
  });
  parts.push({ text: "." });
  return { heading, location: parts };
}
