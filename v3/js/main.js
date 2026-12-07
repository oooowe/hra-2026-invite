// v3 flow: loading → flipping → december → opening → guide (or "still" without motion/WebGL).
import { getCohort } from "./calendar.js";
import { ensureFonts, drawMonthPage } from "./paper.js";
import { initGuide } from "./guide.js";

const $ = id => document.getElementById(id);
const cfg = window.HRA_CONFIG || {};
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLIP_MS = 7600, HINT_MS = 6000;

const state = { phase: null };
window.__v3 = state;
function setPhase(p) {
  state.phase = p;
  if (typeof window.__onPhase === "function") window.__onPhase(p);
}

const guide = initGuide($("guide"), cfg, getCohort(location.search, location.hash, cfg.cohorts));
const stage = $("stage");

function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
function pickQuality() {
  const cores = navigator.hardwareConcurrency || 4, dpr = window.devicePixelRatio || 1;
  return cores <= 4 && dpr >= 3 ? "low" : "high";
}
function progress(v) { $("loadingBar").style.transform = `scaleX(${v})`; }

function enterStage() { document.body.classList.add("in-stage"); stage.hidden = false; guide.hide(); }
async function enterGuide(fromRect) {
  setPhase("guide");
  document.body.classList.remove("in-stage");
  await guide.show(fromRect);
  if (state.phase === "guide") stage.hidden = true;   // replay may have started meanwhile
}

/* ── still path: reduced motion or no WebGL ── */
async function runStill() {
  enterStage();
  await ensureFonts(3000);
  const c = $("still"), dpr = Math.min(2, window.devicePixelRatio || 1);
  const page = document.createElement("canvas"); page.width = 1000; page.height = 1400;
  drawMonthPage(page, 12, { doors: true });
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d");
  g.fillStyle = "#d3ccc1"; g.fillRect(0, 0, c.width, c.height);
  const s = Math.min(c.width * 0.86 / 1000, c.height * 0.8 / 1400);
  g.drawImage(page, (c.width - 1000 * s) / 2, (c.height - 1400 * s) / 2, 1000 * s, 1400 * s);
  $("scene").hidden = true; c.hidden = false;
  $("loading").classList.add("is-done");
  $("hint").textContent = "화면을 누르면 안내서가 열려요"; $("hint").hidden = false;
  setPhase("still");
}
let stillTapBound = false;
function bindStillTap() {
  if (stillTapBound) return; stillTapBound = true;
  stage.addEventListener("click", () => { if (state.phase === "still") enterGuide(null); });
}

/* ── 3D path ── */
async function run3D() {
  enterStage();
  setPhase("loading");
  progress(0.15);
  await ensureFonts(3000);
  progress(0.5);
  const { createScene, requestTiltOnce } = await import("./scene.js");
  const scene = await createScene($("scene"), { quality: pickQuality() });
  window.__scene = scene;
  progress(1);
  setTimeout(() => $("loading").classList.add("is-done"), 300);

  // slow device: lower quality once, after the first 30 frames
  let frames = 0, t0 = 0, degraded = false;
  scene.onFrame = now => {
    if (degraded) return;
    if (frames === 0) t0 = now;
    if (++frames === 31) { degraded = true; if ((now - t0) / 30 > 24) scene.degrade(); }
  };

  addEventListener("resize", () => scene.resize());
  stage.addEventListener("pointermove", e => scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1));
  function onTilt(e) { if (e.gamma != null) scene.setPointer(e.gamma / 25, (e.beta - 45) / 25); }

  let skip = null, hintTimer = 0, opening = false;
  const showHint = () => { $("hint").textContent = "26을 눌러 주세요"; $("hint").hidden = false; };

  async function playFromSeptember() {
    $("hint").hidden = true; $("skiphint").hidden = true;
    setPhase("flipping");
    const skipped = new Promise(r => { skip = r; });
    const skipHintT = setTimeout(() => { if (state.phase === "flipping") $("skiphint").hidden = false; }, 1600);
    await Promise.race([scene.flipThrough(9, 12, { durationMs: FLIP_MS }), skipped]);
    clearTimeout(skipHintT); skip = null;
    if (scene.month !== 12) scene.skipToDecember();
    $("skiphint").hidden = true;
    setPhase("december");
    clearTimeout(hintTimer); hintTimer = setTimeout(() => { if (state.phase === "december") showHint(); }, HINT_MS);
  }

  stage.addEventListener("click", async e => {
    if (state.phase === "flipping" && skip) { scene.skipToDecember(); skip(); return; }
    if (state.phase !== "december" || opening) return;
    if (!scene.hitDoor26(e.clientX, e.clientY)) { showHint(); return; }
    opening = true; clearTimeout(hintTimer); $("hint").hidden = true;
    setPhase("opening");
    requestTiltOnce().then(r => { if (r === "granted") addEventListener("deviceorientation", onTilt); });
    await scene.openDoor26({ durationMs: 1100 });
    const rect = await scene.diveIn({ durationMs: 1200 });
    scene.setRunning(false);
    await enterGuide(rect);
    opening = false;
  });

  $("replay").addEventListener("click", () => {
    scene.resetDoors(); scene.resetPages(); scene.setRunning(true);
    enterStage(); window.scrollTo(0, 0);
    playFromSeptember();
  });

  await new Promise(r => setTimeout(r, 500));     // let the studio settle before the first page lifts
  playFromSeptember();
}

if (new URLSearchParams(location.search).get("skip") === "guide") { stage.hidden = true; guide.show(); setPhase("guide"); }
else if (reduce || !hasWebGL()) {
  bindStillTap(); runStill();
  $("replay").addEventListener("click", () => { $("hint").hidden = true; runStill(); });
}
else run3D().catch(err => { console.error(err); bindStillTap(); runStill(); });
