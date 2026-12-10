// @vitest-environment jsdom
import type { Task } from "@/lib/domain/types";
import { registerSyncHooks, useStore } from "@/lib/store/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** SIF-17: the weekly review's progress lives in the persisted store. */

const task = (id: string, lifecycle: Task["lifecycle"]) => ({ id, lifecycle }) as Task;

beforeEach(() => {
  useStore.setState({ tasks: [task("a", "inbox"), task("b", "someday")], review: null });
});

afterEach(() => {
  registerSyncHooks(null);
  vi.useRealTimers();
});

describe("review slice", () => {
  it("starts at step 1 with a snapshot of every task's status", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T21:00:00.000Z"));
    useStore.getState().startReview();
    expect(useStore.getState().review).toEqual({
      step: 1,
      startedAt: "2026-12-10T21:00:00.000Z",
      snapshot: { a: "inbox", b: "someday" },
    });
  });

  it("keeps the snapshot while the step advances, clamped to the last step", () => {
    const { startReview, setReviewStep } = useStore.getState();
    startReview();
    useStore.getState().setLifecycle("a", "active");
    setReviewStep(3);
    expect(useStore.getState().review).toMatchObject({
      step: 3,
      snapshot: { a: "inbox", b: "someday" },
    });
    setReviewStep(7);
    expect(useStore.getState().review?.step).toBe(4);
  });

  it("ignores step changes when no review is in progress", () => {
    useStore.getState().setReviewStep(2);
    expect(useStore.getState().review).toBeNull();
  });

  it("clears progress", () => {
    useStore.getState().startReview();
    useStore.getState().clearReview();
    expect(useStore.getState().review).toBeNull();
  });

  it("starting again replaces the snapshot", () => {
    const { startReview, setReviewStep } = useStore.getState();
    startReview();
    setReviewStep(3);
    useStore.getState().setLifecycle("a", "done");
    startReview();
    expect(useStore.getState().review).toMatchObject({
      step: 1,
      snapshot: { a: "done", b: "someday" },
    });
  });

  it("persists with the rest of the store, so a reload resumes the step", async () => {
    useStore.getState().startReview();
    useStore.getState().setReviewStep(2);
    const saved = JSON.parse(window.localStorage.getItem("sifty-store-v1") ?? "{}");
    expect(saved.state.review).toMatchObject({ step: 2, snapshot: { a: "inbox" } });

    useStore.setState({ review: null }, false);
    window.localStorage.setItem("sifty-store-v1", JSON.stringify(saved));
    await useStore.persist.rehydrate();
    expect(useStore.getState().review).toMatchObject({ step: 2, snapshot: { a: "inbox" } });

    useStore.getState().clearReview();
    const cleared = JSON.parse(window.localStorage.getItem("sifty-store-v1") ?? "{}");
    expect(cleared.state.review).toBeNull();
  });
});
