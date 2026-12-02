"use client";

import * as React from "react";
import type { TaskBoard as TaskBoardComponent } from "./task-board";

/**
 * The board and its drag-and-drop library are a separate chunk, so they stay
 * out of every list view's initial load; they arrive in idle time after
 * first paint, on hover/focus of the Board toggle, or when board mode is
 * opened. One shared, cached import backs all of those.
 *
 * A failed import is forgotten so the next call requests the chunk again
 * (offline, or a tab older than the deploy that renamed it). Only a load the
 * user asked for marks the board as failed; a background prefetch that
 * fails stays silent.
 */

type Board = typeof TaskBoardComponent;

export interface BoardChunkState {
  Board: Board | null;
  loading: boolean;
  /** A requested load failed and no load has succeeded since. */
  failed: boolean;
}

const defaultImport = () => import("./task-board").then((m) => m.TaskBoard);
let importBoard: () => Promise<Board> = defaultImport;
let state: BoardChunkState = { Board: null, loading: false, failed: false };
let pending: Promise<Board> | null = null;
const listeners = new Set<() => void>();

function setState(next: Partial<BoardChunkState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function load(markFailure: boolean): Promise<Board> {
  if (state.Board) return Promise.resolve(state.Board);
  if (!pending) {
    setState({ loading: true });
    pending = importBoard().then(
      (Board) => {
        pending = null;
        setState({ Board, loading: false, failed: false });
        return Board;
      },
      (err: unknown) => {
        pending = null;
        setState({ loading: false });
        throw err;
      },
    );
  }
  return markFailure
    ? pending.catch((err: unknown) => {
        setState({ failed: true });
        throw err;
      })
    : pending;
}

/** Load the board because the user asked for it; a failure is surfaced. */
export function loadTaskBoard(): Promise<Board> {
  return load(true);
}

/** Warm the chunk in the background; a failure is ignored. */
export function prefetchTaskBoard(): void {
  load(false).catch(() => {});
}

export function useBoardChunk(): BoardChunkState {
  return React.useSyncExternalStore(subscribe, getState, getState);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getState(): BoardChunkState {
  return state;
}

/** Swap the importer and reset the cache (tests only). */
export function setBoardImportForTesting(fn: (() => Promise<Board>) | null): void {
  importBoard = fn ?? defaultImport;
  pending = null;
  state = { Board: null, loading: false, failed: false };
  for (const listener of listeners) listener();
}
