/* guest.js
   The last wall belongs to the visitor: whoever types a name into the form can read it here, written by the shadows
   of parts, letter by letter. When the message goes out there is a flash, and the name stays on the dark wall for a while. */
const Guest = (() => {
  "use strict";
  if (!GL || !Light || !Parts) return null;
  const { $ } = Page, { view, clamp } = Light, { min, max, exp } = Math, box = $("#guest"), field = $("#name_"); if (!box || !field) return null;
  const EMPTY = box.dataset.say || "Your name", pen = document.createElement("canvas").getContext("2d"), family = getComputedStyle(document.documentElement).getPropertyValue("--show"); let area = null, letters = [], ready = false, shown = "", thanks = 0, late = -1;
  // What the eye takes for one letter: in Hindi that can be several signs
  const signs = window.Intl?.Segmenter ? new Intl.Segmenter() : null, split = (s) => (signs ? [...signs.segment(s)].map((g) => g.segment) : [...s]), long = (s) => split(s).length > 13;
  const wish = () => { const s = field.value.trim().replace(/\s+/g, " "); if (!s) return EMPTY; if (!long(s)) return s; const w = s.split(" "), end = w[w.length - 1]; return w.length > 1 && !long(w[0]) && !long(end) && view.w < 760 ? `${w[0]} ${end}` : split(w[0]).slice(0, 13).join(""); };
  function set(word) {
    if (!ready || !area) return; const whole = word.toUpperCase(); word = split(whole); const old = letters.filter((l) => !l.gone), list = []; let i = 0; if (whole !== shown) { while (i < old.length && i < word.length && old[i].ch === word[i]) list.push(old[i++]); for (const l of old.slice(i)) l.gone = true; for (const ch of word.slice(i)) { const l = { ch, there: 0, x: null, late: (list.length - i) * 0.045 }; if (ch !== " ") Object.assign(l, stock.get(ch)?.pop() || form(ch)); letters.push(l); list.push(l); } shown = whole; } else list.push(...old);
    // side by side, as large as there is room. Two words may stand one below the other, if they get larger that way
    pen.font = `900 200px ${family}`; const up = pen.measureText("H").actualBoundingBoxAscent || 140, k = 190 / up, wide = (w) => pen.measureText([].concat(w).join("")).width * k, bare = (w) => (w[w.length - 1] === " " ? w.slice(0, -1) : w), fit = (rows) => min(area.w * 0.96 / max(...rows.map(wide), 1), area.h * 0.72 / (190 * rows.length + 34 * (rows.length - 1))), cut = word.indexOf(" "), two = cut > 0 ? [word.slice(0, cut + 1), word.slice(cut + 1)] : null, rows = two && fit(two) > fit([word]) * 1.12 ? two : [word], s = fit(rows); let n = 0;
    rows.forEach((w, r) => { const y = (r - (rows.length - 1) / 2) * 224 * s, left = area.x + (area.w - wide(bare(w)) * s) / 2; for (let i = 0; i < w.length; i++) { const l = list[n++]; if (!l) continue; l.to = left + (wide(w.slice(0, i)) + wide(l.ch) / 2) * s; l.up = y; l.scale = s; if (l.x == null) l.x = l.to; } });
  }
  const form = (ch) => Parts.word(ch, family, view.light ? 34 : 74), stock = new Map();   // letters that were made while there was nothing else to do
  const home = () => (view.w < 821 ? { x: view.w * 0.76, y: area.y + area.h * 0.90, z: 330 } : { x: area.x + area.w * 0.80, y: area.y + area.h * 0.84, z: 480 });
  Light.sizes.push(() => { const r = box.getBoundingClientRect(); area = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; if (ready) { set(thanks > 0 ? shown : wish()); for (const l of letters) l.x = l.to ?? l.x; } });
  document.fonts.load('900 100px "Anybody"').catch(() => {}).then(() => { ready = true; Light.later(...split(wish().toUpperCase()).filter((ch) => ch !== " ").map((ch) => () => { if (!shown) stock.set(ch, [...(stock.get(ch) || []), form(ch)]); })); });
  field.addEventListener("input", () => { thanks = 0; late = -1; set(wish()); if (view.still) Light.next(); });
  const stay = Light.halt(box.parentElement, () => { const h = home(); return { ...h, ax: area.x + area.w / 2, ay: area.y + area.h * (view.w < 821 ? 0.14 : -0.04), wide: view.w < 821 ? 0.63 : 0.84, power: 1.6, fan: view.w < 821 ? 40 : view.w * 0.16, gap: min(50, 26 + view.w * 0.016), swing: 90, cord: view.w < 821 ? 200 : 0, door: Light.door(box, [$("#write"), $(".services"), $("#contact .head")]), soft: view.w < 821 ? 60 : 110 }; }, { grab: true, lit: box });
  Light.step((dt) => {
    if (!area || !ready || area.y > view.cam + view.h + 300 || area.y + area.h < view.cam - 300) return; if (!shown) set(wish()); if (late >= 0 && (late -= dt) < 0) set("Thank you"); if (thanks > 0 && (thanks -= dt) <= 0) set(wish()); const h = home();
    for (const l of letters) { l.late = max(0, (l.late || 0) - dt); l.there = view.still ? (l.gone ? 0 : 1) : clamp(l.there + (l.gone ? -dt / 0.22 : l.late > 0 ? 0 : dt / 0.85), 0, 1); if (l.to != null) l.x += (l.to - l.x) * (view.still ? 1 : 1 - exp(-dt * 12)); const c = l.cloud; if (!c) continue; Object.assign(c, { x: l.x, y: area.y + area.h * 0.44 + (l.up || 0), scale: l.scale, there: l.gone ? l.there : 1 - (1 - l.there) ** 2, fringe: view.w < 760 ? 2 : 2.8, whole: l.gone ? l.there : 1 }); c.home = { x: h.x - c.x, y: h.y - c.y, z: h.z }; }
    letters = letters.filter((l) => { if (!l.gone || l.there > 0) return true; l.cloud?.drop(); return false; });
  });
  Light.cast((b, i) => { if (b.halt === stay) for (const l of letters) if (l.cloud) l.cloud.cast(b, i); }); Light.add("air", () => { if (stay.base) for (const l of letters) if (l.cloud) l.cloud.draw(stay.base); });
  // The flash prints the name on the wall. While it glows there, the parts change places for the thanks
  return { send() { thanks = 11; if (view.still) { set("Thank you"); return; } late = 2.6; Light.flash(); } };
})();
