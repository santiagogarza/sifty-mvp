// @vitest-environment jsdom
import { BottomNav } from "@/components/app-shell/bottom-nav";
import type { Lifecycle, Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/** T13: bottom-nav counts are neutral; only a list holding overdue work gets the accent. */

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function localDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function makeTask(id: string, lifecycle: Lifecycle, due: string | null = null): Task {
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
    due,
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
}

/** The count badge inside a bar link, found by the link's label. */
function badge(label: string): HTMLElement {
  const link = screen.getByText(label).closest("a")!;
  const el = [...link.querySelectorAll("span")].findLast((s) => /^\d+$/.test(s.textContent ?? ""));
  if (!el) throw new Error(`no badge on ${label}`);
  return el;
}

afterEach(() => {
  cleanup();
  useStore.setState({ tasks: [] });
});

describe("BottomNav badges", () => {
  it("one overdue active task turns Focus (and Today) ember; Inbox stays neutral", () => {
    useStore.setState({
      tasks: [makeTask("late", "active", localDay(-1)), makeTask("new", "inbox")],
    });
    render(<BottomNav onCapture={vi.fn()} />);
    expect(badge("Focus").className).toContain("bg-[var(--accent)]");
    expect(badge("Today").className).toContain("bg-[var(--accent)]");
    expect(badge("Inbox").className).not.toContain("bg-[var(--accent)]");
    for (const label of ["Focus", "Inbox"]) {
      expect(badge(label).className).toContain("text-num");
    }
    expect(badge("Inbox").className).toContain("bg-[var(--surface-muted)]");
  });

  it("counts with nothing overdue are all neutral", () => {
    useStore.setState({
      tasks: [makeTask("a", "active", localDay(0)), makeTask("b", "inbox", localDay(3))],
    });
    render(<BottomNav onCapture={vi.fn()} />);
    for (const label of ["Today", "Focus", "Inbox"]) {
      expect(badge(label).className).not.toContain("bg-[var(--accent)]");
    }
  });
});
