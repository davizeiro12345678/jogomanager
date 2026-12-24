/**
 * Motion audit, the companion of design-scale.mjs. Times come from the
 * `--motion-*` tokens of src/design-system.css and only position, scale and
 * opacity move; whatever is still written by hand is counted, so the work left
 * is a number and not an impression.
 *
 *   node scripts/motion-scale.mjs           totals for the whole interface
 *   node scripts/motion-scale.mjs --check   fails if a finished file breaks a rule
 *                                           or the others go above CEILING
 *
 *   time     a duration or a delay written in place of a token
 *   layout   a width, a height, a margin or a left/top that is animated: every
 *            frame lays the page out again
 *   paint    a colour, a shadow or a filter that is animated. Only finished
 *            files answer for these
 *
 * A value counts where it is used, not where it is kept: a constant, a
 * condition, a stylesheet variable or another file does not take it off the
 * total. Scripts are read like screens.
 *
 * Migrating a file means bringing it to zero, listing it in a file of
 * scripts/motion-scale-finished/ and lowering CEILING to the new totals.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { createReader, members, nameOf, SOME } from "./source-values.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** One list per group of screens, so two groups never edit the same file. */
export const FINISHED = readdirSync(path.join(ROOT, "scripts/motion-scale-finished"))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .flatMap((name) =>
    JSON.parse(readFileSync(path.join(ROOT, "scripts/motion-scale-finished", name), "utf8")),
  );

/** What the unfinished files still hold. These numbers may only go down. */
export const CEILING = { time: 82, layout: 14 };

