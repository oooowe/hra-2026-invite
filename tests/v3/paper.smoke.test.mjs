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

test("December 5 is printed paper, not a door recess", async () => {
  const page = await open("?m=12&doors=1");
  const [r, g, b] = await px(page, 5);
  assert.ok(r > 232 && g > 226 && b > 214, `plain paper expected, got ${r},${g},${b}`);
  await page.close();
});

test("a fast January page draws its month numeral in red", async () => {
  const page = await open("?m=1");
  const ratio = await page.evaluate(() => window.__paper.inkRatio("header"));
  assert.ok(ratio > 0.03, "header ink " + ratio);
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

test("every Korean string drawn on the pages has its real font loaded", async () => {
  const page = await open("?m=12&doors=1");
  const missing = await page.evaluate(async () => {
    const { MONTHS, MEMOS } = await import("/v3/js/data.js");
    const need = [];
    for (const m of MONTHS) need.push(['800 44px "Nanum Myeongjo"', m.line]);
    for (const books of Object.values(MEMOS)) for (const b of books) need.push(['800 30px "Nanum Myeongjo"', b]);
    need.push(['700 20px "Noto Sans KR"', "일월화수목금토 이달의 책"]);
    need.push(['400 20px "Noto Sans KR"', "토"]);
    return need.filter(([f, t]) => !document.fonts.check(f, t)).map(([, t]) => t);
  });
  assert.deepEqual(missing, []);
  await page.close();
});

async function drawLog(q) {
  const page = await browser.newPage({ viewport: { width: 600, height: 900 } });
  await page.addInitScript(() => {
    window.__draws = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...r) {
      window.__draws.push({ t: String(t), x, y, font: this.font, align: this.textAlign });
      return orig.call(this, t, x, y, ...r);
    };
  });
  await page.goto(srv.url + "/v3/dev/paper.html" + q);
  await page.waitForFunction(() => window.__paper && window.__paper.done, null, { timeout: 8000 });
  return page;
}

test("date numerals use a sturdy face that survives being drawn small", async () => {
  const page = await drawLog("?m=12&doors=1");
  const fonts = await page.evaluate(() => window.__draws.filter(d => ["4", "14", "24"].includes(d.t)).map(d => d.font));
  assert.ok(fonts.length >= 3);
  for (const f of fonts) assert.ok(!/Bodoni/.test(f), "date drawn in " + f);
  await page.close();
});

test("every date, including the gold 26, is centred in its cell", async () => {
  const page = await drawLog("?m=12&doors=1");
  const off = await page.evaluate(() => {
    const L = window.__paper.layout;
    return [5, 14, 26, 31].map(day => {
      const c = L.cells.find(x => x.day === day);
      const d = window.__draws.filter(x => x.t === String(day) && x.y >= c.y && x.y <= c.y + c.h).pop();
      return { day, align: d.align, dx: Math.abs(d.x - (c.x + c.w / 2)) / c.w };
    });
  });
  for (const o of off) { assert.equal(o.align, "center", JSON.stringify(o)); assert.ok(o.dx < 0.02, JSON.stringify(o)); }
  await page.close();
});

test("class-day rings on 5, 12 and 19 are all the same size", async () => {
  const page = await browser.newPage({ viewport: { width: 600, height: 900 } });
  await page.addInitScript(() => {
    window.__rings = [];
    const orig = CanvasRenderingContext2D.prototype.ellipse;
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ...r) { window.__rings.push(rx); return orig.call(this, x, y, rx, ...r); };
  });
  await page.goto(srv.url + "/v3/dev/paper.html?m=12&doors=1");
  await page.waitForFunction(() => window.__paper && window.__paper.done, null, { timeout: 8000 });
  const r = await page.evaluate(() => window.__rings);
  assert.equal(r.length, 3);
  assert.ok(Math.max(...r) - Math.min(...r) < 0.5, JSON.stringify(r));
  await page.close();
});

test("the paper is a clean near-white", async () => {
  const page = await open("?m=12&doors=1");
  const [r, g, b] = await px(page, 27);
  assert.ok(r > 238 && g > 236 && b > 228, `white paper expected, got ${r},${g},${b}`);
  await page.close();
});

test("the gold 26 is a bright, warm gold", async () => {
  const page = await open("?m=12&doors=1");
  const lum = await page.evaluate(() => {
    const c = window.__paper.layout.cells.find(x => x.day === 26), g = document.getElementById("c").getContext("2d");
    const d = g.getImageData(Math.round(c.x + c.w * 0.2), Math.round(c.y + c.h * 0.7), 6, 6).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return s / (d.length / 4);
  });
  assert.ok(lum > 165, "gold luminance " + lum.toFixed(0));
  await page.close();
});

test("?deco stickers decorate December without covering any date, ring or memo line", async () => {
  // compare each date cell and the memo block with and without stickers
  const grab = async q => {
    const page = await open(q);
    const out = await page.evaluate(() => {
      const c = document.getElementById("c"), g = c.getContext("2d"), L = window.__paper.layout;
      const box = (x, y, w, h) => Array.from(g.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data);
      const cells = L.cells.filter(k => k.day !== 26).map(k => box(k.x + k.w * 0.25, k.y + k.h * 0.18, k.w * 0.5, k.h * 0.5));
      const memo = box(L.memo.x, L.memo.y, L.memo.w * 0.5, L.memo.h * 0.6);
      const tree = box(L.cells[0].x - L.cells[0].w * 2, L.cells[0].y, L.cells[0].w * 1.6, L.cells[0].h);  // empty Sun/Mon of week one
      return { cells, memo, tree };
    });
    await page.close(); return out;
  };
  const plain = await grab("?m=12&doors=1"), deco = await grab("?m=12&doors=1&deco=1");
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); };
  plain.cells.forEach((c, i) => assert.ok(diff(c, deco.cells[i]) < 0.01, "date cell " + i + " covered"));
  assert.ok(diff(plain.memo, deco.memo) < 0.01, "memo covered");
  assert.ok(diff(plain.tree, deco.tree) > 0.05, "no sticker in the empty first-week cells");
});
