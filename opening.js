/* opening.js
   The first screen as a toy. The headline stands on the page in solid letters. Every click sends
   a wave through the page and throws beads out of the button: they fall on the letters, lie there
   in heaps, and jump when the next wave comes by. A pointer pushes them off, and a click anywhere
   else on the first screen works too. When the visitor presses the button, time stops here as well.

   It works with any headline. The letters are drawn on a hidden sheet first, and that sheet says
   what they look like (stage.js makes a relief of it) and where a bead can come to rest.
   Everything here is counted in pixels of the page, from the middle of the button. */
const Opening = (() => {
  "use strict";
  const { PI, sin, cos, sqrt, exp, min, max, abs, sign, ceil, floor, round, hypot, random } = Math, CARD = 16, BEAD = Stage.BEAD;
  const FALL = 2300, LAND = 2100, STEPS = 4;   // how hard beads fall down the page, and back onto it, and how often a frame is worked out
  const SPEED = 1150, WIDE = 74;               // how far a wave runs in a second, and how wide it is
  // The colours of the tour that is to come: cream, white, yellow, orange, red, dark, pink. MIX says how many of each
  const PAINT = [[1, 0.945, 0.886], [1, 1, 1], [1, 0.76, 0.12], [1, 0.45, 0.08], [0.93, 0.13, 0.07], [0.32, 0.02, 0.04], [1, 0.62, 0.66]], MIX = [0.18, 0.28, 0.54, 0.78, 0.91, 0.95, 1];

  /* ---------- the letters ---------- */

  // A hidden sheet to draw on. Safari only draws wide type there if the sheet is in the page and its style says so
  function sheet(w, h, px) {
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; canvas.style.cssText = `position:absolute;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;font:900 ${px}px Archivo;font-stretch:125%`;
    document.body.append(canvas); const pen = canvas.getContext("2d"); pen.font = `900 expanded ${px}px Archivo`; return { canvas, pen };
  }
  // Three runs of a moving average are as good as a real blur
  function blur(from, w, h, r) {
    let a = Float32Array.from(from), b = new Float32Array(a.length);
    const run = (n, step, m, next) => { for (let j = 0; j < m; j++) { const o = j * next; let sum = 0; for (let i = -r; i <= r; i++) sum += a[o + max(0, min(n - 1, i)) * step]; for (let i = 0; i < n; i++) { b[o + i * step] = sum / (2 * r + 1); sum += a[o + min(n - 1, i + r + 1) * step] - a[o + max(0, i - r) * step]; } } [a, b] = [b, a]; };
    for (let k = 0; k < 3; k++) { run(w, 1, h, w); run(h, w, w, 1); } return a;
  }
  // Every letter once: its shape, and at half the size how high it stands and what shadow it throws
  function cut(chars, size, sharp) {
    const px = min(size * sharp, 300), k = px / size, pad = ceil(px * 0.26); let { canvas, pen } = sheet(8, 8, px);
    const all = chars.map((char) => { const m = pen.measureText(char); return { char, wide: m.width, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent }; }), line = pen.measureText("x"); canvas.remove();
    const up = ceil(max(...all.map((a) => a.up))), high = up + ceil(max(0, ...all.map((a) => a.down))) + pad * 2; let x = 0, y = 0, W = 0; for (const a of all) { a.w = ceil(a.wide) + pad * 2; if (x + a.w > 2048) { x = 0; y += high; } a.x = x; a.y = y; x += a.w; W = max(W, x); }
    W += W % 2; const H = y + high + (y + high) % 2, w = W / 2, h = H / 2; ({ canvas, pen } = sheet(W, H, px)); for (const a of all) pen.fillText(a.char, a.x + pad, a.y + pad + up);
    const ink = pen.getImageData(0, 0, W, H).data, half = new Float32Array(w * h); canvas.remove(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * 2 * W + i * 2) * 4 + 3; half[j * w + i] = (ink[o] + ink[o + 4] + ink[o + W * 4] + ink[o + W * 4 + 4]) / 1020; }
    const tall = blur(half, w, h, max(1, round(px * 0.0205))), dim = blur(half, w, h, max(1, round(px * 0.05))), relief = new Float32Array(w * h * 2); for (let i = 0; i < w * h; i++) { relief[i * 2] = tall[i]; relief[i * 2 + 1] = dim[i]; }
    return { canvas, relief, rw: w, rh: h, w: W / k, h: H / k, rise: line.fontBoundingBoxAscent / px, drop: line.fontBoundingBoxDescent / px, pad: pad / k, up: up / k, high: high / k, of: new Map(all.map((a) => [a.char, { u: a.x / W, v: a.y / H, uw: a.w / W, vh: high / H, w: a.w / k, wide: a.wide / k }])) };
  }

  /* ---------- the ground ----------
     The whole headline once more, small, and then for every spot how far it is to the edge of the
     nearest letter, or of the button. Inside a letter the number is negative. */

  const FAR = 1e9;
  function spread(f, from, step, n, v, z, g) {   // the nearest zero along one line, by Felzenszwalb and Huttenlocher
    v[0] = 0; z[0] = -FAR; z[1] = FAR; g[0] = f[from];
    for (let q = 1, k = 0, s = 0; q < n; q++) { g[q] = f[from + q * step]; do { const r = v[k]; s = (g[q] - g[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = FAR; }
    for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; f[from + q * step] = g[r] + (q - r) ** 2; }
  }
  function ground(cards, size, hole) {
    const m = size * 1.2, x = min(...cards.map((c) => c.left)) - m, y = min(...cards.map((c) => c.base)) - size - m, cell = max(1.4, size / 50), w = ceil((max(...cards.map((c) => c.left + c.a.wide), hole.long + hole.r * 1.2) + m - x) / cell), h = ceil((max(...cards.map((c) => c.base), hole.r) + m - y) / cell);
    const { canvas, pen } = sheet(w, h, size / cell); for (const c of cards) pen.fillText(c.char, (c.left - x) / cell, (c.base - y) / cell); const ink = pen.getImageData(0, 0, w, h).data; canvas.remove();
    const n = w * h, out = new Float64Array(n), into = new Float64Array(n), most = max(w, h) + 2, v = new Uint16Array(most), z = new Float64Array(most), g = new Float64Array(most), map = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = ink[i * 4 + 3] / 255; out[i] = a === 1 ? 0 : a === 0 ? FAR : max(0, 0.5 - a) ** 2; into[i] = a === 1 ? FAR : a === 0 ? 0 : max(0, a - 0.5) ** 2; }
    for (const f of [out, into]) { for (let i = 0; i < w; i++) spread(f, i, w, h, v, z, g); for (let j = 0; j < h; j++) spread(f, j * w, 1, w, v, z, g); }
    for (let i = 0; i < n; i++) map[i] = min((sqrt(out[i]) - sqrt(into[i])) * cell, hypot(max(0, abs(x + (i % w) * cell) - hole.long), y + floor(i / w) * cell) - hole.r * 1.16);
    return { map, w, h, cell, x, y };
  }
  // How far it is to the nearest letter, and in nx, ny the shortest way out of it
  let nx = 0, ny = 0;
  function gap(g, x, y) {
    const i = (x - g.x) / g.cell, j = (y - g.y) / g.cell; if (!(i >= 1 && j >= 1 && i < g.w - 2 && j < g.h - 2)) { nx = 0; ny = -1; return 1e3; }
    const a = floor(i), b = floor(j), u = i - a, v = j - b, o = b * g.w + a, m = g.map, p = m[o], q = m[o + 1], r = m[o + g.w], s = m[o + g.w + 1]; nx = (q - p) * (1 - v) + (s - r) * v; ny = (r - p) * (1 - u) + (s - q) * u;
    const l = hypot(nx, ny) || 1; nx /= l; ny /= l; return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v;
  }

  /* ---------- letters, waves and beads together ---------- */

  const AWAY = 0, AIR = 1, PAGE = 2;   // a bead is nowhere, in the air in front of the letters, or on the page between them
  function create(n) {
    const list = () => new Float32Array(n), x = list(), y = list(), z = list(), vx = list(), vy = list(), vz = list(), wasX = list(), wasY = list(), hitX = list(), hitY = list(), r = list(), aim = list(), luck = list(), spin = list(), where = new Uint8Array(n), paint = new Uint8Array(n), next = new Int32Array(n), data = new Float32Array(n * 2 * BEAD);
    for (let i = 0; i < n; i++) { luck[i] = random(); spin[i] = random() - 0.5; const h = random(); paint[i] = MIX.findIndex((m) => h < m); }
    let art = null, cards = [], land = null, type = new Float32Array(0), size = 1, gloss = 1, hole = { long: 1, r: 1 }, view = { l: 0, r: 0, t: 0, b: 0 }, key = "", later = 0, waves = [], taps = 0, heads = new Int32Array(1), cols = 1, rows = 1, cell = 1, finger = { x: 0, y: 0, on: false }; const light = [0, 0];

    /* o: { letters: [{ el, x, y, w, h, turn, far }] with their middle, home (the middle of the button on the
       screen), hole (its shape), W, H, sharp }. ready(yes or no) is told whether the letters can be solid */
    function measure(o, ready) {
      const { letters, home, W, H, sharp } = o; view = { l: -home.x, r: W - home.x, t: -home.y, b: H - home.y }; if (!letters.length || !document.fonts.check("900 100px Archivo")) return;
      const now = `${sharp} ${letters.map((l) => `${l.el.textContent}${l.x.toFixed(0)},${l.y.toFixed(0)},${l.h.toFixed(1)}`).join(" ")}`; if (now === key) return; const first = !key; key = now; clearTimeout(later);
      if (first) ready(make(o)); else { art = null; ready(false); later = setTimeout(() => ready(make(o)), 180); }   // while somebody pulls at the window the letters stay flat
    }
    function make({ letters, sharp, hole: h }) {
      const style = getComputedStyle(letters[0].el), px = parseFloat(style.fontSize), tight = parseFloat(style.letterSpacing) || 0, set = cut([...new Set(letters.map((l) => l.el.textContent))], px, sharp);
      // The sheet has to have the same type as the page. If it has not, the letters stay flat
      if (letters.some((l) => abs(l.w - tight - set.of.get(l.el.textContent).wide) > px * 0.02)) return false;
      art = set; size = px; hole = h; const line = (set.rise + set.drop) * px;
      cards = letters.map((l) => { const char = l.el.textContent, a = set.of.get(char), left = l.x - l.w / 2, base = l.y - line / 2 + set.rise * px; return { char, a, left, base, x: left - set.pad + a.w / 2, y: base - set.up - set.pad + set.high / 2, turn: l.turn, far: l.far, tip: 0, nod: 0, sink: 0 }; });
      land = ground(cards, size, hole); type = new Float32Array(cards.length * CARD); const small = max(0, 1 - size / 90); let most = 1;
      for (let i = 0; i < n; i++) { r[i] = size * (0.03 + 0.05 * luck[i] ** 1.7 + small * 0.05); most = max(most, r[i]); if (where[i]) { where[i] = AIR; aim[i] = -FAR; z[i] = -20; } }
      cell = most * 2 + 1; gloss = min(1, 0.45 + size / 200); return true;   // small letters shine less, or they would be hard to read
    }

    // Beads come out of the gap around the button, or out of the spot that was pressed. Each flies up in front of the letters and comes down on one of them
    function pop(many, force, from = null) {
      if (!land) return;
      for (let i = 0; i < n && many > 0; i++) {
        if (where[i]) continue; many--; where[i] = AIR; const u = random() * 2 - 1, a = -PI / 2 + u * 0.9; x[i] = from ? from[0] : u * hole.long + cos(a) * hole.r; y[i] = from ? from[1] : sin(a) * hole.r; z[i] = -6;
        const c = cards[floor(random() * cards.length)], to = c.base - size * (0.95 + 0.25 * random()), up = sqrt(2 * FALL * (max(20, y[i] - to) + size * (0.4 + 1.6 * random()) * force)), time = (up + sqrt(max(0, up * up + 2 * FALL * (to - y[i])))) / FALL;
        aim[i] = to; vx[i] = (c.left + c.a.wide * random() - x[i]) / time; vy[i] = -up; vz[i] = -LAND * time * 0.46;
      }
    }
    function wave(at, power, from = null) { waves.push({ x: at[0], y: at[1], long: from ? from.long : 0, r: from ? from.r : 0, t: 0, was: 0, power }); if (waves.length > 5) waves.shift(); }
    const reach = (w, a, b) => hypot(max(0, abs(a - w.x) - w.long), b - w.y) - w.r, power = (w) => w.power * exp(-w.t * 1.5);
    function press(at) { wave(at, 0.9); pop(16, 0.7, at); }

    function step(h) {
      for (let i = 0; i < n; i++) {
        if (!where[i]) continue; vy[i] += FALL * h; wasX[i] = x[i]; wasY[i] = y[i]; x[i] += vx[i] * h; y[i] += vy[i] * h; hitX[i] = hitY[i] = 0;
        if (where[i] === AIR) {
          vz[i] += LAND * h; z[i] += vz[i] * h; const face = -size * 0.1; if (z[i] > face) { z[i] = face; vz[i] *= -0.3; }
          if (vy[i] > 0 && y[i] > aim[i] && z[i] > face * 2.4 && gap(land, x[i], y[i]) > r[i] * 0.8) where[i] = PAGE;
        } else z[i] -= z[i] * min(1, h * 14);
        if (y[i] > view.b + 60 || x[i] < view.l - 60 || x[i] > view.r + 60) where[i] = AWAY;
      }
      // Who is next to whom: every bead is filed under the square it is in
      const col = (i) => floor((x[i] - view.l + 80) / cell), row = (i) => floor((y[i] - view.t + 80) / cell); heads.fill(-1);
      for (let i = 0; i < n; i++) { if (where[i] !== PAGE) continue; const a = col(i), b = row(i); if (a < 0 || b < 0 || a >= cols || b >= rows) { next[i] = -2; continue; } next[i] = heads[b * cols + a]; heads[b * cols + a] = i; }
      for (let i = 0; i < n; i++) {
        if (where[i] !== PAGE) continue;
        if (next[i] !== -2) { const a = col(i), b = row(i); for (let e = max(0, b - 1); e <= min(rows - 1, b + 1); e++) for (let f = max(0, a - 1); f <= min(cols - 1, a + 1); f++) for (let j = heads[e * cols + f]; j >= 0; j = next[j]) if (j > i) touch(i, j); }
        const d = gap(land, x[i], y[i]); if (d < r[i]) { const o = r[i] - d; x[i] += nx * o; y[i] += ny * o; const slip = max(-o * 0.6, min(o * 0.6, (y[i] - wasY[i]) * nx - (x[i] - wasX[i]) * ny)); x[i] += ny * slip; y[i] -= nx * slip; hitX[i] = nx; hitY[i] = ny; }
        if (finger.on) { const dx = x[i] - finger.x, dy = y[i] - finger.y, R = r[i] + size * 0.24, q = dx * dx + dy * dy; if (q < R * R) { const e = sqrt(q) || 1; x[i] += dx / e * (R - e) * 0.5; y[i] += dy / e * (R - e) * 0.5; } }
      }
      for (let i = 0; i < n; i++) {
        if (where[i] !== PAGE) continue; let a = (x[i] - wasX[i]) / h, b = (y[i] - wasY[i]) / h; const into = vx[i] * hitX[i] + vy[i] * hitY[i]; if (into < -130) { const back = -into * 0.32 - (a * hitX[i] + b * hitY[i]); if (back > 0) { a += hitX[i] * back; b += hitY[i] * back; } }
        const v = min(1, 2200 / (hypot(a, b) || 1)) * 0.9985; vx[i] = a * v; vy[i] = b * v;
      }
    }
    function touch(i, j) {   // two beads push each other apart, and rub a little
      const dx = x[j] - x[i], dy = y[j] - y[i], R = r[i] + r[j], q = dx * dx + dy * dy; if (q >= R * R || q < 1e-6) return; const d = sqrt(q), o = R - d, a = dx / d, b = dy / d, mi = r[i] * r[i], mj = r[j] * r[j], k = mj / (mi + mj), l = 1 - k; x[i] -= a * o * k; y[i] -= b * o * k; x[j] += a * o * l; y[j] += b * o * l;
      const c = max(-o * 0.45, min(o * 0.45, (y[i] - wasY[i] - y[j] + wasY[j]) * a - (x[i] - wasX[i] - x[j] + wasX[j]) * b)); x[i] += b * c * k; y[i] -= a * c * k; x[j] -= b * c * l; y[j] += a * c * l;
    }

    /* v: { dive (0…1, the fall into the button), hit (the arrow presses it right now), mouse, home, cam, k (how
       much larger the page has become), shade (the ink of a shadow), sky (the light up here) } */
    function frame(dt, { dive, hit, mouse, home, cam, k, W, H, now, shade, sky }) {
      if (!art) return null; const b = max(0, min(1, (dive - 0.03) / 0.5)), mx = mouse.x - home.x, my = mouse.y - home.y, here = mouse.on && !dive, ease = 1 - exp(-dt * 10);
      if (!dive) {   // time is running
        if (hit) { const big = !taps++, soft = taps > 4; pop(big ? floor(n * 0.66) : soft ? 9 : 22, big ? 1 : 0.8); wave([0, 0], big ? 1 : soft ? 0.55 : 0.75, hole); }
        for (const w of waves) { w.was = w.t; w.t += dt; } waves = waves.filter((w) => w.t < 2.2);
        for (const w of waves) { const to = w.t * SPEED, from = w.was * SPEED - 4, s = power(w); for (let i = 0; i < n; i++) { if (where[i] !== PAGE) continue; const d = reach(w, x[i], y[i]); if (d > from && d <= to) { vy[i] -= (240 + 260 * luck[i]) * s; vx[i] += (sign(x[i] - w.x) * 110 + spin[i] * 150) * s; } } }
        finger = { x: mx, y: my, on: mouse.on }; cols = ceil((view.r - view.l + 160) / cell); rows = ceil((view.b - view.t + 160) / cell); if (heads.length < cols * rows) heads = new Int32Array(cols * rows);
        const h = min(dt, 0.034) / STEPS; for (let q = 0; q < STEPS; q++) step(h);
      }
      // The letters ride on the waves and lean towards the pointer, and the lamp above them goes with it
      light[0] += ((mouse.on ? (mouse.x / W - 0.5) * -0.5 : sin(now / 2100) * 0.12) - light[0]) * ease * 0.6; light[1] += ((mouse.on ? (mouse.y / H - 0.5) * 0.22 : 0) - light[1]) * ease * 0.6;
      cards.forEach((c, i) => {
        let lift = 0, nod = 0, tip = 0; for (const w of waves) { const u = (reach(w, c.x, c.y) - w.t * SPEED) / WIDE; if (abs(u) > 3) continue; const e = exp(-u * u * 0.5) * power(w), l = hypot(c.x - w.x, c.y - w.y) || 1; lift += e; nod += u * e * (c.y - w.y) / l * 0.5; tip += u * e * (c.x - w.x) / l * 0.5; }
        const dx = mx - c.x, dy = my - c.y, near = here ? exp(-(dx * dx + dy * dy) / (size * size * 2.2)) : 0; c.nod += (-dy / size * near * 0.34 - c.nod) * ease; c.tip += (dx / size * near * 0.34 - c.tip) * ease; c.sink += (near * size * 0.05 - c.sink) * ease;
        type.set([c.x + (c.x * (0.5 + c.far) + c.turn * 260) * b - cam.x, c.y + (c.y * (0.7 + c.far) - (0.3 + c.far) * 170) * b - cam.y, -cam.z - lift * size * 0.24 + c.sink, 1 + b * c.far * 1.4, c.nod + nod, c.tip + tip, c.turn * 3.49 * b, 1, c.a.u, c.a.v, c.a.uw, c.a.vh, 0.075, 0.055, 0.07, gloss], i * CARD);
      });
      // First the shadows of the beads, then the beads, those in front last
      let m = 0; const all = [], put = (a, c, d, e, f, g) => { data[m++] = a; data[m++] = c; data[m++] = d; data[m++] = e; data[m++] = f[0]; data[m++] = f[1]; data[m++] = f[2]; data[m++] = g; };
      for (let i = 0; i < n; i++) if (where[i]) all.push(i); all.sort((i, j) => z[j] - z[i]);
      if (!b) for (const i of all) { const up = -z[i], near = 1 - up / size / 1.5; if (near > 0) put(x[i] + r[i] * 0.3 + up * 0.16 - cam.x, y[i] + r[i] * 0.6 + up * 0.4 - cam.y, -cam.z, r[i] * 1.25 + up * 0.05, shade, -0.42 * near * near); }
      for (const i of all) { const f = luck[i]; put(x[i] + (x[i] * (0.5 + f) + spin[i] * 320) * b - cam.x, y[i] + (y[i] * (0.7 + f) - (0.3 + f) * 170) * b - cam.y, z[i] * (1 - b) - b * f * 420 - cam.z, r[i], PAINT[paint[i]], 1); }
      const cx = W / 2 - cam.x * k, cy = H / 2 - cam.y * k; return { cards: type, n: cards.length, high: size * 0.19, page: -cam.z, light, sky, loose: data, count: m / BEAD, waves: waves.map((w) => ({ pill: [cx + w.x * k, cy + w.y * k, w.long * k, w.r * k], at: w.t * SPEED * k, wide: WIDE * k, power: power(w) * min(1, w.t * 9) * 0.5 })) };
    }
    return { measure, frame, press, get art() { return art; } };
  }
  return { create };
})();
