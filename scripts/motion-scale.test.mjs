import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { audit, CEILING, FINISHED, scanSource } from "./motion-scale.mjs";

const kinds = (file, source, files = {}) =>
  scanSource(file, source, { read: (path) => files[path] }).map(
    ({ kind, value }) => `${kind}:${value}`,
  );
/** How many hand-written times and animated sizes a piece of code holds. */
const count = (file, source, files) => {
  const found = kinds(file, source, files);
  return ["time", "layout"].map((kind) => found.filter((f) => f.startsWith(kind)).length);
};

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

test("moving a time somewhere else does not hide it", () => {
  const style = (value) => `<p style={{ transition: ${value} }} />`;
  assert.deepEqual(count("a.tsx", style(`"width 300ms"`)), [1, 1]);
  // Into a condition, whatever it is written with.
  assert.deepEqual(count("a.tsx", style(`open ? "width 300ms" : "none"`)), [1, 1]);
  assert.deepEqual(count("a.tsx", style(`open ? undefined : calm ? "none" : "width .3s"`)), [1, 1]);
  assert.deepEqual(count("a.tsx", style(`(open && "width 300ms") || "none"`)), [1, 1]);
  assert.deepEqual(count("a.tsx", style(`given ?? "width 300ms"`)), [1, 1]);
  // Into a constant, whole or in part, as text, as a number or inside an object.
  assert.deepEqual(count("a.tsx", `const slide = "width 300ms";${style("slide")}`), [1, 1]);
  assert.deepEqual(count("a.tsx", `const T = "300ms";${style("`width ${T}`")}`), [1, 1]);
  assert.deepEqual(count("a.tsx", `const T = 300;${style("`width ${T}ms`")}`), [1, 1]);
  assert.deepEqual(count("a.tsx", `const T = 300;${style(`"width " + T + "ms"`)}`), [1, 1]);
  assert.deepEqual(
    count("a.tsx", `const T = { slow: "300ms" } as const;${style("`width ${T.slow}`")}`),
    [1, 1],
  );
  assert.deepEqual(count("a.tsx", `const T = ["300ms"];${style("`width ${T[i]}`")}`), [1, 1]);
  assert.deepEqual(count("a.tsx", `const slide = () => "width 300ms";${style("slide()")}`), [1, 1]);
  assert.deepEqual(
    count("a.tsx", `const transition = "width 300ms"; <p style={{ transition }} />`),
    [1, 1],
  );
  assert.deepEqual(
    count("a.tsx", `const s = useMemo(() => "width 300ms", []);${style("s")}`),
    [1, 1],
  );
  assert.deepEqual(count("a.tsx", style(`["width 300ms", "opacity 1ms"].join(", ")`)), [1, 1]);
  assert.deepEqual(
    count("a.tsx", `const T = { slow: "width 300ms" }; const { slow } = T;${style("slow")}`),
    [1, 1],
  );
  // The same constant in two places is still two animations.
  assert.deepEqual(count("a.tsx", `const s = "width 300ms";${style("s")}${style("s")}`), [2, 2]);
});

test("a time the source does not tell counts, instead of being let through", () => {
  const times = (source) => count("a.tsx", source)[0];
  // What a component is given may be anything, whatever its default is.
  assert.equal(
    times("function A({ delay = 0 }) { return <p style={{ animationDelay: `${delay}ms` }} />; }"),
    1,
  );
  assert.equal(times("const a = (wait = 0) => ({ transitionDelay: wait });"), 1);
  assert.equal(times("const a = (step) => ({ animationDuration: step.time });"), 1);
  assert.equal(times("const a = (ms) => node.animate(frames, { duration: ms });"), 1);
  assert.equal(times("const a = (options) => node.animate(frames, options);"), 1);
  // A variable that changes on the way.
  assert.equal(
    times(`let t = "none"; if (open) t = "opacity 300ms"; node.style.transition = t;`),
    1,
  );
  assert.equal(times("const a = (calm) => ({ animationDelay: calm ? undefined : '0ms' });"), 0);
});

