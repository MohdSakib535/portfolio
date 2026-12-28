/* lamps.js
   The three lamps can be taken by the hand: pull one and let go, and its shadows run away from the others.
   A short press switches it off and on. The round buttons at the edge of the window do the same for the keyboard. */
const Lamps = (() => {
  "use strict";
  if (!GL || !Light) return null;
  const { view, hand, lamps } = Light, { hypot, max, min } = Math, stage = GL.canvas.parentElement, main = document.querySelector("main"), switches = [...document.querySelectorAll("[data-lamp]")];
  const turn = (i, on = !lamps[i].on) => { lamps[i].on = on ? 1 : 0; for (const b of switches) if (+b.dataset.lamp === i) b.setAttribute("aria-pressed", String(!!on)); grips[i].classList.toggle("is-off", !on); api.used = true; if (view.still) Light.next(); };
  // Something to hold over every lamp. On a phone a finger that starts here swings the lamp and does not scroll
  const box = Object.assign(document.createElement("div"), { className: "grips" }), grips = lamps.map((_, i) => {
    const g = Object.assign(document.createElement("div"), { className: "grip" }); let l = null, from = null, far = 0;
    const at = (e) => { const s = Light.place(l), cx = view.w / 2, cy = view.tall * 0.42; return { x: cx + (e.clientX - from.dx - cx) / s.k, y: cy + (e.clientY - from.dy - cy) / s.k + scrollY }; };
    g.addEventListener("pointerdown", (e) => { if (e.button || !Light.at) return; e.preventDefault(); l = Light.at.lamps[i]; const s = Light.place(l); from = { x: e.clientX, y: e.clientY, dx: e.clientX - s.x, dy: e.clientY - s.y, t: performance.now() }; far = 0; g.setPointerCapture(e.pointerId); g.classList.add("is-held"); });
    g.addEventListener("pointermove", (e) => { if (!from) return; far = max(far, hypot(e.clientX - from.x, e.clientY - from.y)); if (far > 5) { l.held = at(e); api.used = true; } });
    const drop = (e) => { if (!from) return; const quick = far <= 5 && performance.now() - from.t < 600; from = null; l.held = null; g.classList.remove("is-held"); if (quick && e.type === "pointerup") turn(i); }; for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) g.addEventListener(type, drop); box.append(g); return g;
  });
  box.setAttribute("aria-hidden", "true"); main.append(box); let shown = false;
  for (const b of switches) { b.setAttribute("aria-pressed", "true"); b.addEventListener("click", () => turn(+b.dataset.lamp)); b.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); if (Light.at) Light.at.lamps[+b.dataset.lamp].vx += d * 420; api.used = true; }); }
  const say = document.querySelector("#lampsay");
  Light.step(() => {
    const h = Light.at, on = !!h?.grab && h.glow > 0.5 && !view.still; if (on !== shown) { shown = on; box.classList.toggle("is-on", on); } if (say && api.used !== api.told) { api.told = api.used; say.classList.add("is-done"); }
    if (on) h.lamps.forEach((l, i) => { const s = Light.place(l); grips[i].style.transform = `translate(${s.x}px,${s.y + scrollY}px) translate(-50%,-50%) scale(${s.k})`; });
    if (hand.on && !h?.lamps.some((l) => l.held) && !view.light) { const v = hypot(hand.vx, hand.vy); if (v > 2) Light.push(hand.x, hand.at, min(26, max(-26, hand.vx)) * 1.5, min(26, max(-26, hand.vy)) * 1.5, 120); }   // a quick mouse makes a little wind
  });
  const api = { turn, used: false, told: false, grips }; return api;
})();
