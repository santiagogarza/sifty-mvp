"use client";

import { magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Browser-side Better Auth client. Same origin as the app, so no baseURL.
 * Server code never imports this; it talks to `getAuth()` directly.
 */
export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [magicLinkClient()],
});

const CHECK_CREDENTIALS = "Check your email and password and try again.";

/**
 * Checks the auth forms run before calling the API, so common slips get
 * plain copy instead of the server's validator output.
 */
export function credentialsError(
  mode: "sign-in" | "sign-up",
  email: string,
  password: string,
): { message: string; field: "email" | "password" } | null {
  const trimmed = email.trim();
  if (!trimmed) return { message: "Enter your email.", field: "email" };
  if (!trimmed.includes("@")) return { message: "That email doesn't look right.", field: "email" };
  if (mode === "sign-up" && password.length < 8) {
    return { message: "Use at least 8 characters.", field: "password" };
  }
  if (mode === "sign-in" && !password) {
    return { message: "Enter your password.", field: "password" };
  }
  return null;
}

/** Human copy for the error codes the auth forms surface. */
export function authErrorMessage(error: { code?: string; message?: string } | null): string {
  switch (error?.code) {
    case "VALIDATION_ERROR":
      return CHECK_CREDENTIALS;
    case "INVALID_EMAIL":
      return "That email doesn't look right.";
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "Email or password is incorrect.";
    case "EMAIL_NOT_VERIFIED":
      return "Confirm your email first. We just sent you a fresh link.";
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 8 characters.";
    case "INVALID_TOKEN":
      return "That link has expired or was already used. Request a new one.";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "This account has no password yet. Use a sign-in link or Google, or set one via “Forgot password?”.";
    default:
      // Better Auth's request validator reports as "[body.email] Invalid email address; ...".
      if (error?.message?.startsWith("[body.")) return CHECK_CREDENTIALS;
      return error?.message || "Something went wrong. Try again.";
  }
}
