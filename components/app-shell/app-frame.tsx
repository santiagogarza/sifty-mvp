"use client";

import { DecisionsSync } from "@/components/decisions/decisions-sync";
import { CaptureDialog } from "@/components/tasks/capture-dialog";
import { TaskDetailSheet } from "@/components/tasks/task-detail-sheet";
import { Toaster, toast } from "@/components/ui/toast";
import { STATUS_VIEWS } from "@/lib/domain/status";
import type { Lifecycle } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { useServerSync } from "@/lib/store/sync";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { BottomNav } from "./bottom-nav";
import { CommandPalette } from "./command-palette";
import { GlobalKeyboard } from "./keyboard";
import { ShortcutsSheet } from "./shortcuts-sheet";
import { Sidebar } from "./sidebar";
import { ThemeProvider } from "./theme-context";

/**
 * Top-level client frame. Owns the global overlays (capture, command,
 * task-detail) so they're reachable from anywhere via shortcut without
 * re-mounting per page.
 *
 * Detail sheet routing: the `?task=<id>` query param is the source of truth.
 * Opening a task is a shallow navigation; this keeps deep links honest and
 * makes the back button do the right thing on mobile.
 */
export function AppFrame({
  children,
  notice,
}: {
  children: React.ReactNode;
  /** Account-wide notice (failed payment) rendered above every page. */
  notice?: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <React.Suspense fallback={null}>
        <AppFrameInner notice={notice}>{children}</AppFrameInner>
      </React.Suspense>
    </ThemeProvider>
  );
}

