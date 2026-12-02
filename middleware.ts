import { demoFlagEnabled } from "@/lib/env/production-guards";
import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_HEADER,
  LOCALE_QUERY_PARAM,
  type Locale,
  matchLocale,
} from "@/lib/i18n/config";
import { enforceRateLimit } from "@/lib/ratelimit/guard";
import { AUTH_IP_POLICY } from "@/lib/ratelimit/policies";
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Middleware.
 *
 * Two responsibilities:
 *
 * 1. Rate-limit auth mutations (`POST /api/auth/*`) per client IP before
 *    any handler runs. This lives here rather than in Better Auth's own
 *    limiter so it covers every endpoint under the prefix with the same
 *    durable store the rest of the app uses. The per-email limit and the
 *    BotID check live in Better Auth hooks (`lib/auth/auth.ts`).
 * 2. Gate the signed-in app routes (`/today`, `/focus`, ...) — redirect
 *    visitors without a session cookie to `/sign-in?next=<original>`.
 *
 * 3. `?lang=xx` on any page: remember that language (cookie) and render this
 *    request in it. hreflang alternates on public pages link here.
 *
 * The gate is the optimistic check Better Auth recommends for middleware:
 * it only looks for the cookie, it does not validate it (that needs the
 * database). The authoritative check is `getSession()` in the `(app)`
 * layout, which redirects when the cookie is stale or tampered with. The
 * middleware exists so an obviously signed-out visitor never renders the
 * app shell.
 *
 * `SIFTY_DISABLE_AUTH=1` is the local-dev escape hatch — when set, the
 * middleware lets every page request through (matching the bypass in
 * `getSession()`). The auth rate limit still applies.
 */

const AUTH_API_PREFIX = "/api/auth";

// Mirrors AUTH_COOKIE_PREFIX in lib/auth/auth.ts; that module pulls in the
// database layer and cannot be imported from the edge runtime.
const COOKIE_PREFIX = "sifty";

const PROTECTED_PREFIXES = [
  "/today",
  "/focus",
  "/inbox",
  "/waiting",
  "/someday",
  "/done",
  "/decisions",
  "/memory",
  "/settings",
  "/redeem",
  "/admin",
];

const SIGN_IN_PATH = "/sign-in";

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const { pathname } = req.nextUrl;

  if (pathname === AUTH_API_PREFIX || pathname.startsWith(`${AUTH_API_PREFIX}/`)) {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      return NextResponse.next();
    }
    const limit = await enforceRateLimit(req, {
      route: "auth",
      ip: AUTH_IP_POLICY,
      message: "Too many attempts. Try again in a minute.",
    });
    return limit.ok ? NextResponse.next() : limit.response;
  }

  const locale = matchLocale(req.nextUrl.searchParams.get(LOCALE_QUERY_PARAM));
  const headers = new Headers(req.headers);
  if (locale) headers.set(LOCALE_HEADER, locale);

  if (demoFlagEnabled("SIFTY_DISABLE_AUTH")) {
    return withLocale(NextResponse.next({ request: { headers } }), locale);
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!isProtected) return withLocale(NextResponse.next({ request: { headers } }), locale);

  const cookie = getSessionCookie(req, { cookiePrefix: COOKIE_PREFIX });
  if (!cookie) return withLocale(redirectToSignIn(req), locale);

  // The `(app)` layout can't see the URL; it needs the path to build `next`
  // when the cookie turns out to be stale.
  headers.set("x-sifty-path", `${pathname}${req.nextUrl.search}`);
  return withLocale(NextResponse.next({ request: { headers } }), locale);
}

function withLocale(res: NextResponse, locale: Locale | null): NextResponse {
  if (locale) {
    res.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  return res;
}

function redirectToSignIn(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = SIGN_IN_PATH;
  // Keep the query so `/redeem?code=…` survives the round trip.
  url.search = "";
  url.searchParams.set("next", `${req.nextUrl.pathname}${req.nextUrl.search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Match all routes except:
     * - api (route handlers do their own auth)
     * - _next/static, _next/image, favicon
     * - public files (anything with a file extension)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\..*).*)",
    // Auth API, for the per-IP rate limit only.
    "/api/auth/:path*",
  ],
};
