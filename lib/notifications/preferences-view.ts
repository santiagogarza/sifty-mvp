import type { Repos } from "@/lib/db/repos";
import { type ResolvedPreferences, resolvePreferences } from "./preferences";
import { isPushConfigured } from "./push";

/**
 * What Settings → Notifications shows: the resolved preferences, push
 * devices, and the last few sends. Read by `GET /api/notifications/preferences`
 * and by the page itself, so the panel renders with data on first paint.
 */
export interface PreferencesView {
  preferences: ResolvedPreferences;
  pushConfigured: boolean;
  pushSubscriptions: Array<{
    id: string;
    endpoint: string;
    userAgent: string | null;
    createdAt: string;
    lastUsedAt: string | null;
  }>;
  recentSends: Array<{
    kind: string;
    channel: string;
    periodKey: string;
    status: string;
    sentAt: string | null;
  }>;
}

export async function readPreferencesView(repos: Repos, userId: string): Promise<PreferencesView> {
  const [row, subscriptions, recent] = await Promise.all([
    repos.notificationPreferences.get(userId),
    repos.pushSubscriptions.listForUser(userId),
    repos.notificationSends.listForUser(userId, 5),
  ]);
  return {
    preferences: resolvePreferences(row),
    pushConfigured: isPushConfigured(),
    pushSubscriptions: subscriptions.map((s) => ({
      id: s.id,
      endpoint: s.endpoint,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
    })),
    recentSends: recent.map((s) => ({
      kind: s.kind,
      channel: s.channel,
      periodKey: s.periodKey,
      status: s.status,
      sentAt: s.sentAt,
    })),
  };
}
