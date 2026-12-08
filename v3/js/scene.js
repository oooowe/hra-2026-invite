import * as THREE from "three";
import { drawMonthPage, PAPER, goldRect } from "./paper.js";
import { flipSchedule } from "./schedule.js";
import { sheetAngle } from "./flip.js";
import { applyBackdrop } from "./backdrop.js";

const PAGE_W = 1, PAGE_H = 1.4;          // calendar page in world units
const TILT = THREE.MathUtils.degToRad(17); // tent half-angle: front board leans back by this
const SEG_X = 12, SEG_Y = 36;
const MONTH_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const GAP = 0.0028;                          // spacing between stacked pages
const FAST = m => m < 9;                     // months with no classes: lighter textures

const ease = {
  inOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBack: (t, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
};

function snowSprite() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.45, "rgba(255,255,255,.85)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function backdropTexture() {
  const c = document.createElement("canvas"); c.width = 8; c.height = 256;
  const g = c.getContext("2d"), l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, "#b9b0a3"); l.addColorStop(0.7, "#d2cbbf"); l.addColorStop(1, "#d6cfc4");
  g.fillStyle = l; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * A page hinged at its top edge (local origin), hanging down along -Y.
 * phi(s) is the direction angle of the page at arc length s: 0 = straight down,
 * π/2 = toward the viewer, π = straight up. A flexible sheet lags at its free end.
 */
/** Shape one page: each column is integrated from the binding along its own angles (corners can differ). */
function bendPage(geom, k, opts = {}) {
  const pos = geom.attributes.position, rest = geom.userData.rest;
  const ds = PAGE_H / SEG_Y, cols = SEG_X + 1;
  const yz = geom.userData.yz || (geom.userData.yz = new Float32Array(cols * (SEG_Y + 1) * 2));
  for (let c = 0; c < cols; c++) {
    const x = c / SEG_X * 2 - 1;
    let y = 0, z = 0;
    for (let r = 0; r <= SEG_Y; r++) {
      const o = (c * (SEG_Y + 1) + r) * 2;
      yz[o] = y; yz[o + 1] = z;
      const phi = sheetAngle(k, (r + 0.5) / SEG_Y, x, opts);
      y -= Math.cos(phi) * ds; z += Math.sin(phi) * ds;
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const row = Math.round(-rest[i * 3 + 1] / ds);
    const col = Math.round((rest[i * 3] / PAGE_W + 0.5) * SEG_X);
    const o = (col * (SEG_Y + 1) + row) * 2;
    pos.setY(i, yz[o]); pos.setZ(i, yz[o + 1]);
  }
  pos.needsUpdate = true; geom.computeVertexNormals();
}

function pageGeometry() {
  const g = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y);
  g.translate(0, -PAGE_H / 2, 0);            // hinge at y = 0
  g.userData.rest = Float32Array.from(g.attributes.position.array);
  return g;
}

// door transition looks to choose from (?fx=a|b|c)
const FX = {
  a: { rays: 0,    halo: 0.35, burst: 0.5, stream: 0.12, glow: ["#fffdf7", "#f6ecd6", "#e9d6ad"] },  // soft light, cream
  b: { rays: 0,    halo: 0.3,  burst: 0.4, stream: 0.1,  glow: ["#fffdf7", "#f6ecd6", "#e9d6ad"] },  // guide unfolds from the door
  c: { rays: 0.28, halo: 0.45, burst: 1.0, stream: 0.25, glow: ["#fff8e6", "#f2dca8", "#d9b06a"] },  // restrained gold
};

