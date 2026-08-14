const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const baseUrl = process.env.SMOKE_URL || "http://127.0.0.1:4173";
const outputDir = path.resolve(
  __dirname,
  "..",
  "artifacts",
  process.env.SMOKE_OUTPUT || "typing-audio-smoke",
);

const TYPING_VOLUME = 0.24;
const STOPPED_VOLUME = 0;

async function installAudioAudit(context) {
  await context.addInitScript(() => {
    const events = [];
    const ids = new WeakMap();
    const elements = new Map();
    let nextId = 1;

    const idFor = (element) => {
      if (!ids.has(element)) {
        const id = nextId++;
        ids.set(element, id);
        elements.set(id, element);
      }
      return ids.get(element);
    };

    const record = (kind, element, detail = {}) => {
      events.push({
        at: performance.now(),
        kind,
        audioId: idFor(element),
        currentTime: Number.isFinite(element.currentTime) ? element.currentTime : null,
        duration: Number.isFinite(element.duration) ? element.duration : null,
        paused: element.paused,
        volume: element.volume,
        src: element.currentSrc || element.src || "",
        ...detail,
      });
    };

    const mediaPrototype = HTMLMediaElement.prototype;
    const nativePlay = mediaPrototype.play;
    const nativePause = mediaPrototype.pause;
    const volumeDescriptor = Object.getOwnPropertyDescriptor(mediaPrototype, "volume");
    const currentTimeDescriptor = Object.getOwnPropertyDescriptor(mediaPrototype, "currentTime");

    mediaPrototype.play = function auditedPlay() {
      record("play-call", this);
      const result = nativePlay.call(this);
      if (result && typeof result.catch === "function") {
        result.catch((error) => {
          record("play-rejected", this, { error: String(error?.message || error) });
        });
      }
      return result;
    };

    mediaPrototype.pause = function auditedPause() {
      record("pause-call", this);
      return nativePause.call(this);
    };

    if (volumeDescriptor?.get && volumeDescriptor?.set) {
      Object.defineProperty(mediaPrototype, "volume", {
        configurable: volumeDescriptor.configurable,
        enumerable: volumeDescriptor.enumerable,
        get: volumeDescriptor.get,
        set(value) {
          volumeDescriptor.set.call(this, value);
          record("volume-set", this, { assignedVolume: value });
        },
      });
    }

    if (currentTimeDescriptor?.get && currentTimeDescriptor?.set) {
      Object.defineProperty(mediaPrototype, "currentTime", {
        configurable: currentTimeDescriptor.configurable,
        enumerable: currentTimeDescriptor.enumerable,
        get: currentTimeDescriptor.get,
        set(value) {
          currentTimeDescriptor.set.call(this, value);
          record("seek", this, { assignedTime: value });
        },
      });
    }

    window.__typingAudioAudit = {
      events,
      mark(label) {
        events.push({ at: performance.now(), kind: "mark", label });
      },
      snapshot() {
        return Array.from(elements, ([audioId, element]) => ({
          audioId,
          currentTime: Number.isFinite(element.currentTime) ? element.currentTime : null,
          duration: Number.isFinite(element.duration) ? element.duration : null,
          paused: element.paused,
          volume: element.volume,
          src: element.currentSrc || element.src || "",
        }));
      },
    };
  });
}

function approximately(value, expected) {
  return typeof value === "number" && Math.abs(value - expected) < 0.001;
}

async function readAudit(page) {
  return page.evaluate(() => ({
    events: window.__typingAudioAudit.events,
    snapshot: window.__typingAudioAudit.snapshot(),
  }));
}

function findTypingAudioId(events) {
  const volumeEvent = [...events]
    .reverse()
    .find((event) => event.kind === "volume-set" && approximately(event.assignedVolume, TYPING_VOLUME));
  return volumeEvent?.audioId ?? null;
}

async function waitForTypingPlay(page, timeoutMs = 10000) {
  await page.waitForFunction(
    (typingVolume) => {
      const events = window.__typingAudioAudit.events;
      const volumeEvent = [...events]
        .reverse()
        .find(
          (event) =>
            event.kind === "volume-set" &&
            typeof event.assignedVolume === "number" &&
            Math.abs(event.assignedVolume - typingVolume) < 0.001,
        );
      return Boolean(
        volumeEvent &&
          events.some(
            (event) => event.kind === "play-call" && event.audioId === volumeEvent.audioId,
          ),
      );
    },
    TYPING_VOLUME,
    { timeout: timeoutMs },
  );
}

async function openFirstNarration(page) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.locator('[aria-label="Mulai"]').first().click({ force: true });
  await page.locator('[aria-label="Lanjutkan teks"]').waitFor({ state: "visible", timeout: 15000 });
  await waitForTypingPlay(page);
}

