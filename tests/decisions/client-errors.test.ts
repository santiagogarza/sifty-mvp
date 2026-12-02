// @vitest-environment jsdom
import { useDecisionsStore } from "@/lib/decisions/client";
import { NETWORK_ERROR } from "@/lib/utils/friendly-error";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/run-triage", () => ({ watchSift: vi.fn() }));

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("decisions client errors", () => {
  it("answer: a dropped connection resolves with the network message instead of throwing", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const result = await useDecisionsStore
      .getState()
      .answer("dec_1", { text: "Yes", option: null });
    expect(result).toEqual({ ok: false, error: NETWORK_ERROR });
  });

  it("answer: a raw code from the server becomes the plain fallback", async () => {
    fetchMock.mockImplementationOnce(() => json(500, { error: "resume_failed" }));
    const result = await useDecisionsStore
      .getState()
      .answer("dec_1", { text: "Yes", option: null });
    expect(result).toEqual({
      ok: false,
      gone: false,
      error: "Couldn't send that answer. It's still here, so try again.",
    });
  });

  it("answer: a 409 says it was already answered and marks it gone", async () => {
    fetchMock.mockImplementationOnce(() => json(409, { error: "Already resolved" }));
    const result = await useDecisionsStore
      .getState()
      .answer("dec_1", { text: "Yes", option: null });
    expect(result).toEqual({ ok: false, gone: true, error: "That question was already answered." });
  });

  it("dismiss: a network failure and a bare status both read plainly", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await useDecisionsStore.getState().dismiss("dec_1")).toEqual({
      ok: false,
      error: NETWORK_ERROR,
    });
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(new Response("<html>", { status: 502 })),
    );
    expect(await useDecisionsStore.getState().dismiss("dec_1")).toEqual({
      ok: false,
      error: "Couldn't hand that one to Sifty. Try again.",
    });
  });
});
