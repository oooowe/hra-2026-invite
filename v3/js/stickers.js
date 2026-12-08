// Christmas stickers for the December page (trial, ?deco=1).
// Every sticker is drawn into its own little canvas, then pasted with a white
// die-cut border and a soft shadow, like a real sticker on paper.
// Positions are in page units (the page is 1000 wide), placed in the margins and
// empty cells so no date, ring, memo line or the gold 26 is covered.

const TAU = Math.PI * 2;

function paste(g, unit, cx, cy, size, rot, draw, { border = 0.07, shadow = true } = {}) {
  const px = Math.max(8, Math.round(size * unit)), pad = Math.round(px * 0.22), S = px + pad * 2;
  const art = document.createElement("canvas"); art.width = art.height = S;
  const a = art.getContext("2d"); a.translate(pad, pad); draw(a, px); a.setTransform(1, 0, 0, 1, 0, 0);
  // white die-cut: the silhouette, filled white, stamped in a ring around itself
  const sil = document.createElement("canvas"); sil.width = sil.height = S;
  const s = sil.getContext("2d"); s.drawImage(art, 0, 0); s.globalCompositeOperation = "source-in"; s.fillStyle = "#fff"; s.fillRect(0, 0, S, S);
  const cut = document.createElement("canvas"); cut.width = cut.height = S;
  const c = cut.getContext("2d"), r = px * border;
  for (let i = 0; i < 16; i++) c.drawImage(sil, Math.cos(i / 16 * TAU) * r, Math.sin(i / 16 * TAU) * r);
  c.drawImage(art, 0, 0);
  g.save(); g.translate(cx * unit, cy * unit); g.rotate(rot);
  if (shadow) { g.shadowColor = "rgba(60,40,20,.28)"; g.shadowBlur = px * 0.06; g.shadowOffsetY = px * 0.025; }
  g.drawImage(cut, -S / 2, -S / 2);
  g.restore();
}

// ---------- the drawings (each fills a square of side s) ----------

const circle = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

