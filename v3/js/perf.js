// Decide once whether the device is too slow for full quality.
// The first 10 frames carry texture uploads and shader compiles, so they are skipped.
const SKIP = 10, WINDOW = 30, LIMIT_MS = 24;

/** frame durations in ms → true (degrade) / false (keep) / null (not enough frames yet) */
export function shouldDegrade(times) {
  if (times.length < SKIP + WINDOW) return null;
  const w = times.slice(SKIP, SKIP + WINDOW);
  return w.reduce((a, b) => a + b, 0) / w.length > LIMIT_MS;
}
