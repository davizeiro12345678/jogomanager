import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

/**
 * The feature catalogs hold Portuguese, English and Spanish. The other languages
 * read `src/i18n/dictionaries/<lang>.words.json`, found by the English text.
 * This script says how much of the game each one covers, checks what is written
 * and hands out the missing texts in batches.
 *
 *   node scripts/i18n-coverage.mjs                       table of every language
 *   node scripts/i18n-coverage.mjs --check               fails on a broken translation
 *   node scripts/i18n-coverage.mjs --batch fr criacao    what is missing, as JSON to fill in
 *   node scripts/i18n-coverage.mjs --merge fr batch.json [answers.json]
 *                                                        puts a batch in the dictionary: `say` filled
 *                                                        in the batch, or answers { "<n>": "<say>" }
 *   node scripts/i18n-coverage.mjs --prune fr            drops texts the game no longer has
 *   --root <folder> reads the catalogs of another checkout; --all also hands out what is done
 */
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DICTIONARIES = "src/i18n/dictionaries";
const MANIFEST = "src/i18n/locale-runtime-manifest.ts";
const PAGES = "src/i18n/pages/";

/** The first group whose pattern matches the file of the catalog; the rest is "resto". */
const GROUPS = [
  [
    "inicio",
    /pages\/(?:home|footer|public-links|community)|\/(?:consent|offline|creator|root-failure|panel)-messages|ConsentBanner/,
  ],
  [
    "modos",
    /\/(?:quick-match|multiplayer|room-chat|careers-messages|athlete-messages|referee-whistle)/,
  ],
  [
    "criacao",
    /\/(?:manager-creation|club-creation|club-style|athlete-creation|cloud-prompt)-messages|CreationSteps|ManagerPortrait|league-options/,
  ],
  [
    "partida",
    /\/(?:match-|prematch|broadcast|camera|cutscene|moment|replay|skipping|scene-gallery|graphics-preset)|Ceremony|CareerCover/,
  ],
  ["mercado", /\/(?:market|negotiation|scouting)-messages/],
  ["financas", /\/(?:finance|service)-messages/],
  ["tatica", /\/(?:tactics|training|lineup-blocked)-messages/],
  ["elenco", /\/(?:squad|sheet|athlete-panel|studio-look|studio-movement|talk|club|attribute)-/],
  [
    "painel",
    /\/(?:dashboard|desk|objectives|first-steps|tutorial|career-screen|coach|coach-career|board|press|world|record|assistant|league-table|standings|competition)-messages|result-words/,
  ],
];
export const GROUP_NAMES = [...GROUPS.map(([name]) => name), "resto"];
export const groupOf = (file) => GROUPS.find(([, pattern]) => pattern.test(file))?.[0] ?? "resto";

/** Names that are never translated. */
const BRANDS = ["Pro Football Manager 3D", "JogoManager", "jogomanager"];

const LOCALES = ["pt", "en", "es"];
const read = (root, file) => readFileSync(path.join(root, file), "utf8");

function sourceFiles(root, directory = "src") {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(root, file);
    return /\.tsx?$/.test(entry.name) && !/\.(?:test|d)\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

const parse = (file, text) =>
  ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

function unwrap(node) {
  while (
    node &&
    (ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node))
  )
    node = node.expression;
  return node;
}

function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

const nameOf = (property) =>
  property.name && (ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name))
    ? property.name.text
    : undefined;

