// @vitest-environment jsdom
import { setBoardImportForTesting } from "@/components/tasks/board-loader";
import type { TaskBoard } from "@/components/tasks/task-board";
import { TaskView } from "@/components/tasks/task-view";
import { ViewModeToggle } from "@/components/tasks/view-mode-toggle";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The board is a separate chunk. When it can't load (offline, or a tab
 * older than the deploy), the view must fall back to the list with a retry
 * instead of taking the app down, and say so honestly.
 */

let workspaceUnknown = false;
const retrySync = vi.fn(async () => {});
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({
    openDetail: vi.fn(),
    openCapture: vi.fn(),
    openCommand: vi.fn(),
    serverReady: true,
    get workspaceUnknown() {
      return workspaceUnknown;
    },
    syncError: "Failed to load workspace",
    retrySync,
  }),
}));
vi.mock("@/components/app-shell/page-header", () => ({
  PageHeader: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {actions}
    </div>
  ),
}));

function FakeBoard() {
  return (
    <section aria-label="Inbox column">
      <div role="button" tabIndex={0}>
        First card
      </div>
    </section>
  );
}
const fakeBoard = FakeBoard as unknown as typeof TaskBoard;

function deferred() {
  let resolve!: (b: typeof TaskBoard) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<typeof TaskBoard>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const localTask: Task = {
  id: "local",
  sourceText: "Captured offline",
  sourceContext: null,
  title: "Captured offline",
  description: null,
  nextAction: null,
  lifecycle: "inbox",
  aiStatus: "ready",
  aiError: null,
  aiAttempts: 0,
  urgency: 0.4,
  importance: 0.4,
  priorityBucket: "schedule",
  effort: "small",
  due: null,
  delegationCandidate: "self",
  assigneeName: null,
  confidence: 0.8,
  clarifyingQuestion: null,
  rationale: null,
  agentBrief: null,
  siftId: null,
  siftStage: null,
  plan: null,
  recurrence: null,
  seriesId: null,
  siftedWithAssumptions: false,
  labelIds: [],
  subtasks: [],
  editedFields: [],
  createdAt: "2026-07-01T10:00:00.000Z",
  updatedAt: "2026-07-01T10:00:00.000Z",
  completedAt: null,
};

const importBoard = vi.fn<() => Promise<typeof TaskBoard>>();

beforeEach(() => {
  workspaceUnknown = false;
  retrySync.mockClear();
  importBoard.mockReset();
  setBoardImportForTesting(importBoard);
  useStore.setState({ hydrated: true, tasks: [], labels: [], viewMode: "board" });
});

afterEach(() => {
  cleanup();
  setBoardImportForTesting(null);
});

function renderInbox() {
  return render(<TaskView title="Inbox" selector={(tasks) => tasks} emptyTitle="Inbox zero." />);
}

async function renderFallback() {
  importBoard.mockRejectedValueOnce(new Error("Loading chunk 1550 failed."));
  renderInbox();
  return screen.findByTestId("board-load-failed");
}

describe("TaskView board chunk failure", () => {
  it("falls back to the list with a quiet retry when the board can't load", async () => {
    expect(await renderFallback()).toHaveTextContent(
      "Couldn't open the board. Showing the list for now.",
    );
    expect(screen.getByRole("heading", { name: "Inbox" })).toBeInTheDocument();
    expect(screen.getByText("Inbox zero.")).toBeInTheDocument();
  });

  it("keeps the banner up while retrying, then moves focus into the board", async () => {
    await renderFallback();
    const next = deferred();
    importBoard.mockReturnValueOnce(next.promise);

    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);

    const busy = await screen.findByRole("button", { name: "Trying again…" });
    expect(busy).toBe(retry);
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).toHaveFocus();
    fireEvent.click(busy);
    expect(importBoard).toHaveBeenCalledTimes(2);

    await act(async () => next.resolve(fakeBoard));
    expect(screen.queryByTestId("board-load-failed")).toBeNull();
    expect(screen.getByRole("heading", { name: "Board" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "First card" })).toHaveFocus();
  });

  it("keeps focus on Try again when the retry fails too", async () => {
    await renderFallback();
    const next = deferred();
    importBoard.mockReturnValueOnce(next.promise);

    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    await screen.findByRole("button", { name: "Trying again…" });

    await act(async () => next.reject(new Error("still offline")));
    const again = screen.getByRole("button", { name: "Try again" });
    expect(again).toBe(retry);
    expect(again).toHaveAttribute("aria-disabled", "false");
    expect(again).toHaveFocus();
    expect(screen.getByTestId("board-load-failed")).toBeInTheDocument();
  });
});

