/* shows.js
   The places on the page where a drawing appears on the wall: beside the projects, in "about me", at the smaller
   projects. Which drawing it is stands in index.html (data-shadow). Without it the next free one is taken. */
const Shows = (() => {
  "use strict";
  if (!GL || !Light || !Parts || !Figures) return null;
  const { $, $$, node, text } = Page, { view, hand, clamp } = Light, { min, max, exp, hypot } = Math, all = [];
  // Not for a project of its own accord: these belong to other places
  const other = ["desk", "camera", "duck", "broom", "birds"], taken = $$("[data-shadow]").map((e) => e.dataset.shadow), free = Figures.names.filter((n) => !other.includes(n) && !taken.includes(n)), pick = (e, i, list) => (Figures.all[e.dataset.shadow] ? e.dataset.shadow : list.shift() || Figures.names[i % Figures.names.length]);

  function add(home, name, { most = 260, small = false } = {}) {
    const s = { home, name, small, most: view.light ? Math.round(most * 0.5) : most, made: null, act: 0, look: [0, 0], want: [], box: null, drawn: -1, t: Math.random() * 40, x: 0, y: 0, tall: 0 };
    s.press = () => { s.act = 1; if (view.still) { s.drawn = -1; Light.next(); } }; s.take = (i, out) => { s.want[i] = out ? 1 : 0; if (view.still) Light.next(); };
    home.addEventListener("click", s.press); all.push(s); return s;
  }
  const gap = () => min(46, 24 + view.w * 0.014);   // between the lamps
  function lay(s) {
    const r = s.home.getBoundingClientRect(), z = Figures.size(s.name), k = min(r.width / z.w, r.height / z.h), side = view.w < 821 ? 1 : s.side || 1; s.box = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; s.x = r.left + r.width / 2; s.y = r.top + scrollY + r.height / 2; s.tall = z.h * k; s.wide = z.w * k; s.unit = k;
    const far = max(190, s.tall * 0.92), edge = (view.w / 2 - (view.w < 821 ? 38 : 60)) * (1 - far / 2200) - gap(); s.home_ = s.lamp ? s.lamp(s) : { x: clamp(s.x + side * min(s.wide * 0.36, r.width * 0.36), view.w / 2 - edge, view.w / 2 + edge), y: s.y + s.tall * 0.34, z: far }; if (s.made) put(s);
  }
  const put = (s) => { const c = s.made.cloud; c.x = s.x; c.y = s.y; c.scale = s.wide / s.made.w; c.home = { x: s.home_.x - s.x, y: s.home_.y - s.y, z: s.home_.z }; c.fringe = s.small ? 1.3 : view.w < 760 ? 2 : 2.8; };
  // They are made in two steps, one after the other, when nothing else is going on; or at the latest when somebody comes near
  function make(s) { if (s.made || !s.box) return; s.made = Parts.figure(s.name, s.most, clamp(s.unit * view.dpr * 0.62, 0.3, 1.3), s.small ? { near: 0.76, far: 0.95 } : {}); s.made.cloud.groups = s.groups || 0; put(s); s.drawn = -1; Light.next(); }

  let begun = false; Light.sizes.push(() => { for (const s of all) lay(s); if (!begun) { begun = true; Light.later(...all.flatMap((s) => [() => { if (!s.made) Parts.plan(s.name); }, () => make(s)])); } });
  Light.step((dt) => {
    for (const s of all) {
      if (!s.box) continue; const near = s.box.y < view.cam + view.h + 200 && s.box.y + s.box.h > view.cam - 200; if (near && !s.made) make(s); if (!near || !s.made) continue; const c = s.made.cloud, h = s.halt, on = h.awake && h.glow > 0.02, seen = s.box.y < scrollY + view.tall + 60 && s.box.y + s.box.h > scrollY - 60;
      s.t += view.still ? 0 : dt; s.act = view.still ? 0 : max(0, s.act - dt / 1.5); const x = clamp((hand.x - s.x) / (view.w * 0.42), -1, 1), y = clamp((hand.at + scrollY - s.y) / (view.tall * 0.5), -1, 1), k = 1 - exp(-dt * 5); s.look[0] += ((hand.on ? x : 0) - s.look[0]) * k; s.look[1] += ((hand.on ? y : 0) - s.look[1]) * k;
      let out = 0; for (let i = 0; i < c.groups; i++) { const w = s.want[i] || 0; c.gone[i] = view.still ? w : clamp(c.gone[i] + Math.sign(w - c.gone[i]) * min(Math.abs(w - c.gone[i]), dt / 0.75), 0, 1); out = max(out, c.gone[i]); } c.whole = 1 - min(1, out * 6);
      c.there = view.still || s.small ? 1 : on ? min(1, h.since / 0.9) : 0; const j = max(0, 1 - (1 - s.act) * 5); c.poke = [s.x, s.y - view.cam, j * 0.45, s.tall * 0.4];
      if (on && seen && c.whole > 0 && (view.still ? s.drawn < 0 : view.time - s.drawn > (view.light ? 0.045 : 0.024))) { s.drawn = view.time; s.made.paint({ t: s.t, act: s.act, look: s.look }); }
    }
  });
  const near = (s) => s.made && s.box; Light.cast((b, i) => { for (const s of all) if (s.halt === b.halt && near(s)) s.made.cloud.cast(b, i); }); Light.add("air", () => { for (const s of all) if (s.halt?.base && near(s)) s.made.cloud.draw(s.halt.base); });

  /* ---------- the projects ---------- */

  // Not on its own words, and not on those of the neighbours
  const doors = (s) => { const d = Light.door(s.home, s.words || []), r = s.home.closest("[data-wall]").getBoundingClientRect(), more = view.w < 821 ? 16 : 56; return [d[0], max(d[1], r.top + scrollY - more), d[2], min(d[3], r.bottom + scrollY + more)]; };
  const light = (s, wide = 1) => () => ({ x: s.home_.x, y: s.home_.y, z: s.home_.z, ax: s.x + (s.home_.x - s.x) * 0.25, ay: s.y - s.tall * 0.05, wide: 0.80 * wide, power: 1.5, fan: 30, gap: gap(), swing: view.w < 760 ? 70 : 110, cord: view.w < 821 ? 260 : 0, door: doors(s), soft: view.w < 821 ? 80 : 170 });
  $$(".project").forEach((el, i) => {
    const caption = $(".shadow", el), say = node("div", { className: "project__say" }, ...[...el.children].filter((k) => k !== caption)), home = node("div", { className: "project__home", ariaHidden: "true" }), show = node("div", { className: "project__show" }, home, caption); el.append(say, show); const s = add(home, pick(el, i, free)); s.side = i % 2 ? 1 : -1; s.words = [say]; el.dataset.wall ??= "";
    // Every tool is a button. Pressed, its share of the parts falls out of the air
    const built = $(".built", say), names = built ? text(built).split(/\s*,\s*/).filter(Boolean) : []; s.groups = min(12, names.length); if (built) { const pills = names.map((n, j) => { const b = node("button", { type: "button", textContent: n }); b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `Take ${n} out`); b.addEventListener("click", () => { const out = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(out)); s.take(j % 12, out); built.classList.toggle("is-short", pills.some((p) => p.getAttribute("aria-pressed") === "true")); }); return b; }); built.replaceChildren(...pills); built.classList.add("built--pills"); }
    s.halt = Light.halt(el, light(s), { lit: home });
  });
  const smalls = $$(".repos li"); if (smalls.length) { const list = other.slice(1).filter((n) => !taken.includes(n)); const own = smalls.map((li, i) => { const home = node("i"); $("a", li).append(home); const s = add(home, pick(li, i, list), { most: 70, small: true }); s.side = 1; li.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") s.press(); }); return s; }), more = $(".more");
    // one light for all of them
    const mid = () => { const r = own.map((s) => s.box), x = (min(...r.map((b) => b.x)) + max(...r.map((b) => b.x + b.w))) / 2, top_ = min(...r.map((b) => b.y)), end = max(...r.map((b) => b.y + b.h)); return view.w < 821 ? { x: view.w * 0.70, y: top_ - 62, z: 380, ax: x, ay: (top_ + end) / 2 } : { x: view.w * 0.80, y: top_ - 40, z: 560, ax: x, ay: (top_ + end) / 2 }; }; for (const s of own) { s.lamp = () => s.shared || { x: s.x + 60, y: s.y + 60, z: 400 }; }
    Light.sizes.push(() => { const m = mid(); for (const s of own) { s.shared = m; s.home_ = m; if (s.made) put(s); } }); const h = Light.halt(more, () => ({ ...mid(), wide: 0.92, power: 1.45, fan: view.w < 821 ? 20 : 150, gap: 44, swing: 60, door: [-1e5, ($("h3", $(".head", more) || more) || more).getBoundingClientRect().bottom + scrollY - 4, 1e5, more.getBoundingClientRect().bottom + scrollY], soft: 100 }), { lit: $(".repos", more) }); for (const s of own) s.halt = h; }

  /* ---------- the other places ---------- */

  $$("[data-shadow]:not(.project, .repos li)").forEach((el) => { const s = add(el, el.dataset.shadow, { most: 330 }), wall = el.closest("[data-wall]"); s.side = +el.dataset.side || 1; s.words = el.closest("figure") ? [...el.closest("figure").parentElement.children].filter((k) => !k.contains(el)) : []; s.halt = Light.halt(wall, light(s, 1.06), { lit: el }); });
  return { all, add };
})();
