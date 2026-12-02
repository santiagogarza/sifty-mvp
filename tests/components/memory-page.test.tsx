// @vitest-environment jsdom
import MemoryPage from "@/app/(app)/memory/page";
import type { Memory } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let frame = { serverReady: false, syncError: null as string | null };
const retrySync = vi.fn(async () => {});
vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({ ...frame, retrySync, openDetail: vi.fn(), openCapture: vi.fn() }),
}));
vi.mock("@/components/app-shell/page-shell", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const memory: Memory = {
  id: "mem_1",
  text: "Mornings are for deep work.",
  kind: "preference",
  pinned: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

beforeEach(() => {
  frame = { serverReady: false, syncError: null };
  retrySync.mockClear();
  useStore.setState({ hydrated: true, memories: [] });
});
afterEach(cleanup);

describe("/memory load states", () => {
  it("shows a skeleton, not 'No memories yet', until the first pull settles", () => {
    render(<MemoryPage />);
    expect(screen.getByTestId("memory-loading")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing yet/)).toBeNull();
  });

  it("a failed pull with nothing cached shows the error block and retries", async () => {
    frame = { serverReady: true, syncError: "Failed to load workspace" };
    render(<MemoryPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your memories.");
    expect(screen.queryByText(/Nothing yet/)).toBeNull();
    expect(screen.queryByPlaceholderText(/A preference, a fact/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retrySync).toHaveBeenCalledTimes(1);
  });

  it("cached memories render right away, even while loading or after a failed pull", () => {
    useStore.setState({ memories: [memory] });
    frame = { serverReady: true, syncError: "Failed to load workspace" };
    render(<MemoryPage />);
    expect(screen.getByDisplayValue(memory.text)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("an empty workspace that loaded fine shows the empty state", () => {
    frame = { serverReady: true, syncError: null };
    render(<MemoryPage />);
    expect(screen.getByText(/Nothing yet/)).toBeInTheDocument();
  });

  it("the pin button reports its state and explains itself", () => {
    useStore.setState({ memories: [memory] });
    frame = { serverReady: true, syncError: null };
    render(<MemoryPage />);
    const pin = screen.getByRole("button", { name: "Pin" });
    expect(pin).toHaveAttribute("aria-pressed", "true");
    expect(pin).toHaveAttribute("title", expect.stringMatching(/every sift/));
  });

  it("a pinned memory says so in words, and preference is not ember", () => {
    useStore.setState({ memories: [memory] });
    frame = { serverReady: true, syncError: null };
    render(<MemoryPage />);
    expect(screen.getByText("Pinned")).toBeInTheDocument();
    expect(screen.getByText("preference").className).not.toMatch(/ember|accent/);
  });
});
