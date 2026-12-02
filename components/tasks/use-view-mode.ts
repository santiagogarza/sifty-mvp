"use client";

import { type TaskViewMode, useStore } from "@/lib/store/store";
import { useSearchParams } from "next/navigation";
import * as React from "react";

/** Per-visit override of the saved view mode, e.g. the board's link into the full Done list. */
export const VIEW_PARAM = "view";

export function parseViewParam(value: string | null | undefined): TaskViewMode | null {
  return value === "list" || value === "board" ? value : null;
}

/**
 * The view mode a task page should render: `?view=` for this visit, else the
 * saved preference. `mode` is null until the store rehydrates, when the saved
 * preference is not known yet.
 */
export function useViewMode() {
  const search = useSearchParams();
  const hydrated = useStore((s) => s.hydrated);
  const saved = useStore((s) => s.viewMode);
  const setViewMode = useStore((s) => s.setViewMode);
  const override = parseViewParam(search?.get(VIEW_PARAM));
  const mode: TaskViewMode | null = override ?? (hydrated ? saved : null);

  /** An explicit choice is saved and ends the visit's override. */
  const select = React.useCallback(
    (next: TaskViewMode) => {
      setViewMode(next);
      if (!override) return;
      const url = new URL(window.location.href);
      url.searchParams.delete(VIEW_PARAM);
      window.history.replaceState(null, "", url);
    },
    [override, setViewMode],
  );

  return { mode, override, saved, select };
}
