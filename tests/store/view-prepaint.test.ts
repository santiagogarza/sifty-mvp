// @vitest-environment jsdom
import { useStore } from "@/lib/store/store";
import { PERSISTED_STORE_KEY, VIEW_PREPAINT_SCRIPT } from "@/lib/store/view-prepaint";
import { afterEach, describe, expect, it } from "vitest";

/** T15: the saved board mode is applied before first paint, like the theme. */

function runAt(url: string, persisted: unknown) {
  window.history.replaceState(null, "", url);
  if (persisted === undefined) localStorage.removeItem(PERSISTED_STORE_KEY);
  else localStorage.setItem(PERSISTED_STORE_KEY, JSON.stringify(persisted));
  delete document.documentElement.dataset.view;
  new Function(VIEW_PREPAINT_SCRIPT)();
  return document.documentElement.dataset.view;
}

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.view;
  window.history.replaceState(null, "", "/");
});

describe("view pre-paint script", () => {
  it("reads the store's own persisted key", () => {
    expect(useStore.persist.getOptions().name).toBe(PERSISTED_STORE_KEY);
  });

  it("marks html for the board when that is the saved mode", () => {
    expect(runAt("/today", { state: { viewMode: "board" }, version: 5 })).toBe("board");
    expect(runAt("/today", { state: { viewMode: "list" }, version: 5 })).toBeUndefined();
    expect(runAt("/today", undefined)).toBeUndefined();
  });

  it("lets ?view= override the saved mode for this visit", () => {
    expect(runAt("/done?view=list", { state: { viewMode: "board" }, version: 5 })).toBeUndefined();
    expect(runAt("/inbox?view=board", { state: { viewMode: "list" }, version: 5 })).toBe("board");
  });

  it("survives unreadable storage", () => {
    window.history.replaceState(null, "", "/today");
    localStorage.setItem(PERSISTED_STORE_KEY, "{not json");
    expect(() => new Function(VIEW_PREPAINT_SCRIPT)()).not.toThrow();
    expect(document.documentElement.dataset.view).toBeUndefined();
  });
});
