import { MONTHS, MEMOS } from "./data.js";
import { pageLayout, monthGrid, memosFor, doorState } from "./calendar.js";

export const INK = "#1c1a18";
export const RED = "#a3202a";
export const PAPER = "#f4efe4";
// Google Fonts splits Korean faces into unicode-range slices: ask for exactly the text we draw.
const DIGITS = "0123456789";
const BOOKS = Object.values(MEMOS).flat().join("");
const FACES = [
  ['800 64px "Bodoni Moda"', DIGITS],
  ['500 64px "Bodoni Moda"', DIGITS],
  ['800 40px "Nanum Myeongjo"', MONTHS.map(m => m.line).join("") + BOOKS],
  ['700 30px "Noto Sans KR"', "일월화수목금토 이달의 책 SEPTEMBEROCTOBERNOVEMBERDECEMBER " + DIGITS],
  ['400 30px "Noto Sans KR"', "일월화수목금토"],
];
const NUM = '"Bodoni Moda", "Times New Roman", serif';
const KO_SERIF = '"Nanum Myeongjo", "Noto Serif KR", serif';
const KO_SANS = '"Noto Sans KR", system-ui, sans-serif';
const EN_MONTH = { 9: "SEPTEMBER", 10: "OCTOBER", 11: "NOVEMBER", 12: "DECEMBER" };

/** Load the three faces; resolves false if they are not all in within timeoutMs. */
export async function ensureFonts(timeoutMs = 3000) {
  if (!document.fonts || !document.fonts.load) return false;
  const all = Promise.all(FACES.map(([f, text]) => document.fonts.load(f, text))).then(
    list => list.every(faces => faces.length > 0), () => false);
  const timer = new Promise(r => setTimeout(() => r(false), timeoutMs));
  return Promise.race([all, timer]);
}

function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

function paperGround(g, w, h, seed) {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  const rnd = seeded(seed);
  // soft fibre and tooth, printed once
  for (let i = 0; i < (w * h) / 900; i++) {
    const x = rnd() * w, y = rnd() * h, a = rnd() * 0.05;
    g.fillStyle = rnd() > 0.5 ? `rgba(120,96,60,${a})` : `rgba(255,255,255,${a * 1.6})`;
    g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const vig = g.createRadialGradient(w / 2, h * 0.45, h * 0.2, w / 2, h * 0.5, h * 0.8);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(90,70,40,0.10)");
  g.fillStyle = vig; g.fillRect(0, 0, w, h);
}

function stamp(g, cx, cy, r, rnd) {
  g.save(); g.translate(cx, cy); g.rotate((rnd() - 0.5) * 0.5);
  g.strokeStyle = "rgba(163,32,42,0.82)"; g.lineWidth = r * 0.12;
  g.beginPath(); g.ellipse(0, 0, r, r * 0.92, 0, 0.15, Math.PI * 2 - 0.05); g.stroke();
  g.restore();
}

function goldFoil(g, c, unit) {
  const x = c.x + c.w * 0.09, y = c.y + c.h * 0.1, w = c.w * 0.82, h = c.h * 0.82;
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#e2c46e"); grad.addColorStop(0.3, "#c8a24a"); grad.addColorStop(0.62, "#b8903a"); grad.addColorStop(0.84, "#efd690"); grad.addColorStop(1, "#b48a34");
  g.fillStyle = grad; g.fillRect(x, y, w, h);
  g.strokeStyle = "rgba(110,80,20,0.45)"; g.lineWidth = unit * 0.012; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = "rgba(255,248,220,0.35)"; g.fillRect(x, y, w, h * 0.08);
  g.fillStyle = "#7c5a1c"; g.font = `800 ${c.h * 0.3}px ${NUM}`; g.textBaseline = "top"; g.textAlign = "left";
  g.fillText("26", x + w * 0.1, y + h * 0.08);
}

function openDoor(g, c, books) {
  const ix = c.x + c.w * 0.09, iy = c.y + c.h * 0.1, iw = c.w * 0.82, ih = c.h * 0.82;
  // recess: inner page, shaded at the top and the hinge side
  g.fillStyle = "#e9e1d1"; g.fillRect(ix, iy, iw, ih);
  const sh = g.createLinearGradient(ix, iy, ix, iy + ih * 0.35);
  sh.addColorStop(0, "rgba(60,40,20,0.28)"); sh.addColorStop(1, "rgba(60,40,20,0)");
  g.fillStyle = sh; g.fillRect(ix, iy, iw, ih);
  // the swung flap seen edge-on on the hinge (left) side
  g.fillStyle = "#d9cfbd"; g.beginPath();
  g.moveTo(ix, iy); g.lineTo(ix - c.w * 0.07, iy + ih * 0.04); g.lineTo(ix - c.w * 0.07, iy + ih * 0.96); g.lineTo(ix, iy + ih); g.closePath(); g.fill();
  g.strokeStyle = "rgba(28,26,24,0.35)"; g.lineWidth = 1; g.strokeRect(ix, iy, iw, ih);
  if (books) {
    g.fillStyle = INK; g.textAlign = "left"; g.textBaseline = "top";
    const fs = Math.min(c.h * 0.115, iw / 6.8);
    g.font = `800 ${fs}px ${KO_SERIF}`;
    let yy = iy + ih * 0.32;
    books.forEach(t => { yy += wrapText(g, t, ix + iw * 0.08, yy, iw * 0.86, fs * 1.12, 2) * fs * 1.12 + fs * 0.45; });
  }
}

function wrapText(g, text, x, y, maxW, lh, maxLines) {
  const words = text.split(" ");
  let line = "", n = 0;
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (g.measureText(next).width > maxW && line) { g.fillText(line, x, y + n * lh); line = word; if (++n >= maxLines) return n; }
    else line = next;
  }
  if (line) { g.fillText(line, x, y + n * lh); n++; }
  return n;
}

