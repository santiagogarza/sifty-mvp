// @vitest-environment jsdom
import { AppFrame, useFrame } from "@/components/app-shell/app-frame";
import { TaskEmptyState } from "@/components/tasks/empty-state";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * T9: capture from the Waiting on / Someday empty states files into that
 * status; every other way in (the `c` key, buttons that hand `openCapture`
 * their click event) still captures to the Inbox. A draft keeps the target
 * it was typed for.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/waiting",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/store/sync", () => ({
  useServerSync: () => ({ hydrated: true, error: null, rejected: 0, unsentTasks: [] }),
  useSyncStatus: () => ({ rejected: 0, unsentTasks: [] }),
}));
vi.mock("@/lib/ai/run-triage", () => ({
  resiftTask: vi.fn(),
  watchSift: vi.fn(),
  isTriageInFlight: () => false,
}));

const PLACEHOLDER = "What do you need to do?";

/** Like the top bar and bottom nav: `openCapture` wired straight to `onClick`. */
function ClickThroughButton() {
  const { openCapture } = useFrame();
  return (
    <button type="button" onClick={openCapture as unknown as React.MouseEventHandler}>
      Top bar capture
    </button>
  );
}

function renderWaitingPage() {
  render(
    <AppFrame>
      <TaskEmptyState title="Nothing in flight." capture="waiting" />
      <ClickThroughButton />
    </AppFrame>,
  );
}

beforeAll(() => {
  // ThemeProvider reads the system scheme; jsdom has no matchMedia.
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
});

beforeEach(() => {
  useStore.setState({ hydrated: true, tasks: [], labels: [], welcomeDismissed: true });
});

afterEach(() => {
  cleanup();
});

async function closeDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("capture target through AppFrame", () => {
  it("the empty state targets Waiting on; c and a click-event call reset to the Inbox", async () => {
    const user = userEvent.setup();
    renderWaitingPage();

    await user.click(screen.getByRole("button", { name: "Capture a task" }));
    expect(
      await screen.findByRole("dialog", { name: "Capture to Waiting on" }),
    ).toBeInTheDocument();
    await closeDialog(user);

    await user.keyboard("c");
    expect(await screen.findByRole("dialog", { name: "Capture" })).toBeInTheDocument();
    await closeDialog(user);

    await user.click(screen.getByRole("button", { name: "Capture a task" }));
    await screen.findByRole("dialog", { name: "Capture to Waiting on" });
    await closeDialog(user);

    await user.click(screen.getByRole("button", { name: "Top bar capture" }));
    expect(await screen.findByRole("dialog", { name: "Capture" })).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(PLACEHOLDER), "Book flights");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(useStore.getState().tasks.map((t) => t.lifecycle)).toEqual(["inbox"]);
  });

  it("a Waiting on draft reopened with c stays a Waiting on capture", async () => {
    const user = userEvent.setup();
    renderWaitingPage();

    await user.click(screen.getByRole("button", { name: "Capture a task" }));
    await user.type(await screen.findByPlaceholderText(PLACEHOLDER), "Chase Ana for the contract");
    await closeDialog(user);

    await user.keyboard("c");
    await screen.findByRole("dialog", { name: "Capture to Waiting on" });
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue("Chase Ana for the contract");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(useStore.getState().tasks.map((t) => t.lifecycle)).toEqual(["waiting"]);

    // With the draft captured, c is a plain Inbox capture again.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.keyboard("c");
    expect(await screen.findByRole("dialog", { name: "Capture" })).toBeInTheDocument();
  });

  it("an Inbox draft reopened from the empty state stays an Inbox capture", async () => {
    const user = userEvent.setup();
    renderWaitingPage();

    await user.keyboard("c");
    await user.type(await screen.findByPlaceholderText(PLACEHOLDER), "Renew passport");
    await closeDialog(user);

    await user.click(screen.getByRole("button", { name: "Capture a task" }));
    await screen.findByRole("dialog", { name: "Capture" });
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue("Renew passport");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(useStore.getState().tasks.map((t) => t.lifecycle)).toEqual(["inbox"]);
  });
});
