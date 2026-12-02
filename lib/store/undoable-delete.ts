"use client";

import { toast } from "@/components/ui/toast";
import type { Memory, Task } from "@/lib/domain/types";
import { getSyncHooks, useStore } from "./store";

/**
 * Delete now, commit later. The item leaves the screen at once and a toast
 * offers Undo; the server delete is only sent when the toast runs out (or
 * the page is hidden). Undo puts the item back exactly where it was, so
 * there is nothing to re-create on the server.
 */

export const UNDO_WINDOW_MS = 6000;

const pending = new Map<string, { commit: () => void; timer: ReturnType<typeof setTimeout> }>();

function insertAt<T>(list: T[], index: number, item: T): T[] {
  const next = list.slice();
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

function schedule(key: string, message: string, commit: () => void, restore: () => void): void {
  const run = () => {
    if (!pending.delete(key)) return;
    commit();
  };
  pending.set(key, { commit: run, timer: setTimeout(run, UNDO_WINDOW_MS) });
  toast(message, {
    durationMs: UNDO_WINDOW_MS,
    action: {
      label: "Undo",
      run: () => {
        const entry = pending.get(key);
        if (!entry) return;
        clearTimeout(entry.timer);
        pending.delete(key);
        restore();
      },
    },
  });
}

export function deleteTaskWithUndo(id: string): void {
  const { tasks } = useStore.getState();
  const index = tasks.findIndex((t) => t.id === id);
  const task: Task | undefined = tasks[index];
  if (!task) return;
  useStore.setState((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
  schedule(
    `tasks:${id}`,
    "Task deleted",
    () => {
      // Re-insert first so the store action finds it and runs its sync hook.
      useStore.setState((s) => ({ tasks: insertAt(s.tasks, index, task) }));
      useStore.getState().deleteTask(id);
    },
    () => {
      useStore.setState((s) => ({ tasks: insertAt(s.tasks, index, task) }));
      // A debounced edit that fired while the row was hidden found nothing to
      // send and was dropped; push the whole row so the server matches.
      getSyncHooks()?.taskUpserted(task, { created: false });
    },
  );
}

export function deleteMemoryWithUndo(id: string, restoreAs?: Memory): void {
  const { memories } = useStore.getState();
  const index = memories.findIndex((m) => m.id === id);
  const current: Memory | undefined = memories[index];
  if (!current) return;
  const memory = restoreAs ?? current;
  useStore.setState((s) => ({ memories: s.memories.filter((m) => m.id !== id) }));
  schedule(
    `memories:${id}`,
    "Memory deleted",
    () => {
      useStore.setState((s) => ({ memories: insertAt(s.memories, index, current) }));
      useStore.getState().removeMemory(id);
    },
    () => {
      useStore.setState((s) => ({ memories: insertAt(s.memories, index, memory) }));
      getSyncHooks()?.memoryUpserted(memory, { created: false });
    },
  );
}

/** Send every pending delete now (page hide, sign-out). */
export function flushPendingDeletes(): void {
  for (const { commit, timer } of Array.from(pending.values())) {
    clearTimeout(timer);
    commit();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPendingDeletes);
}
