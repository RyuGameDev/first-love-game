const { chromium } = require("playwright-core");
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
(async () => {
  console.log("launch");
  const browser = await chromium.launch({ executablePath: edge, headless: true });
  console.log("context");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on("console", m => console.log("console", m.type(), m.text()));
  page.on("pageerror", e => console.log("pageerror", e.message));
  console.log("goto");
  await page.goto("http://127.0.0.1:4173", { waitUntil: "domcontentloaded", timeout: 20000 });
  console.log("loaded", await page.title());
  await page.waitForTimeout(1500);
  console.log("labels", await page.locator('[aria-label]').evaluateAll(es => es.map(e => e.getAttribute('aria-label')).slice(0,20)));
  await browser.close();
  console.log("done");
})().catch(e => { console.error(e); process.exitCode=1; });
