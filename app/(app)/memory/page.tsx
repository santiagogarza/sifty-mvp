"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageHeader } from "@/components/app-shell/page-header";
import { PageShell } from "@/components/app-shell/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AutoGrowTextarea, Textarea } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { MEMORY_LIMITS } from "@/lib/domain/limits";
import type { Memory } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { deleteMemoryWithUndo } from "@/lib/store/undoable-delete";
import { cn } from "@/lib/utils/cn";
import { Brain, Pin, Plus, Trash2 } from "lucide-react";
import * as React from "react";

/**
 * Memory & Preferences page.
 *
 * The user must always be able to see and correct what Sifty believes about
 * them. Memory is short, editable, and pinnable. Pinned memories are the
 * ones the AI may include in triage context.
 */
export default function MemoryPage() {
  const memories = useStore((s) => s.memories);
  const hydrated = useStore((s) => s.hydrated);
  const { serverReady, syncError, retrySync } = useFrame();
  // Cached memories render at once; an empty cache only means "none" once
  // the server has answered, and a failed answer is not "none" at all.
  const loading = !hydrated || (memories.length === 0 && !serverReady);
  const loadFailed = !loading && memories.length === 0 && syncError !== null;

  return (
    <PageShell title="Memory">
      <PageHeader
        eyebrow="Sifty's memory of you"
        title="What Sifty assumes"
        description="Pinned notes go into every sift. Edit anything; Sifty never saves a memory without you."
      />
      {loading ? (
        <MemoryListSkeleton />
      ) : loadFailed ? (
        <LoadError
          testId="memory-load-error"
          title="Couldn't load your memories."
          reassurance="Nothing was deleted."
          error={syncError}
          onRetry={retrySync}
        />
      ) : (
        <MemoryList memories={memories} />
      )}
    </PageShell>
  );
}

function MemoryListSkeleton() {
  return (
    <div className="flex flex-col gap-2" data-testid="memory-loading" aria-hidden>
      {["w-[70%]", "w-[50%]"].map((width) => (
        <div
          key={width}
          className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3.5 flex items-center gap-3"
        >
          <Skeleton className="size-3.5 rounded-full" />
          <Skeleton className={`h-3.5 ${width}`} />
        </div>
      ))}
    </div>
  );
}

function MemoryList({ memories }: { memories: Memory[] }) {
  const [draft, setDraft] = React.useState("");
  const addMemory = useStore((s) => s.addMemory);
  const update = useStore((s) => s.updateMemory);
  const textBeforeEdit = React.useRef(new Map<string, string>());

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    addMemory({ text });
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="surface-card p-3">
        <Textarea
          value={draft}
          maxLength={MEMORY_LIMITS.text}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="A preference, a fact, or a piece of context Sifty should remember…"
          aria-label="New memory"
          className="bg-transparent border-transparent text-[14px]"
          rows={2}
        />
        <div className="flex items-center justify-end mt-2">
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.trim()}>
            <Plus size={13} /> Add memory
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {memories.length === 0 ? (
          <div className="text-[13px] text-[var(--fg-subtle)] py-6 text-center">
            Nothing yet. Try something like “Mornings are for deep work.”
          </div>
        ) : null}
        {memories.map((m) => (
          <div
            key={m.id}
            className={cn(
              "group rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]",
              "px-3.5 py-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3 transition-colors",
            )}
          >
            <div className="flex flex-1 min-w-0 items-start gap-3">
              <Brain size={14} className="text-[var(--ai)] mt-[3px] shrink-0" />
              <AutoGrowTextarea
                aria-label="Memory"
                value={m.text}
                maxLength={MEMORY_LIMITS.text}
                onFocus={() => textBeforeEdit.current.set(m.id, m.text)}
                onChange={(e) => update(m.id, { text: e.target.value })}
                onBlur={() => {
                  // An emptied memory is a deleted memory — don't keep a
                  // blank row around (or try to sync one). Undo brings back
                  // the text it had before this edit.
                  const before = textBeforeEdit.current.get(m.id);
                  textBeforeEdit.current.delete(m.id);
                  if (!m.text.trim()) {
                    deleteMemoryWithUndo(m.id, before?.trim() ? { ...m, text: before } : undefined);
                  }
                }}
                className="flex-1 min-w-0 bg-transparent text-[13.5px] leading-[1.5] text-[var(--fg)] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-1 shrink-0 -mb-1 sm:mb-0">
              {m.pinned ? (
                <span className="mr-1 text-[11.5px] text-[var(--fg-muted)]">Pinned</span>
              ) : null}
              <Badge tone={m.kind === "fact" ? "mist" : "neutral"}>{m.kind}</Badge>
              <button
                type="button"
                onClick={() => update(m.id, { pinned: !m.pinned })}
                className={cn(
                  "size-7 inline-flex items-center justify-center rounded-[var(--radius-sm)]",
                  "text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                  m.pinned && "text-[var(--fg)]",
                )}
                aria-label="Pin"
                aria-pressed={m.pinned}
                title={
                  m.pinned
                    ? "Pinned: Sifty uses it in every sift"
                    : "Pin: Sifty uses it in every sift"
                }
              >
                <Pin size={12} />
              </button>
              <button
                type="button"
                onClick={() => deleteMemoryWithUndo(m.id)}
                className="size-7 inline-flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--warn)]"
                aria-label="Delete memory"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
