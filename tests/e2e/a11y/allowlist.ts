/**
 * Known serious/critical axe violations whose fix is in flight.
 *
 * Every entry names the tracker task (SP-n, Sifty Polish) whose PR removes the
 * violation. When that PR merges, delete the entry in the same or the next PR
 * and run the suite: if it still passes, the entry was dead. Entries scoped
 * with `targets` also get a "stale allowlist entry" annotation on any listed
 * page where they matched nothing. Never add an entry without a pending fix;
 * fix the page instead.
 *
 * Entries apply per element: `match` is tested against each failing node's
 * HTML plus axe's failure summary (which carries the measured colors for
 * `color-contrast`). A broad `match` (a role, a color) also covers new
 * elements of the same kind, so every entry has a `maxNodes` ceiling: the
 * most nodes it may cover in one scan. Past the ceiling, every node it
 * matched blocks. Set it to today's count, never higher. Narrow further with
 * `targets`, `themes`, and `viewports` when the violation is local to a page.
 */
export interface AllowEntry {
  /** axe rule id, e.g. "color-contrast". */
  rule: string;
  /** Tracker task whose PR fixes it. */
  task: string;
  reason: string;
  match?: RegExp;
  /** Most nodes this entry may cover in a single page scan. */
  maxNodes: number;
  /** Target ids from `a11y.spec.ts`; omit for every target. */
  targets?: string[];
  themes?: Array<"light" | "dark">;
  viewports?: Array<"desktop" | "mobile">;
}

export const ALLOWLIST: AllowEntry[] = [
  // Accessible names.
  {
    rule: "label-content-name-mismatch",
    task: "SP-24",
    reason: 'top-bar "Search & jump" named "Open command palette"; Capture text not in its name',
    maxNodes: 1,
    match: /aria-label="(Open command palette|Capture task)"/,
  },
  {
    rule: "label-content-name-mismatch",
    task: "SP-66",
    reason:
      "task row named by its title only (#197) while its visible text starts with the priority label. #207's aria-hidden approach does not clear it under axe 4.14 (the rule compares rendered text); the name must include the visible priority word",
    maxNodes: 6,
    match: /role="option"[^>]*class="group relative grid/,
  },

  // Roles: controls nested inside focusable rows/cards.
  {
    rule: "nested-interactive",
    task: "SP-24",
    reason: 'task row role="option" contains the "Mark as done" button',
    maxNodes: 6,
    match: /role="option"[^>]*class="group relative grid/,
  },
];

export interface ScanWhere {
  target: string;
  theme: "light" | "dark";
  viewport: "desktop" | "mobile";
}

interface AxeNode {
  html: string;
  failureSummary?: string;
}

interface AxeViolation<N extends AxeNode> {
  id: string;
  nodes: N[];
}

function applies(e: AllowEntry, where: ScanWhere): boolean {
  return (
    (!e.targets || e.targets.includes(where.target)) &&
    (!e.themes || e.themes.includes(where.theme)) &&
    (!e.viewports || e.viewports.includes(where.viewport))
  );
}

/**
 * Split violations into what still blocks (unlisted nodes, plus every node of
 * an entry over its ceiling) and the entries that covered something, the
 * entries over their ceiling, and the page-scoped entries that apply here but
 * matched nothing.
 */
export function applyAllowlist<N extends AxeNode, V extends AxeViolation<N>>(
  violations: V[],
  where: ScanWhere,
  allowlist: AllowEntry[] = ALLOWLIST,
): {
  blocking: V[];
  used: Map<AllowEntry, number>;
  over: AllowEntry[];
  stale: AllowEntry[];
} {
  const entries = allowlist.filter((e) => applies(e, where));
  const used = new Map<AllowEntry, number>();
  const owner = (v: V, n: N) => {
    const text = `${n.html}\n${n.failureSummary ?? ""}`;
    return entries.find((e) => e.rule === v.id && (!e.match || e.match.test(text)));
  };
  for (const v of violations) {
    for (const n of v.nodes) {
      const e = owner(v, n);
      if (e) used.set(e, (used.get(e) ?? 0) + 1);
    }
  }
  const over = [...used].filter(([e, count]) => count > e.maxNodes).map(([e]) => e);
  const blocking: V[] = [];
  for (const v of violations) {
    const rest = v.nodes.filter((n) => {
      const e = owner(v, n);
      return !e || over.includes(e);
    });
    if (rest.length) blocking.push({ ...v, nodes: rest });
  }
  return {
    blocking,
    used,
    over,
    stale: entries.filter((e) => e.targets && !used.has(e)),
  };
}
