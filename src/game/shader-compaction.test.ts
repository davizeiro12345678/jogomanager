import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import {
  compactProjectShader,
  compactThreeShader,
  tightenGlsl,
} from "../../scripts/compact-shader-source";

const THREE_BUILD = path.resolve("node_modules/three/build/three.module.js");
const LIBRARIES = [
  "node_modules/n8ao/dist/N8AO.js",
  "node_modules/postprocessing/build/index.js",
].map((file) => path.resolve(file));
const PROJECT = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
  .map((file) => path.resolve("src", file));
const read = (file: string) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
/** Every shader file outside the engine, before and after. Parsed once. */
const COMPACTED = [...PROJECT, ...LIBRARIES].flatMap((file) => {
  const before = read(file);
  const after = compactProjectShader(before, file);
  return after === null ? [] : [{ file, before, after }];
});

/** Reads shader text the way a GLSL compiler does, independently of the
 * compactor: comments are spaces, directives are whole lines. */
function tokens(shader: string): string[] {
  const plain = shader.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (comment) =>
    comment.startsWith("//") ? "" : comment.replace(/[^\n]/g, "") || " ",
  );
  return plain.split("\n").flatMap((line) => {
    const directive = line.trim();
    if (directive.startsWith("#")) return [directive, "\n"];
    const found = line.match(
      /[A-Za-z_]\w*|\.?\d(?:[eE][+-]|[\w.])*|\+\+|--|<<|>>|[<>=!]=|&&|\|\||\^\^|[-+*/%&|^]=|\S/g,
    );
    return [...(found ?? []), "\n"];
  });
}

type Literal = { text: string; expressions: string[] };
function shaderLiterals(source: string, file: string): Literal[] {
  const kind = /\.js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TSX;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind);
  const found: Literal[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) found.push({ text: node.text, expressions: [] });
    if (ts.isTemplateExpression(node))
      found.push({
        // An unknown value stands between the parts, with the spaces around it.
        text: node.head.text + node.templateSpans.map((span) => ` § ${span.literal.text}`).join(""),
        expressions: node.templateSpans.map((span) => span.expression.getText(tree)),
      });
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

function expectSameShaders(before: string, after: string, file: string) {
  const original = shaderLiterals(before, file);
  const compacted = shaderLiterals(after, file);
  expect(compacted.length, file).toBe(original.length);
  original.forEach((literal, index) => {
    const next = compacted[index]!;
    if (literal.text === next.text) return;
    expect(next.text.split("\n").length, file).toBe(literal.text.split("\n").length);
    expect(tokens(next.text), file).toEqual(tokens(literal.text));
  });
}

it("compacts the engine chunks without changing one token, line or the licence", () => {
  const source = readFileSync(THREE_BUILD, "utf8");
  const result = compactThreeShader(source, THREE_BUILD)!;
  expect(source.length - result.length).toBeGreaterThan(18_000);
  expect(result.split("*/")[0]).toBe(source.split("*/")[0]);
  expectSameShaders(source, result, THREE_BUILD);
  // The engine unrolls its own loops by matching this text.
  const unroll =
    /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\w+)\s*;\s*i\s*<\s*(\w+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  const loops = (code: string) =>
    shaderLiterals(code, THREE_BUILD).flatMap(({ text }) =>
      [...text.matchAll(unroll)].map((loop) => [loop[1], loop[2]]),
    );
  expect(loops(result)).toEqual(loops(source));
  expect(loops(result).length).toBeGreaterThan(10);
});

it("compacts project and postprocessing shaders without changing one token or line", () => {
  let saved = 0;
  for (const { file, before, after } of COMPACTED) {
    saved += before.length - after.length;
    expectSameShaders(before, after, file);
    // Compacting twice must change nothing more.
    expect(compactProjectShader(after, file), file).toBeNull();
  }
  expect(saved).toBeGreaterThan(24_000);
});

it("keeps every piece of shader text that some module looks up", () => {
  const engine = readFileSync(THREE_BUILD, "utf8");
  const compacted = [
    ...COMPACTED,
    { before: engine, after: compactThreeShader(engine, THREE_BUILD)! },
  ];
  const lookups = new Set<string>();
  for (const file of [...PROJECT, ...LIBRARIES])
    for (const call of read(file).matchAll(
      /\.(?:replace|replaceAll|includes|indexOf|split)\(\s*("(?:[^"\\\n]|\\.)*")/g,
    ))
      lookups.add(JSON.parse(call[1]!) as string);
  expect(lookups).toContain("vLowKit = lowKit;");
  const count = (code: string, text: string) => code.split(text).length;
  for (const text of lookups) {
    // Plain words and separators are not shader statements.
    if (!/\w.*[;=(){}]/.test(text) || tightenGlsl([text])[0] === text) continue;
    for (const { before, after } of compacted)
      expect(count(after, text), text).toBe(count(before, text));
  }
});

it("joins characters only when they stay separate tokens", () => {
  expect(tightenGlsl(["a = b - -c + +d / e;\n  return .5 * x;  \n"])).toEqual([
    "a=b- -c+ +d/e;\nreturn .5*x;\n",
  ]);
  expect(tightenGlsl(["float a; // half\n/* two\n lines */ vec3 b;/* c */int d;"])).toEqual([
    "float a;\n\nvec3 b;int d;",
  ]);
  expect(tightenGlsl(["  #define F(x) ( x + 1. ) // n\n  y = F( 2. );"])).toEqual([
    "#define F(x) ( x + 1. ) // n\ny=F(2.);",
  ]);
  // A comment or directive that runs into an expression keeps hiding it.
  expect(tightenGlsl(["a = 1.; // was ", " + b\n  c = ", " ;"])).toEqual([
    "a=1.;// was ",
    " + b\nc= ",
    " ;",
  ]);
  expect(tightenGlsl(["#define N ", " + 1\n x = N ;"])).toEqual(["#define N ", " + 1\nx=N;"]);
});

it("leaves prose, markup, escaped templates and other packages untouched", () => {
  const file = "/project/src/copy.ts";
  expect(
    compactThreeShader(
      "const x = `value ${dynamic}`; const ShaderChunk = {x};",
      "/project/node_modules/three/build/three.module.js",
    ),
  ).toBeNull();
  expect(compactThreeShader('export default "data";', "/project/src/app.ts")).toBeNull();
  expect(compactProjectShader("const a = `\n  Hello;\n  // not code\n`;", file)).toBeNull();
  expect(compactProjectShader("const s = `\n  float a = 1.0;\\n  `;", file)).toBeNull();
  const shader = "const s = `\n  // why\n  float a = ${\n    scale\n  };\n  a += 1.0; // keep\n`;";
  expect(compactProjectShader(shader, file)).toBe(
    "const s = `\n\nfloat a= ${\n    scale\n  };\na+=1.0;\n`;",
  );
  expect(compactProjectShader(shader, "/project/node_modules/x/src/a.ts")).toBeNull();
});
