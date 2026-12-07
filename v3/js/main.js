// v3 flow: loading → flipping → december → opening → guide (or "still" without motion/WebGL).
import { getCohort } from "./calendar.js";
import { ensureFonts, drawMonthPage } from "./paper.js";
import { initGuide } from "./guide.js";
import { shouldDegrade } from "./perf.js";
import { tiltToPointer } from "./input.js";

const $ = id => document.getElementById(id);
const cfg = window.HRA_CONFIG || {};
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLIP_MS = 5400, HINT_MS = 6000, SCENE_TIMEOUT_MS = 5000;
const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error("timed out")), ms))]);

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
  $("openGuide").addEventListener("click", e => { e.stopPropagation(); if (state.phase === "still") enterGuide(null); });
  $("replay").addEventListener("click", () => { if (state.phase === "guide") { $("hint").hidden = true; runStill(); } });
}

/* ── 3D path ── */
async function run3D() {
  enterStage();
  setPhase("loading");
  progress(0.15);
  await ensureFonts(3000);
  progress(0.5);
  // a CDN that hangs must not leave the bar stuck: fall back to the still page
  const { createScene, requestTiltOnce } = await withTimeout(import("./scene.js"), SCENE_TIMEOUT_MS);
  const fxParam = new URLSearchParams(location.search).get("fx") || "a";
  const bgParam = new URLSearchParams(location.search).get("bg") || "a";
  const scene = await withTimeout(createScene($("scene"), { quality: pickQuality(), fx: fxParam, bg: bgParam }), SCENE_TIMEOUT_MS);
  document.body.classList.toggle("bg-dark", !!scene.backdropDark);
  window.__scene = scene;
  progress(1);
  setTimeout(() => $("loading").classList.add("is-done"), 300);

  // slow device: lower quality once, after the first 30 frames
  const times = []; let decided = false;
  scene.onFrame = (now, dt) => {
    if (decided) return;
    times.push(dt * 1000);
    const verdict = shouldDegrade(times);
    if (verdict !== null) { decided = true; if (verdict) scene.degrade(); }
  };

  addEventListener("resize", () => scene.resize());
  stage.addEventListener("pointermove", e => scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1));
  // tilt: Android and desktop report it straight away; iOS asks once, inside the first tap
  const tiltBase = {};
  function onTilt(e) { const p = tiltToPointer(e, tiltBase); scene.setPointer(p.x, p.y); }
  let tiltAsked = false;
  function askTiltOnce() {
    if (tiltAsked) return; tiltAsked = true;
    requestTiltOnce().then(r => { if (r === "granted") addEventListener("deviceorientation", onTilt); });
  }
  // only iOS gates tilt behind a tap; Chrome also has requestPermission but grants it without asking
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const D = window.DeviceOrientationEvent;
  const tiltNeedsTap = !!(D && typeof D.requestPermission === "function" && isIOS);
  if (D && !tiltNeedsTap) { tiltAsked = true; addEventListener("deviceorientation", onTilt); }

  let skip = null, hintTimer = 0, opening = false;
  const showHint = () => { $("hint").textContent = "26을 눌러 주세요"; $("hint").hidden = false; };

  async function playFromSeptember() {
    $("hint").hidden = true; $("skiphint").hidden = true;
    setPhase("flipping");
    const skipped = new Promise(r => { skip = r; });
    const skipHintT = setTimeout(() => { if (state.phase === "flipping") $("skiphint").hidden = false; }, 1600);
    await Promise.race([scene.flipThrough(1, 12, { durationMs: FLIP_MS }), skipped]);
    clearTimeout(skipHintT); skip = null;
    if (state.phase !== "flipping") return;            // left early (e.g. "안내서 열기")
    if (scene.month !== 12) scene.skipToDecember();
    $("skiphint").hidden = true;
    setPhase("december");
    clearTimeout(hintTimer); hintTimer = setTimeout(() => { if (state.phase === "december") showHint(); }, HINT_MS);
  }

  stage.addEventListener("click", async e => {
    askTiltOnce();                                          // must run synchronously inside the tap
    if (state.phase === "flipping" && skip) { scene.skipToDecember(); skip(); return; }
    if (state.phase !== "december" || opening) return;
    if (!scene.hitDoor26(e.clientX, e.clientY)) { showHint(); return; }
    opening = true; clearTimeout(hintTimer); $("hint").hidden = true;
    setPhase("opening");
    await scene.openDoor26({ durationMs: 1100 });
    if (scene.fxVariant === "b") {
      // B: no dive — the guide unfolds straight out of the open door
      await new Promise(r => setTimeout(r, 250));
      const shown = enterGuide(scene.door26ScreenRect());
      await shown; scene.setRunning(false);
    } else {
      const rect = await scene.diveIn({ durationMs: 1200 });
      const flash = $("flash"); flash.classList.toggle("flash--gold", scene.fxVariant === "c"); flash.classList.add("is-on");
      await new Promise(r => setTimeout(r, 260));
      scene.setRunning(false);
      const shown = enterGuide(rect);
      flash.classList.remove("is-on");
      await shown;
    }
    opening = false;
  });

  $("openGuide").addEventListener("click", e => {
    e.stopPropagation();
    if (state.phase === "guide" || opening) return;
    clearTimeout(hintTimer); $("hint").hidden = true; $("skiphint").hidden = true;
    if (skip) skip();
    scene.setRunning(false);
    enterGuide(null);
  });

  $("replay").addEventListener("click", () => {
    scene.resetDoors(); scene.resetPages(); scene.setRunning(true);
    enterStage(); window.scrollTo(0, 0);
    playFromSeptember();
  });

  if (tiltNeedsTap) {
    setPhase("ready");
    const start = $("start"); start.hidden = false;
    start.addEventListener("click", e => {
      e.stopPropagation(); askTiltOnce();              // inside the tap, as iOS requires
      start.hidden = true; playFromSeptember();
    }, { once: true });
  } else {
    await new Promise(r => setTimeout(r, 500));     // let the studio settle before the first page lifts
    playFromSeptember();
  }
}

if (new URLSearchParams(location.search).get("skip") === "guide") { stage.hidden = true; guide.show(); setPhase("guide"); }
else if (reduce || !hasWebGL()) {
  bindStillTap(); runStill();
}
else run3D().catch(err => { console.error(err); bindStillTap(); runStill(); });
