"use client";

import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/domain/status";
import type { Label, Task } from "@/lib/domain/types";
import {
  BOARD_LIFECYCLES,
  type BoardColumn,
  type BoardLifecycle,
  selectBoardColumns,
} from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { formatRelativeDay, isOverdue, isToday } from "@/lib/utils/dates";
import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardCode,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { AiStatusInline } from "./ai-status";
import { BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS } from "./board-layout";
import { ConfidencePill, confidenceBand } from "./confidence-pill";
import { PriorityPill } from "./priority-pill";
import { RepeatGlyph } from "./repeat-glyph";
import { VIEW_PARAM } from "./use-view-mode";

/**
 * Kanban board: one column per lifecycle stage, drag a card between columns
 * to move it. Card order inside a column is derived (same sorts as the list
 * views), so there is no manual reordering — dropping anywhere in a column
 * is enough.
 *
 * DnD notes:
 *  - Mouse drags need 5px of travel before they start, so a plain click
 *    still opens the detail sheet. Touch drags need a 200ms hold, so the
 *    board can scroll horizontally without picking cards up.
 *  - The floating card is a DragOverlay clone; the source card dims in
 *    place, which keeps columns from reflowing mid-drag.
 *  - Keyboard: Space picks a card up, Left/Right jump it a whole column,
 *    Space drops, Escape cancels. Enter always opens the detail sheet.
 */

const COLUMN_DOTS: Record<BoardLifecycle, string> = {
  inbox: "bg-[var(--fg-subtle)]",
  active: "bg-[var(--accent)]",
  waiting: "bg-[var(--ai)]",
  someday: "bg-[var(--border-strong)]",
  done: "bg-[var(--done)]",
};

/** Keep the Done column skimmable — history lives in the list views. */
const DONE_VISIBLE_LIMIT = 25;

// Prefer the column under the pointer; fall back to overlap so drops just
// outside a column edge still land somewhere sensible.
const collisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length > 0 ? within : rectIntersection(args);
};

/** The column one step left or right of `from`, or null at either end. */
export function adjacentBoardColumn(
  from: BoardLifecycle,
  direction: "left" | "right",
): BoardLifecycle | null {
  const index = BOARD_LIFECYCLES.indexOf(from) + (direction === "right" ? 1 : -1);
  return BOARD_LIFECYCLES[index] ?? null;
}

const CARD_INSET = 6;
/** Column header height: the overlay sits below it so the name stays readable. */
const COLUMN_HEADER = 40;

// Left/Right place the card just inside the neighbouring column, below its
// header, so the rect-intersection fallback lands on it; Up/Down do nothing
// because in-column order is derived, not manual.
const columnCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const direction =
    event.code === KeyboardCode.Right ? "right" : event.code === KeyboardCode.Left ? "left" : null;
  if (!direction) return undefined;
  event.preventDefault();
  const from = (context.over?.id ?? context.active?.data.current?.lifecycle) as
    | BoardLifecycle
    | undefined;
  if (!from) return undefined;
  const to = adjacentBoardColumn(from, direction);
  const rect = to ? context.droppableRects.get(to) : undefined;
  if (!rect) return undefined;
  return { x: rect.left + CARD_INSET, y: rect.top + COLUMN_HEADER };
};

export const BOARD_KEYBOARD_INSTRUCTIONS =
  "Press Enter to open this task. To move it to another column, press Space, use the left and right arrow keys, then press Space again to drop it. Press Escape to cancel.";

/**
 * dnd-kit has no public cancel; its KeyboardSensor cancels on a window
 * `visibilitychange`, which nothing else listens for on window (the real
 * event fires on document).
 */
function cancelKeyboardDrag() {
  window.dispatchEvent(new Event("visibilitychange"));
}

function columnName(id: unknown): string {
  return BOARD_LIFECYCLES.includes(id as BoardLifecycle)
    ? statusLabel(id as BoardLifecycle)
    : "no column";
}

/** How long the page's column stays outlined after the board opens on it. */
const SPOTLIGHT_MS = 1600;

