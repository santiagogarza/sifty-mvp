// @vitest-environment jsdom
import { setBoardImportForTesting } from "@/components/tasks/board-loader";
import { TaskView } from "@/components/tasks/task-view";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A new account must never flash "Inbox zero" before its starter tasks
 * arrive: an empty local cache waits for the first server pull.
 */

let serverReady = false;
let workspaceUnknown = false;
const retrySync = vi.fn(async () => {});
const openCapture = vi.fn();
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({
    openDetail: vi.fn(),
    openCapture,
    openCommand: vi.fn(),
    get serverReady() {
      return serverReady;
    },
    get workspaceUnknown() {
      return workspaceUnknown;
    },
    retrySync,
  }),
}));
vi.mock("@/components/app-shell/page-header", () => ({
  PageHeader: ({ title, eyebrow }: { title: string; eyebrow?: string }) => (
    <>
      {eyebrow ? <p>{eyebrow}</p> : null}
      <h1>{title}</h1>
    </>
  ),
}));
vi.mock("@/components/tasks/view-mode-toggle", () => ({ ViewModeToggle: () => null }));

beforeEach(() => {
  setBoardImportForTesting(null);
  serverReady = false;
  workspaceUnknown = false;
  retrySync.mockClear();
  openCapture.mockClear();
  useStore.setState({ hydrated: true, tasks: [], labels: [], viewMode: "list" });
});

afterEach(() => {
  cleanup();
});

