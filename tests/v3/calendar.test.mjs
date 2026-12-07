import { test } from "node:test";
import assert from "node:assert/strict";
import { MONTHS, MEMOS } from "../../v3/js/data.js";
import { monthGrid, doorState, memosFor, getCohort, pageLayout } from "../../v3/js/calendar.js";

test("December 2026 starts on Tuesday", () => {
  assert.deepEqual(monthGrid(2026, 12)[0], [null, null, 1, 2, 3, 4, 5]);
});

test("September 5, 2026 is a Saturday", () => {
  assert.equal(monthGrid(2026, 9)[0][6], 5);
});

test("December is a plain calendar except the gold 26", () => {
  for (const d of [1, 5, 12, 19, 25, 27, 31]) assert.equal(doorState(d), "printed");
  assert.equal(doorState(26), "gold");
});

test("memos: 11/14 is the party planning day, 9/12 has one book, no memo on 12/26", () => {
  assert.deepEqual(memosFor(11).find(m => m.day === 14).books, ["송년회 기획"]);
  assert.equal(memosFor(9)[1].day, 12);
  assert.deepEqual(memosFor(9)[1].books, ["파우스트"]);
  assert.equal(memosFor(12).some(m => m.day === 26), false);
  assert.ok(memosFor(10).every(m => m.weekday === "토"));
  assert.deepEqual(memosFor(9)[0].books, ["광장", "정지용 전집"]);
  assert.equal(Object.keys(MEMOS).length, 15);
});

test("the calendar runs January to December; only Sep–Dec carry a line", () => {
  assert.deepEqual(MONTHS.map(m => m.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.ok(MONTHS.slice(0, 8).every(m => m.line === ""));
});

test("month lines are exactly the approved copy", () => {
  assert.deepEqual(MONTHS.filter(m => m.line).map(m => [m.month, m.line]), [
    [9, "첫 장을 열다"],
    [10, "다윈에서 조르바까지"],
    [11, "그리고 이 밤을 기획하다"],
    [12, "마지막 장, 남은 문 하나"],
  ]);
});

test("cohort parsing", () => {
  assert.deepEqual(getCohort("?g=12", "", {}), { id: "12", label: "12기" });
  assert.equal(getCohort("", "#g7", { "7": { label: "7기 선배" } }).label, "7기 선배");
  assert.equal(getCohort("?g=abc", "", {}), null);
  assert.equal(getCohort("", "", {}), null);
  assert.equal(getCohort("?g=012", "", {}).id, "12");
});

test("page layout puts 31 December cells inside the grid, one row per week", () => {
  const L = pageLayout(1024, 1400, 2026, 12);
  assert.equal(L.cells.length, 31);
  for (const c of L.cells) {
    assert.ok(c.x >= L.grid.x && c.x + c.w <= L.grid.x + L.grid.w + 0.01, "x inside grid " + c.day);
    assert.ok(c.y >= L.grid.y && c.y + c.h <= L.grid.y + L.grid.h + 0.01, "y inside grid " + c.day);
  }
  const grid = monthGrid(2026, 12);
  grid.forEach(week => {
    const ys = week.filter(Boolean).map(d => L.cells.find(c => c.day === d).y);
    assert.equal(new Set(ys).size, 1);
  });
  assert.ok(L.header.y < L.grid.y && L.grid.y < L.memo.y);
});
