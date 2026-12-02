import { formatterFor } from "@/lib/i18n/server";
import type { MorningPlan } from "@/lib/notifications/digest";
import { Heading, Text } from "react-email";
import { OpenAppButton, TaskRows } from "./digest-shared";
import { EmailLayout, emailCopy, styles } from "./layout";

export interface DigestMorningPlanProps {
  plan: MorningPlan;
  unsubscribeUrl: string;
  settingsUrl: string;
}

export const digestMorningPlanSubject = ({ plan }: DigestMorningPlanProps) => {
  const t = emailCopy(plan.locale);
  const due = plan.overdue.length + plan.dueToday.length;
  if (plan.overdue.length)
    return t("morningPlan.subjectOverdue", { date: plan.dateLabel, count: plan.overdue.length });
  if (due) return t("morningPlan.subjectDue", { date: plan.dateLabel, count: due });
  return t("morningPlan.subject", { date: plan.dateLabel });
};

export function DigestMorningPlan({ plan, unsubscribeUrl, settingsUrl }: DigestMorningPlanProps) {
  const { locale } = plan;
  const t = emailCopy(locale);
  const total = plan.overdue.length + plan.dueToday.length + plan.today.length + plan.focus.length;
  return (
    <EmailLayout
      preview={previewLine(plan)}
      category="notification"
      reason={t("morningPlan.reason", { url: settingsUrl })}
      unsubscribeUrl={unsubscribeUrl}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("morningPlan.heading", { name: plan.name })}</Heading>
      <Text style={styles.text}>
        {t("morningPlan.summary", { count: total, date: plan.dateLabel })}
        {plan.inboxCount > 0 ? ` ${t("morningPlan.inbox", { count: plan.inboxCount })}` : null}
      </Text>

      {plan.away ? (
        <>
          <TaskRows
            title={t("digest.sections.awayDone")}
            tasks={plan.away.done}
            showDue={false}
            locale={locale}
          />
          <TaskRows
            title={t("digest.sections.awayDrafted")}
            tasks={plan.away.drafted}
            showDue={false}
            locale={locale}
          />
          <TaskRows
            title={t("digest.sections.awayWaiting")}
            tasks={plan.away.waiting}
            showDue={false}
            locale={locale}
          />
        </>
      ) : null}

      <TaskRows title={t("digest.sections.overdue")} tasks={plan.overdue} locale={locale} />
      <TaskRows
        title={t("digest.sections.dueToday")}
        tasks={plan.dueToday}
        showDue={false}
        locale={locale}
      />
      <TaskRows title={t("digest.sections.today")} tasks={plan.today} locale={locale} />
      <TaskRows title={t("digest.sections.focus")} tasks={plan.focus} locale={locale} />

      <OpenAppButton href={`${plan.appUrl}/today`} label={t("digest.openToday")} />
    </EmailLayout>
  );
}

function previewLine(plan: MorningPlan): string {
  const t = emailCopy(plan.locale);
  const parts: string[] = [];
  if (plan.overdue.length)
    parts.push(t("morningPlan.previewOverdue", { count: plan.overdue.length }));
  if (plan.dueToday.length)
    parts.push(t("morningPlan.previewDue", { count: plan.dueToday.length }));
  if (plan.today.length) parts.push(t("morningPlan.previewToday", { count: plan.today.length }));
  if (plan.focus.length) parts.push(t("morningPlan.previewFocus", { count: plan.focus.length }));
  if (!parts.length) return t("morningPlan.previewEmpty");
  return formatterFor(plan.locale ?? "en").list(parts, { type: "unit", style: "short" });
}