const readers = new Map();
/** Reads literals, and the constants they are made of, from this file or imported by it. */
function reader(root, file) {
  const id = path.join(root, file);
  if (readers.has(id)) return readers.get(id);
  const constants = new Map();
  const imported = new Map();
  walk(parse(file, read(root, file)), (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      constants.set(node.name.text, node.initializer);
    if (ts.isExportAssignment(node)) constants.set("default", node.expression);
    if (!ts.isImportDeclaration(node)) return;
    const from = resolveImport(root, file, node.moduleSpecifier.text);
    if (from && node.importClause?.name)
      imported.set(node.importClause.name.text, [from, "default"]);
    for (const one of (from && node.importClause?.namedBindings?.elements) ?? [])
      imported.set(one.name.text, [from, (one.propertyName ?? one.name).text]);
  });
  const constant = (name) => {
    if (constants.has(name)) return value(constants.get(name));
    const [from, original] = imported.get(name) ?? [];
    return from && reader(root, from).constant(original);
  };
  const value = (raw) => {
    const node = unwrap(raw);
    if (!node) return undefined;
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const [left, right] = [value(node.left), value(node.right)];
      return typeof left === "string" && typeof right === "string" ? left + right : undefined;
    }
    if (ts.isIdentifier(node)) return constant(node.text);
    if (ts.isPropertyAccessExpression(node)) return value(node.expression)?.[node.name.text];
    // `definePage({ id, pt, load })` gives back what it receives.
    if (ts.isCallExpression(node) && node.expression.getText() === "definePage")
      return value(node.arguments[0]);
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
    if (!ts.isObjectLiteralExpression(node)) return undefined;
    const result = {};
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property))
        // Words that cannot be read leave a name behind, so that somebody notices them.
        Object.assign(result, value(property.expression) ?? { [property.getText()]: undefined });
      else if (ts.isShorthandPropertyAssignment(property))
        result[property.name.text] = value(property.name);
      else
        result[nameOf(property) ?? property.name?.getText()] = ts.isPropertyAssignment(property)
          ? value(property.initializer)
          : undefined;
    }
    return result;
  };
  const made = { constant, value };
  readers.set(id, made);
  return made;
}

/** `{ steps: [{ title: "…" }] }` → `[["steps.0.title", "…"]]`. */
function leaves(value, at = "") {
  if (value === null || typeof value !== "object") return [[at, value]];
  return Object.entries(value).flatMap(([key, one]) => leaves(one, at ? `${at}.${key}` : key));
}

function catalogOf(file, name, { pt, en, es }) {
  const portuguese = new Map(leaves(pt));
  const spanish = new Map(leaves(es));
  const entries = [];
  const unread = [];
  for (const [key, text] of leaves(en)) {
    if (typeof text === "string" && typeof portuguese.get(key) === "string")
      entries.push({ key, en: text, pt: portuguese.get(key), es: spanish.get(key) ?? "" });
    else unread.push(key);
  }
  return { file, name, group: groupOf(file), entries, unread };
}

/** `@/i18n/x` or `./x`, as the file it names. */
function resolveImport(root, from, specifier) {
  const base = specifier.startsWith("@/")
    ? path.posix.join("src", specifier.slice(2))
    : specifier.startsWith(".")
      ? path.posix.join(path.posix.dirname(from), specifier)
      : undefined;
  return (
    base &&
    ["", ".ts", ".tsx"]
      .map((end) => base + end)
      .find((file) => file.match(/\.tsx?$/) && existsSync(path.join(root, file)))
  );
}

/**
 * Every text the dictionaries can translate, and the tables of words that do
 * not go through them yet (`outside`): those stay in English in 23 languages.
 */
