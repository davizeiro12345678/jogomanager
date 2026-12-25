/**
 * Design scale audit. Finished screens may only use the steps published in
 * src/design-system.css; every other file is counted, so the work left is a
 * number and not an impression.
 *
 *   node scripts/design-scale.mjs           totals for the whole interface
 *   node scripts/design-scale.mjs --check   fails if a finished file leaves the scale
 *                                           or the others go above CEILING
 *
 * Migrating a screen means bringing its files to zero, adding them to FINISHED
 * and lowering CEILING to the new totals.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * One list per group of screens, so people working on different groups never
 * edit the same file.
 */
export const FINISHED = readdirSync(path.join(ROOT, "scripts/design-scale-finished"))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .flatMap((name) =>
    JSON.parse(readFileSync(path.join(ROOT, "scripts/design-scale-finished", name), "utf8")),
  );

/** What the files outside the lists still hold: nothing. The whole interface is on the scale. */
export const CEILING = { type: 0, radius: 0, space: 0, colour: 0 };

const TYPE_REM = new Set([0.75, 0.875, 1, 1.125, 1.25, 1.5, 1.875, 2.25]);
const LENGTH = /^-?(\d*\.?\d+)(px|rem|em)$/;

/** Splits a CSS value and drops whatever sits inside calc(), clamp(), max()… */
function outsideFunctions(value) {
  const parts = [];
  let depth = 0;
  let word = "";
  for (const char of `${value} `) {
    if (char === "(") depth++;
    if (depth === 0 && /[\s,/]/.test(char)) {
      if (word) parts.push(word);
      word = "";
    } else word += char;
    if (char === ")") depth--;
  }
  return parts;
}

