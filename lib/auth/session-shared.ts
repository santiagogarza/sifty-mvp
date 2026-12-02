/**
 * Auth constants shared by the server and the proxy.
 *
 * These are split out from `session.ts` so the proxy can import them without
 * pulling in `next/headers` or the repo layer.
 */

const RAW_CREATOR = process.env.CREATOR_EMAIL ?? "s.gonzalez.garza@gmail.com";
export const CREATOR_EMAIL = RAW_CREATOR.toLowerCase();

export function isCreatorEmail(email: string): boolean {
  return email.toLowerCase() === CREATOR_EMAIL;
}
