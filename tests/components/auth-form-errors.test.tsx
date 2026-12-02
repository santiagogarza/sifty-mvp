// @vitest-environment jsdom
import { AuthForm } from "@/components/auth/auth-form";
import { ForgotPasswordForm } from "@/components/auth/password-forms";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Client-side checks stop obvious slips before any auth request (finding A1). */

const signUpEmail = vi.fn();
const magicLink = vi.fn();
const requestPasswordReset = vi.fn();
vi.mock("@/lib/auth/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/client")>();
  return {
    ...actual,
    authClient: {
      signIn: { email: vi.fn(), magicLink: (...a: unknown[]) => magicLink(...a) },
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
