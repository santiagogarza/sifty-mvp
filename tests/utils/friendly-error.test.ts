import { NETWORK_ERROR, friendlyError } from "@/lib/utils/friendly-error";
import { describe, expect, it } from "vitest";

const FALLBACK = "Couldn't send that answer. It's still here, so try again.";

describe("friendlyError", () => {
  it("maps known codes to plain sentences, from either field", () => {
    expect(friendlyError({ error: "no_ai_key" }, FALLBACK)).toBe(
      "Sifty's AI isn't available right now. Try again in a minute.",
    );
    expect(
      friendlyError(
        { error: "AI is not configured on this server.", code: "ai_misconfigured" },
        FALLBACK,
      ),
    ).toBe("Sifty's AI isn't available right now. Try again in a minute.");
  });

  it("keeps a server message that already reads as a sentence", () => {
    expect(friendlyError({ error: "Already resolved" }, FALLBACK)).toBe("Already resolved");
  });

  it("falls back for bare codes, status strings, HTML, and nothing at all", () => {
    for (const raw of [
      "resume_failed",
      "decisions 500",
      "Could not answer (500)",
      "<html>",
      "",
      null,
    ]) {
      expect(friendlyError(raw, FALLBACK)).toBe(FALLBACK);
    }
    expect(friendlyError(undefined, FALLBACK)).toBe(FALLBACK);
  });

  it("has a network message", () => {
    expect(NETWORK_ERROR).toMatch(/connection/);
  });
});
