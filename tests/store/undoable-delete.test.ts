// @vitest-environment jsdom
import { useToastStore } from "@/components/ui/toast";
import type { Memory, Task } from "@/lib/domain/types";
import { registerSyncHooks, useStore } from "@/lib/store/store";
import {
  UNDO_WINDOW_MS,
  deleteMemoryWithUndo,
  deleteTaskWithUndo,
  flushPendingDeletes,
} from "@/lib/store/undoable-delete";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const watchSift = vi.fn(async (_id: string) => {});
vi.mock("@/lib/ai/run-triage", () => ({ watchSift: (id: string) => watchSift(id) }));
let pendingKeys: string[] = [];

const taskDeleted = vi.fn();
const memoryDeleted = vi.fn();
const taskUpserted = vi.fn();
const memoryUpserted = vi.fn();

const t = (id: string) => ({ id, title: id }) as unknown as Task;
const m = (id: string, text: string) =>
  ({ id, text, kind: "fact", pinned: false }) as unknown as Memory;

beforeEach(() => {
  vi.useFakeTimers();
  taskDeleted.mockClear();
  memoryDeleted.mockClear();
  taskUpserted.mockClear();
  memoryUpserted.mockClear();
  watchSift.mockClear();
  pendingKeys = [];
  registerSyncHooks({
    taskDeleted,
    memoryDeleted,
    taskUpserted,
    memoryUpserted,
    pendingKeys: () => pendingKeys,
  } as never);
  useToastStore.setState({ toasts: [] });
  useStore.setState({
    tasks: [t("a"), t("b"), t("c")],
    memories: [m("m1", "Mornings"), m("m2", "Tea")],
  });
});
afterEach(() => {
  flushPendingDeletes();
  registerSyncHooks(null);
  vi.useRealTimers();
});

const undo = () => useToastStore.getState().toasts.at(-1)!.action!.run();

describe("deleteTaskWithUndo", () => {
  it("hides the task at once and sends nothing to the server yet", () => {
    deleteTaskWithUndo("b");
    expect(useStore.getState().tasks.map((x) => x.id)).toEqual(["a", "c"]);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ message: "Task deleted" });
    expect(taskDeleted).not.toHaveBeenCalled();
  });

  it("Undo puts it back in the same place and never deletes on the server", () => {
    deleteTaskWithUndo("b");
    undo();
    expect(useStore.getState().tasks.map((x) => x.id)).toEqual(["a", "b", "c"]);
    // Nothing was pending, so nothing is re-sent (a stale snapshot must not
    // overwrite server-side changes such as a finished sift).
    expect(taskUpserted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(UNDO_WINDOW_MS + 100);
    expect(taskDeleted).not.toHaveBeenCalled();
  });

  it("commits the delete once the undo window passes", () => {
    deleteTaskWithUndo("b");
    vi.advanceTimersByTime(UNDO_WINDOW_MS);
    expect(taskDeleted).toHaveBeenCalledWith("b");
    expect(useStore.getState().tasks.map((x) => x.id)).toEqual(["a", "c"]);
  });

  it("a page hide flushes pending deletes immediately", () => {
    deleteTaskWithUndo("a");
    window.dispatchEvent(new Event("pagehide"));
    expect(taskDeleted).toHaveBeenCalledWith("a");
  });
});

describe("deleteTaskWithUndo and pending work", () => {
  it("re-sends only the keys that were still unsent at delete time", () => {
    pendingKeys = ["title"];
    deleteTaskWithUndo("b");
    undo();
    expect(taskUpserted).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }), {
      created: false,
      changedKeys: ["title"],
    });
  });

  it("picks the sift watcher back up for a task that was still organizing", () => {
    useStore.setState({ tasks: [t("a"), { ...t("b"), aiStatus: "running" } as Task] });
    deleteTaskWithUndo("b");
    undo();
    expect(watchSift).toHaveBeenCalledWith("b");
    expect(taskUpserted).not.toHaveBeenCalled();
  });
});

describe("deleteMemoryWithUndo", () => {
  it("Undo after emptying a memory restores the text it had before the edit", () => {
    useStore.setState({ memories: [m("m1", ""), m("m2", "Tea")] });
    deleteMemoryWithUndo("m1", m("m1", "Mornings"));
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ message: "Memory deleted" });
    undo();
    expect(useStore.getState().memories.map((x) => x.text)).toEqual(["Mornings", "Tea"]);
    expect(memoryUpserted).toHaveBeenCalledWith(expect.objectContaining({ text: "Mornings" }), {
      created: false,
    });
    vi.advanceTimersByTime(UNDO_WINDOW_MS + 100);
    expect(memoryDeleted).not.toHaveBeenCalled();
  });
});
