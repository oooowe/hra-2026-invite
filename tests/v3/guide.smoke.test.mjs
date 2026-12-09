import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

const FIXED = [
  "HRA 2026", "송년회에 참석해주셔서 감사합니다",
  "2026 20기 송년회", "HRA 마법사의 밤", "HRA-Warts", "그날 밤의 모든 안내를 이곳에 담았습니다.",
  "마법 같은 연말의 밤, 기꺼이 초대에 응해주신 교수님과 선배님께 깊은 감사를 전합니다.",
  "여러분의 응답으로 HRA-Warts의 문이 활짝 열렸습니다. 잊지 못할 연말의 추억을 함께할 그날의 최종 안내서를 확인해 주세요.",
  "12월 26일 (토)", "18:00 – 21:00", "더 블랭크 제주", "제주시 도남서길 22, 1층", "단정한 옷차림",
  "NH농협", "3522126817493", "예금주 이은지",
  "2026.12.26 18:00에 뵙겠습니다.", "처음부터 다시 보기",
];

async function guide(q = "", opts = {}) {
  const page = await browser.newPage({ viewport: opts.viewport || { width: 390, height: 844 } });
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(srv.url + "/v3/?skip=guide" + q);
  await page.waitForFunction(() => document.querySelector("#guide") && !document.querySelector("#guide").hidden, null, { timeout: 15000 });
  return page;
}
const text = page => page.evaluate(() => document.querySelector("#guide").innerText.replace(/\s+/g, " "));

test("every fixed line of copy is present verbatim", async () => {
  const page = await guide();
  const t = await text(page);
  for (const line of FIXED) assert.ok(t.includes(line), "missing: " + line);
  await page.close();
});

test("map buttons point at Naver and Kakao", async () => {
  const page = await guide();
  const hrefs = await page.$$eval("#guide a[data-map]", as => as.map(a => a.href));
  assert.deepEqual(hrefs, [
    "https://map.naver.com/p/search/%EB%8D%94%20%EB%B8%94%EB%9E%AD%ED%81%AC%20%EC%A0%9C%EC%A3%BC",
    "https://map.kakao.com/link/search/%EB%8D%94%20%EB%B8%94%EB%9E%AD%ED%81%AC%20%EC%A0%9C%EC%A3%BC",
  ]);
  await page.close();
});

test("cohort label: HRA 20기 by default, a ?g= link still names its own cohort", async () => {
  const plain = await guide();
  const who = await plain.$$eval("[data-who]", els => els.map(e => e.textContent.trim()));
  assert.ok(who.length >= 2 && who.every(w => w === "HRA 20기"), JSON.stringify(who));
  await plain.close();
  const page = await guide("&g=12");
  const who2 = await page.$$eval("[data-who]", els => els.map(e => e.textContent.trim()));
  assert.ok(who2.every(w => w === "HRA 12기"), JSON.stringify(who2));
  await page.close();
});

test("마법사의 밤 TIME TABLE: a magazine-style list, in order, ending at 21:00", async () => {
  const page = await guide();
  assert.equal(await page.$eval("#guide .ttl", el => el.innerText.replace(/\s+/g, " ").trim()), "마법사의 밤 TIME TABLE");
  assert.equal(await page.evaluate(() => document.querySelector("#guide").innerText.includes("그날 밤의 순서")), false);
  const rows = await page.$$eval("#guide .mz__row", li => li.map(l => [l.querySelector(".mz__no").textContent, l.querySelector(".mz__time b").textContent, l.querySelector(".mz__time span").textContent.trim(), l.querySelector(".mz__title").textContent]));
  assert.deepEqual(rows, [
    ["01", "18:00", "– 18:20", "오프닝"], ["02", "18:20", "– 19:20", "식사"], ["03", "19:20", "– 20:10", "마법 모자의 시험"],
    ["04", "20:10", "– 20:20", "쉬는 시간"], ["05", "20:20", "– 20:50", "세이렌의 멜로디"], ["06", "20:50", "– 21:00", "마무리"],
  ]);
  assert.equal(await page.$$eval("#guide .mz__time em", e => e.length), 0, "no minutes on the right");
  const size = await page.$eval("#guide .mz__title", el => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(size >= 20, "titles big enough to read: " + size);
  // the running number never runs into the time
  const gap = await page.$eval("#guide .mz__row", r => r.querySelector(".mz__time").getBoundingClientRect().left - r.querySelector(".mz__no").getBoundingClientRect().right);
  assert.ok(gap >= 2, "number/time overlap: " + gap);
  await page.close();
});

test("start and end time sit on one line", async () => {
  const page = await guide();
  const r = await page.$eval("#guide .time", el => ({ h: el.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(el.querySelector("b")).fontSize), text: el.innerText.replace(/\s+/g, " ").trim() }));
  assert.equal(r.text, "18:00 – 21:00");
  assert.ok(r.h < r.fs * 1.6, JSON.stringify(r));
  await page.close();
});

