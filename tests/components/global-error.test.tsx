// @vitest-environment jsdom
import GlobalError from "@/app/global-error";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("GlobalError", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("reloads the page for a server error, since no router is mounted", () => {
    const reload = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, reload });
    const reset = vi.fn();
    render(<GlobalError error={Object.assign(new Error("x"), { digest: "d1" })} reset={reset} />, {
      container: document,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
  });

  it("resets the boundary for a client error and links home with a full load", () => {
    const reset = vi.fn();
    render(<GlobalError error={new Error("client secret detail")} reset={reset} />, {
      container: document,
    });
    expect(screen.queryByText(/secret detail/)).toBeNull();
    expect(screen.getByRole("link", { name: "Go to Sifty" })).toHaveAttribute("href", "/");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
