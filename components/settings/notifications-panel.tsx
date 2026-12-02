"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { NotificationPreferencesInput } from "@/lib/db/repos/types";
import { DEFAULT_PREFERENCES } from "@/lib/notifications/preferences";
import type { PreferencesView } from "@/lib/notifications/preferences-view";
import {
  PushPermissionDeniedError,
  getCurrentSubscription,
  isIOS,
  isStandalone,
  pushSupport,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/notifications/push-client";
import { cn } from "@/lib/utils/cn";
import { Bell, BellOff, Check, Mail } from "lucide-react";
import * as React from "react";

type PreferencesResponse = PreferencesView;

type SaveState = "idle" | "saving" | "saved" | "error";
type SaveSection = "channels" | "schedule";

const SAVE_ERROR = "Couldn't save that change. Try again.";
const CHANNEL_KEYS = ["emailEnabled", "pushEnabled"] as const;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const KIND_LABEL: Record<string, string> = {
  morning_plan: "Morning plan",
  due_reminder: "Due reminder",
  weekly_review: "Weekly review",
};

/**
 * Settings → Notifications.
 *
 * Changes save on their own (like Appearance and AI model); the first save
 * is explicit because it is what opts the account into digests — until the
 * row exists the cron skips the user, so the banner says so.
 */
export function NotificationsPanel({
  email,
  vapidPublicKey,
  unsubscribed,
  initialData = null,
}: {
  email: string;
  /** Null when the server has no VAPID keys: push is hidden. */
  vapidPublicKey: string | null;
  unsubscribed: string | null;
  /** Read by the page on the server; null falls back to fetching on mount. */
  initialData?: PreferencesResponse | null;
}) {
  const initial = initialData ? splitPreferences(initialData) : null;
  const [data, setData] = React.useState<PreferencesResponse | null>(initialData);
  const [prefs, setPrefs] = React.useState<NotificationPreferencesInput | null>(
    initial?.prefs ?? null,
  );
  const [saved, setSaved] = React.useState(initial?.saved ?? false);
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [loadError, setLoadError] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);
  /** Which section's heading carries the save-failure message. */
  const [saveError, setSaveError] = React.useState<SaveSection | null>(null);
  const [pushBusy, setPushBusy] = React.useState(false);
  const [pushMessage, setPushMessage] = React.useState<string | null>(null);
  const [thisDeviceSubscribed, setThisDeviceSubscribed] = React.useState(false);
  /** What the server holds; a rejected autosave rolls the controls back to it. */
  const lastSaved = React.useRef<NotificationPreferencesInput | null>(
    initial?.saved ? initial.prefs : null,
  );
  // The browser's zone, push support, and zone list differ from the
  // server's, so they wait for mount to keep the server render hydratable.
  const [mounted, setMounted] = React.useState(false);
  const detectedZone = React.useMemo(() => (mounted ? browserTimeZone() : null), [mounted]);
  const currentZone = prefs?.timezone ?? null;
  const zones = React.useMemo(
    () => (detectedZone ? timeZoneOptions(detectedZone) : currentZone ? [currentZone] : []),
    [detectedZone, currentZone],
  );
  const support = React.useMemo(() => (mounted ? pushSupport() : null), [mounted]);
  // A never-saved account holds the server's placeholder zone until mount
  // swaps in the browser's; showing it first would flash "UTC".
  const zonePending = !saved && !mounted;

  const load = React.useCallback(async () => {
    const res = await fetch("/api/notifications/preferences", { credentials: "include" });
    if (!res.ok) throw new Error("Couldn't load notification settings.");
    const json = (await res.json()) as PreferencesResponse;
    setData(json);
    const next = splitPreferences(json);
    setSaved(next.saved);
    lastSaved.current = next.saved ? next.prefs : null;
    // A fresh account gets the browser's zone pre-filled, not UTC.
    setPrefs(next.saved ? next.prefs : { ...next.prefs, timezone: browserTimeZone() });
  }, []);

  // The error notice stays mounted while retrying so keyboard focus stays on Try again.
  const tryLoad = React.useCallback(() => {
    setRetrying(true);
    load()
      .then(() => setLoadError(false))
      .catch((err) => {
        console.error("Loading notification preferences failed:", err);
        setLoadError(true);
      })
      .finally(() => setRetrying(false));
  }, [load]);

  const hasInitialData = initialData !== null;
  React.useEffect(() => {
    setMounted(true);
    if (hasInitialData) {
      setPrefs((current) =>
        current && !lastSaved.current ? { ...current, timezone: browserTimeZone() } : current,
      );
    } else {
      tryLoad();
    }
    getCurrentSubscription()
      .then((s) => setThisDeviceSubscribed(!!s))
      .catch(() => undefined);
  }, [tryLoad, hasInitialData]);

  const scheduleAlertRef = React.useRef<HTMLSpanElement>(null);
  const footerErrorRef = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (saveError !== "schedule") return;
    if (inViewport(scheduleAlertRef.current) || inViewport(footerErrorRef.current)) return;
    footerErrorRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [saveError]);

  const save = React.useCallback(async (next: NotificationPreferencesInput) => {
    setSaveState("saving");
    setSaveError(null);
    const res = await fetch("/api/notifications/preferences", {
      method: "PUT",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    }).catch((err: unknown) => err);
    if (!(res instanceof Response) || !res.ok) {
      const detail =
        res instanceof Response
          ? (((await res.json().catch(() => ({}))) as { error?: string }).error ?? res.status)
          : res;
      console.error("Saving notification preferences failed:", detail);
      setSaveState("error");
      setSaveError(saveSection(lastSaved.current, next));
      // The server kept the last good row; show that instead of the
      // rejected edit so the controls never disagree with what is stored.
      if (lastSaved.current) setPrefs(lastSaved.current);
      return false;
    }
    lastSaved.current = next;
    setSaved(true);
    setSaveState("saved");
    return true;
  }, []);

  // Autosave after the first explicit save; before that, edits only stage.
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const update = (patch: Partial<NotificationPreferencesInput>) => {
    setPrefs((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      if (saved) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => void save(next), 400);
      }
      return next;
    });
  };

  const enablePush = async () => {
    if (!prefs || !vapidPublicKey) return;
    setPushBusy(true);
    setPushMessage(null);
    try {
      const subscription = await subscribeToPush(vapidPublicKey);
      const res = await fetch("/api/notifications/push/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!res.ok) throw new Error("Couldn't register this device.");
      setThisDeviceSubscribed(true);
      const next = { ...prefs, pushEnabled: true };
      setPrefs(next);
      if (await save(next)) await load();
    } catch (err) {
      setPushMessage(
        err instanceof PushPermissionDeniedError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Couldn't turn on notifications.",
      );
    } finally {
      setPushBusy(false);
    }
  };

  const disablePush = async () => {
    if (!prefs) return;
    setPushBusy(true);
    setPushMessage(null);
    try {
      const endpoint = await unsubscribeFromPush();
      let remaining = data?.pushSubscriptions.length ?? 0;
      if (endpoint) {
        const res = await fetch("/api/notifications/push/subscribe", {
          method: "DELETE",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
        const body = (await res.json().catch(() => ({}))) as { removed?: boolean };
        if (body.removed) remaining -= 1;
      }
      setThisDeviceSubscribed(false);
      // This control is per device; the account-wide channel only goes off
      // when no other device would still receive pushes.
      if (remaining <= 0) {
        const next = { ...prefs, pushEnabled: false };
        setPrefs(next);
        if (await save(next)) await load();
      } else {
        await load();
      }
    } finally {
      setPushBusy(false);
    }
  };

  const sendTest = async () => {
    setPushBusy(true);
    setPushMessage(null);
    try {
      const res = await fetch("/api/notifications/push/test", {
        method: "POST",
        credentials: "include",
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        delivered?: number;
        removed?: number;
      };
      if (!res.ok) throw new Error(body.error ?? "Couldn't send a test.");
      setPushMessage(
        body.delivered
          ? `Sent to ${body.delivered} device${body.delivered === 1 ? "" : "s"}.`
          : "No device accepted the test — re-enable notifications on this device.",
      );
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : "Couldn't send a test.");
    } finally {
      setPushBusy(false);
    }
  };

  if (!prefs || !data) {
    if (loadError) {
      return (
        <div className="max-w-2xl">
          <Notice tone="warn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Couldn&apos;t load notification settings.</span>
              <Button
                variant="secondary"
                size="sm"
                aria-disabled={retrying || undefined}
                onClick={() => {
                  if (!retrying) tryLoad();
                }}
              >
                {retrying ? "Trying again…" : "Try again"}
              </Button>
            </div>
          </Notice>
        </div>
      );
    }
    return (
      <div className="mt-6">
        <PanelSkeleton />
      </div>
    );
  }

  const saveErrorFor = (section: SaveSection) =>
    saveError === section ? (
      <span
        ref={section === "schedule" ? scheduleAlertRef : undefined}
        role="alert"
        className="text-[12px] text-[var(--warn)]"
      >
        {SAVE_ERROR}
      </span>
    ) : null;

  const showIosHint = isIOS() && !isStandalone();
  const statusText =
    saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "Saved"
        : saved && saveState !== "error"
          ? "Changes save automatically."
          : "";

  return (
    <div className="max-w-2xl" data-testid="notifications-panel">
      {unsubscribed === "1" && !prefs.emailEnabled ? (
        <Notice tone="ok">Digest emails are off. Account and security emails still arrive.</Notice>
      ) : null}
      {unsubscribed === "invalid" ? (
        <Notice tone="warn">
          That unsubscribe link was not valid. Use the switch below instead.
        </Notice>
      ) : null}
      {!saved ? (
        <Notice tone="info">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span id={STAGED_HINT_ID}>
              Nothing is scheduled yet. Check your times and time zone, then turn on reminders.
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void save(prefs)}
              disabled={zonePending || saveState === "saving"}
              data-testid="turn-on-reminders"
            >
              <Bell size={13} />
              Turn on reminders
            </Button>
          </div>
        </Notice>
      ) : null}

      <Section
        title="Channels"
        description="Where digests go. Turn both off to pause everything."
        status={saveErrorFor("channels")}
      >
        <Row
          icon={Mail}
          title="Email"
          detail={email}
          control={
            <Switch
              checked={prefs.emailEnabled}
              onChange={(v) => update({ emailEnabled: v })}
              label="Email digests"
              staged={!saved}
            />
          }
        />
        {vapidPublicKey ? (
          <Row
            icon={prefs.pushEnabled ? Bell : BellOff}
            title="Notifications on this device"
            detail={pushDetail(support, thisDeviceSubscribed, data.pushSubscriptions.length)}
            control={
              support?.ok ? (
                thisDeviceSubscribed ? (
                  <div className="flex items-center gap-1.5">
                    <Button variant="ghost" size="sm" onClick={sendTest} disabled={pushBusy}>
                      Send a test
                    </Button>
                    <Button variant="secondary" size="sm" onClick={disablePush} disabled={pushBusy}>
                      Turn off
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={enablePush}
                    disabled={pushBusy}
                    data-testid="enable-push"
                  >
                    {pushBusy ? "Asking…" : "Turn on"}
                  </Button>
                )
              ) : null
            }
          />
        ) : (
          <Row
            icon={BellOff}
            title="Notifications"
            detail="Device notifications aren't available yet. Email still works."
          />
        )}
        {mounted && showIosHint ? (
          <p className="mt-2 text-[12.5px] leading-[1.5] text-[var(--fg-muted)]">
            On iPhone and iPad, notifications only reach installed apps: tap{" "}
            <span className="text-[var(--fg)]">Share</span> →{" "}
            <span className="text-[var(--fg)]">Add to Home Screen</span>, open Sifty from there, and
            turn notifications on in this screen (iOS 16.4 or later).
          </p>
        ) : null}
        {pushMessage ? (
          <p role="status" className="mt-2 text-[12.5px] text-[var(--fg-muted)]">
            {pushMessage}
          </p>
        ) : null}
      </Section>

      <Section
        title="Schedule"
        description="Times are in your time zone. Digests only go out when there is something to say."
        status={saveErrorFor("schedule")}
      >
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          <Field label="Time zone">
            <div className="flex items-center gap-2">
              <select
                aria-label="Time zone"
                value={zonePending ? "" : prefs.timezone}
                onChange={(e) => update({ timezone: e.target.value })}
                disabled={zonePending}
                className={selectClass}
              >
                {zonePending ? (
                  <option value="">Detecting…</option>
                ) : (
                  zones.map((z) => (
                    <option key={z} value={z}>
                      {z.replace(/_/g, " ")}
                    </option>
                  ))
                )}
              </select>
              {detectedZone && prefs.timezone !== detectedZone ? (
                <Button variant="link" size="sm" onClick={() => update({ timezone: detectedZone })}>
                  Use {detectedZone.replace(/_/g, " ")}
                </Button>
              ) : null}
            </div>
          </Field>
          <Field
            label="Morning plan"
            hint="Today, Focus, and anything due or overdue."
            control={
              <Switch
                checked={prefs.morningPlanEnabled}
                onChange={(v) => update({ morningPlanEnabled: v })}
                label="Morning plan"
                staged={!saved}
              />
            }
          >
            <HourSelect
              label="Morning plan time"
              value={prefs.morningPlanHour}
              disabled={!prefs.morningPlanEnabled}
              onChange={(h) => update({ morningPlanHour: h })}
            />
          </Field>
          <Field
            label="Due reminder"
            hint="An afternoon nudge for what is still due today or overdue."
            control={
              <Switch
                checked={prefs.dueRemindersEnabled}
                onChange={(v) => update({ dueRemindersEnabled: v })}
                label="Due reminders"
                staged={!saved}
              />
            }
          >
            <HourSelect
              label="Due reminder time"
              value={prefs.dueReminderHour}
              disabled={!prefs.dueRemindersEnabled}
              onChange={(h) => update({ dueReminderHour: h })}
            />
          </Field>
          <Field
            label="Weekly review"
            hint="What got done, what slipped, what the week holds. Sent at the morning plan time."
            control={
              <Switch
                checked={prefs.weeklyReviewEnabled}
                onChange={(v) => update({ weeklyReviewEnabled: v })}
                label="Weekly review"
                staged={!saved}
              />
            }
          >
            <select
              aria-label="Weekly review day"
              value={prefs.weeklyReviewDay}
              disabled={!prefs.weeklyReviewEnabled}
              onChange={(e) => update({ weeklyReviewDay: Number(e.target.value) })}
              className={selectClass}
            >
              {WEEKDAYS.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Quiet hours"
            hint="Anything scheduled inside this window waits until it ends."
            control={
              <Switch
                checked={prefs.quietHoursStart !== null}
                onChange={(v) =>
                  update(
                    v
                      ? { quietHoursStart: 22, quietHoursEnd: 7 }
                      : { quietHoursStart: null, quietHoursEnd: null },
                  )
                }
                label="Quiet hours"
                staged={!saved}
              />
            }
          >
            {prefs.quietHoursStart !== null && prefs.quietHoursEnd !== null ? (
              <div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]">
                <HourSelect
                  label="Quiet hours start"
                  value={prefs.quietHoursStart}
                  onChange={(h) => update({ quietHoursStart: h })}
                />
                <span>to</span>
                <HourSelect
                  label="Quiet hours end"
                  value={prefs.quietHoursEnd}
                  onChange={(h) => update({ quietHoursEnd: h })}
                />
              </div>
            ) : null}
          </Field>
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--fg-subtle)]">
          <span role="status">
            {saveError === "schedule" ? (
              // The heading alert already announces it; this repeats it beside the control for short screens.
              <span
                ref={footerErrorRef}
                aria-hidden
                className="scroll-mb-[calc(96px+env(safe-area-inset-bottom))] text-[var(--warn)] md:scroll-mb-4"
              >
                Couldn&apos;t save. Try again.
              </span>
            ) : (
              statusText
            )}
          </span>
          {saved ? (
            <Button
              variant="link"
              size="sm"
              onClick={() => update({ ...DEFAULT_PREFERENCES, timezone: prefs.timezone })}
            >
              Reset to defaults
            </Button>
          ) : null}
        </div>
      </Section>

      {data.recentSends.length > 0 ? (
        <Section title="Recent" description="The last few digests Sifty sent you.">
          <ul className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {data.recentSends.map((s) => (
              <li
                key={`${s.kind}-${s.channel}-${s.periodKey}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
              >
                <span className="text-[var(--fg)]">
                  {KIND_LABEL[s.kind] ?? s.kind}
                  <span className="text-[var(--fg-muted)]"> · {s.channel}</span>
                </span>
                <span className="text-[var(--fg-muted)]">
                  {s.periodKey} · {s.status}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

const STAGED_HINT_ID = "notifications-staged-hint";

const selectClass =
  "h-8 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-[13px] text-[var(--fg)] disabled:opacity-40";

function pushDetail(
  support: ReturnType<typeof pushSupport> | null,
  thisDevice: boolean,
  total: number,
): string {
  if (support && !support.ok) {
    switch (support.reason) {
      case "ios_not_installed":
        return "Add Sifty to your Home Screen first — see below.";
      case "insecure":
        return "Needs https.";
      default:
        return "This browser cannot receive push notifications.";
    }
  }
  if (thisDevice) {
    return total > 1
      ? `On for this device and ${total - 1} other${total - 1 === 1 ? "" : "s"}.`
      : "On for this device.";
  }
  return total > 0
    ? `Off here; on for ${total} other device${total === 1 ? "" : "s"}.`
    : "Reminders as system notifications, even when Sifty is closed.";
}

// Measures the live app chrome: the sticky top bar grows with the safe-area inset on
// installed iPhones, and the fixed bottom nav only shows below md.
function inViewport(el: HTMLElement | null): boolean {
  if (!el || typeof window === "undefined") return false;
  const rect = el.getBoundingClientRect();
  const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const nav = Array.from(document.querySelectorAll("nav")).find(
    (n) => getComputedStyle(n).position === "fixed" && n.getClientRects().length > 0,
  );
  const bottom = nav ? nav.getBoundingClientRect().top : window.innerHeight;
  return rect.top >= top && rect.bottom <= bottom;
}

/** The first save is triggered from the banner above Channels, so it reports there. */
export function saveSection(
  stored: NotificationPreferencesInput | null,
  next: NotificationPreferencesInput,
): SaveSection {
  if (!stored) return "channels";
  return CHANNEL_KEYS.some((key) => stored[key] !== next[key]) ? "channels" : "schedule";
}

function timeZoneOptions(detected: string): string[] {
  const supported =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const set = new Set<string>(["UTC", detected, ...supported]);
  return Array.from(set).sort();
}

function HourSelect({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (hour: number) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className={selectClass}
    >
      {HOURS.map((h) => (
        <option key={formatHour(h)} value={h}>
          {formatHour(h)}
        </option>
      ))}
    </select>
  );
}

export function formatHour(h: number): string {
  const suffix = h < 12 ? "AM" : "PM";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:00 ${suffix}`;
}

function Switch({
  checked,
  onChange,
  label,
  staged = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /**
   * Before the first save the choice is only staged: it stays editable, but
   * drawn grey so it never reads as an active reminder.
   */
  staged?: boolean;
}) {
  const live = checked && !staged;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={staged ? STAGED_HINT_ID : undefined}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors after:absolute after:-inset-x-[5px] after:-inset-y-[13px]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]",
        live
          ? "border-[var(--accent)] bg-[var(--accent)]"
          : "border-[var(--border-strong)] bg-[var(--surface-muted)]",
      )}
    >
      <span
        className={cn(
          "inline-flex h-4 w-4 items-center justify-center rounded-full transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-[2px]",
          staged ? "bg-[var(--fg-subtle)]" : "bg-white shadow",
        )}
      >
        {live ? <Check size={10} className="text-[var(--accent)]" /> : null}
      </span>
    </button>
  );
}

function Row({
  icon: Icon,
  title,
  detail,
  control,
}: {
  icon: typeof Mail;
  title: string;
  detail: string;
  control?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 mb-2">
      <div className="flex min-w-0 items-center gap-3">
        <Icon size={15} className="shrink-0 text-[var(--fg-muted)]" />
        <div className="min-w-0">
          <div className="text-[13.5px] text-[var(--fg)]">{title}</div>
          <div className="truncate text-[12px] text-[var(--fg-muted)]">{detail}</div>
        </div>
      </div>
      {control}
    </div>
  );
}

function Field({
  label,
  hint,
  control,
  children,
}: {
  label: string;
  hint?: string;
  control?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] text-[var(--fg)]">{label}</div>
          {hint ? <div className="text-[12px] text-[var(--fg-muted)] mt-0.5">{hint}</div> : null}
        </div>
        {control}
      </div>
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}

function Section({
  title,
  description,
  status,
  children,
}: {
  title: string;
  description?: string;
  /** Shown beside the heading, e.g. a save failure for this section. */
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <div className="text-eyebrow">{title}</div>
        {status}
      </div>
      {description ? (
        <p className="mb-3 max-w-prose text-[13px] leading-[1.5] text-[var(--fg-muted)]">
          {description}
        </p>
      ) : null}
      {children}
    </section>
  );
}

function Notice({ tone, children }: { tone: "ok" | "warn" | "info"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "warn" ? "alert" : "status"}
      className={cn(
        "mt-6 rounded-[var(--radius-md)] border px-4 py-3 text-[13px] leading-[1.5]",
        tone === "ok" && "border-[var(--done)]/40 bg-[var(--surface)] text-[var(--fg)]",
        tone === "warn" && "border-[var(--warn)]/40 bg-[var(--surface)] text-[var(--fg)]",
        tone === "info" && "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--fg)]",
      )}
    >
      {children}
    </div>
  );
}

/** Roughly the Channels and Schedule cards, so the page doesn't jump when they arrive. */
function PanelSkeleton() {
  return (
    <div className="max-w-2xl">
      <span className="sr-only">Loading notification settings…</span>
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-3 w-[60%]" />
      <Skeleton className="mt-4 h-[124px] w-full rounded-[var(--radius-md)]" />
      <Skeleton className="mt-8 h-3 w-20" />
      <Skeleton className="mt-3 h-3 w-[70%]" />
      <Skeleton className="mt-4 h-[372px] w-full rounded-[var(--radius-md)]" />
    </div>
  );
}

function splitPreferences(view: PreferencesResponse): {
  prefs: NotificationPreferencesInput;
  saved: boolean;
} {
  const { saved, updatedAt: _u, ...prefs } = view.preferences;
  return { prefs, saved };
}

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
