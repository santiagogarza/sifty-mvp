"use client";

import {
  TooltipContent,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Task } from "@/lib/domain/types";
import { cn } from "@/lib/utils/cn";
import { Sparkles, TriangleAlert } from "lucide-react";
import * as React from "react";

/** Below this, Sifty's own read of a task is flagged for a human look. */
export const LOW_CONFIDENCE = 0.6;

export type ConfidenceBand = "low" | "ok";

/**
 * Which band a sifted task falls in, or null when there is nothing to show:
 * not sifted yet, sifting failed, or an older row without a confidence.
 */
export function confidenceBand(task: Pick<Task, "aiStatus" | "confidence">): ConfidenceBand | null {
  if (task.aiStatus !== "ready") return null;
  const c = task.confidence;
  if (typeof c !== "number" || !Number.isFinite(c) || c <= 0) return null;
  return c < LOW_CONFIDENCE ? "low" : "ok";
}

export function confidencePercent(confidence: number): number {
  return Math.round(Math.max(0, Math.min(1, confidence)) * 100);
}

/**
 * "Why did Sifty file it this way?" — surfaces the model's confidence and
 * one-paragraph rationale where the triage result is read, so the user can
 * trust it (or not) without opening the rationale disclosure.
 *
 * `compact` is the list/board form: it renders only for low confidence, so
 * calm lists stay calm and the amber mark means "worth a look".
 */
export function ConfidencePill({
  task,
  compact = false,
  interactive = true,
  className,
  tabIndex,
}: {
  task: Pick<Task, "aiStatus" | "confidence" | "rationale">;
  compact?: boolean;
  /**
   * False inside a control that is itself a button (board cards): the pill
   * becomes plain text with a hover tooltip, since a focusable button there
   * is a nested interactive control. The card's sheet shows the same detail.
   */
  interactive?: boolean;
  className?: string;
  /** -1 inside list rows, so a list stays one Tab stop. */
  tabIndex?: number;
}) {
  const band = confidenceBand(task);
  if (!band) return null;
  if (compact && band !== "low") return null;

  const pct = confidencePercent(task.confidence);
  const low = band === "low";
  const label = compact ? "Unsure" : `Sifted · ${pct}%`;
  const Trigger = interactive ? "button" : "span";

  return (
    <TooltipProvider delayDuration={250}>
      <TooltipRoot>
        <TooltipTrigger asChild>
          <Trigger
            type={interactive ? "button" : undefined}
            tabIndex={tabIndex}
            data-testid="confidence-pill"
            data-band={band}
            // Compact sits inside a list row or board card, whose name is built
            // from what it shows; there the name must be the visible word alone.
            aria-label={compact ? undefined : `${label} confidence${low ? ", low" : ""}`}
            className={cn(
              // A 24px-tall box (the WCAG 2.2 target-size minimum, which
              // ignores pseudo elements) with the visible 20px pill drawn by
              // ::before; the negative margin keeps the surrounding line height.
              // The global `* { border-color }` rule skips pseudo elements, so
              // ::before names --border itself.
              "relative isolate -my-0.5 inline-flex h-6 shrink-0 items-center gap-1 px-[7px] text-[11px] leading-[18px]",
              "before:absolute before:inset-x-0 before:inset-y-0.5 before:-z-10 before:rounded-full before:border before:border-[var(--border)] before:content-['']",
              "transition-colors duration-150 ease-[var(--ease-product)] before:transition-colors before:duration-150 before:ease-[var(--ease-product)]",
              "focus-visible:outline-none! focus-visible:before:ring-2 focus-visible:before:ring-[var(--border-focus)]",
              // The AI hue (same as "Sifty asks"), not ember or rose: low
              // confidence is a nudge to look, not something urgent.
              low
                ? "text-[var(--ai-text)] before:bg-[var(--ai-soft)]/60 hover:before:bg-[var(--ai-soft)]"
                : "text-[var(--fg-subtle)] hover:text-[var(--fg-muted)] hover:before:bg-[var(--surface-hover)]",
              className,
            )}
          >
            {low ? (
              <TriangleAlert size={10} />
            ) : (
              <Sparkles size={10} className="text-[var(--ai)]" />
            )}
            <span className="text-num">{label}</span>
          </Trigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="start" className="max-w-[48ch] px-2.5 py-2">
          <div className="flex items-center gap-1.5 font-medium">
            {low ? <TriangleAlert size={11} className="shrink-0" /> : null}
            <span>Confidence: {pct}%</span>
          </div>
          {task.rationale ? (
            <p className="mt-1 font-normal leading-[1.45] opacity-85 whitespace-normal">
              {task.rationale}
            </p>
          ) : null}
        </TooltipContent>
      </TooltipRoot>
    </TooltipProvider>
  );
}
