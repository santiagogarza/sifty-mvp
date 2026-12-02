"use client";

import { Badge } from "@/components/ui/badge";
import { assigneeDisplayValue } from "@/lib/domain/assignee";
import { priorityPillLabel } from "@/lib/domain/priority";
import { recurrenceTitle } from "@/lib/domain/recurrence";
import type { Label, Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { formatRelativeDay, isOverdue, isToday } from "@/lib/utils/dates";
import { Check } from "lucide-react";
import * as React from "react";
import { AiStatusInline, aiStatusText } from "./ai-status";
import { ConfidencePill, confidenceBand, confidencePercent } from "./confidence-pill";
import { PriorityPill } from "./priority-pill";
import { RepeatGlyph } from "./repeat-glyph";

/**
 * Single task row.
 *
 * Hierarchy choices:
 *  - The title is the loudest element. Everything else is meta.
 *  - Priority sits on the left as a "spine" (a labeled pill, one word on
 *    phones) so scanning a list feels like reading column-aligned text;
 *    the due date and repeat mark sit on the right.
 *  - Labels collapse to a single line and truncate gracefully.
 *  - The complete-button is a real <button> with a 24px box and a 32px hit
 *    target (44px wide on touch). It is out of the Tab order so a list is
 *    one stop; `x` completes from the keyboard instead.
 *  - Screen readers hear the title first (the option's name); the rest of
 *    the row (priority, due date, next action, sift status, labels, who
 *    it's waiting on, repeat) follows as its description, so rows don't
 *    all start alike.
 */
export const TaskRow = React.forwardRef<
  HTMLDivElement,
  {
    task: Task;
    onOpen: (id: string) => void;
    active?: boolean;
    labels: Label[];
    tabIndex?: number;
    /**
     * Status to restore when un-completing. Completion ghosts pass the
     * status the task had before it was checked off, so a quick uncheck
     * puts it back exactly where it was.
     */
    uncompleteTo?: Lifecycle;
    /** Part of a Shift+click range selection. */
    selected?: boolean;
    /** Shift+click handler; when set, Shift+click selects instead of opening. */
    onRangeSelect?: (id: string) => void;
  }
>(function TaskRow(
  {
    task,
    onOpen,
    active,
    labels,
    tabIndex = -1,
    uncompleteTo = "active",
    selected = false,
    onRangeSelect,
  },
  ref,
) {
  const updateTask = useStore((s) => s.updateTask);

  const labelMap = React.useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);
  const taskLabels = task.labelIds.map((id) => labelMap.get(id)).filter(Boolean) as Label[];

  const due = task.due;
  const overdue = isOverdue(due);
  const dueLabel = formatRelativeDay(due);
  const assignee = task.delegationCandidate === "person" ? assigneeDisplayValue(task) : null;
  // Finished work isn't late: a done task's date is history, not a warning.
  const dueTone: "rose" | "ember" | "neutral" =
    task.lifecycle === "done" ? "neutral" : overdue ? "rose" : isToday(due) ? "ember" : "neutral";

  const onComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateTask(task.id, {
      lifecycle: task.lifecycle === "done" ? uncompleteTo : "done",
    });
  };

  const isDone = task.lifecycle === "done";
  const descriptionId = React.useId();
  // The option is named by its title alone; everything else the row shows is
  // aria-hidden below and read from this description instead, so the name
  // still contains all of the row's visible (exposed) text (WCAG 2.5.3).
  const unsure = confidenceBand(task) === "low";
  const description = [
    ...(isDone
      ? ["Done"]
      : [
          task.priorityBucket !== "unset" ? priorityPillLabel(task.priorityBucket) : null,
          dueLabel ? (overdue ? `Overdue, ${dueLabel}` : `Due ${dueLabel}`) : null,
          task.nextAction,
          aiStatusText(task.aiStatus, task.siftStage),
          unsure ? `Unsure, Sifty confidence ${confidencePercent(task.confidence)}%` : null,
        ]),
    taskLabels.length > 0 ? `Labels: ${taskLabels.map((l) => l.name).join(", ")}` : null,
    assignee ? `Waiting on ${assignee}` : null,
    task.recurrence ? recurrenceTitle(task.recurrence) : null,
  ]
    .filter((part): part is string => Boolean(part))
    .reduce((out, part) => (out ? `${out}${/[.!?]$/.test(out) ? "" : "."} ${part}` : part), "");

  return (
    <div
      ref={ref}
      role="option"
      aria-label={task.title}
      aria-describedby={description ? descriptionId : undefined}
      aria-selected={selected}
      data-selected={selected || undefined}
      tabIndex={tabIndex}
      onClick={(e) => {
        if (e.shiftKey && onRangeSelect) {
          onRangeSelect(task.id);
          return;
        }
        onOpen(task.id);
      }}
      // Shift+click would otherwise start a text selection across rows.
      onMouseDown={(e) => {
        if (e.shiftKey && onRangeSelect) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(task.id);
        }
      }}
      className={cn(
        "group relative grid w-full items-center gap-3 cursor-default",
        "grid-cols-[24px_auto_1fr_auto] sm:grid-cols-[24px_auto_1fr_auto_auto]",
        "rounded-[var(--radius-md)] px-2.5 py-2.5",
        "transition-colors duration-150 ease-[var(--ease-product)]",
        "hover:bg-[var(--surface-muted)]",
        active && "bg-[var(--surface-muted)]",
        selected && "bg-[var(--surface-hover)] shadow-[inset_2px_0_0_var(--accent)]",
      )}
    >
      {/* Hidden from the a11y tree: an option's children are presentational, so the
          option's own name stays the whole of its exposed text (WCAG 2.5.3). The
          circle stays clickable, and `x` completes from the keyboard. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onComplete}
        aria-label={isDone ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        className={cn(
          // The button fills the 24px column (the WCAG 2.2 target-size box,
          // which ignores pseudo elements); ::before draws the 20px circle at
          // its left edge and ::after pads the hit area to 32px; on touch it
          // is 44px wide but only 40px tall, the height of a one-line row, so
          // it never reaches into the row above or below.
          // The negative margin keeps the row height.
          "relative -my-0.5 flex size-6 items-center rounded-full pl-1",
          // The global `* { border-color }` rule skips pseudo elements, so
          // ::before names --border itself.
          "before:absolute before:left-0 before:top-0.5 before:size-5 before:rounded-full before:border before:border-[var(--border)] before:content-['']",
          "before:transition-all before:duration-150 before:ease-[var(--ease-product)]",
          "after:absolute after:-inset-1 after:content-[''] pointer-coarse:after:-inset-x-2.5 pointer-coarse:after:-inset-y-2",
          !isDone && "before:bg-[var(--surface-muted)] hover:before:bg-[var(--surface-hover)]",
          isDone && "before:bg-[var(--done)]",
        )}
      >
        {isDone ? <Check size={12} className="relative text-white" strokeWidth={3} /> : null}
      </button>
      {description ? (
        <span id={descriptionId} aria-hidden className="sr-only">
          {description}
        </span>
      ) : null}

      {/* An unranked task renders no pill; the empty cell keeps the title column aligned.
          On phones the cell fits the widest one-word label ("Important"), so
          every title starts at the same x whatever the word. */}
      <span
        aria-hidden
        data-testid="priority-cell"
        className="flex min-w-18 items-center sm:min-w-[6px]"
      >
        <PriorityPill
          bucket={task.priorityBucket}
          urgency={task.urgency}
          importance={task.importance}
          compact
          className={isDone ? "grayscale" : undefined}
        />
      </span>

      <div className="min-w-0">
        <div className="flex min-w-0 items-baseline gap-2">
          <span
            className={cn(
              "truncate text-[14px] leading-[1.35] tracking-[-0.005em]",
              isDone
                ? "text-[var(--fg-subtle)] line-through decoration-[1.5px]"
                : "text-[var(--fg)]",
            )}
          >
            {task.title}
          </span>
          <span aria-hidden className="contents">
            <AiStatusInline status={task.aiStatus} stage={task.siftStage} />
            <ConfidencePill task={task} compact tabIndex={-1} />
          </span>
        </div>
        {task.nextAction && !isDone ? (
          <div aria-hidden className="truncate text-[12px] text-[var(--fg-muted)] mt-0.5">
            {task.nextAction}
          </div>
        ) : null}
      </div>

      <div
        aria-hidden
        className="hidden sm:flex items-center gap-1.5 max-w-[220px] overflow-hidden"
      >
        {taskLabels.slice(0, 2).map((label) => (
          <Badge key={label.id} tone={label.tone}>
            {label.name}
          </Badge>
        ))}
        {taskLabels.length > 2 ? (
          <span className="text-[11px] text-[var(--fg-subtle)]">+{taskLabels.length - 2}</span>
        ) : null}
      </div>

      <div aria-hidden className="flex items-center gap-2 justify-end">
        {assignee ? (
          <Badge tone="neutral" variant="outline" className="hidden sm:inline-flex max-w-[120px]">
            <span className="truncate">{assignee}</span>
          </Badge>
        ) : null}
        {task.recurrence ? <RepeatGlyph rule={task.recurrence} /> : null}
        {dueLabel ? (
          <Badge tone={dueTone} variant={dueTone === "neutral" ? "outline" : "soft"}>
            {dueLabel}
          </Badge>
        ) : null}
      </div>
    </div>
  );
});