function tree(g, s) {
  g.fillStyle = "#7a4a2a"; g.fillRect(s * 0.43, s * 0.8, s * 0.14, s * 0.16);
  const greens = ["#2f7d3c", "#38914a", "#43a556"];
  [[0.18, 0.86, 0.82], [0.24, 0.62, 0.76], [0.3, 0.42, 0.7]].forEach(([w, y, x2], i) => {
    g.fillStyle = greens[i]; g.beginPath(); g.moveTo(s * 0.5, s * (y - 0.34)); g.lineTo(s * (1 - w), s * y); g.lineTo(s * w, s * y); g.closePath(); g.fill();
  });
  for (const [x, y, c] of [[0.38, 0.72, "#d6453b"], [0.6, 0.66, "#f2c14e"], [0.45, 0.52, "#f2c14e"], [0.58, 0.44, "#d6453b"], [0.34, 0.8, "#f2c14e"], [0.66, 0.8, "#d6453b"]]) circle(g, s * x, s * y, s * 0.035, c);
  star(g, s * 0.5, s * 0.1, s * 0.09, "#f6c544");
}
function star(g, x, y, r, fill) {
  g.fillStyle = fill; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function starSticker(g, s) { star(g, s / 2, s / 2, s * 0.48, "#f6c544"); star(g, s / 2, s / 2, s * 0.22, "#fbe08a"); }

function stocking(g, s) {
  g.fillStyle = "#d33a35"; g.beginPath();
  g.moveTo(s * 0.3, s * 0.2); g.lineTo(s * 0.62, s * 0.2); g.lineTo(s * 0.62, s * 0.6);
  g.quadraticCurveTo(s * 0.62, s * 0.7, s * 0.72, s * 0.72); g.quadraticCurveTo(s * 0.92, s * 0.76, s * 0.88, s * 0.9);
  g.quadraticCurveTo(s * 0.84, s * 0.98, s * 0.6, s * 0.95); g.quadraticCurveTo(s * 0.3, s * 0.9, s * 0.3, s * 0.68); g.closePath(); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(s * 0.24, s * 0.06, s * 0.44, s * 0.18, s * 0.06); g.fill();
  for (const [x, y] of [[0.42, 0.4], [0.5, 0.55], [0.4, 0.7], [0.65, 0.83]]) circle(g, s * x, s * y, s * 0.03, "#fff");
}

function candyCane(g, s) {
  const path = () => { g.beginPath(); g.moveTo(s * 0.38, s * 0.94); g.lineTo(s * 0.38, s * 0.32); g.arc(s * 0.56, s * 0.32, s * 0.18, Math.PI, 0); g.lineTo(s * 0.74, s * 0.42); };
  g.lineCap = "round"; g.lineWidth = s * 0.14; g.strokeStyle = "#fff"; path(); g.stroke();
  g.setLineDash([s * 0.07, s * 0.07]); g.strokeStyle = "#d33a35"; path(); g.stroke(); g.setLineDash([]);
}

function bell(g, s) {
  g.fillStyle = "#e8b53a"; g.beginPath();
  g.moveTo(s * 0.5, s * 0.22); g.quadraticCurveTo(s * 0.76, s * 0.24, s * 0.76, s * 0.55); g.lineTo(s * 0.86, s * 0.76);
  g.lineTo(s * 0.14, s * 0.76); g.lineTo(s * 0.24, s * 0.55); g.quadraticCurveTo(s * 0.24, s * 0.24, s * 0.5, s * 0.22); g.fill();
  g.fillStyle = "#f6d675"; g.beginPath(); g.ellipse(s * 0.38, s * 0.45, s * 0.05, s * 0.14, 0.2, 0, TAU); g.fill();
  circle(g, s * 0.5, s * 0.82, s * 0.07, "#b9851f");
  g.fillStyle = "#d33a35"; // bow
  g.beginPath(); g.ellipse(s * 0.36, s * 0.16, s * 0.14, s * 0.08, -0.4, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(s * 0.64, s * 0.16, s * 0.14, s * 0.08, 0.4, 0, TAU); g.fill();
  circle(g, s * 0.5, s * 0.18, s * 0.06, "#b82a26");
}

function snowman(g, s) {
  circle(g, s * 0.5, s * 0.7, s * 0.25, "#ffffff"); circle(g, s * 0.5, s * 0.36, s * 0.18, "#ffffff");
  g.strokeStyle = "#cfd8e3"; g.lineWidth = s * 0.02;
  g.beginPath(); g.arc(s * 0.5, s * 0.7, s * 0.25, 0, TAU); g.stroke(); g.beginPath(); g.arc(s * 0.5, s * 0.36, s * 0.18, 0, TAU); g.stroke();
  circle(g, s * 0.44, s * 0.33, s * 0.022, "#2a2a2a"); circle(g, s * 0.56, s * 0.33, s * 0.022, "#2a2a2a");
  g.fillStyle = "#ef8a2a"; g.beginPath(); g.moveTo(s * 0.5, s * 0.38); g.lineTo(s * 0.64, s * 0.41); g.lineTo(s * 0.5, s * 0.42); g.fill();
  g.fillStyle = "#2f9a73"; g.fillRect(s * 0.33, s * 0.5, s * 0.34, s * 0.07); g.fillRect(s * 0.56, s * 0.52, s * 0.08, s * 0.18);
  for (const y of [0.64, 0.74]) circle(g, s * 0.5, s * y, s * 0.022, "#d33a35");
  g.fillStyle = "#d33a35"; g.beginPath(); g.moveTo(s * 0.32, s * 0.22); g.quadraticCurveTo(s * 0.5, s * -0.04, s * 0.68, s * 0.22); g.fill();
  g.fillStyle = "#fff"; g.fillRect(s * 0.3, s * 0.2, s * 0.4, s * 0.05); circle(g, s * 0.52, s * 0.06, s * 0.04, "#fff");
  g.strokeStyle = "#7a4a2a"; g.lineWidth = s * 0.025; g.lineCap = "round";
  g.beginPath(); g.moveTo(s * 0.28, s * 0.62); g.lineTo(s * 0.08, s * 0.5); g.moveTo(s * 0.13, s * 0.53); g.lineTo(s * 0.1, s * 0.44); g.stroke();
  g.beginPath(); g.moveTo(s * 0.72, s * 0.62); g.lineTo(s * 0.92, s * 0.5); g.moveTo(s * 0.87, s * 0.53); g.lineTo(s * 0.9, s * 0.44); g.stroke();
}

function mitten(g, s) {
  g.fillStyle = "#c8793a"; g.beginPath();
  g.moveTo(s * 0.3, s * 0.72); g.lineTo(s * 0.26, s * 0.36); g.quadraticCurveTo(s * 0.28, s * 0.1, s * 0.52, s * 0.12);
  g.quadraticCurveTo(s * 0.74, s * 0.14, s * 0.72, s * 0.42); g.lineTo(s * 0.86, s * 0.34); g.quadraticCurveTo(s * 0.96, s * 0.44, s * 0.76, s * 0.6); g.lineTo(s * 0.72, s * 0.72); g.closePath(); g.fill();
  g.fillStyle = "#f3e7d3"; g.beginPath(); g.roundRect(s * 0.24, s * 0.7, s * 0.52, s * 0.18, s * 0.05); g.fill();
  flake(g, s * 0.5, s * 0.4, s * 0.12, "#fff", s * 0.025);
}

function flake(g, x, y, r, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = "round"; g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
    g.moveTo(x, y); g.lineTo(ex, ey);
    const bx = x + Math.cos(a) * r * 0.6, by = y + Math.sin(a) * r * 0.6;
    g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + 0.7) * r * 0.3, by + Math.sin(a + 0.7) * r * 0.3);
    g.moveTo(bx, by); g.lineTo(bx + Math.cos(a - 0.7) * r * 0.3, by + Math.sin(a - 0.7) * r * 0.3);
  }
  g.stroke();
}

