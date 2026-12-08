import { MONTHS, MEMOS } from "./data.js";
import { pageLayout, monthGrid, memosFor, doorState } from "./calendar.js";
import { drawStickers, STICKER_TEXT } from "./stickers.js";

export const INK = "#1c1a18";
export const RED = "#a3202a";
export const PAPER = "#fcfbf8";
// Google Fonts splits Korean faces into unicode-range slices: ask for exactly the text we draw.
const DIGITS = "0123456789";
const BOOKS = Object.values(MEMOS).flat().join("");
const FACES = [
  ['800 64px "Bodoni Moda"', DIGITS],
  ['500 64px "Bodoni Moda"', DIGITS],
  ['500 64px "Noto Serif"', DIGITS],
  ['600 64px "Noto Serif"', DIGITS],
  ['800 40px "Nanum Myeongjo"', MONTHS.map(m => m.line).join("") + BOOKS],
  ['700 30px "Noto Sans KR"', "일월화수목금토 이달의 책 " + STICKER_TEXT + " " + Object.values({ a: "JANUARYFEBRUARYMARCHAPRILMAYJUNEJULYAUGUST", b: "SEPTEMBEROCTOBERNOVEMBERDECEMBER" }).join("") + " " + DIGITS],
  ['400 30px "Noto Sans KR"', "일월화수목금토"],
];
const NUM = '"Bodoni Moda", "Times New Roman", serif';     // display only: the big month numeral
const DATE = '"Noto Serif", Georgia, serif';             // dates: low contrast, survives being drawn small
const KO_SERIF = '"Nanum Myeongjo", "Noto Serif KR", serif';
const KO_SANS = '"Noto Sans KR", system-ui, sans-serif';
const EN_MONTH = { 1: "JANUARY", 2: "FEBRUARY", 3: "MARCH", 4: "APRIL", 5: "MAY", 6: "JUNE", 7: "JULY", 8: "AUGUST", 9: "SEPTEMBER", 10: "OCTOBER", 11: "NOVEMBER", 12: "DECEMBER" };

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
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(90,70,40,0.05)");
  g.fillStyle = vig; g.fillRect(0, 0, w, h);
}

function stamp(g, cx, cy, r, rnd) {
  g.save(); g.translate(cx, cy); g.rotate((rnd() - 0.5) * 0.4);
  g.strokeStyle = "rgba(163,32,42,0.85)"; g.lineWidth = r * 0.11; g.lineCap = "round";
  g.beginPath(); g.ellipse(0, 0, r, r * 0.9, 0, -0.35, Math.PI * 2 + 0.2); g.stroke();   // a pen ring that overlaps where it closes
  g.restore();
}

/** The gold square of the 26th: centred in its cell. Shared with the 3D door so they line up. */
export function goldRect(c) {
  const w = c.w * 0.72, h = c.h * 0.74;
  return { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h };
}
const dateSize = c => Math.min(c.h * 0.3, c.w * 0.3);

function goldFoil(g, c, unit) {
  const { x, y, w, h } = goldRect(c);
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#f5e3a1"); grad.addColorStop(0.3, "#e8c873"); grad.addColorStop(0.62, "#dcb862"); grad.addColorStop(0.84, "#f8ebbc"); grad.addColorStop(1, "#d6b25c");
  g.fillStyle = grad; g.fillRect(x, y, w, h);
  g.strokeStyle = "rgba(110,80,20,0.45)"; g.lineWidth = unit * 0.012; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = "rgba(255,248,220,0.35)"; g.fillRect(x, y, w, h * 0.08);
  // the numeral, pressed into the foil: centred, a light edge below a dark face
  g.font = `600 ${dateSize(c) * 1.05}px ${DATE}`; g.textBaseline = "middle"; g.textAlign = "center";
  g.fillStyle = "rgba(255,244,210,0.55)"; g.fillText("26", c.x + c.w / 2, y + h / 2 + unit * 1.6);
  g.fillStyle = "#5a3f10"; g.fillText("26", c.x + c.w / 2, y + h / 2);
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
  if (info.line) {
    g.font = `800 ${unit * 44}px ${KO_SERIF}`;
    wrapText(g, info.line, L.header.x + numW + unit * 26, L.header.y + L.header.h * 0.3 + unit * 38, L.header.w - numW - unit * 30, unit * 54, 2);
  }
  g.fillStyle = INK; g.fillRect(L.header.x, L.grid.y - unit * 10, L.header.w, unit * 3);

  // weekday row
  const wd = ["일", "월", "화", "수", "목", "금", "토"], cw = L.grid.w / 7;
  g.font = `700 ${unit * 22}px ${KO_SANS}`; g.textBaseline = "middle"; g.textAlign = "center";
  wd.forEach((d, i) => { g.fillStyle = i === 0 ? RED : INK; g.fillText(d, L.grid.x + (i + 0.5) * cw, L.weekdayRow.y + L.weekdayRow.h / 2); });
  g.textAlign = "left";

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
    // every date centred in its cell, in the same place on every page
    const fsz = dateSize(c), cx = c.x + c.w / 2, cy = c.y + c.h * 0.42;
    g.font = `500 ${fsz}px ${DATE}`;
    // one ring size for every class day, sized to a two-digit date
    if (memoDays.has(c.day) && state === "printed") stamp(g, cx, cy, Math.max(g.measureText("19").width, fsz * 0.72) * 0.78, rnd);
    g.fillStyle = col === 0 ? RED : INK; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(c.day), cx, cy);
    g.textAlign = "left";
  }

  // memo: one line per class Saturday (months without classes keep a clean foot)
  const memos = memosFor(month);
  if (!memos.length) return L;
  // one shared baseline per row: day (right-aligned column) · weekday · titles
  const lh = Math.min(L.memo.h / Math.max(memos.length, 4), unit * 44);
  const size = lh * 0.5, dayCol = L.memo.x + unit * 30, wdX = dayCol + unit * 14, titleX = wdX + unit * 34;
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = "#6b655d"; g.font = `700 ${unit * 16}px ${KO_SANS}`;
  g.fillText("이달의 책", L.memo.x, L.memo.y + unit * 18);
  memos.forEach((m, i) => {
    const y = L.memo.y + unit * 32 + i * lh + size;
    const ink = m.books[0] === "송년회 기획" ? RED : INK;
    g.fillStyle = ink; g.textAlign = "right";
    g.font = `500 ${size * 1.05}px ${DATE}`; g.fillText(String(m.day), dayCol, y);
    g.textAlign = "left"; g.fillStyle = "#8a837a";
    g.font = `400 ${size * 0.82}px ${KO_SANS}`; g.fillText(m.weekday, wdX, y);
    g.fillStyle = ink; g.font = `800 ${size}px ${KO_SERIF}`; g.fillText(m.books.join(" · "), titleX, y);
  });
  // trial: Christmas stickers on December (?deco=1)
  if (opts.deco && month === 12) {
    const c26 = L.cells.find(c => c.day === 26);
    drawStickers(g, L, unit, goldRect(c26));
  }
  return L;
}
