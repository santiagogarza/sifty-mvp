import { Heading, Text } from "react-email";
import { ActionButton, EmailLayout, type Localized, emailCopy, styles } from "./layout";

export interface MagicLinkProps extends Localized {
  magicLinkUrl: string;
}

const EXPIRES_IN_MINUTES = 5;

export const magicLinkSubject = ({ locale }: Localized = {}) =>
  emailCopy(locale)("magicLink.subject");

export function MagicLink({ magicLinkUrl, locale }: MagicLinkProps) {
  const t = emailCopy(locale);
  return (
    <EmailLayout
      preview={t("magicLink.preview")}
      category="transactional"
      reason={t("magicLink.reason")}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("magicLink.heading")}</Heading>
      <Text style={styles.text}>{t("magicLink.body", { minutes: EXPIRES_IN_MINUTES })}</Text>
      <ActionButton href={magicLinkUrl} label={t("magicLink.action")} locale={locale} />
    </EmailLayout>
  );
}
