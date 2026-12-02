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
import { useViewMode } from "./use-view-mode";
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
 * `?view=list|board` overrides the saved mode for one visit.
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
  const { mode } = useViewMode();

  const visible = React.useMemo(() => selector(tasks), [tasks, selector]);

  // Board mode is known once the store rehydrates, before the first pull
  // lands, so the board chunk loads alongside the data. Until it is here
  // the view keeps its skeleton: nothing suspends, so the rest of the app
  // stays on screen.
  const chunk = useBoardChunk();
  const wantsBoard = mode === "board";
  React.useEffect(() => {
    if (wantsBoard) loadTaskBoard().catch(() => {});
  }, [wantsBoard]);

  // Local cache first; an empty cache waits for the first pull so a new
  // account never flashes "Inbox zero" before its starter tasks arrive.
  const ready = hydrated && (tasks.length > 0 || serverReady);
  useIdlePrefetch(ready);
  // The header and skeleton follow the mode while the board chunk loads.
  const boardMode = mode === "board";
  const inBoardMode = ready && boardMode;
  const BoardView = inBoardMode ? chunk.Board : null;
  // The chunk couldn't load: keep the list, with a retry, instead of the board.
  const boardFailed = inBoardMode && !BoardView && chunk.failed;
  const board = inBoardMode && !boardFailed;
  const boardFrame = boardMode && !boardFailed;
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

  const actions = (
    <div className="flex items-center gap-2">
      {rightSlot}
      <ViewModeToggle />
    </div>
  );
  // In board mode the header shares the board's breakout width so its text
  // left-aligns with the first column instead of the centered reading column.
  const boardHeader = (
    <div className={cn(BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS)}>
      <PageHeader
        title="Board"
        description="Everything on the board, by status. Drag a card to move it."
        actions={actions}
      />
    </div>
  );
  const listHeader = (
    <PageHeader eyebrow={eyebrow} title={title} description={description} actions={actions} />
  );
  // On the board the error sits in the board's frame, under its header.
  const loadErrorFrame = cn(boardFrame && [BOARD_BREAKOUT_CLASS, BOARD_GUTTER_CLASS]);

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
      {mode === null ? (
        <PrePaintSwitch list={listHeader} board={boardHeader} />
      ) : boardFrame ? (
        boardHeader
      ) : (
        listHeader
      )}
      {ready ? <WelcomeCard here={board ? undefined : visible} /> : null}
      {showBoardFailed ? (
        <BoardLoadFailed retrying={chunk.loading} onRetry={boardRef.retry} />
      ) : null}
      {ready && !board && !loadFailed ? aboveList : null}
      {!ready ? (
        mode === null ? (
          <PrePaintSwitch list={<TaskListSkeleton />} board={<BoardSkeleton />} />
        ) : boardMode ? (
          <BoardSkeleton />
        ) : (
          <TaskListSkeleton />
        )
      ) : loadFailed && tasks.length === 0 ? (
        <div className={loadErrorFrame}>{loadError}</div>
      ) : (
        <>
          {loadFailed ? <div className={cn("mb-4", loadErrorFrame)}>{loadError}</div> : null}
          {board && !BoardView ? (
            <BoardSkeleton />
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

/**
 * Before the store rehydrates the saved mode is unknown, so the server HTML
 * carries both layouts and `html[data-view]` (set pre-paint) shows one.
 */
function PrePaintSwitch({ list, board }: { list: React.ReactNode; board: React.ReactNode }) {
  return (
    <>
      <div data-view-only="list" className="view-board:hidden">
        {list}
      </div>
      <div data-view-only="board" className="view-list:hidden">
        {board}
      </div>
    </>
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

const BOARD_SKELETON_CARDS = [3, 2, 2, 1, 2];

function BoardSkeleton() {
  return (
    <div className={BOARD_BREAKOUT_CLASS} role="status" aria-busy="true">
      <span className="sr-only">Loading board…</span>
      <div
        aria-hidden="true"
        className={cn("flex gap-3 overflow-hidden pb-10", BOARD_GUTTER_CLASS)}
      >
        {BOARD_SKELETON_CARDS.map((cards, column) => (
          <div
            key={`column-${column.toString()}`}
            data-skeleton="column"
            className="flex w-[248px] min-w-[248px] flex-1 flex-col gap-1.5 self-start rounded-[var(--radius-lg)] bg-[var(--bg-sunken)]/60 p-1.5"
          >
            <div className="flex items-center gap-2 px-2 pt-1.5 pb-2">
              <Skeleton className="size-[6px] rounded-full" />
              <Skeleton className="h-3 w-16" />
            </div>
            {Array.from({ length: cards }, (_, i) => i).map((card) => (
              <Skeleton
                key={card}
                data-skeleton="card"
                className="h-[64px] rounded-[var(--radius-md)]"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
