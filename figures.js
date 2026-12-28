/* figures.js
   What the shadows can be: a small library of drawings that move. Which one belongs to which project is
   written in index.html (data-shadow). Every drawing gets the time in seconds, act (1 right after somebody
   pressed it, then fading), look (where the pointer is, from -1 to 1) and rest: only what stands still,
   because that is what the parts in the air are laid out for. */
const Figures = (() => {
  "use strict";
  const { sin, cos, PI, min, max, abs, floor } = Math, TURN = PI * 2, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (k) => k * k * (3 - 2 * k), wave = (t, speed = 1, from = 0, to = 1) => from + (to - from) * (0.5 + 0.5 * sin(t * speed)), some = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
  // Closed for a moment now and then: 0 open, 1 shut
  const blink = (t, seed = 0) => { const p = (t + seed) % 4.6, q = (t + seed) % 11; return max(clamp(1 - abs(p - 0.14) / 0.12), clamp(1 - abs(q - 5.5) / 0.12)); };

  /* ---------- the pen ---------- */

  function kit(c) {
    const smooth = (n, closed) => { const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); const m = p.length, at = (i) => (closed ? p[(i + m) % m] : p[clamp(i, 0, m - 1)]); c.beginPath(); c.moveTo(...p[0]); for (let i = 0; i < (closed ? m : m - 1); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } };
    return {
      blob(...n) { smooth(n, true); c.fill(); }, line(w, ...n) { smooth(n, false); c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.stroke(); },
      poly(...n) { c.beginPath(); for (let i = 0; i < n.length; i += 2) c.lineTo(n[i], n[i + 1]); c.closePath(); c.fill(); }, box(x, y, w, h, r = 0) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
      disc(x, y, r, q = r, a = 0) { c.beginPath(); c.ellipse(x, y, max(0, r), max(0, q), a, 0, TURN); c.fill(); }, ring(x, y, r, w, a = 0, b = TURN) { c.beginPath(); c.arc(x, y, r, a, b); c.lineWidth = w; c.lineCap = "round"; c.stroke(); },
      cut(f) { c.globalCompositeOperation = "destination-out"; f(); c.globalCompositeOperation = "source-over"; }, at(x, y, a, f, s = 1, sy = s) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, sy); f(); c.restore(); },
      inside(path, f) { c.save(); path(); c.clip(); f(); c.restore(); }, c,
    };
  }
  const smoke = (k, x, y, t, size = 1) => { for (let i = 0; i < 3; i++) { const p = (t * 0.22 + i / 3) % 1; k.disc(x + sin(p * 5 + i * 2) * 9 * size + p * 16 * size, y - p * 74 * size, (5 + 11 * p) * size * (1 - p * p * p)); } }, steam = (k, x, y, t, h = 60, n = 2, w = 7) => { for (let i = 0; i < n; i++) { const q = x + (i - (n - 1) / 2) * w * 3.2, s = (u) => sin(u * 5 - t * 2.1 + i * 1.7) * w * (0.4 + u); k.line(w * 0.86, q + s(0), y, q + s(0.33), y - h * 0.33, q + s(0.66), y - h * 0.66, q + s(1), y - h); } };

  /* ---------- the drawings ---------- */

  const all = {
    // somebody who follows a trail
    detective: { w: 456, h: 420, draw(k, { t, act, look, rest }) {
      const nod = rest ? 0 : sin(t * 0.7) * 0.018 + look[1] * 0.05 - act * 0.10;
      k.blob(46, 424, 52, 366, 88, 326, 140, 304, 176, 292, 226, 298, 276, 316, 312, 346, 326, 424, 190, 440); k.poly(112, 330, 104, 262, 150, 250, 196, 300, 236, 306, 262, 270, 290, 292, 270, 344, 190, 372);
      k.at(186, 292, nod, () => { k.at(-186, -292, 0, () => {
        k.blob(134, 164, 126, 206, 140, 252, 166, 296, 214, 300, 232, 280, 262, 274, 274, 256, 272, 242, 280, 234, 275, 224, 284, 216, 306, 206, 288, 180, 276, 158, 200, 140);
        k.blob(112, 152, 114, 104, 146, 66, 196, 52, 246, 66, 274, 108, 280, 146, 200, 160); k.blob(262, 138, 306, 146, 338, 168, 336, 178, 296, 170, 250, 168); k.blob(132, 142, 92, 156, 62, 182, 66, 192, 106, 180, 150, 168); k.disc(188, 50, 17, 10, -0.5); k.disc(212, 50, 17, 10, 0.5);
        k.cut(() => { k.line(5, 116, 134, 160, 144, 220, 144, 276, 136); k.line(4, 196, 62, 206, 100, 202, 140); }); k.line(9, 278, 240, 306, 252, 326, 272); k.box(314, 250, 30, 36, 9);
      }); });
      if (!rest) smoke(k, 330, 240, t, 0.9); const a = rest ? 0 : sin(t * 0.9) * 0.16 + look[0] * 0.10 - act * 0.35; k.at(300, 424, a, () => { k.line(38, -18, 0, 20, -34, 52, -54); k.disc(56, -58, 21); k.line(13, 56, -58, 74, -92); k.ring(90, -124, 34, 12); });
    } },
    // a puppet whose nose grows
    nose: { w: 420, h: 420, draw(k, { t, act, look, rest }) {
      const grow = rest ? 0 : clamp(max(ease(clamp(wave(t, 0.62) * 1.5 - 0.25)) * 0.72, act)), nod = rest ? 0 : sin(t * 0.8) * 0.03 + look[1] * 0.06 - grow * 0.03;
      k.blob(44, 424, 56, 362, 92, 330, 150, 316, 206, 330, 240, 362, 252, 424, 150, 440); for (let i = 0; i < 5; i++) k.disc(94 + i * 28, 324 + (i % 2) * 6, 21, 17); k.box(134, 262, 32, 60, 8);
      k.at(150, 284, nod, () => { k.at(-150, -284, 0, () => {
        k.blob(66, 190, 72, 138, 112, 106, 160, 102, 208, 118, 232, 160, 236, 206, 222, 252, 180, 282, 130, 284, 86, 252); k.poly(226, 176, 268 + grow * 138, 180, 270 + grow * 138, 192, 230, 206); k.disc(269 + grow * 138, 186, 7);
        k.poly(48, 132, 62, 110, 112, 96, 86, 18, 118, 30, 196, 86, 238, 100, 250, 120, 240, 136, 60, 146); k.line(11, 116, 76, 74, 58, 46, 22, 36, 4); k.blob(120, 80, 84, 70, 48, 38, 30, 2, 58, 14, 98, 44);
        k.cut(() => { k.line(5, 66, 124, 140, 112, 236, 112); k.disc(196, 162, 10, 10 * (1 - (rest ? 0 : blink(t)))); k.line(6, 232, 236, 214, 238, 200, 228 - act * 8); k.line(4, 118, 80, 80, 58, 48, 22); });
      }); });
    } },
    // it always finds its way back
    compass: { w: 400, h: 420, draw(k, { t, act, look, rest }) {
      k.ring(200, 40, 22, 13); k.box(184, 58, 32, 26, 6); k.ring(200, 236, 150, 30); for (let i = 0; i < 24; i++) k.at(200, 236, i / 24 * TURN, () => k.box(-(i % 6 ? 2.5 : 5), -136, i % 6 ? 5 : 10, i % 6 ? 15 : 30, 2)); if (rest) { k.disc(200, 236, 22); return; }
      k.at(200, 236, 0.62 + sin(t * 0.8) * 0.20 + sin(t * 2.1) * 0.07 + look[0] * 0.8 + ease(act) * TURN, () => { k.poly(0, -112, 24, 0, -24, 0); k.poly(0, 112, 24, 0, -24, 0); k.cut(() => { k.poly(0, 90, 14, 8, -14, 8); }); k.disc(0, 0, 17); k.cut(() => k.disc(0, 0, 6)); });
    } },
    // many live in it, and everyone has a key of their own
    house: { w: 400, h: 420, draw(k, { t, act, look, rest }) {
      k.box(74, 138, 252, 276, 3); k.poly(48, 150, 200, 34, 352, 150, 344, 162, 56, 162); k.box(266, 46, 34, 74, 2); k.box(258, 40, 50, 14, 3); k.box(40, 404, 320, 14, 4); if (rest) return; smoke(k, 283, 36, t, 0.72);
      k.cut(() => { k.disc(200, 108, 17); for (let i = 0; i < 9; i++) { const c = i % 3, r = floor(i / 3), x = 98 + c * 74, y = 172 + r * 78; if (r === 2 && c === 1) { k.box(x + 4, y + 10, 48, 60, [24, 24, 0, 0]); continue; } const p = t * 0.16 + some(i) * 9, now = some(i * 7 + floor(p)) > 0.42 ? 1 : 0, was = some(i * 7 + floor(p) - 1) > 0.42 ? 1 : 0, open = max(was + (now - was) * ease(clamp((p % 1) * 9)), clamp(act * 2.4 - i * 0.12)); k.box(x, y, 56, 52 * open, 2); } });
      const y0 = 172; k.box(123.5, y0 - 2, 5, 212); k.box(271.5, y0 - 2, 5, 212); k.box(197.5, y0 - 2, 5, 134); for (const y of [196, 274, 352]) { k.box(96, y, 60, 5); k.box(244, y, 60, 5); if (y < 350) k.box(170, y, 60, 5); } k.box(184, 60 + 45, 32, 5); k.box(197.5, 90, 5, 36);
      const walk = 100 + ((t * 11) % 150), head = (x, y) => { k.disc(x, y, 9, 10); k.blob(x - 14, y + 30, x - 11, y + 13, x, y + 9, x + 11, y + 13, x + 14, y + 30); }; k.inside(() => { k.c.beginPath(); k.c.rect(246, 172, 56, 52); }, () => head(246 + (walk - 100) * 0.6 - 16, 197)); k.inside(() => { k.c.beginPath(); k.c.rect(98, 328, 56, 52); }, () => { k.blob(112, 382, 110, 362, 118, 350, 128, 352, 134, 366, 134, 382); k.disc(116, 348, 10); k.poly(107, 344, 108, 332, 115, 340); k.poly(118, 339, 125, 332, 125, 346); k.line(5, 132, 378, 144, 374, 146 + sin(t * 2) * 4, 360); });
      k.disc(218, 384, 3.5);
    } },
    // it has read all of them
    owl: { w: 400, h: 420, draw(k, { t, act, look, rest }) {
      const lift = rest ? 0 : ease(clamp(act * 1.3)) * (0.75 + 0.25 * sin(t * 16)), tilt = rest ? 0 : look[0] * 0.10 + sin(t * 0.5) * 0.03, shut = rest ? 0 : blink(t, 1.3);
      k.box(62, 380, 276, 24, 5); k.box(84, 356, 238, 24, 5); k.box(46, 404, 306, 14, 4); if (!rest) k.cut(() => { k.box(84, 362, 214, 3); k.box(84, 371, 214, 3); k.box(84, 386, 254, 3); k.box(84, 395, 254, 3); });
      k.blob(200, 120, 284, 146, 302, 214, 288, 292, 248, 344, 200, 358, 152, 344, 112, 292, 98, 214, 116, 146); for (const s of [-1, 1]) k.at(200 + s * 88, 178, s * -lift * 1.5, () => k.blob(-s * 8, -16, s * 22, 20, s * 26, 84, s * 6, 142, -s * 10, 158, -s * 20, 80));
      k.at(200, 186, tilt, () => { k.at(-200, -186, 0, () => { k.blob(96, 52, 148, 78, 200, 72, 252, 78, 304, 52, 306, 112, 298, 172, 252, 206, 200, 214, 148, 206, 102, 172, 94, 112); if (rest) return; k.cut(() => { for (const x of [154, 246]) k.disc(x, 138, 39, 39 * (1 - shut)); k.poly(200, 160, 213, 180, 200, 204, 187, 180); }); for (const x of [154, 246]) k.disc(x + look[0] * 14, 138 + look[1] * 13, 22, 22 * (1 - shut)); k.cut(() => { for (const x of [154, 246]) k.disc(x + look[0] * 14 + 7, 131 + look[1] * 13, 5.5 * (1 - shut)); }); }); });
      if (!rest) k.cut(() => { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r % 2); i++) { const x = 200 + (i - (3 - (r % 2)) / 2) * 34, y = 240 + r * 30; k.line(4.5, x - 10, y, x, y + 9, x + 10, y); } }); k.line(8, 172, 350, 168, 362); k.line(8, 186, 352, 186, 364); k.line(8, 214, 352, 214, 364); k.line(8, 228, 350, 232, 362);
    } },
    // it looks back at you
    eye: { w: 460, h: 340, draw(k, { t, act, look, rest }) {
      const shut = rest ? 0 : max(blink(t, 0.6), clamp(1 - abs(act - 0.82) / 0.10)), x = 230 + look[0] * 46 + (rest ? 0 : sin(t * 0.45) * 12 * (1 - abs(look[0]))), y = 178 + look[1] * 20, up = 72 + shut * 120, lid = () => { const c = k.c; c.beginPath(); c.moveTo(34, 184); c.bezierCurveTo(110, up - 14, 330, up - 34, 428, 176); c.bezierCurveTo(350, 298, 120, 304, 34, 184); c.closePath(); };
      k.inside(lid, () => { if (rest) { k.disc(x, y, 66); return; } k.disc(x, y, 74); k.cut(() => { k.ring(x, y, 52, 5); for (let i = 0; i < 18; i++) k.at(x, y, i / 18 * TURN + t * 0.05, () => k.box(-1.6, -50, 3.2, 14)); k.disc(x + 20, y - 20, 11); }); });
      lid(); k.c.lineWidth = 21; k.c.lineJoin = k.c.lineCap = "round"; k.c.stroke(); for (let i = 0; i < 7; i++) { const q = i / 6, a = (q - 0.5) * 1.5, bx = 74 + q * 318, by = 92 + (q - 0.5) ** 2 * 190 + shut * (96 - (q - 0.5) ** 2 * 260), s = shut * 0.9; k.line(10, bx, by, bx + sin(a) * 26, by - 20 * (1 - 2 * s), bx + sin(a) * 40 + (q - 0.5) * 16, by - 46 * (1 - 2 * s)); }
      if (!rest && act > 0.02) { const g = 14 * (1 - act), o = 11 * clamp(act * 5); for (const [cx, cy, sx, sy] of [[8, 8, 1, 1], [452, 8, -1, 1], [8, 332, 1, -1], [452, 332, -1, -1]]) { k.line(o, cx + sx * (g + 44), cy + sy * g, cx + sx * g, cy + sy * g); k.line(o, cx + sx * g, cy + sy * g, cx + sx * g, cy + sy * (g + 44)); } }
    } },
    // a working day
    desk: { w: 660, h: 420, draw(k, { t, act, look, rest }) {
      const tap = (n) => (rest ? 0 : max(0, sin(t * 13 + n)) * 5 * (sin(t * 0.9) > -0.45 ? 1 : 0)), up = rest ? 0 : ease(clamp(act * 2.2)), nod = rest ? 0 : sin(t * 0.8) * 0.02 - up * 0.10 + look[0] * 0.03;
      k.box(26, 270, 424, 17, 5); k.box(56, 284, 14, 128, 3); k.box(404, 284, 14, 128, 3); k.box(10, 406, 640, 12, 5);                                                     // the desk, the floor
      k.poly(202, 166, 212, 163, 246, 260, 236, 264); k.box(236, 257, 92, 13, 5);                                                                                                  // the laptop
      k.blob(66, 270, 62, 238, 74, 204, 96, 196, 116, 206, 128, 236, 130, 270); k.disc(84, 184, 25, 22); k.poly(62, 178, 58, 148, 80, 164); k.poly(88, 163, 108, 148, 106, 180);    // the cat
      if (!rest) { const s = sin(t * 1.5) * 16; k.line(11, 112, 262, 138, 280, 140, 306, 136 + s * 0.5, 330, 146 + s, 350); k.cut(() => { const b = 1 - blink(t, 2.2); k.disc(77, 183, 3.6, 3.8 * b); k.disc(92, 183, 3.6, 3.8 * b); }); }
      k.blob(162, 270, 158, 240, 162, 236, 190, 236, 194, 240, 190, 270); k.ring(194, 251, 8, 5, -PI / 2, PI / 2); if (!rest) steam(k, 176, 228, t, 52, 2, 5);                        // the cup
      k.box(500, 190, 15, 134, 7); k.blob(398, 330, 400, 318, 440, 314, 500, 316, 512, 324, 500, 334, 440, 336); k.box(448, 332, 14, 52, 3); k.line(11, 408, 402, 455, 384, 502, 402);   // the chair
      k.blob(404, 174, 424, 154, 458, 156, 486, 186, 498, 246, 500, 318, 440, 324, 416, 300, 414, 250, 400, 210); k.line(43, 470, 304, 410, 306, 366, 304); k.line(33, 362, 306, 354, 346, 352, 390); k.blob(370, 408, 322, 408, 318, 398, 340, 386, 368, 384);
      k.at(436, 162, nod, () => { k.box(-14, -40, 34, 52, 10); k.blob(-30, -104, 0, -118, 30, -104, 40, -74, 30, -42, 6, -30, -14, -28, -30, -32, -35, -42, -32, -50, -36, -56, -33, -62, -46, -70, -35, -84); k.blob(-36, -96, -42, -116, -22, -134, 14, -136, 42, -118, 50, -82, 38, -50, 24, -50, 20, -74, 4, -94, -16, -100); });   // the one who works here
      k.line(28, 424, 184, 396, 232, 372, 256); k.line(22, 372, 256, 332, 250 - tap(0), 304, 252 - tap(0)); if (!rest) { const w = up * (0.25 + sin(t * 11) * 0.26); if (up > 0.02) { k.line(27, 432, 186, 392 - up * 22, 206 - up * 66, 380 - up * 24 + w * 10, 230 - up * 132); k.at(380 - up * 24 + w * 10, 230 - up * 142, -0.25 + w, () => { k.disc(0, -4, 15, 17); for (let i = 0; i < 4; i++) k.line(7, -10 + i * 7, -10, -14 + i * 9.4, -33 - (i % 3 ? 3 : 0)); k.line(8, 9, 2, 22, -9); }); } }
      k.poly(562, 340, 618, 340, 610, 408, 570, 408); for (let i = 0; i < 6; i++) { const a = -1.15 + i * 0.46 + (rest ? 0 : sin(t * 0.9 + i) * 0.05); k.at(590, 342, a, () => k.blob(0, 6, -13, -46, -3, -108 - (i % 2) * 18, 13, -46)); }                    // the plant
    } },

    /* ---------- the smaller ones ---------- */

    camera: { w: 400, h: 400, draw(k, { t, act, look, rest }) { const a = rest ? 0 : sin(t * 0.7) * 0.05 + look[1] * 0.10; k.line(15, 170, 262, 108, 390); k.line(15, 170, 262, 170, 392); k.line(15, 170, 262, 236, 390); k.at(170, 200, a, () => { k.box(-112, -52, 204, 122, 16); k.poly(88, -4, 170, -48, 170, 68, 88, 26); for (const [x, r, v] of [[-62, 40, 1.1], [30, 48, 0.9]]) { k.disc(x, -88, r); if (!rest) k.cut(() => { for (let i = 0; i < 3; i++) k.at(x, -88, t * v + i / 3 * TURN + act * 5, () => k.disc(0, -r * 0.54, r * 0.25)); k.disc(x, -88, 4); }); } if (!rest) k.cut(() => { if (sin(t * 3) > 0) k.disc(-84, -26, 8); }); }); } },
    duck: { w: 400, h: 380, draw(k, { t, act, look, rest }) { const b = rest ? 0 : sin(t * 1.6) * 5, a = rest ? 0 : sin(t * 1.6 + 1) * 0.045 - act * 0.25; k.at(200, 250 + b, a, () => { k.at(-200, -250, 0, () => { k.blob(52, 206, 98, 232, 160, 214, 214, 190, 290, 204, 326, 252, 306, 318, 236, 344, 146, 340, 88, 306); k.disc(252, 128, 72); k.blob(306, 112, 354, 108, 382, 120, 364, 134, 388, 146, 348, 158, 306, 148); if (!rest) k.cut(() => { k.disc(270, 108, 9, 9 * (1 - blink(t, 3))); k.line(6, 132, 262, 176, 292, 236, 276); }); }); }); for (let i = 0; i < 9; i++) { const x = i * 50 + (rest ? 0 : ((t * 14) % 50)) - 25; k.blob(x - 28, 372, x - 26, 336, x, 326, x + 26, 336, x + 28, 372); } k.box(0, 344, 400, 36); } },
    broom: { w: 400, h: 400, draw(k, { t, act, rest }) { const s = rest ? 0 : sin(t * (2 + act * 3)) * (0.13 + act * 0.16); k.at(214, -40, s, () => { k.box(-8, 40, 16, 262, 7); k.box(-31, 296, 62, 25, 8); k.poly(-34, 318, 34, 318, 74, 420, -74, 420); if (!rest) k.cut(() => { for (let i = -3; i < 4; i++) k.line(4, i * 9, 346, i * 17, 424); }); }); k.box(20, 386, 360, 12, 5); if (!rest) for (let i = 0; i < 7; i++) { const p = (t * 0.5 + i / 7) % 1; k.disc(214 + sin(-s * 6) * 90 + (i % 2 ? 1 : -1) * (26 + p * 80), 372 - sin(p * PI) * (24 + 22 * some(i)), 6 * (1 - p)); } } },
    birds: { w: 400, h: 380, draw(k, { t, act, look, rest }) { k.line(9, 6, 292, 120, 306, 280, 306, 394, 290); [[128, 0], [262, 0.35]].forEach(([x, d], i) => { const p = ((t - d) * 0.5) % 1, hop = rest ? 0 : max(0, sin(clamp(p * 5) * PI)) * (16 + act * 50), s = i ? -1 : 1, bow = rest ? 0 : max(0, sin(clamp((p - 0.35) * 4) * PI)) * 0.34 + look[1] * 0.08; k.at(x, 302 - hop, 0, () => { k.line(6, -8, -20, -10, 2); k.line(6, 10, -20, 12, 2); k.blob(-50, -62, -14, -98, 26, -100, 46, -66, 32, -28, 0, -16, -34, -28); k.poly(-34, -62, -92, -34, -84, -20, -24, -34); k.at(26, -92, bow, () => { k.disc(4, -16, 30); k.poly(28, -28, 58, -14, 28, -4); if (!rest) k.cut(() => k.disc(12, -20, 4.6)); }); if (!rest) k.cut(() => k.line(4.5, -30, -62, -4, -46, 22, -58)); }, s, 1); }); } },
    cup: { w: 400, h: 400, draw(k, { t, rest, act }) { k.blob(84, 172, 176, 166, 268, 172, 264, 262, 236, 330, 176, 342, 116, 330, 88, 262); k.ring(276, 236, 42, 20, -PI * 0.62, PI * 0.6); k.box(60, 346, 236, 18, 9); if (!rest) { k.cut(() => k.disc(176, 176, 78, 8)); steam(k, 176, 150, t * (1 + act), 118, 3, 11); } } },
    key: { w: 420, h: 300, draw(k, { t, act, rest }) { k.at(210, 150, rest ? 0 : sin(t * 0.8) * 0.06 + ease(act) * PI, () => { k.ring(-116, 0, 58, 34); k.box(-54, -15, 238, 30, 8); k.box(116, 8, 24, 54, 4); k.box(152, 8, 26, 70, 4); k.box(84, 8, 18, 36, 4); if (!rest) k.cut(() => k.box(-30, -3, 190, 6, 3)); }); } },
    rocket: { w: 360, h: 440, draw(k, { t, act, rest }) { const y = rest ? 0 : sin(t * 1.3) * 7 - act * 26; k.at(180, 190 + y, 0, () => { k.blob(0, -176, 46, -118, 62, -40, 58, 50, 40, 106, 0, 112, -40, 106, -58, 50, -62, -40, -46, -118); k.blob(54, 26, 112, 86, 116, 156, 88, 128, 44, 112); k.blob(-54, 26, -112, 86, -116, 156, -88, 128, -44, 112); if (!rest) { k.cut(() => { k.disc(0, -46, 27); k.line(5, -58, 28, 0, 38, 58, 28); }); k.ring(0, -46, 15, 6); const f = 1 + 0.16 * sin(t * 31) + 0.10 * sin(t * 47) + act; k.blob(-30, 122, 0, 116, 30, 122, 24, 152, 0, 122 + 84 * f, -24, 152); } }); } },
    robot: { w: 400, h: 420, draw(k, { t, act, look, rest }) { const a = rest ? 0 : sin(t * 0.8) * 0.03 + look[0] * 0.08, w = rest ? 0 : ease(clamp(act * 1.6)); k.box(118, 246, 164, 132, 22); k.box(180, 214, 40, 40, 4); k.box(136, 372, 44, 44, 8); k.box(220, 372, 44, 44, 8); k.line(24, 116, 270, 78, 300, 70, 352); k.line(24, 284, 270, 324, 300 - w * 70, 330 + w * 10, 352 - w * 180 + sin(t * 12) * 10 * w); k.at(200, 220, a, () => { k.box(-92, -138, 184, 128, 30); k.line(9, 0, -134, 0, -176); k.disc(0, -186, 15); k.box(-108, -98, 20, 46, 7); k.box(88, -98, 20, 46, 7); if (!rest) { const b = 1 - blink(t, 0.9); k.cut(() => { k.box(-58, -100 + 22 * (1 - b), 42, 44 * b, 10); k.box(16, -100 + 22 * (1 - b), 42, 44 * b, 10); k.box(-40, -40, 80, 9, 4); }); k.disc(-37 + look[0] * 9, -78 + look[1] * 9, 10 * b); k.disc(37 + look[0] * 9, -78 + look[1] * 9, 10 * b); } }); if (!rest) k.cut(() => { for (let i = 0; i < 3; i++) if (floor(t * 3) % 3 === i) k.disc(162 + i * 38, 292, 9); k.box(150, 322, 100, 7, 3); k.box(150, 338, 70, 7, 3); }); } },
    cat: { w: 380, h: 420, draw(k, { t, act, look, rest }) { const s = rest ? 0 : sin(t * 1.3); k.blob(190, 176, 246, 204, 280, 276, 290, 352, 272, 398, 190, 408, 108, 398, 90, 352, 100, 276, 134, 204); if (!rest) k.line(25, 250, 388, 318, 388, 346 + s * 6, 340, 326 + s * 20, 290, 342 + s * 26, 252); k.at(190, 176, rest ? 0 : look[0] * 0.12 + s * 0.03, () => { k.blob(-58, 40, -44, -4, 44, -4, 58, 40, 0, 60); k.disc(0, -48, 72, 62); k.poly(-68, -62, -66, -134, -16, -100); k.poly(68, -62, 66, -134, 16, -100); if (!rest) { k.line(4, -40, -36, -108, -46); k.line(4, -40, -28, -106, -22); k.line(4, 40, -36, 108, -46); k.line(4, 40, -28, 106, -22); const b = (1 - blink(t, 1.9)) * (1 - 0.5 * act); k.cut(() => { k.disc(-28, -54, 12, 13 * b); k.disc(28, -54, 12, 13 * b); k.poly(-7, -34, 7, -34, 0, -26); }); k.disc(-28 + look[0] * 5, -54, 4, 11 * b); k.disc(28 + look[0] * 5, -54, 4, 11 * b); } }); } },
    bird: { w: 440, h: 320, draw(k, { t, act, rest }) { const f = rest ? 0.2 : sin(t * (4 + act * 5)), y = rest ? 0 : -f * 10; k.at(0, y, 0, () => { k.blob(96, 176, 150, 156, 226, 146, 300, 150, 338, 168, 306, 204, 232, 216, 150, 204); k.disc(332, 150, 31); k.poly(356, 140, 402, 152, 356, 162); k.poly(118, 166, 24, 142, 48, 176, 18, 206, 118, 196); const tip = (x, y) => [x - abs(f) * 12, 174 - f * y]; k.blob(262, 172, 250, 166, ...tip(222, 86), ...tip(164, 158), ...tip(128, 150), ...tip(146, 118), ...tip(116, 116), ...tip(134, 82), ...tip(112, 76), 150, 176, 196, 184); if (!rest) k.cut(() => k.disc(340, 143, 5)); }); } },
    bulb: { w: 360, h: 420, draw(k, { t, act, rest }) { k.blob(180, 44, 262, 70, 300, 148, 280, 216, 236, 268, 226, 306, 134, 306, 124, 268, 80, 216, 60, 148, 98, 70); k.box(134, 316, 92, 18, 8); k.box(138, 340, 84, 18, 8); k.box(152, 364, 56, 22, 10); if (!rest) { const g = 1 - 0.25 * abs(sin(t * 0.7)); k.cut(() => { k.line(9 * g, 146, 300, 152, 220, 128, 164, 152, 146, 180, 184, 208, 146, 232, 164, 208, 220, 214, 300); }); for (let i = 0; i < 7; i++) k.at(180, 160, (i - 3) * 0.52, () => k.line(11 * clamp(wave(t, 1.4) + act), 0, -146, 0, -166 - 10 * act)); } } },
  };
  // Drawn s times as large, with room for what moves on three sides. Below it ends with the drawing
  const ROOM = 46, size = (name) => ({ w: all[name].w + ROOM * 2, h: all[name].h + ROOM });
  function paint(c, name, state, s = 1) { const f = all[name]; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(s, 0, 0, s, ROOM * s, ROOM * s); c.fillStyle = c.strokeStyle = "#fff"; c.globalCompositeOperation = "source-over"; f.draw(kit(c), { t: 0, act: 0, look: [0, 0], rest: false, ...state }); }
  // What they are called, for whoever has found one
  const called = { detective: "a detective", nose: "a long nose", compass: "a compass", house: "a house", owl: "an owl", eye: "an eye", desk: "a desk", camera: "a film camera", duck: "a duck", broom: "a broom", birds: "two birds", cup: "a cup of chai", key: "a key", rocket: "a rocket", robot: "a robot", cat: "a cat", bird: "a bird", bulb: "a light bulb" };
  return { all, names: Object.keys(all), called, size, paint };
})();
