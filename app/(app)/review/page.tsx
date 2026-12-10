"use client";

import { PageShell } from "@/components/app-shell/page-shell";
import { WeeklyReview } from "@/components/review/weekly-review";
import { REVIEW_STRINGS } from "@/lib/review/strings";

export default function ReviewPage() {
  return (
    <PageShell title={REVIEW_STRINGS.page.title}>
      <WeeklyReview />
    </PageShell>
  );
}
