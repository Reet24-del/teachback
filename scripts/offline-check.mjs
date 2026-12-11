// Checks the production build works offline and screenshots the accessibility options.
// usage: npm run build && (npx vite preview --port 4175 &) && node scripts/offline-check.mjs
import puppeteer from "puppeteer-core";
const url = process.env.URL ?? "http://localhost:4175/";
const out = process.env.OUT ?? "screenshots";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"], protocolTimeout: 600000 });
const page = await browser.newPage();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = t => page.evaluate(t => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.includes(t)); if (!b) throw new Error("no button " + t); b.click(); }, t);
const teach = async text => {
  await page.waitForSelector("textarea");
  await page.type("textarea", text);
  const n = await page.evaluate(() => document.querySelectorAll(".bubble.pip").length);
  await click("Explain to Pip");
  await page.waitForFunction(n => document.querySelectorAll(".bubble.pip:not(.thinking)").length > n || document.querySelector(".err"), { timeout: 240000, polling: 1000 }, n);
  return page.evaluate(() => document.querySelector(".err")?.textContent || [...document.querySelectorAll(".bubble.pip")].pop().textContent);
};
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(url, { waitUntil: "networkidle0" });
await click("seasons");
console.log("online:", await teach("We have seasons because the Earth gets closer to the Sun in summer."));
await sleep(2500);
await page.reload({ waitUntil: "networkidle0" });
await sleep(1500);
await page.setOfflineMode(true);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(".card", { timeout: 20000 });
await click("seasons");
console.log("OFFLINE:", await teach("The Earth is tilted on its axis, so in summer our half leans toward the Sun and sunlight hits it more directly, and days are longer."));
await click("Easy reading");
await sleep(400);
await page.screenshot({ path: out + "/mobile-easy-reading-offline.png" });
console.log("aria log:", await page.evaluate(() => !!document.querySelector('[role="log"]')), "replay buttons:", await page.evaluate(() => document.querySelectorAll(".replay").length));
await browser.close();
