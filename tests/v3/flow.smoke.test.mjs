import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium, devices } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

async function open(opts = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: opts.reduce ? "reduce" : "no-preference" });
  page.on("pageerror", e => console.error("pageerror", e.message));
  if (opts.init) await page.addInitScript(opts.init);
  const seen = [];
  await page.exposeFunction("__phase", p => seen.push(p));
  await page.addInitScript(() => { window.__onPhase = p => window.__phase(p); });
  await page.goto(srv.url + "/v3/");
  return { page, seen };
}
const phase = page => page.evaluate(() => window.__v3 && window.__v3.phase);
const waitPhase = (page, p, ms) => page.waitForFunction(p => window.__v3 && window.__v3.phase === p, p, { timeout: ms });
async function tapDoor(page) {
  const r = await page.evaluate(() => window.__scene.door26ScreenRect());
  await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
}

test("loading → flipping → december, reaching December within 12s", async () => {
  const { page, seen } = await open();
  await waitPhase(page, "december", 12000);
  assert.deepEqual(seen.slice(0, 3), ["loading", "flipping", "december"]);
  await page.close();
});

test("a tap while flipping jumps to December within 1s", async () => {
  const { page } = await open();
  await waitPhase(page, "flipping", 15000);
  await page.waitForTimeout(600);
  await page.mouse.click(60, 120);
  await waitPhase(page, "december", 1000);
  assert.equal(await page.evaluate(() => window.__scene.month), 12);
  await page.close();
});

test("an idle December brings in a pixel pointing hand (no speech bubble, no gold rings)", async () => {
  const { page } = await open();
  await waitPhase(page, "flipping", 15000);
  await page.mouse.click(60, 120);
  await waitPhase(page, "december", 2000);
  await page.waitForFunction(() => !document.getElementById("tapHand").hidden, null, { timeout: 7000 });
  assert.equal(await page.getAttribute("#tapHand", "aria-label"), "26을 눌러 주세요");
  // …together with a small "26을 눌러 주세요" at the bottom centre, clear of the 26
  await page.waitForFunction(() => !document.getElementById("hint").hidden);
  const h = await page.evaluate(() => { const e = document.getElementById("hint"), r = e.getBoundingClientRect(), d = window.__scene.door26ScreenRect();
    return { text: e.textContent.trim(), cx: r.left + r.width / 2, top: r.top, h: r.height, fs: parseFloat(getComputedStyle(e).fontSize), vw: innerWidth, vh: innerHeight,
      overlap: !(r.right < d.x || r.left > d.x + d.w || r.bottom < d.y || r.top > d.y + d.h) }; });
  assert.equal(h.text, "26을 눌러 주세요");
  assert.ok(Math.abs(h.cx - h.vw / 2) < 2, "centred: " + h.cx);
  assert.ok(h.top > h.vh * 0.8, "near the bottom: " + h.top);
  assert.ok(h.fs <= 14 && h.h <= 40, "small: " + h.fs + "px / " + h.h + "px");
  assert.equal(h.overlap, false, "clear of the 26");
  assert.equal(await page.$eval("#tapHand svg", el => el.getAttribute("shape-rendering")), "crispEdges", "a crisp pixel cursor");
  await page.close();
});

// door opens 1.1s + dive 1.2s + fade + the page unfolds 0.9s ≈ 3.3s measured; leave room for a busy test machine
const OPEN_MS = 5500;
test("tapping door 26 opens the guide (≈3.3s), and replay starts over", async () => {
  const { page } = await open();
  await waitPhase(page, "flipping", 15000);
  await page.mouse.click(60, 120);
  await waitPhase(page, "december", 2000);
  await tapDoor(page);
  await waitPhase(page, "guide", OPEN_MS);
  assert.equal(await page.evaluate(() => document.querySelector("#guide").hidden), false);
  await page.click("#replay");                         // straight away, before the opening has fully settled
  await waitPhase(page, "flipping", 3000);
  assert.equal(await page.evaluate(() => window.__scene.month), 1);
  await page.mouse.click(60, 120);
  await waitPhase(page, "december", 2000);
  await tapDoor(page);
  await waitPhase(page, "guide", OPEN_MS);
  await page.close();
});

test("reduced motion shows the still December page, then the guide on tap", async () => {
  const { page } = await open({ reduce: true });
  await waitPhase(page, "still", 8000);
  assert.equal(await page.evaluate(() => document.querySelector("#still").hidden), false);
  await page.mouse.click(195, 420);
  await waitPhase(page, "guide", 2000);
  await page.close();
});

