import { cn } from "@/lib/utils/cn";
import * as React from "react";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, type = "text", ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)]",
        "bg-[var(--surface)] px-3 text-[14px] text-[var(--fg)]",
        "placeholder:text-[var(--fg-subtle)]",
        "transition-colors duration-150 ease-[var(--ease-product)]",
        "focus:outline-none focus:border-[var(--border-focus)]",
        "aria-[invalid=true]:border-[var(--warn)]!",
        "disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        "w-full rounded-[var(--radius-md)] border border-[var(--border-strong)]",
        "bg-[var(--surface)] px-3 py-2 text-[14px] leading-[1.5] text-[var(--fg)]",
        "placeholder:text-[var(--fg-subtle)]",
        "transition-colors duration-150 ease-[var(--ease-product)]",
        "focus:outline-none focus:border-[var(--border-focus)]",
        "disabled:opacity-50",
        "resize-none",
        className,
      )}
      {...props}
    />
  );
});

/**
 * A bare textarea that grows to fit its text, including soft-wrapped lines,
 * so nothing hides behind an inner scrollbar. Unstyled: callers supply the look.
 */
export const AutoGrowTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function AutoGrowTextarea({ rows = 1, value, style, ...props }, forwardedRef) {
  const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const setRef = React.useCallback(
    (el: HTMLTextAreaElement | null) => {
      innerRef.current = el;
      if (typeof forwardedRef === "function") forwardedRef(el);
      else if (forwardedRef) forwardedRef.current = el;
    },
    [forwardedRef],
  );

  const fit = React.useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    // Collapsing to `auto` briefly shortens the page, and the browser clamps
    // scroll positions to fit; setting the height back does not undo that.
    const scrollers = scrollableAncestors(el).map((s) => [s, s.scrollTop] as const);
    el.style.height = "auto";
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${el.scrollHeight + border}px`;
    for (const [s, top] of scrollers) if (s.scrollTop !== top) s.scrollTop = top;
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: refit whenever the text changes
  React.useLayoutEffect(fit, [fit, value]);

  // Wrapping changes with width (rotation, sidebar, window resize).
  React.useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lastWidth = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  return (
    <textarea
      ref={setRef}
      rows={rows}
      value={value}
      style={{ overflow: "hidden", resize: "none", ...style }}
      {...props}
    />
  );
});

function scrollableAncestors(el: HTMLElement): Element[] {
  const out: Element[] = [];
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      out.push(node);
    }
  }
  const root = document.scrollingElement;
  if (root && !out.includes(root)) out.push(root);
  return out;
}
