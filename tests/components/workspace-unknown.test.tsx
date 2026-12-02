// @vitest-environment jsdom
import { AppFrame, useFrame } from "@/components/app-shell/app-frame";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/inbox";
let sync = { hydrated: true, authenticated: true, error: null as string | null, rejected: 0 };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/store/sync", () => ({
  useServerSync: () => ({ unsentTasks: [], ...sync, retry: vi.fn(async () => {}) }),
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

function Probe() {
  const { workspaceUnknown } = useFrame();
  return <output data-testid="probe">{String(workspaceUnknown)}</output>;
}

function renderFrame() {
  return render(
    <AppFrame>
      <Probe />
    </AppFrame>,
  );
}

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
  useStore.setState({ hydrated: true, tasks: [] });
  pathname = "/inbox";
});

afterEach(() => {
  cleanup();
});

describe("AppFrame workspaceUnknown", () => {
  it("stays set after a local capture until a pull succeeds", () => {
    sync = { ...sync, error: "Failed to load workspace" };
    const { rerender } = renderFrame();
    expect(screen.getByTestId("probe")).toHaveTextContent("true");
    // The view's error card owns retrying here; the pill doesn't repeat it.
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();

    act(() => useStore.setState({ tasks: [localTask] }));
    rerender(
      <AppFrame>
        <Probe />
      </AppFrame>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("true");

    sync = { ...sync, error: null };
    rerender(
      <AppFrame>
        <Probe />
      </AppFrame>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("false");
  });

  it("is not set when the failed pull lands on a cached workspace", () => {
    useStore.setState({ tasks: [localTask] });
    sync = { ...sync, error: "Failed to load workspace" };
    renderFrame();
    expect(screen.getByTestId("probe")).toHaveTextContent("false");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("keeps the pill's Retry on pages without the Try again card", () => {
    pathname = "/decisions";
    sync = { ...sync, error: "Failed to load workspace" };
    renderFrame();
    expect(screen.getByTestId("probe")).toHaveTextContent("true");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
