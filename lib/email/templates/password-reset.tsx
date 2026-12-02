import { Heading, Text } from "react-email";
import { ActionButton, EmailLayout, type Localized, emailCopy, styles } from "./layout";

export interface PasswordResetProps extends Localized {
  name: string;
  resetUrl: string;
}

export const passwordResetSubject = ({ locale }: Localized = {}) =>
  emailCopy(locale)("passwordReset.subject");

export function PasswordReset({ name, resetUrl, locale }: PasswordResetProps) {
  const t = emailCopy(locale);
  return (
    <EmailLayout
      preview={t("passwordReset.preview")}
      category="transactional"
      reason={t("passwordReset.reason")}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("passwordReset.heading")}</Heading>
      <Text style={styles.text}>{t("passwordReset.greeting", { name })}</Text>
      <Text style={styles.text}>{t("passwordReset.body")}</Text>
      <ActionButton href={resetUrl} label={t("passwordReset.action")} locale={locale} />
    </EmailLayout>
  );
}
