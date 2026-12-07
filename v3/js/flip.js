// A calendar page turned like real paper: the free edge peels up first, the curl rolls
// toward the binding like a loop of paper, the page tips over the top and lays itself
// down on the back from the edge inward. The sheet is always one smooth curve.
//
// Model: a roll front at arc position c (1 = free edge, 0 = binding) moves up the sheet.
// Behind the front the paper still lies on its plane; past it the paper bends around a
// cylinder of radius R, so its direction turns by (s − c) / R, until it lies on the back.

const TILT = 17 * Math.PI / 180, BACK = 2 * Math.PI - TILT, TURN = BACK - TILT;
export const ROLL_RADIUS = 0.42;   // in page lengths: a soft, generous curl
const PEEL = 0.18;                 // the free edge lifts as soon as the hand takes it
const CORNER = 0.07;               // one corner rolls ahead of the other
const DRAG = 0.28;                 // a fast flip rolls tighter (air pushing on the sheet)
const RIPPLE = 0.045;              // a faint wave running through the paper

const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const inOutSine = u => (1 - Math.cos(Math.PI * u)) / 2;
const SWAY = 0.14;

/**
 * Direction of the sheet at flip progress k∈[0,1], arc position s∈[0,1] (binding → free edge)
 * and across-position x∈[-1,1]. 0 = hanging down, π/2 = toward the viewer, π = straight up.
 */
export function sheetAngle(k, s, x = 0, { last = false, speed = 0 } = {}) {
  k = clamp01(k);
  const R = ROLL_RADIUS * (1 - DRAG * clamp01(speed));
  const travel = 1 + TURN * R;
  const e = inOutSine(k) + (last ? SWAY * Math.pow(Math.sin(Math.PI * clamp01((k - 0.55) / 0.45)), 2) : 0); // last page: eases in like the rest, then a small sway as it lands
  const wave = Math.sin(Math.PI * k);
  const c = 1 - travel * e - PEEL * smooth(k / 0.15) * (1 - e) - CORNER * x * wave;
  const cap = TURN + Math.max(0, e - 1) * 1.5;               // the last page may swing a little past
  let turn = Math.min(cap, Math.max(0, (s - c) / R));
  if (turn > 0 && turn < cap) turn += RIPPLE * wave * Math.sin(2 * Math.PI * (1.3 * s - 2 * k));
  return TILT + Math.min(cap, Math.max(0, turn));
}