test("without WebGL the still page is used too", async () => {
  const { page } = await open({ init: () => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : orig.call(this, t, ...a); };
  } });
  await waitPhase(page, "still", 8000);
  await page.mouse.click(195, 420);
  await waitPhase(page, "guide", 2000);
  await page.close();
});


test("a hanging three.js CDN falls back to the still page", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/cdn.jsdelivr.net/**", () => { /* never answer */ });
  await page.goto(srv.url + "/v3/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__v3 && window.__v3.phase === "still", null, { timeout: 10000 });
  await page.close();
});

test("after the CDN fallback, replay returns to the still page", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/cdn.jsdelivr.net/**", r => r.abort());
  await page.goto(srv.url + "/v3/", { waitUntil: "domcontentloaded" });
  await waitPhase(page, "still", 10000);
  await page.mouse.click(195, 420);
  await waitPhase(page, "guide", 3000);
  await page.click("#replay");
  await waitPhase(page, "still", 3000);
  await page.close();
});

test("the share preview image is an absolute URL", async () => {
  const page = await browser.newPage();
  await page.goto(srv.url + "/v3/?skip=guide");
  const og = await page.getAttribute('meta[property="og:image"]', "content");
  assert.equal(og, "https://oooowe.github.io/hra-2026-invite/v3/og-cover.jpg");
  await page.close();
});

test("keyboard and screen-reader users can open the guide without the door", async () => {
  const { page } = await open();
  await waitPhase(page, "flipping", 15000);
  const btn = page.getByRole("button", { name: "안내서 열기" });
  await btn.focus();
  await page.keyboard.press("Enter");
  await waitPhase(page, "guide", 4000);
  await page.close();
});

test("on an iPhone-class screen the 3D scene renders at full sharpness", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await page.goto(srv.url + "/v3/");
  await waitPhase(page, "flipping", 20000);
  const pr = await page.evaluate(() => window.__scene.renderer.getPixelRatio());
  assert.ok(pr >= 2, "pixel ratio " + pr);
  await page.close();
});

test("about 2s into December the camera glides in to the 26th, then invites the tap", async () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    const page = await browser.newPage({ viewport: vp });
    try {
    await page.goto(srv.url + "/v3/");
    await waitPhase(page, "flipping", 20000);
    await page.mouse.click(60, 120);
    await waitPhase(page, "december", 2000);
    const t0 = Date.now();
    const before = await page.evaluate(() => window.__scene.door26ScreenRect());
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => window.__scene.focus), 0, "no zoom before ~2s");
    await page.waitForFunction(() => !document.getElementById("tapHand").hidden, null, { timeout: 6000 });
    assert.ok(Date.now() - t0 > 1900, "hand only after the zoom");
    await page.waitForFunction(() => document.getElementById("tapHand").style.left !== "");
    const r = await page.evaluate(() => { const h = document.getElementById("tapHand"); return { door: window.__scene.door26ScreenRect(), tip: { x: parseFloat(h.style.left), y: parseFloat(h.style.top) }, hand: h.querySelector("svg").getBoundingClientRect().toJSON(), focus: window.__scene.focus }; });
    assert.equal(r.focus, 1);
    assert.equal(await page.evaluate(() => window.__scene.inviting), true, "the 26th pulses and peeks to ask for a tap");
    assert.equal(await page.evaluate(() => window.__scene.deco), true, "Christmas stickers are on by default");
    assert.ok(r.door.h > before.h * 2.2, `door grew: ${before.h} → ${r.door.h}`);
    assert.ok(r.door.x >= 0 && r.door.x + r.door.w <= vp.width && r.door.y >= 0 && r.door.y + r.door.h <= vp.height, "door fully on screen " + JSON.stringify(r.door));
    assert.ok(r.tip.x < r.door.x && r.tip.y > r.door.y + r.door.h, "fingertip a little off the 26's lower-left, not on it " + JSON.stringify(r));
    assert.ok(Math.hypot(r.door.x - r.tip.x, r.tip.y - (r.door.y + r.door.h)) < r.door.h, "…but still close enough to point at it");
    assert.ok(r.hand.left < r.door.x && r.hand.bottom > r.door.y + r.door.h, "the hand comes in from the bottom-left");
    const cx = r.door.x + r.door.w / 2, cy = r.door.y + r.door.h * 0.4;
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [cx, cy]), "scene", "the hand never blocks the tap");
    await page.mouse.click(r.door.x + r.door.w / 2, r.door.y + r.door.h / 2);
    await waitPhase(page, "guide", 6000);
    } finally { await page.close(); }
  }
});

test("the cover's entrance starts only once the guide is fully open (iPhone)", async () => {
  const page = await browser.newPage({ ...devices["iPhone 13"] });
  await page.addInitScript(() => {
    window.__t = {};
    new MutationObserver(ms => ms.forEach(m => {
      const el = m.target, now = performance.now();
      if (el.classList && el.classList.contains("giant") && el.classList.contains("is-in") && !window.__t.giant) window.__t.giant = now;
      if (el.id === "guide" && el.classList.contains("is-opening")) window.__t.opening = now;
      if (el.id === "guide" && window.__t.opening && !el.classList.contains("is-opening") && !window.__t.open) window.__t.open = now;
    })).observe(document, { attributes: true, subtree: true, attributeFilter: ["class"] });
  });
  await page.goto(srv.url + "/v3/");
  await waitPhase(page, "flipping", 20000);
  await page.mouse.click(60, 120);
  await waitPhase(page, "december", 2000);
  await tapDoor(page);
  await page.waitForFunction(() => window.__t.open && window.__t.giant, null, { timeout: 8000 });
  const t = await page.evaluate(() => window.__t);
  assert.ok(t.giant >= t.open - 5, `26 started ${Math.round(t.open - t.giant)}ms before the guide was fully open`);
  await page.close();
});

test("on iPhone the riffle starts by itself and motion permission is never asked", async () => {
  const page = await browser.newPage({ ...devices["iPhone 13"] });
  await page.addInitScript(() => {
    window.__asked = 0;
    window.DeviceOrientationEvent = window.DeviceOrientationEvent || function () {};
    window.DeviceOrientationEvent.requestPermission = () => { window.__asked++; return Promise.resolve("granted"); };
  });
  await page.goto(srv.url + "/v3/");
  await waitPhase(page, "flipping", 20000);
  await page.touchscreen.tap(60, 120);
  await waitPhase(page, "december", 3000);
  await tapDoor(page); await waitPhase(page, "guide", 6000);
  assert.equal(await page.evaluate(() => window.__asked), 0);
  assert.equal(await page.evaluate(() => document.getElementById("start")), null);
  await page.close();
});

test("a finger drag on a phone turns the calendar, and it eases back on release", async () => {
  const page = await browser.newPage({ ...devices["iPhone 13"] });
  await page.goto(srv.url + "/v3/");
  await waitPhase(page, "flipping", 20000);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", 120, 400);
  for (let i = 1; i <= 6; i++) await touch("touchMove", 120 + i * 20, 400 - i * 10);
  await page.waitForTimeout(100);
  const during = await page.evaluate(() => window.__scene.pointer);
  assert.ok(during.x > 0.3 && during.y < -0.1, "during " + JSON.stringify(during));
  await touch("touchEnd");
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => window.__scene.pointer);
  assert.ok(Math.abs(after.x) < 0.05 && Math.abs(after.y) < 0.05, "after " + JSON.stringify(after));
  await page.close();
});

test("dragging a finger leans the calendar like a mouse does", async () => {
  const { page } = await open();
  await waitPhase(page, "flipping", 15000);
  await page.mouse.move(195, 420); await page.mouse.move(360, 200, { steps: 4 });
  await page.waitForTimeout(400);
  const p = await page.evaluate(() => window.__scene.pointer);
  assert.ok(p.x > 0.3 && p.y < -0.2, JSON.stringify(p));
  await page.close();
});

for (const fx of ["a", "b", "c"]) {
  test(`door transition variant ${fx} reaches the guide`, async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(srv.url + "/v3/?fx=" + fx);
    await waitPhase(page, "flipping", 20000);
    await page.mouse.click(60, 120);
    await waitPhase(page, "december", 2000);
    await tapDoor(page);
    await waitPhase(page, "guide", 5000);
    assert.equal(await page.evaluate(() => window.__scene.fxVariant), fx);
    await page.close();
  });
}

test("surroundings ?bg=a|b|c|d all load, reach the guide, and dark ones lighten the hint", async () => {
  for (const [bg, dark] of [["a", false], ["b", true], ["c", true], ["d", false], ["zz", false]]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(srv.url + "/v3/?bg=" + bg);
    await waitPhase(page, "flipping", 30000);
    await page.mouse.click(60, 120); await waitPhase(page, "december", 3000);
    assert.equal(await page.evaluate(() => window.__scene.backdrop), bg === "zz" ? "a" : bg);
    assert.equal(await page.evaluate(() => document.body.classList.contains("bg-dark")), dark, bg);
    await tapDoor(page); await waitPhase(page, "guide", 5000);
    assert.deepEqual(errors, [], bg);
    await page.close();
  }
});

test("?deco=1 still opens door 26 into the guide", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(srv.url + "/v3/?deco=1");
  await waitPhase(page, "flipping", 30000);
  await page.mouse.click(60, 120); await waitPhase(page, "december", 3000);
  assert.equal(await page.evaluate(() => window.__scene.deco), true);
  await tapDoor(page); await waitPhase(page, "guide", 5000);
  assert.deepEqual(errors, []);
  await page.close();
});

test("tapping 26 goes straight in: the view never swings back toward the page centre", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(srv.url + "/v3/");
    await waitPhase(page, "december", 30000);
    await page.waitForFunction(() => !document.getElementById("tapHand").hidden, null, { timeout: 8000 });
    const r = await page.evaluate(() => window.__scene.door26ScreenRect());
    // record where the door's centre sits on screen during the dive: it should stay put and only grow
    await page.evaluate(() => { window.__track = []; const s = window.__scene; s.onFrame = () => { const q = s.openingScreenPoint(); window.__track.push([q.x, q.y]); }; });
    await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
    await waitPhase(page, "guide", 8000);
    const track = await page.evaluate(() => window.__track);
    const [x0, y0] = track[0];
    const drift = Math.max(...track.map(([x, y]) => Math.hypot(x - x0, y - y0)));
    assert.ok(drift < 120, "door centre drifted " + Math.round(drift) + "px (a swing)");
  } finally { await page.close(); }
});

test("after replaying from the bottom of the guide, the next visit starts at the top", async () => {
  for (const vp of [{ width: 390, height: 844 }, devices["iPhone 13"]]) {
    const page = await browser.newPage(vp.viewport ? { ...vp } : { viewport: vp });
    try {
      await page.goto(srv.url + "/v3/");
      await waitPhase(page, "flipping", 30000);
      await page.mouse.click(60, 120); await waitPhase(page, "december", 3000);
      await tapDoor(page); await waitPhase(page, "guide", 8000);
      await page.waitForTimeout(600);
      await page.evaluate(() => { const s = document.querySelectorAll("#guide .spread"); s[s.length - 1].scrollIntoView({ behavior: "instant" }); });
      await page.waitForTimeout(600);
      await page.click("#replay");
      await waitPhase(page, "flipping", 5000);
      await page.mouse.click(60, 120); await waitPhase(page, "december", 3000);
      await tapDoor(page); await waitPhase(page, "guide", 8000);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => ({ y: scrollY, top: document.querySelector("#guide .spread").getBoundingClientRect().top }));
      assert.ok(r.y < 2 && Math.abs(r.top) < 2, "starts at the cover: " + JSON.stringify(r));
    } finally { await page.close(); }
  }
});

test("the pointing hand arrives smoothly: placed before it shows, no jump when it starts tapping", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(srv.url + "/v3/");
    await waitPhase(page, "december", 30000);
    // record the hand's position every frame from the moment it is shown
    await page.evaluate(() => {
      window.__hand = [];
      const h = document.getElementById("tapHand");
      new MutationObserver(() => { if (!h.hidden && !window.__handT) { window.__handT = performance.now(); (function tick() { const r = h.querySelector("svg").getBoundingClientRect(); window.__hand.push([performance.now() - window.__handT, r.left, r.top]); if (performance.now() - window.__handT < 2200) requestAnimationFrame(tick); else window.__handDone = true; })(); } })
        .observe(h, { attributes: true, attributeFilter: ["hidden"] });
    });
    await page.waitForFunction(() => window.__handDone, null, { timeout: 15000 });
    const tr = await page.evaluate(() => window.__hand);
    // the very first frame is already near its final place (not at the screen's corner)
    const last = tr[tr.length - 1];
    assert.ok(Math.hypot(tr[0][1] - last[1], tr[0][2] - last[2]) < 60, "first frame far from its place: " + JSON.stringify([tr[0], last]));
    // no jump: movement per 60fps frame stays small (headless frames can be slow, so normalise by time)
    let worst = 0;
    for (let i = 1; i < tr.length; i++) worst = Math.max(worst, Math.hypot(tr[i][1] - tr[i - 1][1], tr[i][2] - tr[i - 1][2]) / Math.max(1, (tr[i][0] - tr[i - 1][0]) / 16.7));
    assert.ok(worst < 4, "hand jumped " + worst.toFixed(1) + "px per frame");
  } finally { await page.close(); }
});
