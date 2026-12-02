"use client";

import { useFrame } from "@/components/app-shell/app-frame";
import { PageShell } from "@/components/app-shell/page-shell";
import { TaskList } from "@/components/tasks/task-list";
import { TaskView } from "@/components/tasks/task-view";
import { selectDoneTasks, selectDroppedTasks } from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/utils/cn";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

export default function DonePage() {
  const t = useTranslations("tasks.views.done");
  const status = useTranslations("common.status");
  return (
    <PageShell title={status("done.label")}>
      <TaskView
        title={status("done.label")}
        description={t("description")}
        selector={selectDoneTasks}
        emptyTitle={t("emptyTitle")}
        emptyDescription={t("emptyDescription")}
      />
      <DroppedSection />
    </PageShell>
  );
}

/**
 * Dropped tasks live behind a disclosure at the end of Done — kept for
 * reference, never given a nav item of their own. Renders nothing when
 * there is nothing dropped.
 */
function DroppedSection() {
  const { openDetail } = useFrame();
  const status = useTranslations("common.status");
  const tasks = useStore((s) => s.tasks);
  const hydrated = useStore((s) => s.hydrated);
  const [expanded, setExpanded] = React.useState(false);

  const dropped = React.useMemo(() => selectDroppedTasks(tasks), [tasks]);
  if (!hydrated || dropped.length === 0) return null;

  return (
    <section className="mt-8 mb-10 pt-4 border-t border-[var(--border)]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls="dropped-tasks"
        className="flex w-full items-center justify-between text-[12.5px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
      >
        <span>
          {status("dropped.label")}{" "}
          <span className="text-num text-[11.5px] text-[var(--fg-subtle)]">{dropped.length}</span>
        </span>
        <ChevronRight
          size={13}
          className={cn(
            "transition-transform duration-200 ease-[var(--ease-product)] rtl:-scale-x-100",
            expanded && "rotate-90 rtl:-rotate-90",
          )}
        />
      </button>
      {expanded ? (
        <div id="dropped-tasks" className="mt-2">
          <TaskList tasks={dropped} onOpen={openDetail} autoFocus={false} />
        </div>
      ) : null}
    </section>
  );
}
