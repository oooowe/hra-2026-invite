import { test } from "node:test";
import assert from "node:assert/strict";
import { flipSchedule } from "../../v3/js/schedule.js";

test("eleven flips that smoothly speed up, then smoothly slow down", () => {
  const s = flipSchedule(11, 5400), d = s.map(x => x.dur);
  assert.equal(s.length, 11);
  const iMin = d.indexOf(Math.min(...d));
  assert.ok(iMin >= 4 && iMin <= 7, "quickest flip at " + iMin);
  for (let i = 1; i <= iMin; i++) assert.ok(d[i] <= d[i - 1] + 1e-9, "speeds up at " + i);
  for (let i = iMin + 1; i < 11; i++) assert.ok(d[i] >= d[i - 1] - 1e-9, "slows down at " + i);
  for (let i = 1; i < 11; i++) { const r = d[i] / d[i - 1]; assert.ok(r > 0.78 && r < 1.4, `no jump between flips ${i - 1}→${i}: ${r.toFixed(2)}`); }
});

test("gaps between page lifts change gently too", () => {
  const s = flipSchedule(11, 5400), g = s.slice(1).map((x, i) => x.start - s[i].start);
  for (let i = 1; i < g.length; i++) { const r = g[i] / g[i - 1]; assert.ok(r > 0.7 && r < 1.5, `gap ${i}: ${r.toFixed(2)}`); }
});

test("flips overlap: the next page lifts before the previous one lands", () => {
  const s = flipSchedule(11, 4600);
  for (let i = 1; i < s.length; i++) {
    assert.ok(s[i].start > s[i - 1].start);
    assert.ok(s[i].start < s[i - 1].start + s[i - 1].dur);
  }
});

test("starts at 0 and the last page lands exactly at the total", () => {
  const s = flipSchedule(11, 4600), last = s[s.length - 1];
  assert.equal(s[0].start, 0);
  assert.ok(Math.abs(last.start + last.dur - 4600) < 1e-6);
});

test("the riffle never gets frantic, and eases off before December", () => {
  const s = flipSchedule(11, 5400), first = s[0].dur;
  const fastest = Math.min(...s.map(x => x.dur));
  assert.ok(fastest >= first * 0.4, "fastest flip " + (fastest / first).toFixed(2) + " of the first");
  assert.ok(s[10].dur > fastest * 1.8, "Nov→Dec is unhurried");
  assert.ok(s[9].dur > fastest * 1.4, "Oct→Nov slows down");
});
