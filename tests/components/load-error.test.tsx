// @vitest-environment jsdom
import { LoadError, loadErrorKind } from "@/components/ui/load-error";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(cleanup);

describe("LoadError", () => {
  it("says what failed and retries, disabling the button while it runs", async () => {
    let finish: () => void = () => {};
    const calls: number[] = [];
    const onRetry = () =>
      new Promise<void>((resolve) => {
        calls.push(1);
        finish = resolve;
      });
    render(<LoadError title="Couldn't load your decisions." onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your decisions.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(calls).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Trying again…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    finish();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
        "aria-disabled",
        "false",
      ),
    );
  });
});

describe("LoadError retry failures", () => {
  it("swallows a rejecting onRetry and re-enables the button", async () => {
    render(<LoadError title="Couldn't load." onRetry={() => Promise.reject(new Error("nope"))} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled());
  });
});

describe("LoadError wording", () => {
  it("says to check the connection only for network failures", () => {
    const { rerender } = render(
      <LoadError title="Couldn't load." error="Failed to fetch" onRetry={() => {}} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Check your connection");

    rerender(<LoadError title="Couldn't load." error="decisions 500" onRetry={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Sifty had a problem on its end.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("connection");
  });

  it("leads with the reassurance and says 'still' after a retry that didn't recover", async () => {
    render(
      <LoadError
        title="Couldn't load your memories."
        reassurance="Nothing was deleted."
        error="Failed to fetch"
        onRetry={async () => {}}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nothing was deleted. Check your connection, then try again.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Still couldn't connect."),
    );
  });
});

describe("LoadError under Strict Mode and keyboard", () => {
  it("keeps focus on the button through a failed retry, so Enter retries again", async () => {
    const user = userEvent.setup();
    const calls: number[] = [];
    render(
      <React.StrictMode>
        <LoadError
          title="Couldn't load."
          error="decisions 500"
          onRetry={async () => calls.push(1)}
        />
      </React.StrictMode>,
    );
    screen.getByRole("button", { name: "Try again" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Still not working"));
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(calls).toHaveLength(2));
  });
});

describe("loadErrorKind", () => {
  it("classifies real browser and app failure strings", () => {
    for (const s of [
      "Failed to fetch",
      "Load failed",
      "NetworkError when attempting to fetch resource.",
      "The operation was aborted.",
      "signal timed out",
      "Network error",
    ]) {
      expect(loadErrorKind(s)).toBe("network");
    }
    for (const s of ["decisions 500", "Failed to load workspace", "Failed to load session", null]) {
      expect(loadErrorKind(s)).toBe("server");
    }
  });
});
