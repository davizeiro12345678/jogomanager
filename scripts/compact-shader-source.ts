import type { Plugin } from "vite";
import ts from "typescript";

/** Compact registered GLSL indentation while preserving every token and line. */
export function compactThreeShader(source: string, id: string): string | null {
  if (/[\\/]node_modules[\\/]three[\\/]build[\\/]three\.(?:module|core)\.js$/.test(id)) {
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
    const replacements: { start: number; end: number; value: string }[] = [];
    for (const declaration of declarations) {
      const literal = declaration.initializer;
      if (
        !names.has(declaration.name.getText(file)) ||
        !literal ||
        !ts.isStringLiteralLike(literal)
      )
        continue;
      const value = compactLiteral(literal.text);
      if (value !== null)
        replacements.push({
          start: literal.getStart(file),
          end: literal.end,
          value: JSON.stringify(value),
        });
    }
    if (!replacements.length) return null;
    for (const edit of replacements.reverse())
      source = source.slice(0, edit.start) + edit.value + source.slice(edit.end);
    return source;
  }
  return null;
}

function compactLiteral(shader: string): string | null {
  // Keep all tokens and line boundaries. Skip escaped/preprocessor text.
  if (/[\\"']/.test(shader)) return null;
  const value = shader.replace(/\n[ \t]+/g, "\n");
  return value === shader ? null : value;
}

const PROJECT_GLSL = /\b(?:float|u?int|[iub]?vec[234]|mat[234])\s+\w+\s*(?:=|;|\()/;

/**
 * Same treatment for the shaders written in this project: drop indentation and
 * whole-line comments from GLSL template literals. Every line break stays, so
 * driver error messages keep pointing at the right line.
 */
export function compactProjectShader(source: string, id: string): string | null {
  const file = id.replace(/\?.*$/, "");
  if (!/[\\/]src[\\/].*\.tsx?$/.test(file) || !PROJECT_GLSL.test(source)) return null;
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind);
  const edits: { start: number; end: number; value: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      const start = node.getStart(tree);
      const text = source.slice(start, node.end);
      // The literal parts only: code inside ${} is not shader text.
      const parts = ts.isTemplateExpression(node)
        ? [node.head, ...node.templateSpans.map((span) => span.literal)]
        : [node];
      if (PROJECT_GLSL.test(text) && text.includes(";"))
        for (const part of parts) {
          const from = part.getStart(tree);
          const raw = source.slice(from, part.end);
          if (raw.includes("\\")) continue;
          const value = raw
            .replace(/(\r?\n)[ \t]*\/\/[^\r\n]*(?=\r?\n)/g, "$1")
            .replace(/(\r?\n)[ \t]+/g, "$1");
          if (value !== raw) edits.push({ start: from, end: part.end, value });
        }
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  if (!edits.length) return null;
  edits.sort((a, b) => b.start - a.start);
  for (const edit of edits)
    source = source.slice(0, edit.start) + edit.value + source.slice(edit.end);
  return source;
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
