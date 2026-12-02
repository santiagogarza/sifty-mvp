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
const BAD_EMAIL = "That email doesn't look right.";

/** Email-only check shared by every auth form that asks for an address. */
export function emailError(email: string): { message: string; field: "email" } | null {
  const trimmed = email.trim();
  if (!trimmed) return { message: "Enter your email.", field: "email" };
  if (!trimmed.includes("@")) return { message: BAD_EMAIL, field: "email" };
  return null;
}

/**
 * Checks the auth forms run before calling the API, so common slips get
 * plain copy instead of the server's validator output.
 */
export function credentialsError(
  mode: "sign-in" | "sign-up",
  email: string,
  password: string,
): { message: string; field: "email" | "password" } | null {
  const invalidEmail = emailError(email);
  if (invalidEmail) return invalidEmail;
  if (mode === "sign-up" && password.length < 8) {
    return { message: "Use at least 8 characters.", field: "password" };
  }
  if (mode === "sign-in" && !password) {
    return { message: "Enter your password.", field: "password" };
  }
  return null;
}

/**
 * Better Auth's request validator reports as "[body.email] Invalid email
 * address; [body.password] ...". Email-only forms (magic link, forgot
 * password, resend) must not mention a password they never asked for.
 */
function validatorMessage(message: string | undefined): string {
  return validatorField(message) === "email" ? BAD_EMAIL : CHECK_CREDENTIALS;
}

/** Which inputs a validator message is about, so forms only mark those. */
export function validatorField(message: string | undefined): "email" | "both" {
  const fields = [...(message ?? "").matchAll(/\[body\.(\w+)\]/g)].map((m) => m[1]);
  return fields.length > 0 && fields.every((f) => f === "email") ? "email" : "both";
}

/** Human copy for the error codes the auth forms surface. */
export function authErrorMessage(error: { code?: string; message?: string } | null): string {
  switch (error?.code) {
    case "VALIDATION_ERROR":
      return validatorMessage(error.message);
    case "INVALID_EMAIL":
      return BAD_EMAIL;
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "Email or password is incorrect.";
    case "EMAIL_NOT_VERIFIED":
      return "Confirm your email first. We just sent you a fresh link.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      // Matches `maxPasswordLength` in lib/auth/auth.ts.
      return "Use 200 characters or fewer.";
    case "INVALID_TOKEN":
      return "That link has expired or was already used. Request a new one.";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "This account has no password yet. Use a sign-in link or Google, or set one via “Forgot password?”.";
    default:
      if (error?.message?.startsWith("[body.")) return validatorMessage(error.message);
      return error?.message || "Something went wrong. Try again.";
  }
}
