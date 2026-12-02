// @vitest-environment jsdom
import type { Locale } from "@/lib/i18n/config";
import { useDateCopy } from "@/lib/i18n/use-date-copy";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IntlProvider } from "../helpers/intl";

function copy(locale: Locale) {
  return renderHook(() => useDateCopy(), {
    wrapper: ({ children }) => <IntlProvider locale={locale}>{children}</IntlProvider>,
  }).result.current;
}

const now = new Date(2026, 10, 9, 12, 0, 0);

describe("useDateCopy", () => {
  it("matches the English wording of lib/utils/dates", () => {
    const en = copy("en");
    expect(en.relativeDay("2026-11-10", now)).toBe("Tomorrow");
    expect(en.relativeDay("2026-11-06", now)).toBe("3 days ago");
    expect(en.timeAgo(new Date(now.getTime() - 5 * 60_000), now)).toBe("5m ago");
    expect(en.snooze("next_week")).toBe("Next week");
  });

  it("speaks Spanish", () => {
    const es = copy("es");
    expect(es.relativeDay("2026-11-09", now)).toBe("Hoy");
    expect(es.relativeDay("2026-11-08", now)).toBe("Ayer");
    expect(es.relativeDay("2026-11-07", now)).toBe("hace 2 días");
    expect(es.relativeDay("2026-11-12", now)).toBe("jueves");
    expect(es.timeAgo(new Date(now.getTime() - 20_000), now)).toBe("justo ahora");
    expect(es.snooze("tomorrow")).toBe("Mañana");
  });

  it("counts up from just now through minutes and hours, then days", () => {
    const en = copy("en");
    const at = new Date(2026, 9, 12, 15, 0);
    expect(en.timeAgo(new Date(at.getTime() - 20_000), at)).toBe("just now");
    expect(en.timeAgo(new Date(at.getTime() - 12 * 60_000), at)).toBe("12m ago");
    expect(en.timeAgo(new Date(at.getTime() - 3 * 3_600_000), at)).toBe("3h ago");
    // Clocks that disagree never produce a negative age.
    expect(en.timeAgo(new Date(at.getTime() + 60_000), at)).toBe("just now");
    expect(en.timeAgo(new Date(2026, 9, 11, 23, 30), at)).toBe("Yesterday");
    expect(en.timeAgo(new Date(2026, 9, 8, 9, 0), at)).toBe("4 days ago");
    expect(en.timeAgo("not a date", at)).toBe("");
  });

  it("untranslated locales still format dates in their own language", () => {
    const ru = copy("ru");
    expect(ru.relativeDay("2026-11-12", now)).toBe("четверг");
  });
});
