import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { audit, CEILING, FINISHED, scanSource } from "./design-scale.mjs";

const kinds = (file, source) =>
  scanSource(file, source).map(({ kind, value }) => `${kind}:${value}`);

test("finished screens stay on the scale", () => {
  assert.equal(new Set(FINISHED).size, FINISHED.length, "a file is listed by two groups");
  for (const file of FINISHED)
    assert.ok(existsSync(new URL("../" + file, import.meta.url)), `${file} was moved or removed`);
  assert.deepEqual(audit().broken, []);
});

test("the other screens only move towards the scale", () => {
  const { above, totals } = audit();
  assert.deepEqual(above, [], `${JSON.stringify(totals)} against ${JSON.stringify(CEILING)}`);
});

test("literal measures and colours in a stylesheet are found where they are", () => {
  const css = `.a {
  font-size: 13px;
  padding: 0 var(--space-4) 18px;
  border-radius: 12px;
  color: #a4b7a5;
}`;
  assert.deepEqual(kinds("a.css", css), [
    "type:13px",
    "space:18px",
    "radius:12px",
    "colour:#a4b7a5",
  ]);
  assert.equal(scanSource("a.css", css)[1].line, 3);
});

test("a property written after a nested block is read too", () => {
  const css = ".a { &:hover { color: var(--primary); } padding: 13px; }";
  assert.deepEqual(kinds("a.css", css), ["space:13px"]);
});

test("steps, fluid layout values, hairlines and black or white shade are accepted", () => {
  const css = `/* 13px in a comment */
.a { font-size: var(--text-sm); margin: 0 auto; gap: 1px; padding: max(var(--space-4), 3vw); }
.b { font-size: 0.75rem; border-radius: 999px; color: #fff; background: rgb(0 0 0 / 0.6); }
.c { width: 36px; min-height: 44px; margin-inline: 12%; }`;
  assert.deepEqual(kinds("a.css", css), []);
  // A fluid size is a step too, but only when the scale publishes it.
  assert.deepEqual(kinds("a.css", ".a { font-size: clamp(1rem, 2vw, 2rem); }"), [
    "type:clamp(1rem, 2vw, 2rem)",
  ]);
});

test("off-scale utility classes are found and the scale's own are not", () => {
  assert.deepEqual(
    kinds("a.tsx", `<p className="text-[11px] rounded-md px-2.5 mt-5 text-amber-300 bg-[#0f0]" />`),
    [
      "type:text-[11px]",
      "radius:rounded-md",
      "space:px-2.5",
      "space:mt-5",
      "colour:text-amber-300",
      "colour:[#0f0]",
    ],
  );
  assert.deepEqual(
    kinds(
      "a.tsx",
      `<p className="text-sm rounded-lg rounded-full px-4 sm:gap-6 -mt-2 mx-auto text-warning" />`,
    ),
    [],
  );
});

test("the published scale holds nine sizes, five radii and eight steps of space", () => {
  const css = readFileSync(new URL("../src/design-system.css", import.meta.url), "utf8");
  const scale = css.slice(css.indexOf("@theme static"), css.indexOf("Outside the scale"));
  assert.equal(new Set(scale.match(/--text-[a-z\d]+(?=:)/g)).size, 9);
  // The fifth radius is Tailwind's own `rounded-full`.
  assert.equal(new Set(scale.match(/--radius-[a-z\d]+(?=:)/g)).size, 4);
  assert.equal(new Set(css.match(/--space-\d+(?=:)/g)).size, 8);
  const sizes = [...scale.matchAll(/--text-(?!display)[a-z\d]+:\s*([\d.]+)rem/g)].map((m) => +m[1]);
  assert.ok(Math.min(...sizes) >= 0.75, "no step may fall below 12px");
});

test("the less usual ways to write a value are found too", () => {
  assert.deepEqual(kinds("a.css", ".a { color: #fff000; background: #000fff; }"), [
    "colour:#fff000",
    "colour:#000fff",
  ]);
  assert.deepEqual(kinds("a.css", ".a { font: 700 13px/1.2 sans-serif; }"), ["type:13px"]);
  assert.deepEqual(kinds("a.css", ".a { font: inherit; color: #FFF; }"), []);
  assert.deepEqual(kinds("a.tsx", `<p className="!p-5 text-[length:13px] !rounded-md" />`), [
    "type:text-[length:13px]",
    "radius:rounded-md",
    "space:p-5",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p style={{ fontSize: 13, padding: "13px", gap: 0 }} />`), [
    "inline type:fontSize: 13",
    `inline space:padding: "13px`,
  ]);
  assert.deepEqual(kinds("a.tsx", `<p style={{ fontSize: 12.5, padding: "0 13px" }} />`), [
    "inline type:fontSize: 12.5",
    `inline space:padding: "0 13px`,
  ]);
  assert.deepEqual(kinds("a.tsx", `<path fill="#094238" style={{ color: "rgb(12 40 30)" }} />`), [
    "inline colour:#094238",
    "inline colour:rgb(12 40 30)",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p className="p-5! rounded-md! divide-slate-200" />`), [
    "radius:rounded-md",
    "space:p-5",
    "colour:divide-slate-200",
  ]);
  assert.deepEqual(kinds("a.css", ".a { color: seagreen; border: 1px solid transparent; }"), [
    "colour:seagreen",
  ]);
  // Words in a comment are not classes, and an address is not a comment.
  assert.deepEqual(kinds("a.tsx", `// The seats have rounded backs.\n/* p-5 */`), []);
  assert.deepEqual(kinds("a.tsx", `<a href="https://a.b" className="p-5" />`), ["space:p-5"]);
  // A width is layout, not a step of space.
  assert.deepEqual(kinds("a.tsx", `<p style={{ width: 36, left: "40%" }} />`), []);
});
