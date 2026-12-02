import ts from "typescript";

/**
 * Static scan for English left in components: JSX text, user-facing JSX
 * attributes, string literals rendered as children, toast messages, and
 * page metadata. Also flags physical CSS (`ml-`, `left-`, `text-left`, ...)
 * that breaks right-to-left layouts.
 *
 * Suppress a deliberate case with an `i18n-ignore` comment on the same or
 * the previous line (JSX: `{/* i18n-ignore *\/}`), and say why.
 */

export interface Finding {
  file: string;
  line: number;
  rule: "hardcoded-text" | "physical-css";
  text: string;
}

/** Attributes whose value is read or heard by people. */
const TEXT_ATTRIBUTES = new Set([
  "aria-label",
  "aria-description",
  "aria-valuetext",
  "aria-placeholder",
  "aria-roledescription",
  "title",
  "placeholder",
  "alt",
  "label",
  "description",
  "message",
  "heading",
  "subheading",
  "emptyLabel",
  "confirmLabel",
  "cancelLabel",
]);

/** Object keys that carry user-facing copy in metadata and option lists. */
const TEXT_PROPERTIES = new Set(["title", "description", "label", "message", "placeholder"]);

/** Object keys that carry copy when the value reads like a sentence (`{ error: "..." }` in API responses). */
const SENTENCE_PROPERTIES = new Set(["error", "body", "subject", "heading", "text"]);
const SENTENCE = /^\p{Lu}[^\n]*\s\S/u;

/** Calls whose first string argument is shown to the user. */
const TEXT_CALLS = new Set(["toast", "alert", "confirm", "prompt"]);

const HAS_LETTER = /\p{L}/u;

/**
 * Strings made only of these are not copy: keyboard keys, units, symbols,
 * and identifiers that look like words but are never translated.
 */
const NON_COPY =
  /^(?:[\s\p{P}\p{S}\p{N}]|⌘|⇧|⌥|⌃|Esc|Shift|Enter|Tab|Ctrl|Alt|Cmd|Space|[A-Z]|px|ms|vs)*$/u;

export function isCopy(text: string, terms: readonly string[] = []): boolean {
  let rest = text.trim();
  if (!rest || !HAS_LETTER.test(rest)) return false;
  for (const term of terms) rest = rest.split(term).join(" ");
  if (!HAS_LETTER.test(rest)) return false;
  return !NON_COPY.test(rest);
}

/**
 * Tailwind utilities with a logical equivalent. `pl-4` → `ps-4`,
 * `left-0` → `start-0`, `text-left` → `text-start`, `rounded-l` →
 * `rounded-s`, `border-r` → `border-e`, `float-left` → `float-start`.
 */
const PHYSICAL_CLASS =
  /(?<![\w-])(?:-?(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr)-[\w./[\]%()-]+|text-(?:left|right)|float-(?:left|right)|clear-(?:left|right)|rounded-(?:l|r|tl|tr|bl|br)(?:-[\w[\]./-]+)?|border-(?:l|r)(?:-[\w[\]./-]+)?|space-x-reverse)(?![\w-])/g;

const PHYSICAL_STYLE =
  /\b(?:marginLeft|marginRight|paddingLeft|paddingRight|borderLeft\w*|borderRight\w*|left|right|textAlign:\s*["'](?:left|right)["'])\b/;

/** `left-1/2` + `-translate-x-1/2` centers in either direction. */
const DIRECTION_NEUTRAL = /^(?:left|right)-1\/2$/;

export function physicalClasses(value: string): string[] {
  return [...value.matchAll(PHYSICAL_CLASS)]
    .map((m) => m[0])
    .filter((cls) => !DIRECTION_NEUTRAL.test(cls));
}

/** Key names on `<Kbd>` stay as printed on the keyboard. */
function insideKbd(node: ts.Node): boolean {
  const parent = node.parent;
  if (!parent || !ts.isJsxElement(parent)) return false;
  const tag = parent.openingElement.tagName.getText();
  return tag === "Kbd" || tag === "kbd";
}

function ignored(source: ts.SourceFile, node: ts.Node): boolean {
  const lines = source.text.split("\n");
  const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
  return [lines[line], lines[line - 1]].some((l) => l?.includes("i18n-ignore"));
}

function isClassNameContext(node: ts.Node): boolean {
  for (let cur: ts.Node | undefined = node.parent; cur; cur = cur.parent) {
    if (ts.isJsxAttribute(cur)) {
      const name = cur.name.getText();
      return name === "className" || name.endsWith("ClassName");
    }
    if (ts.isCallExpression(cur)) {
      const callee = cur.expression.getText();
      if (callee === "cn" || callee === "clsx" || callee === "cva" || callee.endsWith("Variants"))
        return true;
    }
    if (ts.isVariableDeclaration(cur)) return /class|variant|style/i.test(cur.name.getText());
    if (ts.isPropertyAssignment(cur) && /class|variant/i.test(cur.name.getText())) return true;
  }
  return false;
}

const VALUE_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
]);