async function verifyNaturalCompletion(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await installAudioAudit(context);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

  await openFirstNarration(page);
  await page.evaluate(() => window.__typingAudioAudit.mark("natural-wait-start"));

  await page.waitForFunction(
    ({ typingVolume, stoppedVolume }) => {
      const events = window.__typingAudioAudit.events;
      const mark = [...events].reverse().find((event) => event.kind === "mark" && event.label === "natural-wait-start");
      const typingSet = [...events]
        .reverse()
        .find(
          (event) =>
            event.at >= mark.at &&
            event.kind === "volume-set" &&
            Math.abs(event.assignedVolume - typingVolume) < 0.001,
        );
      if (!typingSet) return false;
      return events.some(
        (event) =>
          event.at > typingSet.at &&
          event.audioId === typingSet.audioId &&
          event.kind === "volume-set" &&
          Math.abs(event.assignedVolume - stoppedVolume) < 0.001,
      );
    },
    { typingVolume: TYPING_VOLUME, stoppedVolume: STOPPED_VOLUME },
    { timeout: 15000 },
  );
  await page.waitForTimeout(350);

  const audit = await readAudit(page);
  const typingAudioId = findTypingAudioId(audit.events);
  const stopEvent = [...audit.events]
    .reverse()
    .find(
      (event) =>
        event.audioId === typingAudioId &&
        event.kind === "volume-set" &&
        approximately(event.assignedVolume, STOPPED_VOLUME),
    );
  const trailing = audit.events.filter(
    (event) =>
      event.audioId === typingAudioId &&
      event.at > stopEvent.at &&
      (event.kind === "play-call" ||
        (event.kind === "volume-set" && approximately(event.assignedVolume, TYPING_VOLUME))),
  );
  const snapshot = audit.snapshot.find((item) => item.audioId === typingAudioId);
  const result = {
    passed: Boolean(stopEvent && snapshot && approximately(snapshot.volume, STOPPED_VOLUME) && trailing.length === 0 && errors.length === 0),
    typingAudioId,
    stopAtMs: stopEvent?.at ?? null,
    finalVolume: snapshot?.volume ?? null,
    typingPlayCallCount: audit.events.filter(
      (event) => event.audioId === typingAudioId && event.kind === "play-call",
    ).length,
    trailingEventsAfterStop: trailing,
    errors,
    relevantEvents: audit.events.filter(
      (event) =>
        event.kind === "mark" ||
        (event.audioId === typingAudioId && event.at >= (stopEvent?.at ?? 0) - 120),
    ),
  };
  await context.close();
  return result;
}

async function verifyTapToReveal(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await installAudioAudit(context);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

  await openFirstNarration(page);
  await page.waitForTimeout(240);
  await page.evaluate(() => window.__typingAudioAudit.mark("tap-to-reveal"));
  await page.locator('[aria-label="Lanjutkan teks"]').click({ force: true });
  await page.waitForTimeout(350);

  const audit = await readAudit(page);
  const typingAudioId = findTypingAudioId(audit.events);
  const tapMark = audit.events.find((event) => event.kind === "mark" && event.label === "tap-to-reveal");
  const stopEvent = audit.events.find(
    (event) =>
      event.audioId === typingAudioId &&
      event.at >= tapMark.at &&
      event.kind === "volume-set" &&
      approximately(event.assignedVolume, STOPPED_VOLUME),
  );
  const trailing = stopEvent
    ? audit.events.filter(
        (event) =>
          event.audioId === typingAudioId &&
          event.at > stopEvent.at &&
          (event.kind === "play-call" ||
            (event.kind === "volume-set" && approximately(event.assignedVolume, TYPING_VOLUME))),
      )
    : [];
  const snapshot = audit.snapshot.find((item) => item.audioId === typingAudioId);
  const result = {
    passed: Boolean(stopEvent && snapshot && approximately(snapshot.volume, STOPPED_VOLUME) && trailing.length === 0 && errors.length === 0),
    typingAudioId,
    tapAtMs: tapMark?.at ?? null,
    stopAtMs: stopEvent?.at ?? null,
    stopLatencyMs: stopEvent && tapMark ? Math.round((stopEvent.at - tapMark.at) * 10) / 10 : null,
    finalVolume: snapshot?.volume ?? null,
    typingPlayCallCount: audit.events.filter(
      (event) => event.audioId === typingAudioId && event.kind === "play-call",
    ).length,
    trailingEventsAfterStop: trailing,
    errors,
    relevantEvents: audit.events.filter(
      (event) =>
        event.kind === "mark" ||
        (event.audioId === typingAudioId && event.at >= (tapMark?.at ?? 0) - 100),
    ),
  };
  await context.close();
  return result;
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: edgePath,
    headless: true,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  const naturalCompletion = await verifyNaturalCompletion(browser);
  const tapToReveal = await verifyTapToReveal(browser);
  await browser.close();

  const report = {
    url: baseUrl,
    generatedAt: new Date().toISOString(),
    passed: naturalCompletion.passed && tapToReveal.passed,
    naturalCompletion,
    tapToReveal,
  };
  fs.writeFileSync(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    url: report.url,
    passed: report.passed,
    naturalCompletion: {
      passed: naturalCompletion.passed,
      finalVolume: naturalCompletion.finalVolume,
      trailingEventCount: naturalCompletion.trailingEventsAfterStop.length,
      errorCount: naturalCompletion.errors.length,
    },
    tapToReveal: {
      passed: tapToReveal.passed,
      stopLatencyMs: tapToReveal.stopLatencyMs,
      finalVolume: tapToReveal.finalVolume,
      trailingEventCount: tapToReveal.trailingEventsAfterStop.length,
      errorCount: tapToReveal.errors.length,
    },
  }, null, 2));
  if (!report.passed) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
