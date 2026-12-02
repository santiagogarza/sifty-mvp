// @vitest-environment jsdom
import { AuthForm } from "@/components/auth/auth-form";
import { RedeemInviteForm } from "@/components/billing/redeem-invite-form";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Form errors are tied to their inputs and move focus there (finding A4). */

const signInEmail = vi.fn();
const signUpEmail = vi.fn();
vi.mock("@/lib/auth/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/client")>();
  return {
    ...actual,
    authClient: {
      signIn: { email: (...a: unknown[]) => signInEmail(...a), magicLink: vi.fn() },
      signUp: { email: (...a: unknown[]) => signUpEmail(...a) },
    },
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuthForm errors", () => {
  it("marks both fields invalid on a wrong password and focuses the email", async () => {
    signInEmail.mockResolvedValue({ error: { code: "INVALID_EMAIL_OR_PASSWORD" } });
    const user = userEvent.setup();
    render(<AuthForm mode="sign-in" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.type(screen.getByLabelText("Password"), "wrongpass1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const alert = await screen.findByRole("alert");
    const email = screen.getByLabelText("Email");
    const password = screen.getByLabelText("Password");
    expect(alert.id).toBe("auth-error");
    for (const input of [email, password]) {
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(input.getAttribute("aria-describedby")).toBe("auth-error");
    }
    expect(document.activeElement).toBe(email);
  });

  it("links a too-short sign-up password to the password field only", async () => {
    signUpEmail.mockResolvedValue({ error: { code: "PASSWORD_TOO_SHORT" } });
    const user = userEvent.setup();
    render(<AuthForm mode="sign-up" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.type(screen.getByLabelText("Password"), "longenough1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await screen.findByRole("alert");
    const email = screen.getByLabelText("Email");
    const password = screen.getByLabelText("Password");
    expect(email.hasAttribute("aria-invalid")).toBe(false);
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(password.getAttribute("aria-describedby")).toBe("auth-error");
    expect(document.activeElement).toBe(password);
  });

  it("describes the sign-up password with its hint until there is an error", () => {
    render(<AuthForm mode="sign-up" googleEnabled={false} />);
    expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBe(
      "auth-password-hint",
    );
  });
});

describe("RedeemInviteForm errors", () => {
  it("ties the error to the code input and focuses it, every time", async () => {
    const user = userEvent.setup();
    render(<RedeemInviteForm />);
    const button = screen.getByRole("button", { name: "Redeem" });
    await user.click(button);

    const input = screen.getByLabelText("Invite code");
    expect(screen.getByRole("alert").id).toBe("invite-code-error");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("invite-code-error");
    expect(document.activeElement).toBe(input);

    await user.click(button);
    expect(document.activeElement).toBe(input);
  });
});
