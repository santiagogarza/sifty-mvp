import type { WeeklyReview } from "@/lib/notifications/digest";
import { Heading, Section, Text } from "react-email";
import { OpenAppButton, TaskRows, digestStyles, eyebrowStyle } from "./digest-shared";
import { EmailLayout, emailCopy, styles } from "./layout";

export interface DigestWeeklyReviewProps {
  review: WeeklyReview;
  unsubscribeUrl: string;
  settingsUrl: string;
}

export const digestWeeklyReviewSubject = ({ review }: DigestWeeklyReviewProps) =>
  emailCopy(review.locale)("weeklyReview.subject", {
    done: review.completedCount,
    upcoming: review.upcoming.length,
  });

export function DigestWeeklyReview({
  review,
  unsubscribeUrl,
  settingsUrl,
}: DigestWeeklyReviewProps) {
  const { locale } = review;
  const t = emailCopy(locale);
  const counts = {
    range: review.rangeLabel,
    done: review.completedCount,
    slipped: review.overdue.length,
  };
  return (
    <EmailLayout
      preview={t("weeklyReview.preview", {
        range: review.rangeLabel,
        done: review.completedCount,
        overdue: review.overdue.length,
        upcoming: review.upcoming.length,
      })}
      category="notification"
      reason={t("weeklyReview.reason", { url: settingsUrl })}
      unsubscribeUrl={unsubscribeUrl}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("weeklyReview.heading", { name: review.name })}</Heading>
      <Text style={styles.text}>
        {review.overdue.length
          ? t("weeklyReview.summarySlipped", counts)
          : t("weeklyReview.summary", counts)}
      </Text>

      <Section style={digestStyles.section}>
        <Text style={eyebrowStyle(locale)}>{t("weeklyReview.standing")}</Text>
        <Text style={digestStyles.stat}>
          {t("weeklyReview.counts", {
            inbox: review.inboxCount,
            focus: review.focusCount,
            waiting: review.waitingCount,
          })}
        </Text>
      </Section>

      <TaskRows
        title={t("digest.sections.finished")}
        tasks={review.completed}
        showDue={false}
        locale={locale}
      />
      <TaskRows title={t("digest.sections.slipped")} tasks={review.overdue} locale={locale} />
      <TaskRows title={t("digest.sections.upcoming")} tasks={review.upcoming} locale={locale} />

      <Text style={{ ...styles.muted, marginTop: 18 }}>{t("weeklyReview.tip")}</Text>
      <OpenAppButton href={`${review.appUrl}/inbox`} label={t("weeklyReview.action")} />
    </EmailLayout>
  );
}
