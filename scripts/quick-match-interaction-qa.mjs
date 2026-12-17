// Run against a local app: start npm run dev, then point QUICK_MATCH_QA_URL
// at its loopback origin. Supply PLAYWRIGHT_MODULE if installed separately.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = new URL(
  "/partida-rapida?q=baixa",
  process.env.QUICK_MATCH_QA_URL || "http://127.0.0.1:5173",
);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "Use an isolated local app");
const evidence = process.env.QUICK_MATCH_QA_EVIDENCE;
if (evidence) await mkdir(evidence, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  headless: true,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});

try {
  const pageErrors = [];
  const backLabel = "Voltar à escolha de times";
  for (const mode of ["live", "report"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "pt-BR" });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 60_000 });
    const consent = page.getByRole("button", { name: "Só o essencial", exact: true });
    if (await consent.isVisible()) await consent.click();
    const play = page.getByRole("button", { name: "Jogar", exact: true });
    const stage = page.locator(".match-quick-stage canvas").first();
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === "Jogar" && !button.disabled,
      ),
    );
    await play.focus();
    await page.keyboard.press("Enter");
    let back = page.getByRole("button", { name: backLabel, exact: true });
    await back.waitFor({ timeout: 40_000 });

    if (mode === "report") {
      await stage.waitFor({ timeout: 45_000 });
      for (const [width, height] of [
        [320, 580],
        [390, 844],
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(
          () => {
            const controls = document.querySelectorAll(
              ".match-quick-transport :is(button, select)",
            );
            return (
              controls.length === 4 &&
              document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
              Array.from(controls).every((control) => {
                const { x, y, width: w, height: h, right } = control.getBoundingClientRect();
                const hit = document.elementFromPoint(x + w / 2, y + h / 2);
                return (
                  w >= 44 &&
                  h >= 44 &&
                  x >= 0 &&
                  right <= document.documentElement.clientWidth &&
                  hit !== null &&
                  control.contains(hit)
                );
              })
            );
          },
          undefined,
          { timeout: 10_000 },
        );
      }
      // Chromium reserves additional space for its native select chevron.
      // A button can be tappable yet still hide the end of the camera label.
      const camera = page.locator(".match-quick-camera");
      await camera.selectOption("director");
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        const labelsFit = await camera.evaluate((select) => {
          const style = getComputedStyle(select);
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
          return [...select.options].every(
            (option) => ctx.measureText(option.label).width + padding + 24 <= select.clientWidth,
          );
        });
        assert.equal(labelsFit, true, `camera labels must fit at ${width}px`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Opções da partida", exact: true }).click();
      await page.getByRole("button", { name: "Pular para o fim", exact: true }).click();
      const report = page.getByRole("dialog", { name: "Fim de jogo" });
      await report.waitFor({ timeout: 60_000 });
      const tabs = report.getByRole("tablist");
      await tabs.getByRole("tab").first().focus();
      await page.keyboard.press("ArrowRight");
      await tabs.getByRole("tab", { name: "Notas", exact: true, selected: true }).waitFor();
      await page.keyboard.press("End");
      const selected = tabs.getByRole("tab", { name: "Súmula", exact: true, selected: true });
      await selected.waitFor();
      assert.equal(
        await selected.getAttribute("aria-controls"),
        await report.getByRole("tabpanel").getAttribute("id"),
      );
      if (evidence) await page.screenshot({ path: join(evidence, "05-sumula-390.jpg") });
      back = report.getByRole("button", { name: backLabel, exact: true });
    }

    await back.focus();
    await page.keyboard.press("Enter");
    await play.waitFor();
    await page.waitForFunction(
      () => document.activeElement?.textContent?.trim() === "Jogar",
      undefined,
      { timeout: 5_000 },
    );
    // Radix restores its own focus asynchronously when a dialog unmounts.
    // Verify the user can still act on the restored button after that cleanup.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    assert.ok(await play.evaluate((button) => button === document.activeElement));
    assert.equal(await stage.count(), 0);
    if (evidence && mode === "report")
      await page.screenshot({ path: join(evidence, "06-foco-jogar-390.jpg") });
    console.log(`PASS ${mode}: keyboard focus returns to Play; match canvas is removed`);
    await page.context().close();
  }

  assert.deepEqual(pageErrors, []);
} finally {
  await browser.close();
}
