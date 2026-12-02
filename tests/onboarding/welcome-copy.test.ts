import type { Task } from "@/lib/domain/types";
import { type CopyPart, exampleCopy } from "@/lib/onboarding/welcome-copy";
import { selectInboxTasks, selectTodayTasks } from "@/lib/store/selectors";
import { describe, expect, it } from "vitest";

/** Welcome-card copy: counts and places come from the example tasks themselves. */

const NOW = new Date(2026, 6, 1, 9, 0, 0);

function makeTask(id: string, patch: Partial<Task>): Task {
  return {
    id,
    sourceText: id,
    sourceContext: null,
    title: id,
    description: null,
    nextAction: null,
    lifecycle: "inbox",
    aiStatus: "ready",
    aiError: null,
    aiAttempts: 1,
    urgency: 0.4,
    importance: 0.6,
    priorityBucket: "schedule",
    effort: "small",
    due: null,
    delegationCandidate: "self",
    assigneeName: null,
    confidence: 0.8,
    clarifyingQuestion: null,
    rationale: null,
    agentBrief: null,
    siftId: null,
    siftStage: null,
    plan: null,
    recurrence: null,
    seriesId: null,
    siftedWithAssumptions: false,
    labelIds: ["label_ex"],
    subtasks: [],
    editedFields: [],
    createdAt: "2026-07-01T08:00:00.000Z",
    updatedAt: "2026-07-01T08:00:00.000Z",
    completedAt: null,
    ...patch,
  };
}

const dana = makeTask("dana", { lifecycle: "active", priorityBucket: "do_now", urgency: 0.8 });
const reading = makeTask("reading", { lifecycle: "inbox" });
const dentist = makeTask("dentist", { lifecycle: "inbox", createdAt: "2026-07-01T08:01:00.000Z" });
const starters = [dana, reading, dentist];

function sentence(parts: CopyPart[]): string {
  return parts.map((p) => p.text).join("");
}

function links(parts: CopyPart[]): Array<[string, string]> {
  return parts.filter((p) => p.href).map((p) => [p.text, p.href!]);
}

describe("exampleCopy", () => {
  it("on Today: one is here, two more are in the Inbox (linked)", () => {
    const copy = exampleCopy({ examples: starters, here: selectTodayTasks(starters), now: NOW });
    expect(copy.heading).toBe("Three example tasks, already sifted.");
    expect(sentence(copy.location)).toBe("One is here; two more are in your Inbox.");
    expect(links(copy.location)).toEqual([["Inbox", "/inbox"]]);
  });

  it("on Inbox: points back to Today for the one it doesn't list", () => {
    const copy = exampleCopy({ examples: starters, here: selectInboxTasks(starters), now: NOW });
    expect(sentence(copy.location)).toBe("Two are here; one more is on Today.");
    expect(links(copy.location)).toEqual([["Today", "/today"]]);
  });

  it("counts what's left after deletes, and says where completed examples went", () => {
    const done = { ...dentist, lifecycle: "done" as const, completedAt: NOW.toISOString() };
    const remaining = [dana, reading, done];
    const copy = exampleCopy({ examples: remaining, here: selectTodayTasks(remaining), now: NOW });
    expect(copy.heading).toBe("Three example tasks, already sifted.");
    expect(sentence(copy.location)).toBe("One is here; one more is in your Inbox and one is done.");
    expect(links(copy.location)).toEqual([
      ["Inbox", "/inbox"],
      ["done", "/done"],
    ]);

    const one = exampleCopy({ examples: [reading], here: selectTodayTasks([reading]), now: NOW });
    expect(one.heading).toBe("One example task, already sifted.");
    expect(sentence(one.location)).toBe("One is in your Inbox.");
  });

  it("says nothing about location when every example is already listed", () => {
    const inboxOnly = [reading, dentist];
    const copy = exampleCopy({ examples: inboxOnly, here: selectInboxTasks(inboxOnly), now: NOW });
    expect(copy.location).toEqual([]);
  });

  it("names every place when none are here", () => {
    const notToday = { ...dana, priorityBucket: "schedule" as const, urgency: 0.4 };
    const copy = exampleCopy({ examples: [notToday, reading, dentist], here: [], now: NOW });
    expect(sentence(copy.location)).toBe("Two are in your Inbox and one is in Focus.");
    expect(links(copy.location)).toEqual([
      ["Inbox", "/inbox"],
      ["Focus", "/focus"],
    ]);

    const allInbox = exampleCopy({ examples: [reading, dentist], here: [], now: NOW });
    expect(sentence(allInbox.location)).toBe("Both are in your Inbox.");
  });

  it("joins three or more places with commas and a final 'and'", () => {
    const waiting = makeTask("w", { lifecycle: "waiting" });
    const someday = makeTask("s", { lifecycle: "someday" });
    const done = makeTask("d", { lifecycle: "done" });
    const copy = exampleCopy({ examples: [reading, waiting, someday, done], here: [], now: NOW });
    expect(copy.heading).toBe("Four example tasks, already sifted.");
    expect(sentence(copy.location)).toBe(
      "One is in your Inbox, one is waiting on someone, one is saved for Someday and one is done.",
    );
    expect(links(copy.location)).toEqual([
      ["Inbox", "/inbox"],
      ["waiting on someone", "/waiting"],
      ["Someday", "/someday"],
      ["done", "/done"],
    ]);
  });

  it("here, plus more than one other place", () => {
    const waiting = makeTask("w", { lifecycle: "waiting" });
    const someday = makeTask("s", { lifecycle: "someday" });
    const examples = [dana, waiting, someday];
    const copy = exampleCopy({ examples, here: selectTodayTasks(examples), now: NOW });
    expect(sentence(copy.location)).toBe(
      "One is here; one more is waiting on someone and one is saved for Someday.",
    );
  });

  it("reads naturally for a single Waiting on, Someday, or Done group", () => {
    const only = (lifecycle: "waiting" | "someday" | "done", n: number) =>
      sentence(
        exampleCopy({
          examples: Array.from({ length: n }, (_, i) =>
            makeTask(`${lifecycle}${i}`, { lifecycle }),
          ),
          here: [],
          now: NOW,
        }).location,
      );
    expect(only("waiting", 1)).toBe("One is waiting on someone.");
    expect(only("waiting", 2)).toBe("Both are waiting on someone.");
    expect(only("someday", 1)).toBe("One is saved for Someday.");
    expect(only("someday", 3)).toBe("All three are saved for Someday.");
    expect(only("done", 1)).toBe("One is done.");
    expect(only("done", 2)).toBe("Both are done.");
  });

  it("drops the location line on the board, and the count once examples are dropped", () => {
    expect(exampleCopy({ examples: starters, now: NOW }).location).toEqual([]);
    const allDropped = starters.map((t) => ({ ...t, lifecycle: "dropped" as const }));
    const copy = exampleCopy({ examples: allDropped, here: [], now: NOW });
    expect(copy.heading).toBe("Example tasks, already sifted.");
    expect(copy.location).toEqual([]);
  });
});
