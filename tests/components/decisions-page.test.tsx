// @vitest-environment jsdom
import DecisionsPage from "@/app/(app)/decisions/page";
import { useDecisionsStore } from "@/lib/decisions/client";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/app-shell/app-frame", () => ({
  useFrame: () => ({
    openDetail: vi.fn(),
    openCapture: vi.fn(),
    openCommand: vi.fn(),
    serverReady: true,
  }),
}));
vi.mock("@/components/app-shell/page-shell", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/decisions",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/ai/run-triage", () => ({ watchSift: vi.fn() }));

const empty = { decisions: [], tasks: [], count: 0 };
const fetchMock = vi.fn();

beforeEach(() => {
  useDecisionsStore.setState({
    decisions: [],
    tasks: {},
    count: 0,
    loaded: false,
    everLoaded: false,
    error: null,
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

const fail = () => Promise.resolve(new Response("{}", { status: 500 }));
const ok = () => Promise.resolve(new Response(JSON.stringify(empty), { status: 200 }));

describe("/decisions load states", () => {
  it("a failed first load shows the error block, not the empty inbox, and Try again recovers", async () => {
    fetchMock.mockImplementationOnce(fail);
    render(<DecisionsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load your decisions.");
    expect(screen.queryByTestId("decisions-empty")).toBeNull();
    expect(screen.queryByText(/decisions 500/)).toBeNull();

    fetchMock.mockImplementationOnce(ok);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("decisions-empty")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed refresh after a good load keeps the inbox and says it is stale", async () => {
    fetchMock.mockImplementationOnce(ok);
    render(<DecisionsPage />);
    expect(await screen.findByTestId("decisions-empty")).toBeInTheDocument();

    fetchMock.mockImplementationOnce(fail);
    await useDecisionsStore.getState().refresh();

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Couldn't refresh."));
    expect(screen.getByTestId("decisions-empty")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
