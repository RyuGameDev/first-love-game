const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const outputName = process.env.SMOKE_OUTPUT || "visual-emotion-smoke";
const outputDir = path.resolve(__dirname, "..", "artifacts", outputName);

async function isVisible(locator) {
  return locator.isVisible().catch(() => false);
}

async function advanceUntil(page, target, description, maximumTaps = 80) {
  for (let tap = 0; tap < maximumTaps; tap += 1) {
    if (await isVisible(target)) return tap;

    const advance = page.locator('[aria-label="Lanjutkan teks"]');
    if (!(await advance.count())) {
      throw new Error(`Tidak bisa mencapai ${description}: tombol lanjut tidak tersedia.`);
    }

    await advance.click({ force: true });
    // DialoguePanel deliberately leaves a 90 ms blank beat between text pages.
    await page.waitForTimeout(125);
  }

  throw new Error(`Tidak bisa mencapai ${description} setelah ${maximumTaps} tap.`);
}

async function choose(page, label) {
  const choice = page.locator(`[aria-label=${JSON.stringify(label)}]`).first();
  await advanceUntil(page, choice, `pilihan \"${label}\"`);
  await choice.click({ force: true });
  await page.waitForTimeout(180);
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });

  const browser = await chromium.launch({ executablePath: edgePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  const captures = [];

  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => {
    errors.push(`requestfailed: ${request.url()} :: ${request.failure()?.errorText || "unknown"}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`response: ${response.status()} ${response.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });

  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });

  await choose(page, "Kosong kok, Mas. Duduk saja.");
  await choose(page, "Iya, aku belum ada kenalan dan teman di sini.");

  const veraDialogue = page.locator('[aria-label^="Vera: Ooh, jadi nama kamu Wahyu"]');
  await advanceUntil(page, veraDialogue, "dialog Vera cheerful");
  const hasVeraDialogue = await isVisible(veraDialogue);
  await page.waitForTimeout(320);
  const veraPath = path.join(outputDir, "01-vera-cheerful-amber.png");
  await page.screenshot({ path: veraPath, fullPage: false });
  captures.push({ emotion: "cheerful_02", character: "vera", file: veraPath });

  await choose(page, "Kalian udah saling kenal, ya?");
  await choose(page, "(Lihat balik ke Lala)");

  const lalaDialogue = page.locator('[aria-label="Lala: HAH? ENGGAK!"]');
  await advanceUntil(page, lalaDialogue, "dialog Lala shy/flustered");
  const hasLalaDialogue = await isVisible(lalaDialogue);
  await page.waitForTimeout(320);
  const lalaPath = path.join(outputDir, "02-lala-shy-magenta.png");
  await page.screenshot({ path: lalaPath, fullPage: false });
  captures.push({ emotion: "shy_02", character: "lala", file: lalaPath });

  const report = {
    url: baseUrl,
    viewport: { width: 390, height: 844 },
    captures,
    hasVeraDialogue,
    hasLalaDialogue,
    errors,
  };
  fs.writeFileSync(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2));

  await browser.close();
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