test("moving a time to another file does not hide it", () => {
  const files = {
    "src/ui/times.ts": `export const SLIDE = "width 300ms"; export const T = { slow: 300 };`,
    "src/ui/index.ts": `export { SLIDE as MOVE } from "./times"; export * from "./times";`,
  };
  const use = (from, name, value) =>
    count(
      "src/pages/a.tsx",
      `import { ${name} } from "${from}"; <p style={{ transition: ${value} }} />`,
      files,
    );
  assert.deepEqual(use("@/ui/times", "SLIDE", "SLIDE"), [1, 1]);
  assert.deepEqual(use("../ui/times", "SLIDE as S", "open ? S : undefined"), [1, 1]);
  assert.deepEqual(use("@/ui/times", "T", "`width ${T.slow}ms`"), [1, 1]);
  assert.deepEqual(use("@/ui", "MOVE", "MOVE"), [1, 1]);
  assert.deepEqual(use("@/ui", "SLIDE", "SLIDE"), [1, 1]);
  // A file that cannot be found, or that goes round in circles, is not an error.
  assert.deepEqual(use("some-package", "X", "X"), [0, 0]);
  assert.deepEqual(count("a.ts", `const a = b; const b = a; node.style.transition = a;`), [0, 0]);
});

test("a script answers like a screen", () => {
  assert.deepEqual(count("a.ts", `export const slide = { transition: "width 300ms" };`), [1, 1]);
  assert.deepEqual(
    count("a.ts", `export const row = "rounded transition-all duration-500";`),
    [1, 1],
  );
  assert.deepEqual(
    count("a.ts", "node.style.transition = calm ? 'none' : `opacity ${time}ms`;"),
    [1, 0],
  );
  assert.deepEqual(
    count("a.ts", `node.style.setProperty("transition-duration", "300ms");`),
    [1, 0],
  );
  assert.deepEqual(count("a.ts", `node.style.setProperty("--wait", "300ms");`), [1, 0]);
  assert.deepEqual(
    count("a.tsx", "<p style={{ '--wait': `${i * 40}ms` } as CSSProperties} />"),
    [1, 0],
  );
  const animate = (options) => count("a.ts", `const SLOW = 300; node.animate(frames, ${options});`);
  for (const options of [
    "{ duration: SLOW }",
    "{ delay: open ? 0 : 120 }",
    "SLOW",
    "300",
    "{ duration: SLOW * 2 }",
  ])
    assert.deepEqual(animate(options), [1, 0], options);
  assert.deepEqual(count("a.ts", `const o = { duration: 300 }; node.animate(frames, o);`), [1, 0]);
  // A stylesheet inside a script, and a size that a script animates.
  assert.deepEqual(count("a.ts", `node.style.cssText = "transition: width 300ms";`), [1, 1]);
  assert.deepEqual(
    count("a.tsx", "<style>{`.a { color: red; animation: ${name} 2s; }`}</style>"),
    [1, 0],
  );
  const frames = (list) =>
    count("a.ts", `node.animate(${list}, { duration: motionTime("enter") });`);
  assert.deepEqual(frames(`[{ width: 0 }, { width: "9px", opacity: 1, offset: 1 }]`), [0, 1]);
  assert.deepEqual(frames(`{ marginTop: [0, 9], transform: ["none", "scale(2)"] }`), [0, 1]);
  // The tokens, read by the script that knows them.
  assert.deepEqual(
    animate(`{ duration: motionTime("enter"), delay: motionTime("exit") / 2 }`),
    [0, 0],
  );
  assert.deepEqual(
    count("a.ts", "node.style.transition = `opacity ${motionTime('exit')}ms`;"),
    [0, 0],
  );
  // Words of the game that are written like the ones of a stylesheet.
  assert.deepEqual(
    count("a.ts", `cut({ transition: "fade", animation: "hug", duration: 300 });`),
    [0, 0],
  );
  assert.deepEqual(count("a.ts", `// node.style.transition = "width 300ms"`), [0, 0]);
});

test("a stylesheet variable that keeps a time counts wherever it is used", () => {
  const css = `.a { --slow: 300ms; }
.b { transition: opacity var(--slow); }
.c { animation: rise var(--slow, 1ms) both; }`;
  assert.deepEqual(kinds("a.css", css), ["time:300ms", "time:var(--slow)", "time:var(--slow)"]);
  assert.deepEqual(kinds("a.css", ".a { --slide: opacity 300ms ease; --two: calc(80ms * 2); }"), [
    "time:300ms",
    "time:80ms",
  ]);
  const timed = new Set(["--slow"]);
  const other = (file, source) => scanSource(file, source, { timed }).map(({ value }) => value);
  assert.deepEqual(other("b.css", ".b { transition: opacity var(--slow); }"), ["var(--slow)"]);
  assert.deepEqual(other("b.tsx", `<p className="p-2 duration-(--slow)" />`), [
    "duration-(--slow)",
  ]);
  assert.deepEqual(other("b.tsx", `<p style={{ transition: "opacity var(--slow)" }} />`), [
    'transition: "opacity var(--slow)"',
  ]);
  // The scale itself is what everybody should use.
  assert.deepEqual(other("b.css", ".b { transition: opacity var(--motion-exit); }"), []);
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
