const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

(async () => {
  const root = path.resolve(__dirname, "../..");
  const html = path.join(root, "docs/qa/pr179-2026-12-07-operations.html");
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    headless: true,
    args: ["--no-first-run", "--disable-extensions"],
  });
  try {
    for (const size of [
      { label: "desktop", width: 1440, height: 900 },
      { label: "mobile", width: 390, height: 844 },
    ]) {
      const page = await browser.newPage({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.getByRole("tab", { name: "Incidentes" }).click();
      await page.getByLabel("Prioridade").selectOption("P1");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      assert.deepEqual(errors, []);
      const dest = path.join(root, "docs/qa/pr179-2026-12-07-operations-" + size.label + ".jpg");
      await page.screenshot({
        path: dest,
        type: "jpeg",
        quality: 76,
        fullPage: true,
        animations: "disabled",
      });
      const bytes = fs.statSync(dest).size;
      assert.ok(bytes > 15000 && bytes < 1500000, "screenshot expected within controlled size");
      console.log(
        JSON.stringify({
          label: size.label,
          viewport: size.width + "x" + size.height,
          bytes,
          file: path.basename(dest),
          overflow: false,
        }),
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.stack || String(error));
  process.exitCode = 1;
});
