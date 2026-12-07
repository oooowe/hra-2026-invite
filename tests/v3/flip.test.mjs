import { test } from "node:test";
import assert from "node:assert/strict";
import { sheetAngle, ROLL_RADIUS } from "../../v3/js/flip.js";

const TILT = 17 * Math.PI / 180, BACK = 2 * Math.PI - TILT;
const S = Array.from({ length: 41 }, (_, i) => i / 40);
const along = (k, x = 0, o = {}) => S.map(s => sheetAngle(k, s, x, o));

test("no part of the page ever goes behind the page it lies on", () => {
  for (let k = 0; k <= 1.0001; k += 0.01) for (const last of [false, true]) for (const x of [-1, 0, 1])
    for (const a of along(Math.min(1, k), x, { last })) assert.ok(a >= TILT - 1e-9, `k=${k.toFixed(2)} x=${x} angle ${a}`);
});

test("rest at both ends", () => {
  assert.ok(along(0).every(a => Math.abs(a - TILT) < 1e-9));
  assert.ok(along(1).every(a => Math.abs(a - BACK) < 1e-6));
  assert.ok(along(1, 0, { last: true }).every(a => Math.abs(a - BACK) < 1e-6));
});

test("the free edge peels up first while the binding still lies flat", () => {
  const a = along(0.1);
  assert.ok(a[0] - TILT < 0.02, "binding " + (a[0] - TILT));
  assert.ok(a[40] - TILT > 0.3, "free edge " + (a[40] - TILT));
});

test("the sheet rolls as one smooth curve: no creases anywhere", () => {
  for (let k = 0.05; k < 1; k += 0.05) {
    const a = along(k);
    for (let i = 1; i < a.length; i++) {
      const slope = Math.abs(a[i] - a[i - 1]) * 40;      // dθ/ds
      assert.ok(slope <= 1.6 / ROLL_RADIUS, `k=${k.toFixed(2)} s=${S[i]} slope ${slope.toFixed(2)}`);
    }
  }
});

test("mid-flip the paper is curved, not a flat board", () => {
  const a = along(0.45);
  assert.ok(a[40] - a[0] > 1.0, "curvature across the sheet " + (a[40] - a[0]));
});

test("one corner rolls ahead of the other", () => {
  assert.ok(Math.abs(sheetAngle(0.3, 0.7, -1) - sheetAngle(0.3, 0.7, 1)) > 0.08);
});

test("faster flips roll tighter", () => {
  const slow = along(0.3, 0, { speed: 0 }), fast = along(0.3, 0, { speed: 1 });
  assert.ok(fast[40] - fast[20] > (slow[40] - slow[20]) * 1.15);
});

test("the last page overshoots and settles", () => {
  const peak = Math.max(...[0.8, 0.85, 0.9, 0.95].map(k => sheetAngle(k, 0, 0, { last: true })));
  assert.ok(peak > BACK + 0.02, "overshoot " + (peak - BACK));
});

test("the last page starts as gently as the others (no jerk off the calendar)", () => {
  for (const k of [0.04, 0.08]) {
    const last = sheetAngle(k, 0.9, 0, { last: true }), other = sheetAngle(k, 0.9, 0);
    assert.ok(last - TILT <= (other - TILT) * 1.5 + 1e-3, `k=${k}: last ${last.toFixed(3)} vs ${other.toFixed(3)}`);
  }
});
