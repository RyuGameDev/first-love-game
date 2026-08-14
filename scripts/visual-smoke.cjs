const { chromium } = require("playwright-core");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const viewportWidth = Number(process.env.SMOKE_WIDTH || 390);
const viewportHeight = Number(process.env.SMOKE_HEIGHT || 844);
const outputName = process.env.SMOKE_OUTPUT || "visual-smoke";
const outputDir = path.resolve(__dirname, "..", "artifacts", outputName);

async function shot(page, name) {
  await page.screenshot({ path: path.join(outputDir, `${name}.png`), fullPage: false });
}

async function clickByText(page, text) {
  const target = page.getByText(text, { exact: true }).first();
  await target.waitFor({ state: "visible", timeout: 15000 });
  await target.click({ force: true });
}

(async () => {
  const fs = require("fs");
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
  page.on("requestfailed", (request) => {
    errors.push(`requestfailed: ${request.url()} :: ${request.failure()?.errorText || "unknown"}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`response: ${response.status()} ${response.url()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await shot(page, "01-home");
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await shot(page, "02-chapters");
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.waitForTimeout(300);
  await shot(page, "03-narration-typing");
  await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
  await page.waitForTimeout(90);
  await shot(page, "03b-narration-full");

  // First tap reveals the current text page. Repeated taps page/advance until
  // the first choice appears; buttons are detected by their accessible text.
  for (let i = 0; i < 10; i += 1) {
    const wrong = page.getByText("Balas sinis: 'Lu siapa sih?'", { exact: true });
    if (await wrong.isVisible().catch(() => false)) break;
    const next = page.locator('[aria-label="Lanjutkan teks"]');
    if (!(await next.count())) break;
    await next.click({ force: true });
    await page.waitForTimeout(125);
  }
  await shot(page, "04-first-choice");
  await page.locator(`[aria-label="Balas sinis: 'Lu siapa sih?'"]`).click({ force: true });
  await page.waitForTimeout(250);
  await shot(page, "05-game-over");
  await page.waitForTimeout(1100);
  await shot(page, "05b-retry-reaction");
  await page.waitForTimeout(2600);
  await shot(page, "06-auto-retry-location");

  fs.writeFileSync(
    path.join(outputDir, "report.json"),
    JSON.stringify({ url: baseUrl, viewport: { width: viewportWidth, height: viewportHeight }, errors, title: await page.title() }, null, 2),
  );
  await browser.close();
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
