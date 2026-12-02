// @vitest-environment jsdom
import { TaskRow } from "@/components/tasks/task-row";
import type { Label, Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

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
  render(<TaskRow task={task} onOpen={onOpen} labels={[]} uncompleteTo={uncompleteTo} />);
  return { updateTask, onOpen };
}

describe("TaskRow complete circle", () => {
  it("marks an active task done without opening the sheet", async () => {
    const task = makeTask({ id: "task_1", lifecycle: "active" });
    const { updateTask, onOpen } = renderRow(task);

    await userEvent.click(screen.getByLabelText('Mark "task_1" as done', { selector: "button" }));

    expect(updateTask).toHaveBeenCalledTimes(1);
    expect(updateTask).toHaveBeenCalledWith("task_1", { lifecycle: "done" });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("restores the previous status when un-completing", async () => {
    const task = makeTask({ id: "task_2", lifecycle: "done" });
    const { updateTask } = renderRow(task, "waiting");

    await userEvent.click(
      screen.getByLabelText('Mark "task_2" as not done', { selector: "button" }),
    );

    expect(updateTask).toHaveBeenCalledWith("task_2", { lifecycle: "waiting" });
  });

  it("defaults un-completing to active", async () => {
    const task = makeTask({ id: "task_3", lifecycle: "done" });
    const { updateTask } = renderRow(task);

    await userEvent.click(
      screen.getByLabelText('Mark "task_3" as not done', { selector: "button" }),
    );

    expect(updateTask).toHaveBeenCalledWith("task_3", { lifecycle: "active" });
  });

  it("shows the compact Unsure pill only for low-confidence sifted tasks (SIF-11)", () => {
    const low = makeTask({ id: "task_low", lifecycle: "inbox", confidence: 0.38 });
    const { unmount } = render(<TaskRow task={low} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("confidence-pill")).toHaveTextContent("Unsure");
    unmount();

    const high = makeTask({ id: "task_high", lifecycle: "inbox", confidence: 0.9 });
    render(<TaskRow task={high} onOpen={vi.fn()} labels={[]} />);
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
    render(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("priority-pill")).toHaveTextContent("Important");
    expect(screen.getByLabelText("Repeats weekly on Mon, Thu")).toBeInTheDocument();
  });

  it("keeps the warm pill for open work and desaturates it once done (T13)", () => {
    const open = makeTask({ id: "task_open", lifecycle: "active", priorityBucket: "do_now" });
    const { unmount } = render(<TaskRow task={open} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("priority-pill")).not.toHaveClass("grayscale");
    unmount();
    const done = makeTask({ id: "task_done", lifecycle: "done", priorityBucket: "do_now" });
    render(<TaskRow task={done} onOpen={vi.fn()} labels={[]} />);
    expect(screen.getByTestId("priority-pill")).toHaveClass("grayscale");
  });

  it("done tasks drop the rose and ember due tones (T13)", () => {
    const day = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const chip = (text: string) => screen.getByText(text).className;

    const late = makeTask({ id: "late", lifecycle: "active", due: day(-1) });
    const { unmount } = render(<TaskRow task={late} onOpen={vi.fn()} labels={[]} />);
    expect(chip("Yesterday")).toContain("--warn");
    unmount();

    const lateDone = makeTask({ id: "late_done", lifecycle: "done", due: day(-1) });
    const r2 = render(<TaskRow task={lateDone} onOpen={vi.fn()} labels={[]} />);
    expect(chip("Yesterday")).not.toContain("--warn");
    expect(chip("Yesterday")).toContain("--fg-muted");
    r2.unmount();

    const todayDone = makeTask({ id: "today_done", lifecycle: "done", due: day(0) });
    render(<TaskRow task={todayDone} onOpen={vi.fn()} labels={[]} />);
    expect(chip("Today")).not.toContain("--accent");
  });

  it("renders no pill or repeat mark for an unranked one-off", () => {
    const task = makeTask({ id: "task_plain", lifecycle: "inbox" });
    render(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    expect(screen.queryByTestId("priority-pill")).toBeNull();
    expect(screen.queryByTestId("repeat-glyph")).toBeNull();
  });

  it("keeps a fixed-width pill cell on phones so titles align, ranked or not (T7)", () => {
    for (const bucket of ["do_now", "schedule", "drop", "unset"] as const) {
      const { unmount } = render(
        <TaskRow
          task={makeTask({ id: `t_${bucket}`, lifecycle: "active", priorityBucket: bucket })}
          onOpen={vi.fn()}
          labels={[]}
        />,
      );
      expect(screen.getByTestId("priority-cell")).toHaveClass("min-w-18", "sm:min-w-[6px]");
      unmount();
    }
  });

  it("clicking the title opens the sheet and leaves lifecycle alone", async () => {
    const task = makeTask({ id: "task_4", lifecycle: "active", title: "Draft launch post" });
    const { updateTask, onOpen } = renderRow(task);

    await userEvent.click(screen.getByText("Draft launch post"));

    expect(onOpen).toHaveBeenCalledWith("task_4");
    expect(updateTask).not.toHaveBeenCalled();
  });
});

/** Task views T10: rows are named by their title, with priority and due as the description. */
describe("TaskRow screen reader labels", () => {
  it("names the option by title and describes priority and due", () => {
    const task = makeTask({
      id: "task_sr",
      lifecycle: "active",
      title: "Send investor update",
      priorityBucket: "do_now",
      nextAction: "Pull the headline metrics.",
    });
    render(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    const option = screen.getByRole("option", { name: "Send investor update" });
    expect(option).toHaveAccessibleDescription("Urgent + important. Pull the headline metrics.");
    expect(
      screen.getByLabelText('Mark "Send investor update" as done', { selector: "button" }),
    ).toBeInTheDocument();
  });

  it("adds the due date and leaves an unranked, undated row undescribed", () => {
    const due = new Date();
    due.setDate(due.getDate() + 1);
    const day = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
    const { unmount } = render(
      <TaskRow
        task={makeTask({ id: "t_due", lifecycle: "active", priorityBucket: "schedule", due: day })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    expect(screen.getByRole("option", { name: "t_due" })).toHaveAccessibleDescription(
      "Important. Due Tomorrow",
    );
    unmount();

    render(
      <TaskRow
        task={makeTask({ id: "t_plain", lifecycle: "inbox" })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    expect(screen.getByRole("option", { name: "t_plain" })).not.toHaveAttribute("aria-describedby");
  });

  it("describes what else the row shows: Unsure, labels, who it's waiting on, repeat", () => {
    const task = makeTask({
      id: "t_rich",
      lifecycle: "waiting",
      title: "Legal review",
      priorityBucket: "schedule",
      nextAction: "Check in with counsel.",
      confidence: 0.38,
      delegationCandidate: "person",
      assigneeName: "Counsel",
      labelIds: ["l_work", "l_admin"],
      recurrence: { freq: "weekly", mode: "after_completion" },
    });
    const labels: Label[] = [
      { id: "l_work", name: "Work", tone: "mist" },
      { id: "l_admin", name: "Admin", tone: "sand" },
    ];
    render(<TaskRow task={task} onOpen={vi.fn()} labels={labels} />);
    expect(screen.getByRole("option", { name: "Legal review" })).toHaveAccessibleDescription(
      /^Important\. Check in with counsel\. Unsure, Sifty confidence 38%\. Labels: Work, Admin\. Waiting on Counsel\. Repeats weekly/,
    );
  });

  it("describes the sift status while organizing and after a failure", () => {
    const { rerender } = render(
      <TaskRow
        task={makeTask({ id: "t_ai", lifecycle: "inbox", aiStatus: "pending", confidence: 0.2 })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    // Not sifted yet, so no confidence: "Organizing" alone, never "Unsure".
    expect(screen.getByRole("option")).toHaveAccessibleDescription("Organizing");
    rerender(
      <TaskRow
        task={makeTask({ id: "t_ai", lifecycle: "inbox", aiStatus: "running", siftStage: "plan" })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    expect(screen.getByRole("option")).toHaveAccessibleDescription("Planning");
    rerender(
      <TaskRow
        task={makeTask({ id: "t_ai", lifecycle: "inbox", aiStatus: "failed" })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    expect(screen.getByRole("option")).toHaveAccessibleDescription("Couldn't organize");
  });

  it("says Overdue for a past due date", () => {
    const due = new Date();
    due.setDate(due.getDate() - 1);
    const day = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
    render(
      <TaskRow
        task={makeTask({ id: "t_late", lifecycle: "active", priorityBucket: "do_now", due: day })}
        onOpen={vi.fn()}
        labels={[]}
      />,
    );
    expect(screen.getByRole("option")).toHaveAccessibleDescription(
      "Urgent + important. Overdue, Yesterday",
    );
  });

  it("describes a done row as Done, keeping its labels but not its old due date", () => {
    render(
      <TaskRow
        task={makeTask({
          id: "t_done",
          lifecycle: "done",
          priorityBucket: "do_now",
          due: "2026-01-02",
          nextAction: "Ship it.",
          labelIds: ["l_work"],
        })}
        onOpen={vi.fn()}
        labels={[{ id: "l_work", name: "Work", tone: "mist" }]}
      />,
    );
    expect(screen.getByRole("option")).toHaveAccessibleDescription("Done. Labels: Work");
  });

  it("is aria-selected only when part of a selection, not merely active", () => {
    const task = makeTask({ id: "t_sel", lifecycle: "active" });
    const { rerender } = render(<TaskRow task={task} onOpen={vi.fn()} labels={[]} active />);
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "false");
    rerender(<TaskRow task={task} onOpen={vi.fn()} labels={[]} active selected />);
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "true");
  });
});

describe("TaskRow label in name (WCAG 2.5.3)", () => {
  it("exposes only the title inside the option; the rest is the description", () => {
    const task = makeTask({
      id: "task_name",
      title: "Send investor update",
      lifecycle: "active",
      priorityBucket: "do_now",
      nextAction: "Pull the metrics.",
    });
    render(<TaskRow task={task} onOpen={vi.fn()} labels={[]} />);
    const option = screen.getByRole("option", { name: "Send investor update" });
    const exposedText = [...option.querySelectorAll("*")]
      .filter((el) => el.children.length === 0 && !el.closest("[aria-hidden='true']"))
      .map((el) => el.textContent)
      .join(" ")
      .trim();
    expect(exposedText).toBe("Send investor update");
    expect(option).toHaveAccessibleDescription(/Urgent \+ important\. Pull the metrics\./);
    expect(
      screen.getByLabelText('Mark "Send investor update" as done', { selector: "button" }),
    ).toHaveAttribute("aria-hidden", "true");
  });
});
