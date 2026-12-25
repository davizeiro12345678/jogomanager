import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { modulePreloadPlan } from "./module-preload-plan.ts";

test("preload planning keeps new JS and CSS while omitting already-loaded static JS", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "preload-plan-"));
  const plan = modulePreloadPlan();
  const decisions = [];
  try {
    for (const [name, code] of Object.entries({
      "index.html": '<main>SSR content</main><script type="module" src="/main.js"></script>',
      "main.js":
        'import {shared} from "./shared.js"; window.shared=shared; window.openPanel=()=>import("./panel.js");',
      "shared.js": "export const shared = Math.random();",
      "panel.js":
        'import {shared} from "./shared.js"; import {detail} from "./detail.js"; import "./panel.css"; export const panel=()=>shared+detail;',
      "detail.js": "export const detail = Math.random();",
      "panel.css": ".panel { color: rgb(12, 34, 56); }",
    }))
      writeFileSync(path.join(root, name), code);
    const result = await build({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [plan.plugin],
      build: {
        write: false,
        modulePreload: {
          resolveDependencies(filename, dependencies, context) {
            const selected = plan.resolveDependencies(filename, dependencies, context);
            decisions.push({ dependencies, selected, ...context });
            return selected;
          },
        },
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: ["shared", "detail"].map((name) => ({
                name,
                test: new RegExp(`[/\\\\]${name}\\.js$`),
                includeDependenciesRecursively: false,
              })),
            },
          },
        },
      },
    });
    const output = (Array.isArray(result) ? result[0] : result).output;
    const shared = output.find((file) => file.type === "chunk" && file.name === "shared");
    const detail = output.find((file) => file.type === "chunk" && file.name === "detail");
    assert.ok(shared && detail, "The fixture must produce distinct static and lazy dependencies");
    const dynamic = decisions.find(
      (decision) => decision.hostType === "js" && decision.dependencies.includes(detail.fileName),
    );
    assert.ok(dynamic, "Exercise the real Vite dynamic-import dependency callback");
    assert.ok(dynamic.dependencies.includes(shared.fileName));
    assert.ok(!dynamic.selected.includes(shared.fileName));
    assert.ok(dynamic.selected.includes(detail.fileName));
    const css = output.find((file) => file.type === "asset" && file.fileName.endsWith(".css"));
    assert.ok(css, "The lazy panel still emits its stylesheet");
    const host = output.find((file) => file.fileName === dynamic.hostId);
    assert.ok(
      host.code.includes(css.fileName),
      "Vite must still await lazy CSS before evaluating the panel",
    );
    const html = decisions.find((decision) => decision.hostType === "html");
    assert.ok(html);
    assert.deepEqual(html.selected, html.dependencies, "HTML preload discovery is preserved");
    const unknown = ["new-dependency.js"];
    assert.equal(
      plan.resolveDependencies("panel.js", unknown, { hostType: "js", hostId: "unknown.js" }),
      unknown,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** Builds a small site like ours: a bootstrap, the app it brings, a route and its panel. */
async function buildApp(overrides = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "preload-plan-app-"));
  const plan = modulePreloadPlan();
  const decisions = [];
  try {
    for (const [name, code] of Object.entries({
      "index.html": '<main>SSR content</main><script type="module" src="/client.js"></script>',
      // Like src/client.tsx: paint first, then one import brings the whole app.
      "client.js": 'requestAnimationFrame(() => import("./app.js").then(({ start }) => start()));',
      "app.js":
        'import { framework } from "./framework.js"; export const start = () => import("./route.js").then((r) => r.open(framework));',
      "framework.js": "export const framework = Math.random();",
      // The route itself never touches the framework; the panel it opens does.
      "route.js": 'export const open = (x) => import("./panel.js").then((p) => p.panel(x));',
      "panel.js":
        'import { framework } from "./framework.js"; import { detail } from "./detail.js"; export const panel = (x) => x + framework + detail;',
      "detail.js": "export const detail = Math.random();",
      ...overrides,
    }))
      writeFileSync(path.join(root, name), code);
    const result = await build({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [plan.plugin],
      build: {
        write: false,
        modulePreload: {
          resolveDependencies(filename, dependencies, context) {
            const selected = plan.resolveDependencies(filename, dependencies, context);
            if (context.hostType === "js") decisions.push({ dependencies, selected, ...context });
            return selected;
          },
        },
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: ["framework", "detail", "early"].map((name) => ({
                name,
                test: new RegExp(`[/\\\\]${name}\\.js$`),
                includeDependenciesRecursively: false,
              })),
            },
          },
        },
      },
    });
    const { output } = Array.isArray(result) ? result[0] : result;
    const chunk = (is) => output.find((item) => item.type === "chunk" && is(item))?.fileName;
    const file = (name) => {
      const found = chunk((item) => item.name === name);
      assert.ok(found, `The fixture must emit ${name}`);
      return found;
    };
    const entry = chunk((item) => item.isEntry);
    const panel = decisions.find(
      (decision) =>
        decision.hostId === file("route") && decision.dependencies.includes(file("detail")),
    );
    assert.ok(panel?.dependencies.includes(file("framework")), "Vite offers the repeated module");
    return { file, panel, starts: decisions.filter((decision) => decision.hostId === entry) };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("once the app has started, no later import lists the modules it already brought", async () => {
  const { file, panel, starts } = await buildApp();
  assert.ok(panel.selected.includes(file("detail")), "New modules stay preloaded");
  assert.ok(!panel.selected.includes(file("framework")), "The app already brought this one");
  assert.equal(starts.length, 1, "The bootstrap imports the app and nothing else");
  assert.ok(starts[0].dependencies.includes(file("framework")));
  assert.deepEqual(starts[0].selected, starts[0].dependencies, "Nothing loads before the app");
});

test("a second way in keeps the full lists, because a route may then run before the app", async () => {
  const shortcut = '() => import("./route.js").then((r) => r.open(1))';
  for (const overrides of [
    {
      "client.js": `requestAnimationFrame(() => import("./app.js").then(({ start }) => start())); onclick = ${shortcut};`,
    },
    {
      "client.js":
        'import { open } from "./early.js"; onclick = open; requestAnimationFrame(() => import("./app.js").then(({ start }) => start()));',
      "early.js": `export const open = ${shortcut};`,
    },
  ]) {
    const { panel } = await buildApp(overrides);
    assert.deepEqual(panel.selected, panel.dependencies);
  }
});
