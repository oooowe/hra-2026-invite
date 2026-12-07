import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

async function december(viewport, init) {
  const page = await browser.newPage({ viewport });
  if (init) await page.addInitScript(init);
  await page.goto(srv.url + "/v3/dev/scene.html");
  await page.waitForFunction(() => window.__scene, null, { timeout: 20000 });
  await page.evaluate(() => window.__scene.skipToDecember());
  return page;
}
const rect = page => page.evaluate(() => window.__scene.door26ScreenRect());
const inside = (r, v) => r.x >= 0 && r.y >= 0 && r.x + r.w <= v.width && r.y + r.h <= v.height && r.w > 8 && r.h > 8;

for (const v of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`door 26 is on screen at ${v.width}x${v.height}`, async () => {
    const page = await december(v);
    const r = await rect(page);
    assert.ok(inside(r, v), JSON.stringify(r));
    await page.close();
  });
}

test("tapping door 26 hits, tapping elsewhere misses", async () => {
  const page = await december({ width: 390, height: 844 });
  const r = await rect(page);
  assert.equal(await page.evaluate(([x, y]) => window.__scene.hitDoor26(x, y), [r.x + r.w / 2, r.y + r.h / 2]), true);
  assert.equal(await page.evaluate(() => window.__scene.hitDoor26(20, 20)), false);
  await page.close();
});

test("after rotating the screen the new door position still hits", async () => {
  const page = await december({ width: 390, height: 844 });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const r = await rect(page);
  assert.ok(inside(r, { width: 844, height: 390 }), JSON.stringify(r));
  assert.equal(await page.evaluate(([x, y]) => window.__scene.hitDoor26(x, y), [r.x + r.w / 2, r.y + r.h / 2]), true);
  await page.close();
});

test("opening and diving in fills the screen within 3s", async () => {
  const page = await december({ width: 390, height: 844 });
  const out = await page.evaluate(async () => {
    const t = performance.now();
    await window.__scene.openDoor26();
    const r = await window.__scene.diveIn({ durationMs: 1200 });
    return { r, ms: performance.now() - t };
  });
  assert.ok(out.ms < 3000, "took " + out.ms);
  assert.ok(out.r.w >= 390 * 0.9, JSON.stringify(out.r));
  await page.close();
});

test("a refused tilt permission does not stop the door", async () => {
  const page = await december({ width: 390, height: 844 }, () => {
    window.DeviceOrientationEvent = window.DeviceOrientationEvent || function () {};
    window.DeviceOrientationEvent.requestPermission = () => Promise.reject(new Error("denied"));
  });
  const res = await page.evaluate(async () => {
    const { requestTiltOnce } = await import("/v3/js/scene.js");
    const tilt = await requestTiltOnce();
    await window.__scene.openDoor26();
    return { tilt, open: window.__scene.doorOpen };
  });
  assert.equal(res.tilt, "denied");
  assert.equal(res.open, true);
  await page.close();
});

test("opening the door lets out a soft glow and a few slow sparkles, not a firework", async () => {
  const page = await december({ width: 390, height: 844 });
  assert.equal((await page.evaluate(() => ({ ...window.__scene.fx }))).sparkles, 0);
  const after = await page.evaluate(async () => { await window.__scene.openDoor26({ durationMs: 600 }); return { ...window.__scene.fx }; });
  assert.ok(after.sparkles >= 5 && after.sparkles <= 60, "sparkles " + after.sparkles);
  assert.equal(after.rays, 0, "default look has no light rays");
  await page.close();
});
