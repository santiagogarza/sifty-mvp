// @vitest-environment jsdom
import { TaskView } from "@/components/tasks/task-view";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A new account must never flash "Inbox zero" before its starter tasks
 * arrive: an empty local cache waits for the first server pull.
 */

let serverReady = false;
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({
    openDetail: vi.fn(),
    openCapture: vi.fn(),
    openCommand: vi.fn(),
    get serverReady() {
      return serverReady;
    },
  }),
}));
vi.mock("@/components/app-shell/page-header", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/tasks/view-mode-toggle", () => ({ ViewModeToggle: () => null }));

beforeEach(() => {
  serverReady = false;
  useStore.setState({ hydrated: true, tasks: [], labels: [], viewMode: "list" });
});

afterEach(() => {
  cleanup();
});

function renderInbox() {
  return render(<TaskView title="Inbox" selector={(tasks) => tasks} emptyTitle="Inbox zero." />);
}

describe("TaskView first load", () => {
  it("shows the skeleton, not the empty state, until the first pull settles", () => {
    const view = renderInbox();
    expect(screen.queryByText("Inbox zero.")).toBeNull();

    serverReady = true;
    view.rerender(<TaskView title="Inbox" selector={(tasks) => tasks} emptyTitle="Inbox zero." />);
    expect(screen.getByText("Inbox zero.")).toBeInTheDocument();
  });

  it("renders a non-empty local cache immediately", () => {
    useStore.setState({
      tasks: [
        {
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
        },
      ],
    });
    renderInbox();
    expect(screen.getByText("Cached task")).toBeInTheDocument();
  });
});

describe("TaskView welcome location line", () => {
  const exampleTask = (id: string, lifecycle: "inbox" | "active") => ({
    id,
    sourceText: id,
    sourceContext: null,
    title: id,
    description: null,
    nextAction: null,
    lifecycle,
    aiStatus: "ready" as const,
    aiError: null,
    aiAttempts: 1,
    urgency: 0.4,
    importance: 0.6,
    priorityBucket: "schedule" as const,
    effort: "small" as const,
    due: null,
    delegationCandidate: "self" as const,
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
    labelIds: ["label_ex"],
    subtasks: [],
    editedFields: [],
    createdAt: "2026-07-01T10:00:00.000Z",
    updatedAt: "2026-07-01T10:00:00.000Z",
    completedAt: null,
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
