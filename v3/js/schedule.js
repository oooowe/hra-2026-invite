// When each page lifts and how long it takes: one continuous, accelerating riffle.
const SHRINK = 0.8;   // each flip takes 80% of the one before
const OVERLAP = 0.45; // the next page starts lifting when the previous one is 55% over
const FLOOR = 0.42;   // never faster than this fraction of the first flip
const EASE_OFF = [1.25, 1.6]; // the last two flips slow down into December

/** n flips fitted into totalMs → [{ start, dur }] in ms. */
export function flipSchedule(n, totalMs) {
  const rel = [];
  let t = 0, d = 1;
  for (let i = 0; i < n; i++) {
    let dur = Math.max(FLOOR, d);
    if (i === n - 2) dur *= EASE_OFF[0];
    if (i === n - 1) dur *= EASE_OFF[1];
    rel.push({ start: t, dur }); t += dur * (1 - OVERLAP); d *= SHRINK;
  }
  const end = rel[n - 1].start + rel[n - 1].dur, k = totalMs / end;
  return rel.map(r => ({ start: r.start * k, dur: r.dur * k }));
}
