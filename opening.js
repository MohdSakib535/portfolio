/* opening.js
   The first screen: the name, written by the shadows of a few hundred parts. */
const Opening = (() => {
  "use strict";
  if (!GL || !Light || !Parts) return null;
  const { view, hand } = Light, { min, max, exp } = Math, name = document.getElementById("name"), first = document.getElementById("top"), say = first?.querySelector(".first__say") || first; if (!name) return null;
  let rows = [], ready = false, font = "", t = -1, seen = false;

  // The same places for the lamps and the letters, whatever the size of the window. On a narrow one every word has its own
  // line, and both share the room that is left above the words: that depends on the phone and on how much is written there
  const words = () => name.textContent.trim().replace(/\s+/g, " ").toUpperCase(), above = () => say.getBoundingClientRect().top + scrollY;
  const upright = matchMedia("(max-width: 759px), (max-aspect-ratio: 7/8)"), lying = matchMedia("(max-height: 520px) and (min-width: 560px)");   // the same as in index.css
  function plan() {
    const w = view.w, h = view.tall, low = above(), narrow = upright.matches && !lying.matches;
    if (narrow) { const n = words().split(" ").length, z = min(h * 0.5, max(420, w * 0.62)), cy = h * 0.42, lamp = low - 50, top = min(44, lamp * 0.12), room = lamp - 50 - top; return { narrow, x: w / 2, y: top + room / 2, home: { x: w * 0.70, y: cy + (lamp - cy) * (1 - z / 2200), z }, side: max(16, w * 0.05), row: min(h * 0.2, room / (n * 1.1 - 0.1)) }; }
    return lying.matches ? { narrow, x: w / 2, y: low / 2 + 2, home: { x: w * 0.735, y: h * 0.62, z: h * 0.72 }, side: max(28, w * 0.045), row: min(h * 0.34, low - 32) } : { narrow, x: w / 2, y: h * 0.335, home: { x: w * 0.735, y: h * 0.655, z: h * 0.66 }, side: max(28, w * 0.045), row: h * 0.36 };
  }
  function lay() {
    if (!view.w) return; const p = plan(), all_ = words(), list = p.narrow ? all_.split(" ") : [all_]; font = getComputedStyle(name).fontFamily; const key = `${p.narrow}|${all_}|${font}`;
    if (key !== lay.key) { lay.key = key; for (const r of rows) r.cloud.drop(); rows = list.map((word) => Parts.word(word, font, p.narrow || view.light ? 210 : 620)); }
    const wide = view.w - p.side * 2; for (const r of rows) r.cloud.scale = min(wide / r.wide, p.row / r.tall); const all = rows.reduce((s, r) => s + r.tall * r.cloud.scale, 0) + (rows.length - 1) * p.row * 0.10; let y = p.y - all / 2;
    for (const r of rows) { const h = r.tall * r.cloud.scale; Object.assign(r.cloud, { x: p.x, y: y + h / 2, fringe: p.narrow ? 2.3 : 3.2 }); r.cloud.home = { x: p.home.x - p.x, y: p.home.y - (y + h / 2), z: p.home.z }; y += h + p.row * 0.10; }
  }
  document.fonts.ready.then(() => Promise.all(["Anybody", "Anybody Tall"].map((f) => document.fonts.load(`900 100px "${f}"`, name.textContent).catch(() => {})))).then(() => { ready = true; lay(); Light.next(); });
  Light.sizes.push(() => {
    if (ready) lay(); const p = plan(), k = 2200 / (2200 - p.home.z), gap = wide(), from = (v, c) => c + (v - c) * k, set = (n, v) => first.style.setProperty(n, `${Math.round(v)}px`);
    set("--above", above()); if (!p.narrow) { set("--hint-x", from(p.home.x + gap * 0.1, view.w / 2)); set("--hint-y", from(p.home.y + gap * 0.3 + min(26, 15 + view.w * 0.009), view.tall * 0.42) + 10); }   // the hint stands below the lamps
  }); Light.watched.push(say);
  function wide() { return min(62, 30 + view.w * 0.022); }   // how far apart the lamps hang
  const stay = Light.halt(first, () => { const p = plan(); return { x: p.home.x, y: p.home.y, z: p.home.z, ax: p.narrow ? p.x : p.x + view.w * 0.085, ay: p.narrow ? p.y * 0.42 : view.tall * 0.02, wide: p.narrow ? 0.76 : 0.84, power: p.narrow ? 1.5 : 1.75, fan: p.narrow ? 60 : view.w * 0.21, gap: wide(), swing: seen ? 90 : p.narrow ? 150 : 270, door: p.narrow || lying.matches ? [-1e5, -1e5, 1e5, say.getBoundingClientRect().top + scrollY - 2] : null, soft: 90 }; }, { grab: true, lit: name, enter() { if (t < 0) t = 0; seen = true; } });

  // At first the parts burst out of the lamp. A hand on the wall scares the ones that stand for this place away, and the light comes through
  let hole = 0, hx = 0, hy = 0;
  Light.step((dt) => {
    if (!rows.length) return; if (t < 0 && stay.awake) t = 0; if (t >= 0 && t < 9) t += dt; const there = view.still || scrollY > view.tall ? 1 : 1 - (1 - min(1, max(0, t) / 2.1)) ** 2.4, p = rows[0].cloud, last = rows[rows.length - 1].cloud, x = hand.x, y = hand.at + scrollY, left = p.x - p.w * p.scale / 2, r = view.light ? 46 : 78;
    const on = hand.on && !view.still && t > 2 && y > p.y - p.h * p.scale / 2 - 20 && y < last.y + last.h * last.scale / 2 + 20 && x > left - 20 && x < view.w - left + 20; hole += ((on ? 1 : 0) - hole) * (1 - exp(-dt * (on ? 9 : 3.2))); if (on) { const k = hole < 0.1 ? 1 : 1 - exp(-dt * 14); hx += (x - hx) * k; hy += (y - hy) * k; }
    for (const { cloud: c } of rows) { c.there = there; c.poke = [hx, hy - view.cam, hole < 0.01 ? 0 : hole, r]; c.hole = [hx, hy - view.cam, hole < 0.01 ? 0 : hole, r * 1.15]; }
  });
  Light.cast((b, i) => { if (b.halt === stay) for (const r of rows) r.cloud.cast(b, i); }); Light.add("air", () => { if (stay.base) for (const r of rows) r.cloud.draw(stay.base); });
  return { get rows() { return rows; }, again() { t = 0; } };
})();
