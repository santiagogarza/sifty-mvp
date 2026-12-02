// @vitest-environment jsdom
import { LoadError } from "@/components/ui/load-error";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
    expect(screen.getByRole("button", { name: "Trying again…" })).toBeDisabled();

    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled());
  });
});
