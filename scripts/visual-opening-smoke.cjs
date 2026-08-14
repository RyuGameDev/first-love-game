const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4188";
const width = Number(process.env.SMOKE_WIDTH || 390);
const height = Number(process.env.SMOKE_HEIGHT || 844);
const deviceScaleFactor = Number(process.env.SMOKE_DPR || 1);
const output = path.resolve(__dirname, "..", "artifacts", process.env.SMOKE_OUTPUT || "opening-smoke");

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: edgePath, headless: true });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(output, "01-home.png") });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(output, "02-chapters.png") });

  // Create an in-progress save through the normal UI, then return to the
  // chapter list so the restart control and LANJUTKAN state are exercised.
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.waitForTimeout(300);
  await page.locator('[aria-label="Kembali ke daftar chapter"]').first().click({ force: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(output, "03-chapters-with-save.png") });
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
