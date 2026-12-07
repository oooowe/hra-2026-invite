// How a calendar page moves through one flip, built on classic animation principles:
// anticipation (the bottom edge peels up first), slow in / slow out on the hinge,
// arcs, follow-through (past the top the free edge trails, then flutters as it lands),
// and for the last page an overshoot that settles.
const TILT = 17 * Math.PI / 180, BACK = 2 * Math.PI - TILT, SPAN = BACK - TILT;
const ANTIC = 0.14, TOP = 0.45;      // phase boundaries in flip progress k
const LEAD = 0.45, TRAIL = 0.6, FLUTTER = 0.08;

const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const inOutCubic = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const outBack = (u, s = 1.25) => 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);

/** k in [0,1] → { hinge: angle at the binding, curl: extra angle at the free edge (+ leads, − trails) } */
export function flipPose(k, { last = false } = {}) {
  k = clamp01(k);
  const u = clamp01((k - 0.06) / 0.94);
  const hinge = TILT + SPAN * (last ? outBack(u) : inOutCubic(u));
  let curl;
  if (k <= ANTIC) curl = LEAD * smooth(k / ANTIC);
  else if (k <= TOP) curl = LEAD * (1 - smooth((k - ANTIC) / (TOP - ANTIC)));
  else {
    const v = (k - TOP) / (1 - TOP);
    curl = -TRAIL * Math.sin(Math.PI * v) + FLUTTER * Math.sin(3 * Math.PI * v) * (1 - v);
  }
  return { hinge, curl };
}

/** Direction angle of each of n rows from the binding (row 0) to the free edge, kept off the stack. */
export function rowAngles({ hinge, curl }, n, tilt = TILT, back = BACK) {
  const out = new Array(n);
  for (let r = 0; r < n; r++) {
    const s = n === 1 ? 1 : r / (n - 1);
    const a = hinge + curl * Math.pow(s, 1.35);
    out[r] = Math.min(back + 0.15, Math.max(tilt, a));
  }
  return out;
}
