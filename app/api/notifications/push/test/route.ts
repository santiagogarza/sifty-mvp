import { getSession } from "@/lib/auth/session";
import { getRepos } from "@/lib/db/repos";
import { appUrl } from "@/lib/email/templates";
import { errorText, requestLocale, translatorFor } from "@/lib/i18n/server";
import { isPushConfigured, sendPushToUser } from "@/lib/notifications/push";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Send a test notification to every device the signed-in user registered. */
export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session) return NextResponse.json({ error: errorText(req, "notSignedIn") }, { status: 401 });
  if (!isPushConfigured()) {
    return NextResponse.json({ error: errorText(req, "push.notConfigured") }, { status: 503 });
  }
  const t = translatorFor(requestLocale(req, session.user), "emails");
  const result = await sendPushToUser(getRepos(), session.user.id, {
    title: t("push.testTitle"),
    body: t("push.testBody"),
    url: `${appUrl()}/today`,
    tag: "sifty-test",
  });
  if (result.status === "no_subscriptions") {
    return NextResponse.json({ error: errorText(req, "push.noSubscriptions") }, { status: 404 });
  }
  if (result.status === "not_configured") {
    return NextResponse.json({ error: errorText(req, "push.unavailable") }, { status: 503 });
  }
  return NextResponse.json({ ok: result.delivered > 0, ...result });
}
