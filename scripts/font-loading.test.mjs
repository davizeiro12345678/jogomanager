import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const root = read("../src/routes/__root.tsx");
const css = read("../src/fonts.css");
const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map((match) => match[1]);
const sources = JSON.parse(read("../public/fonts/match3d/sources.json"));

test("initial shared styles discover fonts without a late activation script", () => {
  assert.match(read("../src/design-system.css"), /@import\s+["']\.\/fonts\.css["']/);
  for (const entry of ["styles.css", "public-styles.css"])
    assert.match(read("../src/" + entry), /@import\s+["']\.\/design-system\.css["']/);
  assert.doesNotMatch(root, /fonts\.googleapis\.com|fonts\.gstatic\.com|ENABLE_FONTS/);
});

const field = (face, name) => face.match(new RegExp(name + ":\\s*([^;]+);"))?.[1].trim();
const downloaded = faces.filter((face) => face.includes("url("));
const resident = faces.filter((face) => !face.includes("url("));

test("text families keep optional loading and the title family swaps in", () => {
  assert.ok(downloaded.length > 0);
  const weights = new Map();
  for (const face of downloaded) {
    const family = field(face, "font-family").replaceAll("'", "");
    // Body and number fonts must never repaint a page that is being read. The
    // title font may: its fallback occupies exactly the same space.
    assert.equal(field(face, "font-display"), family === "Archivo Black" ? "swap" : "optional");
    if (!weights.has(family)) weights.set(family, new Set());
    weights.get(family).add(field(face, "font-weight"));
  }
  assert.deepEqual([...weights.keys()].sort(), ["Archivo Black", "Hind", "JetBrains Mono"]);
  assert.deepEqual([...weights.get("Hind")].sort(), ["400", "500", "600", "700"]);
  assert.deepEqual([...weights.get("JetBrains Mono")].sort(), ["400", "500", "700"]);
  // The single title file answers every weight, so no fake bold is drawn over it.
  assert.deepEqual([...weights.get("Archivo Black")], ["400 900"]);
  assert.match(read("../src/design-system.css"), /system-ui/);
});

test("a swapped title font always has a fallback with the same line box", () => {
  const names = resident.map((face) => field(face, "font-family").replaceAll("'", ""));
  assert.deepEqual(names, ["Archivo Black Fallback", "Archivo Black Fallback Bold"]);
  const boxes = resident.map((face) => {
    assert.match(face, /src:\s*local\(/);
    assert.equal(field(face, "font-weight"), "400 900");
    assert.equal(field(face, "line-gap-override"), "0%");
    const scale = parseFloat(field(face, "size-adjust") ?? "100") / 100;
    return ["ascent-override", "descent-override"].map((k) => parseFloat(field(face, k)) * scale);
  });
  // Overrides are relative to the scaled size: both must resolve to one box.
  for (const axis of [0, 1]) assert.ok(Math.abs(boxes[0][axis] - boxes[1][axis]) < 0.1);
  const stack = read("../src/design-system.css").match(/--font-display:\s*([^;]+);/)[1];
  assert.deepEqual(
    [...stack.matchAll(/"([^"]+)"/g)].map((match) => match[1]),
    ["Archivo Black", ...names],
  );
});

test("every declared font is local and matches the unmodified official WOFF2 bytes", () => {
  const requested = new Set([...css.matchAll(/url\(([^)]+)\)/g)].map((match) => match[1]));
  assert.equal(requested.size, sources.files.length);
  for (const asset of sources.files) {
    assert.ok(requested.has("/fonts/match3d/" + asset.file));
    assert.ok(asset.url.startsWith("https://fonts.gstatic.com/"));
    const bytes = readFileSync(new URL("../public/fonts/match3d/" + asset.file, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), "wOF2");
    assert.equal(bytes.byteLength, asset.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256);
  }
});

test("each bundled family retains its copyright and redistribution notice", () => {
  for (const family of ["archivoblack", "hind", "jetbrainsmono"]) {
    const license = read("../public/fonts/match3d/" + family + "-OFL.txt");
    assert.match(license, /Copyright/i);
    assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/);
  }
});
