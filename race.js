/* race.js
   The same road as the tour, at full speed and with the visitor at the wheel. A run at normal
   speed takes a little more than 200 ms, so it needs shortcuts: every blue ring is one of the
   projects from index.html. Walls cost time. The chapters are the stops of the tour. */
const Race = (() => {
  "use strict";
  const { $, $$, node, text, me, projects, repos } = Page, { road, light, rings, inkOn, mix, clamp, smooth, blend, mouse, stops, END, ICE, CREAM } = Tour, { sin, cos, abs, hypot, exp, min, max, random, floor, PI } = Math;
  const root = document.documentElement, LONG = 60000, BASE = 2300, RATE = 8, FROM = 5200, AHEAD = 260, SELF = 34, KEY = "one-click-best", BLUE = Tour.rgb("3f9dff");   // RATE: milliseconds of the click in one real second
  // What stands in the way, one kind for each chapter, and what is said to somebody who runs into it
  const KINDS = [["doors", "Blocked at the gate"], ["bars", "422, wrong shape"], ["line", "Stuck in the queue"], ["slider", "Slow query"], ["cross", "It is still thinking"]];
  const names = [...projects, ...repos].map((p) => p.name);
  let on = false, ui = null, opener = null, state = "", walls = [], pos = 0, v = 0, time = 0, wait = 0, hit = 0, chapter = -1, x = 0, y = 0, aimX = 0, aimY = 0, vx = 0, shake = 0, bestOf = 0, drag = null, lastSay = 0; const keys = new Set();

  /* ---------- the track, new for every run ---------- */

  const chapters = () => (stops.length ? stops : [{ ms: 0, word: null }]).map((s, i) => ({ from: i ? s.ms / END : 0, name: s.word ? s.copies ? text(s.copies[0]) : text(s.word) : "", kind: KINDS[i % KINDS.length], last: i === stops.length - 1 && i > 0 }));
  function build() {
    const { wide, high, tall } = Tour.size, w = wide * 0.92, h = high * 0.92, parts = chapters(); walls = []; let z = 5400, n = 0, lane = 1;
    while (z < LONG - 2600) {
      const p = z / LONG, c = parts.filter((q) => p >= q.from).pop(), colour = inkOn(light(p).edge), wall = { z, say: c.kind[1], colour, parts: [], spin: 0, turn: 0, slide: 0, phase: random() * 2 * PI }, side = random() < 0.5 ? -1 : 1; let kind = c.last ? "none" : c.kind[0];
      if (kind === "doors") {   // three doors next to each other, and one of them is open
        const across = tall ? h : w, r = across / 3, open = (lane + 1 + floor(random() * 2)) % 3; lane = open; for (let i = 0; i < 3; i++) if (i !== open) { const at = (i - 1) * r * 2; wall.parts.push({ x: tall ? 0 : at, y: tall ? at : 0, long: max(0, (tall ? w : h) - r * 0.94 + 60), r: r * 0.94, rot: tall ? 0 : PI / 2 }); }
      } else if (kind === "bars") {   // two parallel bars with a way between them, or one through the middle
        const a = random() * PI, two = random() < 0.55, g = min(w, h) * 0.52, off = (random() - 0.5) * min(w, h) * 0.5; wall.turn = a; wall.spin = (random() - 0.5) * 0.9; for (const q of two ? [-g + off, g + off] : [0]) wall.parts.push({ x: 0, y: q, long: max(w, h) * 1.02, r: 52, rot: 0 });
      } else if (kind === "line") {   // a queue that moves along, with one gap in it
        const r = min(92, w / 4.2), count = 9, gap = floor(random() * 4) + 2; for (let i = 0; i < count; i++) if (i !== gap && i !== gap + 1) wall.parts.push({ x: (i - (count - 1) / 2) * r * 2.2, y: 0, long: h * 0.86 - r, r, rot: PI / 2 }); wall.slide = r * 1.7;
      } else if (kind === "slider") { wall.parts.push({ x: 0, y: 0, long: 0, r: min(w, h) * 0.62, rot: 0 }); wall.slide = w - min(w, h) * 0.5; wall.big = true; }
      else if (kind === "cross") { wall.spin = side * (0.7 + random() * 0.5); for (const q of [0, PI / 2]) wall.parts.push({ x: 0, y: 0, long: max(w, h), r: 40, rot: q }); }
      if (wall.parts.length) walls.push(wall); const gap = mix(2700, 1750, p);
      if (n % 2 === 0 || c.last) { const a = random() * 2 * PI, q = 0.25 + random() * 0.45; walls.push({ z: z + gap * 0.5, ring: true, r: min(150, w * 0.3), x: cos(a) * w * q, y: sin(a) * h * q, name: names.length ? names[floor(n / 2) % names.length] : "" }); }
      z += c.last ? gap * 0.8 : gap; n++;
    }
  }

  /* ---------- what lies over the canvas ---------- */

  function make() {
    const end = node("div", { className: "race__end", hidden: true }); ui = node("div", { className: "race", tabIndex: -1 },
      node("div", { className: "race__top" }, node("p", { className: "race__ms" }, node("b", { textContent: "0" }), " ms"), node("div", { className: "race__bar" }, node("i")), node("p", { className: "race__pace" })),
      node("p", { className: "race__word", ariaHidden: "true" }), node("p", { className: "race__say" }), node("button", { type: "button", className: "race__quit", textContent: "Stop the race", onclick: () => close() }), end);
    ui.setAttribute("role", "dialog"); ui.setAttribute("aria-modal", "true"); ui.setAttribute("aria-label", "Race"); $(".race__say", ui).setAttribute("role", "status"); document.body.append(ui);
    ui.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !e.target.closest("button, a")) drag = { x: e.clientX, y: e.clientY, ax: aimX, ay: aimY }; });
    ui.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { drag = null; keys.mouse = true; } else if (drag) { aimX = drag.ax + (e.clientX - drag.x) * 2; aimY = drag.ay + (e.clientY - drag.y) * 2; keys.mouse = false; } });
    ui.addEventListener("wheel", (e) => e.preventDefault(), { passive: false }); ui.addEventListener("touchmove", (e) => { if (state === "run") e.preventDefault(); }, { passive: false });
  }
  const WAYS = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "d", s: "d" };
  addEventListener("keydown", (e) => {
    if (!on) return; if (e.key === "Escape") { e.preventDefault(); close(); return; } const k = WAYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k && state === "run") { e.preventDefault(); keys.add(k); keys.mouse = false; }
    if (e.key === "Tab") { const all = $$("button, a", ui).filter((b) => b.offsetParent), i = all.indexOf(document.activeElement); if (all.length) { e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); } }
  });
  addEventListener("keyup", (e) => { const k = WAYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys.delete(k); });
  const say = (s, long = 1500) => { const e = $(".race__say", ui); e.textContent = s; e.classList.remove("is-new"); void e.offsetWidth; e.classList.add("is-new"); lastSay = performance.now() + long; };

  function open(from) {
    if (on) return; opener = from || document.activeElement; if (!ui) make(); on = true; Tour.stopRide(); root.classList.add("racing"); for (const e of $$("body > *")) if (e !== ui && e.id !== "stage") e.inert = true; api.ready?.(); start(); ui.focus({ preventScroll: true });
  }
  function start() {
    build(); state = "run"; pos = 0; v = BASE * 0.5; time = 0; wait = 1.8; hit = 0; chapter = -1; x = y = aimX = aimY = vx = 0; shake = 0; keys.clear(); keys.mouse = matchMedia("(pointer: fine)").matches && mouse.on; try { bestOf = +localStorage.getItem(KEY) || 0; } catch { bestOf = 0; }
    $(".race__end", ui).hidden = true; ui.classList.remove("is-done"); $(".race__quit", ui).hidden = false; $(".race__pace", ui).textContent = ""; say(matchMedia("(pointer: coarse)").matches ? "Drag to steer. Walls cost time, blue rings save it." : "Steer with the mouse or the arrow keys. Walls cost time, blue rings save it.", 4200);
  }
  function close() {
    if (!on) return; on = false; state = ""; root.classList.remove("racing"); for (const e of $$("body > *")) e.inert = false; api.ready?.(); opener?.focus?.({ preventScroll: true });
  }
  function finish() {
    const ms = Math.round(time * RATE), best = !bestOf || ms < bestOf; state = "done"; try { if (best) localStorage.setItem(KEY, ms); } catch { /* private window */ }
    const [head, line] = ms < 165 ? ["Served from cache", "Nobody noticed that there was anything to load."] : ms < 200 ? ["200 OK", "Google would call that a good click."] : ms < 300 ? ["A little slow", "It got there, but somebody has seen the spinner."] : ["504, too late", "The visitor has closed the tab."];
    const again = node("button", { type: "button", className: "push", onclick: start }, node("span", { className: "push__cap", textContent: "again" })), copy = node("button", { type: "button", className: "race__link", textContent: "Copy my result", onclick: async () => { const words = `I got through one of ${me.call}’s clicks in ${ms} ms. ${location.origin}${location.pathname}`; try { await navigator.clipboard.writeText(words); copy.textContent = "Copied"; } catch { copy.textContent = words; } } });
    const box = $(".race__end", ui); box.replaceChildren(node("p", { className: "race__score", textContent: `${ms} ms` }), node("h2", { textContent: head }), node("p", { textContent: `${line} ${best && bestOf ? `Your best before was ${bestOf} ms.` : bestOf && !best ? `Your best is ${bestOf} ms.` : ""}` }), node("div", { className: "race__go" }, again, node("button", { type: "button", className: "race__link", textContent: "Back to the page", onclick: () => close() }), $("#contact") ? node("button", { type: "button", className: "race__link", textContent: `Write to ${me.call}`, onclick: () => { close(); Tour.go($("#contact")); } }) : null, copy));
    box.hidden = false; ui.classList.add("is-done"); $(".race__quit", ui).hidden = true; $(".race__say", ui).textContent = ""; again.focus({ preventScroll: true });
  }

  /* ---------- one frame ---------- */

  const inside = (wall, px, py, now) => {   // does the arrow touch a part of this wall?
    const a = wall.turn + wall.spin * now, c = cos(a), s = sin(a), sx = wall.slide * sin(now * 1.35 + wall.phase); return wall.parts.some((q) => { const wx = q.x * c - q.y * s + sx, wy = q.x * s + q.y * c, dx = px - wx, dy = py - wy, r = -(a + q.rot), u = dx * cos(r) - dy * sin(r), t = dx * sin(r) + dy * cos(r); return hypot(max(abs(u) - q.long, 0), t) < q.r + SELF; });
  };
  function frame(dt, now, stage, beads) {
    const { W, H, wide, high, tall } = Tour.size, T = now / 1000, run = state === "run", p = clamp(pos / LONG);
    if (run) {
      if (wait > 0) wait -= dt; else time += dt; const goal = wait > 0 ? BASE * 0.55 : BASE; v += (goal - v) * (1 - exp(-dt * (v < goal ? 1.7 : 0.75)));
      const k = Stage.F / (Stage.F + AHEAD); if (keys.size) { const s = 1250 * dt; aimX += ((keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0)) * s; aimY += ((keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0)) * s; } else if (keys.mouse) { aimX = (mouse.x - W / 2) / k + x * 0.4; aimY = (mouse.y - H / 2) / k + y * 0.4; }
      const mx = wide * 0.86, my = high * 0.84; aimX = clamp(aimX, -mx, mx); aimY = clamp(aimY, -my, my); const e = 1 - exp(-dt * 11), ox = x; x += (aimX - x) * e; y += (aimY - y) * e; vx = mix(vx, (x - ox) / max(dt, 0.004), 0.2);
      const before = pos; pos += v * dt; const at = pos + AHEAD, was = before + AHEAD;
      for (const w of walls) if (w.z > was && w.z <= at) {
        if (w.ring) { if (hypot(x - w.x, y - w.y) < w.r + 26) { w.gone = 0.001; v = min(BASE * 2.05, v + BASE * 0.62); say(w.name ? `Shortcut: ${w.name}` : "Shortcut"); } }
        else if (inside(w, x, y, T)) { w.gone = 0.001; w.gx = x; w.gy = y; v *= 0.3; hit++; shake = 1; say(w.say); ui.classList.remove("is-hit"); void ui.offsetWidth; ui.classList.add("is-hit"); }
      }
      const c = chapters().findLastIndex((q) => p >= q.from); if (c !== chapter && wait <= 0) { chapter = c; const e2 = $(".race__word", ui); e2.textContent = chapters()[c].name; e2.classList.remove("is-new"); void e2.offsetWidth; e2.classList.add("is-new"); }
      $(".race__ms b", ui).textContent = floor(time * RATE); $(".race__bar i", ui).style.transform = `scaleX(${p.toFixed(4)})`; if (time > 2.5) { const pace = floor(time * RATE / p); $(".race__pace", ui).textContent = `on pace for ${pace} ms`; }
      if (lastSay && performance.now() > lastSay) { lastSay = 0; $(".race__say", ui).textContent = ""; } if (pos >= LONG) finish();
    } else { v += (BASE * 0.25 - v) * (1 - exp(-dt * 1.2)); pos += v * dt; x *= exp(-dt * 2); y *= exp(-dt * 2); vx *= exp(-dt * 4); }

    shake *= exp(-dt * 5); const z = FROM + pos, q = road(z), col = light(p), far = road(z + 7000), cam = { x: q[0] + x * 0.4 + sin(T * 71) * shake * 26, y: q[1] + y * 0.4 + cos(T * 83) * shake * 26, z }, lists = { ring: [], slab: [], arrow: [] };
    rings(lists.ring, cam, col, { bright: state === "done" ? 0.3 : 1 });
    for (let n = walls.length - 1; n >= 0; n--) {   // from far to near, because what has been passed fades out
      const w = walls[n], d = w.z - pos; if (d > 9600 || d < -860) continue; const b = road(FROM + w.z), g = w.gone ? (w.gone += dt) : 0;
      if (w.ring) { if (g < 0.5) stage.thing(lists.ring, b[0] + w.x - cam.x, b[1] + w.y - cam.y, d, { rz: T * 0.6, long: 0, r: w.r * (1 + g * 5), edge: 17 * (1 - g * 1.6), deep: 0, colour: BLUE, gloss: 1.25, solid: min(1 - g * 2, clamp((d + 420) / 500)) }); continue; }
      const a = w.turn + w.spin * T, c = cos(a), s = sin(a), sx = w.slide * sin(T * 1.35 + w.phase);
      for (const [i, m] of w.parts.entries()) { let px = m.x * c - m.y * s + sx, py = m.x * s + m.y * c; const flee = g * 1500, away = px - (w.gx || 0) >= 0 ? 1 : -1; px += flee * away * 0.7; py += flee * (i % 2 ? 0.5 : -0.5); stage.block(lists.slab, b[0] + px - cam.x, b[1] + py - cam.y, d + g * 700, { rx: g * 3, ry: g * 4 * away, rz: a + m.rot, long: m.long, r: m.r, edge: min(26, m.r * 0.5), deep: 34, colour: w.colour, gloss: 0.9, solid: clamp((d + 330) / 480) }); }
    }
    if (!(state === "done")) stage.thing(lists.arrow, q[0] + x - cam.x, q[1] + y - cam.y, AHEAD, { size: min(W, H) * 0.17, rx: 0.7 + shake * sin(T * 40), ry: -0.3 + clamp(vx / 2600, -0.7, 0.7), rz: 0.05 + clamp(vx / 2200, -0.7, 0.7), colour: ICE, gloss: 1.4 });
    beads.aim(null, 0); beads.move(dt, { W, H, scroll: 0, ...cam, road, wide, high, calm: 0, mouse: { on: false, x: 0, y: 0 }, burst: null, tints: Tour.tints(col), layer: null });
    const day = smooth((p - 0.35) / 0.3); stage.draw({ ...col, calm: state === "done" ? 0.8 : 0, time: T, lamp: [W / 2 + (far[0] - cam.x) / 8.8, H / 2 + (far[1] - cam.y) / 8.8, 1, mix(0.78, 1, day)], inside: lists, hole: null, beads: beads.data, count: beads.n, near: 0, lag: clamp(v * 0.026 / Stage.F, 0, 0.16) });
    Tour.dress(col);
  }
  const api = { frame, open, close, ready: null, get on() { return on; }, get state() { return { state, pos, v, x, y, time, hit, walls, LONG }; }, steer(a, b) { keys.mouse = false; aimX = a; aimY = b; } };
  return api;
})();