/** A time that somebody would notice: the 0.01ms of a reduced-motion reset is not one. */
const TIME = /(?<![\w.#]|\w-)(\d*\.?\d+)(ms|s)\b/g;
const timesIn = (value) =>
  [...value.matchAll(TIME)]
    .filter(([, amount, unit]) => Number(amount) * (unit === "s" ? 1000 : 1) > 1)
    .map(([time]) => time);

/**
 * The stylesheet variables that keep a time written by hand, also through
 * another variable. The scale is not one of them.
 */
function timedVariables(sources) {
  const all = sources.flatMap((css) => [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g),
  ]);
  const timed = new Set();
  let before = -1;
  while (timed.size > before) {
    before = timed.size;
    for (const [, name, value] of all)
      if (!name.startsWith("--motion-") && (timesIn(value).length || usedIn(value, timed).length))
        timed.add(name);
  }
  return timed;
}

const usedIn = (value, timed) =>
  [...value.matchAll(/var\(\s*(--[\w-]+)/g)]
    .map(([, name]) => name)
    .filter((name) => timed.has(name));

const LAYOUT =
  /^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|(?:margin|padding|inset)(?:-[a-z]+)*|top|right|bottom|left|(?:row-|column-)?gap|flex-basis|grid-template-(?:rows|columns)|font-size|line-height|letter-spacing|border(?:-[a-z]+)?-width|all)$/;
const FREE =
  /^(?:transform|translate|scale|rotate|opacity|visibility|content-visibility|display|overlay|none|inherit|initial|unset)$/;
const EASING =
  /^(?:ease(?:-in|-out|-in-out)?|linear|step-start|step-end|allow-discrete|normal|(?:var|calc|cubic-bezier|steps|linear)\(.*|\d*\.?\d+m?s)$/;

/** Splits on commas or spaces, leaving whatever sits inside parentheses whole. */
function split(value, separator) {
  const parts = [];
  let depth = 0;
  let part = "";
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (depth === 0 && separator.test(char)) {
      parts.push(part);
      part = "";
    } else part += char;
  }
  return [...parts, part].map((each) => each.trim()).filter(Boolean);
}

/**
 * The properties a `transition` shorthand names; it moves all of them when it
 * names none. One that takes `0s` moves nothing: it is a change that waits.
 */
function transitioned(value) {
  return split(value, /,/)
    .map((one) => split(one, /\s/))
    .filter((words) => !words.some((word) => /^0m?s$/.test(word)))
    .map((words) => words.find((word) => word !== "!important" && !EASING.test(word)) ?? "all");
}

function property(name, add) {
  if (LAYOUT.test(name)) add("layout", name);
  else if (!FREE.test(name) && !name.startsWith("--")) add("paint", name);
}

function scanCss(source, report, timed) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  const declarations = /(?<=[{;}]\s*)(--)?([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
  for (const match of css.matchAll(declarations)) {
    const [, custom, name, raw] = match;
    const value = raw.trim();
    const add = (kind, found) => report(kind, found, match.index);
    const moves = /^(?:transition|animation)(?:-|$)/.test(name);
    // A time kept in a variable is still a time that is not on the scale.
    if (moves || custom) for (const time of timesIn(value)) add("time", time);
    if (moves) for (const variable of usedIn(value, timed)) add("time", `var(${variable})`);
    if (custom) continue;
    if (name === "transition") for (const each of transitioned(value)) property(each, add);
    if (name === "transition-property") for (const each of split(value, /,/)) property(each, add);
  }
  for (const { index } of css.matchAll(/@keyframes\s+[\w-]+\s*\{/g)) {
    let depth = 0;
    let end = css.indexOf("{", index);
    do {
      if (css[end] === "{") depth++;
      if (css[end] === "}") depth--;
      end++;
    } while (depth > 0 && end < css.length);
    const names = [...css.slice(index, end).matchAll(declarations)]
      .filter(([, custom]) => !custom)
      .map(([, , name]) => name);
    for (const name of new Set(names))
      if (!/^animation-/.test(name)) property(name, (kind, found) => report(kind, found, index));
  }
}

function scanClasses(tsx, report, timed) {
  const blank = (comment) => comment.replace(/[^\n]/g, " ");
  const source = tsx.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(?<![:"'`\w])\/\/[^\n]*/g, blank);
  const START = `(?<=["'\`\\s:!])`;
  const each = (pattern, visit) => {
    for (const match of source.matchAll(new RegExp(pattern, "g")))
      visit(match, (kind, found) => report(kind, found, match.index));
  };
  each(`${START}(?:animation-duration|duration|delay)-(\\d+)(?=["'\`\\s!])`, (match, add) => {
    if (Number(match[1]) > 1) add("time", match[0]);
  });
  each(
    `${START}(?:animation-duration|duration|delay|animate|transition)-\\[([^\\]]+)\\]`,
    (match, add) => {
      const value = match[1].replaceAll("_", " ");
      if (timesIn(value).length || usedIn(value, timed).length) add("time", match[0]);
    },
  );
  each(
    `${START}(?:animation-duration|duration|delay|animate|transition)-\\((--[\\w-]+)\\)`,
    (match, add) => {
      if (timed.has(match[1])) add("time", match[0]);
    },
  );
  each(`${START}\\[(transition|animation)(-[a-z]+)?:([^\\]]+)\\]`, (match, add) => {
    const value = match[3].replaceAll("_", " ");
    for (const time of timesIn(value)) add("time", time);
    for (const variable of usedIn(value, timed)) add("time", `var(${variable})`);
    if (match[1] !== "transition" || (match[2] && match[2] !== "-property")) return;
    for (const name of match[2] ? split(value, /,/) : transitioned(value)) property(name, add);
  });
  each(`${START}transition-\\[([a-z,-]+)\\]`, (match, add) => {
    for (const name of match[1].split(",")) property(name, add);
  });
  each(`${START}transition-all(?=["'\`\\s!])`, (_, add) => add("layout", "transition-all"));
  each(`${START}animate-(?:accordion|collapsible)-(?:up|down)`, (match, add) =>
    add("layout", match[0]),
  );
  each(`${START}transition(?:-(?:colors|shadow))?(?=["'\`\\s!])(?! *[:=(])`, (match, add) => {
    // The bare word is a class only between other classes, not in a sentence.
    const line = source.slice(
      source.lastIndexOf("\n", match.index) + 1,
      source.indexOf("\n", match.index),
    );
    if (match[0] !== "transition" || /class|"[^"]*\b(?:rounded|px|text|border|flex)-/i.test(line))
      add("paint", match[0]);
  });
}

const MOTION = /^(transition|animation)(Duration|Delay|Property)?$/;

/** What a script writes on an element, in any of the ways it can. */
function scanScript(file, source, report, timed, reader) {
  if (!/transition|animation|\.animate\(|["'`]--/i.test(source)) return;
  const module = reader.open(file, source);
  const isTime = (value) => timesIn(value).length > 0 || usedIn(value, timed).length > 0;

  function written(target, value, node) {
    if (!target || !value) return;
    const add = (kind, found) => report(kind, found, node.getStart());
    const name = target.replace(/(?<!^|-)-([a-z])/g, (_, letter) => letter.toUpperCase());
    const [, moves, part] = MOTION.exec(name) ?? [];
    if (!moves && !name.startsWith("--")) return;
    for (const text of reader.texts(value, module)) {
      const isUnknown = text === SOME && (part === "Duration" || part === "Delay");
      if (isUnknown || isTime(text)) add("time", node.getText().replace(/\s+/g, " ").slice(0, 60));
      if (moves !== "transition" || (part && part !== "Property")) continue;
      for (const each of part ? split(text, /,/) : transitioned(text))
        // A name that is only known when the page runs.
        if (!/^\d/.test(each)) property(each, add);
    }
  }

  function animated(options) {
    for (const found of reader.follow(options, module))
      for (const [key, value] of ts.isObjectLiteralExpression(found.node)
        ? ["duration", "delay", "endDelay"].flatMap((name) =>
            members(found, name).map((each) => [name, each]),
          )
        : [["duration", found.node]])
        for (const text of reader.texts(value, found.module))
          if (Number(text) > 1) report("time", `${key}: ${value.getText()}`, options.getStart());
  }

  /** The properties named by `[{ width: 0 }, …]` or by `{ width: [0, …] }`. */
  function framed(frames) {
    const names = reader
      .follow(frames, module)
      .flatMap((found) =>
        ts.isArrayLiteralExpression(found.node)
          ? found.node.elements.flatMap((each) => reader.follow(each, found.module))
          : [found],
      )
      .flatMap(({ node }) => (ts.isObjectLiteralExpression(node) ? [...node.properties] : []))
      .map((each) => nameOf(each.name))
      .filter((name) => name && !/^(?:offset|easing|composite)$/.test(name));
    for (const name of new Set(names))
      property(
        name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
        (kind, found) => report(kind, found, frames.getStart()),
      );
  }

  /** `cssText`, a `<style>` or a rule: a stylesheet written as text. */
  function styled(node) {
    const css = ts.isTemplateExpression(node)
      ? node.head.text + node.templateSpans.map((span) => SOME + span.literal.text).join("")
      : node.text;
    if (/(?:^|[;{\s])(?:transition|animation)[\w-]*\s*:/.test(css))
      scanCss(`{${css};}`, (kind, found) => report(kind, found, node.getStart()), timed);
  }

  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) styled(node);
    if (ts.isPropertyAssignment(node)) written(nameOf(node.name), node.initializer, node);
    if (ts.isShorthandPropertyAssignment(node)) written(node.name.text, node.name, node);
    if (ts.isJsxAttribute(node) && node.initializer)
      written(nameOf(node.name), node.initializer.expression ?? node.initializer, node);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isPropertyAccessExpression(node.left)) written(node.left.name.text, node.right, node);
      if (ts.isElementAccessExpression(node.left))
        written(nameOf(node.left.argumentExpression), node.right, node);
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const [first, second] = node.arguments;
      const method = node.expression.name.text;
      if (method === "setProperty") written(nameOf(first), second, node);
      if (method === "animate" && second) {
        framed(first);
        animated(second);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(module.ast);
}

function fromDisk(file) {
  const place = path.join(ROOT, file);
  return existsSync(place) ? readFileSync(place, "utf8").replaceAll("\r\n", "\n") : undefined;
}

/**
 * @param {{
 *   read?: (file: string) => string | undefined, the other files of the project
 *   timed?: Set<string>, the variables with a time of all the stylesheets
 *   reader?: ReturnType<typeof createReader>, shared between files
 * }} [project]
 */
export function scanSource(file, source, project = {}) {
  const { read = fromDisk, reader = createReader(read) } = project;
  const findings = [];
  const report = (kind, value, index) =>
    findings.push({ file, line: source.slice(0, index).split("\n").length, kind, value });
  const css = file.endsWith(".css");
  const timed = project.timed ?? timedVariables(css ? [source] : []);
  if (css) scanCss(source, report, timed);
  else {
    scanClasses(source, report, timed);
    scanScript(file, source, report, timed, reader);
  }
  return findings;
}

function interfaceFiles(directory = "src") {
  return readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) return interfaceFiles(file);
    // Tests are where literal values belong; so is the scale itself.
    if (/\.test\.[jt]sx?$/.test(file)) return [];
    return /\.(?:css|tsx?)$/.test(file) ? [file] : [];
  });
}

/** In the stylesheet that publishes the scale, only the tokens may hold a time. */
const isToken = (finding, source) =>
  finding.file === "src/design-system.css" &&
  /^\s*--motion-[a-z]+:/.test(source.split("\n")[finding.line - 1]);

export function audit() {
  const sources = new Map(interfaceFiles().map((file) => [file, fromDisk(file)]));
  const project = {
    reader: createReader((file) => sources.get(file)),
    timed: timedVariables([...sources].filter(([file]) => file.endsWith(".css")).map(([, s]) => s)),
  };
  const findings = [...sources].flatMap(([file, source]) =>
    scanSource(file, source, project).filter((finding) => !isToken(finding, source)),
  );
  const finished = new Set(FINISHED);
  const rest = findings.filter((finding) => !finished.has(finding.file));
  const totals = Object.fromEntries(
    Object.keys(CEILING).map((kind) => [kind, rest.filter((f) => f.kind === kind).length]),
  );
  return {
    totals,
    findings,
    broken: findings.filter((finding) => finished.has(finding.file)),
    above: Object.keys(CEILING).filter((kind) => totals[kind] > CEILING[kind]),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { totals, broken, above, findings } = audit();
  console.log(`Finished files: ${FINISHED.length}. Rules broken in them: ${broken.length}.`);
  console.log(
    `Rest of the interface: ${Object.entries(totals)
      .map(([kind, count]) => `${kind} ${count} (at most ${CEILING[kind]})`)
      .join(", ")}.`,
  );
  if (process.argv.includes("--list"))
    for (const { file, line, kind, value } of findings)
      if (kind !== "paint") console.log(`${file}:${line}  ${kind}  ${value}`);
  for (const { file, line, kind, value } of broken)
    console.error(`${file}:${line}  ${kind}  ${value}`);
  for (const kind of above)
    console.error(
      `${kind}: ${totals[kind] - CEILING[kind]} more than allowed. Use the --motion-* tokens and move only position, scale and opacity.`,
    );
  if (process.argv.includes("--check") && (broken.length || above.length)) process.exitCode = 1;
}
