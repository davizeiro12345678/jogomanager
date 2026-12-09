import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));
const vulnerableBelow = [0, 8, 3];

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

test("transitive websocket-driver is protected from the December 2026 DoS advisories", () => {
  const packageEntries = Object.entries(lock.packages || {});
  const drivers = packageEntries.filter(([name]) =>
    /(?:^|\/)node_modules\/websocket-driver$/.test(name),
  );
  assert.ok(drivers.length > 0, "websocket-driver must be present and audited");
  for (const [name, dependency] of drivers) {
    assert.ok(
      atLeastFixed(dependency.version),
      `${name}@${dependency.version} is affected by GHSA-mxfr-rg9v-vp3c and GHSA-pgmr-8h6h-x8vv; require >=0.8.3`,
    );
  }
});
