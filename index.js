/* index.js
   Directs the day: reads the scroll, moves the camera, changes the light, walks the
   engineer from place to place and keeps the clock. The words are in index.html, the
   colours in index.css, what the crowd does in acts.js, who they are in crowd.js and how
   they are drawn in people.js. */
(() => {
  "use strict";
  const { $, $$, node } = Page, { V, board, make } = Acts, { S, forms, W, H, D } = Crowd, { hex, mix, sat, smooth, camera, STRIDE } = People, { min, max, abs, sin, round, floor, exp, hypot, atan2, PI } = Math;
  const root = document.documentElement; clearTimeout(window.plain); root.classList.add("js");
  const still = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-aspect-ratio: 1/1)"), canvas = $("#crowd"), sky = $("#sky"), lid = $("#lid"), over = $("#over");
  const { wide, tall, slim, ribbon } = forms;

  /* ---------- the day ----------
     How the crowd stands in each part. Two values in a list are for wide and tall screens.
     `cols` is how many people fit across, `hold` which edge of the crowd is pinned to the
     layout. Projects have one entry for all of them: on a wide screen the shape of the
     place that index.css gives them decides how the crowd stands. */
  const DAY = {
    hero: { form: [wide, slim], cols: [46, 38.6], pitch: 0.15, time: 540, turn: PI },
    about: { form: [tall, slim], cols: [25, 38.6], pitch: 0.12, yaw: [-0.26, 0], time: 600, turn: PI * 0.92 },
    ask: { form: [wide, tall], cols: [38, 24], pitch: 0.2, hold: "top", time: 720 },
    project: { form: [null, slim], cols: [54, 38.6], pitch: 0.14, time: 780, until: 1080, turn: PI },
    more: { form: [wide, slim], cols: [54, 38.6], pitch: 0.15, time: 1110 },
    load: { form: [wide, slim], cols: [46, 38.6], pitch: 0.2, time: 1260 },
    proof: { form: [wide, slim], cols: [46, 38.6], pitch: 0.15, time: 1330 },
    jobs: { form: [tall, slim], cols: [27, 38.6], pitch: 0.14, time: 1430 },
    stack: { form: [ribbon, ribbon], cols: [62, 31], pitch: 0.14, time: 1800 },
    contact: { form: [wide, slim], cols: [46, 38.6], pitch: 0.15, time: 1980, nat: 1 },
  };
  // A project in index.html holds nothing but words, so its place for the crowd is added here.
  // Whatever is not a list, the tools or a link stays together under the title.
  for (const el of $$(".project")) { const rest = $$(":scope > :is(ul, .built, .go)", el), say = node("div", {}, ...[...el.children].filter((e) => !rest.includes(e))); el.classList.add("scene"); el.dataset.scene = "project"; el.replaceChildren(node("div", { className: "stand" }), node("i", { className: "spot" }), node("div", { className: "project__pin" }, say, ...rest)); }
  // Any colour CSS can write, as red, green and blue
  const ink = document.createElement("canvas").getContext("2d"), rgb = (c) => { ink.fillStyle = "#888"; ink.fillStyle = c; return hex(ink.fillStyle); };
  const scenes = $$(".scene").filter((el) => DAY[el.dataset.scene]).map((el) => { const name = el.dataset.scene, css = getComputedStyle(el), read = (v) => css.getPropertyValue(v).trim(), tone = ["--t1", "--t2", "--t3"].flatMap((v) => rgb(read(v))); return { el, name, nat: 0, ...DAY[name], sky: read("--sky"), rgb: rgb(read("--sky")), tones: new Float32Array([...tone, ...tone, ...tone]), act: make[name](el), stand: $(".stand", el), spot: $(".spot", el) }; });
  const acts = Object.fromEntries(scenes.map((s) => [s.name, s.act])), same = (name) => scenes.filter((s) => s.name === name);
  for (const { name, until } of scenes) if (until) same(name).forEach((s, k, all) => { s.time = mix(s.time, until, k / max(1, all.length - 1)); s.until = 0; });
  const pick = (v) => (Array.isArray(v) ? v[narrow.matches ? 1 : 0] : v);

  /* ---------- without WebGL the page is a normal page ---------- */

  let R = null; try { R = People.create(canvas); } catch (e) { console.warn("The crowd cannot be drawn here.", e); }
  root.classList.toggle("no-gl", !R); V.live = !!R; S.calm = still.matches; still.addEventListener("change", () => { S.calm = still.matches; });
  for (const e of $$("#year")) e.textContent = new Date().getFullYear();

  /* ---------- layout to world ---------- */

  let w = 1, h = 1, dpr = 1, cap = 2, vh = 1, rem = 1;
  function measure() {
    me.k = narrow.matches ? 1.85 : 1; rem = parseFloat(getComputedStyle(root).fontSize) / 16; w = canvas.clientWidth; h = canvas.clientHeight; vh = window.innerHeight; dpr = min(cap, devicePixelRatio || 1); const cw = round(w * dpr), ch = round(h * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    V.w = w; V.h = vh; V.wide = !narrow.matches; V.floor = vh - (V.wide ? 0 : 72);                     // on tall screens the menu sits at the bottom
    // a project that fits the window stands still while the crowd plays, a longer one scrolls
    const pins = V.wide ? $$(".project__pin") : []; $$(".project.is-long").forEach((e) => e.classList.remove("is-long")); pins.filter((e) => e.offsetHeight > vh + 4).forEach((e) => e.parentElement.classList.add("is-long"));
    const y0 = scrollY; for (const l of links) l.y = $(l.hash).getBoundingClientRect().top + y0;
    for (const s of scenes) {
      const box = s.el.getBoundingClientRect(); s.top = box.top + y0; s.end = s.top + box.height; const e = s.stand, r = { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }, beside = r.w < w * 0.7, f = s.f = pick(s.form) || (beside ? tall : wide), free = !DAY[s.name].form[0] && !narrow.matches && beside; s.rect = r;
      // As large as `cols` says, but never so large that bold letters lose a row, and never so
      // small that the crowd leaves a gap at the sides or at the top
      const block = f === wide || f === tall, bar = r.y < 10 ? 74 * rem : 0; let scale = r.w / ((free ? 30 : pick(s.cols)) * W); if (block && !s.hold) scale = max(min(scale, (r.h - bar) / (11.2 * H * 0.93)), (r.h + (r.y > 4 ? 0 : 20)) / ((f.rows - 0.6) * H * 0.93)); if (f !== ribbon) scale = max(scale, r.w / ((f.cols - 1.4) * W));
      const cx = r.x + r.w / 2, at = s.hold === "top" ? [0, (f.rows - 1) * H + 1.62, -(f.rows - 1) * D] : [0, 0, 1.1], on = s.hold === "top" ? [cx, r.y] : [cx, r.y + r.h];
      s.shot = { at, on, scale, yaw: free ? (cx < w / 2 ? -0.22 : 0.22) : pick(s.yaw) || 0, pitch: s.pitch, fov: s.fov || 0.46 }; const cam = camera({ w, h, ...s.shot });
      // which rows can be seen, so that words land in the middle of them
      let lo = 99, hi = -1; for (let k = 0; k < f.rows; k++) { const y = cam.project(0, k * H + 1.0, -k * D)[1]; if (y > max(r.y + bar, 0) && y < min(V.floor, r.y + r.h + 6)) { lo = min(lo, k); hi = max(hi, k); } } s.rows = max(1, hi - lo + 1); s.mid = (lo + hi) / 2 + (s.rows > 12 ? 0.4 : 0); s.across = min(f.cols, r.w / (max(scale, cam.project(0, lo * H + 1, -lo * D)[2]) * W));
      const back = cam.project(0, (f.rows - 1) * H + 1.6, -(f.rows - 1) * D)[1]; s.fade = s.hold || f === ribbon ? [-9000, -9100] : [max(h * 0.15, back + h * 0.17), max(-h * 0.03, back - 4)];
      // text that scrolls up behind the crowd stays hidden once it is there: the lid has the colour of the sky
      s.lid = s.hold || r.w < w * 0.9 || r.y > vh * 0.2 && !narrow.matches ? 0 : narrow.matches && s.name === "load" ? r.y + r.h + 78 : r.y + r.h * (f === ribbon ? 0.3 : 0.55);
      // the engineer stands where the layout says, on the floor in front of the crowd
      if (s.name === "hero") s.queue = floorAt(cam, cx, r.y + r.h + (narrow.matches ? 20 : 34 * rem))?.[1] || 3;
      s.me = null; if (s.turn != null && s.spot?.offsetParent) { const b = s.spot.getBoundingClientRect(), p = floorAt(cam, b.left + b.width / 2, b.bottom + y0 - s.top); if (p) s.me = { x: p[0], z: p[1], turn: s.turn }; } s.cam = cam;
    }
    // where he waits when a part does without him: just outside the picture
    scenes.forEach((s, i) => { if (!s.me) { const n = scenes[i - 1]?.me || scenes[i + 1]?.me, side = 1; s.me = { x: side * (s.rect.w / s.shot.scale / 2 + 5), z: n ? n.z : 8, turn: PI, away: true }; } });
  }
  function floorAt(cam, px, py) { let lo = 0.8, hi = cam.dist - 4; if (cam.project(0, 0, lo)[1] > py) return null; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (cam.project(0, 0, m)[1] < py) lo = m; else hi = m; } const a = cam.project(0, 0, lo), b = cam.project(1, 0, lo); return [(px - a[0]) / (b[0] - a[0]), lo]; }

  /* ---------- things on the floor ---------- */

  const boxes = new Float32Array(16 * 160), strokes = new Float32Array(12 * 4600), self = new Float32Array(STRIDE); let nb = 0, ns = 0;
  function box(x, y, z, bw, bh, bd, c, { r = 0.04, glow = 0, yaw = 0, tilt = 0 } = {}) { const o = nb++ * 16; boxes[o] = x; boxes[o + 1] = y + bh / 2; boxes[o + 2] = z; boxes[o + 3] = yaw; boxes[o + 4] = bw / 2; boxes[o + 5] = bh / 2; boxes[o + 6] = bd / 2; boxes[o + 7] = r; boxes[o + 8] = c[0]; boxes[o + 9] = c[1]; boxes[o + 10] = c[2]; boxes[o + 11] = glow; boxes[o + 12] = tilt; }
  function put(ax, ay, az, r, bx, by, bz, soft, c, cover, k) { if (ns >= 4600) return; const o = ns++ * 12; strokes[o] = ax; strokes[o + 1] = ay; strokes[o + 2] = az; strokes[o + 3] = r; strokes[o + 4] = bx; strokes[o + 5] = by; strokes[o + 6] = bz; strokes[o + 7] = soft; strokes[o + 8] = c[0] * k; strokes[o + 9] = c[1] * k; strokes[o + 10] = c[2] * k; strokes[o + 11] = cover * k; }
  const shade = (x, z, rx, rz, c, k) => put(x - rx, 0.02, z - rz, 0.01, x + rx, 0.02, z + rz, -2, c, 1, k);
  const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const C = { white: hex("#f7f4ee"), steel: hex("#c9cedd"), ink: hex("#23202f"), glow: hex("#eaf3ff"), off: hex("#2a2d52"), green: hex("#19e08c"), amber: hex("#ffb52e"), red: hex("#ff3b52"), cream: hex("#fff7dc"), rack: hex("#3a4180"), rackOn: hex("#e8ecff") };

  /* ---------- the light ----------
     Every part has one flat colour. The next one starts where its section starts, so
     it climbs the screen with the scroll and nothing in between is ever muddy. */

  const tints = scenes.filter((s, i) => !i || s.sky !== scenes[i - 1].sky), theme = $("meta[name=theme-color]"); let from = tints[0], to = tints[0], edge = -1e4;
  const reached = (y, soft = 24) => sat((y - edge) / soft + 0.5);
  function light() {
    let k = 0; for (let i = 1; i < tints.length && tints[i].top < scrollY + h; i++) k = i; to = tints[k]; from = tints[max(0, k - 1)]; edge = k ? to.top - scrollY : -1e4; S.edge = edge; S.turn = k;
    const css = edge <= 0 ? to.sky : `linear-gradient(${from.sky} ${edge.toFixed(1)}px, ${to.sky} ${edge.toFixed(1)}px)`; if (light.css !== css) light.css = sky.style.background = lid.style.background = css;
  }

  /* ---------- the clock in the corner ---------- */

  const day = $("#clockDay"), time = $("#clockTime"), links = $$(".bar__nav a").filter((a) => $(a.hash) || a.remove()); let shown = "";       // a part that is not on the page leaves the menu too
  function clock(i, f, cur) {
    const a = scenes[i], b = scenes[min(i + 1, scenes.length - 1)], m = round(mix(a.time, b.time, f)), old = cur.name === "jobs", d = old ? "Before that" : m >= 1440 ? "The day after" : "Launch day", t = old ? acts.jobs.year : `${String(floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    if (shown === d + t) return; shown = d + t; day.textContent = d; time.textContent = t;
  }

  /* ---------- the pointer ---------- */

  const P = S.pointer; P.idle = 99; const UI = "a, button, input, select, textarea, label, form, .card, .bar";
  addEventListener("pointermove", (e) => { P.x = e.clientX; P.y = e.clientY; P.on = true; P.idle = 0; P.ui = !!e.target.closest?.(UI); }, { passive: true });
  addEventListener("pointerdown", (e) => { P.x = e.clientX; P.y = e.clientY; P.on = true; P.idle = 0; P.ui = !!e.target.closest?.(UI); }, { passive: true });
  document.addEventListener("pointerleave", () => { P.on = false; }); addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") setTimeout(() => { P.on = false; }, 900); }); addEventListener("pointercancel", () => { P.on = false; });
  document.addEventListener("click", (e) => { if (!R || e.target.closest(UI)) return; const c = scenes[now_], i = Crowd.nearest(e.clientX, e.clientY, 0.95); if (abs(me.sx - e.clientX) < me.size * 0.5 && abs(me.sy - e.clientY) < me.size) { me.hello = S.t + 1.8; return; } if (i >= 0 && !c.act.tap?.(i)) Crowd.push(e.clientX, e.clientY); });

  /* ---------- one frame ---------- */

  const me = { x: 0, z: 0, yaw: PI, stride: 0, step: 0, hello: 0, wave: 0, sx: -999, sy: 0, size: 0, look: 0 }; let pos = -1, now_ = -1, last = 0, t = 0, slow = 0, count = 0; const tones = new Float32Array(54);
  const target = () => { const y = scrollY; let k = 0; for (let i = 1; i < scenes.length; i++) { const f = sat((y + vh * 0.86 - scenes[i].top) / (vh * 0.72)); if (f <= 0) break; k = i - 1 + f; if (f < 1) break; } return k; };
  function frame(ms) {
    requestAnimationFrame(frame); if (document.hidden) { last = ms; return; } const real = (ms - last) / 1000 || 0.016, dt = min(0.05, max(0.001, real)); last = ms; t += dt; P.idle += dt;
    // Too slow for this machine? Draw fewer pixels.
    if (++count > 50) { slow = real > 0.026 ? slow + 1 : max(0, slow - 0.5); if (slow > 40 && cap > 0.8) { cap = max(0.8, min(cap, devicePixelRatio || 1) * 0.8); slow = 0; count = 0; measure(); } }
    const goal = target(); pos = pos < 0 || still.matches ? goal : pos + (goal - pos) * (1 - exp(-dt * 8)); if (abs(goal - pos) < 0.0005) pos = goal;
    const i = min(scenes.length - 1, floor(pos)), f = pos - i, e = smooth(0, 1, f), a = scenes[i], b = scenes[min(i + 1, scenes.length - 1)], cur = round(pos), c = scenes[cur];
    S.a = a.f; S.b = b.f; S.w = f; light(); S.nat = mix(a.nat, b.nat, e); S.fade = [mix(a.fade[0], b.fade[0], e), mix(a.fade[1], b.fade[1], e)]; S.t = t;
    if (cur !== now_) { if (now_ >= 0) scenes[now_].act.leave(); board.clear(); S.look = null; now_ = cur; V.cols = c.across; V.rows = c.rows; V.mid = c.mid; c.act.enter(); root.dataset.scene = c.name; theme.content = c.sky; const here = links.filter((l) => l.y <= c.top + 2).pop(); links.forEach((l) => l.toggleAttribute("aria-current", l === here)); }
    over.classList.toggle("is-away", min(f, 1 - f) > 0.1);                                           // labels belong to one part only
    // on tall screens they run down into the gap between two parts, and back up with the next one
    const drop = narrow.matches && a.lid && b.lid ? sin(e * PI) * vh * 0.2 : 0;
    const lh = `${round(mix(a.lid, b.lid, e) + drop)}px`; if (lid.style.height !== lh) lid.style.height = lh; clock(i, f, c);
    // the camera glides from one part's picture to the next
    const A = a.shot, B = b.shot, m = (x, y) => mix(x, y, e), cam = camera({ w, h, at: A.at.map((v, k) => m(v, B.at[k])), on: A.on.map((v, k) => m(v, B.on[k]) + k * drop), scale: exp(m(Math.log(A.scale), Math.log(B.scale))), yaw: m(A.yaw, B.yaw) + (still.matches ? 0 : sin(t * 0.17) * 0.008), pitch: m(A.pitch, B.pitch), fov: m(A.fov, B.fov) });
    if (P.ui) P.on = false; P.peek = c.name !== "load";
    engineer(dt, a, b, f, e, cam); const L = acts.load?.line, HL = acts.hero?.line, heroK = a.name === "hero" ? 1 - smooth(0.05, 0.5, f) : 0, loadK = (a.name === "load" ? 1 - smooth(0.1, 0.6, f) : 0) + (b.name === "load" ? smooth(0.4, 0.95, f) : 0);
    floorPlan(c, cam, HL, L); c.act.step(dt); board.step(); const n = Crowd.step(dt, t, cam, { w, h });
    if (!R) return;
    nb = ns = 0; props(a, b, e, heroK, loadK, cam); halo(); if (heroK > 0) HL.draw(put, { wait: C.cream, go: C.white, done: C.green, lost: C.red }, dotSize(cam)); if (loadK > 0) L.draw(put, { wait: C.amber, go: C.white, done: C.green, lost: C.red }, dotSize(cam));
    tones.set(from.tones, 0); tones.set(to.tones, 27); const dark = (s) => (s.name === "load" || s.name === "jobs" ? 1 : 0), night = mix(dark(from), dark(to), reached(mix(a.rect.y + a.rect.h / 2, b.rect.y + b.rect.h / 2, e), vh * 0.6));
    // where the crowd has something to say in true colours, it stands in the shade and only the letters shine
    const hush = 1 - 0.5 * mix(a.name === "contact" ? 1 : 0, b.name === "contact" ? 1 : 0, e), lamp = [1.07 - night * 0.6, 1.0 - night * 0.55, 0.93 - night * 0.3], air = [mix(0.6, 0.3, night), mix(0.56, 0.32, night), mix(0.64, 0.62, night)];
    R.draw({ vp: cam.vp, eye: cam.eye, time: t, calm: still.matches, tones, bg: [from.rgb, to.rgb], edge: (h - edge) * dpr, lamp, air, key: lamp.map((v) => v * hush), sky: air.map((v) => v * hush), sun: [-0.42, 0.64, 0.64], folk: Crowd.folk, count: n, runs: Crowd.runs, close: cam.project(0, 5, -4)[2] * dpr > 112, self: me.size > 0 ? self : null, boxes, boxCount: nb, strokes, strokeCount: ns });
    root.classList.toggle("is-over", P.on && !P.ui && Crowd.nearest(P.x, P.y, 0.8) >= 0);
  }
  const dotSize = (cam) => 3.1 / cam.project(0, 0, 4)[2] * (narrow.matches ? 0.8 : 1);

  /* ---------- the engineer ---------- */

  function engineer(dt, a, b, f, e, cam) {
    const x = mix(a.me.x, b.me.x, e), z = mix(a.me.z, b.me.z, e), vx = (x - me.x) / dt, vz = (z - me.z) / dt, v = min(9, hypot(vx, vz)); if (hypot(x - me.x, z - me.z) > 12) { me.x = x; me.z = z; }
    const going = sat(v / 1.4) * (still.matches ? 0 : 1), rest = f < 0.5 ? a.me.turn : b.me.turn; me.x = x; me.z = z; me.step += v * dt * 3.4; me.stride += (going * 0.85 - me.stride) * (1 - exp(-dt * 10));
    const [sx, sy, ss] = cam.project(x, 0.85 * me.k, z); me.sx = sx; me.sy = sy; me.size = sx < -200 || sx > w + 200 ? 0 : ss * 1.7 * me.k; const near = P.on && !P.ui && hypot(P.x - sx, P.y - sy) < max(70, ss * 1.1), hello = near || me.hello > S.t || (scenes[now_]?.name === "contact" && S.t % 9 < 1.8);
    let want = going > 0.3 ? atan2(vx, vz) : hello ? 0 : rest, d = ((want - me.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; me.yaw += d * (1 - exp(-dt * 9)); me.wave += ((hello && going < 0.3 ? 1 : 0) - me.wave) * (1 - exp(-dt * 9)); const busy = acts.hero?.running && f < 0.5;
    self.set([x, 0, z, me.yaw, 0, 0, 1, me.wave, 0, 0, 0, 0, hello ? sat((P.x - sx) / 300) * 0.4 : sin(t * 0.6) * 0.12, hello ? 0 : 0.26 + (busy ? sin(t * 22) * 0.02 : 0), 1, scenes[now_]?.name === "hero" && !acts.hero.running && S.t < Crowd.until.cheer[0] ? 1 : 0, 2, 0, 0, 96, 1, 0, reached(sy), -1, me.step, 1.08 * me.k, me.stride > 0.04 ? me.stride : 0, 0]);
  }

  /* ---------- where requests wait and who takes them ---------- */

  const rack = { step: 3, size: 1, z: 7, x: [] };
  function floorPlan(c, cam, HL, L) {
    if (c.name === "hero") { const s = c.me, q = me.k, per = narrow.matches ? 62 : 112, gx = narrow.matches ? 0.3 : 0.32, gz = narrow.matches ? 0.34 : 0.4, x0 = s.x - 1.5 * q; HL.place = { slot: (n) => { const r = floor(n / per), k = n - r * per; return [x0 - (r % 2 ? per - 1 - k : k) * gx, 0.14, c.queue - r * min(gz, (c.queue - 1.2) / 10)]; }, door: () => [s.x, 1.05 * q, s.z - 0.8 * q] }; }
    if (c.name === "load") {
      const unit = narrow.matches ? c.rect.w / c.cam.project(0, 0, 9.5)[2] / 8.5 : 3.1, big = narrow.matches ? unit * 0.52 : 1; rack.step = unit; rack.size = big; rack.z = narrow.matches ? 9.5 : 8.4; rack.x = L.servers.map((_, k) => (k - 3.5) * unit); const per = narrow.matches ? 66 : 108, gx = narrow.matches ? 0.36 : 0.35, gz = narrow.matches ? 0.36 : 0.44, z0 = rack.z - 1.4 * big - 0.9;
      L.place = { slot: (n) => { const r = floor(n / per), k = n - r * per, q = (r % 2 ? per - 1 - k : k) - (per - 1) / 2; return [q * gx, 0.14, z0 - r * gz]; }, door: (s) => [rack.x[s.i], 1.2 * big, rack.z] };
      const pin = c.el.firstElementChild.nextElementSibling.getBoundingClientRect(); L.servers.forEach((s, k) => { const [x, y, u] = cam.project(rack.x[k], 1.0 * big, rack.z), el = acts.load.buttons[k]; el.style.transform = `translate(${(x - pin.left).toFixed(1)}px, ${(y - pin.top).toFixed(1)}px) translate(-50%, -50%)`; el.style.width = `${max(34, u * big * 2.1).toFixed(0)}px`; el.style.height = `${max(44, u * big * 2.5).toFixed(0)}px`; });
    }
  }

  function props(a, b, e, heroK, loadK, cam) {
    let glow = 0; const at = (x, y, z) => { glow = reached(cam.project(x, y, z)[1]); }, tone = (j) => { const p = from.tones, q = to.tones, o = j * 3; return blend([p[o], p[o + 1], p[o + 2]], [q[o], q[o + 1], q[o + 2]], glow); };
    // the rail in front of the first row
    const hw = mix(a.f.cols, b.f.cols, e) * W / 2 + 0.2; at(0, 0.3, 0.72); box(0, -0.02, 0.72, hw * 2, 0.62, 0.16, blend(tone(0), tone(1), 0.3), { r: 0.05, glow: 1 }); box(0, 0.58, 0.74, hw * 2, 0.09, 0.24, blend(tone(0), tone(1), 0.85), { r: 0.045, glow: 1 }); shade(0, 1.5, hw * 1.25, 1.1, tone(0), 0.32);
    at(me.x, 0, me.z); if (me.size) shade(me.x, me.z + 0.04, 0.5 * me.k, 0.34 * me.k, blend(tone(0), [0, 0, 0], 0.3), 0.5);
    if (heroK > 0.01) {
      const s = scenes[0].me, q = me.k * heroK, y = (v) => v * q, z = s.z - 0.72 * q, on = blend(C.glow, C.green, acts.hero.running ? 0.6 : 0); shade(s.x, z, 1.15 * q, 0.6 * q, blend(tone(0), [0, 0, 0], 0.3), 0.45 * heroK);
      box(s.x, y(0.66), z, 1.5 * q, 0.06 * q, 0.66 * q, C.white, { r: 0.03 }); for (const p of [-0.66, 0.66]) box(s.x + p * q, 0, z, 0.06 * q, y(0.66), 0.5 * q, C.steel, { r: 0.02 });
      box(s.x, y(0.72), z + 0.02, 0.5 * q, 0.03 * q, 0.32 * q, C.steel, { r: 0.014 }); box(s.x, y(0.74), z - 0.2 * q, 0.52 * q, y(0.36), 0.03 * q, C.ink, { r: 0.014, tilt: -0.2 }); box(s.x, y(0.76), z - 0.18 * q, 0.47 * q, y(0.31), 0.02 * q, on, { r: 0.01, glow: 1, tilt: -0.2 }); box(s.x + 0.52 * q, y(0.72), z, 0.1 * q, y(0.13), 0.1 * q, C.red, { r: 0.04 });
      put(s.x, y(0.95), z - 0.1, 1.3 * q, s.x, y(0.95), z - 0.1, 2, on, 0, 0.22 * heroK);
    }
    if (loadK > 0.01) for (const s of acts.load.line.servers) {
      const x = rack.x[s.i], q = rack.size * loadK, up = s.on && !s.boot, k = 1, c = !s.on ? C.off : s.boot ? C.amber : s.busy ? C.green : C.glow; if (x == null) continue; shade(x, rack.z + 0.1, 0.95 * q, 0.6 * q, [0, 0, 0], 0.6 * k);
      box(x, 0, rack.z, 1.5 * q, (s.on ? 1.95 : 1.8) * q * k, 0.95 * q, s.on ? C.rackOn : C.rack, { r: 0.12 * q, glow: s.on ? 0.25 : 0 }); for (let j = 0; j < 5; j++) { const hot = up && (j < Math.ceil(s.busy / 2) || (s.heat > 0 && j === floor(t * 14 + s.i) % 5)); box(x, (0.3 + j * 0.3) * q * k, rack.z + 0.47 * q, 1.08 * q, 0.15 * q * k, 0.05 * q, hot ? C.green : s.boot && floor(t * 12) % 2 ? C.amber : s.on ? blend(C.glow, C.rack, 0.45) : C.off, { r: 0.03 * q, glow: 1 }); }
      if (s.on) put(x, 0.9 * q, rack.z + 0.5, 1.9 * q, x, 0.9 * q, rack.z + 0.5, 2, c, 0, (0.13 + (s.busy ? 0.12 : 0)) * loadK);
    }
  }
  // Every lit phone throws a little light around it
  function halo() { const N = Crowd.N, o = Crowd.now, X = Crowd.screen; for (let i = 0; i < N; i++) { const g = o.glow[i] * o.lift[i]; if (g < 0.04 || X.y[i] < -80 || X.y[i] > h + 80 || X.x[i] < -80 || X.x[i] > w + 80) continue; const p = Crowd.hand(i), k = g * 0.26; put(p[0], p[1], p[2] + 0.12, 1.2, p[0], p[1], p[2] + 0.12, 2, [o.r[i], o.g[i], o.b[i]], 0, k); } }

  /* ---------- go ---------- */

  let late = 0; const again = () => { clearTimeout(late); late = setTimeout(() => { measure(); const c = scenes[now_]; if (c) { board.clear(); V.cols = c.across; V.rows = c.rows; V.mid = c.mid; c.act.leave(); c.act.enter(); } }, 120); };
  measure(); addEventListener("resize", () => { measure(); again(); }); document.fonts?.ready.then(measure); new ResizeObserver(() => measure()).observe($("#main"));
  if (R) canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); root.classList.add("no-gl"); }); canvas.addEventListener("webglcontextrestored", () => location.reload());
  if (R) requestAnimationFrame((ms) => { last = ms; frame(ms); root.classList.add("is-ready"); }); else { clock(0, 0, scenes[0]); }
  window.Day = { scenes, S, me, get pos() { return pos; } };
})();
