// @vitest-environment jsdom
import { TaskRow } from "@/components/tasks/task-row";
import type { Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "../helpers/intl";

/**
 * Guards the list-row complete circle (SIF-18). `master` deliberately ships
 * this row without the `updateTask` call for demos; production must keep it.
 */

function makeTask(overrides: Partial<Task> & { id: string; lifecycle: Lifecycle }): Task {
  return {
    sourceText: overrides.id,
    sourceContext: null,
    title: overrides.id,
    description: null,
    nextAction: null,
    aiStatus: "ready",
    aiError: null,
    aiAttempts: 1,
    urgency: 0.4,
    importance: 0.4,
    priorityBucket: "unset",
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
    ...overrides,
  };
}

const originalUpdateTask = useStore.getState().updateTask;

afterEach(() => {
  cleanup();
  useStore.setState({ updateTask: originalUpdateTask });
});

function renderRow(task: Task, uncompleteTo?: Lifecycle) {
  const updateTask = vi.fn();
  useStore.setState({ updateTask: updateTask as typeof originalUpdateTask });
  const onOpen = vi.fn();
  renderWithIntl(<TaskRow task={task} onOpen={onOpen} labels={[]} uncompleteTo={uncompleteTo} />);
  return { updateTask, onOpen };
}

describe("TaskRow in Spanish", () => {
  it("labels the complete circle and the due date in Spanish", () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const due = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    const task = makeTask({ id: "task_es", lifecycle: "active", due });
    renderWithIntl(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />, { locale: "es" });
    expect(screen.getByRole("button", { name: "Marcar como terminada" })).toBeInTheDocument();
    expect(screen.getByText("Mañana")).toBeInTheDocument();
  });
});

describe("TaskRow in a right-to-left locale", () => {
  it("lets the user's own text pick its direction", () => {
    const task = makeTask({
      id: "task_ar",
      lifecycle: "active",
      title: "Draft launch post.",
      nextAction: "Write the outline.",
    });
    renderWithIntl(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />, { locale: "ar" });
    expect(screen.getByText("Draft launch post.")).toHaveAttribute("dir", "auto");
    expect(screen.getByText("Write the outline.")).toHaveAttribute("dir", "auto");
  });
});

describe("TaskRow complete circle", () => {
  it("marks an active task done without opening the sheet", async () => {
    const task = makeTask({ id: "task_1", lifecycle: "active" });
    const { updateTask, onOpen } = renderRow(task);

    await userEvent.click(screen.getByRole("button", { name: "Mark as done" }));

    expect(updateTask).toHaveBeenCalledTimes(1);
    expect(updateTask).toHaveBeenCalledWith("task_1", { lifecycle: "done" });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("restores the previous status when un-completing", async () => {
    const task = makeTask({ id: "task_2", lifecycle: "done" });
    const { updateTask } = renderRow(task, "waiting");

    await userEvent.click(screen.getByRole("button", { name: "Mark as not done" }));

    expect(updateTask).toHaveBeenCalledWith("task_2", { lifecycle: "waiting" });
  });

  it("defaults un-completing to active", async () => {
    const task = makeTask({ id: "task_3", lifecycle: "done" });
    const { updateTask } = renderRow(task);

    await userEvent.click(screen.getByRole("button", { name: "Mark as not done" }));

    expect(updateTask).toHaveBeenCalledWith("task_3", { lifecycle: "active" });
  });

  it("shows the compact Unsure pill only for low-confidence sifted tasks (SIF-11)", () => {
    const low = makeTask({ id: "task_low", lifecycle: "inbox", confidence: 0.38 });
    const { unmount } = renderWithIntl(<TaskRow task={low} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("confidence-pill")).toHaveTextContent("Unsure");
    unmount();

    const high = makeTask({ id: "task_high", lifecycle: "inbox", confidence: 0.9 });
    renderWithIntl(<TaskRow task={high} onOpen={vi.fn()} labels={[]} />);
    expect(screen.queryByTestId("confidence-pill")).toBeNull();
  });

  it("shows the labeled priority pill and a repeat mark for recurring tasks", () => {
    const task = makeTask({
      id: "task_rep",
      lifecycle: "active",
      priorityBucket: "schedule",
      recurrence: { freq: "weekly", mode: "fixed", weekdays: [1, 4] },
      seriesId: "task_rep",
    });
    renderWithIntl(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("priority-pill")).toHaveTextContent("Important");
    expect(screen.getByRole("img", { name: "Repeats weekly on Mon, Thu" })).toBeInTheDocument();
  });

  it("renders no pill or repeat mark for an unranked one-off", () => {
    const task = makeTask({ id: "task_plain", lifecycle: "inbox" });
    renderWithIntl(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    expect(screen.queryByTestId("priority-pill")).toBeNull();
    expect(screen.queryByTestId("repeat-glyph")).toBeNull();
  });

  it("clicking the title opens the sheet and leaves lifecycle alone", async () => {
    const task = makeTask({ id: "task_4", lifecycle: "active", title: "Draft launch post" });
    const { updateTask, onOpen } = renderRow(task);

    await userEvent.click(screen.getByText("Draft launch post"));

    expect(onOpen).toHaveBeenCalledWith("task_4");
    expect(updateTask).not.toHaveBeenCalled();
  });
});
