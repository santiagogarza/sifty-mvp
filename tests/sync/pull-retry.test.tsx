// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ClientHandle, bootClient } from "./client-harness";

// The routes the harness loads pull in the Workflow runtime, which does not
// load under jsdom; stub its seams as `client-sync.test.ts` does.
vi.mock("@/lib/ai/sift/enqueue", () => ({
  enqueueSift: async ({ task }: { task: { id: string } }) => ({ ok: true, task }),
  wantsSift: () => false,
}));
vi.mock("@/lib/workflows/dispatch", () => ({
  resumeWorkflowHook: async () => ({ ok: false, reason: "not_found" }),
  startWorkflow: async () => ({ runId: "wrun_pull_test" }),
  waitForRun: async () => ({ status: "pending" }),
  setWorkflowClientForTesting: () => {},
}));
vi.mock("@/lib/ai/memory/edit-trigger", () => ({
  editTouchesSignalField: () => false,
  maybeExtractFromEdit: async () => ({ started: false, reason: "stubbed" }),
}));

/**
 * The mount pull must end: a hung request times out into the error state,
 * and a failed pull retries on its own when the network or the tab comes
 * back (findings T5 and T6 in the task-views review).
 */

const PULL_PATHS = ["/api/auth/me", "/api/tasks", "/api/labels", "/api/memories"];

function pullGets(client: ClientHandle, path = "/api/tasks") {
  return client.calls.filter((c) => c.method === "GET" && c.path === path).length;
}

function failTasks(client: ClientHandle) {
  return client.intercept((method, path) =>
    method === "GET" && path === "/api/tasks"
      ? new Response(JSON.stringify({ error: "down" }), { status: 500 })
      : null,
  );
}

let deadlines: Array<{ fire: () => void; cleared: boolean }>;

beforeEach(async () => {
  window.localStorage.clear();
  deadlines = [];
  const { PULL_TIMEOUT_MS } = await import("@/lib/store/sync");
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  const ids = new Map<unknown, (typeof deadlines)[number]>();
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((
    fn: () => void,
    ms?: number,
    ...rest: unknown[]
  ) => {
    if (ms !== PULL_TIMEOUT_MS) return realSet(fn, ms, ...rest);
    const deadline = { fire: fn, cleared: false };
    const id = Symbol("pull-deadline");
    ids.set(id, deadline);
    deadlines.push(deadline);
    return id;
  }) as unknown as typeof setTimeout);
  vi.spyOn(globalThis, "clearTimeout").mockImplementation(((id?: unknown) => {
    const deadline = ids.get(id);
    if (deadline) deadline.cleared = true;
    else realClear(id as Parameters<typeof clearTimeout>[0]);
  }) as typeof clearTimeout);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("pull timeout", () => {
  it("bounds the session check and every data GET", async () => {
    const client = await bootClient();
    const { sync } = client;
    const { result } = renderHook(() => sync.useServerSync());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.error).toBeNull();
    expect(deadlines).toHaveLength(PULL_PATHS.length);
    expect(sync.PULL_TIMEOUT_MS).toBe(10_000);
  });

  it("stops the deadline once headers arrive, so a slow body can finish", async () => {
    const client = await bootClient();
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(deadlines.every((d) => d.cleared)).toBe(true);
  });

  it("turns a hung request into the error state when it times out", async () => {
    const client = await bootClient();
    client.intercept((method, path) =>
      method === "GET" && path === "/api/tasks" ? new Promise<Response>(() => {}) : null,
    );
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(deadlines).toHaveLength(PULL_PATHS.length));
    expect(result.current.hydrated).toBe(false);

    act(() => {
      for (const d of deadlines) if (!d.cleared) d.fire();
    });
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.error).not.toBeNull();
  });
});

describe("retry after a failed pull", () => {
  it("re-pulls when the browser comes back online", async () => {
    const client = await bootClient();
    const restore = failTasks(client);
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(result.current.error).not.toBeNull());

    restore();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(result.current.error).toBeNull());
    expect(pullGets(client)).toBe(2);
  });

  it("re-pulls when the tab becomes visible again", async () => {
    const client = await bootClient();
    const restore = failTasks(client);
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(result.current.error).not.toBeNull());

    restore();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(result.current.error).toBeNull());
    expect(pullGets(client)).toBe(2);
  });

  it("re-pulls on demand through retry()", async () => {
    const client = await bootClient();
    const restore = failTasks(client);
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(result.current.error).not.toBeNull());

    restore();
    await act(() => result.current.retry());
    expect(result.current.error).toBeNull();
  });

  it("does not re-pull on these events once the pull has succeeded", async () => {
    const client = await bootClient();
    const { result } = renderHook(() => client.sync.useServerSync());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.error).toBeNull();

    act(() => {
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(pullGets(client)).toBe(1);
  });
});
