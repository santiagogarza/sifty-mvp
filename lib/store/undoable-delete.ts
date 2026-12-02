"use client";

import { toast } from "@/components/ui/toast";
import { watchSift } from "@/lib/ai/run-triage";
import type { Memory, Task } from "@/lib/domain/types";
import { getSyncHooks, pendingDeletes, useStore } from "./store";

/**
 * Delete now, commit later. The item leaves the screen at once and a toast
 * offers Undo; the server delete is only sent when the toast runs out (or
 * the page is hidden). Undo puts the item back exactly where it was, so
 * there is nothing to re-create on the server. While the window is open the
 * id sits in `pendingDeletes`, so a pull neither restores the row nor drops
 * its unsent changes.
 */

export const UNDO_WINDOW_MS = 6000;

const pending = new Map<string, { commit: () => void; timer: ReturnType<typeof setTimeout> }>();

/** Insert at `index`, replacing any copy with the same id a pull put back. */
function restoreAt<T extends { id: string }>(list: T[], index: number, item: T): T[] {
  const next = list.filter((x) => x.id !== item.id);
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

function schedule(
  kind: "tasks" | "memories",
  id: string,
  message: string,
  commit: () => void,
  restore: () => void,
): void {
  const key = `${kind}:${id}`;
  pendingDeletes[kind].add(id);
  const run = () => {
    if (!pending.delete(key)) return;
    pendingDeletes[kind].delete(id);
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
        pendingDeletes[kind].delete(id);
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
  // Edits not yet on the server. A debounced push that fires while the row
  // is hidden finds nothing and is dropped, so Undo re-sends exactly these,
  // and nothing else: the rest of the snapshot may be stale (a sift can
  // finish while the row is hidden). `["*"]` means the server has never
  // had the row (an unsent capture), so Undo re-sends the create.
  const unsent = getSyncHooks()?.pendingKeys("tasks", id) ?? [];
  useStore.setState((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
  schedule(
    "tasks",
    id,
    "Task deleted",
    () => {
      // Re-insert first so the store action finds it and runs its sync hook.
      useStore.setState((s) => ({ tasks: restoreAt(s.tasks, index, task) }));
      useStore.getState().deleteTask(id);
    },
    () => {
      useStore.setState((s) => ({ tasks: restoreAt(s.tasks, index, task) }));
      const hooks = getSyncHooks();
      if (unsent.includes("*")) hooks?.taskUpserted(task, { created: true });
      else if (unsent.length > 0) {
        hooks?.taskUpserted(task, {
          created: false,
          changedKeys: unsent as (keyof Task & string)[],
        });
      }
      // The watcher stops when its row leaves the store; pick the sift back
      // up so a result that landed meanwhile is adopted, not overwritten.
      if (task.aiStatus === "pending" || task.aiStatus === "running") void watchSift(id);
    },
  );
}

export function deleteMemoryWithUndo(id: string, restoreAs?: Memory): void {
  const { memories } = useStore.getState();
  const index = memories.findIndex((m) => m.id === id);
  const current: Memory | undefined = memories[index];
  if (!current) return;
  const memory = restoreAs ?? current;
  const neverSent = (getSyncHooks()?.pendingKeys("memories", id) ?? []).includes("*");
  useStore.setState((s) => ({ memories: s.memories.filter((m) => m.id !== id) }));
  schedule(
    "memories",
    id,
    "Memory deleted",
    () => {
      useStore.setState((s) => ({ memories: restoreAt(s.memories, index, current) }));
      useStore.getState().removeMemory(id);
    },
    () => {
      useStore.setState((s) => ({ memories: restoreAt(s.memories, index, memory) }));
      // Only the user writes memories, so the restored copy is the truth.
      getSyncHooks()?.memoryUpserted(memory, { created: neverSent });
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
