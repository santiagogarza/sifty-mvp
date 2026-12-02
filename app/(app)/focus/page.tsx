"use client";

import { PageShell } from "@/components/app-shell/page-shell";
import { TaskView } from "@/components/tasks/task-view";
import { selectFocusTasks } from "@/lib/store/selectors";

export default function FocusPage() {
  return (
    <PageShell title="Focus">
      <TaskView
        boardColumn="active"
        title="Focus"
        description="Work you've committed to, ordered by what to do next. Change a task's priority to move it."
        selector={selectFocusTasks}
        emptyTitle="Nothing in Focus."
        emptyDescription="Move tasks here from Inbox when you're ready to commit to them."
      />
    </PageShell>
  );
}
