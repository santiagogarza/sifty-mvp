// @vitest-environment jsdom
import { AuthForm } from "@/components/auth/auth-form";
import { ForgotPasswordForm } from "@/components/auth/password-forms";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Client-side checks stop obvious slips before any auth request (finding A1). */

const signUpEmail = vi.fn();
const signInEmail = vi.fn();
const magicLink = vi.fn();
const requestPasswordReset = vi.fn();
vi.mock("@/lib/auth/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/client")>();
  return {
    ...actual,
    authClient: {
      signIn: {
        email: (...a: unknown[]) => signInEmail(...a),
        magicLink: (...a: unknown[]) => magicLink(...a),
      },
      signUp: { email: (...a: unknown[]) => signUpEmail(...a) },
      requestPasswordReset: (...a: unknown[]) => requestPasswordReset(...a),
    },
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("auth client-side checks", () => {
  it("does not call sign-up on an empty submit and shows the error", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="sign-up" googleEnabled={false} />);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByTestId("auth-error").textContent).toBe("Enter your email.");
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("checks the email before sending a magic link", async () => {
    const user = userEvent.setup();
    render(<AuthForm mode="sign-in" googleEnabled={false} />);
    const send = screen.getByRole("button", { name: "Email me a sign-in link instead" });
    await user.click(send);
    expect(screen.getByTestId("auth-error").textContent).toBe("Enter your email.");
    await user.type(screen.getByLabelText("Email"), "maya");
    await user.click(send);
    expect(screen.getByTestId("auth-error").textContent).toBe("That email doesn't look right.");
    expect(magicLink).not.toHaveBeenCalled();
  });

  it("checks the email before requesting a password reset", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText("Email"), "maya");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(screen.getByRole("alert").textContent).toBe("That email doesn't look right.");
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });
});

describe("server errors in the auth form", () => {
  it("marks only the email when the validator flags only the email", async () => {
    signUpEmail.mockResolvedValue({
      error: { code: "VALIDATION_ERROR", message: "[body.email] Invalid email address" },
    });
    const user = userEvent.setup();
    render(<AuthForm mode="sign-up" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@");
    await user.type(screen.getByLabelText("Password"), "longenough1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const alert = await screen.findByTestId("auth-error");
    expect(alert.textContent).toBe("That email doesn't look right.");
    const email = screen.getByLabelText("Email");
    const password = screen.getByLabelText("Password");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toContain("auth-error");
    expect(password.hasAttribute("aria-invalid")).toBe(false);
    expect(password.getAttribute("aria-describedby") ?? "").not.toContain("auth-error");
    expect(document.activeElement).toBe(email);
  });

  it("moves focus to the alert for form-level errors without marking fields", async () => {
    for (const error of [
      { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Try again in a minute." },
      { code: "SOMETHING_NEW" },
    ]) {
      signInEmail.mockResolvedValueOnce({ error });
      const user = userEvent.setup();
      render(<AuthForm mode="sign-in" googleEnabled={false} />);
      await user.type(screen.getByLabelText("Email"), "maya@example.com");
      await user.type(screen.getByLabelText("Password"), "whatever1");
      await user.click(screen.getByRole("button", { name: "Sign in" }));

      const alert = await screen.findByTestId("auth-error");
      expect(document.activeElement).toBe(alert);
      expect(screen.getByLabelText("Email").hasAttribute("aria-invalid")).toBe(false);
      expect(screen.getByLabelText("Password").hasAttribute("aria-invalid")).toBe(false);
      cleanup();
    }
  });

  it("shows plain copy when the request fails outright", async () => {
    signInEmail.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<AuthForm mode="sign-in" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.type(screen.getByLabelText("Password"), "whatever1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const alert = await screen.findByTestId("auth-error");
    expect(alert.textContent).toBe("Couldn't reach Sifty. Check your connection and try again.");
    expect(document.activeElement).toBe(alert);
  });

  it("shows plain copy and focuses the alert when the magic-link request fails outright", async () => {
    magicLink.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<AuthForm mode="sign-in" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.click(screen.getByRole("button", { name: /sign-in link/i }));

    const alert = await screen.findByTestId("auth-error");
    expect(alert.textContent).toBe("Couldn't reach Sifty. Check your connection and try again.");
    expect(document.activeElement).toBe(alert);
  });

  it("marks only the email when the magic-link server rejects the address", async () => {
    magicLink.mockResolvedValue({
      error: { code: "VALIDATION_ERROR", message: "[body.email] Invalid email address" },
    });
    const user = userEvent.setup();
    render(<AuthForm mode="sign-in" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.click(screen.getByRole("button", { name: /sign-in link/i }));

    await screen.findByTestId("auth-error");
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByLabelText("Password").hasAttribute("aria-invalid")).toBe(false);
  });
});