export function readCatalogs(root = DEFAULT_ROOT) {
  const files = sourceFiles(root);
  const sources = new Map();
  const used = new Set();
  const screens = new Map();
  for (const file of files) {
    const text = read(root, file);
    if (!/i18n|[mM]essages|\bes\s*:/.test(text)) continue;
    const source = parse(file, text);
    sources.set(file, source);
    const imported = new Map();
    walk(source, (node) => {
      if (ts.isImportDeclaration(node)) {
        const from = resolveImport(root, file, node.moduleSpecifier.text);
        if (!from) return;
        if (file.endsWith(".tsx")) screens.set(from, [...(screens.get(from) ?? []), file]);
        for (const one of node.importClause?.namedBindings?.elements ?? [])
          imported.set(one.name.text, `${from}#${(one.propertyName ?? one.name).text}`);
      }
      if (
        ts.isCallExpression(node) &&
        /^(?:featureMessages|translateWords)$/.test(node.expression.getText(source)) &&
        ts.isIdentifier(node.arguments.at(-1))
      ) {
        const name = node.arguments.at(-1).text;
        used.add(imported.get(name) ?? `${file}#${name}`);
      }
    });
  }

  const catalogs = [];
  const outside = [];
  for (const [file, source] of sources) {
    if (file.startsWith(PAGES)) continue;
    const { value } = reader(root, file);
    const visit = (node) => {
      if (ts.isObjectLiteralExpression(node)) {
        const names = node.properties.map(nameOf);
        if (
          names.includes("en") &&
          names.includes("es") &&
          names.every((name) => LOCALES.includes(name))
        ) {
          let owner = node.parent;
          while (owner && (ts.isAsExpression(owner) || ts.isSatisfiesExpression(owner)))
            owner = owner.parent;
          const name = nameOf(owner) ?? "?";
          const table = value(node);
          if (table.pt && used.has(`${file}#${name}`)) catalogs.push(catalogOf(file, name, table));
          else outside.push({ file, name, texts: leaves(table.en).length });
          return;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  for (const file of files.filter((one) => /^src\/i18n\/pages\/[^/]+\.en\.ts$/.test(one))) {
    const main = file.replace(".en.ts", ".ts");
    // The guides keep their words in `words`; the other pages in `pt`, `en` and `es`.
    const words = (one) => {
      if (!existsSync(path.join(root, one))) return undefined;
      const { constant } = reader(root, one);
      const language = /\.(en|es)\.ts$/.exec(one)?.[1];
      return language ? constant("default") : (constant("pt") ?? constant("default")?.pt);
    };
    catalogs.push(
      catalogOf(main, "page", {
        pt: words(main),
        en: words(file),
        es: words(main.replace(".ts", ".es.ts")),
      }),
    );
  }
  for (const catalog of catalogs)
    catalog.screens = (screens.get(catalog.file) ?? []).map((file) =>
      path.posix.basename(file).replace(/\.tsx$/, ""),
    );
  return { catalogs, outside };
}

/** One row per text to translate: an English text and what it means in Portuguese. */
export function textsOf(catalogs) {
  const texts = new Map();
  for (const { file, group, entries, screens } of catalogs) {
    const catalog = path.posix.basename(file).replace(/(?:-messages)?\.tsx?$/, "");
    for (const { key, en, pt, es } of entries) {
      const id = `${en}\0${pt}`;
      const text = texts.get(id) ?? { en, pt, es, groups: new Set(), where: [] };
      text.groups.add(group);
      text.where.push(`${catalog}.${key}${screens.length ? ` (${screens.join(", ")})` : ""}`);
      texts.set(id, text);
    }
  }
  return [...texts.values()];
}

/** What a dictionary says for a text, by the same rule as `translateWords`. */
export function saidFor(dictionary, { en, pt }) {
  const found = Object.hasOwn(dictionary, en) ? dictionary[en] : undefined;
  if (typeof found === "string") return found;
  return found && Object.hasOwn(found, pt) ? found[pt] : undefined;
}

/**
 * The marks of a message: `{name}`, `{n, plural, one {…} other {…}}`, `{n, ordinal}`,
 * `{who, select, f {…} other {…}}`, also inside the forms. Null when a brace is left open.
 */
function marksOf(text) {
  const marks = [];
  for (let at = text.search(/[{}]/); at >= 0;) {
    let depth = 0;
    let end = at;
    do {
      if (text[end] === "{") depth += 1;
      if (text[end] === "}") depth -= 1;
      end += 1;
    } while (depth > 0 && end < text.length);
    if (depth !== 0) return null;
    const [, name, kind, rest] =
      /^\{(\w+)(?:, (plural|select|ordinal)(?:, ?([\s\S]*))?)?\}$/.exec(text.slice(at, end)) ?? [];
    if (!name) return null;
    const forms = {};
    if (kind === "plural" || kind === "select") {
      const form = /\s*(=?\w+) \{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/y;
      let read = 0;
      for (let one = form.exec(rest); one; one = form.exec(rest)) {
        forms[one[1]] = one[2];
        read = form.lastIndex;
      }
      if (rest.slice(read).trim()) return null;
    }
    marks.push({ name, kind, forms });
    for (const inside of Object.values(forms)) {
      const inner = marksOf(inside);
      if (!inner) return null;
      marks.push(...inner);
    }
    const next = text.slice(end).search(/[{}]/);
    at = next < 0 ? -1 : end + next;
  }
  return marks;
}

const unique = (values) => [...new Set(values)].sort().join(" ");
const tagsOf = (text) => text.match(/<\/?\w+>/g) ?? [];

/** What would break on the screen if this translation were shown. */
export function problemsOf(lang, en, said) {
  if (typeof said !== "string" || !said.trim()) return ["empty"];
  const problems = [];
  const [wanted, given] = [marksOf(en), marksOf(said)];
  if (!given) return ["markers: a brace is open or a mark is not readable"];
  const names = (marks) => unique((marks ?? []).map(({ name }) => name));
  if (names(wanted) !== names(given)) problems.push(`markers: ${names(wanted)} → ${names(given)}`);

  const { pluralCategories } = new Intl.PluralRules(lang).resolvedOptions();
  for (const { name, kind, forms } of given) {
    if (kind !== "plural" && kind !== "select") continue;
    const keys = Object.keys(forms);
    if (!keys.includes("other")) problems.push(`${kind} of ${name} without "other"`);
    const choices = wanted?.find((one) => one.name === name && one.kind === "select")?.forms ?? {};
    const known = kind === "plural" ? pluralCategories : Object.keys(choices);
    const unknown = keys.filter((key) => !known.includes(key) && !/^=\d+$/.test(key));
    if (unknown.length) problems.push(`${kind} of ${name}: ${unknown.join(" ")}`);
  }

  if (unique(tagsOf(en)) !== unique(tagsOf(said)))
    problems.push(`tags: ${unique(tagsOf(en))} → ${unique(tagsOf(said))}`);
  if (en.split("|").length !== said.split("|").length) problems.push("parts split by |");
  if (/^\s/.test(en) !== /^\s/.test(said) || /\s$/.test(en) !== /\s$/.test(said))
    problems.push("space at the edge");
  for (const brand of BRANDS)
    if (en.includes(brand) && !said.includes(brand)) problems.push(`lost the name ${brand}`);
  return problems;
}

export function publishedLanguages(root = DEFAULT_ROOT) {
  const list = /LEGACY_PUBLISHED_LOCALES = \[([\s\S]*?)\]/.exec(read(root, MANIFEST))?.[1];
  if (!list) throw new Error(`Cannot find the published languages in ${MANIFEST}`);
  return [...list.matchAll(/"([^"]+)"/g)].map(([, lang]) => lang).filter((lang) => lang !== "es");
}

const dictionaryFile = (lang) => `${DICTIONARIES}/${lang}.words.json`;
export function readDictionary(lang, root = DEFAULT_ROOT) {
  return existsSync(path.join(root, dictionaryFile(lang)))
    ? JSON.parse(read(root, dictionaryFile(lang)))
    : {};
}

/** Every broken translation of a dictionary, found or not in the catalogs of today. */
export function checkDictionary(lang, dictionary) {
  return Object.entries(dictionary).flatMap(([en, found]) =>
    (found && typeof found === "object" ? Object.values(found) : [found]).flatMap((said) =>
      problemsOf(lang, en, said).map((problem) => ({ lang, en, said, problem })),
    ),
  );
}

export function coverageOf(texts, dictionary) {
  const groups = Object.fromEntries(GROUP_NAMES.map((name) => [name, { texts: 0, done: 0 }]));
  let done = 0;
  for (const text of texts) {
    const said = saidFor(dictionary, text) !== undefined;
    if (said) done += 1;
    for (const group of text.groups) {
      groups[group].texts += 1;
      if (said) groups[group].done += 1;
    }
  }
  const english = new Set(texts.map(({ en }) => en));
  const unused = Object.keys(dictionary).filter((en) => !english.has(en));
  return { texts: texts.length, done, groups, unused };
}

/** Rows for a translator, numbered from 1: see `--merge`. */
export function batchOf(texts, dictionary, group, all = false) {
  if (group !== "tudo" && !GROUP_NAMES.includes(group))
    throw new Error(`Unknown group ${group}. Use tudo, ${GROUP_NAMES.join(", ")}.`);
  return texts
    .filter((text) => group === "tudo" || text.groups.has(group))
    .map((text) => ({ text, say: saidFor(dictionary, text) ?? "" }))
    .filter(({ say }) => all || !say)
    .map(({ text: { pt, en, es, where }, say }, i) => ({ n: i + 1, pt, en, es, where, say }));
}

export function answered(rows, answers) {
  const missing = Object.keys(answers).filter((n) => !rows.some((row) => String(row.n) === n));
  if (missing.length) throw new Error(`The batch has no row ${missing.join(", ")}.`);
  return rows.map((row) => ({ ...row, say: answers[row.n] ?? row.say }));
}

/** One plain text when every sense is said alike, one per Portuguese text when not. */
export function mergeBatch(texts, dictionary, rows) {
  const senses = new Map();
  for (const { en, pt } of texts) senses.set(en, [...(senses.get(en) ?? []), pt]);
  const result = { ...dictionary };
  for (const { en, pt, say } of rows) {
    if (!say?.trim()) continue;
    const known = senses.get(en) ?? [pt];
    const before = result[en];
    const said = Object.fromEntries(
      known
        .map((one) => [one, one === pt ? say : typeof before === "string" ? before : before?.[one]])
        .filter(([, text]) => text !== undefined),
    );
    const alike =
      new Set(Object.values(said)).size === 1 && Object.keys(said).length === known.length;
    result[en] = alike ? say : said;
  }
  return sorted(result);
}

const sorted = (dictionary) =>
  Object.fromEntries(Object.entries(dictionary).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

function main(args) {
  const option = (name) => {
    const at = args.indexOf(name);
    return at < 0 ? undefined : args.slice(at + 1);
  };
  const root = path.resolve(option("--root")?.[0] ?? process.cwd());
  const { catalogs, outside } = readCatalogs(root);
  const texts = textsOf(catalogs);
  const published = publishedLanguages();
  const speaks = (lang) => {
    if (!published.includes(lang)) throw new Error(`${lang} is not a published language.`);
    return lang;
  };
  const save = (lang, dictionary) => {
    const file = path.join(process.cwd(), dictionaryFile(lang));
    writeFileSync(file, `${JSON.stringify(sorted(dictionary), null, 2)}\n`, "utf8");
  };

  if (args.includes("--batch")) {
    const [lang, group = "tudo"] = option("--batch");
    const rows = batchOf(texts, readDictionary(speaks(lang)), group, args.includes("--all"));
    process.stdout.write(`[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
    return;
  }
  if (args.includes("--merge")) {
    const [lang, file, answers] = option("--merge");
    const batch = JSON.parse(readFileSync(file, "utf8"));
    const rows =
      answers && !answers.startsWith("--")
        ? answered(batch, JSON.parse(readFileSync(answers, "utf8")))
        : batch;
    const broken = rows
      .filter(({ say }) => say?.trim())
      .flatMap(({ en, say }) =>
        problemsOf(speaks(lang), en, say).map((one) => `${en} → ${say}: ${one}`),
      );
    if (broken.length) throw new Error(`Nothing was written.\n${broken.join("\n")}`);
    save(lang, mergeBatch(texts, readDictionary(lang), rows));
  }
  if (args.includes("--prune")) {
    const lang = speaks(option("--prune")[0]);
    const dictionary = readDictionary(lang);
    for (const en of coverageOf(texts, dictionary).unused) delete dictionary[en];
    save(lang, dictionary);
  }

  const rows = published.map((lang) => {
    const dictionary = readDictionary(lang);
    return { lang, ...coverageOf(texts, dictionary), problems: checkDictionary(lang, dictionary) };
  });
  const unread = catalogs.flatMap(({ file, unread: keys }) => keys.map((key) => `${file} ${key}`));
  const problems = rows.flatMap((row) => row.problems);
  if (args.includes("--json")) {
    process.stdout.write(`${JSON.stringify({ rows, outside, unread }, null, 2)}\n`);
  } else {
    const cell = (value) => String(value).padStart(9);
    const line = (name, cells) => `${name.padEnd(8)}${cells.map(cell).join("")}\n`;
    const total = coverageOf(texts, {});
    process.stdout.write(line("", ["total", ...GROUP_NAMES, "sem uso"]));
    process.stdout.write(
      line("textos", [texts.length, ...GROUP_NAMES.map((one) => total.groups[one].texts), ""]),
    );
    for (const { lang, done, groups, unused } of rows)
      process.stdout.write(
        line(lang, [done, ...GROUP_NAMES.map((one) => groups[one].done), unused.length]),
      );
    process.stdout.write(
      `\n${catalogs.length} catálogos. Fora do mecanismo (ficam em inglês nos outros idiomas): ${outside.length} listas, ${outside.reduce((sum, { texts: n }) => sum + n, 0)} textos.\n`,
    );
    for (const { lang, en, said, problem } of problems)
      process.stdout.write(`${lang}: ${problem}\n  ${en}\n  ${said}\n`);
    for (const key of unread) process.stdout.write(`não lido: ${key}\n`);
  }
  if (args.includes("--check") && (problems.length || unread.length)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  }
}