export async function createScene(canvas, { quality = "high", fx: fxName = "a", bg = "a", deco = false } = {}) {
  const look_fx = FX[fxName] ? fxName : "a", STYLE = FX[look_fx];
  const low = quality === "low";
  // never trade resolution for speed: text on the calendar must stay sharp (iPhones report 4 cores and land in "low")
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 2 : 2.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = backdropTexture();
  scene.fog = new THREE.Fog("#d4cdc2", 4.5, 10);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);

  // studio: a curved backdrop sweeping into the desk
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: "#dcd5ca", roughness: 1 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  const hemi = new THREE.HemisphereLight("#ffffff", "#d9cfc0", 1.15); scene.add(hemi);
  const key = new THREE.DirectionalLight("#fff6ea", 2.2);
  key.position.set(-2.6, 4.2, 3.4); key.castShadow = !low;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1, near: 1, far: 12 });
  scene.add(key);
  const rim = new THREE.DirectionalLight("#ffe9cf", 0.5); rim.position.set(2.5, 2, -2); scene.add(rim);
  const backdrop = applyBackdrop(bg, { scene, desk, hemi, key, rim });

  // the desk calendar: two boards forming a tent, pages hung from the top
  const cal = new THREE.Group(); scene.add(cal);
  const clothRed = new THREE.MeshStandardMaterial({ color: "#a3202a", roughness: 0.82, metalness: 0 });
  const boardH = PAGE_H + 0.08, boardW = PAGE_W + 0.08, thick = 0.03;
  const hingeY = Math.cos(TILT) * boardH + 0.005;
  const top = new THREE.Group(); top.position.y = hingeY; cal.add(top);
  const boards = [];
  for (const side of [1, -1]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, thick), clothRed);
    board.position.set(0, -boardH / 2, -side * thick / 2);
    const pivot = new THREE.Group(); pivot.rotation.x = -side * TILT; pivot.add(board); top.add(pivot);
    board.castShadow = board.receiveShadow = true; boards.push(board);
  }
  // spiral binding
  const ringMat = new THREE.MeshStandardMaterial({ color: "#2b2a28", metalness: 0.85, roughness: 0.35 });
  const ringGeo = new THREE.TorusGeometry(0.035, 0.0045, 6, 18);
  for (let i = 0; i < 17; i++) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.y = Math.PI / 2; ring.position.set(-boardW / 2 + 0.05 + i * ((boardW - 0.1) / 16), 0.012, 0);
    ring.castShadow = !low; top.add(ring);
  }

  // pages: front face shows the month, back face is plain paper
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const backMat = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.95, side: THREE.BackSide, emissive: "#5a554d" }); // thin paper: light shows through the back
  const pages = MONTH_ORDER.map((m, i) => {
    const c = document.createElement("canvas");
    // pages seen at rest get the most pixels: December (read, tapped) and January (the opening shot)
    [c.width, c.height] = m === 12 ? [2048, 2867] : m === 1 ? [1400, 1960] : FAST(m) ? [512, 717] : [1000, 1400];
    const layout = drawMonthPage(c, m, { doors: m === 12, deco });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
    const geom = pageGeometry();
    // printed ink stays ink-dark: the page is kept out of tone mapping
    const front = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#eef2ff", emissiveIntensity: 0.28, roughness: 0.92, side: THREE.FrontSide, toneMapped: false }));
    const back = new THREE.Mesh(geom, backMat);
    const holder = new THREE.Group(); holder.add(front, back);
    front.castShadow = !low; front.receiveShadow = true; back.receiveShadow = true;
    holder.position.z = GAP * (MONTH_ORDER.length - i); // later months sit behind
    top.add(holder);
    const p = { month: m, geom, holder, canvas: c, tex, layout, phi: TILT };
    bendPage(geom, 0);
    return p;
  });

  // door 26: a gold leaf hinged on its left edge, a warm recess behind it
  const dec = pages[pages.length - 1];
  const cell = dec.layout.cells.find(c => c.day === 26);
  const CW = dec.canvas.width, CH = dec.canvas.height;
  const tx = v => (v / CW - 0.5) * PAGE_W, ty = v => -(v / CH) * PAGE_H;
  const goldBox = goldRect(cell), dx0 = goldBox.x, dy0 = goldBox.y, dw = goldBox.w, dh = goldBox.h;
  const doorW = dw / CW * PAGE_W, doorH = dh / CH * PAGE_H;
  const plane = new THREE.Group(); plane.rotation.x = -TILT; dec.holder.add(plane);
  const faceCanvas = document.createElement("canvas"); faceCanvas.width = 256; faceCanvas.height = Math.round(256 * dh / dw);
  faceCanvas.getContext("2d").drawImage(dec.canvas, dx0, dy0, dw, dh, 0, 0, faceCanvas.width, faceCanvas.height);
  const faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace;
  // foil, not bar metal: little metalness (there is no environment to reflect), kept out of tone mapping like the page
  const gold = new THREE.MeshStandardMaterial({ map: faceTex, emissiveMap: faceTex, emissive: "#ffffff", emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.4, color: "#ffffff", toneMapped: false });
  const edge = new THREE.MeshStandardMaterial({ color: "#d9b35a", metalness: 0.35, roughness: 0.4 });
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.004), [edge, edge, edge, edge, gold, edge]);
  doorMesh.position.set(doorW / 2, 0, 0); doorMesh.castShadow = !low;
  const hinge = new THREE.Group(); hinge.position.set(tx(dx0), ty(dy0 + dh / 2), 0.003); hinge.add(doorMesh); plane.add(hinge);
  const glowC = document.createElement("canvas"); glowC.width = glowC.height = 128;
  const gg = glowC.getContext("2d"), gr = gg.createRadialGradient(64, 70, 4, 64, 64, 90);
  gr.addColorStop(0, STYLE.glow[0]); gr.addColorStop(0.55, STYLE.glow[1]); gr.addColorStop(1, STYLE.glow[2]);
  gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowC); glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), new THREE.MeshBasicMaterial({ map: glowTex, toneMapped: false }));
  glow.position.set(tx(dx0) + doorW / 2, ty(dy0 + dh / 2), 0.0015); plane.add(glow);
  const warm = new THREE.PointLight("#ffd28a", 0, 1.2, 2); warm.position.set(tx(dx0) + doorW / 2, ty(dy0 + dh / 2), 0.08); plane.add(warm);
  let doorOpen = false, camOverride = null;

  // "tap me": gold rings pulse out from the 26th and the door peeks open a crack, light leaking out
  function ringTexture() {
    const W = 256, H = Math.round(256 * doorH / doorW), c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), m = W * 0.12;
    g.shadowColor = "rgba(230,170,60,.9)"; g.shadowBlur = W * 0.05;
    g.strokeStyle = "#e0ae45"; g.lineWidth = W * 0.035;
    g.beginPath(); g.roundRect(m, m * H / W, W - 2 * m, H - 2 * m * H / W, W * 0.06); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const ringTex = ringTexture();
  const rings = [0, 1].map(() => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(doorW / 0.76, doorH / 0.76), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    r.position.set(tx(dx0) + doorW / 2, ty(dy0 + dh / 2), 0.005); plane.add(r); return r;
  });
  let inviting = false, inviteT0 = 0;
  function stepInvite(now) {
    if (!inviting || doorOpen) { rings.forEach(r => { r.material.opacity = 0; }); return; }
    const t = (now - inviteT0) / 1000;
    rings.forEach((r, i) => {
      const p = ((t / 1.7) + i * 0.5) % 1;
      r.scale.setScalar(1 + 0.42 * p); r.material.opacity = 0.9 * Math.pow(1 - p, 1.6);
    });
    const cyc = (t % 2.6) / 2.6, peek = cyc < 0.42 ? Math.sin(cyc / 0.42 * Math.PI) : 0;
    hinge.rotation.y = -0.38 * peek * peek;
    warm.intensity = 0;                                              // light only leaks through the crack (the glow behind), never washes the page
    gold.emissiveIntensity = 0.3 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4));
  }

  // the door's light: slow-turning rays, a soft halo, and gold sparkles that drift out toward us
  function raysTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d"), cx = 256;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, w = 0.035 + (i % 3) * 0.02;
      const grad = g.createRadialGradient(cx, cx, 0, cx, cx, 256);
      grad.addColorStop(0, "rgba(255,214,150,0.55)"); grad.addColorStop(0.35, "rgba(240,180,90,0.22)"); grad.addColorStop(1, "rgba(220,160,80,0)");
      g.fillStyle = grad; g.beginPath(); g.moveTo(cx, cx); g.arc(cx, cx, 256, a - w, a + w); g.closePath(); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function softDot(inner, outer) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, inner); r.addColorStop(0.35, outer); r.addColorStop(1, "rgba(255,200,120,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const additive = map => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const doorCentre = new THREE.Vector3(tx(dx0) + doorW / 2, ty(dy0 + dh / 2), 0.006);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(doorH * 9, doorH * 9), additive(raysTexture()));
  rays.position.copy(doorCentre); plane.add(rays);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(doorH * 4, doorH * 4), additive(softDot("rgba(255,232,180,0.85)", "rgba(240,186,100,0.35)")));
  halo.position.copy(doorCentre).setZ(0.007); plane.add(halo);
  const SPARK = low ? 70 : 160;
  const sparkPos = new Float32Array(SPARK * 3), sparkVel = new Float32Array(SPARK * 3), sparkLife = new Float32Array(SPARK);
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: softDot("rgba(255,255,240,1)", "rgba(255,206,110,0.8)"), size: 0.02, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: "#ffe2a3" }));
  sparks.frustumCulled = false; plane.add(sparks);
  let emitting = 0, sparkAlive = 0;
  const fx = { get rays() { return rays.material.opacity; }, get sparkles() { return sparkAlive; } };
  function emit(n) {
    for (let i = 0; i < SPARK && n > 0; i++) {
      if (sparkLife[i] > 0) continue;
      n--; sparkLife[i] = 1.4 + Math.random() * 1.2;
      sparkPos[i * 3] = doorCentre.x + (Math.random() - 0.5) * doorW; sparkPos[i * 3 + 1] = doorCentre.y + (Math.random() - 0.5) * doorH; sparkPos[i * 3 + 2] = doorCentre.z;
      const a = Math.random() * Math.PI * 2, sp = 0.05 + Math.random() * 0.12;   // slow, drifting, not a firework
      sparkVel[i * 3] = Math.cos(a) * sp; sparkVel[i * 3 + 1] = Math.sin(a) * sp + 0.05; sparkVel[i * 3 + 2] = 0.15 + Math.random() * 0.35;
    }
  }
  function stepFx(now, dt) {
    if (emitting > 0) emit(Math.ceil(emitting * dt * 60));
    sparkAlive = 0;
    for (let i = 0; i < SPARK; i++) {
      if (sparkLife[i] <= 0) { sparkPos[i * 3 + 2] = -9; continue; }
      sparkLife[i] -= dt; sparkAlive++;
      sparkVel[i * 3 + 1] -= 0.04 * dt;                                  // a little gravity, so they float down like glitter
      for (let j = 0; j < 3; j++) sparkPos[i * 3 + j] += sparkVel[i * 3 + j] * dt;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    rays.rotation.z += dt * 0.18;
    stepInvite(now);
    halo.scale.setScalar(1 + 0.04 * Math.sin(now / 260));
  }

  // fonts that arrive late (slow network, past ensureFonts' cap): redraw the pages once more
  function redrawPages() {
    for (const p of pages) { p.layout = drawMonthPage(p.canvas, p.month, { doors: p.month === 12, deco }); p.tex.needsUpdate = true; }
    faceCanvas.getContext("2d").drawImage(dec.canvas, dx0, dy0, dw, dh, 0, 0, faceCanvas.width, faceCanvas.height);
    faceTex.needsUpdate = true;
  }
  if (document.fonts && document.fonts.addEventListener) {
    const onFonts = () => redrawPages();
    document.fonts.addEventListener("loadingdone", onFonts);
    setTimeout(() => document.fonts.removeEventListener("loadingdone", onFonts), 15000);
  }

  // snow
  const flakes = low ? 120 : 300;
  const snowGeo = new THREE.BufferGeometry(), sp = new Float32Array(flakes * 3), sv = new Float32Array(flakes);
  for (let i = 0; i < flakes; i++) { sp[i * 3] = (Math.random() - 0.5) * 6; sp[i * 3 + 1] = Math.random() * 4; sp[i * 3 + 2] = (Math.random() - 0.3) * 4; sv[i] = 0.12 + Math.random() * 0.2; }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: snowSprite(), size: 0.045, transparent: true, depthWrite: false, opacity: 0.9, color: "#ffffff" }));
  scene.add(snow);

  // camera framing
  const look = new THREE.Vector3(0, hingeY * 0.52, 0);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let dist = 5;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitH = (hingeY * 1.25) / (2 * vt), fitW = (boardW * 1.24) / (2 * vt * camera.aspect);
    dist = Math.max(fitH, fitW); camera.updateProjectionMatrix();
    // lift the calendar a little in tall screens so the hint underneath never sits on it
    look.y = hingeY * 0.52 - (camera.aspect < 0.8 ? 2 * dist * vt * 0.075 : 0);
  }
  resize();

  let month = 1, flipping = null, last = performance.now(), raf = 0, alive = true;
  const api = {};
  let riffle = 0, kickAt = -1;
  function placeCamera(now = performance.now()) {
    const yaw = pointer.sx * 0.12, pitch = 0.17 + pointer.sy * 0.08;
    cal.rotation.y = pointer.sx * 0.03; cal.rotation.x = -pointer.sy * 0.015;
    let d = dist * (1 - 0.045 * riffle * riffle);                   // ease in closer as the pages speed up
    const since = kickAt < 0 ? 1e9 : (now - kickAt) / 1000;
    const settle = since < 1.2 ? 0.006 * Math.exp(-since * 5) * Math.sin(since * 26) : 0;  // the stop lands, then rests
    // focus: glide in toward the 26th (keeps the parallax, just closer and centred on the door)
    if (focusAnim) { const k = Math.min(1, (now - focusAnim.t0) / focusAnim.ms); focus = focusAnim.from + (focusAnim.to - focusAnim.from) * ease.inOut(k); if (k >= 1) { const r = focusAnim.resolve; focusAnim = null; r(); } }
    const target = look.clone();
    if (focus > 0) {
      const c = new THREE.Vector3(); glow.getWorldPosition(c);
      c.x *= camera.aspect < 1 ? 0.88 : 0.55;                          // lean toward the page's middle (less on narrow screens, so the door stays whole)
      const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // the door fills about a fifth of the height (or a third of a narrow screen's width): the wreath and neighbours stay in view
      const dF = Math.max(doorH / (2 * vt * 0.19), doorW / (2 * vt * camera.aspect * 0.34));
      target.lerp(c, focus); d += (dF - d) * focus;
    }
    camera.position.set(target.x + Math.sin(yaw) * d, target.y + Math.sin(pitch) * d + settle, target.z + Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(target);
  }
  let focus = 0, focusAnim = null;
  let running = true;
  function frame(now) {
    if (!alive) return;
    if (!running) { last = now; raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (flipping) flipping(now);
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
    plane.visible = pages[pages.length - 2].phi > TILT + 0.9;   // door only once November is out of the way
    placeCamera(now);
    if (camOverride) camOverride(now);
    for (let i = 0; i < flakes; i++) {
      sp[i * 3 + 1] -= sv[i] * dt; sp[i * 3] += Math.sin(now / 1000 + i) * 0.02 * dt;
      if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 4;
    }
    snowGeo.attributes.position.needsUpdate = true;
    stepFx(now, dt);
    if (api.onFrame) api.onFrame(now, dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function setPose(p, k, last = false, speed = 0) {
    const opts = { last, speed };
    p.phi = sheetAngle(k, 0, 0, opts); bendPage(p.geom, k, opts);
  }
  const restBack = 2 * Math.PI - TILT;

  Object.defineProperty(api, "month", { get: () => month, enumerable: true });
  Object.defineProperty(api, "distance", { get: () => dist, enumerable: true });
  Object.defineProperty(api, "inviting", { get: () => inviting, enumerable: true });
  Object.defineProperty(api, "focus", { get: () => focus, enumerable: true });
  Object.defineProperty(api, "doorOpen", { get: () => doorOpen, enumerable: true });
  Object.defineProperty(api, "doorVisible", { get: () => plane.visible, enumerable: true });
  api.fx = fx;
  api.fxVariant = look_fx;
  api.deco = !!deco;
  api.backdrop = backdrop.name; api.backdropDark = backdrop.dark;
  Object.defineProperty(api, "pointer", { get: () => ({ x: pointer.x, y: pointer.y }), enumerable: true });
  Object.assign(api, {
    THREE, scene, camera, renderer, top, pages, look, hingeY,
    flipThrough(from, to, { durationMs = 4600 } = {}) {
      const list = pages.filter(p => p.month >= from && p.month < to);
      const plan = flipSchedule(list.length, durationMs);
      const t0 = performance.now();
      return new Promise(resolve => {
        flipping = now => {
          const t = now - t0;
          list.forEach((p, i) => {
            const k = Math.min(1, Math.max(0, (t - plan[i].start) / plan[i].dur));
            setPose(p, k, i === list.length - 1, 1 - plan[i].dur / plan[0].dur);
            if (k >= 1) month = Math.max(month, p.month + 1);
            p.holder.position.z = k > 0.5 ? -GAP * (i + 1) : GAP * (MONTH_ORDER.length - MONTH_ORDER.indexOf(p.month));
          });
          riffle = Math.min(1, t / durationMs);
          if (t >= durationMs) { flipping = null; month = to; kickAt = now; resolve(); }
        };
      });
    },
    skipToDecember() {
      flipping = null;
      pages.forEach((p, i) => { if (p.month < 12) { setPose(p, 1); p.holder.position.z = -GAP * (i + 1); } });
      riffle = 1;
      month = 12;
    },
    resetPages() {
      flipping = null;
      pages.forEach((p, i) => { setPose(p, 0); p.holder.position.z = GAP * (MONTH_ORDER.length - i); });
      riffle = 0; kickAt = -1;
      month = 1;
    },
    calendarScreenRect() {
      scene.updateMatrixWorld(); camera.updateMatrixWorld();
      const box = new THREE.Box3(), r = canvas.getBoundingClientRect();
      boards.forEach(b => box.expandByObject(b));                  // the boards, not the light effects around the door
      let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const v = new THREE.Vector3(x, y, z).project(camera);
        const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { left: x0, right: x1, top: y0, bottom: y1 };
    },
    door26ScreenRect() {
      scene.updateMatrixWorld(); camera.updateMatrixWorld();
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      const r = canvas.getBoundingClientRect();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [cx, cy] of [[0, -0.5], [1, -0.5], [0, 0.5], [1, 0.5]]) {
        const v = new THREE.Vector3(cx * doorW, cy * doorH, 0); hinge.localToWorld(v); v.project(camera);
        const sx = r.left + (v.x + 1) / 2 * w, sy = r.top + (1 - v.y) / 2 * h;
        x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
      }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    },
    hitDoor26(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      if (ray.intersectObjects([doorMesh, glow], false).length) return true;
      const q = api.door26ScreenRect(), pad = 10;                 // forgiving margin for small fingers
      return clientX >= q.x - pad && clientX <= q.x + q.w + pad && clientY >= q.y - pad && clientY <= q.y + q.h + pad;
    },
    openDoor26({ durationMs = 1200 } = {}) {
      doorOpen = true; inviting = false; gold.emissiveIntensity = 0.3;
      const t0 = performance.now(), from = hinge.rotation.y, to = -THREE.MathUtils.degToRad(115);
      return new Promise(resolve => {
        const step = now => {
          const k = Math.min(1, (now - t0) / durationMs), e = ease.inOut(k);
          hinge.rotation.y = from + (to - from) * e;
          warm.intensity = 2.2 * e;
          rays.material.opacity = STYLE.rays * e; halo.material.opacity = STYLE.halo * e;
          emitting = k < 1 ? STYLE.burst : STYLE.stream;                  // a few as it opens, then a gentle stream
          if (k < 1) requestAnimationFrame(step); else resolve();
        };
        requestAnimationFrame(step);
      });
    },
    diveIn({ durationMs = 1300 } = {}) {
      const centre = new THREE.Vector3(); glow.getWorldPosition(centre);
      const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(glow.getWorldQuaternion(new THREE.Quaternion()));
      const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const endDist = Math.min(doorW / (2 * vt * camera.aspect), doorH / (2 * vt)) * 0.96;
      const fromPos = camera.position.clone(), fromLook = look.clone();
      const toPos = centre.clone().addScaledVector(normal, endDist);
      const t0 = performance.now();
      return new Promise(resolve => {
        camOverride = now => {
          const k = Math.min(1, (now - t0) / durationMs), e = ease.inOut(k);
          rays.material.opacity = STYLE.rays * (1 - e * 0.85); halo.material.opacity = STYLE.halo * (1 - e * 0.6);
          camera.position.lerpVectors(fromPos, toPos, e);
          camera.lookAt(new THREE.Vector3().lerpVectors(fromLook, centre, Math.min(1, e * 1.4)));
          if (k >= 1 && !api._dived) { api._dived = true; requestAnimationFrame(() => resolve(api.door26ScreenRect())); }
        };
      });
    },
    /** Glide the camera in toward door 26 (to = 1) or back out (to = 0). */
    focusDoor({ durationMs = 1600, to = 1 } = {}) {
      if (focusAnim) focusAnim.resolve();
      return new Promise(resolve => { focusAnim = { t0: performance.now(), ms: durationMs, from: focus, to, resolve }; });
    },
    /** Make the 26th ask to be tapped (pulsing rings, a door that peeks open). */
    invite(on = true) { if (on && !inviting) inviteT0 = performance.now(); inviting = !!on && !doorOpen; if (!inviting && !doorOpen) { hinge.rotation.y = 0; warm.intensity = 0; gold.emissiveIntensity = 0.3; } },
    setRunning(on) { running = !!on; },
    degrade() {
      // keep text sharp: drop shadows, not resolution (only cap very dense screens)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = false;
      scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
      resize();
    },
    resetDoors() {
      doorOpen = false; hinge.rotation.y = 0; warm.intensity = 0; camOverride = null; api._dived = false;
      inviting = false; focus = 0; if (focusAnim) { const r = focusAnim.resolve; focusAnim = null; r(); }
      rays.material.opacity = 0; halo.material.opacity = 0; emitting = 0; sparkLife.fill(0);
      placeCamera();
    },
    debugBend(index, k) { // dev aid: pose one page at flip progress k
      setPose(pages[index], k);
    },
    setPointer(nx, ny) { pointer.x = Math.max(-1, Math.min(1, nx)); pointer.y = Math.max(-1, Math.min(1, ny)); },
    resize,
    samplePixel(nx, ny) {
      renderer.render(scene, camera);
      const gl = renderer.getContext(), px = new Uint8Array(4);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      gl.readPixels(Math.round(nx * (w - 1)), Math.round((1 - ny) * (h - 1)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [px[0], px[1], px[2]];
    },
    dispose() { alive = false; cancelAnimationFrame(raf); renderer.dispose(); },
  });
  return api;
}
