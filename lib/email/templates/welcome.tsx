import { Heading, Text } from "react-email";
import { ActionButton, EmailLayout, type Localized, emailCopy, styles } from "./layout";

export interface WelcomeProps extends Localized {
  name: string;
  appUrl: string;
  unsubscribeUrl: string;
}

export const welcomeSubject = ({ locale }: Localized = {}) => emailCopy(locale)("welcome.subject");

export function Welcome({ name, appUrl, unsubscribeUrl, locale }: WelcomeProps) {
  const t = emailCopy(locale);
  return (
    <EmailLayout
      preview={t("welcome.preview")}
      category="notification"
      reason={t("welcome.reason")}
      unsubscribeUrl={unsubscribeUrl}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("welcome.heading", { name })}</Heading>
      <Text style={styles.text}>{t("welcome.intro")}</Text>
      <Text style={styles.text}>
        {t.rich("welcome.tips", { b: (chunks) => <strong>{chunks}</strong> })}
      </Text>
      <ActionButton href={`${appUrl}/today`} label={t("welcome.action")} locale={locale} />
    </EmailLayout>
  );
}
