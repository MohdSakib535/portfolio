/* tour.js
   The way through one click. It turns the scroll position into a place on the road and a
   moment between 0 and 200 milliseconds, and moves the camera, the big words, the light and
   the time line to it. Which stops there are, and when, is written in index.html. */
const Tour = (() => {
  "use strict";
  const { $, $$, node, text } = Page, { min, max, abs, sin, cos, exp, floor, round, atan2, PI } = Math, { F } = Stage, root = document.documentElement;
  const END = 200, DIVE = 2600, GAP = 620;   // the length of the click in ms, how deep the first fall goes, how far apart the rings are
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- the light: from the dark under the button to the open sky at the end ---------- */

  const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), hex = (c) => `#${c.map((v) => round(clamp(v) * 255).toString(16).padStart(2, "0")).join("")}`;
  // The last light is the page itself: --page in index.css. Safari may run this file before the stylesheet has arrived, so measure() asks every time
  const PAGE = [1, 1, 1], SHADE = [0, 0, 0];
  function paper() { const c = getComputedStyle(root).backgroundColor.match(/[\d.]+/g).map(Number); if (c[3] === 0) return; for (const i of [0, 1, 2]) { PAGE[i] = c[i] / 255; SHADE[i] = PAGE[i] ** 2.2 * 0.3; } if (!told) theme?.setAttribute("content", hex(PAGE)); }
  const DAY = [[0, "3a0308", "b5131a"], [0.06, "4a060c", "a8121a"], [0.2, "a80f18", "e2301c"], [0.47, "f2480f", "ff7a1a"], [0.65, "ff8a12", "ffb52e"], [0.8, "ffbe2e", "ffe27a"], [0.95, "ffe9b0", "fffdf5"], [0.973, "ffd4d6", "fffafa"]].map(([t, a, b]) => [t, rgb(a), rgb(b)]).concat([[1, PAGE, [1, 1, 1]]]);
  function light(t) { let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1][0]) i++; const a = DAY[i], b = DAY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0])); return { edge: blend(a[1], b[1], k), glow: blend(a[2], b[2], k) }; }
  // Beads in the shaft wear the colours of the moment, with a cold one here and there
  const tints = (l) => [blend(l.glow, l.edge, 0.15), blend(l.glow, CREAM, 0.5), CREAM, l.edge.map((v) => v * 0.8), ICE];
  const layer = (t, k) => { const l = light(0.03 + t * 0.94); return k > 0.985 ? ICE : blend(l.edge, l.glow, 0.25 + k * 0.5); };
  const CREAM = rgb("fff1e4"), DARK = rgb("1a0a08"), RED = rgb("ff3b14"), ICE = rgb("bfe2ff"), shine = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0), contrast = (a, b) => { const x = shine(a), y = shine(b); return (max(x, y) + 0.05) / (min(x, y) + 0.05); };
  const inkOn = (c) => (contrast(CREAM, c) > contrast(DARK, c) ? CREAM : DARK);

  /* ---------- the road ---------- */

  const road = (z) => { const k = smooth((z - 900) / 3200); return [sin(z * 0.00031) * 560 * k, sin(z * 0.00023 + 1) * 300 * k]; };
  let W = 1, H = 1, tall = false, hole = { long: 90, r: 60, under: 60 }, wide = 700, high = 500;
  // The shaft has the outline of the button, and opens up on the way in
  function rings(list, cam, light, { bright = 1 } = {}) {
    const first = max(1, floor((cam.z - F) / GAP) + 1), [, full] = [0, tall ? { long: high - wide, r: wide } : { long: wide - high, r: high }];
    for (let i = first; i < first + 17; i++) {
      const z = i * GAP, k = smooth(z / 2300), q = road(z), long = mix(hole.long, tall ? -full.long : full.long, k), r = mix(hole.r, full.r, k), c = blend(light.edge, light.glow, 0.8);
      list.push(q[0] - cam.x, q[1] - cam.y, z - cam.z, 1, 0, 0, long < 0 ? PI / 2 : 0, bright, abs(long), r, mix(5, 24, k), 0, c[0], c[1], c[2], 0.9);
    }
  }

  /* ---------- the stops ---------- */

  const hero = $(".hero"), pin = $(".hero__pin"), page = $("#page"), button = $("#push"), label = button && $(".push__cap", button), out = $("#out"), pit = $("#pit"), foot = $(".hero__foot");
  const stops = $$(".stop").map((el) => ({ el, scene: $(".scene", el), pin: $(".scene__pin", el), word: $(".scene__word", el), say: $(".scene__say", el), in: $(".in", el), ms: clamp(parseFloat(el.dataset.ms) || 0, 0, END), name: el.dataset.name || "", draw: $(".scene", el)?.dataset.draw })).filter((s) => s.scene && s.in);
  for (const s of stops) {
    const c = light(s.ms / END); s.ink = inkOn(c.edge); for (const [k, v] of [["--edge", hex(c.edge)], ["--glow", hex(c.glow)], ["--ink", hex(s.ink)]]) s.el.style.setProperty(k, v); s.el.classList.toggle("on-dark", s.ink === CREAM);
    s.prop = node("div", { className: "scene__prop" }); s.pin.prepend(s.prop); const t = text(s.word); s.word.replaceChildren(...[4, 3, 2, 1, 0].map((n) => { const e = node("span", { textContent: t }); if (n) e.ariaHidden = "true"; e.style.setProperty("--n", n); return e; })); s.copies = [...s.word.children].reverse();
  }
  // The headline in single letters, so that they can fly. Read aloud it stays one sentence
  const letters = []; let lines = [];
  if (hero && button) {
    const h1 = $("h1", hero); h1.ariaLabel = text(h1); lines = $$(".l", h1);
    for (const l of lines) for (const t of [...l.childNodes]) if (t.nodeType === 3) t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map((w) => (/\s/.test(w) ? " " : node("span", { className: "w", ariaHidden: "true" }, ...[...w].map((c) => { const e = node("i", { textContent: c }); letters.push({ el: e, turn: Math.random() - 0.5, far: Math.random() }); return e; })))));
  }

  const toy = letters.length ? Opening.create(matchMedia("(max-width: 760px)").matches ? 320 : 470) : null; let printed = null;   // the beads on the headline, see opening.js

  /* ---------- where everything is ---------- */

  let marks = [], vh = 1, travel = 1, total = 1, home = { x: 0, y: 0 }, touring = false;
  const top = (el) => el.getBoundingClientRect().top + scrollY;
  function fit() {   // the headline as large as its longest line allows
    if (!lines.length) return; const h1 = $("h1", hero), room = h1.clientWidth, put = (px) => h1.style.setProperty("--size", `${px}px`), left = vh - parseFloat(getComputedStyle(pin).paddingTop); let px;
    if (getComputedStyle(lines[0]).display === "block") { put(100); put(px = min(room / max(...lines.map((l) => l.scrollWidth)) * 99.5, vh * 0.158, 260)); }
    else { const all = $$(".w", h1); for (px = min(room * 0.2, 110); px > 24; px *= 0.96) { put(px); if (h1.offsetHeight < vh * 0.46 && max(...all.map((w) => w.offsetWidth)) <= room) break; } }   // on a phone the lines break where they like
    while (page.offsetHeight > left && px > 24) put(px *= 0.96);   // a low window: smaller, so that nothing is cut off
  }
  function measure() {
    paper(); W = root.clientWidth; H = $("#stage").clientHeight || innerHeight; vh = touring ? pin.clientHeight : innerHeight;   // the address bar of a phone comes and goes, the pinned scenes keep their height
    tall = W < H; wide = max(300, W * 0.6); high = max(300, H * 0.62);
    const kept = page?.style.transform; if (page) page.style.transform = ""; fit();
    if (button) { const b = button.getBoundingClientRect(), p = pin.getBoundingClientRect(), g = page.getBoundingClientRect(); home = { x: b.left + b.width / 2, y: b.top - p.top + b.height / 2 }; page.style.transformOrigin = `${home.x - g.left}px ${home.y - g.top + p.top}px`; hole = { long: max(0, (b.width - b.height) / 2), r: b.height / 2, under: foot.getBoundingClientRect().top - b.bottom }; for (const l of letters) { const was = l.el.style.transform; l.el.style.transform = ""; const r = l.el.getBoundingClientRect(); l.el.style.transform = was; l.x = r.left + r.width / 2 - home.x; l.y = r.top - p.top + r.height / 2 - home.y; l.w = r.width; l.h = r.height; } if (touring) toy?.measure({ letters, home, hole, W, H, sharp: min(devicePixelRatio || 1, 2) }, (yes) => root.classList.toggle("solid", yes)); page.style.transform = kept; }
    total = max(1, root.scrollHeight - (touring ? H : vh)); marks = []; if (!touring) { placeTicks(); return; }
    // y on the page, z on the road, ms on the clock
    travel = max(1, hero.offsetHeight - pin.offsetHeight); let y = 0, z = 0, ms = 0; const add = (ny, nz, nms, more) => { if (ny > y) { marks.push({ y0: y, y1: ny, z0: z, z1: nz, ms0: ms, ms1: nms, ...more }); y = ny; z = nz; ms = nms; } };
    add(travel, DIVE, (stops[0]?.ms ?? END) * 0.4, { dive: true });
    stops.forEach((s, i) => {
      const from = top(s.scene), to = from + s.scene.offsetHeight - vh, next = stops[i + 1]; add(from, z + (from - y) * 0.5, s.ms * 0 + ms, { stop: stops[i - 1] || s }); add(to, z + (to - from) * 2.6, s.ms, { scene: s, before: stops[i - 1] }); s.at = to;
      const end = next ? top(next.scene) : max(to + 1, top(out) - vh * 0.55); add(end, z + (end - to) * 0.45, s.ms + min(6, ((next ? next.ms : END) - s.ms) * 0.3), { stop: s });
      // a word is as large as the screen allows when it is at its widest
      s.word.style.fontSize = "100px"; s.word.style.fontStretch = "125%"; s.word.style.fontSize = `${min(W * 0.9 / s.copies[0].offsetWidth * 100, vh * (vh < 480 ? 0.42 : 0.62))}px`;
    });
    add(total, z + (total - y) * 0.8, END, { out: true }); placeTicks();
  }
  function locate(y) {
    let m = marks[marks.length - 1]; for (const q of marks) if (y < q.y1) { m = q; break; } const p = clamp((y - m.y0) / (m.y1 - m.y0)), last = stops[stops.length - 1], s = { p, z: mix(m.z0, m.z1, p), ms: mix(m.ms0, m.ms1, p), mark: m, dive: 1, calm: 0, tone: 0 };
    if (m.dive) { s.dive = p; const e = clamp((p - 0.1) / 0.9); s.z = DIVE * e ** 1.8; }
    else if (m.scene) { s.ms = mix(m.ms0, m.ms1, smooth((p - 0.1) / 0.8)); s.tone = mix(m.before ? m.before.ms / END : 0, m.scene.ms / END, smooth((p - (m.before ? 0.46 : 0.1)) / 0.34)); s.calm = max(m.before ? 1 - smooth((p - 0.16) / 0.3) : 0, smooth((p - 0.9) / 0.1)); }
    else if (m.stop) { s.tone = m.stop.ms / END; s.calm = 1; }
    else { s.tone = mix(last ? last.ms / END : 0, 1, smooth(p / 0.42)); s.calm = 1; } return s;
  }
  const yAt = (ms) => { for (const m of marks) if (ms <= m.ms1) return mix(m.y0, m.y1, clamp((ms - m.ms0) / max(1e-6, m.ms1 - m.ms0))); return total; };

  /* ---------- moving by itself ---------- */

  let ride = null; const set = (y) => { scrollTo({ top: y, behavior: "instant" }); };
  const stopRide = () => { if (!ride) return; const r = ride; ride = null; root.classList.remove("playing"); playing(); r.done?.(false); };
  function fly(y, { done } = {}) { y = clamp(y, 0, total); stopRide(); if (still.matches && !touring) { set(y); done?.(true); return; } const from = scrollY; ride = { kind: "fly", from, to: y, t: 0, long: clamp(0.55 + abs(y - from) / 5200, 0.6, 1.7), done }; }
  function play(to = total, done) { stopRide(); if (scrollY >= total - 4) set(0); ride = { kind: "play", y: scrollY, v: 0, to, done }; root.classList.add("playing"); playing(); }
  function advance(dt) {
    if (!ride) return;
    if (ride.kind === "fly") { ride.t += dt / ride.long; const q = clamp(ride.t), e = q < 0.5 ? 8 * q ** 4 : 1 - (-2 * q + 2) ** 4 / 2; set(mix(ride.from, ride.to, e)); if (q >= 1) { const r = ride; ride = null; r.done?.(true); } return; }
    const m = marks.find((q) => ride.y < q.y1) || marks[marks.length - 1], want = !m ? 300 : m.dive ? (m.y1 - m.y0) / 2.3 : m.scene ? (m.y1 - m.y0) / 4.2 : vh * 0.28; ride.v += (want - ride.v) * (1 - exp(-dt * 5)); ride.y = min(ride.to, ride.y + ride.v * dt); set(ride.y); if (ride.y >= ride.to - 0.5) { const r = ride; ride = null; root.classList.remove("playing"); playing(); r.done?.(true); }
  }
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, (x) => { if (ride && !x.target.closest?.("#hud") && !(e === "keydown" && ["Tab", "Shift", "Enter", " "].includes(x.key) && ride.kind === "fly")) stopRide(); }, { passive: true });

  /* ---------- the time line ---------- */

  const hud = $("#hud"), scrub = $("#scrub"), clock = $("#ms"), ticks = $("#ticks"), chapter = $("#chapter"), playButton = $("#play"), short = $("#short"); let tickEls = [];
  function playing() { if (playButton) playButton.ariaLabel = ride?.kind === "play" ? "Pause the tour" : "Play the tour"; }
  function placeTicks() { if (!ticks) return; if (!tickEls.length) tickEls = stops.map((s) => { const e = node("button", { type: "button", className: "tick", ariaLabel: s.name, onclick: () => go(s.in) }, node("span", { textContent: s.name })); e.style.left = `${s.ms / END * 100}%`; ticks.append(e); return e; }); }
  playButton?.addEventListener("click", () => (ride?.kind === "play" ? stopRide() : play()));
  scrub?.addEventListener("input", () => { stopRide(); set(touring ? yAt(+scrub.value) : scrub.value / END * total); });
  // To a part of the page. The scene in front of it flies past
  function go(el, done) { fly(el.id === "top" ? 0 : top(el), { done }); }

  /* ---------- one frame ---------- */

  let s = 0, z0 = 0, speed = 0, ink = null, theme = $('meta[name="theme-color"]'), told = "", figures = [], press = 0, held = false, near = 0, lastMark = null, begun = 0, struck = false; const mouse = { x: 0, y: 0, on: false }, arrow = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, size: 1 };
  addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === "mouse" || e.pressure > 0; }, { passive: true }); addEventListener("pointerdown", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }, { passive: true }); for (const e of ["pointerup", "pointercancel"]) addEventListener(e, (x) => { if (x.pointerType !== "mouse") mouse.on = false; }, { passive: true }); root.addEventListener("pointerleave", () => { mouse.on = false; });
  if (button) { button.addEventListener("pointerdown", () => { held = true; }); addEventListener("pointerup", () => { held = false; }); addEventListener("pointercancel", () => { held = false; }); button.addEventListener("pointerenter", () => { near = 1; }); button.addEventListener("pointerleave", () => { near = 0; }); }
  if (toy) pin.addEventListener("click", (e) => { if (touring && s < 2 && !e.target.closest("a, button")) toy.press([e.clientX - home.x, e.clientY - home.y]); });

  function words(p, scene) {   // the big word comes out of the distance, stops, gets as wide as it can and flies past
    const size = (q) => (q < 0.5 ? mix(0.02, 0.92, 1 - (1 - clamp((q - 0.2) / 0.3)) ** 3) : q < 0.74 ? mix(0.92, 1.03, (q - 0.5) / 0.24) : 1.03 * exp(smooth((q - 0.74) / 0.36) * 3.6)), on = p > 0.2 && p < 1.02;
    scene.word.style.visibility = on ? "visible" : "hidden"; if (on) { scene.word.style.fontStretch = `${round(mix(62, 125, smooth((p - 0.3) / 0.42)))}%`; scene.copies.forEach((e, n) => { const q = p - n * 0.011, k = size(q); e.style.transform = `translate(-50%, -50%) scale(${k.toFixed(4)})`; e.style.opacity = ((n ? 0.34 / n : 1) * clamp((q - 0.2) / 0.07) * (1 - clamp((k - 1.25) / 2.4))).toFixed(3); }); }
    const a = smooth((p - 0.42) / 0.1) * (1 - smooth((p - 0.94) / 0.1)); scene.say.style.opacity = a.toFixed(3); scene.say.style.transform = `translate(-50%, ${((1 - a) * 24).toFixed(1)}px)`;
  }

  // At the side of a very wide screen the arrow would only show its edge. This is how far it turns back to the eye
  const facing = (v, z) => { const a = atan2(v, max(200, F + z)); return a - clamp(a, -0.45, 0.45); };

  function frame(dt, now, stage, beads) {
    advance(dt); const y = scrollY; s = ride || abs(y - s) > vh * 3 ? y : s + (y - s) * (1 - exp(-dt * 15)); if (abs(y - s) < 0.4) s = y;
    if (!touring) {   // without the flight only the bar has to know where we are
      if (y === z0) return; z0 = y; for (const f of figures) f.what(); const here = [...stops].reverse().find((q) => q.in.getBoundingClientRect().top < 34); dress(here && !(out && out.getBoundingClientRect().top < 34) ? light(here.ms / END) : null); hud.classList.toggle("is-on", y > 8); return;
    }
    const at = locate(s), { dive, mark } = at, col = light(at.tone), cam = { x: 0, y: 0, z: at.z }; speed = mix(speed, clamp((at.z - z0) / max(dt, 0.008), -9000, 9000), 0.35); z0 = at.z;
    if (dive < 1) { const e = smooth((dive - 0.1) / 0.42); cam.x = (W / 2 - home.x) * (1 - e); cam.y = (H / 2 - home.y) * (1 - e); } else [cam.x, cam.y] = road(at.z);
    const lists = { ring: [], slab: [], arrow: [] }, front = { ring: [], slab: [], arrow: [] }, shade = [], opening = dive < 1 && cam.z < F * 0.9, k = F / (F - cam.z), far = road(at.z + 7000);

    // The page is a sheet at depth 0. The camera goes through it, so it grows and flies apart
    begun ||= now; const beat = ((now - begun) / 1000 + 3.9) % 4.4, tap = dive > 0 || held || s > 2 ? 0 : beat < 0.62 ? sin(beat / 0.62 * PI) : 0, hit = tap > 0.9 && !struck; struck = tap > 0.9;
    press = mix(press, held || dive > 0.005 ? 1 : tap * 0.55, 1 - exp(-dt * 26));
    if (hero) {
      const live = opening && s < travel; page.style.visibility = live ? "" : "hidden";
      if (live) {
        const sx = W / 2 - cam.x * k, sy = H / 2 - cam.y * k, fall = 5600 * clamp((dive - 0.05) / 0.75) ** 1.5, R = hole.r, lift = -R * (0.3 + 0.07 * near) * (1 - press) + fall, half = R * 0.34, face = lift - half - cam.z;
        page.style.transform = dive > 0 ? `translate(${(sx - home.x).toFixed(2)}px, ${(sy - home.y).toFixed(2)}px) scale(${k.toFixed(4)})` : "";
        if (dive > 0 || letters.moved) { const b = clamp((dive - 0.03) / 0.5); letters.moved = dive > 0; if (!toy?.art) for (const l of letters) l.el.style.transform = b ? `translate(${(l.x * b * (0.5 + l.far) + l.turn * 260 * b).toFixed(1)}px, ${(l.y * b * (0.7 + l.far) - (0.3 + l.far) * 170 * b).toFixed(1)}px) rotate(${(l.turn * 200 * b).toFixed(1)}deg) scale(${(1 + b * l.far * 1.4).toFixed(3)})` : ""; foot.style.opacity = dive > 0 ? 1 - smooth((dive - 0.02) / 0.2) : ""; }
        const ks = F / (F + face), lx = (W / 2 - cam.x * ks - sx) / k, ly = (H / 2 - cam.y * ks - sy) / k; label.style.transform = `translate(${lx.toFixed(2)}px, ${ly.toFixed(2)}px) scale(${(ks / k).toFixed(4)})`; label.style.opacity = 1 - smooth((dive - 0.2) / 0.25);
        const cap = fall > 0 ? lists : front, gap = R * 0.09; stage.block(cap.slab, -cam.x, -cam.y, lift - cam.z, { long: hole.long, r: R - gap, edge: half * 0.92, deep: half, colour: RED });
        stage.thing(front.ring, -cam.x, -cam.y, -cam.z, { long: hole.long, r: R + R * 0.075, edge: R * 0.085, deep: R * 0.085, colour: blend([0.97, 0.97, 0.97], PAGE, 0.2), gloss: 0.6 });
        const pill = (dx, dy, g) => [sx + dx * k, sy + dy * k, hole.long * k, (R + g) * k]; shade.push({ pill: pill(0, R * 0.32, R * 0.02), ink: [...SHADE, 0.44 * (1 - smooth((dive - 0.3) / 0.3))], blur: R * 0.5 * k }); if (!fall) shade.push({ pill: pill(0, 0, 0), ink: [0.14, 0.01, 0.02, 1], blur: 0.8 });
      }
    }
    // The arrow waits next to the button, presses it, falls in, and then shows the way
    const mx = mouse.x - W / 2, my = mouse.y - H / 2, R = hole.r, bob = sin(now * 0.0016), rest = { x: tall ? hole.long * 0.66 : hole.long + R * 0.2, y: R * (tall ? 0.42 : 0.26) }, touch = smooth(press * 0.6 + dive * 14), lead = smooth((dive - 0.3) / 0.6);
    const wait = { x: mix(rest.x + (mouse.on ? mx * 0.012 : 0), 0, touch) - cam.x, y: mix(rest.y + bob * R * 0.07 + (mouse.on ? my * 0.012 : 0), R * 0.1, touch) - cam.y, z: mix(-R * (1.25 + 0.1 * bob) + tap * R * 0.55, -R * 0.42 + max(0, cam.z) * 1.0 + 5000 * clamp((dive - 0.09) / 0.8) ** 1.7, touch) - cam.z, rx: mix(0.3, 0.25, touch), ry: mix(-0.3, -0.2, touch), rz: mix(-0.04, -0.12, touch), size: tall ? min(R * 2.1, hole.under + 37) : R * 2.6 };   // on a phone it ends where the text begins
    const orbit = at.z * 0.00105 + 0.6, guide = { x: mouse.on ? mx * 0.9 : cos(orbit) * W * 0.38, y: mouse.on ? my * 0.9 : sin(orbit) * H * 0.38, z: mix(330, 1800, at.calm), rx: 0.62, ry: -0.38, rz: 0.04 + clamp((mx * 0.9 - arrow.x) / 420, -0.7, 0.7) * (mouse.on ? 1 : 0), size: min(W, H) * 0.24 }, want = {}; for (const n in guide) want[n] = mix(wait[n], guide[n], lead);
    const ease = dive < 1 ? 1 - exp(-dt * mix(18, 9, lead)) : 1 - exp(-dt * 7); for (const n in want) arrow[n] = lastMark == null ? want[n] : mix(arrow[n], want[n], ease);
    const above = opening && dive < 0.12; if (at.calm < 0.98 || dive < 1) stage.thing((above ? front : lists).arrow, arrow.x, arrow.y, arrow.z, { size: arrow.size, rx: arrow.rx - facing(arrow.y, arrow.z), ry: arrow.ry + facing(arrow.x, arrow.z), rz: arrow.rz, colour: dive < 1 ? blend(DARK, ICE, smooth((dive - 0.05) / 0.2)) : ICE, gloss: 1 + 0.4 * smooth((dive - 0.05) / 0.2), solid: 1 - at.calm });
    if (above) { const g = max(0, -arrow.z - cam.z * 0) * 0.35; shade.push({ pill: [W / 2 + arrow.x + arrow.size * 0.27 + g * 0.5, H / 2 + arrow.y + arrow.size * 0.5 + g, 0, arrow.size * 0.24], ink: [...SHADE, 0.34], blur: arrow.size * 0.22 }); }

    if (toy?.art && toy.art !== printed) { stage.print(toy.art); printed = toy.art; }
    const show = toy && opening && s < travel ? toy.frame(dt, { dive, hit, mouse, home, cam, k, W, H, now, shade: SHADE, sky: { glow: blend(PAGE, [1, 1, 1], 0.55), room: PAGE } }) : null;
    if (!opening || dive > 0) rings(lists.ring, cam, col, { bright: 1 - at.calm * 0.86 });
    // The big words, and what the beads are doing
    if (mark !== lastMark) { for (const q of stops) if (q !== mark.scene) { q.word.style.visibility = "hidden"; q.say.style.opacity = 0; } lastMark = mark; } if (mark.scene) words(at.p, mark.scene);
    let goal = null; if (mark.scene && at.p > 0.6 && at.p < 0.985) goal = { el: mark.scene.prop, points: Pictures.points(mark.scene.draw, mark.scene.name, floor(beads.n * 0.7)) };
    else if (mark.out && pit && pit.getBoundingClientRect().top < vh * 0.98) goal = { el: pit, fall: true };
    else if (dive >= 1) { let best = 0.62; for (const f of figures) { const r = f.el.getBoundingClientRect(); if (!r.width) continue; const d = abs(r.top + r.height / 2 - vh / 2) / vh; if (d < best) { best = d; const [name, title] = f.what(); goal = { el: f.el, points: Pictures.points(name, title, floor(beads.n * 0.7)) }; } } }
    beads.aim(goal, y); const front_ = beads.move(dt, { W, H, scroll: y, ...cam, road, wide, high, calm: at.calm, mouse, burst: dive < 1 ? dive : null, bx: 0, by: 0, tints: tints(col), layer });
    const day = smooth((at.tone - 0.35) / 0.3), hold = opening ? [W / 2 - cam.x * k, H / 2 - cam.y * k, hole.long * k, hole.r * k] : null;
    stage.draw({ ...col, room: opening ? blend(PAGE.map((v) => v * 0.66), col.edge, lead) : col.edge, calm: at.calm, time: now / 1000, lamp: [W / 2 + (far[0] - cam.x) / 8.8, H / 2 + (far[1] - cam.y) / 8.8, dive < 1 ? smooth(dive * 3) : mix(1, 0.62, at.calm), dive < 1 ? mix(1, 0.78, lead) : mix(0.78, 1, day)], inside: !opening || dive > 0 ? lists : null, hole: hold, shade, shadow: SHADE, opening: show, front: opening ? front : null, beads: beads.data, count: beads.n, near: dive < 1 ? front_ : 0, lag: clamp(speed * 0.02 / F, -0.16, 0.16) });
    dress(dive < 0.55 && opening ? null : col, at.tone); hudAt(at.ms, mark);
  }
  // The bar and the time line take the colours of the moment
  function dress(col, tone) {
    const c = col || { edge: PAGE, glow: [1, 1, 1] }, dark = inkOn(c.edge), key = col ? hex(c.edge) : ""; if (key !== told) { told = key; root.style.setProperty("--now", hex(c.edge)); theme?.setAttribute("content", hex(c.edge)); }
    if (dark !== ink) { ink = dark; root.style.setProperty("--now-ink", hex(dark)); root.classList.toggle("in-dark", dark === CREAM); }
  }
  let shownMs = "", shownStop = -1;
  function hudAt(ms, mark) {
    const label = `${ms.toFixed(1)} ms`; if (label !== shownMs) { shownMs = label; clock.textContent = label; scrub.style.setProperty("--at", ms / END); if (document.activeElement !== scrub || ride) scrub.value = ms; else if (abs(scrub.value - ms) > 1) scrub.value = ms; scrub.setAttribute("aria-valuetext", label); }
    const n = stops.findLastIndex((q) => ms >= q.ms - 0.05); if (n !== shownStop) { shownStop = n; tickEls.forEach((e, i) => e.setAttribute("aria-current", String(i === n))); chapter.textContent = stops[n]?.name || ""; } hud.classList.toggle("is-on", scrollY > 8 || ride != null); hud.classList.toggle("is-small", !!mark?.stop && ride?.kind !== "play");
  }

  /* ---------- with the flight or without ---------- */

  function mode(on) {
    const keep = stops.map((q) => q.in).concat(out ? [out] : []).filter(Boolean).reverse().find((e) => e.getBoundingClientRect().top < vh * 0.5), gap = keep?.getBoundingClientRect().top;
    touring = on; root.classList.toggle("tour", on); root.classList.toggle("flat", !on); stopRide(); if (short) short.textContent = !on ? "Take the tour" : root.clientWidth < 760 ? "Skip tour" : "Skip the tour";
    if (!on) { for (const e of [page, label, foot, ...letters.map((l) => l.el)]) if (e) e.style.transform = e.style.opacity = e.style.visibility = ""; for (const q of stops) { q.say.style.opacity = ""; q.say.style.transform = ""; } ink = null; z0 = -1; hud.classList.remove("is-small"); }
    measure(); if (keep) set(top(keep) - gap); s = scrollY; lastMark = null;
  }
  return { stops, still, light, road, rings, tints, dress, inkOn, mix, clamp, smooth, blend, hex, rgb, measure, frame, fly, go, play, stopRide, mode, mouse, END, RED, ICE, CREAM, DARK, get touring() { return touring; }, get size() { return { W, H, wide, high, tall, vh }; }, watch(el, what) { figures.push({ el, what }); }, get where() { return locate(s); } };
})();
