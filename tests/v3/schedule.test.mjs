import { test } from "node:test";
import assert from "node:assert/strict";
import { flipSchedule } from "../../v3/js/schedule.js";

test("eleven flips; the first eight each quicker than the one before", () => {
  const s = flipSchedule(11, 5200);
  assert.equal(s.length, 11);
  for (let i = 1; i < 8; i++) assert.ok(s[i].dur <= s[i - 1].dur, "flip " + i);
  assert.ok(s[4].dur < s[0].dur * 0.7);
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
  const s = flipSchedule(11, 5200), first = s[0].dur;
  const fastest = Math.min(...s.map(x => x.dur));
  assert.ok(fastest >= first * 0.4, "fastest flip " + (fastest / first).toFixed(2) + " of the first");
  assert.ok(s[10].dur > fastest * 1.3, "Nov→Dec slows down");
  assert.ok(s[9].dur > fastest * 1.1, "Oct→Nov slows down");
});
