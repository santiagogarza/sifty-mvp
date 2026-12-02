// @vitest-environment jsdom
import { TaskDetailSheet } from "@/components/tasks/task-detail-sheet";
import { useDecisionsStore } from "@/lib/decisions/client";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** SIF-15: Duplicate from the sheet, by button and by Shift+D. */

const openDetail = vi.fn();
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({ openDetail, openCapture: vi.fn(), openCommand: vi.fn() }),
}));
vi.mock("@/lib/ai/run-triage", () => ({
  resiftTask: vi.fn(),
  isTriageInFlight: () => false,
}));

const task: Task = {
  id: "task_src",
  sourceText: "weekly review",
  sourceContext: null,
  title: "Weekly review",
  description: null,
  nextAction: "Open last week's notes",
  lifecycle: "active",
  aiStatus: "ready",
  aiError: null,
  aiAttempts: 1,
  urgency: 0.6,
  importance: 0.7,
  priorityBucket: "do_now",
  effort: "small",
  due: "2026-10-16",
  delegationCandidate: "self",
  assigneeName: null,
  confidence: 0.9,
  clarifyingQuestion: null,
  rationale: "Recurring ritual.",
  agentBrief: null,
  siftId: null,
  siftStage: null,
  plan: null,
  recurrence: null,
  seriesId: null,
  siftedWithAssumptions: false,
  labelIds: [],
  subtasks: [{ id: "st_1", title: "Review calendar", done: true, order: 0 }],
  editedFields: [],
  createdAt: "2026-10-10T10:00:00.000Z",
  updatedAt: "2026-10-10T10:00:00.000Z",
  completedAt: null,
};

beforeEach(() => {
  useStore.setState({ tasks: [task], labels: [] });
  openDetail.mockClear();
});

afterEach(() => {
  cleanup();
});

describe("TaskDetailSheet header", () => {
  it("shows the confidence pill once sifted, and the thinking line while organizing", () => {
    const { rerender } = render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const pill = screen.getByTestId("confidence-pill");
    expect(pill).toHaveTextContent("Sifted · 90%");
    expect(pill).toHaveAttribute("data-band", "ok");

    useStore.setState({ tasks: [{ ...task, aiStatus: "running" }] });
    rerender(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    expect(screen.queryByTestId("confidence-pill")).toBeNull();
    expect(screen.getByText(/Sifty is organizing this/)).toBeInTheDocument();
  });

  it("names the running stage in the five-step strip", () => {
    useStore.setState({ tasks: [{ ...task, aiStatus: "running", siftStage: "prioritize" }] });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const strip = screen.getByTestId("sift-progress");
    expect(strip).toHaveTextContent("Prioritizing…");
    expect(strip).toHaveAttribute("aria-label", "Prioritizing (step 2 of 5)");
  });

  it("Reorganize asks the server to re-sift", async () => {
    const user = userEvent.setup();
    const { resiftTask } = await import("@/lib/ai/run-triage");
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Reorganize with Sifty" }));
    expect(resiftTask).toHaveBeenCalledWith("task_src");
  });
});

describe("TaskDetailSheet focus", () => {
  it("returns focus to whoever opened it when it closes", async () => {
    const onClose = vi.fn();
    const view = render(
      <>
        <button type="button">Row stand-in</button>
        <TaskDetailSheet taskId={null} onClose={onClose} />
      </>,
    );
    const opener = screen.getByRole("button", { name: "Row stand-in" });
    opener.focus();

    view.rerender(
      <>
        <button type="button">Row stand-in</button>
        <TaskDetailSheet taskId="task_src" onClose={onClose} />
      </>,
    );
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());

    view.rerender(
      <>
        <button type="button">Row stand-in</button>
        <TaskDetailSheet taskId={null} onClose={onClose} />
      </>,
    );
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe("TaskDetailSheet duplicate", () => {
  it("the Duplicate button creates the copy and opens it", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Duplicate task" }));

    const tasks = useStore.getState().tasks;
    expect(tasks).toHaveLength(2);
    const copy = tasks.find((t) => t.id !== "task_src")!;
    expect(copy.title).toBe("Weekly review (copy)");
    expect(copy.due).toBeNull();
    expect(copy.subtasks[0]!.done).toBe(false);
    expect(openDetail).toHaveBeenCalledWith(copy.id);
  });

  it("Shift+D duplicates from the panel, but not while typing in a field", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);

    // The panel itself holds focus on open.
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    await user.keyboard("{Shift>}D{/Shift}");
    expect(useStore.getState().tasks).toHaveLength(2);
    expect(openDetail).toHaveBeenCalledTimes(1);

    const title = screen.getByPlaceholderText("Task title");
    await user.click(title);
    await user.keyboard("{Shift>}D{/Shift}");
    expect(useStore.getState().tasks).toHaveLength(2);
    expect(openDetail).toHaveBeenCalledTimes(1);
  });
});

describe("TaskDetailSheet repeat", () => {
  it("header shows the labeled priority pill", () => {
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    expect(screen.getByTestId("priority-pill")).toHaveTextContent("Urgent + important");
  });

  it("sets a weekly rule anchored on the due, then edits days, mode, and scope", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);

    const row = screen.getByTestId("recurrence-row");
    expect(row).toHaveTextContent("Doesn't repeat");
    await user.click(row);
    await user.click(screen.getByRole("menuitemradio", { name: "Weekly" }));

    let current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    // Due 2026-10-16 is a Friday.
    expect(current.recurrence).toEqual({ freq: "weekly", mode: "fixed", weekdays: [5] });
    expect(current.seriesId).toBe("task_src");
    expect(row).toHaveTextContent("Weekly on Fri");

    await user.click(screen.getByRole("button", { name: "Monday" }));
    current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence?.weekdays).toEqual([1, 5]);
    // The last remaining day cannot be switched off.
    await user.click(screen.getByRole("button", { name: "Friday" }));
    await user.click(screen.getByRole("button", { name: "Monday" }));
    current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence?.weekdays).toEqual([1]);

    // Clicking the frequency already in force keeps the chosen days.
    await user.click(screen.getByRole("menuitemradio", { name: "Weekly" }));
    current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence?.weekdays).toEqual([1]);

    await user.click(screen.getByRole("menuitemradio", { name: /After completion/ }));
    current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence?.mode).toBe("after_completion");
    expect(row).toHaveTextContent("Weekly · after completion");

    await user.click(screen.getByRole("radio", { name: "This instance" }));
    expect(useStore.getState().instanceScope).toEqual({ task_src: true });
    expect(row).toHaveTextContent("Editing this instance");

    await user.click(screen.getByRole("menuitemradio", { name: "Doesn't repeat" }));
    current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence).toBeNull();
    expect(row).toHaveTextContent("Doesn't repeat");
  });

  it("monthly exposes a day-of-month input defaulting to the due's day", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    await user.click(screen.getByTestId("recurrence-row"));
    await user.click(screen.getByRole("menuitemradio", { name: "Monthly" }));
    const day = screen.getByRole("spinbutton", { name: "Day of month" });
    expect(day).toHaveValue(16);
    await user.clear(day);
    await user.type(day, "28");
    const current = useStore.getState().tasks.find((t) => t.id === "task_src")!;
    expect(current.recurrence).toEqual({ freq: "monthly", mode: "fixed", dayOfMonth: 28 });
    expect(screen.getByTestId("recurrence-row")).toHaveTextContent("Monthly on the 28th");
  });
});

