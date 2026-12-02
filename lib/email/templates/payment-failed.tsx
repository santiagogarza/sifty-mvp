import { Heading, Text } from "react-email";
import {
  ActionButton,
  EmailLayout,
  type Localized,
  emailCopy,
  formatEmailDate,
  styles,
} from "./layout";

export interface PaymentFailedProps extends Localized {
  name: string;
  /** Formatted amount, e.g. "$10.00". */
  amount: string;
  /** When access is downgraded if the payment keeps failing; null if unknown. */
  retryUntil: string | null;
  /**
   * Pro is already off: the grace period ran out (or never opened) and the
   * account is on the free plan until a payment goes through. Changes the
   * copy from "nothing changes yet" to "Pro is paused".
   */
  accessPaused?: boolean;
  /** Stripe Customer Portal entry point. */
  billingUrl: string;
}

export const paymentFailedSubject = ({ accessPaused, locale }: PaymentFailedProps) =>
  emailCopy(locale)(accessPaused ? "paymentFailed.subjectPaused" : "paymentFailed.subject");

export function PaymentFailed({
  name,
  amount,
  retryUntil,
  accessPaused = false,
  billingUrl,
  locale,
}: PaymentFailedProps) {
  const t = emailCopy(locale);
  const deadline = retryUntil
    ? formatEmailDate(retryUntil, { month: "long", day: "numeric" }, locale)
    : null;
  if (accessPaused) {
    return (
      <EmailLayout
        preview={t("paymentFailed.previewPaused", { amount })}
        category="transactional"
        reason={t("paymentFailed.reason")}
        locale={locale}
      >
        <Heading style={styles.heading}>{t("paymentFailed.headingPaused")}</Heading>
        <Text style={styles.text}>{t("paymentFailed.greeting", { name })}</Text>
        <Text style={styles.text}>{t("paymentFailed.bodyPaused", { amount })}</Text>
        <Text style={styles.text}>{t("paymentFailed.resumePaused")}</Text>
        <ActionButton href={billingUrl} label={t("paymentFailed.action")} locale={locale} />
      </EmailLayout>
    );
  }
  return (
    <EmailLayout
      preview={t("paymentFailed.preview", { amount })}
      category="transactional"
      reason={t("paymentFailed.reason")}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("paymentFailed.heading")}</Heading>
      <Text style={styles.text}>{t("paymentFailed.greeting", { name })}</Text>
      <Text style={styles.text}>{t("paymentFailed.body", { amount })}</Text>
      <Text style={styles.text}>
        {deadline ? t("paymentFailed.deadline", { date: deadline }) : t("paymentFailed.noDeadline")}
      </Text>
      <ActionButton href={billingUrl} label={t("paymentFailed.action")} locale={locale} />
    </EmailLayout>
  );
}
