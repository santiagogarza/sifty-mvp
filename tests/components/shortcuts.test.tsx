// @vitest-environment jsdom
import { AppFrame } from "@/components/app-shell/app-frame";
import { GlobalKeyboard, globalShortcutFor } from "@/components/app-shell/keyboard";
import { SHORTCUT_GROUPS } from "@/components/app-shell/shortcuts";
import { ShortcutsSheet } from "@/components/app-shell/shortcuts-sheet";
import { useStore } from "@/lib/store/store";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** SIF-20: `?` opens the cheat sheet, except while typing. */

// AppFrame pulls in Next's router and the sync hook; stub both so the
// frame mounts in jsdom without a server.
const push = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/inbox",
  useSearchParams: () => new URLSearchParams(search),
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

afterEach(() => {
  cleanup();
});

function key(
  k: string,
  target: EventTarget | null = document.body,
  mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {},
) {
  return { key: k, metaKey: false, ctrlKey: false, altKey: false, target, ...mods };
}

describe("globalShortcutFor", () => {
  it("stays out of a keyboard drag, which reads keys from the whole document", () => {
    const card = document.createElement("div");
    card.setAttribute("aria-roledescription", "draggable");
    card.setAttribute("aria-pressed", "true");
    expect(globalShortcutFor(key("c", card))).toBeNull();
    expect(globalShortcutFor(key("?", card))).toBeNull();
    expect(globalShortcutFor(key("k", card, { metaKey: true }))).toBeNull();
    expect(globalShortcutFor(key("k", card, { ctrlKey: true }))).toBeNull();
    card.setAttribute("aria-pressed", "false");
    expect(globalShortcutFor(key("c", card))).toBe("capture");
  });

  it("maps ? to the shortcuts sheet outside fields", () => {
    expect(globalShortcutFor(key("?"))).toBe("shortcuts");
    expect(globalShortcutFor(key("c"))).toBe("capture");
    expect(globalShortcutFor(key("/"))).toBe("command");
    expect(globalShortcutFor(key("k", document.body, { metaKey: true }))).toBe("command");
  });

  it("ignores ? while typing in a textarea, input, or contenteditable", () => {
    const textarea = document.createElement("textarea");
    const input = document.createElement("input");
    const editable = document.createElement("div");
    editable.setAttribute("role", "textbox");
    expect(globalShortcutFor(key("?", textarea))).toBeNull();
    expect(globalShortcutFor(key("?", input))).toBeNull();
    expect(globalShortcutFor(key("?", editable))).toBeNull();
    // Cmd/Ctrl+K still works from a field.
    expect(globalShortcutFor(key("k", input, { ctrlKey: true }))).toBe("command");
  });

  it("ignores single keys with a modifier held", () => {
    expect(globalShortcutFor(key("?", document.body, { altKey: true }))).toBeNull();
    expect(globalShortcutFor(key("c", document.body, { ctrlKey: true }))).toBeNull();
  });

  it("ignores auto-repeat from a held key", () => {
    expect(globalShortcutFor({ ...key("?"), repeat: true })).toBeNull();
    expect(globalShortcutFor({ ...key("c"), repeat: true })).toBeNull();
    expect(globalShortcutFor({ ...key("?"), repeat: false })).toBe("shortcuts");
  });
});

