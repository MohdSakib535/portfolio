/* world.js
   What is solid on the page, and what bounces off it. Letters and cards are
   measured from the real HTML, so a marble rolls over the same shapes you read. */
const World = (() => {
  "use strict";
  const CELL = 3, PAD = 26, INF = 1e9;

  /* ---------- shapes ---------- */

  // Draw the text of an element, glyph by glyph, exactly where the browser put it.
  // `slim` shaves the edge, so the coarse light picture stays hidden under the crisp letter.
  function ink(el, scale, pad = PAD, slim = 0) {
    const own = el.getBoundingClientRect(), w = Math.ceil(own.width + pad * 2), h = Math.ceil(own.height + pad * 2), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.scale(c.width / w, c.height / h);
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), marks = []; let ascent = 0, last = null, caps = false;
    for (let t; (t = walk.nextNode());) {
      if (t.parentElement !== last) { last = t.parentElement; const s = getComputedStyle(last); g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; caps = s.textTransform === "uppercase"; ascent = g.measureText("x").fontBoundingBoxAscent; }
      for (let i = 0; i < t.length; i++) { if (/\s/.test(t.data[i])) continue; range.setStart(t, i); range.setEnd(t, i + 1); const r = range.getBoundingClientRect(); if (r.width) marks.push([g.font, caps ? t.data[i].toUpperCase() : t.data[i], r.left - own.left + pad, r.top - own.top + pad + ascent]); }
    }
    for (const [font, c2, x, y] of marks) { g.font = font; g.fillText(c2, x, y); }
    if (slim) { g.strokeStyle = "#000"; g.lineWidth = slim * 2; g.lineJoin = "round"; for (const [font, c2, x, y] of marks) { g.font = font; g.strokeText(c2, x, y); } }
    return { canvas: c, w, h };
  }

  // One letter of an element, with room around it. x and y are its middle on the page.
  function glyph(el, i, scale, pad = PAD, slim = 0) {
    const s = getComputedStyle(el), range = document.createRange(), t = el.firstChild; range.setStart(t, i); range.setEnd(t, i + 1); const r = range.getBoundingClientRect(), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    const font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.font = font; const m = g.measureText(t.data[i]), base = r.top + g.measureText("x").fontBoundingBoxAscent, left = r.left - m.actualBoundingBoxLeft, top = base - m.actualBoundingBoxAscent, w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight + pad * 2), h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + pad * 2);
    c.width = Math.round(w * scale); c.height = Math.round(h * scale); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.scale(c.width / w, c.height / h); g.font = font; g.fillStyle = "#fff"; g.fillText(t.data[i], m.actualBoundingBoxLeft + pad, m.actualBoundingBoxAscent + pad); if (slim) { g.strokeStyle = "#000"; g.lineWidth = slim * 2; g.strokeText(t.data[i], m.actualBoundingBoxLeft + pad, m.actualBoundingBoxAscent + pad); }
    const x = left + scrollX - pad, y = top + scrollY - pad; return { canvas: c, w, h, x: x + w / 2, y: y + h / 2, box: { left: x + pad, right: x + w - pad, top: y + pad, bottom: y + h - pad, w: w - pad * 2, h: h - pad * 2 } };
  }

  // Exact distance transform (Felzenszwalb and Huttenlocher), started from soft edges
  function distances(canvas) {
    const { width: w, height: h } = canvas, px = canvas.getContext("2d").getImageData(0, 0, w, h).data, out = new Float64Array(w * h), inn = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
    for (let i = 0; i < w * h; i++) { const a = px[i * 4] / 255; if (a >= 1) { out[i] = 0; inn[i] = INF; } else if (a <= 0) { out[i] = INF; inn[i] = 0; } else { const d = 0.5 - a; out[i] = d > 0 ? d * d : 0; inn[i] = d < 0 ? d * d : 0; } }
    const line = (g, at, step, len) => { v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = g[at]; for (let q = 1, k = 0; q < len; q++) { f[q] = g[at + q * step]; const q2 = q * q; let s = 0; do { const r = v[k]; s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } for (let q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k], d = q - r; g[at + q * step] = f[r] + d * d; } };
    for (const g of [out, inn]) { for (let x = 0; x < w; x++) line(g, x, w, h); for (let y = 0; y < h; y++) line(g, y * w, 1, w); }
    const d = new Float32Array(w * h); for (let i = 0; i < w * h; i++) d[i] = Math.sqrt(out[i]) - Math.sqrt(inn[i]); return { d, nx: w, ny: h };
  }

  /* ---------- bodies ----------
     x and y are the middle of the shape on the page. ox, oy and oa are how far
     it has been knocked away; a spring brings it back. */

  const bodies = new Set();
  const body = (o) => { const b = Object.assign({ x: 0, y: 0, hw: 10, hh: 10, angle: 0, ox: 0, oy: 0, oa: 0, vx: 0, vy: 0, va: 0, give: 0, stiff: 420, damp: 15, bounce: 0.42, mask: 1, solid: true, hit: null }, o); bodies.add(b); return b; };
  function word(el, o = {}) {
    const pic = ink(el, 1 / CELL), g = distances(pic.canvas), r = el.getBoundingClientRect();
    return body({ kind: "word", el, hw: pic.w / 2, hh: pic.h / 2, x: r.left + scrollX + r.width / 2, y: r.top + scrollY + r.height / 2, cx: pic.w / g.nx, cy: pic.h / g.ny, grid: g, canvas: pic.canvas, ...o });
  }
  const box = (o) => body({ kind: "box", r: 0, ...o });
  const rail = (x1, y1, x2, y2, t, o = {}) => box({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, hw: Math.hypot(x2 - x1, y2 - y1) / 2 + t / 2, hh: t / 2, r: t / 2, angle: Math.atan2(y2 - y1, x2 - x1), ...o });
  const ball = (o) => body({ kind: "ball", r: 10, hw: 10, hh: 10, ...o });

  const field = (b, lx, ly) => {
    if (b.kind === "ball") return Math.hypot(lx, ly) - b.r;
    if (b.kind === "box") { const dx = Math.abs(lx) - b.hw + b.r, dy = Math.abs(ly) - b.hh + b.r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - b.r; }
    const { d, nx, ny } = b.grid, X = nx - 1.001, Y = ny - 1.001; let gx = (lx + b.hw) / b.cx - 0.5, gy = (ly + b.hh) / b.cy - 0.5, more = 0;
    if (gx < 0 || gy < 0 || gx > X || gy > Y) { const x = Math.max(0, Math.min(X, gx)), y = Math.max(0, Math.min(Y, gy)); more = Math.hypot(gx - x, gy - y); gx = x; gy = y; }   // outside its picture: add the way back to the edge
    const i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, k = j * nx + i; return ((d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + nx] * (1 - u) + d[k + nx + 1] * u) * v + more) * b.cx;
  };
  // Distance from a point on the page to a body, and the direction too when it is closer than `far`
  const near = { d: 0, nx: 0, ny: 0 };
  function probe(b, x, y, far = 60) {
    const a = b.angle + b.oa, c = a ? Math.cos(a) : 1, s = a ? Math.sin(a) : 0, px = x - b.x - b.ox, py = y - b.y - b.oy, lx = px * c + py * s, ly = -px * s + py * c, e = b.kind === "word" ? 2 : 0.5;
    near.d = field(b, lx, ly); if (near.d > far) return near; let gx = field(b, lx + e, ly) - field(b, lx - e, ly), gy = field(b, lx, ly + e) - field(b, lx, ly - e); const l = Math.hypot(gx, gy) || 1; gx /= l; gy /= l; near.nx = gx * c - gy * s; near.ny = gx * s + gy * c; return near;
  }
  function knock(b, x, y, jx, jy) { if (!b.give) return; const j = Math.hypot(jx, jy); if (j > 620) { jx *= 620 / j; jy *= 620 / j; } b.vx += jx * b.give; b.vy += jy * b.give; b.va += (((x - b.x) * jy - (y - b.y) * jx) / (b.hw * b.hw + b.hh * b.hh)) * b.give * 0.55; }

  /* ---------- marbles ---------- */

  const marbles = []; let clack = null; const G = 1900;
  const marble = (o) => { const m = Object.assign({ x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: 9, g: 1, drag: 0.12, bounce: 0.5, mask: 1, age: 0, still: 0, life: Infinity, near: [], fixed: false }, o); m.px = m.x; m.py = m.y; marbles.push(m); return m; };
  const hits = [];

  function step(dt, view) {
    const n = Math.min(10, Math.max(1, Math.ceil(dt * 300))), h = dt / n, live = [], close = [], swing = [];
    // Hundreds of letters hang on this page. Only the ones around the view take part, and only the ones that move are moved.
    for (const b of bodies) { b.reach = Math.hypot(b.hw, b.hh); if (view && (b.y + b.reach < view.top - 1100 || b.y - b.reach > view.bottom + 1100)) continue; if (b.off) continue; close.push(b); if (b.give && (b.vx || b.vy || b.va || b.ox || b.oy || b.oa)) swing.push(b); }
    for (const m of marbles) {
      m.age += dt; m.on = false; if (m.fixed || (view && !(m.keep && m.keep()) && (m.y < view.top - 500 || m.y > view.bottom + 500))) continue; live.push(m);
      m.near.length = 0; const run = Math.hypot(m.vx, m.vy) * dt + m.r + 14; for (const b of close) { if (!(b.mask & m.mask)) continue; const dx = Math.abs(m.x - b.x - b.ox), dy = Math.abs(m.y - b.y - b.oy); if (b.angle || b.oa ? dx < b.reach + run && dy < b.reach + run : dx < b.hw + run && dy < b.hh + run) m.near.push(b); }
    }
    // Pairs come from a coarse grid, rebuilt once a frame
    const size = 64, cells = new Map(), pairs = []; let big = 0; for (const m of live) big = Math.max(big, m.r);
    const span = Math.max(1, Math.ceil((big * 2 + 10) / size));
    for (const m of live) { const i = Math.floor(m.x / size), j = Math.floor(m.y / size); for (let a = -span; a <= span; a++) for (let b = -span; b <= span; b++) { const list = cells.get((i + a) * 73856093 ^ (j + b) * 19349663); if (list) for (const o of list) if (o.mask & m.mask) { const q = m.r + o.r + 12 + (Math.abs(m.vx - o.vx) + Math.abs(m.vy - o.vy)) * dt, dx = m.x - o.x, dy = m.y - o.y; if (dx * dx + dy * dy < q * q) pairs.push(m, o); } } const key = i * 73856093 ^ j * 19349663; cells.has(key) ? cells.get(key).push(m) : cells.set(key, [m]); }

    for (let s = 0; s < n; s++) {
      for (const b of swing) if (b.give) { b.vx += (-b.ox * b.stiff - b.vx * b.damp) * h; b.vy += (-b.oy * b.stiff - b.vy * b.damp) * h; b.va += (-b.oa * b.stiff - b.va * b.damp) * h; b.ox += b.vx * h; b.oy += b.vy * h; b.oa += b.va * h; }
      for (const m of live) { if (m.held) { m.px = m.x; m.py = m.y; continue; } if (m.force) m.force(m, h); m.vy += G * m.g * h; const k = 1 - m.drag * h; m.vx *= k; m.vy *= k; m.px = m.x; m.py = m.y; m.x += m.vx * h; m.y += m.vy * h; }
      hits.length = 0;
      for (let i = 0; i < pairs.length; i += 2) {
        const a = pairs[i], b = pairs[i + 1], dx = b.x - a.x, dy = b.y - a.y, sum = a.r + b.r, q = dx * dx + dy * dy; if (q >= sum * sum) continue;
        const d = Math.sqrt(q) || 0.01, nx = dx / d, ny = dy / d, ma = a.held ? 0 : 1 / (a.r * a.r), mb = b.held ? 0 : 1 / (b.r * b.r), w = ma + mb || 1, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, over = Math.min(sum - d, 3 + Math.abs(rel) * h);
        a.x -= nx * over * (ma / w); a.y -= ny * over * (ma / w); b.x += nx * over * (mb / w); b.y += ny * over * (mb / w); hits.push(a, b, nx, ny, rel, ma / w, mb / w, over / h);
      }
      for (const m of live) for (const b of m.near) {
        if (m.held || b.off) continue; const p = probe(b, m.x, m.y, m.r), over = m.r - p.d; if (over <= 0) continue; if (b.pass && b.pass(m, p)) continue;
        const { nx, ny } = p, sx = b.vx, sy = b.vy, rel = (m.vx - sx) * nx + (m.vy - sy) * ny; m.x += nx * over; m.y += ny * over; if (ny < -0.3) m.on = true;
        hits.push(m, null, nx, ny, rel, b, 0, over / h); if (rel < 0) { if (b.give) knock(b, m.x, m.y, nx * rel * 0.16 * (m.r * m.r) / 120, ny * rel * 0.16 * (m.r * m.r) / 120); if (b.hit && rel < -60) b.hit(m, -rel); }
      }
      for (const m of live) if (!m.held) { m.vx = (m.x - m.px) / h; m.vy = (m.y - m.py) / h; }
      // Bounce, and take back the speed that only came from pulling two shapes apart
      for (let i = 0; i < hits.length; i += 8) {
        const a = hits[i], b = hits[i + 1], nx = hits[i + 2], ny = hits[i + 3], rel = hits[i + 4], most = -hits[i + 7];
        if (b) { const now = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, want = rel < -30 ? -rel * Math.min(a.bounce, b.bounce) : Math.max(rel, 0), d = Math.max(want - now, most); a.vx -= nx * d * hits[i + 5]; a.vy -= ny * d * hits[i + 5]; b.vx += nx * d * hits[i + 6]; b.vy += ny * d * hits[i + 6]; if (clack && rel < -140) clack(a, null, -rel); }
        else { const e = hits[i + 5], now = (a.vx - e.vx) * nx + (a.vy - e.vy) * ny, want = rel < -70 ? -rel * Math.sqrt(Math.max(0, a.bounce * e.bounce)) : Math.max(rel, 0), d = Math.max(want - now, most); a.vx += nx * d; a.vy += ny * d; if (clack && rel < -110) clack(a, e, -rel); }
      }
      // A marble pushed out of something should not leave faster than it can roll
      for (const m of live) { const v = Math.hypot(m.vx, m.vy); if (v > 3200) { m.vx *= 3200 / v; m.vy *= 3200 / v; } }
    }
    for (const m of live) m.still = Math.hypot(m.vx, m.vy) < 14 ? m.still + dt : 0;
    for (const b of swing) if (Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.ox) + Math.abs(b.oy) < 0.05 && Math.abs(b.va) + Math.abs(b.oa) < 0.001) b.vx = b.vy = b.va = b.ox = b.oy = b.oa = 0;
  }

  return { CELL, PAD, ink, glyph, distances, bodies, marbles, body, word, box, rail, ball, probe, knock, marble, step, G, set clack(f) { clack = f; }, drop: (b) => bodies.delete(b), forget: (m) => { const i = marbles.indexOf(m); if (i >= 0) { marbles[i] = marbles[marbles.length - 1]; marbles.pop(); } } };
})();
