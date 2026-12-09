// v3 flow: loading → flipping → december → opening → guide (or "still" without motion/WebGL).
import { getCohort } from "./calendar.js";
import { DEFAULT_COHORT } from "./data.js";
import { ensureFonts, drawMonthPage } from "./paper.js";
import { initGuide } from "./guide.js";
import { shouldDegrade } from "./perf.js";

const $ = id => document.getElementById(id);
const cfg = window.HRA_CONFIG || {};
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLIP_MS = 5400, FOCUS_MS = 2000, SCENE_TIMEOUT_MS = 5000;
const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error("timed out")), ms))]);

const state = { phase: null };
window.__v3 = state;
function setPhase(p) {
  state.phase = p;
  if (typeof window.__onPhase === "function") window.__onPhase(p);
}

// sample: everything in Pretendard (?font=all)
if (new URLSearchParams(location.search).get("font") === "all") document.documentElement.dataset.font = "all";

const guide = initGuide($("guide"), cfg, getCohort(location.search, location.hash, cfg.cohorts) || getCohort("?g=" + DEFAULT_COHORT, "", cfg.cohorts));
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
  const { createScene } = await withTimeout(import("./scene.js"), SCENE_TIMEOUT_MS);
  const fxParam = new URLSearchParams(location.search).get("fx") || "a";
  const bgParam = new URLSearchParams(location.search).get("bg") || "b";
  const scene = await withTimeout(createScene($("scene"), { quality: pickQuality(), fx: fxParam, bg: bgParam, deco: new URLSearchParams(location.search).get("deco") !== "0" }), SCENE_TIMEOUT_MS);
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
  // mouse: the calendar follows the cursor. finger: dragging turns it, and it eases back on release.
  // (no device tilt — iPhone Safari would ask for motion permission on every visit)
  let drag = null;
  const clamp1 = v => Math.max(-1, Math.min(1, v));
  stage.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") drag = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); return; }
    if (!drag) return;
    const k = 2.6 / Math.min(innerWidth, innerHeight);
    scene.setPointer(clamp1((e.clientX - drag.x) * k), clamp1((e.clientY - drag.y) * k));
  });
  const release = e => { if (e.pointerType !== "mouse") { drag = null; scene.setPointer(0, 0); } };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  let skip = null, hintTimer = 0, opening = false;
  // a hand from the bottom-left points its index finger at the 26th and follows it as the calendar sways
  let anchorRaf = 0;
  function placeHand() {
    const h = $("tapHand"), r = scene.door26ScreenRect();
    h.style.setProperty("--hand", Math.round(Math.max(72, Math.min(130, r.h * 1.25))) + "px");
    h.style.left = (r.x - r.w * 0.12) + "px";                    // fingertip a little off the door's lower-left corner,
    h.style.top = (r.y + r.h * 1.12) + "px";                     // pointing up at it rather than sitting on it
  }
  function anchorHand() {
    if ($("tapHand").hidden) { anchorRaf = 0; return; }
    placeHand();
    anchorRaf = requestAnimationFrame(anchorHand);
  }
  const showHint = () => {
    if (!focused) return;
    placeHand();                                                  // in place before the first frame it is seen
    $("tapHand").hidden = false;
    const h = $("hint"); h.textContent = "26을 눌러 주세요"; h.hidden = false;   // and a small reminder at the bottom centre
    if (!anchorRaf) anchorRaf = requestAnimationFrame(anchorHand);
  };
  const hideHint = () => { $("hint").hidden = true; $("tapHand").hidden = true; };

  async function playFromSeptember() {
    hideHint(); $("skiphint").hidden = true;
    setPhase("flipping");
    const skipped = new Promise(r => { skip = r; });
    const skipHintT = setTimeout(() => { if (state.phase === "flipping") $("skiphint").hidden = false; }, 1600);
    await Promise.race([scene.flipThrough(1, 12, { durationMs: FLIP_MS }), skipped]);
    clearTimeout(skipHintT); skip = null;
    if (state.phase !== "flipping") return;            // left early (e.g. "안내서 열기")
    if (scene.month !== 12) scene.skipToDecember();
    $("skiphint").hidden = true;
    setPhase("december");
    clearTimeout(hintTimer); hintTimer = setTimeout(focusOnDoor, FOCUS_MS);
  }
  // a beat on the whole December page, then glide in to the 26th and invite the tap
  let focused = false;
  async function focusOnDoor() {
    clearTimeout(hintTimer);
    if (state.phase !== "december" || focused || opening) return;
    focused = true;
    await scene.focusDoor({ durationMs: 1600 });
    if (state.phase === "december" && !opening) { scene.invite(true); showHint(); }
  }

  stage.addEventListener("click", async e => {
    if (state.phase === "flipping" && skip) { scene.skipToDecember(); skip(); return; }
    if (state.phase !== "december" || opening) return;
    if (!scene.hitDoor26(e.clientX, e.clientY)) { if (focused) showHint(); else focusOnDoor(); return; }
    opening = true; clearTimeout(hintTimer); hideHint(); scene.invite(false);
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
    clearTimeout(hintTimer); hideHint(); $("skiphint").hidden = true;
    if (skip) skip();
    scene.setRunning(false);
    enterGuide(null);
  });

  $("replay").addEventListener("click", () => {
    scene.resetDoors(); scene.resetPages(); scene.setRunning(true); focused = false; opening = false; clearTimeout(hintTimer);
    enterStage(); window.scrollTo(0, 0);
    playFromSeptember();
  });

  await new Promise(r => setTimeout(r, 500));       // let the studio settle before the first page lifts
  playFromSeptember();
}

if (new URLSearchParams(location.search).get("skip") === "guide") { stage.hidden = true; guide.show(); setPhase("guide"); }
else if (reduce || !hasWebGL()) {
  bindStillTap(); runStill();
}
else run3D().catch(err => { console.error(err); bindStillTap(); runStill(); });
