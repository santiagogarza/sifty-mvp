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
 * `color-contrast`). A new element breaking the same rule still fails. Narrow
 * further with `targets`, `themes`, and `viewports` when the violation is
 * local to a page.
 */
export interface AllowEntry {
  /** axe rule id, e.g. "color-contrast". */
  rule: string;
  /** Tracker task whose PR fixes it. */
  task: string;
  reason: string;
  match?: RegExp;
  /** Target ids from `a11y.spec.ts`; omit for every target. */
  targets?: string[];
  themes?: Array<"light" | "dark">;
  viewports?: Array<"desktop" | "mobile">;
}

const fg = (...hex: string[]) => new RegExp(`foreground color: (${hex.join("|")})\\b`);

export const ALLOWLIST: AllowEntry[] = [
  // Contrast: shared tokens in app/globals.css.
  {
    rule: "color-contrast",
    task: "SP-10",
    reason: "--fg-subtle text (#7f7973) under 4.5:1 in both themes",
    match: fg("#7f7973"),
  },
  {
    rule: "color-contrast",
    task: "SP-10",
    reason: "mist/--ai (#227b8d) and sage (#639379) pill text in light",
    match: fg("#227b8d", "#639379"),
    themes: ["light"],
  },
  {
    rule: "color-contrast",
    task: "SP-10",
    reason: "--warn error text (#d15a63) on white in light",
    match: fg("#d15a63"),
    themes: ["light"],
  },
  {
    rule: "color-contrast",
    task: "SP-19",
    reason: "ember pill/tag/link text (--accent) on soft ember and page backgrounds",
    match: fg("#ce4[0-9a-f]{3}", "#ee5e23"),
  },
  {
    rule: "link-in-text-block",
    task: "SP-10",
    reason: '"Sign in" link on /sign-up distinguished by color only',
    match: /href="\/sign-in"/,
    targets: ["sign-up"],
  },

  // Accessible names.
  {
    rule: "label-content-name-mismatch",
    task: "SP-24",
    reason: 'top-bar "Search & jump" named "Open command palette"; Capture text not in its name',
    match:
      /aria-label="(Open command palette|Capture task)"|<button type="button" class="flex h-9 items-center gap-2/,
  },
  {
    rule: "label-content-name-mismatch",
    task: "SP-24",
    reason: 'confidence pill shows "Unsure"/"76%" but is named "Sifty confidence …"',
    match: /data-testid="confidence-pill"/,
  },
  {
    rule: "label",
    task: "SP-38",
    reason: "Memory textareas have no accessible name",
    match: /<textarea/,
    targets: ["memory"],
  },

  // Roles: controls nested inside focusable rows/cards.
  {
    rule: "nested-interactive",
    task: "SP-24",
    reason: 'task row role="option" contains the "Mark as done" button',
    match: /role="option"(?![^>]*decision-card)/,
  },
  {
    rule: "nested-interactive",
    task: "SP-39",
    reason: 'Decisions card role="option" contains chips and the answer input',
    match: /data-testid="decision-card"/,
    targets: ["decisions"],
  },
  {
    rule: "nested-interactive",
    task: "SP-18",
    reason: "draggable board card (role=button) contains buttons",
    match: /aria-roledescription="draggable"/,
  },

  // Tap targets (WCAG 2.2 target-size, 24px).
  {
    rule: "target-size",
    task: "SP-25",
    reason: "row completion circle and confidence pill under 24px",
    match: /aria-label="Mark as (not )?done"|data-testid="confidence-pill"/,
  },
  {
    rule: "target-size",
    task: "SP-35",
    reason: "Decisions answer field collapses on phones",
    match: /aria-label="Your answer"/,
    targets: ["decisions"],
    viewports: ["mobile"],
  },
  {
    rule: "target-size",
    task: "SP-46",
    reason: "Decisions card task-title button under 24px tall",
    match: /class="group\/title/,
    targets: ["decisions"],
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
 * Split violations into what still blocks (with only the unlisted nodes) and
 * the allowlist entries that covered something, plus the page-scoped entries
 * that apply here but matched nothing.
 */
export function applyAllowlist<N extends AxeNode, V extends AxeViolation<N>>(
  violations: V[],
  where: ScanWhere,
): { blocking: V[]; used: Map<AllowEntry, number>; stale: AllowEntry[] } {
  const entries = ALLOWLIST.filter((e) => applies(e, where));
  const used = new Map<AllowEntry, number>();
  const blocking: V[] = [];
  for (const v of violations) {
    const rest = v.nodes.filter((n) => {
      const text = `${n.html}\n${n.failureSummary ?? ""}`;
      const entry = entries.find((e) => e.rule === v.id && (!e.match || e.match.test(text)));
      if (entry) used.set(entry, (used.get(entry) ?? 0) + 1);
      return !entry;
    });
    if (rest.length) blocking.push({ ...v, nodes: rest });
  }
  return { blocking, used, stale: entries.filter((e) => e.targets && !used.has(e)) };
}
