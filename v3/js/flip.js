// How a calendar page moves through one flip, built on classic animation principles:
// anticipation (the bottom edge peels up first), slow in / slow out on the hinge,
// arcs, follow-through (past the top the free edge trails, then flutters as it lands),
// and for the last page an overshoot that settles.
const TILT = 17 * Math.PI / 180, BACK = 2 * Math.PI - TILT, SPAN = BACK - TILT;
const ANTIC = 0.14, TOP = 0.45;      // phase boundaries in flip progress k
const LEAD = 0.45, TRAIL = 0.6, FLUTTER = 0.08;

const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const inOutSine = u => (1 - Math.cos(Math.PI * u)) / 2;          // softer than cubic: no hard start or stop
const outBack = (u, s = 1.25) => 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);

const BEND = 0.9;     // <1 spreads the bend through the whole sheet: soft paper, not a board
const TWIST = 0.18;  // one corner leads the other, as when a page is lifted by hand
const DRAG = 0.4;    // extra curl at full riffle speed (air pushing on the sheet)

/** k in [0,1] → { hinge: angle at the binding, curl: extra angle at the free edge (+ leads, − trails) }.
 *  speed in [0,1]: how fast this flip is relative to the first one. */
export function flipPose(k, { last = false, speed = 0 } = {}) {
  k = clamp01(k);
  const u = clamp01((k - 0.06) / 0.94);
  const hinge = TILT + SPAN * (last ? outBack(u) : inOutSine(u));
  let curl;
  if (k <= ANTIC) curl = LEAD * smooth(k / ANTIC);
  else if (k <= TOP) curl = LEAD * (1 - smooth((k - ANTIC) / (TOP - ANTIC)));
  else {
    const v = (k - TOP) / (1 - TOP);
    curl = -TRAIL * Math.sin(Math.PI * v) + FLUTTER * Math.sin(3 * Math.PI * v) * (1 - v);
  }
  return { hinge, curl: curl * (1 + DRAG * clamp01(speed)) };
}

/** Direction angle at arc position s∈[0,1] (binding→free edge) and across-position x∈[-1,1], kept off the stack. */
export function sheetAngle({ hinge, curl }, s, x, tilt = TILT, back = BACK) {
  const bend = Math.pow(s, BEND);
  const a = hinge + curl * bend + TWIST * curl * x * s;
  return Math.min(back + 0.15, Math.max(tilt, a));
}

/** Direction angle of each of n rows from the binding (row 0) to the free edge, kept off the stack. */
export function rowAngles({ hinge, curl }, n, tilt = TILT, back = BACK) {
  const out = new Array(n);
  for (let r = 0; r < n; r++) out[r] = sheetAngle({ hinge, curl }, n === 1 ? 1 : r / (n - 1), 0, tilt, back);
  return out;
}