describe("TaskDetailSheet subtasks", () => {
  const two = {
    ...task,
    subtasks: [
      { id: "st_1", title: "Review calendar", done: true, order: 0 },
      { id: "st_2", title: "Plan the week", done: false, order: 1 },
    ],
  };

  it("removes a subtask by its named button", async () => {
    const user = userEvent.setup();
    useStore.setState({ tasks: [two] });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Remove subtask: Review calendar" }));
    expect(useStore.getState().tasks[0]!.subtasks.map((s) => s.title)).toEqual(["Plan the week"]);
  });

  it("after a keyboard removal, focus moves to the next remove button, then to Add a subtask", async () => {
    const user = userEvent.setup();
    useStore.setState({ tasks: [two] });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);

    screen.getByRole("button", { name: "Remove subtask: Review calendar" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Remove subtask: Plan the week" })).toHaveFocus(),
    );

    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByPlaceholderText("Add a subtask")).toHaveFocus());
    expect(useStore.getState().tasks[0]!.subtasks).toHaveLength(0);
  });
});

describe("TaskDetailSheet labels", () => {
  it("names the title, next action, and new-subtask fields", () => {
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "Task title" })).toHaveValue("Weekly review");
    expect(screen.getByRole("textbox", { name: "Next action" })).toHaveValue(
      "Open last week's notes",
    );
    expect(screen.getByRole("textbox", { name: "New subtask" })).toBeInTheDocument();
  });
});

describe("TaskDetailSheet clarifying question errors", () => {
  it("shows a failed reply inline, where the user is looking, and keeps the text", async () => {
    const user = userEvent.setup();
    useStore.setState({
      tasks: [{ ...task, clarifyingQuestion: "Which week?", siftId: "sift_1" }],
    });
    useDecisionsStore.setState({
      decisions: [
        {
          id: "dec_1",
          kind: "clarifying_question",
          status: "open",
          taskId: "task_src",
          payload: {
            kind: "clarifying_question",
            question: "Which week?",
            options: [],
            siftId: "sift_1",
            confidence: 0.4,
          },
          answer: null,
          resumeToken: null,
          createdAt: "2026-10-12T10:00:00.000Z",
          updatedAt: "2026-10-12T10:00:00.000Z",
          resolvedAt: null,
          expiresAt: null,
        },
      ],
      answer: async () => ({
        ok: false,
        error: "Couldn't send that answer. It's still here, so try again.",
      }),
    });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const field = screen.getByPlaceholderText("Answer briefly…");
    await user.type(field, "Next week{enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send that answer.");
    expect(field).toHaveValue("Next week");
  });
});

