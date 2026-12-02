/**
 * Turns whatever a failed request gave us into one plain sentence for the
 * user. Known codes get specific wording; a server message that already
 * reads like a sentence is kept; anything else (a bare code, an HTTP status,
 * an HTML error page) becomes the caller's fallback.
 */

const BY_CODE: Record<string, string> = {
  no_ai_key: "Sifty's AI isn't available right now. Try again in a minute.",
  ai_misconfigured: "Sifty's AI isn't available right now. Try again in a minute.",
  rate_limited: "That's a lot at once. Wait a moment, then try again.",
  network: "Can't reach Sifty. Check your connection and try again.",
};

export const NETWORK_ERROR = BY_CODE.network!;

/** Looks like prose a person wrote: a capital letter, words, no code-ish tokens. */
function isSentence(text: string): boolean {
  return /^[A-Z][^_{}<>]*\s[^_{}<>]*$/.test(text) && text.length <= 200;
}

export function friendlyError(
  raw: { error?: string | null; code?: string | null } | string | null | undefined,
  fallback: string,
): string {
  const body = typeof raw === "string" ? { error: raw } : (raw ?? {});
  const code = body.code ?? body.error ?? "";
  if (BY_CODE[code]) return BY_CODE[code];
  const message = body.error?.trim();
  if (message && isSentence(message) && !/\(\d{3}\)$/.test(message)) return message;
  return fallback;
}