test("dress code shows its picture; the account page shows the Toss QR, edge to edge", async () => {
  const page = await guide();
  const dress = await page.$eval("#guide .dress svg", el => { const b = el.getBoundingClientRect(); return { w: b.width, h: b.height }; });
  assert.ok(dress.w > 150 && dress.h > 150, JSON.stringify(dress));
  await page.$eval("#guide .qr img", img => img.scrollIntoView());
  await page.waitForFunction(() => { const i = document.querySelector("#guide .qr img"); return i.complete && i.naturalWidth > 0; });
  const qr = await page.$eval("#guide .qr img", img => {
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const corner = Array.from(g.getImageData(1, 1, 1, 1).data.slice(0, 3));
    const lightAlpha = g.getImageData(Math.round(img.naturalWidth * 7.5 / 25), Math.round(img.naturalWidth * 1 / 25), 1, 1).data[3];
    const b = img.getBoundingClientRect();
    return { nw: img.naturalWidth, nh: img.naturalHeight, corner, lightAlpha, w: b.width, href: img.closest("a").getAttribute("href") };
  });
  assert.equal(qr.nw, qr.nh);
  assert.ok(qr.corner.every(v => v < 60), "QR starts at its finder pattern (no white margin): " + qr.corner);
  assert.equal(qr.lightAlpha, 0, "light modules are transparent, so the page colour shows through");
  assert.ok(qr.w >= 140, "QR big enough to scan: " + qr.w);
  assert.ok(qr.href.includes("accountNo=3522126817493"));
  await page.close();
});

test("the guide turns one full page at a time", async () => {
  const page = await guide();
  const r = await page.evaluate(() => ({
    snap: getComputedStyle(document.documentElement).scrollSnapType,
    align: [...document.querySelectorAll("#guide .spread")].map(s => getComputedStyle(s).scrollSnapAlign),
  }));
  assert.match(r.snap, /y mandatory/);
  assert.ok(r.align.length === 5 && r.align.every(a => a.includes("start")), JSON.stringify(r.align));
  await page.close();
});

