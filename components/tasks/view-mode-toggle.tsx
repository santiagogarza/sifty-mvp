"use client";

import type { TaskViewMode } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { Columns3, Rows3 } from "lucide-react";
import * as React from "react";
import { loadTaskBoard, prefetchTaskBoard, useBoardChunk } from "./board-loader";
import { useViewMode } from "./use-view-mode";

/**
 * Subtle list ⇄ board switch, shown in the page header of every task view.
 * Icon-only on purpose — it's a preference, not a call to action. Touch
 * screens get 36px buttons so the switch is tappable, keyed to the same
 * `pointer: coarse` signal as the row's complete circle.
 */
export function ViewModeToggle() {
  const { mode, select: selectMode } = useViewMode();
  const chunk = useBoardChunk();
  // While the board can't load, the view shows the list; say so, and let a
  // click on Board try again.
  const shown: TaskViewMode | null =
    mode === "board" && chunk.failed && !chunk.Board ? "list" : mode;
  const select = React.useCallback(
    (next: TaskViewMode) => {
      selectMode(next);
      if (next === "board") loadTaskBoard().catch(() => {});
    },
    [selectMode],
  );

  return (
    <div
      role="group"
      aria-label="View mode"
      className="inline-flex items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-0.5"
    >
      <ModeButton
        mode="list"
        current={shown}
        label="List view"
        onSelect={select}
        icon={<Rows3 size={13} />}
      />
      <ModeButton
        mode="board"
        current={shown}
        label="Board view"
        onSelect={select}
        onIntent={prefetchTaskBoard}
        icon={<Columns3 size={13} />}
      />
    </div>
  );
}

const PRE_PAINT_LOOK: Record<TaskViewMode, string> = {
  list: "text-[var(--fg-subtle)] view-list:bg-[var(--surface-muted)] view-list:text-[var(--fg)] view-list:shadow-[inset_0_0_0_1px_var(--border-strong)]",
  board:
    "text-[var(--fg-subtle)] view-board:bg-[var(--surface-muted)] view-board:text-[var(--fg)] view-board:shadow-[inset_0_0_0_1px_var(--border-strong)]",
};

function ModeButton({
  mode,
  current,
  label,
  icon,
  onSelect,
  onIntent,
}: {
  mode: TaskViewMode;
  /** Null before the store rehydrates; the pre-paint `html[data-view]` picks the pressed look. */
  current: TaskViewMode | null;
  label: string;
  icon: React.ReactNode;
  onSelect: (mode: TaskViewMode) => void;
  /** Hover or focus: the user is likely to pick this mode next. */
  onIntent?: () => void;
}) {
  const active = current === mode;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={() => onSelect(mode)}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className={cn(
        "flex size-6 items-center justify-center rounded-[5px] pointer-coarse:size-9",
        "transition-colors duration-150 ease-[var(--ease-product)]",
        current === null
          ? PRE_PAINT_LOOK[mode]
          : active
            ? "bg-[var(--surface-muted)] text-[var(--fg)] shadow-[inset_0_0_0_1px_var(--border-strong)]"
            : "text-[var(--fg-subtle)] hover:text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]",
      )}
    >
      {icon}
    </button>
  );
}