describe("AppFrame overlays", () => {
  it("c from the open cheat sheet replaces it with capture instead of stacking", async () => {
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
    const user = userEvent.setup();
    render(
      <AppFrame>
        <div>page</div>
      </AppFrame>,
    );

    await user.keyboard("?");
    expect(screen.getByRole("dialog", { name: "Shortcuts" })).toBeInTheDocument();

    await user.keyboard("c");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Shortcuts" })).toBeNull());
    expect(screen.getByRole("dialog", { name: "Capture" })).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("the command palette navigates to Decisions", async () => {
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
    const user = userEvent.setup();
    render(
      <AppFrame>
        <div>page</div>
      </AppFrame>,
    );
    await user.keyboard("/");
    await user.type(screen.getByPlaceholderText("Search or run a command…"), "decis");
    await user.click(await screen.findByText("Go to Decisions"));
    expect(push).toHaveBeenCalledWith("/decisions");
  });

  it("the first Tab stop is a skip link that lands on the task list", async () => {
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
    const user = userEvent.setup();
    render(
      <AppFrame>
        <div role="listbox" aria-label="Tasks" tabIndex={-1} />
      </AppFrame>,
    );
    await user.tab();
    const skip = screen.getByRole("link", { name: "Skip to tasks" });
    expect(skip).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("listbox", { name: "Tasks" })).toHaveFocus();
  });

  it("on a page without a task list (Settings, an empty view) the skip link says content", async () => {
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
    const user = userEvent.setup();
    const { rerender } = render(
      <AppFrame>
        <h1>Settings</h1>
      </AppFrame>,
    );
    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();

    // An empty task view renders its empty state, not a listbox.
    rerender(
      <AppFrame>
        <div tabIndex={-1}>Inbox zero.</div>
      </AppFrame>,
    );
    expect(screen.getByRole("link", { name: "Skip to content" })).toBeInTheDocument();

    // The label follows the list as soon as one renders.
    rerender(
      <AppFrame>
        <div role="listbox" aria-label="Tasks" tabIndex={-1} />
      </AppFrame>,
    );
    expect(await screen.findByRole("link", { name: "Skip to tasks" })).toBeInTheDocument();
  });

  it("in board mode the skip link says content and lands on the page content", async () => {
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
    useStore.setState({ hydrated: true, viewMode: "board" });
    try {
      const user = userEvent.setup();
      render(
        <AppFrame>
          <div>board</div>
        </AppFrame>,
      );
      await user.tab();
      const skip = screen.getByRole("link", { name: "Skip to content" });
      expect(skip).toHaveFocus();
      expect(screen.queryByRole("link", { name: "Skip to tasks" })).toBeNull();
      await user.keyboard("{Enter}");
      expect(screen.getByRole("main")).toHaveFocus();
    } finally {
      useStore.setState({ viewMode: "list" });
    }
  });

  it("follows a ?view=list visit on a saved board: the list is showing, so it skips to tasks", async () => {
    useStore.setState({ hydrated: true, viewMode: "board" });
    search = "view=list";
    try {
      const user = userEvent.setup();
      render(
        <AppFrame>
          <div role="listbox" aria-label="Tasks" tabIndex={-1} />
        </AppFrame>,
      );
      await user.tab();
      expect(screen.getByRole("link", { name: "Skip to tasks" })).toHaveFocus();
    } finally {
      search = "";
      useStore.setState({ viewMode: "list" });
    }
  });
});

describe("GlobalKeyboard", () => {
  it("calls the opener on ? and leaves a textarea alone", async () => {
    const user = userEvent.setup();
    const onShortcuts = vi.fn();
    render(
      <>
        <GlobalKeyboard onCapture={vi.fn()} onCommand={vi.fn()} onShortcuts={onShortcuts} />
        <textarea aria-label="Draft" />
      </>,
    );

    await user.keyboard("?");
    expect(onShortcuts).toHaveBeenCalledTimes(1);

    const draft = screen.getByLabelText("Draft");
    await user.click(draft);
    await user.keyboard("?");
    expect(onShortcuts).toHaveBeenCalledTimes(1);
    expect(draft).toHaveValue("?");
  });
});

describe("ShortcutsSheet", () => {
  it("lists the real shortcuts, including ? itself", () => {
    render(<ShortcutsSheet open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Shortcuts" })).toBeInTheDocument();
    expect(screen.getByText("Capture a task")).toBeInTheDocument();
    expect(screen.getByText("Command palette")).toBeInTheDocument();
    expect(screen.getByText("Show or hide this sheet")).toBeInTheDocument();
    expect(screen.getByText("Complete the highlighted task (list view)")).toBeInTheDocument();
    for (const group of SHORTCUT_GROUPS) {
      for (const s of group.shortcuts) {
        expect(screen.getByText(s.description)).toBeInTheDocument();
      }
    }
  });

  it("renders alternatives with 'or' and sequences with 'then', never arrows as a sequence", () => {
    render(<ShortcutsSheet open onOpenChange={vi.fn()} />);
    const down = screen.getByText("Move down the list").closest("li")!;
    expect(down).toHaveTextContent(/↓\s*or\s*j/);
    expect(down).not.toHaveTextContent("then");
    const snooze = screen.getByText("Snooze until tomorrow").closest("li")!;
    expect(snooze).toHaveTextContent(/s\s*then\s*t/);
    // `also` lists alternatives, so several of them are each joined by "or".
    const pick = screen.getByText("Pick a suggested answer").closest("li")!;
    expect(pick).toHaveTextContent(/1\s*or\s*2\s*or\s*3\s*or\s*4/);
    expect(pick).not.toHaveTextContent("then");
  });

  it("lists Shift+click and Shift+↑/↓ as separate single chords", () => {
    render(<ShortcutsSheet open onOpenChange={vi.fn()} />);
    const click = screen.getByText("Select a range of tasks").closest("li")!;
    expect(click).toHaveTextContent(/^Select a range of tasks\s*Shift\s*click$/);
    const arrows = screen.getByText("Select a range from the keyboard").closest("li")!;
    expect(arrows).toHaveTextContent(/^Select a range from the keyboard\s*Shift\s*↑\/↓$/);
  });

  it("Escape closes it", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ShortcutsSheet open onOpenChange={onOpenChange} />);
    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
