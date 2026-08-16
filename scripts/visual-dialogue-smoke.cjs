const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const viewportWidth = Number(process.env.SMOKE_WIDTH || 390);
const viewportHeight = Number(process.env.SMOKE_HEIGHT || 844);
const outputName = process.env.SMOKE_OUTPUT || "mature-dialogue-smoke";
const outputDir = path.resolve(__dirname, "..", "artifacts", outputName);

function labelledPrefix(page, prefix) {
  return page.locator(`[aria-label^=${JSON.stringify(prefix)}]`).first();
}

async function visible(locator) {
  return locator.isVisible().catch(() => false);
}

async function advance(page) {
  const tap = page.locator('[aria-label="Lanjutkan teks"]').first();
  await tap.waitFor({ state: "visible", timeout: 15000 });
  await tap.click({ force: true });
  await page.waitForTimeout(125);
}

async function advanceUntil(page, locator, label, maximumTaps) {
  for (let index = 0; index <= maximumTaps; index += 1) {
    if (await visible(locator)) return;
    if (index === maximumTaps) break;
    await advance(page);
  }
  throw new Error(`Tidak mencapai ${label} setelah ${maximumTaps} tap.`);
}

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
  page.on("requestfailed", (request) => {
    errors.push(`requestfailed: ${request.url()} :: ${request.failure()?.errorText || "unknown"}`);
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });

  const firstRehan = labelledPrefix(page, "Rehan: Eh, bangku di sebelahmu kosong nih");
  await advanceUntil(page, firstRehan, "dialog pertama Rehan", 40);
  const firstRehanWasVisible = await visible(firstRehan);
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(outputDir, "01-rehan-dialogue-typing.png") });
  await advance(page);
  await page.screenshot({ path: path.join(outputDir, "02-rehan-dialogue-full-page.png") });

  const correctChoice = page.locator('[aria-label="Kosong kok mas, duduk saja"]').first();
  await advanceUntil(page, correctChoice, "pilihan pertama", 24);
  await page.screenshot({ path: path.join(outputDir, "03-choice-wahyu-left.png") });
  await correctChoice.click({ force: true });

  const wahyuAnswer = labelledPrefix(page, "Wahyu: Kosong kok mas, duduk saja");
  await wahyuAnswer.waitFor({ state: "visible", timeout: 15000 });
  const correctAnswerWasSpoken = await visible(wahyuAnswer);
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(outputDir, "04-correct-answer-wahyu-left.png") });
  await advance(page);
  await page.screenshot({ path: path.join(outputDir, "05-correct-answer-full-page.png") });

  const report = {
    url: baseUrl,
    viewport: { width: viewportWidth, height: viewportHeight },
    errors,
    assertions: {
      firstRehanVisible: firstRehanWasVisible,
      correctAnswerIsSpoken: correctAnswerWasSpoken,
      noPrematureGameOver: !await visible(page.getByText("MOMEN INI BERAKHIR", { exact: true })),
    },
  };
  fs.writeFileSync(path.join(outputDir, "dialogue-report.json"), JSON.stringify(report, null, 2));
  await browser.close();

  const failed = Object.entries(report.assertions).filter(([, passed]) => !passed);
  if (errors.length || failed.length) {
    if (errors.length) console.error(errors.join("\n"));
    if (failed.length) console.error(`Assertion gagal: ${failed.map(([name]) => name).join(", ")}`);
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