describe("TaskView board retry focus", () => {
  it("doesn't jump focus into the board later if the user left board mode mid-retry", async () => {
    await renderFallback();
    const next = deferred();
    importBoard.mockReturnValueOnce(next.promise);
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    await screen.findByRole("button", { name: "Trying again…" });

    act(() => useStore.setState({ viewMode: "list" }));
    await act(async () => next.resolve(fakeBoard));
    expect(screen.queryByLabelText("Inbox column")).toBeNull();

    act(() => useStore.setState({ viewMode: "board" }));
    expect(screen.getByLabelText("Inbox column")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "First card" })).not.toHaveFocus();
  });
});

describe("TaskView when the workspace and the board both fail to load", () => {
  it("shows only the load error, with one Try again that retries both", async () => {
    workspaceUnknown = true;
    importBoard.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(fakeBoard);
    renderInbox();
    await vi.waitFor(() => expect(importBoard).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.getByTestId("task-load-error")).toHaveTextContent("Couldn't load your tasks.");
    expect(screen.queryByTestId("board-load-failed")).toBeNull();
    expect(screen.getAllByRole("button", { name: /Try again/ })).toHaveLength(1);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(retrySync).toHaveBeenCalledTimes(1);
    expect(importBoard).toHaveBeenCalledTimes(2);
  });

  it("keeps a single Try again above locally captured tasks", async () => {
    workspaceUnknown = true;
    useStore.setState({ tasks: [localTask] });
    importBoard.mockRejectedValueOnce(new Error("offline"));
    renderInbox();
    await vi.waitFor(() => expect(importBoard).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.getByTestId("task-load-error")).toBeInTheDocument();
    expect(screen.queryByTestId("board-load-failed")).toBeNull();
    expect(screen.getByText("Captured offline")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Try again/ })).toHaveLength(1);
  });
});

describe("Board chunk prefetch", () => {
  it("fetches the chunk in idle time once a list view has painted", async () => {
    useStore.setState({ viewMode: "list" });
    importBoard.mockResolvedValue(fakeBoard);
    const idle = vi.fn((cb: () => void) => {
      cb();
      return 1;
    });
    vi.stubGlobal("requestIdleCallback", idle);
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    try {
      renderInbox();
      await act(async () => {});
      expect(idle).toHaveBeenCalledTimes(1);
      expect(importBoard).toHaveBeenCalledTimes(1);
      expect(screen.queryByLabelText("Inbox column")).toBeNull();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ["hover", (el: HTMLElement) => fireEvent.pointerEnter(el)],
    ["focus", (el: HTMLElement) => fireEvent.focus(el)],
  ])("fetches the chunk on %s of the Board toggle", async (_, intent) => {
    useStore.setState({ viewMode: "list" });
    importBoard.mockResolvedValue(fakeBoard);
    render(<ViewModeToggle />);
    expect(importBoard).not.toHaveBeenCalled();

    await act(async () => intent(screen.getByRole("button", { name: "Board view" })));
    expect(importBoard).toHaveBeenCalledTimes(1);
    expect(useStore.getState().viewMode).toBe("list");
  });
});

describe("View mode toggle during the board fallback", () => {
  function renderWithToggle() {
    return renderInbox();
  }

  it("shows List as the pressed mode, since the list is what's on screen", async () => {
    importBoard.mockRejectedValueOnce(new Error("offline"));
    renderWithToggle();
    await screen.findByTestId("board-load-failed");

    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Board view" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("opens the board when Board is clicked again", async () => {
    importBoard.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(fakeBoard);
    renderWithToggle();
    await screen.findByTestId("board-load-failed");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Board view" }));
    });
    expect(await screen.findByLabelText("Inbox column")).toBeInTheDocument();
    expect(screen.queryByTestId("board-load-failed")).toBeNull();
    expect(screen.getByRole("button", { name: "Board view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("standalone toggle reflects the store mode once the board has loaded", async () => {
    importBoard.mockResolvedValueOnce(fakeBoard);
    useStore.setState({ viewMode: "list" });
    render(<ViewModeToggle />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Board view" }));
    });
    expect(useStore.getState().viewMode).toBe("board");
    expect(screen.getByRole("button", { name: "Board view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
