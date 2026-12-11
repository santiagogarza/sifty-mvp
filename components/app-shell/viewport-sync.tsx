"use client";

import * as React from "react";

/** Shrinking the visible height by more than this while typing means a keyboard opened. */
const KEYBOARD_MIN_PX = 120;
/** Room kept between a focused field and the edge of what's visible. */
const FIELD_MARGIN_PX = 12;

const NON_TEXT_INPUTS = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

function textEntry(el: Element | null): HTMLElement | null {
  if (!(el instanceof HTMLElement)) return null;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return el;
  if (el instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(el.type)) return el;
  return null;
}

/**
 * Mirrors the visual viewport into CSS variables on <html> so fixed overlays
 * can stay above the on-screen keyboard, flags `data-keyboard="open"` while
 * one is up, and keeps the focused field clear of the keyboard and of fixed
 * bars as it opens.
 *
 * --app-vvh     height of the visible area
 * --app-vv-top  how far the visible area is scrolled into the layout viewport
 * --app-kb      layout-viewport height hidden under the keyboard (iOS; 0 where
 *               the keyboard resizes the layout, per interactive-widget)
 */
export function ViewportSync() {
  React.useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let width = window.innerWidth;
    let restingHeight = vv?.height ?? window.innerHeight;
    // Set when a rotation happens with the keyboard up: the visible height
    // then is the keyboard's, not the resting one. The keyboard is treated as
    // still open until the visible area grows by a keyboard's worth (it
    // closed) or drops by one (a keyboard-less frame came first).
    let keyboardOnRotation = false;
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const visibleBottom = () => {
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      let obstruction = 0;
      for (const bar of document.querySelectorAll<HTMLElement>("[data-fixed-bottom]")) {
        const r = bar.getBoundingClientRect();
        if (r.height > 0 && r.top < bottom) obstruction = Math.max(obstruction, bottom - r.top);
      }
      return bottom - obstruction;
    };

    const revealFocused = () => {
      const field = textEntry(document.activeElement);
      if (!field) return;
      const r = field.getBoundingClientRect();
      let top = (vv?.offsetTop ?? 0) + FIELD_MARGIN_PX;
      let bottom = visibleBottom() - FIELD_MARGIN_PX;
      // A scrolling ancestor (a sheet body above its footer) clips the field
      // before the viewport does.
      for (let el = field.parentElement; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).overflowY === "visible") continue;
        const clip = el.getBoundingClientRect();
        top = Math.max(top, clip.top + el.clientTop + FIELD_MARGIN_PX);
        bottom = Math.min(bottom, clip.top + el.clientTop + el.clientHeight - FIELD_MARGIN_PX);
      }
      // A field taller than the space left only needs its caret end visible.
      if (r.top >= top && (r.bottom <= bottom || r.height > bottom - top)) return;
      field.scrollIntoView({ block: "center", inline: "nearest" });
    };

    const apply = () => {
      frame = 0;
      const height = vv?.height ?? window.innerHeight;
      const top = vv?.offsetTop ?? 0;
      const typing = textEntry(document.activeElement) !== null;
      if (window.innerWidth !== width) {
        // Rotation: the old resting height no longer applies.
        width = window.innerWidth;
        keyboardOnRotation = typing && root.dataset.keyboard === "open";
        restingHeight = height;
      }
      if (!typing) {
        restingHeight = height;
        keyboardOnRotation = false;
      } else if (keyboardOnRotation) {
        if (height - restingHeight > KEYBOARD_MIN_PX) {
          // The keyboard closed: the visible area is the resting height again.
          keyboardOnRotation = false;
          restingHeight = height;
        } else if (restingHeight - height > KEYBOARD_MIN_PX) {
          // The first frame after the rotation had no keyboard in it, and one
          // has opened since; the normal rule applies from here.
          keyboardOnRotation = false;
        }
      } else {
        restingHeight = Math.max(restingHeight, height);
      }
      const keyboard = typing && (keyboardOnRotation || restingHeight - height > KEYBOARD_MIN_PX);

      root.style.setProperty("--app-vvh", `${Math.round(height)}px`);
      root.style.setProperty("--app-vv-top", `${Math.round(top)}px`);
      root.style.setProperty(
        "--app-kb",
        `${Math.max(0, Math.round(window.innerHeight - height - top))}px`,
      );
      if (keyboard) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
      // The keyboard animates in; re-check once it has settled.
      clearTimeout(settle);
      settle = setTimeout(() => {
        apply();
        revealFocused();
      }, 120);
    };

    const onFocusIn = () => {
      apply();
      clearTimeout(settle);
      settle = setTimeout(revealFocused, 300);
    };

    apply();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", schedule);
      for (const name of ["--app-vvh", "--app-vv-top", "--app-kb"]) root.style.removeProperty(name);
      delete root.dataset.keyboard;
    };
  }, []);

  return null;
}
