import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import ts from "typescript";

/** Two characters that would read as one longer token, or open a comment. */
const JOINS = new Set(
  "++ -- // /* */ << >> <= >= == != && || ^^ += -= *= /= %= &= |= ^=".split(" "),
);
const WORD = /[\w.]/;

/**
 * Drops comments and every space no GLSL token needs. Tokens, their order and
 * all line breaks stay, so driver error messages keep pointing at the right
 * line and `#` directives, which end at the line break, are copied unchanged.
 *
 * `parts` are the literal pieces around `${}` expressions. What an expression
 * writes is unknown here, so a space beside one is kept. Text in `keep` is also
 * copied unchanged: other code searches for it.
 */
export function tightenGlsl(parts: readonly string[], keep: readonly string[] = []): string[] {
  // A comment or directive may continue on the other side of an expression.
  let mode: "code" | "line" | "block" | "directive" = "code";
  return parts.map((text, index) => {
    const last = index === parts.length - 1;
    let out = "";
    // "$" stands for the unknown end of the expression before this part.
    let previous = index ? "$" : "\n";
    let gap = false;
    let at = 0;
    const copyTo = (end: number) => {
      out += text.slice(at, end);
      at = end;
    };
    while (at < text.length) {
      const next = text[at]!;
      if (mode === "block") {
        const end = text.indexOf("*/", at);
        copyTo(end < 0 ? text.length : end + 2);
        if (end >= 0) mode = "code";
        previous = "/";
      } else if (mode !== "code") {
        const end = text.indexOf("\n", at);
        copyTo(end < 0 ? text.length : end);
        if (end >= 0) mode = "code";
        if (end >= 0 || last) out = out.replace(/[ \t\r]+$/, "");
      } else if (next === "\n") {
        out += next;
        previous = next;
        gap = false;
        at++;
      } else if (/\s/.test(next)) {
        gap = true;
        at++;
      } else if (next === "#" && previous === "\n") {
        mode = "directive";
      } else if (text.startsWith("//", at)) {
        const end = text.indexOf("\n", at);
        gap = false;
        // Text added after this literal would leave the comment with it.
        if (end < 0) mode = "line";
        else at = end;
      } else if (text.startsWith("/*", at)) {
        const end = text.indexOf("*/", at);
        if (end < 0) mode = "block";
        else {
          const breaks = text.slice(at, end).replace(/[^\n]/g, "");
          out += breaks;
          if (breaks) previous = "\n";
          gap = !breaks;
          at = end + 2;
        }
      } else {
        const kept = keep.find((exact) => text.startsWith(exact, at));
        const needed =
          previous === "$" ||
          kept !== undefined ||
          (WORD.test(previous) && WORD.test(next)) ||
          JOINS.has(previous + next);
        if (gap && previous !== "\n" && needed) out += " ";
        gap = false;
        copyTo(at + (kept?.length ?? 1));
        previous = text[at - 1]!;
      }
    }
    if (gap && !last && previous !== "\n") out += " ";
    return out;
  });
}

/**
 * Engine text that drei replaces at run time, such as the tint of its contact
 * shadows. A replacement that finds nothing fails silently: the program still
 * links and only the picture is wrong. Read from the installed copy, so an
 * upgrade cannot leave the list behind.
 */
function engineLookups(threeBuild: string): string[] {
  const drei = path.resolve(path.dirname(threeBuild), "../../@react-three/drei");
  if (!existsSync(drei)) return [];
  const found = new Set<string>();
  for (const name of readdirSync(drei, { recursive: true, encoding: "utf8" })) {
    if (!/(?<!\.cjs)\.js$/.test(name) || /node_modules/.test(name)) continue;
    const source = readFileSync(path.join(drei, name), "utf8");
    if (!/Shader/.test(source)) continue;
    const tree = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    for (const text of searchedText(tree)) found.add(text);
  }
  return [...found];
}

