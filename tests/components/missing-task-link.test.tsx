// @vitest-environment jsdom
import { AppFrame } from "@/components/app-shell/app-frame";
import { useToastStore } from "@/components/ui/toast";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** DC22: a dead task link says so; a task deleted from its own sheet just closes. */

const replace = vi.fn();
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/today",
  useSearchParams: () => search,
}));
vi.mock("@/lib/store/sync", () => ({
  useServerSync: () => ({
    hydrated: true,
    authenticated: true,
    error: null,
    rejected: 0,
    unsentTasks: [],
    retry: vi.fn(async () => {}),
  }),
  useSyncStatus: () => ({ rejected: 0, unsentTasks: [] }),
}));
vi.mock("@/lib/ai/run-triage", () => ({
  resiftTask: vi.fn(),
  watchSift: vi.fn(),
  isTriageInFlight: () => false,
}));

const localTask: Task = {
  id: "t-local",
  sourceText: "Call the dentist",
  sourceContext: null,
  title: "Call the dentist",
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

beforeEach(() => {
  window.matchMedia ??= ((query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }) as MediaQueryList) as typeof window.matchMedia;
  replace.mockClear();
  useToastStore.setState({ toasts: [] });
});
afterEach(cleanup);

const messages = () => useToastStore.getState().toasts.map((t) => t.message);

describe("AppFrame missing task links", () => {
  it("a link to a task that isn't here says so and drops ?task=", () => {
    useStore.setState({ hydrated: true, tasks: [localTask] });
    search = new URLSearchParams("task=task_gone");
    render(<AppFrame>{null}</AppFrame>);
    expect(messages()).toContain("That task no longer exists.");
    expect(replace).toHaveBeenCalledWith("/today", { scroll: false });
  });

  it("a task deleted from its own open sheet closes without the message", () => {
    useStore.setState({ hydrated: true, tasks: [localTask] });
    search = new URLSearchParams(`task=${localTask.id}`);
    render(<AppFrame>{null}</AppFrame>);
    act(() => useStore.setState({ tasks: [] }));
    expect(messages()).not.toContain("That task no longer exists.");
    expect(replace).toHaveBeenCalledWith("/today", { scroll: false });
  });
});