test("numbers in the guide use a sturdy face, not hairline Bodoni", async () => {
  const page = await guide();
  const faces = await page.evaluate(() => ["#guide .time b", "#guide .acct", "#guide .mz__time b", "#guide .giant", "#guide .ttl__en", "#guide .mz__no"].map(q => getComputedStyle(document.querySelector(q)).fontFamily));
  for (const f of faces) assert.ok(!/^"?Bodoni/.test(f), f);
  await page.close();
});

test("copy button copies the account number and confirms", async () => {
  const page = await guide("", { init: () => { window.__copied = null; Object.defineProperty(navigator, "clipboard", { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); } });
  await page.click("#copyBtn");
  await page.waitForFunction(() => window.__copied !== null);
  assert.equal(await page.evaluate(() => window.__copied), "3522126817493");
  await page.waitForSelector("#toast.is-on");
  assert.equal((await page.textContent("#toast")).trim(), "계좌번호를 복사했어요");
  await page.close();
});

for (const v of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`no sideways scroll at ${v.width}x${v.height}`, async () => {
    const page = await guide("", { viewport: v });
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    assert.ok(sw <= cw, `${sw} > ${cw}`);
    await page.close();
  });
}

test("the cover leads with the night's name; HRA-Warts is the subtitle", async () => {
  const page = await guide();
  const r = await page.evaluate(() => ({
    h1: document.querySelector("#guide h1").innerText.replace(/\s+/g, " ").trim(),
    sub: document.querySelector("#guide .sub").textContent.trim(),
    old: [document.querySelector("#guide h1"), ...document.querySelectorAll("#guide .run")].some(el => el.textContent.includes("최종 안내서")),
  }));
  assert.equal(r.h1, "2026 20기 송년회 HRA 마법사의 밤");
  assert.equal(r.sub, "HRA-Warts");
  assert.equal(r.old, false, "the old title is gone from the title and running heads");
  await page.close();
});

test("timetable animates: hairlines draw in and each entry rises, one after another", async () => {
  const page = await guide();
  await page.evaluate(() => document.querySelectorAll("#guide .spread")[3].scrollIntoView({ behavior: "instant" }));
  await page.waitForFunction(() => document.querySelector("#guide [data-tl]").classList.contains("is-in"));
  const a = await page.$$eval("#guide .mz__body", els => els.map(e => [getComputedStyle(e).animationName, parseFloat(getComputedStyle(e).animationDelay)]));
  assert.equal(a.length, 6);
  a.forEach(([name, delay], i) => { assert.equal(name, "mz-in"); if (i) assert.ok(delay > a[i - 1][1], "staggered"); });
  assert.equal(await page.$eval("#guide .mz__row", el => getComputedStyle(el, "::after").animationName), "rule");
  await page.close();
});

test("text plays in again every time its page scrolls back into view", async () => {
  const page = await guide();
  const state = () => page.evaluate(() => document.querySelector("#guide [data-tl]").classList.contains("is-in"));
  const go = i => page.evaluate(i => document.querySelectorAll("#guide .spread")[i].scrollIntoView({ behavior: "instant" }), i);
  await go(3); await page.waitForTimeout(400); assert.equal(await state(), true, "in on first visit");
  await go(0); await page.waitForTimeout(400); assert.equal(await state(), false, "reset once out of sight");
  await go(3); await page.waitForTimeout(400); assert.equal(await state(), true, "in again on return");
  await page.close();
});

test("dress code: the clothes rail drawing, edge to edge, no backdrop", async () => {
  const page = await guide();
  const r = await page.evaluate(() => {
    const svg = document.querySelector("#guide .dress svg"), b = svg.getBoundingClientRect();
    return { n: document.querySelectorAll("#guide .dress svg").length, items: svg.querySelectorAll(".rack__item").length, w: b.width, vw: innerWidth,
      backdrop: [...svg.children].some(c => c.tagName === "rect" && +c.getAttribute("width") >= 700 && +c.getAttribute("height") >= 300) };
  });
  assert.equal(r.n, 1); assert.equal(r.items, 5);
  assert.ok(Math.abs(r.w - r.vw) < 1, "drawing spans the screen: " + r.w);
  assert.equal(r.backdrop, false, "no backdrop panel");
  await page.close();
});

test("the pointing hand is a tall pixel cursor, like a mouse hand", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(srv.url + "/v3/?skip=guide");
  const vb = await page.$eval("#tapHand svg", el => el.getAttribute("viewBox").split(" ").map(Number));
  assert.ok(vb[3] / vb[2] > 1.15, "taller than wide: " + vb);
  await page.close();
});

test("the cover 26 and HRA 2026 share Fraunces; the closing HRA 20기 is set like the cover's HRA-Warts", async () => {
  const page = await guide();
  const f = await page.evaluate(() => ["#guide .giant", "#guide .roof b"].map(q => getComputedStyle(document.querySelector(q)).fontFamily));
  assert.ok(f.every(x => /^"?Fraunces/.test(x)), String(f));
  const st = await page.evaluate(() => ["#guide .sub", "#guide .farewell .sign"].map(q => { const c = getComputedStyle(document.querySelector(q)); return [c.fontFamily, c.fontWeight, c.fontSize, c.letterSpacing, c.color].join("|"); }));
  assert.equal(st[1], st[0], "HRA 20기 matches HRA-Warts");
  await page.close();
});

test("the last page: the farewell on top, the account and QR below, all on one screen", async () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    const page = await guide("", { viewport: vp });
    const r = await page.evaluate(() => {
      const last = [...document.querySelectorAll("#guide .spread")].pop(), y = q => last.querySelector(q).getBoundingClientRect().top + scrollY;
      return { n: document.querySelectorAll("#guide .spread").length, h: last.getBoundingClientRect().height,
        see: y(".see"), sign: y(".sign"), acct: y(".acct"), qr: y(".qr"), replay: y("#replay"), vh: innerHeight };
    });
    assert.equal(r.n, 5, "account and closing merged into one page");
    assert.ok(r.see < r.sign && r.sign < r.acct && r.acct < r.qr && r.qr < r.replay, "order: farewell, HRA 20기, account, QR, replay " + JSON.stringify(r));
    assert.ok(r.h <= r.vh, `fits one screen at ${vp.width}x${vp.height}: ${r.h}`);
    await page.close();
  }
});

