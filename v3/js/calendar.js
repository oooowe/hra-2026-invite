import { MEMOS } from "./data.js";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** Weeks of a month, Sunday first; empty slots are null. month is 1–12. */
export function monthGrid(year, month) {
  const first = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  const weeks = [];
  let week = new Array(first).fill(null);
  for (let d = 1; d <= days; d++) {
    week.push(d);
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length) weeks.push(week.concat(new Array(7 - week.length).fill(null)));
  return weeks;
}

/** December page: what each date cell is. */
export function doorState(day) {
  if (day === 26) return "gold";
  if (day > 26) return "printed";
  return MEMOS["12/" + day] ? "open-books" : "open";
}

/** Memo lines for a month of 2026, in date order. */
export function memosFor(month) {
  return Object.keys(MEMOS)
    .filter(k => Number(k.split("/")[0]) === month)
    .map(k => {
      const day = Number(k.split("/")[1]);
      return { day, weekday: WEEKDAYS[new Date(2026, month - 1, day).getDay()], books: MEMOS[k] };
    })
    .sort((a, b) => a.day - b.day);
}

/** ?g=12 or #g12 → { id, label }; label from config cohorts when given. */
export function getCohort(search, hash, cohorts) {
  let g = null;
  const m1 = /[?&]g=([^&#]*)/.exec(search || "");
  if (m1) g = decodeURIComponent(m1[1]);
  if (!g) { const m2 = /^#g(\d{1,3})$/.exec(hash || ""); if (m2) g = m2[1]; }
  if (!g || !/^\d{1,3}$/.test(g)) return null;
  const id = String(parseInt(g, 10));
  const c = (cohorts || {})[id] || {};
  return { id, label: c.label || id + "기" };
}

/** Page regions in texture pixels: header 22%, grid 58%, memo 20%. */
export function pageLayout(w, h, year, month) {
  const pad = w * 0.07;
  const header = { x: pad, y: h * 0.04, w: w - pad * 2, h: h * 0.18 };
  const grid = { x: pad, y: h * 0.22, w: w - pad * 2, h: h * 0.58 };
  const memo = { x: pad, y: h * 0.8, w: w - pad * 2, h: h * 0.17 };
  const weeks = monthGrid(year, month);
  const head = grid.h * 0.07; // weekday labels row
  const cw = grid.w / 7, ch = (grid.h - head) / weeks.length;
  const cells = [];
  weeks.forEach((week, r) => week.forEach((d, c) => {
    if (d) cells.push({ day: d, x: grid.x + c * cw, y: grid.y + head + r * ch, w: cw, h: ch });
  }));
  return { header, grid, memo, cells, weekdayRow: { x: grid.x, y: grid.y, w: grid.w, h: head } };
}
