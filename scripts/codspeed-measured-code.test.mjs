import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

const recorder = new URL("./codspeed-measured-code.mjs", import.meta.url).href;
const scratch = mkdtempSync(join(tmpdir(), "codspeed-code-test-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

function project(name, files) {
  const root = join(scratch, name);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  return root;
}

/** Module hooks are process-wide, so each recording runs in its own process. */
function record(root, entry = "src/entry.mjs") {
  const script = `
    import { recordMeasuredCode } from ${JSON.stringify(recorder)};
    const finish = recordMeasuredCode(${JSON.stringify(root)});
    await import(${JSON.stringify(pathToFileURL(join(root, entry)).href)});
    process.stdout.write(JSON.stringify(finish()));
  `;
  return JSON.parse(
    execFileSync(process.execPath, ["--input-type=module", "--eval", script], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }),
  );
}

const manifest = JSON.stringify({ type: "module", dependencies: { a: "1" } });
const base = {
  "package.json": manifest,
  "tsconfig.json": "{}",
  "src/entry.mjs": `
    import { readFileSync } from "node:fs";
    import "./static.mjs";
    await import("./dynamic.mjs");
    readFileSync(new URL("./kernel.wasm", import.meta.url));
  `,
  "src/static.mjs": "export const a = 1;",
  "src/dynamic.mjs": "export const b = 2;",
  "src/kernel.wasm": "binary",
  "src/unused.mjs": "export const c = 3;",
};

describe("record of the code a benchmark suite executes", () => {
  it("lists static imports, dynamic imports and data files with their hashes", () => {
    const code = record(project("all", base));
    assert.deepEqual(Object.keys(code), [
      "package.json",
      "src/dynamic.mjs",
      "src/entry.mjs",
      "src/kernel.wasm",
      "src/static.mjs",
      "tsconfig.json",
    ]);
    assert.equal(code["src/static.mjs"], sha256(base["src/static.mjs"]));
    assert.equal(code["src/kernel.wasm"], sha256("binary"));
  });

  it("changes when a data file or the compiler options change", () => {
    const original = record(project("before", base));
    const wasm = record(project("wasm", { ...base, "src/kernel.wasm": "binary2" }));
    assert.notEqual(wasm["src/kernel.wasm"], original["src/kernel.wasm"]);
    const options = record(project("options", { ...base, "tsconfig.json": '{"x":1}' }));
    assert.notEqual(options["tsconfig.json"], original["tsconfig.json"]);
  });

  it("ignores manifest edits that cannot change how the modules run", () => {
    const original = record(project("manifest-a", base));
    const bumped = JSON.stringify({ type: "module", dependencies: { a: "2" } });
    const sameRun = record(project("manifest-b", { ...base, "package.json": bumped }));
    assert.equal(sameRun["package.json"], original["package.json"]);
    const aliased = JSON.stringify({ type: "module", imports: { "#x": "./src/static.mjs" } });
    const otherRun = record(project("manifest-c", { ...base, "package.json": aliased }));
    assert.notEqual(otherRun["package.json"], original["package.json"]);
  });

  it("includes the manifest that decides how a nested module runs", () => {
    const nested = (name, type) =>
      record(project(name, { ...base, "src/package.json": JSON.stringify({ type, name }) }));
    const original = nested("nested-a", "module");
    assert.ok(Object.hasOwn(original, "src/package.json"));
    assert.equal(nested("nested-b", "module")["src/package.json"], original["src/package.json"]);
    const unset = nested("nested-c", undefined);
    assert.notEqual(unset["src/package.json"], original["src/package.json"]);
  });

  it("records a checkout that itself lives below a node_modules folder", () => {
    const code = record(project("node_modules/checkout", base));
    assert.ok(Object.hasOwn(code, "src/static.mjs"));
  });

  it("leaves the shared dependencies out", () => {
    const root = project("dependencies", {
      ...base,
      "src/entry.mjs": 'import "dep";',
      "node_modules/dep/package.json": '{"name":"dep","type":"module","exports":"./index.js"}',
      "node_modules/dep/index.js": "export {};",
    });
    assert.deepEqual(Object.keys(record(root)), ["package.json", "src/entry.mjs", "tsconfig.json"]);
  });

  it("refuses a checkout that executes the modules of another one", () => {
    const other = project("other", base);
    const mixed = project("mixed", {
      ...base,
      "src/entry.mjs": `import ${JSON.stringify(pathToFileURL(join(other, "src/static.mjs")).href)};`,
    });
    assert.throws(
      () => record(mixed),
      (error) => /outside the measured checkout/.test(String(error.stderr)),
    );
  });
});
