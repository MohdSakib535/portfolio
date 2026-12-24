/* building.js
   What stands where: five letter-shaped buildings, the city behind them and the
   eight floors inside the I. Everything is a box with rounded corners. */
const Building = (() => {
  "use strict";
  const { ROOM, CELL, GRID, KIND, ON, HOW, rgb } = Engine;
  const TOP = ROOM.h * ROOM.n, HW = ROOM.w / 2, HD = ROOM.d / 2;

  /* A steady random source, so the city is the same for everybody */
  let seed = 7;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  /* ---------- the maker ---------- */

  const fresh = () => ({ solid: [[], [], []], clear: [[], [], []] });
  let to = fresh(), lift = 0, fixed = ON.street, whole = null, habit = null;

  /* Boxes are given by their centre on the floor plan and their underside.
     r: corner radius, kind, glow, yaw / q: rotation, x: four numbers of its own */
  const box = (x, y, z, w, h, d, colour, o) => put(x, y + h / 2, z, w, h, d, colour, o);
  function put(x, y, z, w, h, d, colour, o = {}) {
    const g = whole || [x, y - h / 2, z, 0];
    const small = Math.min(w, h, d) / 2, r = Math.min(o.r ?? 0.05, small), kind = o.kind ?? KIND.matte;
    const m = o.mesh ?? (r <= 0.012 ? 0 : r > 0.26 && r / small > 0.6 ? 2 : 1), c = typeof colour === "string" ? rgb(colour) : colour;
    const q = o.q || (o.yaw ? [0, Math.sin(o.yaw / 2), 0, Math.cos(o.yaw / 2)] : [0, 0, 0, 1]), a = o.x || [0, 0, 0, 0];
    (kind % 60 >= KIND.glass ? to.clear : to.solid)[m].push(x, y + lift, z, m ? r : 0, w / 2, h / 2, d / 2, kind, q[0], q[1], q[2], q[3], c[0], c[1], c[2], o.glow ?? 0, a[0], a[1] ?? 0, a[2] ?? 0, a[3] ?? 0, g[0], g[1] + lift, g[2], fixed * 16 + g[3]);
  }

  /* Everything made inside `make` is one object: it grows from (x, y, z), in its own way,
     after waiting its turn (0 first, 1 last) while its floor puts itself together */
  function as(how, turn, x, y, z, make) { const was = whole; whole = [x, y, z, HOW[how] + Math.min(0.99, Math.max(0, turn))]; try { return make(); } finally { whole = was; } }
  /* Fixes what is made inside to a part of the tower instead of the street */
  function on(part, floor, make) { const was = fixed; fixed = ON[part] + floor; try { return make(); } finally { fixed = was; } }
  /* The way furniture and people arrive when nothing else was said. The lift door is where it starts. */
  const manners = (how, make) => { const was = habit; habit = how; try { return make(); } finally { habit = was; } };
  const fromDoor = (x, z) => Math.min(1, Math.hypot(x + 5.5, z + 3.4) / 15);
  const piece = (make, later = 0) => (x, z, ...rest) => (whole || !habit ? make(x, z, ...rest) : as(habit, fromDoor(x, z) * 0.7 + later, x, 0, z, () => make(x, z, ...rest)));
  const ball = (x, y, z, r, colour, o = {}) => box(x, y - r, z, r * 2, r * 2, r * 2, colour, { r, mesh: 2, ...o });

  const FLAT = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];  // a sheet lying on the floor
  const spin = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const about = (axis, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[axis] = Math.sin(a / 2); return q; };
  const sheet = (x, y, z, w, d, colour, o = {}) => put(x, y, z, w, d, 0.002, colour, { r: 0, kind: KIND.beam, x: [1, 0], q: FLAT, ...o });
  const shade = (x, z, w, d = w, a = 0.62) => sheet(x, 0.035, z, w, d, "#000000", { kind: KIND.blob, x: [a] });
  const beam = (a, b, wide, colour, glow, o = {}) => { // a ribbon of light between two points, always upright
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), yaw = Math.atan2(d[0], d[2]), tilt = Math.acos(d[1] / l);
    put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, wide, l, 0.002, colour, { r: 0, kind: KIND.beam, glow, x: [0, 0], q: spin(about(1, yaw), about(0, tilt)), ...o });
  };

  /* A frame of its own: things are built facing forward (+z) and then turned */
  function rig(x, z, yaw = 0, s = 1, y = 0) {
    const sn = Math.sin(yaw), cs = Math.cos(yaw), turn = about(1, yaw);
    const part = (lx, ly, lz, w, h, d, colour, o = {}) => put(x + (lx * cs + lz * sn) * s, y + (ly + h / 2) * s, z + (lz * cs - lx * sn) * s, w * s, h * s, d * s, colour, { ...o, r: (o.r ?? 0.03) * s, q: o.q ? spin(turn, o.q) : turn });
    // a limb hangs from a joint and swings forward
    part.limb = (lx, ly, lz, w, len, swing, colour, o = {}) => { const c = Math.cos(swing), k = Math.sin(swing); part(lx, ly - (len / 2) * c - len / 2, lz + (len / 2) * k, w, len, w, colour, { r: w / 2, ...o, q: about(0, -swing) }); return [lx, ly - len * c, lz + len * k]; };
    return part;
  }

  /* ---------- people ---------- */

  const LOOKS = [
    { skin: "#b57a52", hair: "#1c1720", top: "#f2f5ff", legs: "#2c3768" }, { skin: "#8f5a3a", hair: "#15121a", top: "#ff8a4c", legs: "#26305c" },
    { skin: "#c98f66", hair: "#2b1c18", top: "#3f6df0", legs: "#1f2748" }, { skin: "#a56a45", hair: "#17131b", top: "#23b7a0", legs: "#3a4578" },
    { skin: "#d2a07a", hair: "#3a2620", top: "#f4c14d", legs: "#2b3566" }, { skin: "#7f4f34", hair: "#120f16", top: "#7a5af0", legs: "#1f2748" },
    { skin: "#b9825c", hair: "#1c1720", top: "#e8506a", legs: "#30396a" }, { skin: "#c58a60", hair: "#211a1f", top: "#9fb2e8", legs: "#232c55" },
  ];
  /* pose: stand, walk, sit, type, point. t drives the movement. */
  const person = piece(function (x, z, yaw, pose = "stand", t = 0, look = 0, o = {}) {
    const L = { ...LOOKS[look % LOOKS.length], ...o.look }, sit = pose === "sit" || pose === "type", s = o.s ?? 1.14, step = Math.sin(t * 7), bob = pose === "walk" ? Math.abs(Math.cos(t * 7)) * 0.035 : Math.sin(t * 1.6 + look) * 0.006;
    const p = rig(x, z, yaw, s, (o.y ?? 0) + bob), hip = sit ? 0.52 : 0.86, nod = Math.sin(t * 0.7 + look * 2) * 0.06;
    if (!o.y) shade(x, z, sit ? 1 : 0.95, sit ? 1 : 0.95, 0.55);
    for (const k of [-1, 1]) {
      if (sit) { const knee = p.limb(k * 0.11, hip + 0.06, 0.02, 0.17, 0.46, Math.PI / 2, L.legs); p.limb(knee[0], knee[1] + 0.03, knee[2] - 0.05, 0.145, 0.5, 0, L.legs); p(knee[0], 0, knee[2] + 0.02, 0.13, 0.08, 0.26, "#e9edfb", { r: 0.04 }); }
      else { const a = pose === "walk" ? k * step * 0.55 : 0; const foot = p.limb(k * 0.11, hip, 0, 0.17, 0.82, a, L.legs); p(foot[0], foot[1] - 0.03, foot[2] + 0.05, 0.14, 0.09, 0.27, "#e9edfb", { r: 0.04 }); }
      const type = Math.sin(t * 11 + k * 1.7 + look) * 0.05;
      if (pose === "type") { const e = p.limb(k * 0.265, hip + 0.52, 0.02, 0.125, 0.3, 0.35, L.top); p.limb(e[0] - k * 0.04, e[1], e[2], 0.1, 0.34, 1.35 + type, L.skin); }
      else if (pose === "point" && k === 1) { const e = p.limb(0.265, hip + 0.54, 0.02, 0.125, 0.3, 1.5 + Math.sin(t * 1.3) * 0.25, L.top); p.limb(e[0], e[1], e[2], 0.1, 0.32, 1.9 + Math.sin(t * 1.3) * 0.35, L.skin); }
      else { const a = pose === "walk" ? -k * step * 0.5 : 0.06 + nod * 0.4; const e = p.limb(k * 0.265, hip + 0.54, 0, 0.125, 0.3, a, L.top); p.limb(e[0], e[1], e[2], 0.1, 0.3, a + (o.carry ? 1.4 : 0.22), L.skin); }
    }
    p(0, hip - 0.04, 0, 0.44, 0.63, 0.27, L.top, { r: 0.125 });
    p(0, hip + 0.55, 0, 0.13, 0.14, 0.13, L.skin, { r: 0.05 });
    const h = hip + 0.62; p(nod * 0.3, h, 0.015, 0.29, 0.33, 0.3, L.skin, { r: 0.145, mesh: 2 });
    p(nod * 0.3, h + 0.13, -0.035, 0.32, 0.23, 0.31, L.hair, { r: 0.11, mesh: 2 });
    if (o.badge) p(0, hip + 0.24, 0.14, 0.11, 0.14, 0.012, o.badge, { r: 0.01, glow: 0.8 });
    if (o.carry) p(0, hip + 0.2, 0.3, 0.42, 0.03, 0.3, "#c9d3f2", { r: 0.01 });
    return s;
  }, 0.3);

  /* ---------- furniture ---------- */

  const chair = piece(function (x, z, yaw, colour = "#33407c") {
    const p = rig(x, z, yaw, 1.14); p(0, 0.44, 0, 0.5, 0.09, 0.5, colour, { r: 0.04 }); p(0, 0.6, -0.24, 0.46, 0.52, 0.07, colour, { r: 0.035 });
    p(0, 0.08, 0, 0.06, 0.38, 0.06, "#8b97c8", { r: 0.02 }); p(0, 0.03, 0, 0.52, 0.05, 0.08, "#8b97c8", { r: 0.02 }); p(0, 0.03, 0, 0.08, 0.05, 0.52, "#8b97c8", { r: 0.02 });
  }, 0.12);
  /* The person at a desk looks at +z of the desk's own frame; screens look back at them */
  const desk = piece(function (x, z, yaw, o = {}) {
    const p = rig(x, z, yaw, 1.14), w = o.w ?? 1.75, top = o.top ?? "#f1e4d0";
    p(0, 0.72, 0, w, 0.06, 0.86, top, { r: 0.025 }); for (const k of [-1, 1]) { p(k * (w / 2 - 0.1), 0, 0.3, 0.06, 0.72, 0.06, "#c3cdec", { r: 0.02 }); p(k * (w / 2 - 0.1), 0, -0.3, 0.06, 0.72, 0.06, "#c3cdec", { r: 0.02 }); }
    const n = o.screens ?? 1;
    for (let i = 0; i < n; i++) { const sx = (i - (n - 1) / 2) * 0.86, tilt = -sx * 0.22; p(sx, 0.78, 0.2, 0.2, 0.02, 0.16, "#8b97c8", { r: 0.01 }); p(sx, 0.79, 0.23, 0.05, 0.22, 0.04, "#8b97c8", { r: 0.01 }); p(sx, 0.93, 0.2, 0.8, 0.48, 0.04, "#202a55", { r: 0.012, kind: KIND.screen, x: [(o.show ?? 0) + (i % 2 ? 1 : 0) * (o.mix ?? 1), rnd(1, 50), o.bright ?? 1.15, 0], q: about(1, Math.PI + tilt) }); }
    p(0, 0.785, -0.16, 0.44, 0.02, 0.15, "#dfe6fb", { r: 0.008 }); p(0.36, 0.785, -0.16, 0.07, 0.025, 0.11, "#dfe6fb", { r: 0.01 });
    if (o.mug !== false) p(-w / 2 + 0.24, 0.785, -0.1, 0.09, 0.11, 0.09, pick(["#ff8a4c", "#f4c14d", "#3f6df0", "#f2f5ff"]), { r: 0.03 });
    if (rnd() < 0.4) { p(w / 2 - 0.22, 0.785, 0.24, 0.14, 0.13, 0.14, "#f2f5ff", { r: 0.03 }); const s = Math.sin(yaw), c = Math.cos(yaw); ball(x + ((w / 2 - 0.22) * c + 0.24 * s) * 1.14, 1.2, z + (0.24 * c - (w / 2 - 0.22) * s) * 1.14, 0.17, "#4e9a68", { kind: KIND.leaf }); }
  });
  const plant = piece(function (x, z, s = 1, pot = "#f2f5ff") {
    box(x, 0, z, 0.62 * s, 0.6 * s, 0.62 * s, pot, { r: 0.12 * s }); box(x, 0.55 * s, z, 0.07 * s, 0.9 * s, 0.07 * s, "#5a4636", { r: 0.02 });
    for (let i = 0; i < 7; i++) { const a = i * 2.4; ball(x + Math.cos(a) * 0.34 * s, (1.15 + (i % 3) * 0.32) * s, z + Math.sin(a) * 0.34 * s, rnd(0.24, 0.38) * s, pick(["#3f8a5e", "#4e9a68", "#2f7350"]), { kind: KIND.leaf }); }
  }, 0.18);
  const sofa = piece(function (x, z, yaw, w = 2.4, colour = "#4a5fd0") {
    const p = rig(x, z, yaw); p(0, 0.1, 0, w, 0.34, 0.95, colour, { r: 0.12 }); p(0, 0.4, -0.36, w, 0.5, 0.26, colour, { r: 0.12 }); for (const k of [-1, 1]) p(k * (w / 2 - 0.12), 0.3, 0, 0.24, 0.36, 0.95, colour, { r: 0.1 });
    for (let i = 0; i < Math.round(w / 0.8); i++) p((i - (Math.round(w / 0.8) - 1) / 2) * 0.74, 0.42, 0.05, 0.7, 0.14, 0.66, colour, { r: 0.06 });
  });

  /* ---------- lettering ----------
     Every word painted on a wall lives on one sheet that is sent to the graphics card once. */
  const lettering = (() => {
    const S = 2048, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { alpha: false });
    g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.fillStyle = "#fff"; let floor = 8; const seen = new Map(), shelves = [];
    const slot = (w, h) => {
      let s = shelves.find((q) => h <= q.h && h > q.h * 0.72 && q.x + w < S - 8);
      if (!s) { s = { x: 8, y: floor, h: Math.ceil(h * 1.08) }; floor += s.h + 10; shelves.push(s); if (floor > S) console.warn("lettering sheet is full"); }
      const at = [s.x, s.y]; s.x += w + 10; return at;
    };
    const rect = ([ax, ay], w, h) => [ax / S, ay / S, (ax + w) / S, (ay + h) / S];
    const font = (px, weight, wide) => { g.font = `${weight} ${px}px "HQ Sans", "Helvetica Neue", Arial, sans-serif`; if ("fontStretch" in g) g.fontStretch = wide ? "expanded" : "normal"; g.textBaseline = "alphabetic"; };
    return {
      canvas: c,
      word(text, px = 90, weight = 750, wide = true) {
        const key = [text, px, weight, wide].join(); if (seen.has(key)) return seen.get(key);
        font(px, weight, wide); const m = g.measureText(text), up = m.actualBoundingBoxAscent, w = Math.ceil(m.actualBoundingBoxRight + m.actualBoundingBoxLeft) + 8, h = Math.ceil(up + m.actualBoundingBoxDescent) + 8, at = slot(w, h);
        g.fillText(text, at[0] + 4 + m.actualBoundingBoxLeft, at[1] + 4 + up); const r = { x: rect(at, w, h), ratio: w / h }; seen.set(key, r); return r;
      },
      plate(text, w = 420, h = 56, px = 34) { font(px, 600, false); const at = slot(w, h); g.fillText(text, at[0] + 18, at[1] + h / 2 + px * 0.35, w - 110); return rect(at, w, h); },
      drawing(w, h, paint) { const at = slot(w, h); g.save(); g.translate(...at); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.strokeStyle = g.fillStyle = "#fff"; paint(g, font); g.restore(); return { x: rect(at, w, h), ratio: w / h }; },
    };
  })();
  /* Lettering on a wall: h is its height, x its left edge; yaw 0 faces the street, 90° faces right */
  function sign(l, x, y, z, h, colour, o = {}) { const w = h * l.ratio, yaw = o.yaw || 0; put(x + (Math.cos(yaw) * w) / 2, y + h / 2, z - (Math.sin(yaw) * w) / 2, w, h, 0.002, colour, { r: 0, kind: KIND.decal, x: l.x, glow: o.glow ?? 0, yaw }); }

  /* ---------- the word ---------- */

  const arm = (r) => Math.round(r < 8 ? 10 - (r * 5) / 7 : 5 + ((r - 8) * 5) / 7);
  const SHAPE = {
    S: [15, (r, c) => r < 4 || (r > 5 && r < 10) || r > 11 || (r < 6 ? c < 5 : c > 9)],
    A: [15, (r, c) => (r < 2 ? c > 1 && c < 13 : r < 4 || (r > 6 && r < 10) || c < 5 || c > 9)],
    K: [15, (r, c) => c < 5 || (c >= arm(r) && c < arm(r) + 5) || (r > 5 && r < 10 && c < 8)],
    I: [6, () => true],
    B: [15, (r, c) => c < 5 || (c < ({ 0: 13, 6: 14, 7: 13, 8: 13, 9: 14 }[r] ?? 15) && (r < 4 || (r > 5 && r < 10) || r > 11 || c > 9))],
  };
  const WORD = []; let col = 0;
  for (const [name, [cols, has]] of Object.entries(SHAPE)) { WORD.push({ name, cols, has: (r, c) => r >= 0 && r < 16 && c >= 0 && c < cols && has(r, c), at: col, x: GRID.x0 + col * CELL.w, aside: { S: -70, A: -62, K: -52, I: 0, B: 52 }[name] }); col += cols + 3; }

  function letters(engine) {
    const panes = [];
    for (const { name, cols, has, at, x, aside } of WORD) {
      const tower = name === "I", like = (o) => (tower ? o : { ...o, kind: (o.kind ?? 0) + 60, x: [...(o.x || [0, 0, 0]).slice(0, 3), aside] });
      const trim = "#aab2cc";
      for (let r = 0; r < 16; r++) for (let c = 0; c < cols; c++) {
        if (!has(r, c)) continue;
        const px = x + c * CELL.w, py = (15 - r) * CELL.h, floor = tower ? Math.floor((15 - r) / 2) : -1;
        const pane = (cx, cz, side, k) => panes.push(cx, py, cz, side, CELL.w, CELL.h, at + c, r, rnd(), aside, floor, k);
        pane(px, HD, 0, tower ? ((5 - c) / 5) * 0.8 : 0);
        for (let k = 0; k < 5; k++) {
          if (!has(r, c + 1)) pane(px + CELL.w, HD - k * CELL.w, 1, tower ? (k / 5) * 0.8 : 0);
          if (!has(r, c - 1)) panes.push(px, py, -HD + k * CELL.w, -1, CELL.w, CELL.h, at + c, r, rnd(), aside, floor, tower ? (k / 5) * 0.8 : 0);
        }
        if (tower) panes.push(px + CELL.w, py, -HD, 2, CELL.w, CELL.h, at + c, r, (r * 0.37 + c * 0.61) % 1, aside, floor, (c / 5) * 0.8);
      }
      // roofs and undersides, one slab per run of cells
      for (let r = 0; r < 16; r++) for (const up of [-1, 1]) for (let c = 0; c < cols; c++) {
        if (!has(r, c) || has(r + up, c) || (up > 0 && r === 15)) continue;
        let e = c; while (has(r, e + 1) && !has(r + up, e + 1)) e++;
        const w = (e - c + 1) * CELL.w, cx = x + c * CELL.w + w / 2, y = up < 0 ? (16 - r) * CELL.h : (15 - r) * CELL.h - 0.3;
        const roof = () => box(cx, y, 0, w + 0.3, up < 0 ? 0.42 : 0.3, ROOM.d + 0.3, trim, like({ r: 0.02 })); if (tower) on("slot", 8, roof); else roof();
        if (up < 0 && !tower) {
          for (let i = 0; i < w / 5; i++) if (rnd() < 0.55) { const s = rnd(0.9, 1.9); box(cx + rnd(-w / 2 + 1.6, w / 2 - 1.6), y + 0.42, rnd(-3.6, 3), s * 1.5, s * 0.8, s, pick(["#8d9ac9", "#6f7fb8", "#a9b5dc"]), like({ r: 0.08 })); }
          if (r > 1 && rnd() < 0.7) for (let i = 0; i < 4; i++) ball(cx + rnd(-w / 2 + 1, w / 2 - 1), y + 0.9, rnd(1, 4.6), rnd(0.5, 0.95), "#3f7d5c", like({ kind: KIND.leaf }));
        }
        c = e;
      }
      // a dark core, so nothing shows through at the joints
      const cx = x + (cols * CELL.w) / 2;
      if (name === "K") { box(cx - 4, TOP + 0.4, -1, 0.16, 6.5, 0.16, "#8d9ac9", like({ r: 0.01 })); ball(cx - 4, TOP + 7, -1, 0.26, "#ff4a3d", like({ glow: 7 })); }
      if (name === "S") { box(cx + 5, TOP + 0.4, -2, 0.16, 4.4, 0.16, "#8d9ac9", like({ r: 0.01 })); ball(cx + 5, TOP + 4.9, -2, 0.22, "#ff4a3d", like({ glow: 7 })); }
    }
    engine.setPanes(panes);
  }

  /* ---------- outside ---------- */

  const away = (o, by = 260) => ({ ...o, kind: (o.kind ?? 0) + 60, x: [...(o.x || [0, 0, 0]).slice(0, 3), by] });  // steps aside with the letters
  function tree(x, z, s = 1) {
    const put_ = box, box_ = (a, b, c, d, e, f, g, o) => put_(a, b, c, d, e, f, g, away(o));
    box_(x, 0, z, 0.32 * s, 2.6 * s, 0.32 * s, "#5a4636", { r: 0.1 });
    for (let i = 0; i < 5; i++) ball(x + rnd(-1, 1) * s, (3.5 + rnd(-0.5, 1.4)) * s, z + rnd(-1, 1) * s, rnd(0.95, 1.55) * s, pick(["#3f8a5e", "#357a52", "#4e9a68"]), away({ kind: KIND.leaf }));
  }

  function outside(engine) {
    to = fresh(); letters(engine);
    // each floor of the tower is a drawer: its slab slides out with it, the plate above it stays
    for (let f = 0; f < ROOM.n; f++) {
      const y = f * ROOM.h; on("room", f, () => box(0, y - 0.4, 0, 14.32, 0.4, ROOM.d + 0.32, "#aab2cc", { r: 0.03 }));
      if (f < ROOM.n - 1) on("slot", f, () => { box(0, y + 5.78, 0, 13.94, 0.06, ROOM.d - 0.06, "#5a679c", { r: 0 }); for (const x of [-4.4, 4.4]) { box(x, y + 5.84, 0, 1.1, 0.05, ROOM.d - 0.1, "#3b4778", { r: 0 }); } });
    }
    on("slot", 8, () => {
    // tower roof: lift room, tanks, air conditioning, solar panels and a mast
    box(-3.6, TOP + 0.42, -2.4, 4.6, 2.5, 4, "#b4bbd2", { r: 0.08 }); box(-3.6, TOP + 2.9, -2.4, 5, 0.22, 4.4, "#d3d8e8", { r: 0.04 });
    for (const z of [-3.4, -0.6]) { box(3.9, TOP + 0.42, z, 2.1, 0.5, 2.1, "#9aa3c0", { r: 0.02 }); box(3.9, TOP + 0.92, z, 1.9, 1.7, 1.9, "#d9dde9", { r: 0.16 }); box(3.9, TOP + 1.3, z, 1.6, 0.9, 1.96, "#7d87a8", { r: 0.05 }); }
    for (let i = 0; i < 4; i++) box(-4.8 + i * 1.9, TOP + 0.5, 3.6, 1.6, 0.08, 1.9, "#2b4bb0", { r: 0.01, q: [Math.sin(-0.22), 0, 0, Math.cos(-0.22)] });
    box(0.7, TOP + 0.42, -3.6, 0.22, 9, 0.22, "#a9b5dc", { r: 0.02 }); box(0.7, TOP + 5.2, -3.6, 1.7, 0.1, 0.1, "#a9b5dc", { r: 0.01 }); box(0.7, TOP + 7.2, -3.6, 1.1, 0.1, 0.1, "#a9b5dc", { r: 0.01 }); ball(0.7, TOP + 9.8, -3.6, 0.3, "#ff4a3d", { glow: 9 });
    });

    // the street
    for (let x = -128; x < 56; x += 12.4) { const j = rnd(-1.6, 1.6); if (Math.abs(x + j) > 10.5) tree(x + j, 15 + rnd(-1, 1), rnd(0.85, 1.25)); if (rnd() < 0.6 && Math.abs(x + 6) > 9) tree(x + 6, 51 + rnd(-1, 2), rnd(0.9, 1.3)); }
    for (let x = -118; x < 60; x += 25) { box(x, 0, 25.2, 0.2, 6.4, 0.2, "#8d97b8", away({ r: 0.05 })); box(x, 6.3, 26.2, 0.24, 0.12, 2.2, "#8d97b8", away({ r: 0.02 })); box(x, 6.18, 26.9, 0.3, 0.1, 0.9, "#ffd9a0", away({ r: 0.02, glow: 5 })); sheet(x, 0.03, 27.4, 16, 16, "#ffc27a", away({ kind: KIND.beam, glow: 0.5, x: [1, 0, 1] })); }
    for (const [x, w] of [[-108, 9], [-69, 12], [-29, 10], [30, 11]]) { box(x, 0, 11.4, w, 0.55, 1.5, "#8390c6", away({ r: 0.08 })); for (let i = 0; i < w; i += 1.1) ball(x - w / 2 + 0.6 + i, 0.75, 11.4 + rnd(-0.2, 0.2), rnd(0.42, 0.62), "#3f8a5e", away({ kind: KIND.leaf })); }

    to.solid.forEach((d, m) => engine.add("out", m, d)); to.clear.forEach((d, m) => engine.add("out", m, d, { clear: true })); to = fresh();

    // the rest of the city
    for (let i = 0; i < 190; i++) {
      const z = -rnd(210, 980), x = rnd(-1, 1) * (320 + Math.abs(z) * 0.75) - 40, w = rnd(18, 48), tall = rnd() ** 2.4;
      box(x, 0, z, w, Math.min(10 + tall * 92, 74) + Math.abs(z) * 0.03, rnd(18, 40), pick(["#141b4c", "#192159", "#101644", "#1d2764"]), { r: 0, kind: KIND.city, x: [rnd(1, 90), rnd(1, 90), rnd(0.18, 0.5), 0] });
    }
    engine.add("out", 0, to.solid[0], { mirror: false });
    to = fresh(); box(0, -0.05, 0, 4000, 0.02, 4000, "#ffffff", { r: 0, kind: KIND.ground });    // a little lower than the slab of the lobby
    engine.add("out", 0, to.solid[0], { base: true });
  }

  /* Traffic and people outside, for as long as the street can be seen */
  const CARS = Array.from({ length: 16 }, (_, i) => ({ lane: i % 4, at: i * 26 + rnd(0, 14), pace: rnd(15, 21), c: pick(["#e8506a", "#f4c14d", "#dfe6fb", "#3f6df0", "#23b7a0", "#dfe6fb", "#26305c"]), van: rnd() < 0.25 }));
  const WALKERS = Array.from({ length: 15 }, (_, i) => ({ z: rnd(17.5, 23.5), at: rnd(0, 230), pace: rnd(1.5, 2.3), way: rnd() < 0.5 ? 1 : -1, look: i }));
  function street(t) {
    const made = collect(0, () => {
      for (const c of CARS) {
        const way = c.lane < 2 ? 1 : -1, x = way * (((c.at + t * c.pace) % 420) - 210) - 40, z = [30, 34, 40, 44][c.lane], p = rig(x, z, (way * Math.PI) / 2, 1.5), long = c.van ? 4.6 : 4;
        p(0, 0.32, 0, 1.75, c.van ? 1.25 : 0.62, long, c.c, { r: 0.2 }); p(0, c.van ? 1.05 : 0.86, c.van ? 0.3 : -0.2, 1.52, 0.62, c.van ? 3.4 : 2, "#1b2350", { r: 0.18 });
        for (const a of [-1, 1]) { for (const b of [-1, 1]) p(a * 0.78, 0.02, b * long * 0.32, 0.22, 0.6, 0.6, "#10163c", { r: 0.11 }); p(a * 0.58, 0.56, long / 2, 0.36, 0.17, 0.06, "#fff3d8", { r: 0.02, glow: 5 }); p(a * 0.6, 0.6, -long / 2, 0.36, 0.14, 0.06, "#ff3b30", { r: 0.02, glow: 3.4 }); }
        sheet(x + way * 8.5, 0.05, z, 12, 5, "#ffe2a8", { glow: 0.42, x: [1, 0, 0.8] }); sheet(x - way * 4.4, 0.05, z, 5, 3.4, "#ff4a3d", { glow: 0.22, x: [1, 0, 0.8] }); sheet(x, 0.04, z, 8, 4.4, "#000000", { kind: KIND.blob, x: [0.6] });
      }
      for (const w of WALKERS) { const x = w.way * (((w.at + t * w.pace) % 230) - 115) - 42; person(x, w.z, (w.way * Math.PI) / 2, "walk", t * w.pace * 0.55 + w.look, w.look, { s: 1.5 }); }
    });
    return { live: made.solid.map((d) => new Float32Array(d)), liveSee: made.clear.map((d) => new Float32Array(d)) };
  }

  /* ---------- who left the light on ---------- */

  const lights = (() => {
    const n = GRID.cols * GRID.rows, on = new Float32Array(n), want = new Float32Array(n), flash = new Float32Array(n), solid = new Uint8Array(n), bytes = new Uint8Array(n * 4), start = new Float32Array(n);
    for (const { cols, has, at } of WORD) for (let r = 0; r < 16; r++) for (let c = 0; c < cols; c++) if (has(r, c)) { const i = r * GRID.cols + at + c; solid[i] = 1; want[i] = rnd() < 0.83 ? rnd(0.62, 1.12) : 0.04; start[i] = 0.25 + ((at + c) / GRID.cols) * 1.25 + rnd(0, 0.75); }
    let clock = 0; const waves = [];
    /* where: { x, y } in windows, or null. car: the same for the lift behind the glass */
    function step(dt, where, wide = 2.6, car = null) {
      clock += dt;
      for (let i = 0; i < 1 + dt * 40; i++) { const j = Math.floor(Math.random() * n); if (solid[j] && Math.random() < 0.05) want[j] = Math.random() < 0.83 ? 0.62 + Math.random() * 0.5 : 0.04; }
      const k = 1 - Math.exp(-dt * 5), fade = Math.exp(-dt * 1.5); while (waves.length && clock - waves[0].born > 3) waves.shift();
      for (let i = 0; i < n; i++) {
        if (!solid[i]) continue;
        if (where) { const dx = (i % GRID.cols) + 0.5 - where.x, dy = Math.floor(i / GRID.cols) + 0.5 - where.y, d = Math.hypot(dx, dy * 1.33); if (d < wide) flash[i] = Math.max(flash[i], 1 - d / wide); }
        if (car) { const d = Math.hypot((i % GRID.cols) + 0.5 - car.x, (Math.floor(i / GRID.cols) + 0.5 - car.y) * 0.9); if (d < 1.3) flash[i] = Math.max(flash[i], (1.3 - d) * car.k); }
        for (const w of waves) { const age = clock - w.born, d = Math.hypot((i % GRID.cols) + 0.5 - w.x, (Math.floor(i / GRID.cols) + 0.5 - w.y) * 1.33) - age * 30; if (Math.abs(d) < 1.6) flash[i] = Math.max(flash[i], (1 - Math.abs(d) / 1.6) * (1 - age / 3)); }
        flash[i] *= fade; on[i] += ((clock > start[i] ? want[i] : 0) - on[i]) * k;
        const o = i * 4; bytes[o] = Math.min(255, (Math.max(on[i], flash[i] * 1.35) / 1.6) * 255); bytes[o + 1] = flash[i] * 150; bytes[o + 2] = 255;
      }
      return bytes;
    }
    return { step, skip() { clock = 9; on.set(want); }, wave(x, y) { waves.push({ x, y, born: clock }); } };
  })();

  /* Boxes made inside `make` belong to one floor and are handed over as plain arrays */
  function collect(floor, make, part = "room") { const was = to, base = lift; to = fresh(); lift = floor * ROOM.h; on(part, floor, make); const made = to; to = was; lift = base; return made; }

  return { outside, street, lights, WORD, TOP, collect, kit: { rnd, pick, box, put, ball, sheet, shade, beam, rig, spin, about, as, on, manners, fromDoor, person, LOOKS, chair, desk, plant, sofa, lettering, sign, FLAT } };
})();
