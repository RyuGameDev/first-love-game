const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const viewportWidth = Number(process.env.SMOKE_WIDTH || 390);
const viewportHeight = Number(process.env.SMOKE_HEIGHT || 844);
const outputName = process.env.SMOKE_OUTPUT || "visual-smoke";
const outputDir = path.resolve(__dirname, "..", "artifacts", outputName);

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: edgePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: viewportWidth, height: viewportHeight },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });

  // Finish every narration page and advance to Rehan's first spoken line.
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByText("REHAN", { exact: true }).isVisible().catch(() => false)) break;
    await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outputDir, "07-rehan-dialogue.png") });
  await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
  await page.waitForTimeout(90);
  await page.screenshot({ path: path.join(outputDir, "08-rehan-dialogue-full.png") });

  // Advance through the first choice and capture Wahyu's first spoken line.
  await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
  await page.waitForTimeout(90);
  await page.locator('[aria-label="Kosong kok, Mas. Duduk saja."]').click({ force: true });
  for (let i = 0; i < 18; i += 1) {
    if (await page.getByText("WAHYU", { exact: true }).isVisible().catch(() => false)) break;
    const next = page.locator('[aria-label="Lanjutkan teks"]');
    if (!(await next.count())) break;
    await next.click({ force: true });
    await page.waitForTimeout(105);
  }
  await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
  await page.waitForTimeout(90);
  await page.screenshot({ path: path.join(outputDir, "09-wahyu-dialogue-full.png") });

  fs.writeFileSync(
    path.join(outputDir, "dialogue-report.json"),
    JSON.stringify({ url: baseUrl, errors, hasRehan: await page.getByText("REHAN", { exact: true }).isVisible().catch(() => false) }, null, 2),
  );
  await browser.close();
  if (errors.length) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
