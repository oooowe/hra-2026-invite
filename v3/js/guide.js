// The final guide: fills config values, copy, cohort name, one-shot reveals, and the
// reveal through the door frame.

import { TIMETABLE } from "./data.js";

const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("is-on");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("is-on"), 1800);
}

function copyText(text) {
  const done = () => toast("계좌번호를 복사했어요");
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { /* ignore */ }
    ta.remove(); toast(ok ? "계좌번호를 복사했어요" : text);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

export function initGuide(root, cfg = {}, cohort = null) {
  const who = cohort ? "HRA " + cohort.label : "HRA";
  root.querySelectorAll("[data-who]").forEach(el => { el.textContent = who; });

  const box = root.querySelector("#timetable");
  const rows = TIMETABLE.length ? TIMETABLE : (Array.isArray(cfg.timetable) ? cfg.timetable : []);
  if (rows.length) {
    const ul = document.createElement("ul"); ul.className = "tt";
    rows.forEach((r, i) => {
      const li = document.createElement("li"), t = document.createElement("time"), s = document.createElement("span");
      li.setAttribute("data-fade", ""); li.style.setProperty("--d", (0.15 + i * 0.12).toFixed(2) + "s");   // rows arrive one after another
      t.textContent = r.time || ""; s.textContent = r.title || "";
      li.append(t, s); ul.appendChild(li);
    });
    box.replaceChildren(ul);
  } else {
    const p = document.createElement("p"); p.className = "tt-empty"; p.textContent = "세부 순서는 곧 안내드릴게요.";
    box.replaceChildren(p);
  }

  const a = cfg.account || {};
  if (a.bank) root.querySelector("#acctBank").textContent = a.bank;
  if (a.number) root.querySelector("#acctNum").textContent = a.number;
  if (a.holder) root.querySelector("#acctHolder").textContent = "예금주 " + a.holder;
  root.querySelector("#copyBtn").addEventListener("click", () => copyText(root.querySelector("#acctNum").textContent.replace(/\D/g, "")));

  let io = null;
  function armReveals() {
    if (reduce() || !("IntersectionObserver" in window)) { root.classList.remove("js-motion"); return; }
    root.classList.add("js-motion");
    // every time a page comes into view its text plays in again; it resets once fully out of sight
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) e.target.classList.add("is-in");
      else if (e.boundingClientRect.bottom < 0 || e.boundingClientRect.top > innerHeight) e.target.classList.remove("is-in");
    }), { rootMargin: "0px 0px -10% 0px" });
    root.querySelectorAll("[data-ink],[data-rise],[data-rule],[data-fade]").forEach(el => { el.classList.remove("is-in"); io.observe(el); });
  }

  return {
    /** Reveal the guide, opening outward from the door frame rect when given. */
    show(fromRect) {
      root.hidden = false;
      document.documentElement.classList.add("guide-snap");
      window.scrollTo(0, 0);
      if (!fromRect || reduce()) { armReveals(); return Promise.resolve(); }
      // hold every entrance in its "before" state while the door frame opens; start them once the page is fully shown
      root.classList.add("js-motion");
      root.querySelectorAll("[data-ink],[data-rise],[data-rule],[data-fade]").forEach(el => el.classList.remove("is-in"));
      const W = innerWidth, H = innerHeight;
      const from = `inset(${fromRect.y}px ${W - fromRect.x - fromRect.w}px ${H - fromRect.y - fromRect.h}px ${fromRect.x}px)`;
      root.classList.add("is-opening");
      const anim = root.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 900, easing: "cubic-bezier(.7,0,.2,1)" });
      return anim.finished.catch(() => {}).then(() => { root.classList.remove("is-opening"); armReveals(); });
    },
    hide() {
      root.hidden = true;
      document.documentElement.classList.remove("guide-snap");
      if (io) io.disconnect();
    },
  };
}
