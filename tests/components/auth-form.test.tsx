// @vitest-environment jsdom
import { AuthForm } from "@/components/auth/auth-form";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Sign-up terms notice: covers every sign-up path and opens the policies in a new tab. */

const signUpEmail = vi.fn();
vi.mock("@/lib/auth/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/client")>();
  return {
    ...actual,
    authClient: {
      signIn: { email: vi.fn(), magicLink: vi.fn(), social: vi.fn() },
      signUp: { email: (...a: unknown[]) => signUpEmail(...a) },
      sendVerificationEmail: vi.fn(),
    },
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuthForm terms notice", () => {
  it("shows on sign-up with Terms and Privacy Policy opening in a new tab", () => {
    render(<AuthForm mode="sign-up" googleEnabled />);
    const notice = screen.getByTestId("auth-terms");
    expect(notice.textContent).toContain("By continuing, you agree to the");
    expect(notice.closest("form")).toBeNull();

    const terms = screen.getByRole("link", { name: /^Terms/ });
    const privacy = screen.getByRole("link", { name: /^Privacy Policy/ });
    expect(terms.getAttribute("href")).toBe("/terms");
    expect(privacy.getAttribute("href")).toBe("/privacy");
    for (const link of [terms, privacy]) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.textContent).toContain("(opens in a new tab)");
    }
  });

  it("is not shown on sign-in", () => {
    render(<AuthForm mode="sign-in" googleEnabled />);
    expect(screen.queryByTestId("auth-terms")).toBeNull();
    expect(screen.queryByRole("link", { name: /^Terms/ })).toBeNull();
  });

  it("goes away once sign-up switches to the check-inbox view", async () => {
    signUpEmail.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<AuthForm mode="sign-up" googleEnabled={false} />);
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.type(screen.getByLabelText("Password"), "longenough1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByTestId("auth-check-inbox")).toBeTruthy();
    expect(signUpEmail).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("auth-terms")).toBeNull();
  });
});