const cachedTask: Task = {
  id: "cached",
  sourceText: "Cached task",
  sourceContext: null,
  title: "Cached task",
  description: null,
  nextAction: null,
  lifecycle: "inbox",
  aiStatus: "ready",
  aiError: null,
  aiAttempts: 1,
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

function renderInbox() {
  return render(<TaskView title="Inbox" selector={(tasks) => tasks} emptyTitle="Inbox zero." />);
}

describe("TaskView first load", () => {
  it("shows the skeleton, not the empty state, until the first pull settles", () => {
    const view = renderInbox();
    expect(screen.queryByText("Inbox zero.")).toBeNull();
    const loading = screen.getByRole("status");
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(loading).toHaveTextContent("Loading tasks…");

    serverReady = true;
    view.rerender(<TaskView title="Inbox" selector={(tasks) => tasks} emptyTitle="Inbox zero." />);
    expect(screen.getByText("Inbox zero.")).toBeInTheDocument();
  });

  it("renders a non-empty local cache immediately", () => {
    useStore.setState({ tasks: [cachedTask] });
    renderInbox();
    expect(screen.getByText("Cached task")).toBeInTheDocument();
  });
});

describe("TaskView welcome location line", () => {
  const exampleTask = (id: string, lifecycle: "inbox" | "active"): Task => ({
    ...cachedTask,
    id,
    title: id,
    sourceText: id,
    lifecycle,
    labelIds: ["label_ex"],
  });

  beforeEach(() => {
    useStore.setState({
      welcomeDismissed: false,
      labels: [{ id: "label_ex", name: "Example", tone: "mist" }],
      tasks: [exampleTask("ex_inbox", "inbox"), exampleTask("ex_focus", "active")],
    });
  });

  const renderInboxOnly = () =>
    render(
      <TaskView
        title="Inbox"
        selector={(tasks) => tasks.filter((t) => t.lifecycle === "inbox")}
        emptyTitle="Inbox zero."
      />,
    );

  it("in list mode, says where the examples the list leaves out are", () => {
    renderInboxOnly();
    expect(screen.getByTestId("welcome-card")).toHaveTextContent(
      "One is here; one more is in Focus.",
    );
    expect(screen.getByRole("link", { name: "Focus" })).toHaveAttribute("href", "/focus");
  });

  it("in board mode, where every example is on screen, leaves the line out", () => {
    useStore.setState({ viewMode: "board" });
    renderInboxOnly();
    expect(screen.getByTestId("welcome-card")).not.toHaveTextContent(/is here|more is in/);
    expect(screen.queryByRole("link", { name: "Focus" })).toBeNull();
  });
});

describe("TaskView failed first load", () => {
  it("shows the load error, not the empty state, when the pull failed with no cache", () => {
    serverReady = true;
    workspaceUnknown = true;
    renderInbox();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your tasks.");
    expect(screen.queryByText("Inbox zero.")).toBeNull();
  });

  it("shows the load error in board mode too", () => {
    serverReady = true;
    workspaceUnknown = true;
    useStore.setState({ viewMode: "board" });
    renderInbox();
    expect(screen.getByTestId("task-load-error")).toBeInTheDocument();
    expect(screen.queryByText("Nothing on the board yet.")).toBeNull();
  });

  it("re-runs the pull from Try again", async () => {
    serverReady = true;
    workspaceUnknown = true;
    renderInbox();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(retrySync).toHaveBeenCalledTimes(1);
  });

  it("keeps Try again busy until the pull settles", async () => {
    serverReady = true;
    workspaceUnknown = true;
    let settle = () => {};
    retrySync.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    renderInbox();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(screen.getByRole("button", { name: "Trying again…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await act(async () => settle());
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("keeps showing cached tasks when the pull failed over a cache", () => {
    serverReady = true;
    useStore.setState({ tasks: [cachedTask] });
    renderInbox();
    expect(screen.getByText("Cached task")).toBeInTheDocument();
    expect(screen.queryByTestId("task-load-error")).toBeNull();
  });

  it("keeps the error above a task captured locally after the failed load", () => {
    serverReady = true;
    workspaceUnknown = true;
    useStore.setState({ tasks: [cachedTask] });
    renderInbox();
    expect(screen.getByTestId("task-load-error")).toBeInTheDocument();
    expect(screen.getByText("Cached task")).toBeInTheDocument();
  });
});

describe("TaskView empty-state capture", () => {
  beforeEach(() => {
    serverReady = true;
  });

  it("captures into the view's own status and drops the Inbox-only C hint", () => {
    render(
      <TaskView
        title="Someday"
        selector={() => []}
        emptyTitle="Empty shelf."
        emptyCapture="someday"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Capture a task" }));
    expect(openCapture).toHaveBeenCalledWith({ lifecycle: "someday" });
    expect(screen.queryByText(/or press/)).toBeNull();
  });

  it("defaults to the Inbox", () => {
    renderInbox();
    fireEvent.click(screen.getByRole("button", { name: "Capture a task" }));
    expect(openCapture).toHaveBeenCalledWith({ lifecycle: "inbox" });
    expect(screen.getByText(/or press/)).toBeInTheDocument();
  });

  it("offers no capture when the view opts out (Done)", () => {
    render(
      <TaskView
        title="Done"
        selector={() => []}
        emptyTitle="Nothing finished yet."
        emptyCapture={false}
      />,
    );
    expect(screen.getByText("Nothing finished yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Capture a task" })).toBeNull();
  });
});

describe("TaskView board mode", () => {
  it("titles the page Board and drops the page eyebrow", () => {
    serverReady = true;
    const props = {
      eyebrow: "Good morning",
      title: "What matters today",
      selector: (tasks: Task[]) => tasks,
      emptyTitle: "Nothing pressing today.",
    };
    const view = render(<TaskView {...props} />);
    expect(screen.getByText("Good morning")).toBeInTheDocument();

    useStore.setState({ viewMode: "board" });
    view.rerender(<TaskView {...props} />);
    expect(screen.getByRole("heading", { name: "Board" })).toBeInTheDocument();
    expect(screen.queryByText("Good morning")).toBeNull();
  });

  it("hands the page's column to the board, which outlines it", async () => {
    serverReady = true;
    useStore.setState({ viewMode: "board", tasks: [cachedTask] });
    render(
      <TaskView
        title="Done"
        selector={(tasks: Task[]) => tasks}
        emptyTitle="Nothing finished yet."
        boardColumn="done"
      />,
    );
    expect(await screen.findByRole("region", { name: "Done column" })).toHaveAttribute(
      "data-outlined",
    );
    expect(screen.getByRole("region", { name: "Inbox column" })).not.toHaveAttribute(
      "data-outlined",
    );
  });

  it("keeps the skeleton while the board chunk loads, then renders the board", async () => {
    serverReady = true;
    useStore.setState({ viewMode: "board", tasks: [cachedTask] });
    renderInbox();
    expect(screen.getByRole("heading", { name: "Board" })).toBeInTheDocument();
    expect(screen.getByTestId("task-skeleton")).toBeInTheDocument();
    expect(screen.queryByLabelText("Inbox column")).toBeNull();
    expect(screen.queryByText("Cached task")).toBeNull();

    expect(await screen.findByLabelText("Inbox column")).toBeInTheDocument();
    expect(screen.queryByTestId("task-skeleton")).toBeNull();
    expect(screen.getByText("Cached task")).toBeInTheDocument();
  });
});
