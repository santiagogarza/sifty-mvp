// @vitest-environment jsdom
import { BottomNav, isMoreRoute } from "@/components/app-shell/bottom-nav";
import { useDecisionsStore } from "@/lib/decisions/client";
import type { Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** T2: Waiting on, Someday, and Done must be reachable from the phone nav. */

let pathname = "/today";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function makeTask(id: string, lifecycle: Lifecycle): Task {
  return {
    id,
    sourceText: id,
    sourceContext: null,
    title: id,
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
    createdAt: "2026-07-01T10:00:00.000Z",
    updatedAt: "2026-07-01T10:00:00.000Z",
    completedAt: lifecycle === "done" ? "2026-07-02T10:00:00.000Z" : null,
  };
}

// Links are real <a>s; keep jsdom from attempting a document navigation.
const stopNavigation = (e: MouseEvent) => e.preventDefault();

beforeEach(() => {
  window.addEventListener("click", stopNavigation);
});

afterEach(() => {
  cleanup();
  window.removeEventListener("click", stopNavigation);
  pathname = "/today";
  useStore.setState({ tasks: [] });
  useDecisionsStore.setState({ count: 0 });
});

describe("isMoreRoute", () => {
  it("matches the routes behind More and their subpages only", () => {
    expect(isMoreRoute("/someday")).toBe(true);
    expect(isMoreRoute("/settings/billing")).toBe(true);
    expect(isMoreRoute("/today")).toBe(false);
    expect(isMoreRoute("/donezo")).toBe(false);
    expect(isMoreRoute(null)).toBe(false);
  });
});

describe("BottomNav", () => {
  it("More opens a dialog listing every view the bar has no room for", async () => {
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);

    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /More/ }));

    const sheet = screen.getByRole("dialog", { name: "More" });
    const links = within(sheet)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Waiting on", "/waiting"],
      ["Someday", "/someday"],
      ["Done", "/done"],
      ["Decisions", "/decisions"],
      ["Memory", "/memory"],
      ["Settings", "/settings"],
    ]);
  });

  it("closes the sheet when a destination is picked", async () => {
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /More/ }));
    await user.click(screen.getByRole("link", { name: "Someday" }));
    expect(screen.queryByRole("dialog", { name: "More" })).toBeNull();
  });

  it("marks More as the current place on a route behind it", async () => {
    pathname = "/someday";
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    const more = screen.getByRole("button", { name: /More/ });
    expect(more.className).toContain("text-[var(--fg)]");
    expect(more).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");

    await user.click(more);
    expect(screen.getByRole("link", { name: "Someday" })).toHaveAttribute("aria-current", "page");
  });

  it("does not highlight More on the bar's own routes", () => {
    pathname = "/inbox";
    render(<BottomNav onCapture={vi.fn()} />);
    expect(screen.getByRole("button", { name: /More/ }).className).toContain(
      "text-[var(--fg-subtle)]",
    );
    expect(screen.getByRole("link", { name: "Inbox" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /More/ })).not.toHaveAttribute("aria-current");
  });

  it("names More with the open decision count, singular and plural", () => {
    useDecisionsStore.setState({ count: 1 });
    const { unmount } = render(<BottomNav onCapture={vi.fn()} />);
    expect(screen.getByRole("button", { name: "More, 1 open decision" })).toBeInTheDocument();
    unmount();

    useDecisionsStore.setState({ count: 2 });
    render(<BottomNav onCapture={vi.fn()} />);
    expect(screen.getByRole("button", { name: "More, 2 open decisions" })).toBeInTheDocument();
  });

  it("names More plainly when no decision is open", () => {
    render(<BottomNav onCapture={vi.fn()} />);
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
  });

  it("shows the accent decision pill and neutral status counts in the sheet, none on Done", async () => {
    useDecisionsStore.setState({ count: 2 });
    useStore.setState({
      tasks: [
        makeTask("w1", "waiting"),
        makeTask("w2", "waiting"),
        makeTask("s1", "someday"),
        makeTask("d1", "done"),
        makeTask("d2", "done"),
      ],
    });
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /^More/ }));
    const sheet = screen.getByRole("dialog", { name: "More" });

    const decisions = within(sheet).getByRole("link", { name: /Decisions/ });
    const pill = within(decisions).getByTestId("decisions-count");
    expect(pill).toHaveTextContent("2");
    expect(pill.className).toContain("bg-[var(--accent)]");

    const waiting = within(sheet).getByRole("link", { name: /Waiting on/ });
    expect(waiting).toHaveTextContent(/Waiting on\s*2$/);
    expect(waiting.innerHTML).not.toContain("--accent");
    const someday = within(sheet).getByRole("link", { name: /Someday/ });
    expect(someday).toHaveTextContent(/Someday\s*1$/);
    expect(someday.innerHTML).not.toContain("--accent");

    expect(within(sheet).getByRole("link", { name: "Done" })).toHaveTextContent(/^Done$/);
  });

  it("the picked link points at its view", async () => {
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /More/ }));
    const done = screen.getByRole("link", { name: "Done" });
    expect(done).toHaveAttribute("href", "/done");
    await user.click(done);
    expect(screen.queryByRole("dialog", { name: "More" })).toBeNull();
  });
});
