/* page.js
   What every section shares: the view, the painter, the red dot that is the
   visitor's request, loose marbles, and sound. */
const Page = (() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, any = (a, b) => a + Math.random() * (b - a);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- colour ---------- */

  const channel = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const paint = (hex, light = hex) => ({ hex, skin: channel(hex), glow: channel(light).map((c) => Math.pow(c, 2.2)) });
  const C = { red: paint("#ff3322"), pink: paint("#ff4f8b"), blue: paint("#5b86ff", "#3d68ff"), sun: paint("#ffd23f", "#ffc42e"), mint: paint("#35e0a1", "#22dd96"), white: paint("#ffffff", "#fff6ec"), bone: paint("#f5f5f2"), card: paint("#151518"), smoke: paint("#3a3a42"), dark: paint("#0b0b0d") };
  const MIX = [C.pink, C.blue, C.sun, C.mint];

  /* ---------- view ---------- */

  const view = { w: 0, vh: 0, y: 0, top: 0, h: 0, dpr: 1, cell: 2, margin: 96, t: 0, dt: 0.016, run: 0 };
  const rect = (el) => { const r = el.getBoundingClientRect(), x = r.left + scrollX, y = r.top + scrollY; return { x, y, w: r.width, h: r.height, right: x + r.width, bottom: y + r.height, cx: x + r.width / 2, cy: y + r.height / 2 }; };
  const near = (r, pad = 240) => r.bottom > view.y - pad && r.y < view.y + view.vh + pad;

  /* ---------- painter ----------
     Sections hand over shapes and words in page coordinates; light.js draws them. */

  const MAX = 900, WORDS = 640, S = 16, W = 13, out = { shapes: new Float32Array(MAX * S), words: new Float32Array(WORDS * W), n: 0, k: 0, groups: [], lamps: [] };
  // Looks: 0 only light, 1 marble, 2 card, 3 glass, 4 flat
  function shape(x, y, hx, hy, r, angle, solid, look, c, power, alpha = 1) {
    if (out.n >= MAX || y + hx + hy < view.top - 60 || y - hx - hy > view.top + view.h + 60) return; const a = out.shapes, i = out.n++ * S;
    a[i] = x; a[i + 1] = y - view.top; a[i + 2] = hx; a[i + 3] = hy; a[i + 4] = r; a[i + 5] = angle; a[i + 6] = solid; a[i + 7] = look; a[i + 8] = c.glow[0]; a[i + 9] = c.glow[1]; a[i + 10] = c.glow[2]; a[i + 11] = power; a[i + 12] = c.skin[0]; a[i + 13] = c.skin[1]; a[i + 14] = c.skin[2]; a[i + 15] = alpha;
  }
  // A marble in flight lights the whole way it came, so its glow is a streak and not a row of dots
  function marble(m, power = 1, alpha = 1) {
    const v = Math.hypot(m.vx || 0, m.vy || 0) * view.dt, r = m.r * (m.size ?? 1); if (r < 0.6) return;
    if (v > r * 0.7 && !m.held) { const l = Math.min(v, 90) / 2, k = l / (v / view.dt); shape(m.x - m.vx * k, m.y - m.vy * k, l + 0.5, r * 0.9, 1, Math.atan2(m.vy, m.vx), 1, 0, m.c, power); shape(m.x, m.y, r, r, r, 0, 0, 1, m.c, 0, alpha); }
    else shape(m.x, m.y, r, r, r, 0, 1, 1, m.c, power, alpha);
  }
  const line = (x1, y1, x2, y2, t, solid, look, c, power, alpha) => shape((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(x2 - x1, y2 - y1) / 2 + t / 2, t / 2, t / 2, Math.atan2(y2 - y1, x2 - x1), solid, look, c, power, alpha);
  function wordAt(b, group) {
    if (out.k >= WORDS || b.y + b.hh + b.hw * Math.abs(Math.sin(b.angle)) < view.top || b.y - b.hh - b.hw * Math.abs(Math.sin(b.angle)) > view.top + view.h) return;
    const a = out.words, i = out.k * W; a[i] = b.x + b.ox; a[i + 1] = b.y + b.oy - view.top; a[i + 2] = b.hw * 2; a[i + 3] = b.hh * 2; a[i + 4] = 0; a[i + 5] = 0; a[i + 6] = 1; a[i + 7] = 1; a[i + 8] = 0; a[i + 9] = 0; a[i + 10] = 0; a[i + 11] = 0; a[i + 12] = b.angle + b.oa;
    out.groups.push({ ...group, first: out.k++, count: 1 });
  }
  // One letter out of the picture that letters.js keeps of them all
  function letterAt(b, f, c, power) {
    if (out.k >= WORDS) return; const a = out.words, i = out.k++ * W; a[i] = b.x + b.ox; a[i + 1] = b.y + b.oy - view.top; a[i + 2] = f.pw; a[i + 3] = f.ph; for (let n = 0; n < 4; n++) a[i + 4 + n] = f.uv[n]; for (let n = 0; n < 3; n++) a[i + 8 + n] = c ? c[n] : 0; a[i + 11] = c ? power : 0; a[i + 12] = b.angle + b.oa;
  }
  const lamp = (x, y, reach, power, colour) => { if (y > view.top - reach * 2 && y < view.top + view.h + reach * 2) out.lamps.push({ x, y: y - view.top, reach, power, colour }); };

  /* ---------- sound ----------
     Off until asked for. Every knock is a small marimba, higher to the right. */

  const sound = (() => {
    let ctx = null, bus = null, on = false, last = 0; const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    function toggle() {
      on = !on; if (on && !ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return (on = false); ctx = new A(); const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -18; bus = ctx.createGain(); bus.gain.value = 0.5; bus.connect(squeeze); squeeze.connect(ctx.destination); }
      if (ctx) on ? ctx.resume() : ctx.suspend(); return on;
    }
    function plink(step, vol = 0.5, x = 0.5, base = 233) {
      if (!on || !ctx) return; const now = ctx.currentTime; if (now - last < 0.014) return; last = now;
      const f = base * Math.pow(2, SCALE[clamp(Math.round(step), 0, 10)] / 12), g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, v = clamp(vol, 0.02, 0.9);
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
      for (const [k, a, d] of [[1, 1, 0.55], [3.93, 0.28, 0.12], [9.2, 0.08, 0.05]]) { const o = ctx.createOscillator(), h = ctx.createGain(); o.frequency.value = f * k; h.gain.setValueAtTime(a, now); h.gain.exponentialRampToValueAtTime(0.0008, now + d); o.connect(h); h.connect(g); o.start(now); o.stop(now + d + 0.02); }
      if (pan) { pan.pan.value = clamp(x * 2 - 1, -0.8, 0.8); g.connect(pan); pan.connect(bus); } else g.connect(bus);
    }
    function thud(vol = 0.5) { if (!on || !ctx) return; const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, now); o.frequency.exponentialRampToValueAtTime(48, now + 0.16); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24); o.connect(g); g.connect(bus); o.start(now); o.stop(now + 0.26); }
    return { toggle, plink, thud, get on() { return on; } };
  })();

  /* ---------- loose marbles ---------- */

  const loose = new Set();
  function drop(x, y, o = {}) {
    if (calm.matches) return null; if (loose.size > 130) { const [first] = loose; first.life = Math.min(first.life, first.age + 0.3); }
    const m = World.marble({ x, y, vx: any(-60, 60), vy: any(-40, 40), r: any(7, 14), c: MIX[(Math.random() * MIX.length) | 0], bounce: any(0.45, 0.68), life: any(9, 15), power: 1, ...o }); loose.add(m); return m;
  }
  function tidy() { for (const m of loose) { m.size = clamp((m.life - m.age) / 0.5, 0, 1) * clamp(m.age / 0.08, 0.3, 1); if (m.age > m.life || m.y > view.y + view.vh + 700 || m.y < view.y - 1600 || m.x < -300 || m.x > view.w + 300) { loose.delete(m); World.forget(m); } } }

  /* ---------- the dot ----------
     It always knows one place to be: the ledge that has just come into view.
     It gets there on its own, in real time, by jumping. */

  const G = 2700, el = $("#dot"), stops = [];
  const dot = { el, x: 0, y: -200, vx: 0, vy: 0, r: 40, R: 24, q: 0, qv: 0, mode: "rest", key: "", at: null, colour: C.red, tint: [...C.red.skin], tour: [], lead: null, hold: false, body: World.ball({ r: 40, bounce: 0.5, off: true }), landed: null, stop: null, watch: null, pinch: false, mood: "" };
  const smallest = () => clamp(view.w * 0.0172, 14, 27);
  // `lead` overrules the ledges for a moment, while the page scrolls after the dot
  function goal() {
    if (dot.lead) return dot.lead(); let best = null, mine = false; const run = calm.matches ? 0 : view.run * 0.38, low = view.y + view.vh * 0.76 + clamp(run, view.vh * -0.35, view.vh * 0.45), end = view.y + view.vh * 0.96;   // it looks as far ahead as the page will have moved when it lands
    for (const s of stops) { const y = s.y(); if (y == null) continue; if (y < low || !best) { best = s; mine = mine || s === dot.stop; } else { if (!mine && run >= 0) for (const o of stops) if (o === dot.stop && (o.y() ?? 1e9) < end) best = o; break; } } if (!best) return null; dot.stop = best;
    const g = best.goal(); if (calm.matches || g.y > view.y + dot.R * 0.6) return g;
    return { key: "float", hover: true, bob: 7, x: view.w - Math.max(dot.R * 1.7, view.w * 0.025), y: view.y + view.vh * 0.36 };   // nothing to stand on: it floats along at the edge
  }

  // Flights belong to the screen and landings to the page, so whoever scrolls takes the dot along and it still comes down in the right place
  function take(g, T) { Object.assign(dot, { t: 0, T, at: g, mode: "air", key: "", x0: dot.x, y0: dot.y, x1: g.x, v0: view.y, pin0: g.pin ? g.pin.y : 0, mx: 0, my: 0, bent: null }); }
  function leap(g, lift) {
    if (!dot.lead) dot.y = clamp(dot.y, view.y - dot.r * 1.6, view.y + view.vh + dot.r * 1.6);
    const dx = g.x - dot.x, room = dot.lead ? 999 : Math.max(6, Math.min(dot.y, g.y) - view.y - dot.r), up = Math.min(room, lift ?? (g.quick ? clamp(24 + Math.abs(dx) * 0.07, 28, 84) : clamp(30 + Math.abs(dx) * 0.14, 34, 170))), high = Math.min(dot.y, g.y) - up, t1 = Math.sqrt((2 * (dot.y - high)) / G), t2 = Math.sqrt((2 * (g.y - high)) / G), most = dot.lead ? 1.05 : mix(1.05, 0.42, clamp(Math.abs(view.run) / 1200, 0, 1)), k = Math.max(1, (t1 + t2) / most);
    take(g, (t1 + t2) / k); dot.fall = G * k * k; dot.vy0 = (-dot.fall * t1) / k; if (lift === undefined) dot.qv += 3;
  }
  // The page moved on while it was in the air: bend the flight instead of starting a new one
  function bend(g) {
    const dy = g.y - dot.y, vx = dot.vx, vy = dot.vy; if (dy < 40) return leap(g, 40); const T = clamp((Math.sqrt(vy * vy + 2 * G * dy) - vy) / G, 0.18, mix(0.7, 0.4, clamp(Math.abs(view.run) / 1200, 0, 1)));
    take(g, T); dot.bent = vx; dot.vy0 = vy; dot.fall = (2 * (dy - vy * T)) / (T * T);
  }
  function land() {
    const g = dot.at, hit = Math.abs(dot.vy); dot.mode = "rest"; dot.key = g.key; dot.x = g.x; dot.y = g.y; if (hit > 620) face.shut = view.t + 0.1;
    if (g.swim) { dot.mode = "swim"; dot.ball = World.marble({ x: dot.x, y: dot.y, vx: dot.vx * 0.5, vy: dot.vy * 0.6, r: g.r, bounce: 0.55, drag: 0.2, tool: true }); return; } if (g.hover) { dot.qv -= 2; g.on && g.on(hit); return; }
    dot.qv -= clamp(hit / 130, 2, 13); if (g.body) World.knock(g.body, g.x, g.y + dot.r, 0, clamp(hit * 0.34, 60, 520)); if (hit > 200) sound.plink(clamp((dot.x / view.w) * 9, 0, 9), hit / 2600, dot.x / view.w, 175);
    if (dot.landed) dot.landed(g, hit); if (g.on) { const f = g.on; g.on = null; f(hit); }
    const again = Math.min(30, (hit * hit * 0.085) / (2 * G)); if (again > 3.5 && !dot.tour.length && dot.mode === "rest") leap({ ...g, on: null }, again);
  }
  // A short errand for a demo: a list of places to touch, then back to the ledge
  function send(list) { if (calm.matches || document.documentElement.classList.contains("flat")) { list.forEach((s) => s.on && s.on(0)); return; } dot.tour = [...list]; if (dot.mode === "rest") next(); }
  const next = () => { const s = dot.tour.shift(); if (s) { const p = typeof s.to === "function" ? s.to() : s.to; leap({ ...s, ...p, key: "tour" }, s.lift); } };
  // From now on it is a loose ball like any other
  function release(vx, vy, o) { dot.ball = World.marble({ x: dot.x, y: dot.y, vx, vy, r: dot.r, bounce: 0.6, drag: 0.1, ...o }); dot.mode = "free"; dot.tour = []; }
  const recall = () => { if (dot.ball) World.forget(dot.ball); dot.ball = null; };

  function stepDot(dt) {
    if (dot.tour.length && (dot.y < view.y - 260 || dot.y > view.y + view.vh + 260)) dot.tour = [];
    const g = dot.want = goal(); if (!g) return; const size = (dot.mode === "air" && dot.at ? dot.at.r : g.r) || dot.R;
    dot.r += (size - dot.r) * Math.min(1, dt * (dot.r > size ? 5 : 9));
    if (dot.mode === "held") { const k = Math.min(1, dt * 30), x = dot.hx + scrollX, y = dot.hy + view.y; dot.vx = mix(dot.vx, (x - dot.x) / dt, 0.3); dot.vy = mix(dot.vy, (y - dot.y) / dt, 0.3); dot.x += (x - dot.x) * k; dot.y += (y - dot.y) * k; }
    else if (dot.mode === "free") { const m = dot.ball; dot.x = m.x; dot.y = m.y; dot.vx = m.vx; dot.vy = m.vy; const gone = m.y > view.y + view.vh + 60 || m.y < view.y - 900 || m.x < -40 || m.x > view.w + 40; if (gone || (!dot.hold && (m.age > 1.9 || (m.age > 0.5 && m.still > 0.15)))) { recall(); dot.hold = false; dot.x = clamp(dot.x, -30, view.w + 30); leap(g); } }
    else if (dot.mode === "swim") { const m = dot.ball; dot.x = m.x; dot.y = m.y; dot.vx = m.vx; dot.vy = m.vy; m.r = dot.r; if (g.key !== dot.key || dot.tour.length || m.y > g.floor + 60) { recall(); g.key !== dot.key ? leap(g) : (dot.key = "", (dot.mode = "rest")); } }
    else if (dot.mode === "air") {
      const a = dot.at, t = Math.min((dot.t += dt), dot.T), s = t / dot.T, e = s * s * (3 - 2 * s), was = dot.x; if (a.pin) dot.my = a.pin.y - dot.pin0; else if (a.key === g.key) { dot.mx = g.x - a.x; dot.my = g.y - a.y; }
      dot.x = (dot.bent === null ? mix(dot.x0, dot.x1, s) : dot.x0 + dot.bent * t * (1 - s) ** 2 + (dot.x1 - dot.x0) * e) + dot.mx * e; dot.y = dot.y0 + dot.vy0 * t + 0.5 * dot.fall * t * t + dot.my * e + (dot.lead ? 0 : (view.y - dot.v0) * (1 - e)); dot.vx = (dot.x - was) / dt; dot.vy = dot.vy0 + dot.fall * t;
      if (s >= 1) { a.x += dot.mx; a.y += dot.my; land(); if (dot.mode === "rest" && dot.tour.length) next(); }
      else if (a.key === "tour") { const y = a.y - view.y; if (y < -260 || y > view.vh + 260) { dot.tour = []; leap(g); } }   // the errand is out of sight
      else if (a.key !== g.key && !dot.tour.length && dot.t > 0.08 && !(a.pin && g.pin)) bend(g);
    } else if (dot.tour.length) next();
    else if (dot.key !== g.key) leap(g);
    else { const k = g.hover ? Math.min(1, dt * 7) : 1; dot.x += (g.x - dot.x) * k; dot.y += (g.y + (g.hover && !calm.matches ? Math.sin(view.t * 2.1) * (g.bob ?? 5) : 0) - dot.y) * k; if (g.body && !g.hover && !g.body.off) dot.y += g.body.oy; dot.vx = g.vx || 0; dot.vy = 0; }
    dot.qv += (-dot.q * 520 - dot.qv * 17) * dt; dot.q = clamp(dot.q + dot.qv * dt, -0.42, 0.3); look(dt);
    for (let i = 0; i < 3; i++) dot.tint[i] += (dot.colour.skin[i] - dot.tint[i]) * Math.min(1, dt * 6);
    const b = dot.body; b.off = dot.mode === "free" || dot.mode === "swim"; b.vx = dot.vx; b.vy = dot.vy; b.x = dot.x; b.y = dot.y; b.r = b.hw = b.hh = dot.r;
  }
  function place(quiet) { const g = goal(); if (!g) return; recall(); Object.assign(dot, { x: g.x, y: g.y, r: g.r || dot.R, mode: "rest", key: g.key, q: 0, qv: 0, tour: [] }); if (!quiet) showDot(); }

  /* ---------- its face ----------
     Two eyes on a ball. They look where it is going, at the pointer, or just around. */

  const eyes = $$(".eye", el), mouth = $(".mouth", el), face = { x: 0.16, y: 0.12, gx: 0, gy: 0, wide: 1, open: 1, fear: 0, next: 0, blink: 3, shut: 0 };
  function look(dt) {
    const g = dot.want, w = dot.watch, v = Math.hypot(dot.vx, dot.vy), held = dot.mode === "held", fly = held || (dot.mode !== "rest" && v > 160), lost = dot.mode === "rest" && g && g.body && g.body.off; let x, y, wide = 1, fear = 0;
    if (fly) { const k = Math.min(1, v / 420) / (v || 1); x = dot.vx * k; y = dot.vy * k; fear = held ? 0.6 : smooth(620, 1350, dot.vy) || (dot.hold ? 0.7 : 0); wide = 1.06 + fear * 0.3; }
    else if (lost) { x = 0; y = 1; fear = 0.8; wide = 1.3; }
    else if (w) { const dx = w.x - dot.x, dy = w.y - dot.y, l = Math.hypot(dx, dy) || 1, k = 1 / (l + 90); x = dx * k; y = dy * k; if (l < dot.r * 1.4) wide = 1.16; }
    else if (g && g.look) [x, y] = g.look;
    else { if (view.t > face.next) { face.next = view.t + any(0.7, 2.8); face.gx = any(-0.95, 0.95); face.gy = any(-0.45, 0.7); } x = face.gx; y = face.gy; }
    if (dot.mood === "scared") { fear = Math.max(fear, 0.9); wide = 1.3; x += Math.sin(view.t * 41) * 0.09; }
    if (view.t > face.blink) { face.shut = Math.max(face.shut, view.t + 0.1); face.blink = view.t + any(1.6, 5); }
    const k = Math.min(1, dt * (fly ? 20 : 11)); face.x += (x - face.x) * k; face.y += (y - face.y) * k; face.wide += (wide - face.wide) * k; face.fear += (fear - face.fear) * Math.min(1, dt * 14); face.open += ((dot.pinch || view.t < face.shut ? 0.1 : 1) - face.open) * Math.min(1, dt * 40);
  }
  // Turned like a globe: what looks away gets narrow
  function showFace() {
    const p = face.y * 0.62 - 0.1, cp = Math.cos(p), sp = Math.sin(p); eyes.forEach((e, i) => { const a = face.x * 0.68 + (i ? 0.37 : -0.37); e.style.transform = `translate(${(Math.sin(a) * cp * 46).toFixed(1)}px,${(sp * 46).toFixed(1)}px) scale(${(Math.max(0.3, Math.cos(a)) * face.wide).toFixed(3)},${(cp * face.wide * face.open).toFixed(3)})`; });
    const a = face.x * 0.68, q = p + 0.52; mouth.style.transform = `translate(${(Math.sin(a) * Math.cos(q) * 46).toFixed(1)}px,${(Math.sin(q) * 46).toFixed(1)}px) scale(${(face.fear * Math.cos(a)).toFixed(3)},${face.fear.toFixed(3)})`; if (dot.mood !== dot.worn) { dot.worn = dot.mood; el.classList.toggle("is-happy", dot.mood === "happy"); }
  }
  function showDot() {
    const v = Math.hypot(dot.vx, dot.vy), fast = dot.mode === "air" || dot.mode === "free" || dot.mode === "swim", s = fast ? clamp(v / 7000, 0, 0.24) : 0, a = Math.atan2(dot.vy, dot.vx), k = dot.r / 50, low = (dot.mode === "rest" && !(dot.want && dot.want.hover) ? -dot.q : 0) * dot.r;
    el.style.transform = `translate3d(${dot.x.toFixed(2)}px,${(dot.y + low).toFixed(2)}px,0) scale(${(k * (1 - dot.q * 0.7)).toFixed(4)},${(k * (1 + dot.q)).toFixed(4)}) rotate(${a.toFixed(3)}rad) scale(${(1 + s).toFixed(3)},${(1 - s * 0.7).toFixed(3)}) rotate(${(-a).toFixed(3)}rad)`;
    el.style.setProperty("--c", `rgb(${dot.tint.map((c) => Math.round(c * 255)).join(" ")})`); showFace();
  }

  /* ---------- solids: every [data-solid] element, measured ---------- */

  const solids = [], pins = [];
  // Where a ball of radius r comes to rest when it is let down onto a body at x
  function restOn(b, x, r) { let y = b.y + b.oy - b.hh - (b.angle ? Math.abs(Math.sin(b.angle)) * b.hw : 0) - r - 6; const end = b.y + b.hh + r; for (let i = 0; i < 300 && y < end; i++) { const d = World.probe(b, x, y).d - r; if (d < 0.35) return y; y += clamp(d, 0.4, 5); } return b.y - b.hh - r; }

  return { $, $$, node, clamp, mix, smooth, any, calm, paint, C, MIX, view, rect, near, out, shape, marble, line, wordAt, lamp, sound, loose, drop, tidy, letterAt, dot, stops, goal, leap, send, release, recall, stepDot, place, showDot, smallest, solids, pins, restOn };
})();
