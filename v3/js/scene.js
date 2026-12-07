import * as THREE from "three";
import { drawMonthPage, PAPER } from "./paper.js";

const PAGE_W = 1, PAGE_H = 1.4;          // calendar page in world units
const TILT = THREE.MathUtils.degToRad(17); // tent half-angle: front board leans back by this
const SEG_X = 12, SEG_Y = 36;
const MONTH_ORDER = [9, 10, 11, 12];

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
  l.addColorStop(0, "#a99f91"); l.addColorStop(0.6, "#c9c1b5"); l.addColorStop(1, "#d6cfc4");
  g.fillStyle = l; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * A page hinged at its top edge (local origin), hanging down along -Y.
 * phi(s) is the direction angle of the page at arc length s: 0 = straight down,
 * π/2 = toward the viewer, π = straight up. A flexible sheet lags at its free end.
 */
function bendPage(geom, phiHinge, lag) {
  const pos = geom.attributes.position;
  const ds = PAGE_H / SEG_Y;
  const col = new Float32Array((SEG_Y + 1) * 2); // y,z per row
  let y = 0, z = 0;
  for (let r = 0; r <= SEG_Y; r++) {
    col[r * 2] = y; col[r * 2 + 1] = z;
    const s = (r + 0.5) * ds, k = Math.pow(s / PAGE_H, 1.35);
    const phi = phiHinge - lag * k;
    y -= Math.cos(phi) * ds; z += Math.sin(phi) * ds;
  }
  for (let i = 0; i < pos.count; i++) {
    const row = Math.round(-geom.userData.rest[i * 3 + 1] / ds);
    pos.setY(i, col[row * 2]); pos.setZ(i, col[row * 2 + 1]);
  }
  pos.needsUpdate = true; geom.computeVertexNormals();
}

function pageGeometry() {
  const g = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y);
  g.translate(0, -PAGE_H / 2, 0);            // hinge at y = 0
  g.userData.rest = Float32Array.from(g.attributes.position.array);
  return g;
}

export async function createScene(canvas, { quality = "high" } = {}) {
  const low = quality === "low";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = backdropTexture();
  scene.fog = new THREE.Fog("#cfc7bb", 7, 16);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);

  // studio: a curved backdrop sweeping into the desk
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: "#d4ccbf", roughness: 1 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  scene.add(new THREE.HemisphereLight("#ffffff", "#d9cfc0", 1.15));
  const key = new THREE.DirectionalLight("#fff6ea", 2.2);
  key.position.set(-2.6, 4.2, 3.4); key.castShadow = !low;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1, near: 1, far: 12 });
  scene.add(key);
  const rim = new THREE.DirectionalLight("#ffe9cf", 0.5); rim.position.set(2.5, 2, -2); scene.add(rim);

  // the desk calendar: two boards forming a tent, pages hung from the top
  const cal = new THREE.Group(); scene.add(cal);
  const clothRed = new THREE.MeshStandardMaterial({ color: "#a3202a", roughness: 0.82, metalness: 0 });
  const boardH = PAGE_H + 0.08, boardW = PAGE_W + 0.08, thick = 0.03;
  const hingeY = Math.cos(TILT) * boardH + 0.005;
  const top = new THREE.Group(); top.position.y = hingeY; cal.add(top);
  for (const side of [1, -1]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, thick), clothRed);
    board.position.set(0, -boardH / 2, -side * thick / 2);
    const pivot = new THREE.Group(); pivot.rotation.x = -side * TILT; pivot.add(board); top.add(pivot);
    board.castShadow = board.receiveShadow = true;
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
  const backMat = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.95, side: THREE.BackSide });
  const pages = MONTH_ORDER.map((m, i) => {
    const c = document.createElement("canvas"); c.width = 1000; c.height = 1400;
    const layout = drawMonthPage(c, m, { doors: m === 12 });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, maxAniso);
    const geom = pageGeometry();
    const front = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.FrontSide }));
    const back = new THREE.Mesh(geom, backMat);
    const holder = new THREE.Group(); holder.add(front, back);
    front.castShadow = !low; front.receiveShadow = true; back.receiveShadow = true;
    holder.position.z = 0.004 * (MONTH_ORDER.length - i); // later months sit behind
    top.add(holder);
    const p = { month: m, geom, holder, canvas: c, tex, layout, phi: TILT };
    bendPage(geom, TILT, 0);
    return p;
  });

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
    const fitH = (hingeY * 1.25) / (2 * vt), fitW = (boardW * 1.45) / (2 * vt * camera.aspect);
    dist = Math.max(fitH, fitW); camera.updateProjectionMatrix();
  }
  resize();

  let month = 9, flipping = null, last = performance.now(), raf = 0, alive = true;
  const api = {};
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (flipping) flipping(now);
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
    const yaw = pointer.sx * 0.05, pitch = 0.17 + pointer.sy * 0.04;
    camera.position.set(Math.sin(yaw) * dist, look.y + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(look);
    for (let i = 0; i < flakes; i++) {
      sp[i * 3 + 1] -= sv[i] * dt; sp[i * 3] += Math.sin(now / 1000 + i) * 0.02 * dt;
      if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 4;
    }
    snowGeo.attributes.position.needsUpdate = true;
    if (api.onFrame) api.onFrame(now, dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function setPage(p, phi, lag) { p.phi = phi; bendPage(p.geom, phi, lag); }
  const restBack = 2 * Math.PI - TILT;

  Object.defineProperty(api, "month", { get: () => month, enumerable: true });
  Object.defineProperty(api, "distance", { get: () => dist, enumerable: true });
  Object.assign(api, {
    THREE, scene, camera, renderer, top, pages, look, hingeY,
    flipThrough(from, to, { durationMs = 6000 } = {}) {
      const list = pages.filter(p => p.month >= from && p.month < to);
      const weights = list.map((_, i) => 1.25 - i * 0.22);           // each flip quicker than the last
      const total = weights.reduce((a, b) => a + b, 0);
      const t0 = performance.now();
      return new Promise(resolve => {
        flipping = now => {
          const T = (now - t0) / durationMs;
          let acc = 0;
          list.forEach((p, i) => {
            const a = acc / total, b = (acc + weights[i]) / total; acc += weights[i];
            const hold = a + (b - a) * 0.45;                              // read the page, then lift it
            const k = Math.min(1, Math.max(0, (T - hold) / (b - hold)));
            const last = i === list.length - 1;
            const e = last ? ease.outBack(k, 1.1) : ease.inOut(k);
            const phi = TILT + (restBack - TILT) * e;
            setPage(p, phi, 0.95 * Math.sin(Math.PI * Math.min(1, k)));
            if (k >= 1) month = Math.max(month, p.month + 1);
            p.holder.position.z = k > 0.5 ? -0.004 * (i + 1) : 0.004 * (MONTH_ORDER.length - MONTH_ORDER.indexOf(p.month));
          });
          if (T >= 1) { flipping = null; month = to; resolve(); }
        };
      });
    },
    skipToDecember() {
      flipping = null;
      pages.forEach((p, i) => { if (p.month < 12) { setPage(p, restBack, 0); p.holder.position.z = -0.004 * (i + 1); } });
      month = 12;
    },
    resetPages() {
      flipping = null;
      pages.forEach((p, i) => { setPage(p, TILT, 0); p.holder.position.z = 0.004 * (MONTH_ORDER.length - i); });
      month = 9;
    },
    debugBend(index, k) { // dev aid: pose one page at flip progress k
      const p = pages[index], e = ease.inOut(k);
      setPage(p, TILT + (restBack - TILT) * e, 0.95 * Math.sin(Math.PI * k));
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
