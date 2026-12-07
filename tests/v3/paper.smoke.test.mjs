import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

async function open(q, opts = {}) {
  const page = await browser.newPage({ viewport: { width: 600, height: 900 } });
  if (opts.blockFonts) await page.route("**/fonts.gstatic.com/**", r => r.abort());
  await page.goto(srv.url + "/v3/dev/paper.html" + q);
  await page.waitForFunction(() => window.__paper && window.__paper.done, null, { timeout: 8000 });
  return page;
}
const px = (page, day) => page.evaluate(d => window.__paper.cellPixel(d), day);

test("fonts load and the December 26 door is gold foil", async () => {
  const page = await open("?m=12&doors=1");
  assert.equal(await page.evaluate(() => window.__paper.fontsReady), true);
  const [r, g, b] = await px(page, 26);
  assert.ok(r > 150 && g > 120 && b < 110, `gold expected, got ${r},${g},${b}`);
  await page.close();
});

test("December 27 is plain ivory paper", async () => {
  const page = await open("?m=12&doors=1");
  const [r, g, b] = await px(page, 27);
  assert.ok(r > 215 && g > 205 && b > 180 && r - b < 45, `ivory expected, got ${r},${g},${b}`);
  await page.close();
});

test("November memo area carries printed text", async () => {
  const page = await open("?m=11");
  const ratio = await page.evaluate(() => window.__paper.inkRatio("memo"));
  assert.ok(ratio > 0.01, "ink ratio " + ratio);
  await page.close();
});

test("blocked fonts fall back within the timeout and still draw", async () => {
  const t0 = Date.now();
  const page = await open("?m=9", { blockFonts: true });
  assert.ok(Date.now() - t0 < 6000);
  assert.equal(await page.evaluate(() => window.__paper.fontsReady), false);
  const ratio = await page.evaluate(() => window.__paper.inkRatio("memo"));
  assert.ok(ratio > 0.01);
  await page.close();
});
