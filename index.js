/* index.js
   Puts the page together: measures it, moves the dot along it, draws it. */
(() => {
  "use strict";
  const { $, $$, node, clamp, mix, any, calm, paint, C, view, rect, near, out, shape, marble, wordAt, lamp, sound, loose, drop, dot, stops, solids } = Page;
  const root = document.documentElement, stage = $("#stage"); clearTimeout(window.plain); root.classList.add("js");
  let light = Light.start(stage); root.classList.add(light ? "gl" : "flat");
  // A graphics driver can restart at any time. Until it is back, the page is plain text.
  stage.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!light) return; light = null; root.classList.replace("gl", "flat"); Letters.lost(); for (const w of [hero, finale]) for (const b of w.letters) b.ink = b.face = b.shape = null; });
  stage.addEventListener("webglcontextrestored", () => { light = Light.start(stage); if (light) { root.classList.replace("flat", "gl"); layout("look"); } });

  /* ---------- the big word ----------
     Five letters on springs, and the dot of the i is the button. */

  function bigWord(el) {
    const text = el.firstChild.data, at = [...text].map((c, i) => i).filter((i) => /\p{L}/u.test(text[i]));   // the break after “sa” is not a letter
    const w = { el, letters: [], ambient: 0.93, dip: 0, build() {
      w.letters.forEach((b) => { World.drop(b); [b.ink, b.face, b.shape].forEach((t) => t && t.drop()); });
      w.letters = at.map((i, n) => {
        const lo = World.glyph(el, i, 1 / World.CELL), g = World.distances(lo.canvas), b = World.body({ kind: "word", i: n, x: lo.x, y: lo.y, hw: lo.w / 2, hh: lo.h / 2, cx: lo.w / g.nx, cy: lo.h / g.ny, grid: g, box: lo.box, give: 1, stiff: 400, damp: 12, bounce: 0.6, note: [0, 2, 4, 6, 7][n], hit(m, v) { sound.plink(b.note + (m.r < 10 ? 2 : 0), v / 1500, b.x / view.w); b.flash = Math.min(1, (b.flash || 0) + v / 3000); } });
        if (light) { b.ink = light.picture(World.glyph(el, i, 1 / view.cell, undefined, 2).canvas); b.face = light.picture(World.glyph(el, i, Math.min(2, view.dpr)).canvas); const fine = World.distances(World.glyph(el, i, 1 / 1.5).canvas); b.shape = light.picture({ data: fine.d.map((d) => d * (lo.w / fine.nx)), width: fine.nx, height: fine.ny }); } return b;
      });
    },
    move() { w.letters.forEach((b, n) => { const g = World.glyph(el, at[n], 0.01); b.x = g.x; b.y = g.y; b.box = g.box; }); },
    draw() { for (const b of w.letters) { b.flash = Math.max(0, (b.flash || 0) - view.dt * 2.4); wordAt(b, { solid: true, ink: b.ink, face: b.face, shape: b.shape, ambient: Math.min(1, w.ambient + b.flash * 0.07) }); } },
    seat() { const i = w.letters[3], q = i.box, r = q.w * 0.655; return { x: (q.left + q.right) / 2, y: q.top - r - q.w * 0.2 + w.dip + i.oy * 0.4, r }; } };
    // Tap a letter and it jumps, with everything lying on it
    el.addEventListener("pointerdown", (e) => { const b = w.letters.find((l) => World.probe(l, e.pageX, e.pageY).d < 4); if (!b) return; e.stopPropagation(); b.vy -= 460; b.va += any(-2.4, 2.4); sound.plink(b.note, 0.6, b.x / view.w); drop(e.pageX, b.box.top - 60, { vy: -300 }); });
    return w;
  }
  const hero = bigWord($("#word")), finale = bigWord($("#word2")); finale.ambient = 0.16; let arrived = false, pressedAt = 0, lit = 1;

  /* ---------- headings, the statement, the company names ---------- */

  const say = $("#say"), story = $(".about__say"), pinEl = $("#pin"), pin = { x: 0, y: 0, h: 0 }, heads = $$("h1[data-solid], h2[data-solid]"), names = $$("[data-ramp]"), ramps = [], bySection = new Map(); let storyBox = null, sayG = null, saidTo = -1;
  say.replaceChildren(...say.textContent.trim().split(/\s+/).flatMap((t) => [node("span", { className: "w", textContent: t }), " "]));
  const spoken = $$(".w", say);
  // Scrolling moves the dot along the line. Left alone it reads on by itself, from one word that matters to the next.
  const MINOR = /^(I|have|on|a|and|about|how|they|their)$/; let hop = 0, waited = 0, opening = null;
  const wordNow = () => { const p = (view.y - storyBox.y + view.vh * 0.12) / ((storyBox.h - view.vh * 0.88) * 0.66); return clamp(Math.floor(p * spoken.length) + hop, 0, spoken.length - 1); };
  function readOn(dt) {
    const g = dot.want; if (!g || g.i === undefined) { if (view.y < storyBox.y - view.vh * 0.4) hop = 0; waited = 0; return; } if (dot.mode !== "rest" || dot.key !== g.key || chase) return;
    if ((waited += dt) < (/,$/.test(spoken[g.i].textContent) ? 0.3 : 0.07) + (g.i ? 0 : 0.5) || g.i >= spoken.length - 1) return; waited = 0; let i = g.i + 1; while (i < spoken.length - 1 && MINOR.test(spoken[i].textContent)) i++; hop += i - g.i;
  }
  function speak(i) { if (i === saidTo) return; saidTo = i; spoken.forEach((s, k) => s.classList.toggle("is-on", k <= i)); }

  /* ---------- the worst day ----------
     The last words of the statement come true, once: everything falls down,
     and then it all goes back to where it was. */

  const bad = { state: 0, t: 0, dim: 0, next: 0, walls: [] };
  function badDay() { if (bad.state || calm.matches || !light) return; bad.state = 1; bad.t = bad.next = 0; sound.thud(0.9); }
  function stepBad(dt) {
    if (bad.state === 0 || bad.state === 3) { bad.dim = Math.max(0, bad.dim - dt * 2); return; } bad.t += dt;
    if (bad.state === 1) {
      if (bad.t > bad.next) { bad.next = bad.t + 0.045; bad.dim = Math.random() < 0.5 ? 0.8 : 0.2; for (const k of sayG.list) { k.b.vx += any(-190, 190); k.b.vy += any(-150, 150); k.b.va += any(-3, 3); } } if (bad.t < 0.55) return;
      const h = pin.y + pin.h, wall = (x, y, hw, hh) => World.box({ x, y, hw, hh, bounce: 0.35 }); bad.walls = [wall(view.w / 2, h + 34, view.w, 40), wall(-34, h - 600, 40, 700), wall(view.w + 34, h - 600, 40, 700)]; bad.state = 2; bad.t = 0; sound.thud(1);
      const mine = dot.mode === "rest" && dot.want && dot.want.last; Letters.collapse(sayG, dot.x, dot.y + 60, 1.9, 0.011); if (mine) { dot.hold = true; Page.release(any(-90, 90), -420, { bounce: 0.45, drag: 0.2 }); } return;
    }
    for (const w of bad.walls) { w.x += sayG.dx; w.y += sayG.dy; } if (dot.hold && dot.ball) { dot.ball.x += sayG.dx; dot.ball.y += sayG.dy; if (pin.y + pin.h < view.y + view.vh * 0.85) { dot.hold = false; dot.ball.age = 9; } }
    bad.dim += ((bad.t < 1.9 ? 0.72 : 0) - bad.dim) * Math.min(1, dt * 5); const last = spoken[spoken.length - 1]; if (dot.hold && sayG.list.every((k) => !last.contains(k.el) || !k.b.off)) dot.hold = false;
    if (!sayG.list.some((k) => k.b.off)) { bad.walls.forEach(World.drop); bad.walls = []; bad.state = 3; dot.hold = false; }
  }

  /* ---------- what is down, and for how long ---------- */

  const pill = $("#pill"), told = { text: "", until: 0, y: 0, hint: false };
  function tell(text, tone, seconds) { if (text !== told.text) { told.text = text; pill.textContent = text; pill.dataset.tone = tone; pill.classList.toggle("is-high", bad.state === 2); } pill.classList.add("is-on"); told.until = view.t + seconds; told.y = view.y; }
  const letters = (n) => `${n} letter${n === 1 ? "" : "s"}`;
  Letters.tell = (n, s) => tell(bad.state === 2 && n > 40 ? `All ${letters(n)} back in ${s.toFixed(1)} s. Nothing lost.` : n === 1 ? `Back in ${s.toFixed(1)} s` : `All ${n} back in ${s.toFixed(1)} s`, "ok", 2.6);
  function report() {
    if (Letters.count()) return tell(`${letters(Letters.most)} down`, "bad", 1);
    if (view.t > told.until || (pill.dataset.tone === "hint" && Math.abs(view.y - told.y) > view.vh * 0.5)) { if (told.text) { told.text = ""; pill.classList.remove("is-on"); } const g = dot.want; if (!told.hint && light && g && g.letter && !g.late && g.i === undefined && dot.mode === "rest" && dot.key === g.key && !thrown) { told.hint = true; tell("Now you. Throw the dot at a heading.", "hint", 6); } }
  }

  /* ---------- measuring ---------- */

  const rigs = []; let width = 0;
  function build() {
    for (const s of solids) World.drop(s.b); solids.length = 0; Letters.clear(); bySection.clear(); { const p = rect(pinEl); Object.assign(pin, { x: p.x, y: p.y, h: p.h }); }
    for (const el of $$('[data-solid="card"], [data-solid="pill"]')) {
      const kind = el.dataset.solid; el.style.translate = ""; const r = rect(el), k = kind === "pill" ? r.h / 2 : Math.min(r.h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 26); solids.push({ el, kind, b: World.box({ x: r.cx, y: r.cy, hw: r.w / 2, hh: r.h / 2, r: k, give: kind === "card" ? 0.13 : el.matches(".ask__row") ? 0.22 : 0.7, stiff: 380, damp: 17, bounce: 0.45, mask: 3 }) });
    }
    // What hangs over the plant falls past it, onto the console below
    for (const el of heads) bySection.set(el, Letters.add(el, el.id === "drill-h" ? { mask: 2, far: 1500, quiet: true } : {}));
    sayG = Letters.add(say, { pin }); sayG.rx = sayG.x - pin.x; sayG.ry = sayG.y - pin.y; names.forEach(buildName); Letters.print(light); hero.build(); finale.build();
  }
  // A tilted company name: every letter is its own key and its own neon tube, and the dot rolls along the top of them
  function buildName(el, k) {
    const turn = (parseFloat(getComputedStyle(el).getPropertyValue("--tilt")) * Math.PI) / 180, colour = paint(getComputedStyle(el.closest(".job")).getPropertyValue("--team").trim()), g = Letters.add(el, { turn, colour }), dir = turn > 0 ? 1 : -1, half = (g.w / 2) * Math.cos(turn) * 0.972, slope = Math.abs(Math.tan(turn)) * half * 0.0334, path = [];
    for (let i = 0; i < 61; i++) { const t = Letters.top(g, g.x - half * dir + (half * 2 * dir * i) / 60, dot.R), y = t ? t.y - g.y : 1e9; path.push(i ? Math.min(y, path[i - 1] + slope + 3) : y); }
    const old = ramps[k]; ramps[k] = { k, el, g, x: g.x, y: g.y, half, dir, path, s: old ? old.s : 0, v: 0, at: -1, done: old ? old.done : false, key: `ramp${k}`, colour }; if (calm.matches) g.list.forEach(Letters.lightUp);
  }
  const along = (r, s) => { const f = clamp(s, 0, 1) * 60, i = Math.min(59, Math.floor(f)); return { x: r.x - r.half * r.dir + r.half * 2 * r.dir * s, y: r.y + mix(r.path[i], r.path[i + 1], f - i) }; };
  // Something grew or shrank: same shapes, new places
  function move() {
    const p = rect(pinEl); Object.assign(pin, { x: p.x, y: p.y, h: p.h }); for (const g of Letters.groups) { const r = rect(g.el); Letters.place(g, r.cx, r.cy); } sayG.rx = sayG.x - pin.x; sayG.ry = sayG.y - pin.y; for (const r of ramps) { r.x = r.g.x; r.y = r.g.y; }
    for (const { el, kind, b } of solids) { const r = rect(el); b.x = r.cx - b.ox; b.y = r.cy - b.oy; b.hw = r.w / 2; b.hh = r.h / 2; if (kind === "pill") b.r = r.h / 2; } hero.move(); finale.move();
  }

  // Every place where the dot can stand, from the top of the page to the bottom
  function plan() {
    for (let i = stops.length - 1; i >= 0; i--) if (stops[i].auto) stops.splice(i, 1); storyBox = rect(story); const R = (dot.R = Page.smallest()), add = (o) => stops.push({ auto: true, ...o });
    add({ y: () => -1e6, goal: () => ({ key: "hero", hover: true, bob: 4, ...hero.seat() }) });
    const w0 = spoken.map((el) => { const keys = $$(".key", el).map((s) => Letters.home.get(s)), row = keys.filter((k) => Math.abs(k.line - keys[0].line) < 5), a = row[0], z = row[row.length - 1], x = (a.b.x - a.f.iw / 2 + z.b.x + z.f.iw / 2) / 2, t = Letters.top(sayG, x, R, a.line) || { y: a.b.y - a.f.ih / 2 - R, k: a }; return { dx: x - sayG.x, dy: t.y - sayG.y, k: t.k }; });
    const onWord = (i) => ({ key: `say${i}`, i, quick: true, last: i === spoken.length - 1, x: sayG.x + w0[i].dx, y: sayG.y + w0[i].dy, body: w0[i].k.b, letter: w0[i].k, look: [0.5, 0.75], pin }); opening = () => onWord(0); add({ y: () => storyBox.y + view.vh * 0.5, goal: () => onWord(wordNow()) });
    for (const [el, g] of bySection) {
      if (el.dataset.ledge === undefined) continue; const line = Math.min(...g.list.map((k) => k.line)), row = g.list.filter((k) => k.line - line < 5), a = row[0], z = row[row.length - 1], x = mix(a.b.x - a.f.iw / 2, z.b.x + z.f.iw / 2, +el.dataset.ledge), t = Letters.top(g, x, R, line) || { y: a.b.y - a.f.ih / 2 - R, k: a };
      const dx = x - g.x, dy = t.y - g.y, late = el === heads[0]; add({ y: () => g.y + dy + (late ? view.vh * 0.32 : 0), goal: () => ({ key: el.id, late, x: g.x + dx, y: g.y + dy, body: t.k.b, letter: t.k }) });
    }
    for (const { el, b } of solids) { if (el.dataset.ledge === undefined) continue; const k = +el.dataset.ledge * 2 - 1, key = `ledge${el.id || el.className}`; add({ y: () => b.y - b.hh - R, goal: () => ({ key, x: b.x + b.hw * k, y: b.y - b.hh - R, body: b }) }); }
    // Small places without a body: on a line, or on the first words of a text
    $$("[data-perch]").forEach((el, n) => {
      const css = getComputedStyle(el), ruled = parseFloat(css.borderTopWidth) > 0, range = document.createRange(); range.selectNodeContents(el); const r = ruled ? el.getBoundingClientRect() : range.getClientRects()[0]; if (!r || !r.width) return;
      const x = r.left + scrollX + r.width * +el.dataset.perch, y = r.top + scrollY - R + (ruled ? 0 : (r.height - parseFloat(css.fontSize) * 0.76) / 2); add({ y: () => y, goal: () => ({ key: `perch${n}`, x, y }) });
    });
    // From the end of one name the dot falls onto the next as soon as that one shows up
    for (const r of ramps) { const last = ramps[r.k - 1]; add({ y: () => r.y + r.path[0] - 10 - view.vh * (last && last.done ? 0.2 : 0.08), goal: () => ({ key: r.key, ...along(r, r.s), vx: r.v * r.half * 2 * r.dir, colour: r.colour, ramp: r, look: [r.dir * 0.9, 0.25] }) }); }
    add({ y: () => finale.letters[3].box.top - finale.letters[3].box.w, goal: () => ({ key: "end", hover: true, bob: 3, ...finale.seat(), end: true }) });
    stops.sort((a, b) => (a.y() ?? 1e9) - (b.y() ?? 1e9));
  }
  // true starts everything afresh, "look" only makes new pictures, and nothing at all just follows what has moved
  let tall = 0;
  function layout(how) {
    const w = root.clientWidth, wider = w !== width, fresh = how === true || wider; view.vh = innerHeight; view.y = scrollY; view.dpr = Math.max(Math.min(2, devicePixelRatio || 1) * quality.dpr, 0.75);
    if (wider) tall = 0; tall = Math.max(tall, view.vh); view.h = Math.min(tall + view.margin * 2, 4000);   // a phone's address bar comes and goes, the canvas stays
    if (how || wider) { width = view.w = w; view.cell = clamp(Math.sqrt((w * view.h) / quality.budget), 2, 4.5); dot.R = Page.smallest(); if (bad.state && bad.state < 3) { bad.walls.forEach(World.drop); bad.walls = []; bad.state = 3; dot.hold = false; } build(); } else move();
    if (light) { light.size(view.w, view.h, view.dpr, view.cell); stage.style.width = `${view.w}px`; stage.style.height = `${view.h}px`; }
    rigs.forEach((r) => { r.layout(fresh); r.box = rect(r.el); }); plan(); dirty = Math.max(+dirty, 1); if (fresh && calm.matches) for (let i = 0; i < 300; i++) { rigs.forEach((r) => r.step(1 / 60)); World.step(1 / 60, null); }
    { const q = hero.seat(), high = hero.letters[4].box, top = rect($("#top")); $("#hint").style.transform = `translate(${q.x + q.r + 14}px, ${Math.max(6, high.top - top.y - 52)}px)`; }
  }

  /* ---------- pressing the button ---------- */

  function burst(n, x = dot.x, y = dot.y) { if (calm.matches || !light) return; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + any(-1.05, 1.05), v = any(650, 1750); drop(x + Math.cos(a) * dot.r * 1.25, y + Math.sin(a) * dot.r * 1.25, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: any(5, 12) }); } }
  // The button sends the dot down the page, and the page scrolls after it. Any touch of the wheel or the screen takes over.
  let chase = null; for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, () => { chase = dot.lead = null; }, { passive: true });
  function descend() {
    if (scrollY > view.vh * 0.3 || dot.mode === "held") return; const to = Math.round(storyBox.y + 2); if (calm.matches) return scrollTo(0, to);
    Page.recall(); dot.tour = []; hop = 0; dot.lead = opening; Page.leap(opening(), 120); sound.plink(10, 0.4, dot.x / view.w); chase = { y: scrollY, v: 0, to };
  }
  function camera(dt) {
    const c = chase, aim = dot.mode === "air" ? clamp(dot.y - view.vh * 0.4, 0, c.to) : c.to; c.v += ((aim - c.y) * 130 - c.v * 22.8) * dt; c.y = Math.min(c.to, c.y + Math.max(0, c.v * dt)); if (c.to - c.y < 0.6) { c.y = c.to; chase = dot.lead = null; } scrollTo(0, c.y);
  }
  function press() {
    const g = Page.goal(), where = g && g.key; if (!pressedAt) { pressedAt = performance.now(); root.classList.add("is-pressed"); } sound.thud(0.8); sound.plink(9, 0.5, dot.x / view.w); dot.qv -= 9;
    if (where === "hero" || where === "end") {
      const w = where === "hero" ? hero : finale; w.dip = dot.r * 0.3; w.letters.forEach((b, i) => { b.vy += 420 - Math.abs(i - 3) * 60; b.va += any(-1, 1); }); burst(where === "hero" ? 44 : 60);
      if (where === "hero") setTimeout(descend, calm.matches ? 0 : 520);
    } else { burst(14); if (dot.ball) dot.ball.vy -= 900; else if (dot.mode === "rest" && !g.hover) Page.leap({ ...g }, 120); }
    dirty = Math.max(+dirty, 1);
  }
  let thrown = 0;
  { let id = null, sx = 0, sy = 0, moved = false; const el = dot.el;
    el.addEventListener("pointerdown", (e) => { if (e.button) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false; dot.pinch = true; dot.qv -= 5; try { el.setPointerCapture(id); } catch {} });
    el.addEventListener("pointermove", (e) => { if (e.pointerId !== id) return; if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 8 && !calm.matches) { moved = true; Page.recall(); dot.mode = "held"; dot.hold = dot.pinch = false; dot.tour = []; } dot.hx = e.clientX; dot.hy = e.clientY; });
    const up = (e) => { if (e.pointerId !== id) return; id = null; dot.pinch = false; if (!moved) return; const v = Math.hypot(dot.vx, dot.vy), k = v > 2800 ? 2800 / v : 1; Page.release(dot.vx * k, dot.vy * k, { bounce: 0.66, heavy: true }); if (v > 500) thrown++; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("click", (e) => { if (moved) { moved = false; e.preventDefault(); return; } press(); });
  }
  dot.landed = (g, hit) => {
    if (g.i !== undefined) speak(g.i); if (g.letter) Letters.ripple(g.letter, clamp(hit * 0.24, 30, 330)); if (g.last && hit > 60) badDay();
    if (hit > 900 && !g.hover && !calm.matches && light) for (let i = 0; i < 3; i++) drop(g.x + any(-6, 6), g.y + dot.r * 0.4, { vx: any(-260, 260), vy: any(-420, -160), r: any(3, 5), c: { ...dot.colour }, life: any(0.7, 1.3), bounce: 0.3 });
  };

  /* ---------- the pointer is a lamp, a click on empty wall drops marbles ---------- */

  const mouse = { cx: -999, cy: -999, x: -999, y: -999, on: 0, want: false, moved: -9, body: World.ball({ r: 17, off: true, bounce: 0.7 }) }, tapped = { x: 0, y: 0, px: 0, py: 0, t: 0, at: -9 }; let pour = null;
  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; if (!mouse.want) { mouse.x = e.pageX; mouse.y = e.pageY; } mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.want = true; mouse.moved = view.t; if (pour) { pour.x = e.clientX; pour.y = e.clientY; } }, { passive: true });
  root.addEventListener("pointerleave", () => { mouse.want = false; pour = null; });
  const free = (t) => !t.closest("a, button, input, select, textarea, label, .card, .pit, p, li, h1, h2, h3, dl");
  addEventListener("pointerdown", (e) => { Object.assign(tapped, { x: e.pageX, y: e.pageY, at: view.t }); if (e.button || !free(e.target)) return; if (e.pointerType === "mouse") { drop(e.pageX, e.pageY); pour = { x: e.clientX, y: e.clientY, t: view.t + 0.22 }; } else Object.assign(tapped, { px: e.clientX, py: e.clientY, t: performance.now() }); });
  addEventListener("pointerup", (e) => { pour = null; if (e.pointerType !== "mouse" && free(e.target) && performance.now() - tapped.t < 350 && Math.hypot(e.clientX - tapped.px, e.clientY - tapped.py) < 12) for (let i = 0; i < 4; i++) drop(e.pageX + any(-10, 10), e.pageY - i * 22); });
  // Tap a letter of any heading and it pops out
  addEventListener("click", (e) => { const s = e.target.closest && e.target.closest(".key"), k = s && Letters.home.get(s); if (!k || k.b.off) return; Letters.loosen(k, any(-200, 200), -any(460, 660)); if (k.b.off) { Letters.ripple(k, -190); sound.plink(k.i % 11, 0.5, k.b.x / view.w); } });
  World.clack = (m, b, v) => { if (b && b.hit) return; if (v > 170 && sound.on) sound.plink(clamp((m.x / view.w) * 10, 0, 10), v / 3400, m.x / view.w, m.r > 24 ? 130 : 260); };

  /* ---------- the loop ---------- */

  const LOOKS = [[1, 200000], [0.75, 130000], [0.62, 90000], [0.5, 60000]], quality = { dpr: 1, budget: LOOKS[0][1], step: 0, ms: 16, was: 0, n: 0, done: false }; let last = 0, dirty = 1, lastY = 0, lastV = 0, nudge = 9, cut = false, dark = 0;
  // A slow machine gets a coarser picture, never a slower one. If coarser does not help, it is the browser that holds the pace.
  function judge(ms) {
    if (quality.done || document.hidden || ms > 200) return; quality.ms = mix(quality.ms, ms, 0.04); if (++quality.n < 100 || quality.ms < 20.5) return;
    const helped = !quality.step || quality.ms < quality.was * 0.88; quality.was = quality.ms; quality.step += helped ? 1 : -1; quality.done = !helped || quality.step === LOOKS.length - 1;
    [quality.dpr, quality.budget] = LOOKS[quality.step]; quality.n = 0; quality.ms = 16; layout("look");
  }

  // The dot rolls along a name. The letter under it goes down like a piano key, and its light comes on.
  function roll(r, dt) {
    const g = dot.want, here = g && g.ramp === r, list = r.g.list;
    if (here && dot.key === r.key) {
      r.v = Math.min(r.v + dt * 0.8, 1); r.s = Math.min(1, r.s + r.v * dt); if (r.s >= 1) { r.v = 0; r.done = true; } let i = 0, d = 1e9; list.forEach((k, n) => { const q = Math.abs(k.b.x - dot.x); if (q < d) { d = q; i = n; } });
      if (i !== r.at) { r.at = i; const b = list[i].b; b.vy += 250; b.va += 0.5 * r.dir; sound.plink(r.dir > 0 ? i : list.length - 1 - i, 0.5, dot.x / view.w, 196); list.forEach((k, n) => { if (r.dir > 0 ? n <= i : n >= i) Letters.lightUp(k); }); }
    } else if (!here && !(dot.at && dot.at.key === r.key && dot.mode === "air")) { r.s = 0; r.v = 0; r.at = -1; if (r.y > view.y + view.vh * 0.8) r.done = false; }
    // Whoever scrolls faster than the dot still sees every name lit
    if (r.y < view.y + view.vh * 0.42 && view.t > (r.due || 0)) { const k = list.find((l) => !l.on); if (k) { Letters.lightUp(k); r.due = view.t + 0.05; } }
  }
  function step(dt) {
    view.dt = dt; view.t += dt; if (chase) camera(dt); view.y = scrollY; const v = (view.y - lastY) / dt; view.push = v - lastV; lastV = v; lastY = view.y; view.run = mix(view.run, v, 0.3);
    const p = pinEl.getBoundingClientRect(); pin.x = p.left + scrollX; pin.y = p.top + view.y; Letters.place(sayG, pin.x + sayG.rx, pin.y + sayG.ry);
    if (pour && view.t > pour.t) { pour.t = view.t + 0.07; drop(pour.x + scrollX, pour.y + view.y); }
    const mx = mouse.cx + scrollX, my = mouse.cy + view.y, k = 1 - Math.exp(-dt * 26), px = mouse.x, py = mouse.y; mouse.x += (mx - mouse.x) * k; mouse.y += (my - mouse.y) * k; mouse.on += ((mouse.want ? 1 : 0) - mouse.on) * Math.min(1, dt * 6); const mb = mouse.body; mb.off = !mouse.want; mb.vx = clamp((mouse.x - px) / dt, -800, 800); mb.vy = clamp((mouse.y - py) / dt, -800, 800); mb.x = mouse.x; mb.y = mouse.y;
    if (mouse.want && !calm.matches && Math.abs(v) < 60) Letters.brush(px, py, mouse.x, mouse.y, 9, dt, 2900);
    for (const r of rigs) if (near(r.box, 260)) r.step(dt);
    stepBad(dt); World.step(dt, { top: view.y, bottom: view.y + view.vh }); Letters.step(dt); Page.tidy();
    if (calm.matches) dot.want = Page.goal(); else { const x = dot.x, y = dot.y; dot.watch = mouse.want && view.t - mouse.moved < 2.4 ? mouse : view.t - tapped.at < 1.6 ? tapped : null; Page.stepDot(dt); if (dot.mode === "held") Letters.brush(x, y, dot.x, dot.y, dot.r, dt, 900); readOn(dt); report(); }
    const g = dot.want; if (!lit && dot.key === "hero" && dot.mode === "rest") { lit = 1; root.classList.add("is-lit"); sound.plink(9, 0.5); hero.letters.forEach((b, i) => { b.vy += 170 - Math.abs(i - 3) * 30; }); } dot.colour = g && g.colour ? g.colour : C.red; hero.dip *= Math.exp(-dt * 9); finale.dip *= Math.exp(-dt * 9);
    dot.mood = bad.state === 1 || (bad.state === 2 && bad.t < 1.4) || dark > 0.5 ? "scared" : arrived && dot.key === "end" ? "happy" : "";
    // Nobody has pressed it yet, so now and then it hops
    if (dot.key !== "hero" || dot.mode !== "rest" || pressedAt) nudge = view.t + 4; else if (view.t > nudge && !calm.matches) { nudge = view.t + any(4.5, 7); Page.leap({ ...g }, dot.r * 0.9); hero.letters[3].vy += 150; }
    ramps.forEach((r) => roll(r, dt));
    // Every server is off: the heading above them asked for it
    if (parts.drill.out !== cut) { cut = !cut; const t = bySection.get($("#drill-h")); if (cut) { t.down = true; Letters.collapse(t, t.x, t.y - 80, 0, 0); } else { t.down = false; t.list.forEach((k, i) => { k.back = view.t + 0.2 + i * 0.03; }); } }
    if (g && g.end && dot.key === "end" && !arrived && !calm.matches) finish(); finale.ambient += ((arrived ? 0.93 : 0.16) - finale.ambient) * Math.min(1, dt * 5); hero.ambient += (lit * 0.93 + (1 - lit) * 0.1 - hero.ambient) * Math.min(1, dt * 7);
    if (storyBox && view.y > storyBox.y + storyBox.h - view.vh * 0.9) speak(spoken.length - 1);
  }
  function draw() {
    dark = rigs.reduce((m, r) => Math.max(m, near(r.box, -view.vh * 0.3) && r.dark ? r.dark : 0), 0); const dim = Math.max(dark, bad.dim), shade = bad.dim > 0.01 ? (1 - bad.dim * 0.55).toFixed(2) : ""; if (say.style.opacity !== shade) say.style.opacity = shade;
    out.n = out.k = 0; out.groups.length = 0; out.lamps.length = 0; view.top = Math.floor((view.y - view.margin) / 32) * 32; if (light) stage.style.transform = `translate3d(0,${view.top}px,0)`;
    const glow = dot.tint.map((c) => Math.pow(c, 2.2)), size = dot.r, beat = calm.matches ? 1 : 1 + Math.sin(view.t * 2.6) * 0.07, power = clamp(110 / size, 2.6, 6) * beat;
    lamp(dot.x, dot.y, clamp(size * 3.4, 90, 230), 0.55, glow); if (mouse.on > 0.02) lamp(mouse.x, mouse.y, 170, 0.32 * mouse.on, [1, 0.97, 0.92]);
    if (light) { hero.draw(); finale.draw(); } Letters.draw();
    for (const s of solids) { const b = s.b, t = Math.abs(b.ox) + Math.abs(b.oy) > 0.04 ? `${b.ox.toFixed(2)}px ${b.oy.toFixed(2)}px` : ""; if (t !== s.t) s.el.style.translate = s.t = t; shape(b.x + b.ox, b.y + b.oy, b.hw, b.hh, b.r, b.oa, 1, s.kind === "card" ? 2 : 0, C.card, 0); }
    for (const r of rigs) if (near(r.box)) r.draw(); for (const m of loose) marble(m, 1.15);
    shape(dot.x, dot.y, size * 0.97, size * 0.97, size, 0, 1, 0, { skin: dot.tint, glow }, power); if (mouse.on > 0.05) shape(mouse.x, mouse.y, 13, 13, 13, 0, 1, 0, C.white, 1.5 * mouse.on);
    Page.showDot(); if (light) light.draw({ w: view.w, h: view.h, top: view.top, shapes: out.shapes.subarray(0, out.n * light.S), words: out.words.subarray(0, out.k * light.W), groups: out.groups, lamps: out.lamps, sky: [0.011 * (1 - dim), 0.012 * (1 - dim), 0.017 * (1 - dim)], floor: [0.043 - dim * 0.02, 0.043 - dim * 0.02, 0.051 - dim * 0.024], pins: 1 - dim * 0.8, time: view.t, fresh: calm.matches ? 1 : undefined });
  }
  // Reduced motion: nothing travels. The page is a still picture, taken again after every scroll or press
  function still_(n) {
    while (n--) step(1 / 60); Page.place(true); speak(spoken.length - 1); if (dot.key === "end" && !arrived) finish();
    hero.ambient = 0.93; finale.ambient = arrived ? 0.93 : 0.16; for (const w of [hero, finale]) for (const b of w.letters) b.ox = b.oy = b.oa = b.vx = b.vy = b.va = 0; for (let i = 0; i < 6; i++) draw();
  }
  function frame(now) {
    const ms = now - last; last = now;
    if (calm.matches) { if (dirty || view.y !== scrollY) { still_(Math.ceil(dirty * 60) || 1); dirty = 0; } return requestAnimationFrame(frame); }
    judge(ms); step(clamp(ms / 1000, 0.001, 0.034)); draw(); requestAnimationFrame(frame);
  }

  /* ---------- arriving at the end ---------- */

  function finish() {
    arrived = true; const s = (performance.now() - pressedAt) / 1000, min = Math.floor(s / 60), sec = Math.round(s % 60), many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; $("#servedText").textContent = pressedAt ? `Your request took ${min ? `${many(min, "minute")} and ` : ""}${many(sec, "second")}, reading time included.` : "Request served, and you never even pressed the button."; $("#served").classList.add("is-on");
    finale.letters.forEach((b, i) => { b.vy += 260 - Math.abs(i - 3) * 40; }); burst(36); [4, 6, 8, 10].forEach((n, i) => setTimeout(() => sound.plink(n, 0.5, 0.3 + i * 0.13), i * 110));
  }

  /* ---------- the plain parts ---------- */

  function chrome() {
    const bar = $("#bar"), links = $$(".bar__nav a"), marks = [["#work", "#work"], ["#work", "#bank"], ["#work", "#gate"], ["#drill", "#drill"], ["#jobs", "#jobs"], ["#stack", "#stack"], ["#contact", "#contact"]]; let was = 0;
    const onScroll = () => { const y = scrollY; if (Math.abs(y - was) > 6) { bar.classList.toggle("is-away", y > was && y > innerHeight * 0.6); was = y; } bar.classList.toggle("is-stuck", y > 30); let now = ""; for (const [link, id] of marks) if ($(id).getBoundingClientRect().top < innerHeight * 0.5) now = link; links.forEach((a) => (a.getAttribute("href") === now ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); };
    addEventListener("scroll", onScroll, { passive: true }); onScroll(); bar.addEventListener("focusin", () => bar.classList.remove("is-away"));
    $("#sound").addEventListener("click", (e) => { const on = sound.toggle(); e.currentTarget.setAttribute("aria-pressed", on); if (on) [2, 4, 6].forEach((n, i) => setTimeout(() => sound.plink(n, 0.5), i * 90)); });
    $("#year").textContent = new Date().getFullYear();
    const topic = $("#topic"), note = $("#mailNote"); $$("[data-topic]").forEach((a) => a.addEventListener("click", () => { topic.value = a.dataset.topic; }));
    $("#mail").addEventListener("submit", (e) => { e.preventDefault(); const who = $("#who").value.trim(), text = $("#msg").value.trim() || "Hello Sakib,", body = `${text}${who ? `\n\n${who}` : ""}`; location.href = `mailto:mohdsakib9398@gmail.com?subject=${encodeURIComponent(topic.value + (who ? `, from ${who}` : ""))}&body=${encodeURIComponent(body)}`; note.textContent = "Your mail app should be open now. If not, the address is right here."; burst(10); });
    $("#copyMail").addEventListener("click", async (e) => { const b = e.currentTarget; let ok = false; try { await navigator.clipboard.writeText("mohdsakib9398@gmail.com"); ok = true; } catch { const r = document.createRange(); r.selectNode($(".ways a")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand("copy"); } catch {} } b.textContent = ok ? "Copied" : "Selected"; setTimeout(() => (b.textContent = "Copy"), 1800); });
  }

  /* ---------- start ---------- */

  Play.dirty = (seconds = 1) => { dirty = Math.max(+dirty, seconds); };
  const parts = { rag: Play.retrieval(), bank: Play.bank(), gate: Play.gate(), drill: Play.drill(), pit: Play.pit() }; rigs.push(...Object.values(parts)); chrome();
  new IntersectionObserver((list, me) => { if (list.some((e) => e.isIntersecting)) { me.disconnect(); parts.rag.first(); } }, { rootMargin: "0px 0px -35% 0px" }).observe($("#field"));

  // Kerning is measured, so the letters come apart only once the typeface is here
  Promise.race([document.fonts.load('800 80px "Parkinsans"').then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 3500))]).catch(() => {}).then(() => {
    [...heads, ...names, say].forEach(Letters.split); layout(true); let due = 0; const later = () => { clearTimeout(due); due = setTimeout(() => matchMedia("print").matches || layout(), 90); }; addEventListener("resize", later); new ResizeObserver(later).observe($("#main")); calm.addEventListener("change", () => location.reload());
    if (scrollY < 40 && !calm.matches) {
      // The dot arrives: over the letters, and onto the i
      const a = hero.letters, R = hero.seat().r, on = (k) => ({ to: () => { const x = (a[k].box.left + a[k].box.right) / 2 + (k === 2 ? -a[2].box.w * 0.34 : 0); return { x, y: Page.restOn(a[k], x, dot.r), r: R * 0.8, body: a[k] }; }, on: () => sound.plink(a[k].note, 0.6) }); lit = 0; hero.ambient = 0.1; Object.assign(dot, { x: a[0].box.left - view.w * 0.05, y: view.y - 90, r: R * 0.8, mode: "rest", key: "" }); dot.tour = [{ ...on(0), lift: 1 }, on(1), on(2)]; setTimeout(() => { lit = 1; root.classList.add("is-lit"); }, 3200);
    } else { Page.place(); root.classList.add("is-lit"); }
    root.classList.add("is-ready"); requestAnimationFrame((t) => { last = t - 16; frame(t); });
  });
})();
