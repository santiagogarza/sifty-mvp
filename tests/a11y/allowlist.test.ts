import { describe, expect, it } from "vitest";
import { ALLOWLIST, type AllowEntry, type ScanWhere, applyAllowlist } from "../e2e/a11y/allowlist";

const where: ScanWhere = { target: "today", theme: "light", viewport: "desktop" };

const node = (html: string, failureSummary = "") => ({ html, failureSummary });
const violation = (id: string, ...nodes: ReturnType<typeof node>[]) => ({ id, nodes });

const entry = (overrides: Partial<AllowEntry> = {}): AllowEntry => ({
  rule: "color-contrast",
  task: "SP-0",
  reason: "test",
  maxNodes: 10,
  ...overrides,
});

describe("applyAllowlist", () => {
  it("blocks everything when nothing is listed", () => {
    const v = violation("color-contrast", node("<p>a</p>"));
    expect(applyAllowlist([v], where, []).blocking).toEqual([v]);
  });

  it("covers only the nodes the entry matches", () => {
    const e = entry({ match: /class="subtle"/ });
    const listed = node('<p class="subtle">a</p>');
    const fresh = node('<p class="other">b</p>');
    const { blocking, used } = applyAllowlist([violation("color-contrast", listed, fresh)], where, [
      e,
    ]);
    expect(blocking).toEqual([violation("color-contrast", fresh)]);
    expect(used.get(e)).toBe(1);
  });

  it("matches against the failure summary too (contrast colors)", () => {
    const e = entry({ match: /foreground color: #7f7973\b/ });
    const v = violation("color-contrast", node("<p>a</p>", "foreground color: #7f7973, bg"));
    expect(applyAllowlist([v], where, [e]).blocking).toEqual([]);
  });

  it("never covers a different rule", () => {
    const v = violation("label", node("<textarea>"));
    expect(applyAllowlist([v], where, [entry()]).blocking).toEqual([v]);
  });

  it.each<[string, Pick<AllowEntry, "targets" | "themes" | "viewports">]>([
    ["targets", { targets: ["memory"] }],
    ["themes", { themes: ["dark"] }],
    ["viewports", { viewports: ["mobile"] }],
  ])("respects %s scoping", (_, scope) => {
    const v = violation("color-contrast", node("<p>a</p>"));
    expect(applyAllowlist([v], where, [entry(scope)]).blocking).toEqual([v]);
    const inScope = {
      target: scope.targets?.[0] ?? where.target,
      theme: scope.themes?.[0] ?? where.theme,
      viewport: scope.viewports?.[0] ?? where.viewport,
    };
    expect(applyAllowlist([v], inScope, [entry(scope)]).blocking).toEqual([]);
  });

  it("blocks every matched node once an entry exceeds maxNodes", () => {
    const e = entry({ maxNodes: 1 });
    const v = violation("color-contrast", node("<p>a</p>"), node("<p>b</p>"));
    const { blocking, over } = applyAllowlist([v], where, [e]);
    expect(over).toEqual([e]);
    expect(blocking).toEqual([v]);
  });

  it("an entry over its ceiling does not uncover another entry's nodes", () => {
    const capped = entry({ task: "SP-1", maxNodes: 1, match: /class="a"/ });
    const other = entry({ task: "SP-2", maxNodes: 1, match: /class="b"/ });
    const a1 = node('<p class="a">1</p>');
    const a2 = node('<p class="a">2</p>');
    const b = node('<p class="b">3</p>');
    const { blocking, over } = applyAllowlist([violation("color-contrast", a1, a2, b)], where, [
      capped,
      other,
    ]);
    expect(over).toEqual([capped]);
    expect(blocking).toEqual([violation("color-contrast", a1, a2)]);
  });

  it("allows exactly maxNodes", () => {
    const v = violation("color-contrast", node("<p>a</p>"), node("<p>b</p>"));
    expect(applyAllowlist([v], where, [entry({ maxNodes: 2 })]).blocking).toEqual([]);
  });

  it("reports page-scoped entries that matched nothing as stale, not global ones", () => {
    const scoped = entry({ targets: ["today"] });
    const global = entry({ rule: "label" });
    expect(applyAllowlist([], where, [scoped, global]).stale).toEqual([scoped]);
  });
});

describe("ALLOWLIST", () => {
  it.each(ALLOWLIST.map((e) => [`${e.task} ${e.rule}`, e] as const))(
    "%s names its fix task and a positive ceiling",
    (_, e) => {
      expect(e.task).toMatch(/^SP-\d+$/);
      expect(e.reason.length).toBeGreaterThan(0);
      expect(Number.isInteger(e.maxNodes) && e.maxNodes > 0).toBe(true);
    },
  );
});
