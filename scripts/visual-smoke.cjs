const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const viewportWidth = Number(process.env.SMOKE_WIDTH || 390);
const viewportHeight = Number(process.env.SMOKE_HEIGHT || 844);
const outputName = process.env.SMOKE_OUTPUT || "mature-chapter1-smoke";
const outputDir = path.resolve(__dirname, "..", "artifacts", outputName);

const firstNarrationPrefix = "Narasi: Kamu adalah seorang murid baru kelas 10 SMA";
const firstRehanPrefix = "Rehan: Eh, bangku di sebelahmu kosong nih";
const firstCorrectChoice = "Kosong kok mas, duduk saja";
const firstWrongChoice = "Balas sinis: 'Lu siapa sih?";
const firstWrongReplyPrefix = "Wahyu:";
const firstRehanReactionPrefix = "Rehan: Waduh";

async function isVisible(locator) {
  return locator.isVisible().catch(() => false);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(outputDir, `${name}.png`), fullPage: false });
}

function labelledPrefix(page, prefix) {
  return page.locator(`[aria-label^=${JSON.stringify(prefix)}]`).first();
}

async function advanceOnce(page, delay = 125) {
  const tapLayer = page.locator('[aria-label="Lanjutkan teks"]').first();
  await tapLayer.waitFor({ state: "visible", timeout: 15000 });
  await tapLayer.click({ force: true });
  await page.waitForTimeout(delay);
}

async function advanceUntil(page, target, description, maximumTaps = 80) {
  for (let tap = 0; tap <= maximumTaps; tap += 1) {
    if (await isVisible(target)) return tap;
    if (tap === maximumTaps) break;
    await advanceOnce(page);
  }
  const labels = await page.locator("[aria-label]").evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("aria-label")).filter(Boolean),
  );
  throw new Error(`Tidak mencapai ${description} setelah ${maximumTaps} tap. Label aktif: ${labels.join(" | ")}`);
}

async function waitForChapterReady(page) {
  const loading = page.locator('[aria-label="Menyiapkan aset Chapter 1"]');
  if (await isVisible(loading)) {
    await loading.waitFor({ state: "hidden", timeout: 30000 });
  }
  await labelledPrefix(page, firstNarrationPrefix).waitFor({ state: "visible", timeout: 30000 });
}

async function visibleStageGeometry(page) {
  const candidates = await page.locator("svg").evaluateAll((elements) =>
    elements
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return {
          x: Math.round(rect.x * 10) / 10,
          y: Math.round(rect.y * 10) / 10,
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
          visible: style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity || 1) > 0,
        };
      })
      .filter((rect) => rect.visible && rect.width >= 150 && rect.height >= 160),
  );
  return candidates.sort((left, right) => right.width * right.height - left.width * left.height)[0] || null;
}

