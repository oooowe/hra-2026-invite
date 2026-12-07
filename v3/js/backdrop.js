// Surroundings for the desk calendar, chosen with ?bg=a|b|c|d.
// Each look is a back wall (an unlit painted plane, so it parallaxes behind the
// calendar), a desk surface, light tints and whether the overlay text goes light.
import * as THREE from "three";

const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tex(c, { repeat } = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
function vgrad(g, w, h, stops) { const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => l.addColorStop(o, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); }
function glow(g, x, y, r, inner, outer = "rgba(0,0,0,0)") {
  const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, inner); q.addColorStop(1, outer);
  g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function bokeh(g, x, y, r, rgb, a) {
  const q = g.createRadialGradient(x, y, r * 0.55, x, y, r);
  q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.85, `rgba(${rgb},${a * 0.8})`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
function wood(base, dark, w = 512) {
  const [c, g] = canvas(w, w);
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * w, amp = 2 + rnd() * 6, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
    g.strokeStyle = dark; g.globalAlpha = 0.05 + rnd() * 0.12; g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp); g.stroke();
  }
  g.globalAlpha = 1; return c;
}

// ---------- the looks ----------

function christmasNight() {
  const [c, g] = canvas(1600, 900);
  vgrad(g, 1600, 900, [[0, "#141a28"], [0.6, "#1f2738"], [1, "#2a2f3c"]]);
  glow(g, 800, 640, 520, "rgba(255,196,120,.2)");                  // warm pool behind the calendar
  // two strings of fairy lights swagged across the wall, out of focus, in the band seen above the calendar
  for (const [y0, sag, n] of [[440, 60, 30], [535, 45, 34]]) {
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = u * 1600, y = y0 + sag * Math.abs(Math.sin(u * Math.PI * 4));
      bokeh(g, x + (rnd() - 0.5) * 14, y, 14 + rnd() * 12, rnd() < 0.8 ? "255,206,130" : (rnd() < 0.5 ? "222,92,80" : "130,180,130"), 0.55 + rnd() * 0.35);
    }
  }
  for (let i = 0; i < 50; i++) bokeh(g, rnd() * 1600, 300 + rnd() * 560, 6 + rnd() * 18, "255,214,150", 0.08 + rnd() * 0.14);
  return {
    wall: tex(c), desk: tex(wood("#5b3c2a", "#2a170e"), { repeat: 6 }), deskTint: "#ffffff",
    fog: null, hemi: ["#c9d3ff", "#3b2a1f", 0.75], key: ["#ffe3bb", 2.3], rim: ["#ffcf8f", 0.8], dark: true,
  };
}

function study() {
  const [c, g] = canvas(1600, 900);
  vgrad(g, 1600, 900, [[0, "#1b2721"], [0.55, "#26372d"], [1, "#2c3b31"]]);
  // wainscot panels on the lower wall
  g.strokeStyle = "rgba(0,0,0,.28)"; g.lineWidth = 4;
  for (let x = 20; x < 1600; x += 190) g.strokeRect(x, 640, 160, 220);
  g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(0, 612, 1600, 12);
  glow(g, 800, 470, 420, "rgba(255,200,120,.3)");                  // lamp glow behind the calendar
  glow(g, 300, 430, 300, "rgba(255,210,150,.16)");
  // garland of greenery with red berries along the band above the calendar
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, x = u * 1600, y = 470 + 55 * Math.abs(Math.sin(u * Math.PI * 3));
    bokeh(g, x, y, 22 + rnd() * 12, "52,92,60", 0.6);
    if (rnd() < 0.3) bokeh(g, x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 20, 9, "196,52,50", 0.85);
    if (rnd() < 0.35) bokeh(g, x, y - 6, 7, "255,214,140", 0.9);
  }
  return {
    wall: tex(c), desk: tex(wood("#8a6446", "#4b3020"), { repeat: 6 }), deskTint: "#ffffff",
    fog: null, hemi: ["#ffe9cc", "#2e3a30", 0.8], key: ["#ffe0b0", 2.3], rim: ["#ffd9a0", 0.6], dark: true,
  };
}

function winterWindow() {
  const [c, g] = canvas(1600, 900);
  vgrad(g, 1600, 900, [[0, "#d9dee3"], [1, "#e7e9ea"]]);
  // a big window behind, snowy evening outside
  const wx = 150, wy = 300, ww = 1300, wh = 420;
  const sky = g.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, "#8fa3bd"); sky.addColorStop(1, "#c9d3df");
  g.fillStyle = sky; g.fillRect(wx, wy, ww, wh);
  g.fillStyle = "rgba(240,244,248,.9)";                                 // snowy roofs far away
  for (let i = 0; i < 10; i++) { const x = wx + i * 140 - 30; g.beginPath(); g.moveTo(x, wy + wh); g.lineTo(x + 70, wy + wh - 90 - rnd() * 40); g.lineTo(x + 150, wy + wh); g.fill(); }
  for (let i = 0; i < 160; i++) bokeh(g, wx + rnd() * ww, wy + rnd() * wh, 2 + rnd() * 6, "255,255,255", 0.5 + rnd() * 0.4);
  for (let i = 0; i < 6; i++) bokeh(g, wx + 80 + rnd() * (ww - 160), wy + wh - 40 - rnd() * 120, 10 + rnd() * 8, "255,214,150", 0.7); // lit windows far off
  g.strokeStyle = "#f6f5f2"; g.lineWidth = 26; g.strokeRect(wx, wy, ww, wh);
  g.lineWidth = 12; g.beginPath(); for (const f of [0.25, 0.5, 0.75]) { g.moveTo(wx + ww * f, wy); g.lineTo(wx + ww * f, wy + wh); } g.moveTo(wx, wy + wh * 0.45); g.lineTo(wx + ww, wy + wh * 0.45); g.stroke();
  g.fillStyle = "#f4f2ee"; g.fillRect(wx - 40, wy + wh + 10, ww + 80, 26);  // sill
  return {
    wall: tex(c), desk: tex(wood("#dccdb6", "#a88f70"), { repeat: 6 }), deskTint: "#ffffff",
    fog: null, hemi: ["#eef3ff", "#cdbfa9", 1.15], key: ["#f4f7ff", 2.1], rim: ["#dfe8ff", 0.6], dark: false,
  };
}

export const BACKDROPS = { b: christmasNight, c: study, d: winterWindow };
export const BACKDROP_NAMES = { a: "스튜디오", b: "크리스마스 밤", c: "서재", d: "겨울 창가" };

/** Apply a look to the scene. "a" (or anything unknown) keeps the plain studio. Returns the chosen key and whether text should go light. */
export function applyBackdrop(name, { scene, desk, hemi, key, rim }) {
  const make = BACKDROPS[name];
  if (!make) return { name: "a", dark: false };
  const L = make();
  scene.background = new THREE.Color(L.dark ? "#141a24" : "#e2e5e8");
  scene.fog = L.fog;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), new THREE.MeshBasicMaterial({ map: L.wall, toneMapped: false, fog: false }));
  wall.position.set(0, 2.25 - 0.02, -2.4); scene.add(wall);
  desk.material.map = L.desk; desk.material.color.set(L.deskTint); desk.material.roughness = 0.7; desk.material.needsUpdate = true;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  key.color.set(L.key[0]); key.intensity = L.key[1];
  rim.color.set(L.rim[0]); rim.intensity = L.rim[1];
  return { name, dark: L.dark, wall };
}
