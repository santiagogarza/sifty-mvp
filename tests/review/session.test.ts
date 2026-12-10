import type { Lifecycle } from "@/lib/domain/types";
import {
  REVIEW_STEP_COUNT,
  clampReviewStep,
  snapshotTasks,
  summarizeReviewSession,
} from "@/lib/review/session";
import { REVIEW_STEPS } from "@/lib/review/steps";
import { describe, expect, it } from "vitest";

const t = (id: string, lifecycle: Lifecycle) => ({ id, lifecycle });

describe("snapshotTasks", () => {
  it("maps every task id to its current status", () => {
    expect(snapshotTasks([t("a", "inbox"), t("b", "waiting")])).toEqual({
      a: "inbox",
      b: "waiting",
    });
  });
});

describe("summarizeReviewSession", () => {
  it("is all zeros when nothing changed", () => {
    const tasks = [t("a", "inbox"), t("b", "waiting"), t("c", "someday")];
    expect(summarizeReviewSession(snapshotTasks(tasks), tasks)).toEqual({
      filedFromInbox: 0,
      markedDone: 0,
      movedToSomedayOrDropped: 0,
    });
  });

  it("is all zeros for an empty workspace", () => {
    expect(summarizeReviewSession({}, [])).toEqual({
      filedFromInbox: 0,
      markedDone: 0,
      movedToSomedayOrDropped: 0,
    });
  });

  it("counts Inbox tasks filed to any other status", () => {
    const snapshot = { a: "inbox", b: "inbox", c: "inbox", d: "inbox" } as const;
    const now = [t("a", "active"), t("b", "waiting"), t("c", "inbox"), t("d", "someday")];
    expect(summarizeReviewSession(snapshot, now).filedFromInbox).toBe(3);
  });

  it("counts completions from any status, but not tasks already done", () => {
    const snapshot = { a: "inbox", b: "waiting", c: "done" } as const;
    const now = [t("a", "done"), t("b", "done"), t("c", "done")];
    const summary = summarizeReviewSession(snapshot, now);
    expect(summary.markedDone).toBe(2);
    expect(summary.filedFromInbox).toBe(1);
  });

  it("counts moves into Someday or Dropped, but not moves between them", () => {
    const snapshot = { a: "waiting", b: "someday", c: "inbox", d: "active" } as const;
    const now = [t("a", "dropped"), t("b", "dropped"), t("c", "someday"), t("d", "active")];
    expect(summarizeReviewSession(snapshot, now).movedToSomedayOrDropped).toBe(2);
  });

  it("lets one task count in each question it answers", () => {
    const summary = summarizeReviewSession({ a: "inbox" }, [t("a", "someday")]);
    expect(summary).toEqual({ filedFromInbox: 1, markedDone: 0, movedToSomedayOrDropped: 1 });
  });

  it("ignores tasks created or deleted during the review", () => {
    const snapshot = { gone: "inbox" } as const;
    const now = [t("new", "done")];
    expect(summarizeReviewSession(snapshot, now)).toEqual({
      filedFromInbox: 0,
      markedDone: 0,
      movedToSomedayOrDropped: 0,
    });
  });

  it("does not treat prototype keys as snapshot entries", () => {
    expect(summarizeReviewSession({}, [t("toString", "done")]).markedDone).toBe(0);
  });

  it("counts a task that left and came back as unchanged", () => {
    expect(summarizeReviewSession({ a: "inbox" }, [t("a", "inbox")]).filedFromInbox).toBe(0);
  });
});

describe("review steps", () => {
  it("has four steps in order, ending with the wrap-up", () => {
    expect(REVIEW_STEPS.map((s) => s.id)).toEqual(["inbox", "waiting", "someday", "wrap"]);
    expect(REVIEW_STEPS).toHaveLength(REVIEW_STEP_COUNT);
  });

  it("clamps persisted step numbers into range", () => {
    expect(clampReviewStep(0)).toBe(1);
    expect(clampReviewStep(2.7)).toBe(2);
    expect(clampReviewStep(9)).toBe(4);
    expect(clampReviewStep(Number.NaN)).toBe(1);
  });
});
