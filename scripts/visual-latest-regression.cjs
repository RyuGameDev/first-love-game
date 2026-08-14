const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4212";
const width = Number(process.env.SMOKE_WIDTH || 390);
const height = Number(process.env.SMOKE_HEIGHT || 844);
const output = path.resolve(
  __dirname,
  "..",
  "artifacts",
  process.env.SMOKE_OUTPUT || "latest-regression",
);

async function shot(page, name) {
  await page.screenshot({ path: path.join(output, `${name}.png`) });
}

async function clickLabel(page, label) {
  const target = page.locator(`[aria-label="${label}"]`).first();
  await target.waitFor({ state: "visible", timeout: 15000 });
  await target.click({ force: true });
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: edgePath, headless: true });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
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
    if (response.status() >= 400) errors.push(`response: ${response.status()} ${response.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  await shot(page, "01-home");

  await clickLabel(page, "Mulai");
  await page.waitForTimeout(300);
  await shot(page, "02-chapters-new");

  await clickLabel(page, "Mulai ulang Chapter 1");
  await page.waitForTimeout(550);
  const modalTitleLocator = page.getByText("MULAI ULANG CHAPTER 1?", { exact: true });
  const modalDiagnostics = {
    visible: await modalTitleLocator.isVisible().catch(() => false),
    box: await modalTitleLocator.boundingBox().catch(() => null),
    viewportState: await page.evaluate(() => ({
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      bodyLeft: document.body.getBoundingClientRect().left,
      rootLeft: document.getElementById("root")?.getBoundingClientRect().left ?? null,
    })),
  };
  await shot(page, "03-reset-warning");
  await page.getByText("BATAL", { exact: true }).click({ force: true });

  await clickLabel(page, "Mulai");
  await page.waitForTimeout(500);
  await shot(page, "04-narration-position");

  for (let index = 0; index < 12; index += 1) {
    const wrong = page.locator(`[aria-label="Balas sinis: 'Lu siapa sih?'"]`);
    if (await wrong.isVisible().catch(() => false)) break;
    const next = page.locator('[aria-label="Lanjutkan teks"]');
    if (!(await next.count())) break;
    await next.click({ force: true });
    await page.waitForTimeout(120);
  }
  await shot(page, "05-first-choice");
  await clickLabel(page, "Balas sinis: 'Lu siapa sih?'");
  await page.waitForTimeout(250);
  await shot(page, "06-game-over");
  await page.waitForTimeout(3500);
  await shot(page, "07-game-over-still-paused");

  const gameOverStillVisible = await page.getByText("MOMEN INI BERAKHIR", { exact: true }).isVisible();
  const retryVisible = await page.locator('[aria-label="Coba Lagi"]').isVisible();
  const menuVisible = await page.locator('[aria-label="Kembali ke Menu"]').isVisible();
  const legacyFailureVisible = await page.getByText(/GAGAL BRO/i).isVisible().catch(() => false);

  await clickLabel(page, "Kembali ke Menu");
  await page.waitForTimeout(250);
  await shot(page, "08-chapters-with-save");
  await clickLabel(page, "Mulai ulang Chapter 1");
  await page.getByText("YA, HAPUS", { exact: true }).click({ force: true });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "09-chapters-after-reset");
  const resetStayedInChapters = await page.getByText("DAY 1: MURID SMA", { exact: true }).isVisible();
  const resetShowsStart = await page.locator('[aria-label="Mulai"]').isVisible();

  fs.writeFileSync(
    path.join(output, "report.json"),
    JSON.stringify({
      viewport: { width, height },
      gameOverStillVisible,
      retryVisible,
      menuVisible,
      legacyFailureVisible,
      resetStayedInChapters,
      resetShowsStart,
      modalDiagnostics,
      errors,
    }, null, 2),
  );

  await browser.close();
  if (
    !gameOverStillVisible ||
    !retryVisible ||
    !menuVisible ||
    legacyFailureVisible ||
    !resetStayedInChapters ||
    !resetShowsStart ||
    errors.length
  ) {
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
