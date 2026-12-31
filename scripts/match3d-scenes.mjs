// Photographs the same match moments before and after a visual change, on the
// real GPU, and records the draw and triangle counts of each one.
//
// Start the harness first, from the checkout under test:
//   node node_modules/vite/bin/vite.js --config scripts/graphics-vite.config.ts --port 4271 --strictPort
// Then: node scripts/match3d-scenes.mjs OUTPUT_DIR PORT [scene ...]
//
// PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM_EXECUTABLE select the browser. The
// frame times come from a headless browser: compare them only with another run
// of this script on the same idle computer, never with a device certification.
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { chromiumLaunchOptions, playwrightModuleSpecifier } from "./realism-browser-runtime.mjs";

const TV = "scenario=broadcast";
export const SCENES = {
  "tv-dia": TV,
  "tv-noite": `${TV}&time=noite`,
  "tv-por-do-sol": `${TV}&time=entardecer`,
  "tv-chuva-noite": `${TV}&time=noite&weather=chuva`,
  "tv-neve": `${TV}&weather=neve`,
  "jogador-dia": `${TV}&camera=player`,
  "jogador-chuva": `${TV}&camera=player&time=noite&weather=chuva`,
  "lateral-tarde": `${TV}&camera=sideline&time=entardecer`,
  "gol-noite": `${TV}&camera=goal&time=noite`,
  "torcida-dia": `${TV}&camera=fan`,
  "cinema-noite": "scenario=cinema",
  diretor: "scenario=director",
  "trilho-molhado": `${TV}&camera=rail&weather=molhado&time=noite`,
  skycam: `${TV}&camera=skycam`,
  "media-dia": `${TV}&quality=media`,
  "media-noite": `${TV}&quality=media&time=noite`,
  "baixa-dia": `${TV}&quality=baixa`,
};

const [outputArg, portArg, ...names] = process.argv.slice(2);
const port = Number(portArg);
const unknown = names.filter((name) => !Object.hasOwn(SCENES, name));
if (!outputArg || !Number.isInteger(port) || unknown.length)
  throw new Error(
    `Usage: match3d-scenes OUTPUT_DIR PORT [${Object.keys(SCENES).join(" | ")}] ${unknown.join(" ")}`,
  );
const output = path.resolve(outputArg);
await mkdir(output, { recursive: true });

const { chromium } = createRequire(import.meta.url)(playwrightModuleSpecifier());
const launch = chromiumLaunchOptions({ native: true });
// A hybrid laptop hands a headless browser the integrated GPU, whose frame times
// are not comparable with the other runs. Each result still names its GPU.
launch.args.push("--force_high_performance_gpu");
const browser = await chromium.launch(launch);
const report = {};
try {
  for (const name of names.length ? names : Object.keys(SCENES)) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 860 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message.slice(0, 300)));
    page.on("console", (message) => {
      if (message.type() === "error" && !message.text().startsWith("Failed to load"))
        errors.push(message.text().slice(0, 300));
    });
    await page.addInitScript(() => {
      window.addEventListener("graphics-sample", (event) => {
        window.__match3dScene = event.detail;
      });
    });
    await page.goto(`http://127.0.0.1:${port}/graphics-benchmark.html?manual=1&${SCENES[name]}`, {
      waitUntil: "domcontentloaded",
      timeout: 120_000,
    });
    await page.waitForFunction(() => Boolean(window.advanceTime), null, { timeout: 120_000 });
    // Small steps reach the same simulated instant with the athletes in motion.
    for (let step = 0; step < 24; step++) {
      await page.evaluate(() => window.advanceTime(250));
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(9000);
    await page
      .locator("canvas")
      .first()
      .screenshot({ path: path.join(output, `${name}.png`) });
    const sample = await page.evaluate(() => {
      const gl = document.querySelector("canvas")?.getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      const { fps, p95, draws, maxDraws, triangles, programs, textures } =
        window.__match3dScene ?? {};
      return {
        gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
        ...{ fps, p95, draws, maxDraws, triangles, programs, textures },
      };
    });
    report[name] = { ...sample, errors };
    console.log(JSON.stringify({ scene: name, ...report[name] }));
    await page.close();
  }
} finally {
  await browser.close();
  await writeFile(path.join(output, "resumo.json"), `${JSON.stringify(report, null, 2)}\n`);
}
