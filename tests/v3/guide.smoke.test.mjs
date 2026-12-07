import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { chromium } from "./pw.mjs";

let srv, browser;
before(async () => { srv = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); await srv.close(); });

const FIXED = [
  "HRA 2026", "송년회에 참석해주셔서 감사합니다",
  "HRA-Warts 최종 안내서", "그날 밤의 모든 안내를 이곳에 담았습니다.",
  "마법 같은 연말의 밤, 기꺼이 초대에 응해주신 교수님과 선배님께 깊은 감사를 전합니다.",
  "여러분의 응답으로 HRA-Warts의 문이 활짝 열렸습니다. 잊지 못할 연말의 추억을 함께할 그날의 최종 안내서를 확인해 주세요.",
  "12월 26일 (토)", "18:30 – 21:00", "더 블랭크 제주", "제주시 도남서길 22, 1층", "단정한 옷차림",
  "NH농협", "3522126817493", "예금주 이은지",
  "2026.12.26_18:30에 뵙겠습니다.", "처음부터 다시 보기",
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

test("cohort label appears in the masthead and the closing page", async () => {
  const page = await guide("&g=12");
  const who = await page.$$eval("[data-who]", els => els.map(e => e.textContent.trim()));
  assert.ok(who.length >= 2 && who.every(w => w === "HRA 12기"), JSON.stringify(who));
  await page.close();
  const plain = await guide();
  const who2 = await plain.$$eval("[data-who]", els => els.map(e => e.textContent.trim()));
  assert.ok(who2.every(w => w === "HRA"), JSON.stringify(who2));
  await plain.close();
});

test("empty timetable says details are coming; given rows are listed", async () => {
  const page = await guide();
  assert.ok((await text(page)).includes("세부 순서는 곧 안내드릴게요."));
  await page.close();
  const full = await guide("", { init: () => { Object.defineProperty(window, "HRA_CONFIG", { configurable: true, set(v) { v.timetable = [{ time: "18:30", title: "입장" }, { time: "19:00", title: "만찬" }]; Object.defineProperty(window, "HRA_CONFIG", { value: v, writable: true }); }, get() { return undefined; } }); } });
  assert.equal(await full.$$eval("#guide .tt li", li => li.length), 2);
  await full.close();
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