function AppFrameInner({
  children,
  notice,
}: {
  children: React.ReactNode;
  notice?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [captureOpen, setCaptureOpen] = React.useState(false);
  const [captureLifecycle, setCaptureLifecycle] = React.useState<Lifecycle>("inbox");
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);

  // Pulls the server snapshot into the store on mount and reconciles; a
  // no-op when the user isn't authenticated (the hook handles 401s).
  const sync = useServerSync();

  // Marks the shell interactive (keyboard shortcuts attached). The e2e
  // suite waits for this before pressing keys: `networkidle` can resolve a
  // few hundred ms before React hydrates under a cold dev server.
  React.useEffect(() => {
    document.documentElement.dataset.appReady = "1";
    return () => {
      delete document.documentElement.dataset.appReady;
    };
  }, []);

  const detailTaskId = search.get("task");

  // Capture and the palette replace the cheat sheet rather than stacking a
  // second dialog on it: `?` then `c` is "show me, then do it".
  // Buttons pass `openCapture` straight to `onClick`, so the argument can be
  // a click event; anything without a lifecycle captures to the Inbox.
  const openCapture = React.useCallback((opts?: { lifecycle?: Lifecycle }) => {
    setShortcutsOpen(false);
    setCaptureLifecycle(opts?.lifecycle ?? "inbox");
    setCaptureOpen(true);
  }, []);
  const openCommand = React.useCallback(() => {
    setShortcutsOpen(false);
    setCommandOpen(true);
  }, []);
  const openShortcuts = React.useCallback(() => setShortcutsOpen(true), []);
  // `?` toggles: pressing it on the open sheet closes it again.
  const toggleShortcuts = React.useCallback(() => setShortcutsOpen((v) => !v), []);

  const openDetail = React.useCallback(
    (id: string) => {
      const params = new URLSearchParams(search.toString());
      params.set("task", id);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, search],
  );

  const closeDetail = React.useCallback(() => {
    const params = new URLSearchParams(search.toString());
    params.delete("task");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [router, pathname, search]);

  // The first server pull settling (ok or not) is what makes the local
  // store trustworthy as "the workspace"; before that an empty store is
  // just "not loaded yet", and views should not flash their empty state.
  const serverReady = sync.hydrated;
  const syncError = sync.hydrated ? sync.error : null;
  const retrySync = sync.retry;

  // Latched, not derived from the cache: once the first pull fails on an
  // empty cache, tasks captured locally must not make the views claim the
  // workspace is loaded. Only a successful pull clears it.
  const [workspaceUnknown, setWorkspaceUnknown] = React.useState(false);
  // Layout effect: set before paint, so views never flash their empty state
  // for the frame between the failed pull and the latch.
  React.useLayoutEffect(() => {
    if (!sync.hydrated) return;
    if (sync.error === null) setWorkspaceUnknown(false);
    else if (useStore.getState().tasks.length === 0) setWorkspaceUnknown(true);
  }, [sync.hydrated, sync.error]);

  // A link to a task that isn't here (deleted elsewhere, or another
  // account's) would otherwise do nothing at all. Only decide once a pull has
  // succeeded: if it failed, the task may well exist on the server. A task
  // that was open in this session and then vanished (deleted from its own
  // sheet) just closes, without the message.
  const detailTaskMissing = useStore(
    (s) => !!detailTaskId && !s.tasks.some((t) => t.id === detailTaskId),
  );
  const seenTaskRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (detailTaskId && !detailTaskMissing) seenTaskRef.current = detailTaskId;
  }, [detailTaskId, detailTaskMissing]);
  React.useEffect(() => {
    if (!detailTaskMissing) return;
    if (seenTaskRef.current === detailTaskId) {
      closeDetail();
      return;
    }
    if (!serverReady || syncError) return;
    toast("That task no longer exists.");
    closeDetail();
  }, [serverReady, syncError, detailTaskMissing, detailTaskId, closeDetail]);

  const value = React.useMemo(
    () => ({
      openDetail,
      openCapture,
      openCommand,
      serverReady,
      syncError,
      workspaceUnknown,
      retrySync,
    }),
    [openDetail, openCapture, openCommand, serverReady, syncError, workspaceUnknown, retrySync],
  );

  return (
    <FrameContext.Provider value={value}>
      <SkipLink />
      <div className="relative flex min-h-dvh">
        <Sidebar />
        {/* @container lets the board view size itself against the main pane
            (100cqw) instead of the viewport, which the sidebar offsets. */}
        <main
          id={MAIN_ID}
          tabIndex={-1}
          className="relative z-0 flex-1 flex flex-col min-w-0 pb-[80px] md:pb-0 @container focus:outline-none"
        >
          {notice}
          {children}
        </main>
      </div>
      <BottomNav onCapture={openCapture} />
      <CaptureDialog
        open={captureOpen}
        onOpenChange={setCaptureOpen}
        lifecycle={captureLifecycle}
      />
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onCapture={openCapture}
        onShortcuts={openShortcuts}
      />
      <ShortcutsSheet open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <TaskDetailSheet taskId={detailTaskId} onClose={closeDetail} />
      <GlobalKeyboard
        onCapture={openCapture}
        onCommand={openCommand}
        onShortcuts={toggleShortcuts}
      />
      <Toaster />
      <DecisionsSync />
      <SyncNotice
        error={sync.hydrated ? sync.error : null}
        rejected={sync.rejected}
        // Only task views render the Try again card; elsewhere the pill keeps Retry.
        onRetry={workspaceUnknown && isTaskView(pathname) ? undefined : sync.retry}
        unsent={sync.unsentTasks.length}
      />
    </FrameContext.Provider>
  );
}

const MAIN_ID = "main-content";
const TASK_VIEW_HREFS = ["/today", ...STATUS_VIEWS.map((v) => v.href)];

function isTaskView(pathname: string | null): boolean {
  return TASK_VIEW_HREFS.some((href) => pathname === href);
}

/**
 * First Tab stop on every app page. When the page shows a task list it
 * says "tasks" and lands on the list (where j/k/x work); otherwise (board,
 * empty or loading view, Settings) it says "content" and lands on <main>.
 * The label follows the DOM, since only the page knows whether a list
 * rendered.
 */
