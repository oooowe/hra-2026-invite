import { test } from "node:test";
import assert from "node:assert/strict";
import { flipSchedule } from "../../v3/js/schedule.js";

test("eleven flips, each quicker than the one before", () => {
  const s = flipSchedule(11, 4600);
  assert.equal(s.length, 11);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].dur < s[i - 1].dur, "flip " + i);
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
