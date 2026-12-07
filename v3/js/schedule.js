// When each page lifts and how long it takes: one continuous riffle that
// smoothly speeds up, reaches its quickest around July, then smoothly eases
// off into December. Durations follow a smooth curve, so no flip is suddenly
// faster or slower than its neighbour.
const FAST = 0.42;  // quickest flip, as a fraction of the first
const PEAK = 0.55;  // where in the run the riffle is quickest (0 = first flip, 1 = last)
const END = 0.95;   // the last flip (Nov→Dec), as a fraction of the first
const OV_MIN = 0.32, OV_MAX = 0.5; // how early the next page lifts: little when slow, more when fast

// half linear, half smoothstep: eases at both ends without a steep middle
const ease = x => { x = Math.min(1, Math.max(0, x)); return 0.5 * x + 0.5 * x * x * (3 - 2 * x); };
// blend in log space, so each flip is a steady percentage quicker/slower than the last
const mix = (a, b, u) => a * Math.pow(b / a, u);

/** relative duration at position x∈[0,1] along the run */
export function flipPace(x) {
  return x <= PEAK
    ? mix(1, FAST, ease(x / PEAK))
    : mix(FAST, END, ease((x - PEAK) / (1 - PEAK)));
}

/** n flips fitted into totalMs → [{ start, dur }] in ms. */
export function flipSchedule(n, totalMs) {
  const rel = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const dur = flipPace(n > 1 ? i / (n - 1) : 0);
    rel.push({ start: t, dur });
    const quick = (1 - dur) / (1 - FAST);               // 0 when slow … 1 at the quickest
    t += dur * (1 - (OV_MIN + (OV_MAX - OV_MIN) * quick));
  }
  const end = rel[n - 1].start + rel[n - 1].dur, k = totalMs / end;
  return rel.map(r => ({ start: r.start * k, dur: r.dur * k }));
}
