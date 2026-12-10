// @vitest-environment jsdom
import { WeeklyReview } from "@/components/review/weekly-review";
import type { Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** SIF-17: the guided weekly review at /review. */

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/review",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({
    openDetail: vi.fn(),
    openCapture: vi.fn(),
    openCommand: vi.fn(),
    serverReady: true,
  }),
}));

function task(id: string, title: string, lifecycle: Lifecycle): Task {
  return {
    id,
    sourceText: title,
    sourceContext: null,
    title,
    description: null,
    nextAction: null,
    lifecycle,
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
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    completedAt: null,
  };
}

beforeEach(() => {
  push.mockReset();
  window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never;
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as never;
  useStore.setState({
    hydrated: true,
    labels: [],
    viewMode: "board",
    review: null,
    tasks: [
      task("t1", "Call the plumber", "inbox"),
      task("t2", "Book flights", "inbox"),
      task("t3", "Contract from legal", "waiting"),
    ],
  });
});

afterEach(() => {
  cleanup();
});

const nextButton = () => screen.getByRole("button", { name: "Next" });

describe("WeeklyReview", () => {
  it("starts a review and shows step 1 as a list, even in board mode", () => {
    render(<WeeklyReview />);
    expect(useStore.getState().review).toMatchObject({
      step: 1,
      snapshot: { t1: "inbox", t2: "inbox", t3: "waiting" },
    });
    const step = screen.getByTestId("review-step-inbox");
    expect(within(step).getByText("Step 1 of 4")).toBeInTheDocument();
    expect(within(step).getByRole("heading", { name: "Clear Inbox" })).toBeInTheDocument();
    expect(within(step).getByTestId("review-step-count")).toHaveTextContent("2 left");
    expect(
      within(step).getByRole("listbox", { name: "Inbox tasks to review" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("review-progress")).toHaveTextContent("1 of 4");
    expect(screen.queryByTestId("review-step-waiting")).toBeNull();
    // Exactly one step button; no Back, Skip or Finish.
    expect(screen.getAllByRole("button", { name: /^(Next|Back|Skip|Finish)$/ })).toHaveLength(1);
  });

  it("stacks steps: finished ones stay visible above the current one", async () => {
    const user = userEvent.setup();
    render(<WeeklyReview />);
    await user.click(nextButton());
    expect(screen.getByTestId("review-step-inbox")).toBeInTheDocument();
    const waiting = screen.getByTestId("review-step-waiting");
    expect(waiting).toHaveAttribute("aria-current", "step");
    expect(within(waiting).getByText("Step 2 of 4")).toBeInTheDocument();
    expect(within(waiting).getByText("Contract from legal")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Next" })).toHaveLength(1);
    expect(useStore.getState().review?.step).toBe(2);
  });

  it("shows one muted line for an empty step", async () => {
    const user = userEvent.setup();
    render(<WeeklyReview />);
    await user.click(nextButton());
    await user.click(nextButton());
    const someday = screen.getByTestId("review-step-someday");
    expect(within(someday).getByText("Nothing here.")).toBeInTheDocument();
    expect(within(someday).getByTestId("review-step-count")).toHaveTextContent("All clear");
    expect(within(someday).queryByRole("button", { name: /capture/i })).toBeNull();
  });

  it("resumes the persisted step", () => {
    useStore.setState({
      review: { step: 3, startedAt: "2026-12-10T20:00:00.000Z", snapshot: { t1: "inbox" } },
    });
    render(<WeeklyReview />);
    expect(screen.getByTestId("review-progress")).toHaveTextContent("3 of 4");
    expect(screen.getByTestId("review-step-someday")).toHaveAttribute("aria-current", "step");
    expect(useStore.getState().review?.snapshot).toEqual({ t1: "inbox" });
  });

  it("summarizes the session on Wrap up and Done reviewing clears progress", async () => {
    const user = userEvent.setup();
    render(<WeeklyReview />);
    act(() => {
      useStore.getState().setLifecycle("t1", "active");
      useStore.getState().setLifecycle("t2", "done");
      useStore.getState().setLifecycle("t3", "dropped");
    });
    await user.click(nextButton());
    await user.click(nextButton());
    await user.click(nextButton());

    const summary = screen.getByRole("list", { name: "Review summary" });
    expect(summary).toHaveTextContent("2 tasks filed out of Inbox");
    expect(summary).toHaveTextContent("1 task marked done");
    expect(summary).toHaveTextContent("1 task moved to Someday or Dropped");
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Done reviewing" }));
    expect(useStore.getState().review).toBeNull();
    expect(push).toHaveBeenCalledWith("/today");
  });

  it("reaches Wrap up with zero counts when every list is empty", async () => {
    useStore.setState({ tasks: [] });
    const user = userEvent.setup();
    render(<WeeklyReview />);
    expect(screen.getAllByText("Nothing here.")).toHaveLength(1);
    await user.click(nextButton());
    await user.click(nextButton());
    await user.click(nextButton());
    expect(screen.getAllByText("Nothing here.")).toHaveLength(3);
    const summary = screen.getByRole("list", { name: "Review summary" });
    expect(summary).toHaveTextContent("0 tasks filed out of Inbox");
    expect(summary).toHaveTextContent("0 tasks marked done");
    expect(summary).toHaveTextContent("0 tasks moved to Someday or Dropped");
  });

  it("Start over returns to step 1 with a fresh snapshot", async () => {
    const user = userEvent.setup();
    render(<WeeklyReview />);
    await user.click(nextButton());
    act(() => useStore.getState().setLifecycle("t1", "done"));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    expect(useStore.getState().review).toMatchObject({ step: 1, snapshot: { t1: "done" } });
    expect(screen.queryByTestId("review-step-waiting")).toBeNull();
  });
});
