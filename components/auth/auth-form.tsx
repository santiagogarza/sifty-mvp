"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  authClient,
  authErrorMessage,
  credentialsError,
  emailError,
  validatorField,
} from "@/lib/auth/client";
import { safeNextPath } from "@/lib/auth/safe-next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { GoogleButton } from "./google-button";

interface AuthFormProps {
  mode: "sign-in" | "sign-up";
  next?: string;
  /** Hidden until GOOGLE_CLIENT_ID/SECRET exist on the server. */
  googleEnabled: boolean;
}

type Sent = { kind: "verify" | "magic"; email: string } | null;

/** The input(s) an error is about; "form" errors aren't tied to one. */
type ErrorField = "email" | "password" | "both" | "form";

const NETWORK_ERROR = "Couldn't reach Sifty. Check your connection and try again.";

export function AuthForm({ mode, next, googleEnabled }: AuthFormProps) {
  const router = useRouter();
  // Origin only matters for the same-origin comparison; the result is a path.
  const callbackURL = safeNextPath(next, "http://sifty.local");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [errorState, setErrorState] = React.useState<{
    message: string;
    field: ErrorField;
  } | null>(null);
  const error = errorState?.message ?? null;
  const setError = (message: string | null, field: ErrorField = "form") =>
    setErrorState(message === null ? null : { message, field });
  const [pending, setPending] = React.useState<"password" | "magic" | "google" | null>(null);
  const [sent, setSent] = React.useState<Sent>(null);
  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const emailInvalid = errorState?.field === "email" || errorState?.field === "both";
  const passwordInvalid = errorState?.field === "password" || errorState?.field === "both";

  React.useEffect(() => {
    if (errorState?.field === "email" || errorState?.field === "both") emailRef.current?.focus();
    else if (errorState?.field === "password") passwordRef.current?.focus();
    // The submit button is disabled while pending, so focus would otherwise fall to <body>.
    else if (errorState?.field === "form") errorRef.current?.focus();
  }, [errorState]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const invalid = credentialsError(mode, email, password);
    if (invalid) return setError(invalid.message, invalid.field);
    setPending("password");
    try {
      if (mode === "sign-up") {
        const { error } = await authClient.signUp.email({
          email,
          password,
          name: displayName.trim() || email.split("@")[0]!,
          callbackURL,
        });
        if (error) return setError(authErrorMessage(error), errorFieldFor(error));
        setSent({ kind: "verify", email });
        return;
      }
      const { error } = await authClient.signIn.email({ email, password, callbackURL });
      if (error) {
        if (error.code === "EMAIL_NOT_VERIFIED") setSent({ kind: "verify", email });
        return setError(authErrorMessage(error), errorFieldFor(error));
      }
      router.push(callbackURL);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  async function onMagicLink() {
    const invalidEmail = emailError(email);
    if (invalidEmail) return setError(invalidEmail.message, invalidEmail.field);
    setError(null);
    setPending("magic");
    try {
      const { error } = await authClient.signIn.magicLink({ email, callbackURL });
      if (error) return setError(authErrorMessage(error), errorFieldFor(error));
      setSent({ kind: "magic", email });
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(null);
    }
  }

  async function onGoogle() {
    setError(null);
    setPending("google");
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        errorCallbackURL: `/sign-in?next=${encodeURIComponent(callbackURL)}`,
      });
      if (error) {
        setError(authErrorMessage(error));
        setPending(null);
      }
      // On success the browser is navigating to Google; keep the form disabled.
    } catch {
      setError(NETWORK_ERROR);
      setPending(null);
    }
  }

  if (sent) {
    return <CheckInbox sent={sent} callbackURL={callbackURL} onBack={() => setSent(null)} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {googleEnabled ? (
        <>
          <GoogleButton onClick={onGoogle} pending={pending === "google"} />
          <Divider />
        </>
      ) : null}

      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <div>
          <label htmlFor="auth-email" className="text-[13px] text-[var(--fg-muted)]">
            Email
          </label>
          <Input
            ref={emailRef}
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={emailInvalid || undefined}
            aria-describedby={emailInvalid ? "auth-error" : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5"
            placeholder="you@example.com"
          />
        </div>
        {mode === "sign-up" ? (
          <div>
            <label htmlFor="auth-name" className="text-[13px] text-[var(--fg-muted)]">
              Display name (optional)
            </label>
            <Input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5"
              placeholder="Santi"
            />
          </div>
        ) : null}
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="auth-password" className="text-[13px] text-[var(--fg-muted)]">
              Password
            </label>
            {mode === "sign-in" ? (
              <Link
                href="/forgot-password"
                className="relative text-[12px] text-[var(--fg-muted)] after:absolute after:inset-x-0 after:-top-3 after:-bottom-[7px] hover:text-[var(--fg)]"
              >
                Forgot password?
              </Link>
            ) : null}
          </div>
          <Input
            ref={passwordRef}
            id="auth-password"
            type="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            required
            aria-invalid={passwordInvalid || undefined}
            aria-describedby={
              [
                passwordInvalid && "auth-error",
                mode === "sign-up" && !passwordInvalid && "auth-password-hint",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            minLength={mode === "sign-up" ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5"
          />
          {mode === "sign-up" ? (
            <p id="auth-password-hint" className="mt-1.5 text-[12px] text-[var(--fg-muted)]">
              At least 8 characters
            </p>
          ) : null}
        </div>
        {error ? (
          <div
            id="auth-error"
            role="alert"
            data-testid="auth-error"
            ref={errorRef}
            tabIndex={-1}
            // Focused only so screen readers land on it; it isn't a control, so no focus ring.
            className="text-[13px] text-[var(--warn)] mt-1 outline-none!"
          >
            {error}
          </div>
        ) : null}
        <Button type="submit" variant="primary" disabled={pending !== null} className="mt-2">
          {pending === "password"
            ? mode === "sign-up"
              ? "Creating account…"
              : "Signing in…"
            : mode === "sign-up"
              ? "Create account"
              : "Sign in"}
        </Button>
      </form>

      {mode === "sign-in" ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onMagicLink}
          disabled={pending !== null}
          className="self-center"
        >
          {pending === "magic" ? "Sending link…" : "Email me a sign-in link instead"}
        </Button>
      ) : null}

      {mode === "sign-up" ? <TermsNotice /> : null}
    </div>
  );
}

function TermsNotice() {
  const link = "underline underline-offset-2 hover:text-[var(--fg)]";
  return (
    <p data-testid="auth-terms" className="text-[12px] leading-[1.5] text-[var(--fg-muted)]">
      By continuing, you agree to the{" "}
      <Link href="/terms" target="_blank" rel="noopener noreferrer" className={link}>
        Terms<span className="sr-only"> (opens in a new tab)</span>
      </Link>{" "}
      and{" "}
      <Link href="/privacy" target="_blank" rel="noopener noreferrer" className={link}>
        Privacy Policy<span className="sr-only"> (opens in a new tab)</span>
      </Link>
      .
    </p>
  );
}

function CheckInbox({
  sent,
  callbackURL,
  onBack,
}: { sent: NonNullable<Sent>; callbackURL: string; onBack: () => void }) {
  const [resent, setResent] = React.useState(false);
  const [resendError, setResendError] = React.useState<string | null>(null);
  async function resend() {
    setResendError(null);
    try {
      const { error } =
        sent.kind === "verify"
          ? await authClient.sendVerificationEmail({ email: sent.email, callbackURL })
          : await authClient.signIn.magicLink({ email: sent.email, callbackURL });
      if (error) return setResendError(authErrorMessage(error));
      setResent(true);
    } catch {
      setResendError(NETWORK_ERROR);
    }
  }
  return (
    <div data-testid="auth-check-inbox">
      <h2 className="text-[16px] text-[var(--fg)]">Check your inbox</h2>
      <p className="text-[13.5px] text-[var(--fg-muted)] mt-1.5 leading-[1.5]">
        {sent.kind === "verify"
          ? `We sent a confirmation link to ${sent.email}. Open it to finish setting up your account.`
          : `We sent a one-time link to ${sent.email}. Open it soon: it signs you in, confirms your address if that was still pending, or creates your account if you don't have one yet.`}
      </p>
      {resendError ? (
        <div role="alert" className="mt-2 text-[13px] text-[var(--warn)]">
          {resendError}
        </div>
      ) : null}
      <div className="mt-4 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={resend} disabled={resent}>
          {resent ? "Sent again" : "Resend"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onBack}>
          Use a different email
        </Button>
      </div>
    </div>
  );
}

function errorFieldFor(error: { code?: string; message?: string }): ErrorField {
  switch (error.code) {
    case "INVALID_EMAIL":
      return "email";
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return "password";
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "both";
    case "VALIDATION_ERROR":
      return validatorField(error.message);
    default:
      return error.message?.startsWith("[body.") ? validatorField(error.message) : "form";
  }
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-[12px] text-[var(--fg-subtle)]">
      <div className="h-px flex-1 bg-[var(--border)]" />
      or
      <div className="h-px flex-1 bg-[var(--border)]" />
    </div>
  );
}
