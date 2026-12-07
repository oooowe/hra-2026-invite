import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

async function openScene() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", e => { throw e; });
  await page.goto(srv.url + "/v3/dev/scene.html");
  await page.waitForFunction(() => window.__scene, null, { timeout: 20000 });
  return page;
}
const centrePixel = page => page.evaluate(() => window.__scene.samplePixel(0.5, 0.45));

test("flipThrough 1→12 resolves in time and lands on December", async () => {
  const page = await openScene();
  assert.equal(await page.evaluate(() => window.__scene.month), 1);
  assert.equal(await page.evaluate(() => window.__scene.pages.length), 12);
  const ms = await page.evaluate(async () => { const t = performance.now(); await window.__scene.flipThrough(1, 12, { durationMs: 3000 }); return performance.now() - t; });
  assert.ok(ms < 4000, "took " + ms);
  assert.equal(await page.evaluate(() => window.__scene.month), 12);
  await page.close();
});

test("the calendar is visible in the middle of the screen", async () => {
  const page = await openScene();
  const [r, g, b] = await centrePixel(page);
  const bg = await page.evaluate(() => window.__scene.samplePixel(0.5, 0.02));
  const diff = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
  assert.ok(diff > 30, `centre ${r},${g},${b} vs background ${bg}`);
  await page.close();
});

test("skipToDecember jumps straight to month 12", async () => {
  const page = await openScene();
  await page.evaluate(() => window.__scene.skipToDecember());
  assert.equal(await page.evaluate(() => window.__scene.month), 12);
  await page.close();
});

test("door 26 stays hidden until the November page has lifted away", async () => {
  const page = await openScene();
  assert.equal(await page.evaluate(() => window.__scene.doorVisible), false);
  await page.evaluate(() => { for (let i = 0; i < 10; i++) window.__scene.debugBend(i, 1); });
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => window.__scene.doorVisible), false, "still hidden behind November");
  await page.evaluate(() => window.__scene.skipToDecember());
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => window.__scene.doorVisible), true);
  await page.close();
});

