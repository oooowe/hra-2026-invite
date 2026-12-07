// Device tilt → a pointer position in [-1, 1], relative to how the phone was first held.
const RANGE = 20;   // degrees of tilt for a full swing
const clamp = v => Math.max(-1, Math.min(1, v));

/** e: a deviceorientation event (beta = front/back, gamma = left/right). base: an object kept between calls. */
export function tiltToPointer(e, base) {
  if (e.beta == null || e.gamma == null) return { x: 0, y: 0 };
  if (base.beta === undefined) { base.beta = e.beta; base.gamma = e.gamma; return { x: 0, y: 0 }; }
  return { x: clamp((e.gamma - base.gamma) / RANGE) + 0, y: clamp((e.beta - base.beta) / RANGE) + 0 };
}