async function recordLayout(page, state, selector) {
  const locator = page.locator(selector).first();
  const box = await locator.boundingBox();
  if (!box) {
    state.clipping.push({ selector, reason: "no-visible-bounding-box" });
    return;
  }
  const tolerance = 2;
  const clipped = box.x < -tolerance
    || box.y < -tolerance
    || box.x + box.width > viewportWidth + tolerance
    || box.y + box.height > viewportHeight + tolerance;
  state.layout.push({ selector, box, clipped });
  if (clipped) state.clipping.push({ selector, box, reason: "outside-viewport" });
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
  const report = {
    url: baseUrl,
    viewport: { width: viewportWidth, height: viewportHeight },
    title: "",
    assertions: {},
    stageGeometry: {},
    layout: [],
    clipping: [],
    errors: [],
  };

  page.on("console", (message) => {
    if (message.type() === "error") report.errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => report.errors.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => {
    report.errors.push(`requestfailed: ${request.url()} :: ${request.failure()?.errorText || "unknown"}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) report.errors.push(`response: ${response.status()} ${response.url()}`);
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await shot(page, "01-home");

  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.waitForTimeout(250);
  await shot(page, "02-chapters");
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await waitForChapterReady(page);

  // Two frames make a regression in either the teacher-desk asset or the
  // opening look-around motion immediately visible.
  await page.waitForTimeout(180);
  await shot(page, "03a-opening-teacher-desk-pan-start");
  await page.waitForTimeout(1450);
  await shot(page, "03b-opening-teacher-desk-pan-later");
  report.assertions.openingNarration = await isVisible(labelledPrefix(page, firstNarrationPrefix));
  await recordLayout(page, report, `[aria-label^=${JSON.stringify(firstNarrationPrefix)}]`);

  // Finish the opening narration regardless of typewriter state or text-page count.
  const rehanPanel = labelledPrefix(page, firstRehanPrefix);
  await advanceUntil(page, rehanPanel, "dialog pertama Rehan", 40);
  await page.waitForTimeout(180);
  await shot(page, "04a-rehan-dialogue-typing");
  report.stageGeometry.rehan = await visibleStageGeometry(page);
  report.assertions.rehanRight = Boolean(
    report.stageGeometry.rehan
      && report.stageGeometry.rehan.x + report.stageGeometry.rehan.width / 2 > viewportWidth / 2,
  );
  await advanceOnce(page, 100);
  await shot(page, "04b-rehan-dialogue-full-page");
  await recordLayout(page, report, `[aria-label^=${JSON.stringify(firstRehanPrefix)}]`);

  const wrongChoice = page.locator(`[aria-label=${JSON.stringify(firstWrongChoice)}]`).first();
  await advanceUntil(page, wrongChoice, "pilihan pertama", 24);
  await page.waitForTimeout(180);
  await shot(page, "05-choice-wahyu-left");
  report.stageGeometry.choiceWahyu = await visibleStageGeometry(page);
  report.assertions.choiceWahyuLeft = Boolean(
    report.stageGeometry.choiceWahyu
      && report.stageGeometry.choiceWahyu.x + report.stageGeometry.choiceWahyu.width / 2 < viewportWidth / 2,
  );
  report.assertions.correctChoicePresent = await isVisible(
    page.locator(`[aria-label=${JSON.stringify(firstCorrectChoice)}]`).first(),
  );
  await recordLayout(page, report, `[aria-label=${JSON.stringify(firstWrongChoice)}]`);

  // Failure now plays authored reaction beats before the stable result card.
  await wrongChoice.click({ force: true });
  const wrongReply = labelledPrefix(page, firstWrongReplyPrefix);
  await wrongReply.waitFor({ state: "visible", timeout: 15000 });
  report.assertions.wrongChoiceSpokenBeforeGameOver = !await isVisible(
    page.getByText("MOMEN INI BERAKHIR", { exact: true }),
  );
  await page.waitForTimeout(180);
  await shot(page, "06a-wrong-choice-spoken-by-wahyu");
  report.stageGeometry.wrongWahyu = await visibleStageGeometry(page);
  report.assertions.wrongWahyuLeft = Boolean(
    report.stageGeometry.wrongWahyu
      && report.stageGeometry.wrongWahyu.x + report.stageGeometry.wrongWahyu.width / 2 < viewportWidth / 2,
  );

  const rehanReaction = labelledPrefix(page, firstRehanReactionPrefix);
  await advanceUntil(page, rehanReaction, "reaksi Rehan terhadap pilihan salah", 16);
  await page.waitForTimeout(180);
  await shot(page, "06b-wrong-reaction-rehan");
  report.assertions.opponentReactionPlayed = await isVisible(rehanReaction);
  await recordLayout(page, report, `[aria-label^=${JSON.stringify(firstRehanReactionPrefix)}]`);

  const gameOverTitle = page.getByText("MOMEN INI BERAKHIR", { exact: true });
  await advanceUntil(page, gameOverTitle, "MOMEN INI BERAKHIR", 100);
  await page.waitForTimeout(180);
  await shot(page, "07-game-over-manual-actions");
  report.assertions.gameOverReachedAfterReactions = await isVisible(gameOverTitle);
  report.assertions.retryButtonPresent = await isVisible(page.locator('[aria-label="Coba Lagi"]').first());
  report.assertions.menuButtonPresent = await isVisible(page.locator('[aria-label="Kembali ke Menu"]').first());
  await recordLayout(page, report, '[aria-label="Coba Lagi"]');
  await recordLayout(page, report, '[aria-label="Kembali ke Menu"]');

  await page.waitForTimeout(1500);
  report.assertions.gameOverRemainsUntilManualAction = await isVisible(gameOverTitle);

  await page.locator('[aria-label="Coba Lagi"]').first().click({ force: true });
  await labelledPrefix(page, firstNarrationPrefix).waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(220);
  await shot(page, "08-retry-location-checkpoint");
  report.assertions.retryReturnsToClassroomCheckpoint = await isVisible(
    labelledPrefix(page, firstNarrationPrefix),
  );
  report.assertions.gameOverClosedAfterRetry = !await isVisible(gameOverTitle);

  const documentSize = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientWidth: document.documentElement.clientWidth,
    clientHeight: document.documentElement.clientHeight,
  }));
  report.documentSize = documentSize;
  report.assertions.noDocumentOverflow = documentSize.scrollWidth <= viewportWidth + 2
    && documentSize.scrollHeight <= viewportHeight + 2;
  report.title = await page.title();

  fs.writeFileSync(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();

  const failedAssertions = Object.entries(report.assertions)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);
  if (report.errors.length || report.clipping.length || failedAssertions.length) {
    if (report.errors.length) console.error(report.errors.join("\n"));
    if (report.clipping.length) console.error(`Clipping: ${JSON.stringify(report.clipping)}`);
    if (failedAssertions.length) console.error(`Assertion gagal: ${failedAssertions.join(", ")}`);
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
