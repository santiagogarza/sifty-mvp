// @vitest-environment jsdom
import { BottomNav, isMoreRoute } from "@/components/app-shell/bottom-nav";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

/** T2: Waiting on, Someday, and Done must be reachable from the phone nav. */

let pathname = "/today";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  pathname = "/today";
});

describe("isMoreRoute", () => {
  it("matches the routes behind More and their subpages only", () => {
    expect(isMoreRoute("/someday")).toBe(true);
    expect(isMoreRoute("/settings/billing")).toBe(true);
    expect(isMoreRoute("/today")).toBe(false);
    expect(isMoreRoute("/donezo")).toBe(false);
    expect(isMoreRoute(null)).toBe(false);
  });
});

describe("BottomNav", () => {
  it("More opens a dialog listing every view the bar has no room for", async () => {
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);

    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /More/ }));

    const sheet = screen.getByRole("dialog", { name: "More" });
    const links = within(sheet)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Waiting on", "/waiting"],
      ["Someday", "/someday"],
      ["Done", "/done"],
      ["Decisions", "/decisions"],
      ["Memory", "/memory"],
      ["Settings", "/settings"],
    ]);
  });

  it("closes the sheet when a destination is picked", async () => {
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /More/ }));
    await user.click(screen.getByRole("link", { name: "Someday" }));
    expect(screen.queryByRole("dialog", { name: "More" })).toBeNull();
  });

  it("marks More as the current place on a route behind it", async () => {
    pathname = "/someday";
    const user = userEvent.setup();
    render(<BottomNav onCapture={vi.fn()} />);
    const more = screen.getByRole("button", { name: /More/ });
    expect(more.className).toContain("text-[var(--fg)]");
    expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");

    await user.click(more);
    expect(screen.getByRole("link", { name: "Someday" })).toHaveAttribute("aria-current", "page");
  });

  it("does not highlight More on the bar's own routes", () => {
    pathname = "/inbox";
    render(<BottomNav onCapture={vi.fn()} />);
    expect(screen.getByRole("button", { name: /More/ }).className).toContain(
      "text-[var(--fg-subtle)]",
    );
    expect(screen.getByRole("link", { name: "Inbox" })).toHaveAttribute("aria-current", "page");
  });
});
