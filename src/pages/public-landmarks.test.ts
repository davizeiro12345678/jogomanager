import { readFileSync } from "node:fs";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";

const publicPages = [
  { path: "/cadastro", file: "./cadastro.tsx", component: "CadastroPage" },
  { path: "/contato", file: "./contato.tsx", component: "ContatoPage" },
  { path: "/loja", file: "./loja.tsx", component: "LojaPage" },
  { path: "/produtos", file: "./produtos.tsx", component: "ProdutosPage" },
  { path: "/sobre", file: "./sobre.tsx", component: "SobrePage" },
  {
    path: "/termos and /privacidade",
    file: "../components/LegalArticle.tsx",
    component: "LegalArticle",
  },
] as const;

function parse(file: string) {
  const url = new URL(file, import.meta.url);
  return ts.createSourceFile(
    url.pathname,
    readFileSync(url, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

function exportedFunction(source: ts.SourceFile, name: string) {
  const declaration = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) &&
      node.name?.text === name &&
      Boolean(node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)),
  );
  expect(declaration, name + " must remain an exported function").toBeDefined();
  expect(declaration?.body, name + " must have a body").toBeDefined();
  return declaration!.body!;
}

function unparenthesized(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (ts.isParenthesizedExpression(current)) current = current.expression;
  return current;
}

function lastDirectReturn(block: ts.Block) {
  const statements = block.statements.filter(ts.isReturnStatement);
  expect(statements.length, "a returned page landmark must be present").toBeGreaterThan(0);
  const value = statements.at(-1)?.expression;
  expect(value, "the return must contain an expression").toBeDefined();
  return unparenthesized(value!);
}

/** Validate the actual JSX structure, never exact whitespace or source text. */
function expectSingleRootMain(expression: ts.Expression, source: ts.SourceFile) {
  const jsx = unparenthesized(expression);
  expect(ts.isJsxElement(jsx), "the page root must be an opening/closing JSX element").toBe(true);
  if (!ts.isJsxElement(jsx)) return;
  expect(jsx.openingElement.tagName.getText(source), "root page landmark").toBe("main");
  let mainCount = 0;
  const walk = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) && node.tagName.getText(source) === "main") mainCount++;
    ts.forEachChild(node, walk);
  };
  walk(jsx);
  expect(mainCount, "nested or duplicate main landmarks are forbidden").toBe(1);
}

describe("public page main landmarks", () => {
  for (const { path, file, component } of publicPages) {
    it(path + " renders content inside a single top-level main landmark", () => {
      const source = parse(file);
      expectSingleRootMain(lastDirectReturn(exportedFunction(source, component)), source);
    });
  }
});

describe("legal pages", () => {
  it.each([
    ["./termos.tsx", "TermosPage"],
    ["./privacidade.tsx", "PrivacidadePage"],
  ])("%s leaves the landmark to the shared legal page", (file, component) => {
    const source = parse(file);
    const jsx = lastDirectReturn(exportedFunction(source, component));
    const root = ts.isJsxElement(jsx) ? jsx.openingElement : jsx;
    expect(ts.isJsxOpeningElement(root) || ts.isJsxSelfClosingElement(root)).toBe(true);
    expect((root as ts.JsxOpeningLikeElement).tagName.getText(source)).toBe("LegalArticle");
    expect(source.getText()).not.toContain("<main");
  });
});

describe("profile empty state accessibility", () => {
  it("renders a main landmark when there is no saved career", () => {
    const source = parse("./perfil.tsx");
    const body = exportedFunction(source, "Perfil");
    const emptyState = body.statements.find(
      (node): node is ts.IfStatement =>
        ts.isIfStatement(node) && node.expression.getText(source) === "!career",
    );
    expect(emptyState, "the career-less branch must remain explicit").toBeDefined();
    const branch = emptyState!.thenStatement;
    const returned = ts.isBlock(branch)
      ? lastDirectReturn(branch)
      : ts.isReturnStatement(branch)
        ? unparenthesized(branch.expression!)
        : undefined;
    expect(returned, "the career-less branch must return a page").toBeDefined();
    expectSingleRootMain(returned!, source);
  });
});

describe("quick match main landmark across mutually exclusive states", () => {
  it("uses exactly one main in setup and one main in started mode", () => {
    const source = parse("../components/game/QuickMatchPage.tsx");
    const body = exportedFunction(source, "QuickMatchPage");
    const startedBranch = body.statements.find(
      (node): node is ts.IfStatement =>
        ts.isIfStatement(node) && node.expression.getText(source) === "started",
    );
    expect(startedBranch, "started-mode branch must be explicit").toBeDefined();
    expect(ts.isBlock(startedBranch!.thenStatement)).toBe(true);
    expectSingleRootMain(lastDirectReturn(startedBranch!.thenStatement as ts.Block), source);
    // The setup branch is the direct return following the started-mode branch.
    expectSingleRootMain(lastDirectReturn(body), source);
  });
});

describe("anonymous replay gallery", () => {
  it("uses a main landmark outside GameShell", () => {
    const source = parse("./replays.tsx");
    const body = exportedFunction(source, "ReplaysPage");
    const result = lastDirectReturn(body);
    expect(ts.isConditionalExpression(result), "career and anonymous page branches").toBe(true);
    if (!ts.isConditionalExpression(result)) return;
    expect(result.condition.getText(source)).toBe("career");
    const career = unparenthesized(result.whenTrue);
    expect(ts.isJsxElement(career)).toBe(true);
    if (ts.isJsxElement(career)) {
      expect(career.openingElement.tagName.getText(source)).toBe("GameShell");
      expect(
        career.children.some(
          (child) => ts.isJsxExpression(child) && child.expression?.getText(source) === "body",
        ),
        "the career branch must render its content inside GameShell",
      ).toBe(true);
    }
    expectSingleRootMain(result.whenFalse, source);
  });
});

describe("landmark assertion safeguards", () => {
  it("rejects a div root even when it contains a main child", () => {
    const source = ts.createSourceFile(
      "probe.tsx",
      "export function Test(){ return (<div><main>wrong wrapper</main></div>); }",
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    expect(() =>
      expectSingleRootMain(lastDirectReturn(exportedFunction(source, "Test")), source),
    ).toThrow();
  });
  it("rejects nested duplicate main landmarks", () => {
    const source = ts.createSourceFile(
      "probe.tsx",
      "export function Test(){ return (<main><main>duplicate</main></main>); }",
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    expect(() =>
      expectSingleRootMain(lastDirectReturn(exportedFunction(source, "Test")), source),
    ).toThrow();
  });
});
