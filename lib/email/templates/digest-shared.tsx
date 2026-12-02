import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import type { DigestTask } from "@/lib/notifications/digest";
import { Link, Section, Text } from "react-email";
import { emailCopy, palette, styles } from "./layout";

/**
 * Task lists for digest emails. Each row links into the app; long lists
 * are cut with an "and N more" line so a backlog never becomes a scroll.
 */

export const MAX_ROWS = 12;

export const digestStyles = {
  section: { margin: "18px 0 0" },
  eyebrow: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    color: palette.fgMuted,
    margin: "0 0 6px",
  },
  row: { fontSize: 15, lineHeight: 1.5, color: palette.fg, margin: "0 0 6px" },
  rowLink: { color: palette.fg, textDecoration: "none" },
  meta: { fontSize: 12.5, color: palette.fgMuted },
  warn: { fontSize: 12.5, color: palette.accent, fontWeight: 600 },
  more: { fontSize: 13, color: palette.fgSubtle, margin: "4px 0 0" },
  stat: { fontSize: 14, lineHeight: 1.6, color: palette.fgMuted, margin: "0 0 4px" },
} as const;

/** Tracking and capitals only suit Latin and Cyrillic; they break Arabic joining. */
const PLAIN_EYEBROW = new Set<Locale>(["ar", "ur", "hi", "bn", "zh-CN"]);

export function eyebrowStyle(locale: Locale = DEFAULT_LOCALE) {
  return PLAIN_EYEBROW.has(locale)
    ? { ...digestStyles.eyebrow, letterSpacing: "normal", textTransform: "none" as const }
    : digestStyles.eyebrow;
}

export function TaskRows({
  title,
  tasks,
  showDue = true,
  locale,
}: {
  title: string;
  tasks: DigestTask[];
  showDue?: boolean;
  locale?: Locale;
}) {
  if (tasks.length === 0) return null;
  const copy = emailCopy(locale);
  const visible = tasks.slice(0, MAX_ROWS);
  const hidden = tasks.length - visible.length;
  return (
    <Section style={digestStyles.section}>
      <Text style={eyebrowStyle(locale)}>
        {copy("digest.sectionCount", { title, count: tasks.length })}
      </Text>
      {visible.map((task) => (
        <Text key={task.id} style={digestStyles.row}>
          <Link href={task.url} style={digestStyles.rowLink}>
            {task.title}
          </Link>
          {showDue && task.dueState === "overdue" && task.due ? (
            <span style={digestStyles.warn}>
              {" · "}
              {copy("digest.overdueSince", { date: shortDate(task.due, locale) })}
            </span>
          ) : null}
          {showDue && task.dueState === "upcoming" && task.due ? (
            <span style={digestStyles.meta}> · {shortDate(task.due, locale)}</span>
          ) : null}
          {task.nextAction ? <span style={digestStyles.meta}> — {task.nextAction}</span> : null}
        </Text>
      ))}
      {hidden > 0 ? (
        <Text style={digestStyles.more}>{copy("digest.more", { count: hidden })}</Text>
      ) : null}
    </Section>
  );
}

export function OpenAppButton({ href, label }: { href: string; label: string }) {
  return (
    <Section style={{ margin: "24px 0 4px" }}>
      <Link href={href} style={styles.button}>
        {label}
      </Link>
    </Section>
  );
}

/** "Oct 9" from a `YYYY-MM-DD` key, no zone conversion. */
export function shortDate(dateKey: string, locale: Locale = DEFAULT_LOCALE): string {
  const [y, m, d] = dateKey.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
