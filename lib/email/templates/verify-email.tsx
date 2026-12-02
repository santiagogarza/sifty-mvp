import { Heading, Text } from "react-email";
import { ActionButton, EmailLayout, type Localized, emailCopy, styles } from "./layout";

export interface VerifyEmailProps extends Localized {
  name: string;
  verifyUrl: string;
}

export const verifyEmailSubject = ({ locale }: Localized = {}) =>
  emailCopy(locale)("verifyEmail.subject");

export function VerifyEmail({ name, verifyUrl, locale }: VerifyEmailProps) {
  const t = emailCopy(locale);
  return (
    <EmailLayout
      preview={t("verifyEmail.preview")}
      category="transactional"
      reason={t("verifyEmail.reason")}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("verifyEmail.heading")}</Heading>
      <Text style={styles.text}>{t("verifyEmail.greeting", { name })}</Text>
      <Text style={styles.text}>{t("verifyEmail.body")}</Text>
      <ActionButton href={verifyUrl} label={t("verifyEmail.action")} locale={locale} />
    </EmailLayout>
  );
}
