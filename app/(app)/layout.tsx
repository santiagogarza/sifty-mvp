import { AppFrame } from "@/components/app-shell/app-frame";
import { PaymentFailedBanner } from "@/components/billing/payment-failed-banner";
import { AdoptAccountLocale, ClearLocalePick } from "@/components/i18n/adopt-account-locale";
import { ServiceWorkerRegistrar } from "@/components/notifications/service-worker-registrar";
import { getSession } from "@/lib/auth/session";
import { paymentProblem } from "@/lib/entitlements/entitlements";
import { syncAccountLocale } from "@/lib/i18n/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Authoritative gate for the signed-in app. The middleware only checks that
 * a session cookie exists; this validates it against the session table (or
 * yields the bypass session under `SIFTY_DISABLE_AUTH=1`).
 *
 * Must be dynamic: a prerender has no cookies and would bake the redirect
 * into the static page.
 */
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    const path = (await headers()).get("x-sifty-path");
    redirect(path ? `/sign-in?next=${encodeURIComponent(path)}` : "/sign-in");
  }
  const localeSync = await syncAccountLocale(session.user);
  const problem = paymentProblem(session.entitlement, session.user.isCreator);
  return (
    <AppFrame notice={problem ? <PaymentFailedBanner problem={problem} /> : null}>
      {children}
      <ServiceWorkerRegistrar />
      {localeSync?.adopt ? <AdoptAccountLocale locale={localeSync.adopt} /> : null}
      {localeSync?.clearPick ? <ClearLocalePick key={localeSync.clearPick} /> : null}
    </AppFrame>
  );
}