const isLiteral = (part) => LENGTH.test(part) && !/^-?0(px|rem|em)$/.test(part);
// Black and white are used for shade and for ink over a photo, not as a palette.
const COLOUR = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\([^)]*\)/gi;
const NEUTRAL =
  /^(?:#(?:fff(?:fff)?|000(?:000)?)|rgba?\((?:0[\s,]+0[\s,]+0|255[\s,]+255[\s,]+255)\b[^)]*\))$/i;

function scanCss(source, add) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  for (const match of css.matchAll(/(?<=[{;}]\s*)(--)?([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const [, custom, property, raw] = match;
    const value = raw.trim();
    const at = (kind, found) => add(kind, found, match.index);
    for (const colour of value.match(COLOUR) ?? []) {
      if (!NEUTRAL.test(colour)) at("colour", colour);
    }
    if (custom) continue;
    const parts = outsideFunctions(value);
    if (/color$|^(?:background|fill|stroke|border|outline)/.test(property))
      for (const part of parts) if (NAMED.test(part)) at("colour", part);
    if (property === "font-size" || property === "font") {
      for (const part of parts) {
        const rem = /^(\d*\.?\d+)rem$/.exec(part);
        const literal = isLiteral(part) || /^(?:clamp|calc|min|max)\(/.test(part);
        if (literal && !(rem && TYPE_REM.has(Number(rem[1])))) at("type", part);
      }
    } else if (/^border(-[a-z]+)*-radius$/.test(property)) {
      for (const part of parts) if (isLiteral(part) && part !== "999px") at("radius", part);
    } else if (/^(?:padding|margin|gap|row-gap|column-gap)(?:-|$)/.test(property)) {
      for (const part of parts) if (isLiteral(part) && !/^-?1px$/.test(part)) at("space", part);
    }
  }
}

const STEPS = new Set(["0", "px", "auto", "1", "2", "3", "4", "6", "8", "12", "16"]);
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

// Colour names hide among other keywords, so only the obvious families count.
const NAMED =
  /^[a-z]*(?:red|green|blue|yellow|orange|purple|pink|gr[ae]y|brown|cyan|magenta|lime|teal|navy|olive|maroon|silver|gold)$/i;

function scanClasses(tsx, add) {
  const blank = (comment) => comment.replace(/[^\n]/g, " ");
  const source = tsx.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(?<![:"'`\w])\/\/[^\n]*/g, blank);
  const each = (pattern, kind, test = () => true) => {
    for (const match of source.matchAll(pattern))
      if (test(match)) add(kind, match[0].trim(), match.index);
  };
  each(/(?<![\w-])text-(?:\[(?:length:)?\d*\.?\d+(?:px|rem|em)\]|[5-9]xl)(?![\w-])/g, "type");
  each(
    /(?<=["'`\s:!])rounded(?:-[trblse]{1,2})?(?:-(?:xs|md|3xl|4xl|\[[^\]]+\]))?(?=["'`\s!])/g,
    "radius",
  );
  each(
    /(?<=["'`\s:!-])(?:[mp][trblxyse]?|gap(?:-[xy])?|space-[xy])-(\[[^\]]+\]|\d+(?:\.\d+)?)(?=["'`\s!])/g,
    "space",
    (match) => !STEPS.has(match[1]),
  );
  each(
    new RegExp(
      `(?<![\\w-])(?:text|bg|border|ring|from|via|to|fill|stroke|divide|accent|decoration|outline|shadow|caret|placeholder)-(?:${PALETTE})-\\d{2,3}`,
      "g",
    ),
    "colour",
  );
  each(/(?<=-)\[(?:#[\da-f]{3,8}|(?:rgba?|hsla?|oklch|oklab)\([^\]]*\))\]/gi, "colour");
  // Written straight on the element: style={{ fontSize: 13 }}, fill="#094238".
  // Only finished screens answer for these; elsewhere they are mostly the
  // materials and canvases of the 3D scenes, which are not interface.
  const inline = (property, kind) =>
    each(
      new RegExp(
        `\\b(?:${property}): *(?:["'\`][^"'\`\\n]*?(?<![\\d.])(?!0(?:px|rem|em))\\d*\\.?\\d+(?:px|rem|em)\\b|[1-9]\\d*(?:\\.\\d+)?(?= *[,}\\n]))`,
        "g",
      ),
      `inline ${kind}`,
    );
  inline("fontSize", "type");
  inline("borderRadius", "radius");
  inline("(?:padding|margin)(?:Inline|Block|Top|Right|Bottom|Left)?|gap", "space");
  each(
    COLOUR,
    "inline colour",
    (match) => source[match.index - 1] !== "[" && !NEUTRAL.test(match[0]),
  );
}

export function scanSource(file, source) {
  const findings = [];
  const add = (kind, value, index) =>
    findings.push({ file, line: source.slice(0, index).split("\n").length, kind, value });
  if (file.endsWith(".css")) scanCss(source, add);
  else scanClasses(source, add);
  return findings;
}

function interfaceFiles(directory = "src") {
  return readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(directory, entry.name);
    // E-mails take no stylesheet, so their measures are written in place.
    if (file === "src/lib/email-templates") return [];
    if (entry.isDirectory()) return interfaceFiles(file);
    // The scale itself, and tests, are where literal values belong.
    if (file === "src/design-system.css" || /\.test\.[jt]sx?$/.test(file)) return [];
    return /\.(?:css|tsx)$/.test(file) || file.endsWith("-variants.ts") ? [file] : [];
  });
}

export function audit() {
  const findings = interfaceFiles().flatMap((file) =>
    scanSource(file, readFileSync(path.join(ROOT, file), "utf8").replaceAll("\r\n", "\n")),
  );
  const finished = new Set(FINISHED);
  const rest = findings.filter((finding) => !finished.has(finding.file));
  const totals = Object.fromEntries(
    Object.keys(CEILING).map((kind) => [kind, rest.filter((f) => f.kind === kind).length]),
  );
  return {
    totals,
    broken: findings.filter((finding) => finished.has(finding.file)),
    above: Object.keys(CEILING).filter((kind) => totals[kind] > CEILING[kind]),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { totals, broken, above } = audit();
  console.log(
    `Finished files: ${FINISHED.length}. Values outside the scale in them: ${broken.length}.`,
  );
  console.log(
    `Rest of the interface: ${Object.entries(totals)
      .map(([kind, count]) => `${kind} ${count} (at most ${CEILING[kind]})`)
      .join(", ")}.`,
  );
  for (const { file, line, kind, value } of broken)
    console.error(`${file}:${line}  ${kind}  ${value}`);
  for (const kind of above)
    console.error(
      `${kind}: ${totals[kind] - CEILING[kind]} more than allowed. Use a step of the scale.`,
    );
  if (process.argv.includes("--check") && (broken.length || above.length)) process.exitCode = 1;
}
