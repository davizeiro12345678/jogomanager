const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "../..");
const html = path.join(root, "docs/qa/pr179-2026-12-07-match3d-csp-audit.html");
const evidenceDir = path.join(root, "docs/qa/pr179-match3d-leap");

const SCENARIOS = [
  "rules2-day-broadcast",
  "baseline-tactical",
  "director-night-rain",
  "player-rain-closeup",
  "sunset-broadcast",
  "mobile-media",
  "mobile-baixa",
];

test(
  "PR #179 Match 3D + CSP audit dashboard: before/after slider, filters, modal, export and responsive layout",
  { timeout: 60000 },
  async () => {
    assert.ok(fs.existsSync(html), "audit HTML must exist");
    for (const id of SCENARIOS) {
      for (const side of ["before", "after"]) {
        const shot = path.join(evidenceDir, `${id}-${side}.jpg`);
        assert.ok(
          fs.existsSync(shot) && fs.statSync(shot).size > 20000,
          `real evidence image required: ${shot}`,
        );
      }
    }

    const core = process.env.PLAYWRIGHT_MODULE;
    assert.ok(core, "PLAYWRIGHT_MODULE required to run Playwright E2E");
    const { chromium } = require(core);
    const browser = await chromium.launch({
      executablePath:
        process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
      args: ["--disable-extensions", "--no-first-run"],
    });

    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        acceptDownloads: true,
        locale: "pt-BR",
      });
      const pageErrors = [];
      const consoleErrors = [];
      page.on("pageerror", (e) => pageErrors.push(String(e)));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.getByRole("heading", { name: /match 3d.*csp/i }).waitFor();

      // Verify images load cleanly in the Match 3D comparator tab
      const initialLoaded = await page.evaluate(() => {
        const before = document.getElementById("compare-before");
        const after = document.getElementById("compare-after");
        return Boolean(
          before &&
          after &&
          before.complete &&
          before.naturalWidth > 0 &&
          after.complete &&
          after.naturalWidth > 0,
        );
      });
      assert.equal(initialLoaded, true, "before and after images must finish loading");

      // Switch scenario and adjust split slider
      await page.locator('[data-scenario="director-night-rain"]').click();
      assert.match(await page.locator("#scenario-title").innerText(), /Noite \+ Chuva/i);
      const slider = page.locator("#split-slider");
      await slider.fill("32");
      await slider.dispatchEvent("input");
      assert.equal(await page.locator("#split-value").innerText(), "32%");

      // Navigate to CSP & Security tab, filter, open and close dialog
      await page.getByRole("tab", { name: /CSP & Segurança/i }).click();
      assert.ok((await page.locator("[data-sec-row]").count()) >= 12);
      await page.getByLabel("Severidade").selectOption("P1");
      assert.ok((await page.locator("[data-sec-row]:visible").count()) >= 4);
      await page.getByLabel("Pesquisar controle").fill("Workers");
      assert.ok((await page.locator("[data-sec-row]:visible").count()) >= 1);
      await page.locator("[data-sec-row]:visible button").first().click();
      await page.getByRole("dialog").waitFor();
      const refHref = await page.locator("#sec-link").getAttribute("href");
      assert.ok(refHref && refHref !== "#");
      const parsedRef = new URL(refHref);
      assert.equal(parsedRef.protocol, "https:");
      assert.ok(
        parsedRef.hostname === "github.com" ||
          parsedRef.hostname === "jogomanager.com" ||
          parsedRef.hostname === "developers.cloudflare.com" ||
          parsedRef.hostname === "dash.cloudflare.com",
      );
      await page.getByRole("button", { name: /fechar/i }).click();
      await page.getByRole("button", { name: /limpar filtros/i }).click();

      // Export JSON verification
      const dlPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: /Exportar relatório JSON/i }).click();
      const dl = await dlPromise;
      assert.match(dl.suggestedFilename(), /^pr179-match3d-csp-audit.*\.json$/);

      // Navigate remaining tabs
      await page.getByRole("tab", { name: /CodSpeed & Bundle/i }).click();
      assert.match(await page.locator("#panel-bench").innerText(), /WorkerMatchView\.apply/);
      await page.getByRole("tab", { name: /CI & Infraestrutura/i }).click();
      assert.match(await page.locator("#panel-infra").innerText(), /RTX 4060/);

      // Desktop & mobile responsive overflow checks
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
        false,
        "desktop viewport must not overflow horizontally",
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("tab", { name: /Match 3D Visual/i }).click();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
        false,
        "mobile viewport must not overflow horizontally",
      );

      assert.deepEqual(pageErrors, []);
      assert.deepEqual(consoleErrors, []);
      await page.close();
    } finally {
      await browser.close();
    }
  },
);
