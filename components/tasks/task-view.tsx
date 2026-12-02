"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lifecycle, Task } from "@/lib/domain/types";
import type { BoardLifecycle } from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import * as React from "react";
import { BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS } from "./board-layout";
import { loadTaskBoard, prefetchTaskBoard, useBoardChunk } from "./board-loader";
import { TaskEmptyState } from "./empty-state";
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

  // Board mode is known once the store rehydrates, before the first pull
  // lands, so the board chunk loads alongside the data. Until it is here
  // the view keeps its skeleton: nothing suspends, so the rest of the app
  // stays on screen.
  const chunk = useBoardChunk();
  const wantsBoard = hydrated && viewMode === "board";
  React.useEffect(() => {
    if (wantsBoard) loadTaskBoard().catch(() => {});
  }, [wantsBoard]);

  // Local cache first; an empty cache waits for the first pull so a new
  // account never flashes "Inbox zero" before its starter tasks arrive.
  const ready = hydrated && (tasks.length > 0 || serverReady);
  useIdlePrefetch(ready);
  const inBoardMode = ready && viewMode === "board";
  const BoardView = inBoardMode ? chunk.Board : null;
  // The chunk couldn't load: keep the list, with a retry, instead of the board.
  const boardFailed = inBoardMode && !BoardView && chunk.failed;
  const board = inBoardMode && !boardFailed;
  const boardRef = useFocusBoardAfterRetry(inBoardMode, BoardView !== null);
  // A cached workspace still renders (the sync pill explains). Without one,
  // the error stays up even after a local capture, above whatever exists
  // locally, so no view claims the workspace is empty.
  const loadFailed = ready && workspaceUnknown;
  // One Try again at a time: when the workspace didn't load either, the
  // load error owns the retry and brings the board back with it.
  const showBoardFailed = boardFailed && !loadFailed;
  // Returns the pull so LoadError can show "Trying again…" until it settles.
  const retryLoad = React.useCallback(() => {
    if (boardFailed) loadTaskBoard().catch(() => {});
    return retrySync();
  }, [retrySync, boardFailed]);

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

  const loadError = (
    <LoadError
      testId="task-load-error"
      title="Couldn't load your tasks."
      error={syncError}
      onRetry={retryLoad}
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
      {showBoardFailed ? (
        <BoardLoadFailed retrying={chunk.loading} onRetry={boardRef.retry} />
      ) : null}
      {ready && !board && !loadFailed ? aboveList : null}
      {!ready ? (
        <TaskListSkeleton />
      ) : loadFailed && tasks.length === 0 ? (
        loadError
      ) : (
        <>
          {loadFailed ? <div className="mb-4">{loadError}</div> : null}
          {board && !BoardView ? (
            <TaskListSkeleton />
          ) : BoardView ? (
            <div
              ref={boardRef.ref}
              role="region"
              aria-label="Board"
              tabIndex={-1}
              className="outline-none"
            >
              <BoardView
                onOpen={openDetail}
                spotlight={boardColumn}
                emptyState={
                  <TaskEmptyState
                    title="Nothing on the board yet."
                    description="Capture a task and it will land in the Inbox column."
                  />
                }
              />
            </div>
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

/**
 * Retrying from the fallback banner: when the board opens, focus moves to its
 * first card (or the board itself) instead of being dropped with the banner.
 * A failed retry leaves the banner, and focus on Try again, where they were.
 */
function useFocusBoardAfterRetry(boardWanted: boolean, boardShown: boolean) {
  const ref = React.useRef<HTMLDivElement>(null);
  const focusOnOpen = React.useRef(false);
  const wanted = React.useRef(boardWanted);
  wanted.current = boardWanted;

  // The intent ends with the retry: if the user left board mode before the
  // chunk arrived, a later Board click must not jump focus into the board.
  const retry = React.useCallback(() => {
    focusOnOpen.current = true;
    loadTaskBoard().then(
      () => {
        if (!wanted.current) focusOnOpen.current = false;
      },
      () => {
        focusOnOpen.current = false;
      },
    );
  }, []);

  React.useEffect(() => {
    if (!boardShown || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    const root = ref.current;
    if (!root) return;
    const card = root.querySelector<HTMLElement>('section[aria-label$=" column"] [role="button"]');
    (card ?? root).focus();
  }, [boardShown]);

  return { ref, retry };
}

/** Once the view has painted its tasks, fetch the board chunk in idle time. */
function useIdlePrefetch(enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetchTaskBoard, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prefetchTaskBoard, 2000);
    return () => clearTimeout(timer);
  }, [enabled]);
}

function BoardLoadFailed({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <div
      role="status"
      data-testid="board-load-failed"
      className="mb-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-muted)]/40 py-1.5 pl-3 pr-1.5 text-[13px] text-[var(--fg-muted)]"
    >
      <span>Couldn't open the board. Showing the list for now.</span>
      <Button
        variant="ghost"
        size="sm"
        aria-disabled={retrying}
        onClick={() => {
          if (!retrying) onRetry();
        }}
      >
        {retrying ? "Trying again…" : "Try again"}
      </Button>
    </div>
  );
}

function TaskListSkeleton() {
  return (
    <div className="flex flex-col" role="status" aria-busy="true" data-testid="task-skeleton">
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
