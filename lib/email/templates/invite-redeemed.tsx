import { Heading, Text } from "react-email";
import {
  ActionButton,
  EmailLayout,
  type Localized,
  emailCopy,
  formatEmailDate,
  styles,
} from "./layout";

export interface InviteRedeemedProps extends Localized {
  name: string;
  /** What the code unlocked, e.g. "Sifty Pro". */
  grant: string;
  /** Null means the grant does not expire. */
  expiresAt: string | null;
  appUrl: string;
}

export const inviteRedeemedSubject = (p: InviteRedeemedProps) =>
  emailCopy(p.locale)("inviteRedeemed.subject", { grant: p.grant });

export function InviteRedeemed({ name, grant, expiresAt, appUrl, locale }: InviteRedeemedProps) {
  const t = emailCopy(locale);
  const body = expiresAt
    ? t("inviteRedeemed.bodyUntil", {
        grant,
        date: formatEmailDate(
          expiresAt,
          { month: "long", day: "numeric", year: "numeric" },
          locale,
        ),
      })
    : t("inviteRedeemed.bodyForever", { grant });
  return (
    <EmailLayout
      preview={t("inviteRedeemed.preview", { grant })}
      category="transactional"
      reason={t("inviteRedeemed.reason")}
      locale={locale}
    >
      <Heading style={styles.heading}>{t("inviteRedeemed.heading", { grant })}</Heading>
      <Text style={styles.text}>{t("inviteRedeemed.greeting", { name })}</Text>
      <Text style={styles.text}>{body}</Text>
      <ActionButton
        href={`${appUrl}/settings/billing`}
        label={t("inviteRedeemed.action")}
        locale={locale}
      />
    </EmailLayout>
  );
}