/**
 * Leaving the board for the full Done list, then pressing Back: the browser
 * restores the window's scroll but not the board's own sideways scroll, and
 * the spotlight would move it to the page's column, leaving the user looking
 * at empty space below short columns. The board's scroll is kept on its
 * history entry and kept current as it scrolls, so returning to that entry
 * (Back, Forward, reload) lands where the user left it; a fresh visit to the
 * page gets a new entry and the spotlight.
 */
const RETURN_KEY = "siftyBoardScrollLeft";
/** Safari allows about 100 replaceState calls per 30 s; scroll saves are debounced. */
const SAVE_SCROLL_MS = 150;

function saveBoardReturn(scrollLeft: number) {
  window.history.replaceState({ ...window.history.state, [RETURN_KEY]: scrollLeft }, "");
}

/** The board's entry URL; the detail sheet's `?task=` opens and closes on the same entry. */
function boardEntry(): string {
  const params = new URLSearchParams(window.location.search);
  params.delete("task");
  return `${window.location.pathname}?${params}`;
}

/** The board scroll saved on this history entry, if the user has been here before. */
export function savedBoardScroll(): number | null {
  const left = (window.history.state as Record<string, unknown> | null)?.[RETURN_KEY];
  return typeof left === "number" ? left : null;
}

/**
 * The horizontal scroll that brings `column` fully into view inside a
 * scroller of `viewWidth` (padding already excluded), or null when it is
 * visible already. Columns are measured from the scroller's content edge.
 */
export function spotlightScrollLeft(
  column: { left: number; width: number },
  view: { scrollLeft: number; width: number; padLeft: number; padRight: number },
): number | null {
  const viewLeft = view.scrollLeft + view.padLeft;
  const viewRight = view.scrollLeft + view.width - view.padRight;
  if (column.left < viewLeft) return column.left - view.padLeft;
  if (column.left + column.width > viewRight) {
    return column.left + column.width - view.width + view.padRight;
  }
  return null;
}

