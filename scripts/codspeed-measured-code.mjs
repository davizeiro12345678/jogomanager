import { createHash } from "node:crypto";
import fs from "node:fs";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { existsSync, readFileSync, realpathSync, statSync } = fs;
const FILE_READERS = ["readFileSync", "openSync", "readFile", "open", "createReadStream"];

/**
 * Only these manifest fields change how Node runs the checkout's own modules.
 * Dependency versions do not: both sides execute the same node_modules.
 */
function executionManifest(source) {
  const { type, imports, exports } = JSON.parse(source);
  return JSON.stringify({ type, imports, exports });
}

/**
 * Record every file of `directory` the process executes or reads from now on.
 * Call it before importing the code under measurement, in a process of its own:
 * the hooks are process-wide and must never run inside a timed sample. The
 * returned function yields `{ "src/file.ts": sha256 }`.
 *
 * The list comes from the running program, not from parsing imports, so dynamic
 * imports and data files such as the WASM kernel cannot be missed.
 */
export function recordMeasuredCode(directory) {
  const root = realpathSync(directory);
  const files = new Set([join(root, "package.json"), join(root, "tsconfig.json")]);
  const isShared = (path) => path.split(sep).includes("node_modules");
  const isOwn = (path) => path.startsWith(root + sep) && !isShared(relative(root, path));

  registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith("file:")) {
        const path = fileURLToPath(url);
        if (isOwn(path)) files.add(path);
        else if (!isShared(path)) {
          throw new Error(`${path} was executed from outside the measured checkout ${root}`);
        }
      }
      return nextLoad(url, context);
    },
  });

  // A path outside the checkout is the same file for both sides; only reads
  // inside it can differ between them.
  const note = (target) => {
    if (typeof target !== "string" && !(target instanceof URL)) return;
    const path = target instanceof URL ? fileURLToPath(target) : target;
    if (!existsSync(path) || !statSync(path).isFile()) return;
    const real = realpathSync(path);
    if (isOwn(real)) files.add(real);
  };
  for (const api of [fs, fs.promises]) {
    for (const name of FILE_READERS) {
      const original = api[name];
      if (!original) continue;
      api[name] = function (target, ...rest) {
        note(target);
        return original.call(this, target, ...rest);
      };
    }
  }
  syncBuiltinESMExports();

  return () => {
    // Node takes the module format from the nearest manifest without reading it
    // through `fs`, so every manifest above a recorded file belongs to the record.
    for (const path of [...files]) {
      for (let folder = dirname(path); folder !== root; folder = dirname(folder)) {
        const manifest = join(folder, "package.json");
        if (existsSync(manifest)) files.add(manifest);
      }
    }
    return Object.fromEntries(
      [...files]
        .map((path) => {
          const name = relative(root, path).replaceAll(sep, "/");
          const content = readFileSync(path);
          const isManifest = basename(path) === "package.json";
          const measured = isManifest ? executionManifest(content) : content;
          return [name, createHash("sha256").update(measured).digest("hex")];
        })
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    );
  };
}
