const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

const projectRoot = path.join(__dirname, "../..");
const html = path.join(projectRoot, "docs/qa/pr179-2026-12-06-interactive-audit.html");
const evidence = JSON.parse(
  fs.readFileSync(
    path.join(projectRoot, "docs/qa/pr179-2026-12-06-public-browser-observations.json"),
    "utf8",
  ),
);
const playModule = process.env.PLAYWRIGHT_MODULE;
if (!playModule) throw Error("Set PLAYWRIGHT_MODULE to the installed playwright-core package");
const { chromium } = require(playModule);
const chrome =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

test(
  "standalone visual QA dashboard: filters, evidence, export, responsive",
  { timeout: 105000 },
  async () => {
    assert.equal(evidence.results.length, 24);
    const browser = await chromium.launch({
      executablePath: chrome,
      headless: true,
      args: ["--disable-extensions", "--no-first-run"],
    });
    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        acceptDownloads: true,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page
        .getByRole("heading", { name: /auditoria visual/i })
        .first()
        .waitFor();
      await page.getByRole("tab", { name: /rotas/i }).click();
      assert.equal(await page.locator("[data-test=route-row]").count(), 24);
      await page.getByLabel("Resolução").selectOption("mobile");
      assert.equal(await page.locator("[data-test=route-row]").count(), 12);
      await page.getByLabel("Status da rota").selectOption("review");
      assert.equal(await page.locator("[data-test=route-row]").count(), 3);
      await page.getByLabel("Buscar rota").fill("produtos");
      assert.equal(await page.locator("[data-test=route-row]").count(), 1);
      await page.locator("[data-test=route-row] button").first().click();
      await page.getByRole("dialog").waitFor();
      assert.match(await page.getByRole("dialog").innerText(), /produtos/i);
      await page.getByRole("button", { name: /fechar detalhe/i }).click();
      await page.getByRole("button", { name: /limpar filtros/i }).click();
      assert.equal(await page.locator("[data-test=route-row]").count(), 24);
      const p = page.waitForEvent("download");
      await page.getByRole("button", { name: /exportar json/i }).click();
      const dl = await p;
      assert.match(dl.suggestedFilename(), /pr179.*\.json$/);
      await page.getByRole("tab", { name: /domínios/i }).click();
      await page.getByLabel("Rota observada").selectOption("/auth?from=pr179");
      const assertDomainUrl = (raw, expectedOrigin) => {
        const parsed = new URL(raw.trim());
        assert.equal(parsed.origin, expectedOrigin);
        assert.equal(parsed.pathname, "/auth");
        assert.equal(parsed.searchParams.get("from"), "pr179");
      };
      assertDomainUrl(
        await page.locator("#domain-source").innerText(),
        "https://www.jogomanager.com",
      );
      assertDomainUrl(
        await page.locator("#domain-current").innerText(),
        "https://football-manager.app",
      );
      assertDomainUrl(
        await page.locator("#domain-expected").innerText(),
        "https://jogomanager.com",
      );
      assert.match(await page.locator("#domain-verdict").innerText(), /divergência/i);
      await page.getByRole("tab", { name: /evidências/i }).click();
      assert.equal(
        await page.locator('img[src*="canonical-"]').count(),
        2,
        "desktop/mobile domain screenshots",
      );
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('img[src*="canonical-"]')].every(
            (img) => img.complete && img.naturalWidth > 0,
          ),
        null,
        { timeout: 7000 },
      );
      assert.ok((await page.locator("img[alt]").count()) >= 2, "real public screenshots");
      await page.locator("img").first().scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () => [...document.images].filter((i) => i.complete && i.naturalWidth > 0).length >= 2,
        null,
        { timeout: 7000 },
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        "mobile must not overflow",
      );
      assert.deepEqual(errors, [], "no browser runtime errors");
      await page.close();
    } finally {
      await browser.close();
    }
  },
);
