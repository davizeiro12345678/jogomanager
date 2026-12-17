const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "../..");
const output = path.join(root, "docs", "qa");
const modulePath = process.env.PLAYWRIGHT_MODULE;
if (!modulePath) throw Error("PLAYWRIGHT_MODULE must point to an installed local playwright-core");
const { chromium } = require(modulePath);
const executablePath =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

(async () => {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--disable-extensions", "--no-first-run"],
  });
  try {
    const cases = [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 },
    ];
    for (const item of cases) {
      const page = await browser.newPage({
        viewport: { width: item.width, height: item.height },
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(
        pathToFileURL(path.join(output, "pr179-2026-12-06-interactive-audit.html")).href,
      );
      await page.getByRole("tab", { name: "Domínios" }).click();
      await page.getByLabel("Rota observada").selectOption("/auth?from=pr179");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      assert.deepEqual(errors, []);
      const destination = path.join(output, "pr179-2026-12-06-canonical-" + item.name + ".jpg");
      await page.screenshot({
        path: destination,
        type: "jpeg",
        quality: 83,
        fullPage: true,
        animations: "disabled",
      });
      const imageSize = fs.statSync(destination).size;
      assert.ok(imageSize > 10000, "Captured image must not be blank");
      console.log(
        JSON.stringify({
          profile: item.name,
          width: item.width,
          height: item.height,
          file: path.basename(destination),
          bytes: imageSize,
        }),
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