test("body text is set in Pretendard; headings stay in 명조", async () => {
  const page = await guide();
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate(() => {
    const ff = q => getComputedStyle(document.querySelector(q)).fontFamily;
    return { body: ["#guide .letter p", "#guide .deck", "#guide .roof span", "#guide .addr", "#guide .holder", "#guide .btn", "#guide .kicker"].map(ff),
      heads: ["#guide .title__main", "#guide .h2", "#guide .farewell .see"].map(ff),
      loaded: document.fonts.check('500 16px "Pretendard Variable"', "마법 같은 연말의 밤") };
  });
  r.body.forEach(f => assert.match(f, /^"?Pretendard/, f));
  r.heads.forEach(f => assert.match(f, /Nanum Myeongjo/, f));
  assert.ok(r.loaded, "Pretendard loaded");
  await page.close();
});

test("timetable items in 명조; ?font=all sets everything in Pretendard", async () => {
  const page = await guide();
  const t = await page.$eval("#guide .mz__title", e => getComputedStyle(e).fontFamily);
  assert.match(t, /Nanum Myeongjo/, "timetable items back in 명조: " + t);
  await page.close();
  const all = await guide("&font=all");
  const fams = await all.evaluate(() => ["#guide .giant", "#guide .title__main", "#guide .h2", "#guide .ttl__en", "#guide .mz__no", "#guide .farewell .see", "#guide .acct"].map(q => getComputedStyle(document.querySelector(q)).fontFamily));
  fams.forEach(f => assert.match(f, /^"?Pretendard/, f));
  await all.close();
});

test("v3 has its own link thumbnail (1200x630)", async () => {
  const page = await guide();
  const og = await page.$eval('meta[property="og:image"]', m => m.content);
  assert.equal(og, "https://oooowe.github.io/hra-2026-invite/v3/og-cover.jpg");
  const r = await page.evaluate(async () => { const i = new Image(); i.src = "og-cover.jpg"; await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
  assert.deepEqual(r, [1200, 630]);
  await page.close();
});

test("the farewell line rises in like TIME TABLE", async () => {
  const page = await guide();
  const r = await page.evaluate(() => [document.querySelector("#guide .farewell .see"), document.querySelector("#guide .ttl__en")].map(e => [e.hasAttribute("data-rise"), e.hasAttribute("data-ink")]));
  assert.deepEqual(r[0], r[1], "same reveal as TIME TABLE");
  await page.evaluate(() => document.querySelectorAll("#guide .spread")[4].scrollIntoView({ behavior: "instant" }));
  await page.waitForFunction(() => document.querySelector("#guide .farewell .see").classList.contains("is-in"));
  assert.equal(await page.$eval("#guide .farewell .see", e => getComputedStyle(e).animationName), "rise");
  await page.close();
});

test("the last page can always reach the top on phones (room for the toolbar folding away)", async () => {
  const page = await guide("", { viewport: { width: 390, height: 844 } });
  const r = await page.evaluate(() => {
    const g = document.querySelector("#guide"), after = getComputedStyle(g, "::after");
    // simulate the toolbar folding: the large viewport is 80px taller than the small one
    const probe = document.createElement("div"); probe.style.cssText = "position:absolute;height:calc(100lvh - 100svh)"; document.body.append(probe);
    const gap = probe.getBoundingClientRect().height; probe.remove();
    const last = [...g.querySelectorAll(".spread")].pop();
    return { content: after.content, spacer: parseFloat(after.height), gap, lastTop: last.offsetTop, maxScroll: document.documentElement.scrollHeight - innerHeight };
  });
  assert.equal(r.content, '""', "spacer after the last page");
  assert.ok(Math.abs(r.spacer - r.gap) < 1, "spacer equals the toolbar difference");
  assert.ok(r.maxScroll >= r.lastTop - 1, "last page can scroll to the top: " + JSON.stringify(r));
  await page.close();
});

test("big type never spills or breaks on PC windows (wide, tall-narrow) or phones", async () => {
  for (const vp of [{ width: 470, height: 1000 }, { width: 450, height: 1200 }, { width: 530, height: 1300 }, { width: 530, height: 950 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const page = await guide("", { viewport: vp });
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const ink = el => {   // real glyph extent of an element's text, from the canvas text metrics
        const c = document.createElement("canvas").getContext("2d"), cs = getComputedStyle(el);
        c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; c.letterSpacing = cs.letterSpacing;
        const m = c.measureText(el.textContent.trim()), b = el.getBoundingClientRect();
        return { left: b.left + parseFloat(cs.marginLeft < 0 ? 0 : 0) - m.actualBoundingBoxLeft, right: b.left + m.actualBoundingBoxRight };
      };
      const col = q => { const sp = document.querySelector(q).closest(".spread"), b = sp.getBoundingClientRect(), cs = getComputedStyle(sp); return { l: b.left + parseFloat(cs.paddingLeft), r: b.right - parseFloat(cs.paddingRight) }; };
      const giant = document.querySelector("#guide .giant"), gi = ink(giant), gc = col("#guide .giant");
      const lines = q => { const e = document.querySelector(q); return Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)); };
      return { giantRight: gi.right, colRight: gc.r, title: lines("#guide .title__main"), ttl: lines("#guide .ttl__en"), time: lines("#guide .time"), poster: lines("#guide .poster"), acct: lines("#guide .acct"),
        sideways: document.documentElement.scrollWidth > innerWidth };
    });
    const tag = vp.width + "x" + vp.height;
    assert.ok(r.giantRight <= r.colRight + 2, `${tag}: the 26 spills past the column (${Math.round(r.giantRight)} > ${Math.round(r.colRight)})`);
    for (const k of ["title", "ttl", "time", "poster", "acct"]) assert.equal(r[k], 1, `${tag}: ${k} breaks onto ${r[k]} lines`);
    assert.equal(r.sideways, false, tag + " scrolls sideways");
    await page.close();
  }
});

test("on a PC (mouse pointer) the 26 and the title keep a safety margin from the column edge", async () => {
  for (const vp of [{ width: 470, height: 1000 }, { width: 530, height: 1300 }, { width: 1280, height: 800 }]) {
    const page = await guide("", { viewport: vp });   // desktop Chromium reports pointer:fine
    const r = await page.evaluate(() => {
      const sp = document.querySelector("#guide .spread"), cs = getComputedStyle(sp), col = sp.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const w = q => { const e = document.querySelector(q), r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
      return { fine: matchMedia("(pointer:fine)").matches, giant: w("#guide .giant") / col, title: w("#guide .title__main") / col };
    });
    assert.ok(r.fine, "desktop test browser should report a fine pointer");
    assert.ok(r.giant <= 0.8, `${vp.width}x${vp.height}: 26 uses ${(r.giant * 100).toFixed(0)}% of the column`);
    assert.ok(r.title <= 0.8, `${vp.width}x${vp.height}: title uses ${(r.title * 100).toFixed(0)}% of the column`);
    await page.close();
  }
});

test("the cover shows a small scroll cue on the right that keeps moving down", async () => {
  const page = await guide();
  const r = await page.evaluate(() => {
    const e = document.querySelector("#guide .spread--cover .scroll-cue"); if (!e) return null;
    const b = e.getBoundingClientRect(), dot = e.querySelector(".scroll-cue__dot"), a = getComputedStyle(dot);
    return { left: b.left, w: b.width, top: b.top, vw: innerWidth, vh: innerHeight, hidden: e.getAttribute("aria-hidden"), anim: a.animationName, iter: a.animationIterationCount };
  });
  assert.ok(r, "scroll cue exists on the cover");
  assert.ok(r.left > r.vw * 0.8 && r.w < 40, "slim, on the right: " + JSON.stringify(r));
  const line = await page.$eval("#guide .scroll-cue__line", e => e.getBoundingClientRect().height);
  assert.ok(line <= 60, "kept small: " + line);
  const tip = await page.$eval("#guide .scroll-cue", e => { const a = getComputedStyle(e, "::after"); return [a.content, a.animationName]; });
  assert.deepEqual(tip, ['""', "cue-tip"], "with a small arrow that nods down");
  assert.equal(await page.$eval("#guide .scroll-cue__label", e => getComputedStyle(e).fontSize), "10px", "label stays small");
  assert.ok(r.top > r.vh * 0.45, "in the lower half");
  assert.equal(r.hidden, "true", "decorative only");
  assert.equal(r.iter, "infinite");
  assert.notEqual(r.anim, "none");
  assert.equal(await page.$$eval("#guide .scroll-cue", e => e.length), 1, "only on the cover");
  await page.close();
});

test("the farewell line reads as clearly as the account number: same sturdy digits, at least as big", async () => {
  const page = await guide();
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate(() => { const a = getComputedStyle(document.querySelector("#guide .farewell .see")), b = getComputedStyle(document.querySelector("#guide .acct"));
    return { seeFam: a.fontFamily, seeSize: parseFloat(a.fontSize), seeW: +a.fontWeight, acctSize: parseFloat(b.fontSize) }; });
  assert.match(r.seeFam, /^"?Noto Serif/, "digits in the account number's face: " + r.seeFam);
  assert.ok(r.seeW >= 700 && r.seeSize >= r.acctSize, JSON.stringify(r));
  await page.close();
});

test("each page number appears once (top right), not again at the bottom left", async () => {
  const page = await guide();
  assert.equal(await page.$$eval("#guide .folio", e => e.length), 0);
  const runs = await page.$$eval("#guide .spread:not(.spread--cover) .run span:last-child", e => e.map(x => x.textContent.trim()));
  assert.deepEqual(runs, ["02", "03", "04", "05"]);
  await page.close();
});
