"use client";

import { PageShell } from "@/components/app-shell/page-shell";
import { TaskView } from "@/components/tasks/task-view";
import { selectInboxTasks } from "@/lib/store/selectors";

export default function InboxPage() {
  return (
    <PageShell title="Inbox">
      <TaskView
        boardColumn="inbox"
        title="Inbox"
        description="New tasks land here. File them into Focus, Waiting on, or Someday, or leave them; Today picks out what matters."
        selector={selectInboxTasks}
        emptyTitle="Inbox zero."
        emptyDescription="Capture anything on your mind. Sifty will organize it before you next check."
      />
    </PageShell>
  );
}
