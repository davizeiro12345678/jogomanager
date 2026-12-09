const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.join(__dirname, "../..");
const html = path.join(root, "docs/qa/pr179-2026-12-07-operations.html");

test(
  "operations dashboard: verified evidence, priority filters, drilldown, keyboard and mobile",
  { timeout: 55000 },
  async () => {
    for (const profile of ["desktop", "mobile"]) {
      const shot = path.join(root, `docs/qa/pr179-2026-12-07-operations-${profile}.jpg`);
      assert.ok(
        fs.existsSync(shot) && fs.statSync(shot).size > 15000,
        `real ${profile} screenshot required`,
      );
    }
    const core = process.env.PLAYWRIGHT_MODULE;
    assert.ok(core, "PLAYWRIGHT_MODULE required to use installed browser harness");
    const { chromium } = require(core);
    const browser = await chromium.launch({
      executablePath:
        process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
      args: ["--disable-extensions", "--no-first-run"],
    });
    try {
      assert.ok(fs.existsSync(html));
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        acceptDownloads: true,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.getByRole("heading", { name: /centro de operações/i }).waitFor();
      assert.match(await page.locator("#pr-head").innerText(), /4944a4ef/);
      assert.equal((await page.locator("[data-finding]").count()) >= 15, true);
      await page.getByRole("tab", { name: "Incidentes" }).click();
      await page.getByLabel("Prioridade").selectOption("P1");
      assert.equal((await page.locator("[data-finding]:visible").count()) >= 4, true);
      await page.getByLabel("Pesquisar").fill("CodSpeed");
      assert.equal(await page.locator("[data-finding]:visible").count(), 2);
      await page.locator("[data-finding]:visible button").first().click();
      await page.getByRole("dialog").waitFor();
      assert.match(await page.getByRole("dialog").innerText(), /7,58%|4,06%/);
      await page.getByRole("button", { name: /fechar detalhes/i }).click();
      await page.getByRole("button", { name: "Limpar filtros" }).click();
      const dlEvent = page.waitForEvent("download");
      await page.getByRole("button", { name: "Exportar evidências JSON" }).click();
      const download = await dlEvent;
      assert.match(download.suggestedFilename(), /pr179-operacoes.*\.json/);
      await page.getByRole("tab", { name: "CI", exact: true }).click();
      assert.match(await page.locator("#ci-headline").innerText(), /11 aprovados/);
      await page.getByRole("tab", { name: "Infraestrutura" }).click();
      assert.match(await page.locator("#vps-usage").innerText(), /71%/);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
        false,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
        false,
      );
      assert.deepEqual(errors, []);
      await page.close();
    } finally {
      await browser.close();
    }
  },
);
