/**
 * What an expression of the interface may be worth, read from the source and
 * without running it. It follows constants, conditions, small functions and
 * other files of the project, so that a value is the same wherever it is kept.
 */
import path from "node:path";
import ts from "typescript";

/** Stands for a number that is only known when the page runs. */
export const SOME = "9";
/** Stands for a time read from the tokens: it is already on the scale. */
const FROM_TOKEN = "0";
/** Enough for what people write; keeps a crossed list from growing for ever. */
const MANY = 16;
const DEEP = 12;

const isToken = (node) => ts.isCallExpression(node) && node.expression.getText() === "motionTime";
const isEither = (kind) =>
  kind === ts.SyntaxKind.BarBarToken ||
  kind === ts.SyntaxKind.QuestionQuestionToken ||
  kind === ts.SyntaxKind.AmpersandAmpersandToken;

const isNothing = (node) =>
  (ts.isIdentifier(node) && node.text === "undefined") ||
  ts.isObjectLiteralExpression(node) ||
  ts.isFunctionLike(node) ||
  [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(
    node.kind,
  );

/** The name a property is written with: `a`, `"a"` or `["a" as string]`. */
export function nameOf(node) {
  if (!node) return null;
  if (ts.isComputedPropertyName(node) || ts.isAsExpression(node)) return nameOf(node.expression);
  return ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : null;
}

/** @param {(file: string) => string | undefined} read */
export function createReader(read) {
  const modules = new Map();

  function open(file, source = read(file)) {
    if (modules.has(file)) return modules.get(file);
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const module = { file, ast, names: new Map(), imports: new Map(), exports: [] };
    modules.set(file, module);
    const define = (name, node) =>
      module.names.set(name, [...(module.names.get(name) ?? []), node]);
    const visit = (node) => {
      const isGiven = ts.isParameter(node) || ts.isBindingElement(node);
      if ((isGiven || ts.isVariableDeclaration(node)) && ts.isIdentifier(node.name)) {
        if (node.initializer) define(node.name.text, node.initializer);
        // Its default is only one of the values it may be given.
        if (isGiven) define(node.name.text, node);
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isIdentifier(node.left)
      )
        define(node.left.text, node.right);
      if (ts.isFunctionDeclaration(node) && node.name) define(node.name.text, node);
      if (ts.isExportAssignment(node)) define("default", node.expression);
      if (ts.isImportDeclaration(node) && node.importClause) {
        const from = node.moduleSpecifier.text;
        const { name, namedBindings } = node.importClause;
        if (name) module.imports.set(name.text, { from, name: "default" });
        if (namedBindings && ts.isNamespaceImport(namedBindings))
          module.imports.set(namedBindings.name.text, { from, name: "*" });
        else
          for (const each of namedBindings?.elements ?? [])
            module.imports.set(each.name.text, {
              from,
              name: (each.propertyName ?? each.name).text,
            });
      }
      if (ts.isExportDeclaration(node)) {
        const from = node.moduleSpecifier?.text;
        if (!node.exportClause) module.exports.push({ from, name: "*", as: "*" });
        else if (ts.isNamedExports(node.exportClause))
          for (const each of node.exportClause.elements)
            module.exports.push({
              from,
              name: (each.propertyName ?? each.name).text,
              as: each.name.text,
            });
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
    return module;
  }

  function neighbour(module, specifier) {
    const base = specifier.startsWith("@/")
      ? `src/${specifier.slice(2)}`
      : specifier.startsWith(".")
        ? path.posix.join(path.posix.dirname(module.file), specifier)
        : null;
    const file =
      base &&
      ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
        .map((end) => base + end)
        .find((each) => /\.tsx?$/.test(each) && read(each) !== undefined);
    return file ? open(file) : null;
  }

  /** Where a name comes from, in this file or in the one it is imported from. */
  function definitions(module, name, depth) {
    if (depth > DEEP) return [];
    const own = module.names.get(name);
    if (own) return own.map((node) => ({ node, module }));
    const imported = module.imports.get(name);
    const from = imported && neighbour(module, imported.from);
    return from ? exported(from, imported.name, depth + 1) : [];
  }

  function exported(module, name, depth) {
    if (depth > DEEP) return [];
    const renamed = module.exports.filter((each) => each.as === name || each.as === "*");
    const found = renamed.flatMap((each) => {
      const wanted = each.as === "*" ? name : each.name;
      if (!each.from) return definitions(module, wanted, depth + 1);
      const from = neighbour(module, each.from);
      return from ? exported(from, wanted, depth + 1) : [];
    });
    return found.length ? found : definitions(module, name, depth + 1);
  }

  /**
   * The plain values behind an expression, each with the file it is in. Where
   * the trail ends without one, the expression itself: a value nobody knows.
   */
  function follow(node, module, depth = 0) {
    const found = depth > DEEP ? [] : behind(node, module, depth);
    return found.length ? found : [{ node, module }];
  }

  function behind(node, module, depth) {
    const next = (each, where = module) => follow(each, where, depth + 1);
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isNonNullExpression(node)
    )
      return next(node.expression);
    if (ts.isConditionalExpression(node)) return [...next(node.whenTrue), ...next(node.whenFalse)];
    if (ts.isBinaryExpression(node) && isEither(node.operatorToken.kind))
      return [...next(node.left), ...next(node.right)];
    if (ts.isIdentifier(node))
      return definitions(module, node.text, depth).flatMap((found) =>
        next(found.node, found.module),
      );
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const key = ts.isPropertyAccessExpression(node)
        ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression)
          ? node.argumentExpression.text
          : null;
      const space = ts.isIdentifier(node.expression) && module.imports.get(node.expression.text);
      if (space && space.name === "*" && key) {
        const from = neighbour(module, space.from);
        return (from ? exported(from, key, depth) : []).flatMap((found) =>
          next(found.node, found.module),
        );
      }
      return next(node.expression).flatMap((found) =>
        members(found, key).flatMap((each) => next(each, found.module)),
      );
    }
    // `const { slow } = TIMES`: the part of the constant it takes.
    if (ts.isBindingElement(node) && ts.isVariableDeclaration(node.parent.parent)) {
      const { initializer } = node.parent.parent;
      return (initializer ? next(initializer) : []).flatMap((found) =>
        members(found, nameOf(node.propertyName ?? node.name)).flatMap((each) =>
          next(each, found.module),
        ),
      );
    }
    if (ts.isCallExpression(node) && !isToken(node)) {
      const own = next(node.expression).flatMap((found) =>
        returned(found.node).flatMap((each) => next(each, found.module)),
      );
      if (own.length) return own;
      // A function from elsewhere gives back something made of what it takes:
      // `useMemo(() => value)`, `[one, other].join(", ")`.
      const taken = ts.isPropertyAccessExpression(node.expression)
        ? [node.expression.expression, ...node.arguments]
        : [...node.arguments];
      return taken
        .flatMap((each) => next(each))
        .flatMap((found) => {
          const inside = [...returned(found.node), ...members(found, null)];
          return inside.length ? inside.flatMap((each) => next(each, found.module)) : [found];
        });
    }
    return [{ node, module }];
  }

  /** Every text an expression may be, with SOME for what the source does not say. */
  function texts(node, module, depth = 0) {
    if (depth > DEEP) return [SOME];
    const inner = (each, where) => {
      const found = texts(each, where, depth + 1);
      return found.length ? found : [SOME];
    };
    const cross = (left, right) =>
      [...new Set(left.flatMap((a) => right.map((b) => a + b)))].slice(0, MANY);
    const all = follow(node, module, depth).flatMap(({ node: value, module: where }) => {
      if (ts.isStringLiteralLike(value) || ts.isNumericLiteral(value)) return [value.text];
      if (isToken(value)) return [FROM_TOKEN];
      if (ts.isTemplateExpression(value))
        return value.templateSpans.reduce(
          (sofar, span) => cross(cross(sofar, inner(span.expression, where)), [span.literal.text]),
          [value.head.text],
        );
      if (ts.isPrefixUnaryExpression(value)) return inner(value.operand, where);
      if (ts.isBinaryExpression(value)) {
        const sides = [inner(value.left, where), inner(value.right, where)];
        const isSum = value.operatorToken.kind === ts.SyntaxKind.PlusToken;
        if (isSum && sides.some((side) => side.some((text) => Number.isNaN(Number(text)))))
          return cross(...sides);
        return [/\bmotionTime\(/.test(value.getText()) ? FROM_TOKEN : SOME];
      }
      return isNothing(value) ? [] : [SOME];
    });
    return [...new Set(all)];
  }

  return { open, follow, texts };
}

/** What sits under a key of an object or a list; all of it for an unknown key. */
export function members({ node }, key) {
  if (ts.isArrayLiteralExpression(node)) return [...node.elements];
  if (!ts.isObjectLiteralExpression(node)) return [];
  return node.properties.flatMap((each) => {
    if (key !== null && nameOf(each.name) !== key) return [];
    if (ts.isPropertyAssignment(each)) return [each.initializer];
    if (ts.isShorthandPropertyAssignment(each)) return [each.name];
    return ts.isMethodDeclaration(each) ? [each] : [];
  });
}

function returned(node) {
  if (!ts.isFunctionLike(node) || !node.body) return [];
  if (!ts.isBlock(node.body)) return [node.body];
  const found = [];
  const visit = (each) => {
    if (ts.isReturnStatement(each) && each.expression) found.push(each.expression);
    if (!ts.isFunctionLike(each)) ts.forEachChild(each, visit);
  };
  ts.forEachChild(node.body, visit);
  return found;
}