function candle(g, s) {
  g.fillStyle = "#d33a35"; g.fillRect(s * 0.4, s * 0.32, s * 0.2, s * 0.52);
  g.fillStyle = "#ef5d55"; g.fillRect(s * 0.4, s * 0.32, s * 0.06, s * 0.52);
  g.fillStyle = "#f6c544"; g.beginPath(); g.moveTo(s * 0.5, s * 0.06); g.quadraticCurveTo(s * 0.62, s * 0.22, s * 0.5, s * 0.3); g.quadraticCurveTo(s * 0.38, s * 0.22, s * 0.5, s * 0.06); g.fill();
  g.fillStyle = "#fff3c4"; g.beginPath(); g.ellipse(s * 0.5, s * 0.23, s * 0.03, s * 0.05, 0, 0, TAU); g.fill();
  g.fillStyle = "#2f7d3c";
  g.beginPath(); g.ellipse(s * 0.32, s * 0.88, s * 0.16, s * 0.06, -0.3, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(s * 0.68, s * 0.88, s * 0.16, s * 0.06, 0.3, 0, TAU); g.fill();
  for (const x of [0.45, 0.55, 0.5]) circle(g, s * x, s * (x === 0.5 ? 0.85 : 0.89), s * 0.04, "#c92a2a");
}

function house(g, s, warm = "#f2c14e") {
  g.fillStyle = "#8a5634"; g.fillRect(s * 0.18, s * 0.46, s * 0.64, s * 0.44);
  g.fillStyle = "#6e4127"; g.beginPath(); g.moveTo(s * 0.1, s * 0.5); g.lineTo(s * 0.5, s * 0.16); g.lineTo(s * 0.9, s * 0.5); g.fill();
  g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(s * 0.06, s * 0.52); g.lineTo(s * 0.5, s * 0.12); g.lineTo(s * 0.94, s * 0.52);
  g.quadraticCurveTo(s * 0.8, s * 0.48, s * 0.7, s * 0.44); g.quadraticCurveTo(s * 0.6, s * 0.4, s * 0.5, s * 0.36); g.quadraticCurveTo(s * 0.3, s * 0.46, s * 0.06, s * 0.52); g.fill();
  g.fillStyle = warm; g.fillRect(s * 0.28, s * 0.58, s * 0.16, s * 0.14); g.fillStyle = "#5a3520"; g.fillRect(s * 0.56, s * 0.62, s * 0.16, s * 0.28);
  g.strokeStyle = "#8a5634"; g.lineWidth = s * 0.015; g.beginPath(); g.moveTo(s * 0.36, s * 0.58); g.lineTo(s * 0.36, s * 0.72); g.moveTo(s * 0.28, s * 0.65); g.lineTo(s * 0.44, s * 0.65); g.stroke();
}
function houses(g, s) {
  g.save(); g.translate(0, s * 0.12); house(g, s * 0.58); g.restore();
  g.save(); g.translate(s * 0.42, s * 0.04); house(g, s * 0.6); g.restore();
}

function gingerbread(g, s) {
  const c = "#b86a32";
  circle(g, s * 0.5, s * 0.22, s * 0.15, c);
  g.fillStyle = c; g.beginPath(); g.roundRect(s * 0.33, s * 0.32, s * 0.34, s * 0.36, s * 0.08); g.fill();
  g.lineCap = "round"; g.strokeStyle = c; g.lineWidth = s * 0.14;
  g.beginPath(); g.moveTo(s * 0.36, s * 0.42); g.lineTo(s * 0.16, s * 0.34); g.moveTo(s * 0.64, s * 0.42); g.lineTo(s * 0.84, s * 0.34); g.stroke();
  g.beginPath(); g.moveTo(s * 0.42, s * 0.64); g.lineTo(s * 0.32, s * 0.88); g.moveTo(s * 0.58, s * 0.64); g.lineTo(s * 0.68, s * 0.88); g.stroke();
  circle(g, s * 0.45, s * 0.2, s * 0.02, "#3a2214"); circle(g, s * 0.55, s * 0.2, s * 0.02, "#3a2214");
  g.strokeStyle = "#fff"; g.lineWidth = s * 0.02; g.beginPath(); g.arc(s * 0.5, s * 0.24, s * 0.06, 0.3, Math.PI - 0.3); g.stroke();
  for (const y of [0.42, 0.52]) circle(g, s * 0.5, s * y, s * 0.025, "#d33a35");
  g.beginPath(); g.moveTo(s * 0.12, s * 0.3); g.lineTo(s * 0.2, s * 0.38); g.moveTo(s * 0.88, s * 0.3); g.lineTo(s * 0.8, s * 0.38); g.stroke();
}

function mug(g, s) {
  g.fillStyle = "#d33a35"; g.beginPath(); g.roundRect(s * 0.16, s * 0.3, s * 0.52, s * 0.56, s * 0.08); g.fill();
  g.strokeStyle = "#d33a35"; g.lineWidth = s * 0.08; g.beginPath(); g.arc(s * 0.72, s * 0.56, s * 0.12, -Math.PI / 2, Math.PI / 2); g.stroke();
  g.fillStyle = "#f7efe2"; g.beginPath(); g.ellipse(s * 0.42, s * 0.3, s * 0.26, s * 0.07, 0, 0, TAU); g.fill();
  g.fillStyle = "#fff"; for (const [x, y] of [[0.32, 0.24], [0.44, 0.2], [0.54, 0.26]]) circle(g, s * x, s * y, s * 0.06, "#fff");
  flake(g, s * 0.42, s * 0.6, s * 0.12, "#fff", s * 0.025);
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = s * 0.025; g.lineCap = "round";
  for (const x of [0.34, 0.48]) { g.beginPath(); g.moveTo(s * x, s * 0.12); g.quadraticCurveTo(s * (x + 0.05), s * 0.06, s * x, s * 0.0); g.stroke(); }
}

function santaHat(g, s) {
  g.fillStyle = "#d33a35"; g.beginPath(); g.moveTo(s * 0.14, s * 0.72); g.quadraticCurveTo(s * 0.3, s * 0.12, s * 0.7, s * 0.2);
  g.quadraticCurveTo(s * 0.9, s * 0.3, s * 0.86, s * 0.5); g.lineTo(s * 0.8, s * 0.72); g.closePath(); g.fill();
  for (const [x, y] of [[0.4, 0.45], [0.55, 0.35], [0.62, 0.55], [0.32, 0.62]]) circle(g, s * x, s * y, s * 0.03, "#fff");
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(s * 0.08, s * 0.68, s * 0.8, s * 0.16, s * 0.08); g.fill();
  circle(g, s * 0.88, s * 0.52, s * 0.08, "#fff");
}

/** A wreath hugging the gold square: leaves sit outside the door so it opens clean. */
function wreath(g, unit, door) {
  const cx = door.x + door.w / 2, cy = door.y + door.h / 2;
  const a = door.w * 0.72, b = door.h * 0.77, leaf = Math.min(door.w, door.h) * 0.14;
  const size = (Math.max(a, b) + leaf * 1.6) * 2 / unit;
  paste(g, unit, cx / unit, cy / unit, size, 0, (q, s) => {
    const k = s / (size * unit), ox = s / 2, oy = s / 2;
    const greens = ["#2f7d3c", "#3e9a4e", "#27693a"];
    for (let i = 0; i < 46; i++) {
      const t = i / 46 * TAU, x = ox + Math.cos(t) * a * k, y = oy + Math.sin(t) * b * k;
      q.fillStyle = greens[i % 3]; q.beginPath(); q.ellipse(x, y, leaf * k, leaf * k * 0.55, t + (i % 2 ? 0.8 : -0.8), 0, TAU); q.fill();
    }
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * TAU; circle(q, ox + Math.cos(t) * a * k * 1.03, oy + Math.sin(t) * b * k * 1.03, leaf * k * 0.32, i % 3 ? "#d33a35" : "#f6c544"); }
    // bow on top
    const by = oy - b * k;
    q.fillStyle = "#d33a35";
    q.beginPath(); q.ellipse(ox - leaf * k * 1.1, by, leaf * k * 1.1, leaf * k * 0.6, -0.4, 0, TAU); q.fill();
    q.beginPath(); q.ellipse(ox + leaf * k * 1.1, by, leaf * k * 1.1, leaf * k * 0.6, 0.4, 0, TAU); q.fill();
    circle(q, ox, by, leaf * k * 0.45, "#b82a26");
  }, { border: 0.03 });
}

