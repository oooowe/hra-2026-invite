// When each page lifts and how long it takes: one continuous, accelerating riffle.
const SHRINK = 0.8;   // each flip takes 80% of the one before
const OVERLAP = 0.45; // the next page starts lifting when the previous one is 55% over

/** n flips fitted into totalMs → [{ start, dur }] in ms. */
export function flipSchedule(n, totalMs) {
  const rel = [];
  let t = 0, d = 1;
  for (let i = 0; i < n; i++) { rel.push({ start: t, dur: d }); t += d * (1 - OVERLAP); d *= SHRINK; }
  const end = rel[n - 1].start + rel[n - 1].dur, k = totalMs / end;
  return rel.map(r => ({ start: r.start * k, dur: r.dur * k }));
}
