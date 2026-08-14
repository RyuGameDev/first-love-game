const { chromium } = require("playwright-core");
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
(async () => {
  const browser = await chromium.launch({ executablePath: edge, headless: true });
  const page = await (await browser.newContext({ viewport:{width:390,height:844},isMobile:true,hasTouch:true })).newPage();
  page.on("pageerror", e=>console.log("pageerror",e.message));
  await page.goto(process.env.SMOKE_URL || "http://127.0.0.1:4173",{waitUntil:"domcontentloaded"});
  await page.evaluate(()=>localStorage.clear()); await page.reload({waitUntil:"domcontentloaded"}); await page.waitForTimeout(700);
  await page.locator('[aria-label="Mulai"]').click({force:true}); await page.waitForTimeout(100);
  await page.locator('[aria-label="Mulai"]').click({force:true}); await page.waitForTimeout(300);
  for(let i=0;i<15;i++){
    console.log(i, await page.locator('[aria-label]').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label'))));
    console.log("text",(await page.locator("body").innerText()).slice(-250));
    const t=page.locator('[aria-label="Lanjutkan teks"]'); if(await t.count()) await t.click({force:true}); else break;
    await page.waitForTimeout(160);
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
