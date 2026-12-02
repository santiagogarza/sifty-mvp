"use client";

import { cn } from "@/lib/utils/cn";
import { id as makeId } from "@/lib/utils/ids";
import { X } from "lucide-react";
import * as React from "react";
import { create } from "zustand";

/**
 * Toasts — one calm line of feedback with an optional single action.
 *
 * Used for quick, reversible changes made away from the detail sheet (a
 * keyboard snooze, a bulk move) so the result is visible and undoable
 * without hunting for the task. Deliberately not a notification center:
 * at most a few at once, each gone in seconds.
 */

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  action?: ToastAction;
}

interface ToastState {
  toasts: ToastItem[];
  push: (toast: ToastItem) => void;
  dismiss: (id: string) => void;
}

const MAX_VISIBLE = 3;
const DEFAULT_DURATION_MS = 6000;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: (toast) => set((s) => ({ toasts: [...s.toasts, toast].slice(-MAX_VISIBLE) })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

interface ToastTimer {
  handle: ReturnType<typeof setTimeout> | null;
  remainingMs: number;
  startedAt: number;
}

const timers = new Map<string, ToastTimer>();

function startTimer(id: string, ms: number) {
  timers.set(id, {
    remainingMs: ms,
    startedAt: Date.now(),
    handle: setTimeout(() => {
      timers.delete(id);
      useToastStore.getState().dismiss(id);
    }, ms),
  });
}

export function toast(
  message: string,
  opts: { action?: ToastAction; durationMs?: number } = {},
): string {
  const item: ToastItem = { id: makeId("toast"), message, action: opts.action };
  useToastStore.getState().push(item);
  startTimer(item.id, opts.durationMs ?? DEFAULT_DURATION_MS);
  return item.id;
}

export function dismissToast(id: string): void {
  const timer = timers.get(id);
  if (timer?.handle) clearTimeout(timer.handle);
  timers.delete(id);
  useToastStore.getState().dismiss(id);
}

/** Stops a toast's countdown, keeping the time it had left. */
function pauseToast(id: string) {
  const timer = timers.get(id);
  if (!timer?.handle) return;
  clearTimeout(timer.handle);
  timer.handle = null;
  timer.remainingMs = Math.max(0, timer.remainingMs - (Date.now() - timer.startedAt));
}

function resumeToast(id: string) {
  const timer = timers.get(id);
  if (!timer || timer.handle) return;
  startTimer(id, timer.remainingMs);
}

/**
 * Where focus goes when a toast that held it goes away (its button, or any
 * other removal): back to the element that had focus before it entered the
 * toasts (a task row, so j/k keep working), else the task list. A page with
 * neither leaves focus on <body>. Toasts never time out while focused or
 * hovered, so a keyboard or screen-reader user gets as long as they need.
 */
function restoreFocus(previous: HTMLElement | null) {
  // Wait for React to commit the action and the dismissal: a row focused
  // before the undone task is re-inserted would sync the list's highlight
  // to a stale index. Leave focus alone if the action moved it somewhere.
  setTimeout(() => {
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const target =
      previous?.isConnected && previous !== document.body
        ? previous
        : document.querySelector<HTMLElement>('[role="listbox"]');
    target?.focus({ preventScroll: true });
  }, 0);
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const focusedToastRef = React.useRef<string | null>(null);

  const release = React.useCallback(() => {
    const previous = returnFocusRef.current;
    returnFocusRef.current = null;
    focusedToastRef.current = null;
    return previous;
  }, []);

  // Safety net: the toast holding focus went away without going through
  // its buttons (pushed out by newer toasts, or dismissed elsewhere).
  React.useLayoutEffect(() => {
    const id = focusedToastRef.current;
    if (id && !toasts.some((t) => t.id === id)) restoreFocus(release());
  }, [toasts, release]);

  if (toasts.length === 0) return null;

  const finish = (id: string, run?: () => void) => {
    const previous = release();
    run?.();
    dismissToast(id);
    restoreFocus(previous);
  };

  return (
    <div
      aria-live="polite"
      onFocus={(e) => {
        // Only remember focus arriving from outside the toasts.
        const from = e.relatedTarget;
        if (from instanceof HTMLElement && !e.currentTarget.contains(from)) {
          returnFocusRef.current = from;
        }
      }}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && e.currentTarget.contains(to)) return;
        const id = focusedToastRef.current;
        const previous = release();
        // No new target and the toast is gone: it was removed under focus.
        if (!to && id && !useToastStore.getState().toasts.some((t) => t.id === id)) {
          restoreFocus(previous);
        }
      }}
      className={cn(
        "pointer-events-none fixed z-40 flex flex-col items-center gap-2",
        // Clear of the bottom nav and of the sync notice's slot (it sits
        // 92px up and may wrap to two lines), so Undo is never painted over.
        "bottom-[172px] left-1/2 -translate-x-1/2",
        "md:bottom-[calc(1rem+env(safe-area-inset-bottom))] md:left-auto md:right-[calc(1rem+env(safe-area-inset-right))] md:translate-x-0 md:items-end",
      )}
    >
      {toasts.map((t) => (
        <ToastCard
          key={t.id}
          toast={t}
          onFocusIn={() => {
            focusedToastRef.current = t.id;
          }}
          onFinish={(run) => finish(t.id, run)}
        />
      ))}
    </div>
  );
}

function ToastCard({
  toast: t,
  onFocusIn,
  onFinish,
}: {
  toast: ToastItem;
  onFocusIn: () => void;
  onFinish: (run?: () => void) => void;
}) {
  const focused = React.useRef(false);
  const hovered = React.useRef(false);
  const sync = () => {
    if (focused.current || hovered.current) pauseToast(t.id);
    else resumeToast(t.id);
  };

  return (
    <div
      role="status"
      data-testid="toast"
      onFocus={() => {
        onFocusIn();
        focused.current = true;
        sync();
      }}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && e.currentTarget.contains(to)) return;
        focused.current = false;
        sync();
      }}
      onPointerEnter={() => {
        hovered.current = true;
        sync();
      }}
      onPointerLeave={() => {
        hovered.current = false;
        sync();
      }}
      className={cn(
        "pointer-events-auto flex items-center gap-3 rounded-full border border-[var(--border)]",
        "bg-[var(--bg-elevated)]/95 backdrop-blur pl-4 pr-1.5 py-1.5 shadow-sm",
        "text-[12.5px] text-[var(--fg)] animate-fade-in",
      )}
    >
      <span>{t.message}</span>
      {t.action ? (
        <button
          type="button"
          onClick={() => onFinish(t.action?.run)}
          className="rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
        >
          {t.action.label}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onFinish()}
        aria-label="Dismiss"
        className="rounded-full p-1 text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]"
      >
        <X size={12} />
      </button>
    </div>
  );
}
