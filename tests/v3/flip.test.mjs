import { test } from "node:test";
import assert from "node:assert/strict";
import { flipPose, rowAngles } from "../../v3/js/flip.js";

const TILT = 17 * Math.PI / 180, BACK = 2 * Math.PI - TILT, N = 37;
const angles = (k, last = false) => rowAngles(flipPose(k, { last }), N, TILT, BACK);

test("no part of the page ever goes behind the page it lies on", () => {
  for (let k = 0; k <= 1.0001; k += 0.01) for (const last of [false, true])
    for (const a of angles(Math.min(1, k), last)) assert.ok(a >= TILT - 1e-9, `k=${k.toFixed(2)} angle ${a}`);
});

test("rest at both ends", () => {
  assert.ok(angles(0).every(a => Math.abs(a - TILT) < 1e-9));
  assert.ok(angles(1).every(a => Math.abs(a - BACK) < 1e-9));
  assert.ok(angles(1, true).every(a => Math.abs(a - BACK) < 1e-9));
});

test("anticipation: the bottom edge lifts before the hinge swings", () => {
  const a = angles(0.06);
  assert.ok(a[0] - TILT < 0.06, "hinge still near rest: " + (a[0] - TILT));
  assert.ok(a[N - 1] - TILT > 0.15, "bottom edge already lifting: " + (a[N - 1] - TILT));
});

test("follow-through: past the top, the free edge trails the hinge", () => {
  const a = angles(0.7);
  assert.ok(a[N - 1] < a[0] - 0.1, `tip ${a[N - 1]} vs hinge ${a[0]}`);
});

test("slow in, slow out: the hinge starts and ends gently", () => {
  const h = k => flipPose(k, { last: false }).hinge;
  const v = (k, d = 0.01) => (h(k + d) - h(k)) / d;
  assert.ok(v(0.01) < v(0.45) * 0.25, "start " + v(0.01) + " mid " + v(0.45));
  assert.ok(v(0.98) < v(0.45) * 0.25, "end " + v(0.98));
});

test("the last page overshoots and settles", () => {
  const peak = Math.max(...[0.8, 0.85, 0.9].map(k => flipPose(k, { last: true }).hinge));
  assert.ok(peak > BACK + 0.02, "overshoot " + (peak - BACK));
});

import { sheetAngle } from "../../v3/js/flip.js";

test("soft paper: the bend runs through the whole sheet, not just the edge", () => {
  const pose = flipPose(0.3, { last: false });
  const mid = sheetAngle(pose, 0.5, 0) - pose.hinge, tip = sheetAngle(pose, 1, 0) - pose.hinge;
  assert.ok(Math.abs(tip) > 0.05);
  assert.ok(Math.abs(mid) >= 0.45 * Math.abs(tip), `mid ${mid} vs tip ${tip}`);
});

test("one corner leads the other, like a page lifted by hand", () => {
  const pose = flipPose(0.3, { last: false });
  const left = sheetAngle(pose, 1, -1), right = sheetAngle(pose, 1, 1);
  assert.ok(Math.abs(left - right) > 0.03, `left ${left} right ${right}`);
});

test("faster flips bend the paper more", () => {
  const slow = flipPose(0.3, { last: false, speed: 0 }), fast = flipPose(0.3, { last: false, speed: 1 });
  assert.ok(Math.abs(fast.curl) > Math.abs(slow.curl) * 1.15);
});