/**
 * Where a literal ends up when it is the value of a JSX expression (directly
 * or as a branch of `?:` / `&&` / `||` / `??`): `"child"` for `{...}`
 * children, the attribute name for `attr={...}`, or null when the literal is
 * only compared, passed to a call, used as a key, and so on.
 */
function renderedAs(node: ts.Node): string | null {
  let child = node;
  for (let cur = node.parent; cur; child = cur, cur = cur.parent) {
    if (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur)) continue;
    if (ts.isConditionalExpression(cur) && cur.condition !== child) continue;
    if (
      ts.isBinaryExpression(cur) &&
      cur.right === child &&
      VALUE_OPERATORS.has(cur.operatorToken.kind)
    )
      continue;
    if (ts.isJsxExpression(cur)) {
      const parent = cur.parent;
      if (parent && ts.isJsxAttribute(parent)) return parent.name.getText();
      return "child";
    }
    return null;
  }
  return null;
}

function stringValue(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ");
  return null;
}

export function scanSource(file: string, text: string, terms: readonly string[] = []): Finding[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];
  const report = (node: ts.Node, rule: Finding["rule"], value: string) => {
    if (ignored(source, node)) return;
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    findings.push({ file, line, rule, text: value.trim().replace(/\s+/g, " ").slice(0, 80) });
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      if (isCopy(node.text, terms) && !insideKbd(node)) report(node, "hardcoded-text", node.text);
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText();
      const init = node.initializer;
      const value = stringValue(init);
      if (value !== null && TEXT_ATTRIBUTES.has(name) && isCopy(value, terms)) {
        report(node, "hardcoded-text", `${name}="${value}"`);
      }
      if (name === "style" && PHYSICAL_STYLE.test(init.getText())) {
        report(node, "physical-css", init.getText());
      }
    } else if (stringValue(node) !== null) {
      const value = stringValue(node) as string;
      if (isClassNameContext(node)) {
        for (const cls of physicalClasses(value)) report(node, "physical-css", cls);
      } else if (isCopy(value, terms)) {
        const parent = node.parent;
        const target = renderedAs(node);
        if (target === "child") {
          report(node, "hardcoded-text", value);
        } else if (target && TEXT_ATTRIBUTES.has(target)) {
          report(node, "hardcoded-text", `${target}={"${value}"}`);
        } else if (
          ts.isCallExpression(parent) &&
          parent.arguments[0] === node &&
          TEXT_CALLS.has(parent.expression.getText().split(".")[0] ?? "")
        ) {
          report(node, "hardcoded-text", `${parent.expression.getText()}("${value}")`);
        } else if (
          ts.isPropertyAssignment(parent) &&
          parent.initializer === node &&
          TEXT_PROPERTIES.has(parent.name.getText())
        ) {
          report(node, "hardcoded-text", `${parent.name.getText()}: "${value}"`);
        } else if (
          ts.isPropertyAssignment(parent) &&
          parent.initializer === node &&
          SENTENCE_PROPERTIES.has(parent.name.getText()) &&
          SENTENCE.test(value)
        ) {
          report(node, "hardcoded-text", `${parent.name.getText()}: "${value}"`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}