function ribbon(g, unit, cx, cy, w, text) {
  paste(g, unit, cx, cy, w, -0.04, (q, s) => {
    const h = s * 0.22, y = s / 2 - h / 2;
    q.fillStyle = "#a8232c";
    q.beginPath(); q.moveTo(0, y + h * 0.25); q.lineTo(s * 0.1, y + h * 0.25); q.lineTo(s * 0.1, y + h * 1.15); q.lineTo(0, y + h * 1.15); q.lineTo(s * 0.04, y + h * 0.7); q.fill();
    q.beginPath(); q.moveTo(s, y + h * 0.25); q.lineTo(s * 0.9, y + h * 0.25); q.lineTo(s * 0.9, y + h * 1.15); q.lineTo(s, y + h * 1.15); q.lineTo(s * 0.96, y + h * 0.7); q.fill();
    q.fillStyle = "#d33a35"; q.fillRect(s * 0.07, y, s * 0.86, h);
    q.fillStyle = "#fff"; q.font = `700 ${h * 0.58}px "Noto Sans KR", system-ui, sans-serif`; q.textAlign = "center"; q.textBaseline = "middle";
    q.fillText(text, s / 2, y + h * 0.54);
  }, { border: 0.02 });
}

/** A string of fairy lights swagged under the binding. */
function garland(g, unit, w) {
  const y0 = 40, sag = 22, colors = ["#e0463e", "#f2c14e", "#3e9a4e", "#f7efe2", "#5aa0d8"];
  const pts = [];
  const xs = 40, xe = w / unit - 40, swags = 3;
  for (let i = 0; i <= 120; i++) {
    const u = i / 120, x = xs + (xe - xs) * u, ph = (u * swags) % 1;
    pts.push([x, y0 + sag * 4 * ph * (1 - ph)]);
  }
  g.save(); g.strokeStyle = "#3a5a40"; g.lineWidth = 2.2 * unit; g.beginPath();
  pts.forEach(([x, y], i) => i ? g.lineTo(x * unit, y * unit) : g.moveTo(x * unit, y * unit)); g.stroke(); g.restore();
  for (let i = 3; i < 120; i += 5) {
    const [x, y] = pts[i], col = colors[(i / 5 | 0) % colors.length];
    paste(g, unit, x, y + 12, 18, ((i * 37) % 7 - 3) * 0.08, (q, s) => {
      q.fillStyle = "#4a4a48"; q.fillRect(s * 0.38, 0, s * 0.24, s * 0.22);
      q.fillStyle = col; q.beginPath(); q.ellipse(s / 2, s * 0.6, s * 0.3, s * 0.4, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,.55)"; q.beginPath(); q.ellipse(s * 0.42, s * 0.5, s * 0.07, s * 0.14, 0, 0, TAU); q.fill();
    }, { border: 0.12, shadow: false });
  }
  paste(g, unit, xs - 6, y0 + 2, 46, -0.2, starSticker);
  paste(g, unit, xe + 6, y0 + 2, 46, 0.2, starSticker);
}

