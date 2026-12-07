import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldDegrade } from "../../v3/js/perf.js";

test("start-up frames (texture upload, shader compile) are not counted", () => {
  const times = [200, 180, 120, 90, 60, 40, 30, 20, 18, 17].concat(new Array(30).fill(16));
  assert.equal(shouldDegrade(times), false);
});
test("a steadily slow device is degraded", () => {
  assert.equal(shouldDegrade(new Array(10).fill(16).concat(new Array(30).fill(30))), true);
});
test("no verdict before 40 frames", () => {
  assert.equal(shouldDegrade(new Array(39).fill(50)), null);
});