/** Compact the registered chunks and materials of the three.js build. */
export function compactThreeShader(source: string, id: string): string | null {
  if (!/[\\/]node_modules[\\/]three[\\/]build[\\/]three\.(?:module|core)\.js$/.test(id))
    return null;
  const file = ts.createSourceFile(id, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const declarations = file.statements.flatMap((statement) =>
    ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : [],
  );
  const registry = declarations.find(
    (declaration) => declaration.name.getText(file) === "ShaderChunk",
  )?.initializer;
  if (!registry || !ts.isObjectLiteralExpression(registry)) return null;
  const names = new Set(
    registry.properties.flatMap((property) =>
      ts.isShorthandPropertyAssignment(property)
        ? [property.name.text]
        : ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer)
          ? [property.initializer.text]
          : [],
    ),
  );
  const keep = engineLookups(id);
  const edits: Edit[] = [];
  for (const declaration of declarations) {
    const literal = declaration.initializer;
    if (
      !names.has(declaration.name.getText(file)) ||
      !literal ||
      !ts.isStringLiteralLike(literal) ||
      literal.text.includes("\\")
    )
      continue;
    const [value] = tightenGlsl([literal.text], keep);
    if (value !== literal.text)
      edits.push({ start: literal.getStart(file), end: literal.end, value: JSON.stringify(value) });
  }
  return applyEdits(source, edits);
}

type Edit = { start: number; end: number; value: string };

function applyEdits(source: string, edits: Edit[]): string | null {
  if (!edits.length) return null;
  edits.sort((a, b) => b.start - a.start);
  for (const edit of edits)
    source = source.slice(0, edit.start) + edit.value + source.slice(edit.end);
  return source;
}

const PROJECT_GLSL = /\b(?:float|u?int|[iub]?vec[234]|mat[234])\s+\w+\s*(?:=|;|\()/;
/** Shaders written in this project and by the postprocessing libraries. */
const SHADER_FILES =
  /[\\/]node_modules[\\/](?:n8ao|postprocessing|@react-three[\\/]drei)[\\/].*\.js$|^(?!.*[\\/]node_modules[\\/]).*[\\/]src[\\/].*\.tsx?$/;

/** Text this file looks up in a shader; compacting it would lose the match. A
 * pattern cannot be kept this way: write its spaces as optional. */
function searchedText(tree: ts.SourceFile): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      /^(?:replace|replaceAll|includes|indexOf|lastIndexOf|split)$/.test(
        node.expression.name.text,
      ) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      const exact = node.arguments[0].text;
      if (tightenGlsl([exact])[0] !== exact) found.push(exact);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

/** The same treatment for shaders kept in template literals. */
export function compactProjectShader(source: string, id: string): string | null {
  const file = id.replace(/\?.*$/, "");
  if (!SHADER_FILES.test(file) || !PROJECT_GLSL.test(source)) return null;
  const kind = file.endsWith(".js")
    ? ts.ScriptKind.JS
    : file.endsWith("x")
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind);
  const keep = searchedText(tree);
  const edits: Edit[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      const text = source.slice(node.getStart(tree), node.end);
      // The literal parts only: code inside ${} is not shader text.
      const parts = ts.isTemplateExpression(node)
        ? [node.head, ...node.templateSpans.map((span) => span.literal)]
        : [node];
      // Positions between the delimiters: ` or } before, ` or ${ after.
      const spans = parts.map((part, index) => ({
        start: part.getStart(tree) + 1,
        end: part.end - (index === parts.length - 1 ? 1 : 2),
      }));
      const raw = spans.map((span) => source.slice(span.start, span.end));
      // An escape is not the character the shader compiler will read.
      if (PROJECT_GLSL.test(text) && text.includes(";") && !raw.some((part) => part.includes("\\")))
        tightenGlsl(raw, keep).forEach((value, index) => {
          if (value !== raw[index]) edits.push({ ...spans[index]!, value });
        });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return applyEdits(source, edits);
}

export function compactShaderSource(): Plugin {
  return {
    name: "pfm-compact-static-shader-source",
    apply: "build",
    enforce: "pre",
    applyToEnvironment: (environment) => environment.config.consumer === "client",
    transform(source, id) {
      const code = compactThreeShader(source, id) ?? compactProjectShader(source, id);
      return code === null ? null : { code, map: null };
    },
  };
}
