// The final guide: fills config values, copy, cohort name, one-shot reveals, and the
// reveal through the door frame.

import { TIMETABLE } from "./data.js";

const REVEALS = "[data-ink],[data-rise],[data-rule],[data-fade],[data-tl]";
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
    // a magazine contents page: a big running number, the time in small type, the part of the night in large serif
    const ol = document.createElement("ol"); ol.className = "mz"; ol.setAttribute("data-tl", "");
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    rows.forEach((r, i) => {
      const [from, to] = String(r.time || "").split(/\s*[–-]\s*/);
      const li = el("li", "mz__row"); li.style.setProperty("--i", i);
      const body = el("div", "mz__body"), time = el("p", "mz__time");
      time.append(el("b", null, from || ""));
      if (to) time.append(el("span", null, " – " + to));
      body.append(time, el("strong", "mz__title", r.title || ""));
      li.append(el("span", "mz__no", String(i + 1).padStart(2, "0")), body);
      ol.appendChild(li);
    });
    box.replaceChildren(ol);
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
  const toTop = () => { const html = document.documentElement, b = html.style.scrollBehavior; html.style.scrollBehavior = "auto"; window.scrollTo(0, 0); html.scrollTop = 0; html.style.scrollBehavior = b; };
  function armReveals() {
    if (reduce() || !("IntersectionObserver" in window)) { root.classList.remove("js-motion"); return; }
    root.classList.add("js-motion");
    // every time a page comes into view its text plays in again; it resets once fully out of sight
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) e.target.classList.add("is-in");
      else if (e.boundingClientRect.bottom < 0 || e.boundingClientRect.top > innerHeight) e.target.classList.remove("is-in");
    }), { rootMargin: "0px 0px -10% 0px" });
    root.querySelectorAll(REVEALS).forEach(el => { el.classList.remove("is-in"); io.observe(el); });
  }

  return {
    /** Reveal the guide, opening outward from the door frame rect when given. */
    show(fromRect) {
      root.hidden = false;
      // always open at the cover: jump to the top first, and only then turn snapping on, so the browser
      // (Safari in particular) cannot snap back to the page that was showing last time
      toTop();
      requestAnimationFrame(() => { toTop(); document.documentElement.classList.add("guide-snap"); });
      if (!fromRect || reduce()) { armReveals(); return Promise.resolve(); }
      // hold every entrance in its "before" state while the door frame opens; start them once the page is fully shown
      root.classList.add("js-motion");
      root.querySelectorAll(REVEALS).forEach(el => el.classList.remove("is-in"));
      const W = innerWidth, H = innerHeight;
      const from = `inset(${fromRect.y}px ${W - fromRect.x - fromRect.w}px ${H - fromRect.y - fromRect.h}px ${fromRect.x}px)`;
      root.classList.add("is-opening");
      const anim = root.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 900, easing: "cubic-bezier(.7,0,.2,1)" });
      return anim.finished.catch(() => {}).then(() => { root.classList.remove("is-opening"); toTop(); armReveals(); });
    },
    hide() {
      document.documentElement.classList.remove("guide-snap");   // snapping off first, then back to the top
      toTop();
      root.hidden = true;
      if (io) io.disconnect();
    },
  };
}