/** Put the stickers on the December page. L = page layout, door = the gold square's rect (canvas px). */
export function drawStickers(g, L, unit, door) {
  const W = 1000;
  garland(g, unit, W * unit);
  // empty cells: Sunday/Monday of the first week, Friday/Saturday of the last
  paste(g, unit, 140, 440, 150, -0.06, tree);
  paste(g, unit, 258, 468, 96, 0.12, mug);
  // the right of the header
  paste(g, unit, 905, 200, 140, 0.06, snowman);
  // margins
  paste(g, unit, 38, 560, 74, -0.18, santaHat);
  paste(g, unit, 36, 1000, 76, 0.12, stocking);
  paste(g, unit, 964, 560, 76, 0.15, candyCane);
  paste(g, unit, 963, 735, 72, -0.12, bell);
  // the 26th: wreath + ribbon, a gingerbread friend beside it
  wreath(g, unit, door);
  ribbon(g, unit, door.x / unit + door.w / unit / 2, door.y / unit + door.h / unit + 70, 230, "12.26 송년회");
  paste(g, unit, 712, 1058, 92, -0.12, gingerbread);
  // the foot, beside the memo
  paste(g, unit, 690, 1262, 185, 0, houses);
  paste(g, unit, 846, 1268, 108, 0.05, candle);
  paste(g, unit, 930, 1175, 86, 0.25, mitten);
  // a few snowflakes
  for (const [x, y, r] of [[300, 360, 14], [560, 270, 12], [70, 760, 12], [940, 1330, 14], [590, 1170, 12], [480, 1330, 12], [945, 420, 11]])
    paste(g, unit, x, y, r * 2.4, 0, (q, s) => flake(q, s / 2, s / 2, s * 0.45, "#8fbfe0", s * 0.08), { border: 0.15, shadow: false });
}

export const STICKER_TEXT = "12.26 송년회";
