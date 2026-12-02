"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageHeader } from "@/components/app-shell/page-header";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lifecycle, Task } from "@/lib/domain/types";
import type { BoardLifecycle } from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import * as React from "react";
import { TaskEmptyState } from "./empty-state";
import { BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS, TaskBoard } from "./task-board";
import { TaskList } from "./task-list";
import { ViewModeToggle } from "./view-mode-toggle";
import { WelcomeCard } from "./welcome-card";

/**
 * Reusable view that renders the standard structure for Today/Inbox/Focus/etc.
 * Hydration-safe: renders skeletons until the persistence rehydrates so the
 * server-rendered shell never shows a flashed empty state.
 *
 * Board mode is workspace-wide: the columns are the lifecycle stages, so the
 * same board renders on every task page (the tabs already are the statuses).
 * The header swaps to a generic "Board" title (no page eyebrow) to keep
 * that honest, and the page's own column is brought into view.
 */
export function TaskView({
  eyebrow,
  title,
  description,
  selector,
  emptyTitle,
  emptyDescription,
  emptyCapture,
  rightSlot,
  aboveList,
  boardColumn,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  selector: (tasks: Task[]) => Task[];
  emptyTitle: string;
  emptyDescription?: string;
  /** Where the empty state's capture button files the task, or `false` to hide it. */
  emptyCapture?: Lifecycle | false;
  rightSlot?: React.ReactNode;
  /** Rendered between the welcome card and the list, in list mode only. */
  aboveList?: React.ReactNode;
  /** This page's lifecycle column, scrolled to and outlined in board mode. */
  boardColumn?: BoardLifecycle;
}) {
  const { openDetail, serverReady, syncError, workspaceUnknown, retrySync } = useFrame();
  const tasks = useStore((s) => s.tasks);
  const hydrated = useStore((s) => s.hydrated);
  const viewMode = useStore((s) => s.viewMode);

  const visible = React.useMemo(() => selector(tasks), [tasks, selector]);

  // Local cache first; an empty cache waits for the first pull so a new
  // account never flashes "Inbox zero" before its starter tasks arrive.
  const ready = hydrated && (tasks.length > 0 || serverReady);
  const board = ready && viewMode === "board";
  // A cached workspace still renders (the sync pill explains). Without one,
  // the error stays up even after a local capture, above whatever exists
  // locally, so no view claims the workspace is empty.
  const loadFailed = ready && workspaceUnknown;

  const header = (
    <PageHeader
      eyebrow={board ? undefined : eyebrow}
      title={board ? "Board" : title}
      description={
        board ? "Everything on the board, by status. Drag a card to move it." : description
      }
      actions={
        <div className="flex items-center gap-2">
          {rightSlot}
          <ViewModeToggle />
        </div>
      }
    />
  );

  return (
    <>
      {/* In board mode the header shares the board's breakout width so its
          text left-aligns with the first column instead of the centered
          reading column. */}
      {board ? (
        <div className={cn(BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS)}>{header}</div>
      ) : (
        header
      )}
      {ready ? <WelcomeCard here={board ? undefined : visible} /> : null}
      {ready && !board && !loadFailed ? aboveList : null}
      {!ready ? (
        <TaskListSkeleton />
      ) : loadFailed && tasks.length === 0 ? (
        <LoadError
          testId="task-load-error"
          title="Couldn't load your tasks."
          error={syncError}
          onRetry={retrySync}
        />
      ) : (
        <>
          {loadFailed ? (
            <div className="mb-4">
              <LoadError
                testId="task-load-error"
                title="Couldn't load your tasks."
                error={syncError}
                onRetry={retrySync}
              />
            </div>
          ) : null}
          {board ? (
            <TaskBoard
              onOpen={openDetail}
              spotlight={boardColumn}
              emptyState={
                <TaskEmptyState
                  title="Nothing on the board yet."
                  description="Capture a task and it will land in the Inbox column."
                />
              }
            />
          ) : (
            <TaskList
              tasks={visible}
              onOpen={openDetail}
              emptyState={
                <TaskEmptyState
                  title={emptyTitle}
                  description={emptyDescription}
                  capture={emptyCapture}
                />
              }
            />
          )}
        </>
      )}
    </>
  );
}

function TaskListSkeleton() {
  return (
    <div className="flex flex-col" role="status" aria-busy="true">
      <span className="sr-only">Loading tasks…</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} aria-hidden className="flex items-center gap-3 px-2.5 py-2.5">
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="size-3.5 rounded" />
          <div className="flex-1">
            <Skeleton className="h-3.5 w-[60%] mb-1.5" />
            <Skeleton className="h-3 w-[40%]" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
