// @vitest-environment jsdom
import {
  loadTaskBoard,
  prefetchTaskBoard,
  setBoardImportForTesting,
  useBoardChunk,
} from "@/components/tasks/board-loader";
import type { TaskBoard } from "@/components/tasks/task-board";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * One cached import backs idle prefetch, hover/focus prefetch and board
 * mode. A failed import must not stick: the next call requests the chunk
 * again, which is how webpack retries a chunk that failed to load.
 */

const Board = (() => null) as unknown as typeof TaskBoard;

afterEach(() => {
  setBoardImportForTesting(null);
});

describe("loadTaskBoard", () => {
  it("imports again after a failed import", async () => {
    const importBoard = vi
      .fn<() => Promise<typeof TaskBoard>>()
      .mockRejectedValueOnce(new Error("Loading chunk 1550 failed."))
      .mockResolvedValueOnce(Board);
    setBoardImportForTesting(importBoard);

    await expect(loadTaskBoard()).rejects.toThrow("Loading chunk 1550 failed.");
    await expect(loadTaskBoard()).resolves.toBe(Board);
    expect(importBoard).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight import and caches the result", async () => {
    const importBoard = vi.fn<() => Promise<typeof TaskBoard>>().mockResolvedValue(Board);
    setBoardImportForTesting(importBoard);

    const [a, b] = await Promise.all([loadTaskBoard(), loadTaskBoard()]);
    await loadTaskBoard();
    expect(a).toBe(Board);
    expect(b).toBe(Board);
    expect(importBoard).toHaveBeenCalledTimes(1);
  });

  it("a failed prefetch stays silent and doesn't block the next load", async () => {
    const importBoard = vi
      .fn<() => Promise<typeof TaskBoard>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Board);
    setBoardImportForTesting(importBoard);

    const chunk = renderHook(() => useBoardChunk());

    await act(async () => prefetchTaskBoard());
    expect(importBoard).toHaveBeenCalledTimes(1);
    expect(chunk.result.current).toMatchObject({ Board: null, loading: false, failed: false });

    await act(async () => {
      await loadTaskBoard();
    });
    expect(importBoard).toHaveBeenCalledTimes(2);
    expect(chunk.result.current).toMatchObject({ Board, loading: false, failed: false });
  });

  it("marks a requested load as failed until a later load succeeds", async () => {
    const importBoard = vi
      .fn<() => Promise<typeof TaskBoard>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Board);
    setBoardImportForTesting(importBoard);
    const chunk = renderHook(() => useBoardChunk());

    await act(async () => {
      await loadTaskBoard().catch(() => {});
    });
    expect(chunk.result.current).toMatchObject({ Board: null, failed: true });

    await act(async () => {
      await loadTaskBoard();
    });
    expect(chunk.result.current).toMatchObject({ Board, failed: false });
  });
});
