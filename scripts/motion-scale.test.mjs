import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { audit, CEILING, FINISHED, scanSource } from "./motion-scale.mjs";

const kinds = (file, source) =>
  scanSource(file, source).map(({ kind, value }) => `${kind}:${value}`);

test("finished files take their times from the tokens and move nothing but position, scale and opacity", () => {
  assert.equal(new Set(FINISHED).size, FINISHED.length, "a file is listed by two groups");
  for (const file of FINISHED)
    assert.ok(existsSync(new URL("../" + file, import.meta.url)), `${file} was moved or removed`);
  assert.deepEqual(audit().broken, []);
});

test("the other files only move towards the tokens", () => {
  const { above, totals } = audit();
  assert.deepEqual(above, [], `${JSON.stringify(totals)} against ${JSON.stringify(CEILING)}`);
});

test("a time written by hand is found where it is, in a stylesheet", () => {
  const css = `.a {
  transition: transform 0.3s ease, opacity 200ms;
  animation: rise 1.2s var(--motion-ease) 90ms both;
}
.b { --delay: 120ms; animation-delay: .5s; }`;
  assert.deepEqual(kinds("a.css", css), [
    "time:0.3s",
    "time:200ms",
    "time:1.2s",
    "time:90ms",
    "time:120ms",
    "time:.5s",
  ]);
  assert.deepEqual(kinds("a.css", ".a { &:hover { opacity: 1; } animation-delay: -200ms; }"), [
    "time:200ms",
  ]);
  assert.deepEqual(kinds("a.css", ".a { --step-2: 80ms; margin: var(--motion-2s); }"), [
    "time:80ms",
  ]);
  assert.equal(scanSource("a.css", css)[2].line, 3);
});

test("tokens, sums of tokens, no time at all and a reduced-motion reset are accepted", () => {
  const css = `/* 300ms in a comment */
.a { transition: transform var(--motion-press) var(--motion-ease), opacity var(--motion-enter); }
.b { animation: wait calc(var(--motion-wait) * 2) linear infinite; animation-delay: 0ms; }
.c { transition: none; animation: none; }
.w { transition: color 0s calc(var(--motion-press) / 2); }
.d { animation-duration: 0.01ms !important; transition-duration: 0.001ms !important; }`;
  assert.deepEqual(kinds("a.css", css), []);
});

test("animating a width, a height, a margin or a left/top is found, by any spelling", () => {
  assert.deepEqual(kinds("a.css", ".a { transition: width var(--motion-enter); }"), [
    "layout:width",
  ]);
  assert.deepEqual(
    kinds(
      "a.css",
      ".a { transition-property: opacity, max-height, margin-top, inset-inline-start; }",
    ),
    ["layout:max-height", "layout:margin-top", "layout:inset-inline-start"],
  );
  // A transition that names no property moves all of them, sizes included.
  assert.deepEqual(kinds("a.css", ".a { transition: var(--motion-enter) ease; }"), ["layout:all"]);
  assert.deepEqual(
    kinds("a.css", "@keyframes grow { from { height: 0; opacity: 0; } to { height: 40px; } }"),
    ["layout:height"],
  );
  // The size itself is free; only its animation is not.
  assert.deepEqual(kinds("a.css", ".a { width: 40px; left: 2px; }"), []);
});

test("utility classes are read the same way", () => {
  assert.deepEqual(
    kinds("a.tsx", `<p className="transition-[width,opacity] duration-500 sm:delay-75" />`),
    ["time:duration-500", "time:delay-75", "layout:width"],
  );
  assert.deepEqual(kinds("a.tsx", `<p className="p-2 transition-all duration-[240ms]" />`), [
    "time:duration-[240ms]",
    "layout:transition-all",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p className="data-[state=open]:animate-accordion-down" />`), [
    "layout:animate-accordion-down",
  ]);
  assert.deepEqual(
    kinds(
      "a.tsx",
      `<p className="transition-transform duration-(--motion-enter) animate-in fade-in-0 duration-0" />`,
    ),
    [],
  );
});

test("times written straight on the element or in a script are found", () => {
  assert.deepEqual(kinds("a.tsx", "<p style={{ animationDelay: `${i * 120}ms` }} />"), [
    "time:animationDelay: `${i * 120}ms`",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p style={{ transition: "width 300ms" }} />`), [
    'time:transition: "width 300ms"',
    "layout:width",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p style={{ transitionProperty: "opacity, height" }} />`), [
    "layout:height",
  ]);
  assert.deepEqual(kinds("a.ts", `node.animate(frames, { duration: 300 });`), [
    "time:duration: 300",
  ]);
  // A duration that belongs to the game, and not to the interface.
  assert.deepEqual(kinds("a.tsx", `play({ duration: 300 });`), []);
});

test("a colour or a shadow that fades is told apart, for finished files to answer", () => {
  assert.deepEqual(kinds("a.css", ".a { transition: border-color var(--motion-press); }"), [
    "paint:border-color",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p className="rounded-lg transition-colors" />`), [
    "paint:transition-colors",
  ]);
  assert.deepEqual(kinds("a.tsx", `<p className="rounded-lg transition hover:opacity-80" />`), [
    "paint:transition",
  ]);
  assert.deepEqual(kinds("a.tsx", `const transition = next; // a transition between scenes`), []);
  assert.ok(!("paint" in CEILING), "unfinished files are not held to it");
});

test("the tokens stay inside the times the owner asked for", () => {
  const css = readFileSync(new URL("../src/design-system.css", import.meta.url), "utf8");
  const token = (name) => Number(new RegExp(`--motion-${name}:\\s*([\\d.]+)ms`).exec(css)?.[1]);
  assert.ok(token("press") >= 120 && token("press") <= 180, "a press answers in 120 to 180 ms");
  assert.ok(token("enter") >= 200 && token("enter") <= 300, "an entrance takes 200 to 300 ms");
  assert.ok(token("exit") < token("enter"), "what leaves is quicker than what arrives");
  assert.ok(token("moment") <= 900, "a special moment lasts at most 900 ms");
});
