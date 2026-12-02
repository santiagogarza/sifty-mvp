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
  registerSyncHooks({ taskDeleted, memoryDeleted, taskUpserted, memoryUpserted } as never);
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
    // The whole row is re-sent, so an edit dropped while it was hidden lands.
    expect(taskUpserted).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }), {
      created: false,
    });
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
