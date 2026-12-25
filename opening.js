/* opening.js
   The first screen. The name comes up from below, one letter after the other, and floats. Press a letter
   and it goes under; let go and it jumps. */
const Opening = (() => {
  "use strict";
  if (!GL || !Ice || !Life) return null;
  const { view, hand } = Sea, { min, max, abs, floor, random } = Math, name = document.getElementById("name"), root = document.documentElement; if (!name) return null;
  const sun = new Float32Array([0.62, -0.42, 0.55, 0]), deep = new Float32Array(4), glow = new Float32Array(4); let font = "", rows = [], up = false, start = 0, letters = [];

  function lay() {   // one row where there is room, one word under the other on a phone
    const s = getComputedStyle(root); font = `900 %px ${getComputedStyle(name).fontFamily}`; deep.set([...Sea.rgb(s.getPropertyValue("--ice-deep")), 1]); glow.set([...Sea.rgb(s.getPropertyValue("--ice-glow")), 1]); Life.paint.set([...Sea.rgb(s.getPropertyValue("--fish-1")), 1, ...Sea.rgb(s.getPropertyValue("--fish-2")), 1]);
    const words = name.textContent.trim().replace(/\s+/g, " ").toUpperCase(), side = max(18, view.w * 0.042), wide = view.w - side * 2, narrow = view.w < 760, list = narrow ? words.split(" ") : [words], tall = narrow ? view.tall * 0.19 : view.tall * 0.37; rows = list.map((word) => ({ word, x: side, w: wide, h: min(tall, narrow ? 190 : 420), y: 0 }));
    letters = Ice.set(rows, font); place(narrow);
  }
  function place(narrow) {   // how much of a letter stands out of the water
    let at = 0, down = 0; for (const [i, row] of rows.entries()) { const n = [...row.word].filter((c) => c !== " ").length, mine = letters.slice(at, at + n), h = mine[0]?.h || 0; if (!i) down = h * (narrow ? 0.08 : 0.13); else down += h * 0.5; for (const l of mine) l.rest = down; down += h * 0.5 + (narrow ? h * 0.13 : 0); at += n; } name.style.height = `${max(0, down + Sea.surface)}px`;
  }

  /* ---------- in the hand ---------- */

  let held = null; const under = (x, y) => letters.find((l) => abs(x - l.x) < l.w / 2 + 6 && abs(y + scrollY - (Sea.surface + l.rest + l.y)) < l.h / 2 + 6);
  function take(e) { if (e.button || e.target.closest?.("a, button, input, textarea, select, label")) return; const l = under(e.clientX, e.clientY); if (!l || view.still) return; held = l; l.grab = e.clientY - l.y; l.held = { y: l.y + 34, x: (e.clientX - l.x) * 0.5 }; if (e.pointerType === "mouse") e.preventDefault(); root.classList.add("is-holding"); }
  // A finger may only want to scroll: a letter is taken if it stays, and a tap gives it a push
  let soon = 0; addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") take(e); else soon = setTimeout(take, 140, e); }); for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => clearTimeout(soon)); Sea.tap((e) => { const l = e.pointerType !== "mouse" && !view.still && under(e.clientX, e.clientY); if (l) l.vy += 640; }); addEventListener("pointermove", (e) => { if (!held) { if (e.pointerType === "mouse") name.style.cursor = ""; return; } held.held.y = max(-120, min(view.tall * 0.4, e.clientY - held.grab + 34)); }, { passive: true });
  for (const type of ["pointerup", "pointercancel", "blur"]) addEventListener(type, () => { if (!held) return; held.held = null; held = null; root.classList.remove("is-holding"); });
  addEventListener("pointermove", (e) => { root.classList.toggle("is-over", e.pointerType === "mouse" && !!under(e.clientX, e.clientY) && e.target.closest?.(".first, .sea") != null); }, { passive: true });

  /* ---------- every step ---------- */

  // The letters are cut once the typeface is there. If it does not come, the next best one is used
  GL.onleave(() => { name.style.height = ""; root.classList.remove("is-over", "is-holding"); });
  let cutting = false; Sea.sizes.push(() => { if (cutting) lay(); });
  const family = getComputedStyle(name).fontFamily.split(",")[0]; Promise.race([document.fonts?.load(`900 100px ${family}`, name.textContent) ?? 0, new Promise((r) => setTimeout(r, 1800))]).catch(() => {}).then(() => { cutting = true; if (view.w) { lay(); Sea.next(); } });
  Sea.step((dt) => {
    if (!letters.length || !Ice.ready()) return; const top = Sea.surface - view.cam; if (top < -view.h) return;
    if (!up) { up = true; start = view.time; for (const l of letters) { l.y = view.still ? 0 : view.tall * 0.75 + random() * 90; l.vy = 0; } } const t = view.time - start;
    if (view.still) { Ice.float(dt, () => 0, () => {}, true); return; }
    for (const l of letters) if (!l.free) { if (t > 0.15 + l.late) l.free = true; else { l.vy = 0; l.y = view.tall * 0.75; } } const go = letters.filter((l) => l.free), was = go.map((l) => l.y); let left = dt; while (left > 0.0001) { const h = min(left, 1 / 120); Ice.float(h, (x) => Sea.at(x), Sea.push, false, go); left -= h; }
    go.forEach((l, i) => { const line = -l.rest + l.h / 2, a = was[i], v = l.vy, look = hand.on ? max(-0.16, min(0.16, (hand.x - l.x) / view.w * 0.3)) : 0; l.look += (look - l.look) * min(1, dt * 5); if (a > line && l.y <= line && v < -200) { splash(l, 1); } else if (abs(v) > 330 && random() < 0.5) splash(l, 0.25); if (v > 240 && random() < 0.5) Life.burst(l.x, Sea.surface + l.rest + l.h * 0.4 + l.y, 1, l.w * 0.4); });
  });
  function splash(l, k) { const y = Sea.surface + Sea.at(l.x); for (const s of [-1, 1]) Life.drop(l.x + s * l.w * 0.5, y, floor(9 * k + 1), min(520, abs(l.vy) * 0.62)); Sea.push(l.x, min(600, abs(l.vy)) * -0.7 * k, l.w * 0.7); if (k === 1) Life.burst(l.x, y + l.h * 0.7, 6, l.w * 0.5); }
  Sea.add("mid", (b, behind) => Ice.draw(behind, { ...b, sun, deep, glow }, Sea.surface - view.cam));
  return { get letters() { return letters; }, lay };
})();
