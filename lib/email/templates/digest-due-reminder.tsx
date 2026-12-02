import type { DueReminder } from "@/lib/notifications/digest";
import { Heading, Text } from "react-email";
import { OpenAppButton, TaskRows } from "./digest-shared";
import { EmailLayout, emailCopy, styles } from "./layout";

export interface DigestDueReminderProps {
  reminder: DueReminder;
  unsubscribeUrl: string;
  settingsUrl: string;
}

export const digestDueReminderSubject = ({
  reminder,
}: Pick<DigestDueReminderProps, "reminder">) => {
  const t = emailCopy(reminder.locale);
  const today = reminder.dueToday.length;
  const overdue = reminder.overdue.length;
  if (today && overdue) return t("dueReminder.subjectBoth", { today, overdue });
  if (today) return t("dueReminder.subjectToday", { count: today });
  return t("dueReminder.subjectOverdue", { count: overdue });
};

export function DigestDueReminder({
  reminder,
  unsubscribeUrl,
  settingsUrl,
}: DigestDueReminderProps) {
  const { locale } = reminder;
  const t = emailCopy(locale);
  return (
    <EmailLayout
      preview={digestDueReminderSubject({ reminder })}
      category="notification"
      reason={t("dueReminder.reason", { url: settingsUrl })}
      unsubscribeUrl={unsubscribeUrl}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("dueReminder.heading", { name: reminder.name })}</Heading>
      <Text style={styles.text}>{t("dueReminder.body")}</Text>
      <TaskRows
        title={t("digest.sections.dueToday")}
        tasks={reminder.dueToday}
        showDue={false}
        locale={locale}
      />
      <TaskRows title={t("digest.sections.overdue")} tasks={reminder.overdue} locale={locale} />
      <OpenAppButton href={`${reminder.appUrl}/today`} label={t("digest.openToday")} />
    </EmailLayout>
  );
}
