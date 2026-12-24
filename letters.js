/* letters.js
   Headings are not pictures of words. Every letter hangs on its own spring: it
   gives a little when something lands on it, and a hard hit knocks it loose.
   Then it falls, rolls, and after a moment finds its own way home. */
const Letters = (() => {
  "use strict";
  const { $$, node, clamp, mix, any, calm, view, rect, out: sheet, letterAt, restOn, sound } = Page;
  const PAD = World.PAD, groups = [], out = new Set(), home = new WeakMap();   // one group per heading; every letter that is not in its place; element to letter
  let shapes = new Map(), light = null, atlas = null, tell = () => {};

  /* ---------- taking a heading apart ---------- */

  // Letters that stand alone lose their kerning, so each one brings it along as a margin
  const pen = document.createElement("canvas").getContext("2d"), pairs = new Map();
  function kern(a, b, weight) {
    const k = weight + a + b; if (pairs.has(k)) return pairs.get(k);
    pen.font = `${weight} 200px Parkinsans`; const v = (pen.measureText(a + b).width - pen.measureText(a).width - pen.measureText(b).width) / 200; pairs.set(k, v); return v;
  }
  // The words stay whole for line breaks; only a hyphen may end a line (it sits off centre in this typeface, so it is moved a little). Readers get the plain sentence.
  function split(el) {
    const css = getComputedStyle(el), caps = css.textTransform === "uppercase", said = el.textContent.trim().replace(/\s+/g, " "), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = []; for (let t; (t = walk.nextNode());) texts.push(t);
    for (const t of texts) {
      const bits = t.data.split(/(\s+)/).flatMap((w) => (!w ? [] : /\s/.test(w) ? [" "] : w.split(/(?<=-)/))).map((w, at, all) => {
        if (w === " ") return w; const chars = [...w], unit = node("span", { className: "unit" }), as = (c) => (caps ? c.toUpperCase() : c);
        chars.forEach((c, i) => { const s = node("span", { className: "key", textContent: c }), next = chars[i + 1] || ((all[at + 1] || " ").trim() && [...all[at + 1]][0]), k = next ? kern(as(c), as(next), css.fontWeight) + (c === "-" ? 0.045 : next === "-" ? -0.045 : 0) : 0; if (Math.abs(k) > 0.004) s.style.marginRight = `${k.toFixed(4)}em`; unit.append(s); }); return unit;
      });
      t.replaceWith(...bits);
    }
    const shown = node("span", {}, ...el.childNodes); shown.setAttribute("aria-hidden", "true"); el.replaceChildren(node("span", { className: "sr", textContent: said }), shown);
  }

  /* ---------- measuring ---------- */

  // One distance field per glyph and size, shared by every copy of it
  function shape(font, char, slim) {
    const key = `${font}|${char}`; if (shapes.has(key)) return shapes.get(key);
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); g.font = font; const m = g.measureText(char), iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, w = Math.ceil(iw + PAD * 2), h = Math.ceil(ih + PAD * 2);
    c.width = Math.max(4, Math.round(w / World.CELL)); c.height = Math.max(4, Math.round(h / World.CELL)); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.scale(c.width / w, c.height / h); g.font = font; g.fillStyle = "#fff"; g.fillText(char, m.actualBoundingBoxLeft + (w - iw) / 2, m.actualBoundingBoxAscent + (h - ih) / 2);
    const grid = World.distances(c), s = { font, char, slim, w, h, iw, ih, dx: iw / 2 - m.actualBoundingBoxLeft, dy: ih / 2 - m.actualBoundingBoxAscent, grid, cx: w / grid.nx, cy: h / grid.ny, r: clamp(Math.sqrt(iw * ih) * 0.46, 4, 80), uv: [0, 0, 0, 0], pw: 0, ph: 0 }; shapes.set(key, s); return s;
  }

  // Start over, before everything is measured again
  function clear() { for (const g of groups) for (const k of g.list) World.drop(k.b); for (const k of out) if (k.m) World.forget(k.m); if (atlas) atlas.drop(); atlas = null; shapes = new Map(); out.clear(); groups.length = 0; }

  function add(el, o = {}) {
    const css = getComputedStyle(el), size = parseFloat(css.fontSize), font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`, caps = css.textTransform === "uppercase", turn = o.turn || 0; if (turn) el.style.rotate = "none";
    const keys = $$(".key", el); for (const s of keys) { s.style.transform = ""; s.classList.remove("is-loose"); } const own = rect(el), c = Math.cos(turn), n = Math.sin(turn), range = document.createRange(); pen.font = font; const ascent = pen.measureText("x").fontBoundingBoxAscent;
    const g = Object.assign({ el, list: [], turn, x: own.cx, y: own.cy, w: own.w, h: own.h, pin: null, dx: 0, dy: 0, colour: null, down: false, quiet: false, far: 260, mask: 1 }, o);
    keys.forEach((s, i) => {
      const t = s.firstChild; range.setStart(t, 0); range.setEnd(t, t.length); const r = range.getBoundingClientRect(), f = shape(font, caps ? t.data.toUpperCase() : t.data, size > 60 ? 1.6 : 0.8);
      const dx = r.left + scrollX + f.dx - own.cx, dy = r.top + scrollY + ascent + f.dy - own.cy, k = { el: s, g, i, f, lx: dx * c - dy * n, ly: dx * n + dy * c, line: Math.round(r.top + scrollY), m: null, trip: null, on: s.classList.contains("is-lit"), age: 9, lit: 0, css: "" };
      k.b = World.body({ kind: "word", x: own.cx + k.lx, y: own.cy + k.ly, hw: f.w / 2, hh: f.h / 2, cx: f.cx, cy: f.cy, grid: f.grid, angle: turn, give: 1, stiff: 520, damp: 15, bounce: 0.5, pass: (m, p) => m.heavy && smash(k, m, p), hit: (m, v) => { if (v > 150) sound.plink(clamp((k.b.x / view.w) * 10, 0, 10), v / 2600, k.b.x / view.w, g.colour ? 196 : 262); } }); g.list.push(k); home.set(s, k);
    });
    if (turn) el.style.rotate = ""; groups.push(g); return g;
  }

  // All glyphs in one picture, so that every letter on the page is a single draw call
  function print(lamp) {
    light = lamp; if (atlas) atlas.drop(); atlas = null; if (!light || !shapes.size) return; const cell = view.cell, W = 1024, list = [...shapes.values()].map((s) => ({ s, w: Math.ceil(s.iw / cell) + 4, h: Math.ceil(s.ih / cell) + 4 })).sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0;
    for (const q of list) { if (x + q.w > W) { x = 0; y += row; row = 0; } q.x = x; q.y = y; x += q.w; row = Math.max(row, q.h); } const H = y + row, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = W; c.height = H; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.lineJoin = "round";
    for (const { s, x, y, w, h } of list) { g.setTransform(1 / cell, 0, 0, 1 / cell, x + w / 2, y + h / 2); g.font = s.font; g.fillStyle = "#fff"; g.fillText(s.char, -s.dx, -s.dy); if (s.slim) { g.strokeStyle = "#000"; g.lineWidth = s.slim * 2; g.strokeText(s.char, -s.dx, -s.dy); } s.uv = [x / W, y / H, (x + w) / W, (y + h) / H]; s.pw = w * cell; s.ph = h * cell; }
    atlas = light.picture(c);
  }

  // The heading has moved on the page, and its letters with it
  function place(g, x, y) { g.dx = x - g.x; g.dy = y - g.y; if (!g.dx && !g.dy) return; g.x = x; g.y = y; for (const k of g.list) { k.b.x = x + k.lx; k.b.y = y + k.ly; } }
  // Where a ball comes to rest on top of a line, and the letter that carries it
  function top(g, x, r, line) {
    let best = null; for (const k of g.list) { if ((line !== undefined && Math.abs(k.line - line) > 4) || Math.abs(k.b.x - x) > k.b.hw - PAD + r) continue; const y = restOn(k.b, x, r); if (!best || y < best.y) best = { y, k }; }
    return best || { y: g.y - g.h / 2 - r, k: g.list[0] };
  }

  /* ---------- coming loose, and coming home ---------- */

  let since = 0, most = 0; const canBreak = () => light && !calm.matches, count = () => { let n = 0; for (const k of out) if (!k.g.quiet) n++; return n; };
  function loosen(k, vx, vy, wait = any(1.5, 2.5)) {
    if (k.m || k.trip || !canBreak()) return; const b = k.b; if (!k.g.quiet && !count()) { since = view.t; most = 0; }
    k.m = World.marble({ x: b.x + b.ox, y: b.y + b.oy, vx, vy, r: k.f.r, bounce: 0.36, drag: 0.3, letter: k, mask: k.g.mask }); k.spin = clamp(vx * 0.006, -7, 7) + any(-2.5, 2.5); k.back = view.t + wait; b.off = true; b.vx = b.vy = b.va = 0; k.el.classList.add("is-loose"); out.add(k); if (!k.g.quiet) most = Math.max(most, count());
  }
  // A thrown ball goes right through a heading and takes the letters along
  function smash(k, m, p) {
    const v = -(m.vx * p.nx + m.vy * p.ny); if (p.d > m.r || v < 420 || !canBreak()) return false;
    loosen(k, m.vx * 0.5 - p.nx * v * 0.3 + any(-140, 140), m.vy * 0.4 - p.ny * v * 0.25 - any(80, 320)); m.vx *= 0.9; m.vy *= 0.9; ripple(k, v * 0.25, 1.6); sound.thud(0.4); return true;
  }
  // Letters close by feel it too
  function ripple(k, force, reach = 2.2) {
    const wide = k.g.h / Math.max(1, new Set(k.g.list.map((n) => n.line)).size), far = wide * reach;
    for (const n of k.g.list) { if (n === k || n.b.off) continue; const dx = n.b.x - k.b.x, d = Math.hypot(dx, n.b.y - k.b.y); if (d > far) continue; const q = (1 - d / far) ** 2; n.b.vy += force * q; n.b.va += Math.sign(dx) * force * q * 0.004; }
  }
  // Everything at once. The later letters of a text also come home later.
  function collapse(g, x, y, wait = 2.4, each = 0.011) { g.list.forEach((k, i) => { const far = Math.hypot(k.b.x - x, k.b.y - y); loosen(k, (k.b.x - x) * 0.3 + any(-110, 110), any(-300, 30) - Math.max(0, 260 - far), wait + i * each); }); }
  // Something sweeps through the letters: slowly they give way, fast they come off
  function brush(x0, y0, x1, y1, r, dt, limit) {
    const vx = (x1 - x0) / dt, vy = (y1 - y0) / dt, v = Math.hypot(vx, vy); if (v < 40) return; const n = Math.min(12, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14)), lo = Math.min(y0, y1) - r, hi = Math.max(y0, y1) + r;
    for (const g of groups) {
      const tall = g.h / 2 + Math.abs(Math.sin(g.turn)) * g.w * 0.5; if (g.y + tall < lo || g.y - tall > hi) continue;
      for (const k of g.list) {
        const b = k.b; if (b.off) continue; const w = b.hw - PAD + r, h = b.hh - PAD + r;
        for (let i = 1; i <= n; i++) {
          const x = mix(x0, x1, i / n), y = mix(y0, y1, i / n); if (Math.abs(b.x + b.ox - x) > w || Math.abs(b.y + b.oy - y) > h || World.probe(b, x, y, 0).d > r) continue;
          if (v > limit) { loosen(k, clamp(vx * 0.34, -900, 900) + any(-120, 120), clamp(vy * 0.3, -700, 500) - any(60, 260)); if (b.off) sound.plink(k.i % 11, 0.4, x / view.w); }
          else { const q = Math.min(1, 700 / v) * Math.min(dt, 0.02) * 7; b.vx += vx * q; b.vy += vy * q; b.va += clamp((x - b.x) * vy - (y - b.y) * vx, -9e4, 9e4) * q * 1.2e-4; } break;
        }
      }
    }
  }
  const flicker = (t) => (t < 0.05 ? 1.7 : t < 0.09 ? 0.1 : t < 0.15 ? 1.3 : t < 0.19 ? 0.25 : 1 + 0.9 * Math.exp(-(t - 0.19) * 5));
  // A neon letter: it stutters, then it stays on
  function lightUp(k) { if (k.on) return; k.on = true; k.age = 0; k.el.classList.add("is-lit"); }

  function step(dt) {
    for (const g of groups) if (g.colour) for (const k of g.list) if (k.on) k.lit = flicker((k.age += dt));
    if (!out.size) return; const before = count();
    for (const k of out) {
      const b = k.b, g = k.g, m = k.m;
      if (m) {
        if (g.pin) { m.x += g.dx; m.y += g.dy; } if (m.on) k.spin = mix(k.spin, m.vx / m.r, Math.min(1, dt * 14)); b.ox = m.x - b.x; b.oy = m.y - b.y; b.oa += k.spin * dt;
        const away = b.y < view.y - g.far || b.y > view.y + view.vh + g.far || Math.abs(b.ox) > view.w * 1.2; if (!away && (view.t < k.back || g.down)) continue;
        World.forget(m); k.m = null; const full = Math.PI * 2; b.oa %= full; if (b.oa > Math.PI) b.oa -= full; if (b.oa < -Math.PI) b.oa += full; k.trip = { t: 0, T: away ? 0.01 : clamp(0.36 + Math.hypot(b.ox, b.oy) / 2600, 0.36, 0.72), x: b.ox, y: b.oy, a: b.oa, up: clamp(Math.abs(b.ox) * 0.18 + 46, 46, 170) };
      } else {
        const h = k.trip, q = Math.min(1, (h.t += dt) / h.T), e = q * q * (3 - 2 * q); b.ox = h.x * (1 - e); b.oy = h.y * (1 - e) - Math.sin(q * Math.PI) * h.up; b.oa = h.a * (1 - e); if (q < 1) continue;
        k.trip = null; b.off = false; b.ox = b.oy = b.oa = 0; b.vy = 190; b.va = any(-0.8, 0.8); k.el.classList.remove("is-loose"); out.delete(k); if (h.T > 0.1) sound.plink(k.i % 11, 0.22, b.x / view.w, 330);
      }
    }
    if (before && !count()) tell(most, view.t - since);
  }

  /* ---------- drawing ---------- */

  const seen = (g) => { const tall = g.h / 2 + Math.abs(Math.sin(g.turn)) * g.w * 0.5 + 90; return g.y + tall > view.top && g.y - tall < view.top + view.h; };
  function draw() {
    const first = sheet.k, lo = view.top - 120, hi = view.top + view.h + 120;
    for (const g of groups) {
      const visible = seen(g), q = g.turn, c = q ? Math.cos(q) : 1, n = q ? Math.sin(q) : 0;
      for (const k of g.list) {
        const b = k.b; if (!visible && !b.off) continue; const x = b.ox * c + b.oy * n, y = b.oy * c - b.ox * n, css = Math.abs(x) + Math.abs(y) + Math.abs(b.oa) * 40 > 0.05 ? `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${Math.abs(b.oa) > 0.002 ? ` rotate(${b.oa.toFixed(4)}rad)` : ""}` : ""; if (css !== k.css) k.el.style.transform = k.css = css;
        if (atlas && b.y + b.oy > lo && b.y + b.oy < hi) letterAt(b, k.f, k.lit > 0.01 ? g.colour.glow : null, k.lit * 0.34);
      }
    }
    if (atlas && sheet.k > first) sheet.groups.push({ solid: true, ink: atlas, first, count: sheet.k - first });
  }

  return { groups, out, home, split, clear, add, print, place, top, loosen, collapse, ripple, brush, lightUp, count, step, draw, get most() { return most; }, set tell(f) { tell = f; }, lost() { atlas = light = null; } };
})();
