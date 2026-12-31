import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));
const bunLockRaw = readFileSync(path.join(root, "bun.lock"), "utf8");
const vulnerableBelow = [11, 0, 8];

const atLeastFixed = (version) => {
  const parts = /^([0-9]+)\.([0-9]+)\.([0-9]+)$/.exec(version || "");
  if (!parts) return false;
  const values = parts.slice(1).map(Number);
  for (let index = 0; index < values.length; index++) {
    if (values[index] !== vulnerableBelow[index]) {
      return values[index] > vulnerableBelow[index];
    }
  }
  return true;
};

const parseBunLock = (source) => {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < source.length && /\s/.test(source[j])) j++;
      if (source[j] === "}" || source[j] === "]") continue;
    }
    out += ch;
  }
  return JSON.parse(out);
};

test("transitive minimatch in package-lock.json is protected from GHSA-cf2h-pxjq-68xw and GHSA-c859-jr93-m5j4", () => {
  const packageEntries = Object.entries(lock.packages || {});
  const matches = packageEntries.filter(([name]) => /(?:^|\/)node_modules\/minimatch$/.test(name));
  assert.ok(matches.length > 0, "minimatch must be present and audited in package-lock.json");
  for (const [name, dependency] of matches) {
    assert.ok(
      atLeastFixed(dependency.version),
      `${name}@${dependency.version} is affected by GHSA-cf2h-pxjq-68xw and GHSA-c859-jr93-m5j4; require >=11.0.8`,
    );
  }
});

test("bun.lock minimatch override and resolved packages are >= 11.0.8", () => {
  const bunLock = parseBunLock(bunLockRaw);
  const overrideVersion = bunLock.overrides?.minimatch;
  assert.ok(
    atLeastFixed(overrideVersion),
    `bun.lock overrides.minimatch (${overrideVersion}) must be >=11.0.8`,
  );

  const packageEntries = Object.entries(bunLock.packages || {});
  const matches = packageEntries.filter(([name]) => /(?:^|\/)minimatch$/.test(name));
  assert.ok(matches.length > 0, "minimatch must be present and audited in bun.lock");
  for (const [name, entry] of matches) {
    const spec = Array.isArray(entry) ? entry[0] : "";
    const atIndex = spec.lastIndexOf("@");
    const version = atIndex >= 0 ? spec.slice(atIndex + 1) : "";
    assert.ok(
      atLeastFixed(version),
      `bun.lock ${name}@${version} is affected by GHSA-cf2h-pxjq-68xw and GHSA-c859-jr93-m5j4; require >=11.0.8`,
    );
  }
});