/** Draw one month page into canvas (its current width/height). Returns the layout used. */
export function drawMonthPage(canvas, month, opts = {}) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext("2d");
  const L = pageLayout(w, h, 2026, month);
  const unit = w / 1000, rnd = seeded(month * 977);
  const info = MONTHS.find(m => m.month === month);
  paperGround(g, w, h, month * 31);

  // header: big month numeral, english month, the one-line copy
  g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillStyle = RED;
  g.font = `800 ${L.header.h * 0.86}px ${NUM}`;
  g.fillText(String(month), L.header.x - unit * 6, L.header.y + L.header.h * 0.8);
  const numW = g.measureText(String(month)).width;
  g.fillStyle = INK; g.font = `700 ${unit * 22}px ${KO_SANS}`;
  g.textBaseline = "top";
  g.fillText(`${EN_MONTH[month]} 2026`, L.header.x + numW + unit * 26, L.header.y + L.header.h * 0.3);
  g.font = `800 ${unit * 44}px ${KO_SERIF}`;
  wrapText(g, info.line, L.header.x + numW + unit * 26, L.header.y + L.header.h * 0.3 + unit * 38, L.header.w - numW - unit * 30, unit * 54, 2);
  g.fillStyle = INK; g.fillRect(L.header.x, L.grid.y - unit * 10, L.header.w, unit * 3);

  // weekday row
  const wd = ["일", "월", "화", "수", "목", "금", "토"], cw = L.grid.w / 7;
  g.font = `700 ${unit * 20}px ${KO_SANS}`; g.textBaseline = "middle";
  wd.forEach((d, i) => { g.fillStyle = i === 0 ? RED : INK; g.fillText(d, L.grid.x + i * cw + unit * 10, L.weekdayRow.y + L.weekdayRow.h / 2); });

  const weeks = monthGrid(2026, month);
  const memoDays = new Set(memosFor(month).map(m => m.day));
  g.strokeStyle = "rgba(28,26,24,0.16)"; g.lineWidth = unit * 1.5;
  const rowH = L.cells[0].h;
  for (let r = 0; r <= weeks.length; r++) {
    const y = L.weekdayRow.y + L.weekdayRow.h + r * rowH;
    g.beginPath(); g.moveTo(L.grid.x, y); g.lineTo(L.grid.x + L.grid.w, y); g.stroke();
  }

  for (const c of L.cells) {
    const col = new Date(2026, month - 1, c.day).getDay();
    const state = opts.doors && month === 12 ? doorState(c.day) : "printed";
    if (state === "gold") { goldFoil(g, c, unit); continue; }
    if (state === "open" || state === "open-books") openDoor(g, c, state === "open-books" ? memosFor(12).find(m => m.day === c.day).books : null);
    if (memoDays.has(c.day) && state === "printed") {
      const fsz = Math.min(c.h * 0.3, c.w * 0.32);
      g.font = `500 ${fsz}px ${NUM}`;
      const nw = g.measureText(String(c.day)).width;
      stamp(g, c.x + c.w * 0.12 + nw / 2, c.y + c.h * 0.12 + fsz * 0.42, Math.max(nw, fsz * 0.7) * 0.78, rnd);
    }
    g.fillStyle = col === 0 ? RED : INK; g.textAlign = "left"; g.textBaseline = "top";
    g.font = `500 ${Math.min(c.h * 0.3, c.w * 0.32)}px ${NUM}`;
    if (state === "open" || state === "open-books") { g.font = `500 ${c.h * 0.17}px ${NUM}`; g.fillStyle = "rgba(28,26,24,0.55)"; }
    g.fillText(String(c.day), c.x + c.w * 0.12, c.y + c.h * 0.12);
  }

  // memo: one line per class Saturday
  const memos = memosFor(month);
  g.textBaseline = "top"; g.textAlign = "left";
  const lh = Math.min(L.memo.h / Math.max(memos.length, 4), unit * 44);
  g.fillStyle = INK; g.font = `700 ${unit * 18}px ${KO_SANS}`;
  g.fillText("이달의 책", L.memo.x, L.memo.y - unit * 4);
  memos.forEach((m, i) => {
    const y = L.memo.y + unit * 26 + i * lh;
    g.fillStyle = m.books[0] === "송년회 기획" ? RED : INK;
    g.font = `500 ${lh * 0.62}px ${NUM}`; g.fillText(String(m.day), L.memo.x, y);
    g.font = `400 ${lh * 0.5}px ${KO_SANS}`; g.fillText(m.weekday, L.memo.x + unit * 46, y + lh * 0.08);
    g.font = `800 ${lh * 0.56}px ${KO_SERIF}`; g.fillText(m.books.join(" · "), L.memo.x + unit * 86, y + lh * 0.04);
  });
  return L;
}