function SkipLink() {
  const hasList = useHasTaskList();
  return (
    <a
      href={`#${MAIN_ID}`}
      onClick={(e) => {
        const main = document.getElementById(MAIN_ID);
        if (!main) return;
        e.preventDefault();
        const list = main.querySelector<HTMLElement>('[role="listbox"]');
        (list ?? main).focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60]
      focus:rounded-[var(--radius-md)] focus:border focus:border-[var(--border-strong)]
      focus:bg-[var(--bg-elevated)] focus:px-3.5 focus:py-2 focus:text-[13px] focus:text-[var(--fg)] focus:shadow-sm"
    >
      {hasList ? "Skip to tasks" : "Skip to content"}
    </a>
  );
}

function useHasTaskList(): boolean {
  const [hasList, setHasList] = React.useState(false);
  React.useEffect(() => {
    const main = document.getElementById(MAIN_ID);
    if (!main) return;
    const check = () => setHasList(main.querySelector('[role="listbox"]') !== null);
    check();
    const observer = new MutationObserver(check);
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return hasList;
}

/**
 * One calm status pill for the two ways sync can be off: the server is
 * unreachable (transient, everything replays) or it refused a change
 * (terminal, kept on this device, retried on the next edit).
 */
export function SyncNotice({
  error,
  rejected,
  onRetry,
  unsent = 0,
}: {
  error: string | null;
  rejected: number;
  onRetry?: () => Promise<void>;
  /** Changes whose last send failed and will be retried. */
  unsent?: number;
}) {
  const [retrying, setRetrying] = React.useState(false);
  const retryRef = React.useRef<HTMLButtonElement>(null);
  const retry = async () => {
    if (retrying || !onRetry) return;
    // The pill unmounts once the pull succeeds; keep keyboard users in the
    // task list rather than dropping focus to <body>.
    const hadFocus = document.activeElement === retryRef.current;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
    if (!hadFocus) return;
    setTimeout(() => {
      if (!retryRef.current?.isConnected) {
        (
          document.querySelector<HTMLElement>('[role="listbox"]') ??
          document.querySelector<HTMLElement>("main")
        )?.focus();
      }
    }, 0);
  };
  const message =
    error || unsent > 0
      ? "Can't reach Sifty. Saved on this device."
      : rejected > 0
        ? `${rejected === 1 ? "One change" : `${rejected} changes`} couldn't sync. Kept on this device.`
        : null;
  if (!message) return null;
  return (
    <div
      role="status"
      data-testid="sync-notice"
      className="fixed bottom-[92px] md:bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-max max-w-[calc(100vw-2rem)] rounded-full border border-[var(--border)] bg-[var(--bg-elevated)]/95 backdrop-blur px-3.5 py-1.5 text-[12px] text-[var(--fg-muted)] shadow-sm"
    >
      {message}
      {error && onRetry ? (
        <button
          ref={retryRef}
          type="button"
          onClick={retry}
          aria-disabled={retrying}
          className="ml-2 font-medium text-[var(--fg)] underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] rounded-sm"
        >
          {retrying ? "Retrying…" : "Retry"}
        </button>
      ) : null}
    </div>
  );
}
interface FrameApi {
  openDetail: (id: string) => void;
  /** Opens capture; `lifecycle` files the new task there instead of the Inbox. */
  openCapture: (opts?: { lifecycle?: Lifecycle }) => void;
  openCommand: () => void;
  /** First server pull has settled (successfully or not). */
  serverReady: boolean;
  /** Why the latest settled pull failed; null when it succeeded. */
  syncError: string | null;
  /** The first pull failed on an empty cache and no pull has succeeded since. */
  workspaceUnknown: boolean;
  /** Re-runs the server pull; resolves once its result is reflected. */
  retrySync: () => Promise<void>;
}

const FrameContext = React.createContext<FrameApi | null>(null);

export function useFrame() {
  const ctx = React.useContext(FrameContext);
  if (!ctx) throw new Error("useFrame must be inside AppFrame");
  return ctx;
}

export function useOpenDetail() {
  return useFrame().openDetail;
}
