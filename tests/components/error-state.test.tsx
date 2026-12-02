// @vitest-environment jsdom
import { ErrorState } from "@/components/errors/error-state";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
// The back link must stay a plain <a>: Next only resets an error boundary on a
// pathname change, so a client-side <Link> to the failing page does nothing.
vi.mock("next/link", () => ({
  default: () => {
    throw new Error("ErrorState must not use next/link");
  },
}));

describe("ErrorState", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    refresh.mockClear();
  });

  function renderState() {
    const reset = vi.fn();
    const error = Object.assign(new Error("db exploded: secret detail"), { digest: "123" });
    render(<ErrorState error={error} reset={reset} backHref="/today" backLabel="Back to Today" />);
    return { reset, error };
  }

  it("focuses a calm heading and never shows the error message", () => {
    const { error } = renderState();
    const heading = screen.getByRole("heading", { level: 1, name: "This page didn't load." });
    expect(document.activeElement).toBe(heading);
    expect(screen.queryByText(/secret detail/)).toBeNull();
    expect(console.error).toHaveBeenCalledWith(error);
  });

  it("Try again refreshes server data and resets the boundary", async () => {
    const { reset } = renderState();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("links back and shows the build-time support email", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "help@example.com");
    renderState();
    expect(screen.getByRole("link", { name: "Back to Today" })).toHaveAttribute("href", "/today");
    expect(screen.getByRole("link", { name: "help@example.com" })).toHaveAttribute(
      "href",
      "mailto:help@example.com",
    );
  });

  it("omits the support line when no email was inlined", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "");
    renderState();
    expect(screen.queryByText(/Still stuck/)).toBeNull();
  });
});