describe("TaskDetailSheet answered elsewhere and brief errors", () => {
  const decision = {
    id: "dec_1",
    kind: "clarifying_question" as const,
    status: "open" as const,
    taskId: "task_src",
    payload: {
      kind: "clarifying_question" as const,
      question: "Which week?",
      options: [],
      siftId: "sift_1",
      confidence: 0.4,
    },
    answer: null,
    resumeToken: null,
    createdAt: "2026-10-12T10:00:00.000Z",
    updatedAt: "2026-10-12T10:00:00.000Z",
    resolvedAt: null,
    expiresAt: null,
  };

  it("a question answered elsewhere closes the form instead of offering a stray re-sift", async () => {
    const user = userEvent.setup();
    useStore.setState({
      tasks: [{ ...task, clarifyingQuestion: "Which week?", siftId: "sift_1" }],
    });
    useDecisionsStore.setState({
      decisions: [decision],
      answer: async () => ({ ok: false, gone: true, error: "That question was already answered." }),
    });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    await user.type(screen.getByPlaceholderText("Answer briefly…"), "Next week{enter}");
    expect(await screen.findByRole("status")).toHaveTextContent("already answered");
    expect(screen.queryByPlaceholderText("Answer briefly…")).toBeNull();
    expect(screen.queryByRole("button", { name: "Let Sifty decide" })).toBeNull();
  });

  it("Prepare for agent with no AI key says so plainly", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ error: "AI is not configured on this server.", code: "no_ai_key" }),
            {
              status: 503,
            },
          ),
      ),
    );
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Prepare for agent/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sifty's AI isn't available right now. Try again in a minute.",
    );
    vi.unstubAllGlobals();
  });
});

describe("TaskDetailSheet calm colors", () => {
  it("sliders turn warm exactly where the priority pill calls the axis urgent or important", () => {
    useStore.setState({ tasks: [{ ...task, urgency: 0.65, importance: 0.6 }] });
    const { rerender } = render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    for (const name of [/Urgency/, /Importance/]) {
      expect(screen.getByRole("slider", { name }).className).toContain("accent-[var(--accent)]");
    }
    useStore.setState({ tasks: [{ ...task, urgency: 0.59, importance: 0.54 }] });
    rerender(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    for (const name of [/Urgency/, /Importance/]) {
      expect(screen.getByRole("slider", { name }).className).toContain("accent-[var(--fg-muted)]");
    }
  });

  it("the Sifty asks panel uses the AI hue, not the urgent accent", () => {
    useStore.setState({ tasks: [{ ...task, clarifyingQuestion: "Which week?" }] });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const panel = screen.getByTestId("clarifying-question");
    expect(panel.className).toContain("bg-[var(--ai-soft)]");
    expect(panel.className).not.toContain("accent");
  });
});

describe("TaskDetailSheet title", () => {
  it("is a wrapping field where Enter adds no newline and pasted newlines become spaces", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const title = screen.getByRole("textbox", { name: "Task title" });
    expect(title.tagName).toBe("TEXTAREA");

    await user.click(title);
    await user.keyboard("{End}{Enter}");
    expect(useStore.getState().tasks[0]!.title).toBe("Weekly review");

    await user.paste(" and\nplan");
    expect(useStore.getState().tasks[0]!.title).toBe("Weekly review and plan");
  });

  it("a multi-line paste in the middle keeps the caret after the pasted text", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    const title = screen.getByRole("textbox", { name: "Task title" }) as HTMLTextAreaElement;
    await user.click(title);
    title.setSelectionRange(6, 6);
    await user.paste(" and\nmonthly");
    expect(useStore.getState().tasks[0]!.title).toBe("Weekly and monthly review");
    await waitFor(() => expect(title.selectionStart).toBe("Weekly and monthly".length));
  });
});

describe("TaskDetailSheet disclosures", () => {
  it("AI rationale and Original capture announce open/closed and point at their panels", async () => {
    const user = userEvent.setup();
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    for (const name of [/AI rationale/, /Original capture/]) {
      const toggle = screen.getByRole("button", { name });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(document.getElementById(toggle.getAttribute("aria-controls")!)).not.toBeNull();
    }
  });

  it("a fresh task's meta cells read 'None' and 'Not set'", () => {
    useStore.setState({ tasks: [{ ...task, due: null, delegationCandidate: "unsure" }] });
    render(<TaskDetailSheet taskId="task_src" onClose={vi.fn()} />);
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getByText("Not set")).toBeInTheDocument();
  });
});
