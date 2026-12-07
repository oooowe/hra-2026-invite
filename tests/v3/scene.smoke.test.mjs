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


test("a lifting page never dips behind the page under it (no early month swap)", async () => {
  const page = await openScene();
  const worst = await page.evaluate(() => {
    const s = window.__scene, pg = s.pages[0], pos = pg.geom.attributes.position, rest = pg.geom.userData.rest;
    const tilt = 17 * Math.PI / 180;
    let worst = 0;
    for (const k of [0.03, 0.08, 0.15, 0.25, 0.35]) {
      s.debugBend(0, k);
      for (let i = 0; i < pos.count; i++) {
        const along = -rest[i * 3 + 1];                 // arc length from the hinge
        const restZ = Math.sin(tilt) * along;          // where the page lies flat on the stack
        worst = Math.min(worst, pos.getZ(i) - restZ);
      }
    }
    return worst;
  });
  assert.ok(worst > -0.002, "page dipped behind its rest plane by " + worst.toFixed(4));
  await page.close();
});

test("the December page is drawn at high resolution", async () => {
  const page = await openScene();
  assert.ok(await page.evaluate(() => window.__scene.pages[11].canvas.width) >= 2048);
  await page.close();
});

test("lowering quality keeps text sharp on high-density screens", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.goto(srv.url + "/v3/dev/scene.html");
  await page.waitForFunction(() => window.__scene, null, { timeout: 20000 });
  await page.evaluate(() => window.__scene.degrade());
  assert.ok(await page.evaluate(() => window.__scene.renderer.getPixelRatio()) >= 1.5);
  await page.close();
});

test("December paper reads as white on screen, not beige", async () => {
  const page = await openScene();
  await page.evaluate(() => window.__scene.skipToDecember());
  await page.waitForTimeout(300);
  const buf = await page.screenshot({ clip: { x: 190, y: 555, width: 4, height: 4 } });
  const px = await page.evaluate(async b64 => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = 4; c.height = 4; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    return [...g.getImageData(1, 1, 1, 1).data];
  }, buf.toString("base64"));
  assert.ok(px[0] > 245 && px[1] > 242 && px[2] > 234, "paper " + px);
  await page.close();
});
