import { test } from "node:test";
import assert from "node:assert/strict";
import { tiltToPointer } from "../../v3/js/input.js";

test("the first reading is the neutral pose", () => {
  const base = {};
  assert.deepEqual(tiltToPointer({ beta: 60, gamma: -8 }, base), { x: 0, y: 0 });
});

test("tilting right and toward you moves the pointer that way, relative to how it was held", () => {
  const base = {};
  tiltToPointer({ beta: 60, gamma: 0 }, base);
  const p = tiltToPointer({ beta: 70, gamma: 9 }, base);
  assert.ok(p.x > 0.3 && p.x < 0.6, "x " + p.x);
  assert.ok(p.y > 0.3 && p.y < 0.7, "y " + p.y);
});

test("big tilts are clamped to the edge", () => {
  const base = {};
  tiltToPointer({ beta: 40, gamma: 0 }, base);
  const p = tiltToPointer({ beta: 120, gamma: -80 }, base);
  assert.deepEqual(p, { x: -1, y: 1 });
});

test("missing sensor values leave the pointer at rest", () => {
  assert.deepEqual(tiltToPointer({ beta: null, gamma: null }, {}), { x: 0, y: 0 });
});