export function TaskBoard({
  onOpen,
  emptyState,
  spotlight,
}: {
  onOpen: (id: string) => void;
  emptyState?: React.ReactNode;
  /** Column for the current page: scrolled into view and briefly outlined. */
  spotlight?: BoardLifecycle;
}) {
  const tasks = useStore((s) => s.tasks);
  const labels = useStore((s) => s.labels);
  const setLifecycle = useStore((s) => s.setLifecycle);

  const columns = React.useMemo(() => selectBoardColumns(tasks), [tasks]);
  const labelMap = React.useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);

  const [activeId, setActiveId] = React.useState<string | null>(null);
  const activeTask = activeId ? (tasks.find((t) => t.id === activeId) ?? null) : null;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnCoordinates,
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
    }),
  );

  const [scroller, setScroller] = React.useState<HTMLDivElement | null>(null);
  const moreRight = useCanScrollRight(scroller);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const [outlined, setOutlined] = React.useState<BoardLifecycle | null>(null);
  const hasColumns = !tasks.every((t) => t.lifecycle === "dropped");

  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !hasColumns) return;
    const saved = savedBoardScroll();
    if (saved != null) {
      scroller.scrollLeft = saved;
      return;
    }
    const column = spotlight
      ? scroller.querySelector<HTMLElement>(`[data-column="${spotlight}"]`)
      : null;
    if (!column || !spotlight) return;
    const style = getComputedStyle(scroller);
    const left = spotlightScrollLeft(
      { left: column.offsetLeft, width: column.offsetWidth },
      {
        scrollLeft: scroller.scrollLeft,
        width: scroller.clientWidth,
        padLeft: Number.parseFloat(style.paddingLeft) || 0,
        padRight: Number.parseFloat(style.paddingRight) || 0,
      },
    );
    if (left != null) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      scroller.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
    }
    setOutlined(spotlight);
    const timer = window.setTimeout(() => setOutlined(null), SPOTLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [spotlight, hasColumns]);

  React.useEffect(() => {
    if (!scroller) return;
    const entry = boardEntry();
    let timer = 0;
    const save = () => {
      window.clearTimeout(timer);
      timer = 0;
      // A late timer must not write onto the next page's entry.
      if (boardEntry() === entry) saveBoardReturn(scroller.scrollLeft);
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, SAVE_SCROLL_MS);
    };
    // A press or keyboard activation that leaves the page must not drop a save still in its debounce.
    const flush = () => {
      if (timer) save();
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", flush, true);
    document.addEventListener("click", flush, true);
    return () => {
      window.clearTimeout(timer);
      scroller.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", flush, true);
      document.removeEventListener("click", flush, true);
    };
  }, [scroller]);

  // Opening or closing the detail sheet replaces the entry's state, dropping the saved scroll.
  const taskParam = useSearchParams()?.get("task") ?? null;
  const sheetWasOpen = React.useRef(taskParam != null);
  React.useEffect(() => {
    if (scroller && sheetWasOpen.current && taskParam == null) {
      saveBoardReturn(scroller.scrollLeft);
    }
    sheetWasOpen.current = taskParam != null;
  }, [scroller, taskParam]);

  // The first "over" fires right after pick-up for the card's own column;
  // skipping repeats keeps it from replacing the pick-up instructions.
  const lastOver = React.useRef<unknown>(null);
  const titleOf = (id: unknown) => tasks.find((t) => t.id === id)?.title ?? "Task";
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      lastOver.current = active.data.current?.lifecycle;
      return `Picked up ${titleOf(active.id)} in ${columnName(active.data.current?.lifecycle)}. Use the left and right arrow keys to change columns, Space to drop, Escape to cancel.`;
    },
    onDragOver: ({ active, over }) => {
      if (!over || over.id === lastOver.current) return undefined;
      lastOver.current = over.id;
      return `${titleOf(active.id)} is over ${columnName(over.id)}.`;
    },
    onDragEnd: ({ active, over }) => {
      const from = active.data.current?.lifecycle;
      if (!over || over.id === from) {
        return `${titleOf(active.id)} stays in ${columnName(from)}.`;
      }
      return `${titleOf(active.id)} moved to ${columnName(over.id)}.`;
    },
    onDragCancel: ({ active }) =>
      `Move cancelled. ${titleOf(active.id)} stays in ${columnName(active.data.current?.lifecycle)}.`,
  };

  // A keyboard drag must not outlive the card's focus: the sensor reads keys
  // from the whole document, so a dialog opened by a click would otherwise
  // drive the hidden drag with its typing.
  const keyboardDrag = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!activeId || keyboardDrag.current !== activeId) return;
    const card = document.querySelector<HTMLElement>(`[data-board-card="${CSS.escape(activeId)}"]`);
    if (!card) return;
    const leave = (target: EventTarget | null) => {
      if (keyboardDrag.current && !(target instanceof Node && card.contains(target))) {
        keyboardDrag.current = null;
        cancelKeyboardDrag();
      }
    };
    const onFocusOut = (e: FocusEvent) => leave(e.relatedTarget);
    const onPointerDown = (e: PointerEvent) => leave(e.target);
    card.addEventListener("focusout", onFocusOut);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      card.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [activeId]);

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    keyboardDrag.current = e.activatorEvent instanceof KeyboardEvent ? id : null;
    setActiveId(id);
  };

  const onDragEnd = (e: DragEndEvent) => {
    keyboardDrag.current = null;
    setActiveId(null);
    const target = e.over?.id as BoardLifecycle | undefined;
    if (!target) return;
    const task = tasks.find((t) => t.id === e.active.id);
    if (!task || task.lifecycle === target) return;
    setLifecycle(task.id, target);
  };

  if (!hasColumns && emptyState) {
    // Same breakout as the board header, so the empty state lines up under it.
    return <div className={cn(BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS)}>{emptyState}</div>;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: BOARD_KEYBOARD_INSTRUCTIONS },
      }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        keyboardDrag.current = null;
        setActiveId(null);
      }}
    >
      {/* select-none: a drag that starts a few px off a card must not start
          highlighting text; card text is readable in the detail sheet. */}
      <div className={cn(BOARD_BREAKOUT_CLASS, "relative select-none")}>
        {/* scroll-pl matches the gutter so snapping to the first column
            doesn't scroll the gutter away. */}
        <div
          ref={(el) => {
            scrollerRef.current = el;
            setScroller(el);
          }}
          data-board-scroller
          className={cn(
            "relative flex gap-3 overflow-x-auto pb-10 snap-x snap-proximity",
            "scroll-pl-4 sm:scroll-pl-6 md:scroll-pl-8",
            BOARD_GUTTER_CLASS,
          )}
        >
          {columns.map((column) => (
            <BoardColumnView
              key={column.lifecycle}
              column={column}
              labelMap={labelMap}
              onOpen={onOpen}
              dragging={activeId != null}
              outlined={outlined === column.lifecycle}
            />
          ))}
        </div>
        {/* Gutter-wide: hints at more columns while covering less of the one in view than a wider fade would. */}
        <div
          aria-hidden
          data-testid="board-fade"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-4 sm:w-6 md:w-8",
            "bg-linear-to-l from-[var(--bg)] to-transparent",
            "transition-opacity duration-200 ease-[var(--ease-product)]",
            moreRight ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.32, 0.72, 0.18, 1)" }}>
        {activeTask ? <BoardCardContent task={activeTask} labelMap={labelMap} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

/** True while the scroller has columns hidden past its right edge. */
function useCanScrollRight(el: HTMLElement | null) {
  const [canScroll, setCanScroll] = React.useState(false);
  React.useEffect(() => {
    if (!el) return;
    const update = () => setCanScroll(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [el]);
  return canScroll;
}

function BoardColumnView({
  column,
  labelMap,
  onOpen,
  dragging,
  outlined,
}: {
  column: BoardColumn;
  labelMap: Map<string, Label>;
  onOpen: (id: string) => void;
  dragging: boolean;
  outlined: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.lifecycle });
  // The full history is the Done list; on the board /done is this board.
  const isDone = column.lifecycle === "done";
  const visible = isDone ? column.tasks.slice(0, DONE_VISIBLE_LIMIT) : column.tasks;
  const hidden = column.tasks.length - visible.length;

  return (
    <section
      ref={setNodeRef}
      aria-label={`${statusLabel(column.lifecycle)} column`}
      data-column={column.lifecycle}
      data-outlined={outlined || undefined}
      className={cn(
        "flex w-[248px] min-w-[248px] flex-1 snap-start flex-col self-start",
        "rounded-[var(--radius-lg)] border p-1.5",
        "transition-[background-color,border-color,box-shadow] duration-150 ease-[var(--ease-product)]",
        isOver
          ? "border-[var(--border-strong)] bg-[var(--surface-muted)]"
          : "border-transparent bg-[var(--bg-sunken)]/60",
        outlined &&
          !isOver &&
          "bg-[var(--surface-muted)] ring-2 ring-inset ring-[var(--border-strong)]",
      )}
    >
      <header className="flex items-center gap-2 px-2 pt-1.5 pb-2">
        <span className={cn("size-[6px] rounded-full", COLUMN_DOTS[column.lifecycle])} />
        <span className="text-[12.5px] font-medium text-[var(--fg-muted)]">
          {statusLabel(column.lifecycle)}
        </span>
        <span className="text-num text-[11.5px] tabular-nums text-[var(--fg-subtle)]">
          {column.tasks.length}
        </span>
      </header>

      <div className="flex min-h-[96px] flex-col gap-1.5">
        {visible.map((task) => (
          <BoardCard key={task.id} task={task} labelMap={labelMap} onOpen={onOpen} />
        ))}
        {visible.length === 0 ? (
          <div
            className={cn(
              "flex h-[88px] items-center justify-center rounded-[var(--radius-md)]",
              "border border-dashed text-[11.5px]",
              "transition-opacity duration-150 ease-[var(--ease-product)]",
              dragging
                ? "border-[var(--border-strong)] text-[var(--fg-subtle)] opacity-100"
                : "border-transparent text-transparent opacity-0",
            )}
          >
            Drop here
          </div>
        ) : null}
        {hidden > 0 ? (
          <Link
            href={`/done?${VIEW_PARAM}=list`}
            onClick={(e) => {
              const scroller = e.currentTarget.closest<HTMLElement>("[data-board-scroller]");
              if (scroller) saveBoardReturn(scroller.scrollLeft);
            }}
            className="rounded-[var(--radius-sm)] px-2 py-1.5 text-[11.5px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:underline"
          >
            +{hidden} more completed
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function BoardCard({
  task,
  labelMap,
  onOpen,
}: {
  task: Task;
  labelMap: Map<string, Label>;
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: task.id,
    data: { lifecycle: task.lifecycle },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        // Mid-drag keys belong to the keyboard sensor (Enter drops there);
        // keys on focusable pills inside the card stay with the pill.
        if (isDragging || e.target !== e.currentTarget) return;
        if (e.key === "Enter") {
          e.preventDefault();
          onOpen(task.id);
          return;
        }
        listeners?.onKeyDown?.(e);
      }}
      data-board-card={task.id}
      // Important: the fade-in animation's fill mode otherwise pins opacity at 1.
      className={cn("animate-fade-in [touch-action:manipulation]", isDragging && "opacity-35!")}
    >
      <BoardCardContent task={task} labelMap={labelMap} />
    </div>
  );
}

function BoardCardContent({
  task,
  labelMap,
  overlay,
}: {
  task: Task;
  labelMap: Map<string, Label>;
  overlay?: boolean;
}) {
  const taskLabels = task.labelIds.map((id) => labelMap.get(id)).filter(Boolean) as Label[];

  const overdue = isOverdue(task.due);
  const dueLabel = formatRelativeDay(task.due);
  // Finished work isn't late: a done task's date is history, not a warning.
  const dueTone: "rose" | "ember" | "neutral" =
    task.lifecycle === "done"
      ? "neutral"
      : overdue
        ? "rose"
        : isToday(task.due)
          ? "ember"
          : "neutral";

  const isDone = task.lifecycle === "done";
  // Mirror AiStatusInline's render condition so in-flight triage shows too.
  const showAiStatus = task.aiStatus !== "ready" && task.aiStatus !== "idle";
  const lowConfidence = confidenceBand(task) === "low";
  const ranked = task.priorityBucket !== "unset";
  const hasMeta =
    dueLabel || task.recurrence || taskLabels.length > 0 || showAiStatus || lowConfidence || ranked;

  return (
    <div
      className={cn(
        "surface-card rounded-[var(--radius-md)] px-2.5 py-2",
        "transition-shadow duration-150 ease-[var(--ease-product)]",
        overlay
          ? "shadow-lg border-[var(--border-strong)] scale-[1.02]"
          : "hover:border-[var(--border-strong)]",
      )}
    >
      <span
        className={cn(
          "block min-w-0 text-[13px] leading-[1.4] tracking-[-0.005em] line-clamp-2",
          isDone ? "text-[var(--fg-subtle)] line-through decoration-[1.5px]" : "text-[var(--fg)]",
        )}
      >
        {task.title}
      </span>
      {hasMeta ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {ranked ? (
            <PriorityPill
              bucket={task.priorityBucket}
              urgency={task.urgency}
              importance={task.importance}
              className={isDone ? "grayscale" : undefined}
            />
          ) : null}
          {dueLabel ? (
            <Badge tone={dueTone} variant={dueTone === "neutral" ? "outline" : "soft"}>
              {dueLabel}
            </Badge>
          ) : null}
          {task.recurrence ? <RepeatGlyph rule={task.recurrence} /> : null}
          {taskLabels.slice(0, 2).map((label) => (
            <Badge key={label.id} tone={label.tone}>
              {label.name}
            </Badge>
          ))}
          {taskLabels.length > 2 ? (
            <span className="text-[11px] text-[var(--fg-subtle)]">+{taskLabels.length - 2}</span>
          ) : null}
          <AiStatusInline status={task.aiStatus} stage={task.siftStage} />
          <ConfidencePill task={task} compact interactive={false} />
        </div>
      ) : null}
    </div>
  );
}
