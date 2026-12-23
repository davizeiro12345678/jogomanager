import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { compactProjectShader, compactThreeShader } from "../../scripts/compact-shader-source";

it("compacts shipping shader indentation while preserving every token, line and engine licence", () => {
  const file = path.resolve("node_modules/three/build/three.module.js"),
    source = readFileSync(file, "utf8");
  const result = compactThreeShader(source, file)!;
  expect(result.length).toBeLessThan(source.length - 1000);
  expect(result.split("*/")[0]).toBe(source.split("*/")[0]);
  const literals = (code: string) => {
    const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    return new Map(
      ast.statements
        .flatMap((s) => (ts.isVariableStatement(s) ? [...s.declarationList.declarations] : []))
        .flatMap((d) =>
          d.initializer && ts.isStringLiteralLike(d.initializer)
            ? [[d.name.getText(ast), d.initializer.text] as const]
            : [],
        ),
    );
  };
  const before = literals(source),
    after = literals(result);
  expect([...after.keys()]).toEqual([...before.keys()]);
  for (const [name, text] of before) {
    const previous = text.split("\n"),
      next = after.get(name)!.split("\n");
    expect(next).toHaveLength(previous.length);
    expect(next.join("\n").replace(/\s/g, "")).toBe(previous.join("\n").replace(/\s/g, ""));
  }
});
it("leaves interpolation, escaped shaders and non-shader modules untouched", () => {
  expect(
    compactThreeShader(
      "const x = `value ${dynamic}`; const ShaderChunk = {x};",
      "/project/node_modules/three/build/three.module.js",
    ),
  ).toBeNull();
  expect(compactThreeShader('export default "data";', "/project/src/app.ts")).toBeNull();
});

it("compacts every project shader without touching a token, a line or other text", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
    .map((file) => path.join("src", file));
  let saved = 0;
  for (const file of files) {
    const source = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    const result = compactProjectShader(source, path.resolve(file));
    if (result === null) continue;
    saved += source.length - result.length;
    const before = source.split("\n");
    const after = result.split("\n");
    expect(after, file).toHaveLength(before.length);
    after.forEach((line, index) => {
      if (line === before[index]) return;
      const original = before[index]!.trim();
      // Either the same line without its indentation, or a comment line emptied.
      if (line === "") expect(original, `${file}:${index + 1}`).toMatch(/^(?:\/\/.*)?$/);
      else expect(line, `${file}:${index + 1}`).toBe(before[index]!.replace(/^[ \t]+/, ""));
    });
    // Compacting twice must change nothing more.
    expect(compactProjectShader(result, path.resolve(file)), file).toBeNull();
  }
  expect(saved).toBeGreaterThan(8000);
});
it("leaves prose, markup and escaped templates of the project untouched", () => {
  const file = "/project/src/copy.ts";
  expect(compactProjectShader("const a = `\n  Hello;\n  // not code\n`;", file)).toBeNull();
  expect(compactProjectShader("const s = `\n  float a = 1.0;\\n  `;", file)).toBeNull();
  const shader = "const s = `\n  // why\n  float a = ${\n    scale\n  };\n  a += 1.0; // keep\n`;";
  expect(compactProjectShader(shader, file)).toBe(
    "const s = `\n\nfloat a = ${\n    scale\n  };\na += 1.0; // keep\n`;",
  );
  expect(compactProjectShader(shader, "/project/node_modules/x/a.ts")).toBeNull();
});
