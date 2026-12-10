"use client";

import { PageShell } from "@/components/app-shell/page-shell";
import { DailyPlanCard } from "@/components/tasks/daily-plan-card";
import { TaskView } from "@/components/tasks/task-view";
import { buttonVariants } from "@/components/ui/button-variants";
import { REVIEW_STRINGS } from "@/lib/review/strings";
import { selectTodayTasks } from "@/lib/store/selectors";
import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";

function getTimeGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 5) return "Late one";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Late one";
}

function getDateLine(now: Date): string {
  return now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function TodayPage() {
  const [greeting, setGreeting] = React.useState<string | null>(null);
  const [dateLine, setDateLine] = React.useState<string | null>(null);

  React.useEffect(() => {
    const now = new Date();
    setGreeting(getTimeGreeting(now));
    setDateLine(getDateLine(now));
  }, []);

  return (
    <PageShell title="Today" subtitle={dateLine ?? undefined}>
      <TaskView
        eyebrow={greeting ?? undefined}
        title="What matters today"
        description="Overdue, due today, and anything Sifty believes belongs in your top of mind."
        selector={selectTodayTasks}
        emptyTitle="Nothing pressing today."
        emptyDescription="When something needs your attention, it'll show up here. Until then, enjoy the quiet."
        aboveList={<DailyPlanCard />}
      />
      {/* Phones have no sidebar and Review has no bottom-nav slot. */}
      <div className="md:hidden mt-8 mb-2 flex justify-center">
        <Link href="/review" className={buttonVariants({ variant: "link", size: "lg" })}>
          <CalendarCheck size={14} />
          {REVIEW_STRINGS.nav.todayLink}
        </Link>
      </div>
    </PageShell>
  );
}
