"use client";

import { PageHeader } from "@/components/app-shell/page-header";
import { PageShell } from "@/components/app-shell/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { MEMORY_LIMITS } from "@/lib/domain/limits";
import type { Memory } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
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

  return (
    <PageShell title="Memory">
      <PageHeader
        eyebrow="Sifty's memory of you"
        title="What Sifty assumes"
        description="Pinned notes are included in AI context when triaging. Anything here is editable. Sifty never saves a memory on its own — you write it, or confirm what it noticed in Decisions."
      />
      {hydrated ? <MemoryList memories={memories} /> : null}
    </PageShell>
  );
}

function MemoryList({ memories }: { memories: Memory[] }) {
  const [draft, setDraft] = React.useState("");
  const addMemory = useStore((s) => s.addMemory);
  const update = useStore((s) => s.updateMemory);
  const remove = useStore((s) => s.removeMemory);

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
          aria-label="New memory"
          value={draft}
          maxLength={MEMORY_LIMITS.text}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="A preference, a fact, or a piece of context Sifty should remember…"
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
            No memories yet.
          </div>
        ) : null}
        {memories.map((m) => (
          <div
            key={m.id}
            className={cn(
              "group rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]",
              "px-3.5 py-3 flex flex-wrap items-start gap-x-3 gap-y-1 transition-colors",
              m.pinned && "border-[var(--accent)]/40",
            )}
          >
            <Brain size={14} className="text-[var(--ai)] mt-0.5 pointer-coarse:mt-3.5" />
            <MemoryText
              value={m.text}
              onChange={(text) => update(m.id, { text })}
              onBlur={() => {
                // An emptied memory is a deleted memory — don't keep a
                // blank row around (or try to sync one).
                if (!m.text.trim()) remove(m.id);
              }}
            />
            <div className="ml-auto flex items-center gap-1 shrink-0">
              <Badge
                tone={m.kind === "preference" ? "ember" : m.kind === "fact" ? "mist" : "neutral"}
              >
                {m.kind}
              </Badge>
              <button
                type="button"
                onClick={() => update(m.id, { pinned: !m.pinned })}
                className={cn(
                  "size-7 inline-flex items-center justify-center rounded-[var(--radius-sm)] pointer-coarse:size-11",
                  "text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]",
                  m.pinned && "text-[var(--accent)]",
                )}
                aria-label={m.pinned ? "Unpin" : "Pin"}
              >
                <Pin size={12} />
              </button>
              <button
                type="button"
                onClick={() => remove(m.id)}
                className="size-7 inline-flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--fg-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--warn)] pointer-coarse:size-11"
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

/**
 * Grows with its text. `rows` can't follow soft-wrapped lines, which left
 * the second line of a narrow phone row cut through the glyphs.
 */
function MemoryText({
  value,
  onChange,
  onBlur,
}: {
  value: string;
  onChange: (text: string) => void;
  onBlur: () => void;
}) {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  const fit = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: refit whenever the text changes
  React.useLayoutEffect(fit, [value, fit]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);

  return (
    <textarea
      ref={ref}
      aria-label="Memory"
      value={value}
      maxLength={MEMORY_LIMITS.text}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      className="min-w-[10rem] flex-1 bg-transparent text-[13.5px] leading-[1.5] text-[var(--fg)] focus:outline-none resize-none overflow-hidden pointer-coarse:min-h-11 pointer-coarse:py-2.5 pointer-coarse:text-[16px]"
      rows={1}
    />
  );
}
