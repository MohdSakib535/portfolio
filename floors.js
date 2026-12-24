/* floors.js
   What is on each floor of the tower, and how it moves. build() makes the
   things that stand still; play() is called every frame for the rest.
   as(how, turn, x, y, z, make) says how an object arrives when its floor slides
   out (tower.js). Floor 0 is the lobby, floor 7 is just under the roof. */
const Floors = (() => {
  "use strict";
  const { ROOM, KIND } = Engine;
  const { rnd, pick, box, put, ball, sheet, shade, beam, rig, about, as, manners, person, chair, desk, plant, sofa, lettering, sign, LOOKS } = Building.kit;
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => a + (b - a) * k;
  const AMBER = "#ffb238", GREEN = "#4fe3a1", RED = "#ff5a4a", CYAN = "#7fe3ff";

  const THIN = [0, 0, 0, 9];    // not worth a place on the relief map (engine.js)

  /* What the page has asked for. The demos write here, the floors read it. */
  const stage = {
    lift: 0, doors: 0,
    lab: { picks: [], at: -99 },
    tenants: { active: 0, verdict: 0, at: -99 },
    gates: { onScan: null, speed: 1 },
    rack: { lit: new Set(), picked: -1, out: null },
    people: { team: 0 },
    lobby: { posted: -99 },
  };

  /* ---------- every floor has these ---------- */

  function shell(n, o) {
    box(0, -0.016, 0, 13.7, 0.02, ROOM.d - 0.3, o.floor[0], { r: 0, kind: KIND.floor, x: [o.floor[2] ?? 0.4, o.floor[1], 0, 0] });
    box(0, 0, -5.72, 14, 5.8, 0.2, o.wall, { r: 0 }); box(-6.9, 0, 0, 0.2, 5.8, ROOM.d - 0.1, o.side ?? o.wall, { r: 0 });
    box(0, 0.02, -5.58, 13.8, 0.16, 0.06, o.trim ?? "#c9d3f2", { r: 0 }); box(-6.77, 0.02, 0, 0.06, 0.16, 11.4, o.trim ?? "#c9d3f2", { r: 0 });
    for (const [x, z] of [[-6.72, 5.55], [6.72, -5.5]]) box(x, 0, z, 0.34, 5.8, 0.34, "#e6ebfb", { r: 0.03, x: THIN });
    // a strip of light along the top of both walls: the room has no ceiling once it is out
    const strip = { r: 0, glow: o.lamp ?? 2.6 }; box(0.1, 5.62, -5.53, 13.6, 0.07, 0.1, o.strip ?? "#ffe9cc", strip); box(-6.74, 5.62, 0.05, 0.1, 0.07, 11.2, o.strip ?? "#ffe9cc", strip);
    // the floor's number and name, painted along the left wall
    const big = lettering.word(n ? String(n) : "G", 300, 800), name = lettering.word(ALL[n].name, 130, 750); const tall = Math.min(0.95, (o.room ?? 4.4) / name.ratio), from = 4.7 - 2.9 * big.ratio - 0.35;
    as("grow", 0.05, -6.78, 2.7, 4.7 - 1.45 * big.ratio, () => sign(big, -6.78, 1.25, 4.7, 2.9, o.ink ?? "#c4cff5", { yaw: Math.PI / 2, glow: o.inkGlow ?? 0 }));
    as("rise", 0.3, -6.78, 1.28, from, () => sign(name, -6.78, 1.28, from, tall, o.ink ?? "#c4cff5", { yaw: Math.PI / 2, glow: o.inkGlow ?? 0 }));
    // the lift shaft
    for (const [x, z] of [[-6.72, -3.35], [-4.4, -3.35], [-4.4, -5.5]]) box(x, 0, z, 0.1, 5.8, 0.1, "#8b97c8", { r: 0.01, x: THIN });
    box(-5.56, 3, -3.35, 2.3, 0.12, 0.1, "#8b97c8", { r: 0.01 }); box(-5.56, 5.7, -3.35, 2.3, 0.1, 0.1, "#8b97c8", { r: 0.01 });
    box(-5.56, 3.24, -3.3, 1.1, 0.5, 0.1, "#141b40", { r: 0.03 }); sign(lettering.word(n ? String(n) : "G", 90, 750), -5.66, 3.33, -3.24, 0.32, AMBER, { glow: 2.4 });
    put(-4.4, 2.85, -4.42, 0.02, 5.7, 2.1, "#9fc4ff", { r: 0, kind: KIND.glass, x: [0.02, 0], });
  }

  /* The lift car, its doors and the visitor who rides in it */
  function lift(n, t) {
    const y = stage.lift - n * ROOM.h; if (y < -5.6 || y > 5.6) { doors(0); return; }
    const near = Math.abs(y) < 0.05, open = near ? stage.doors : 0;
    box(-5.56, y + 0.02, -4.45, 2.1, 0.1, 1.9, "#d8def3", { r: 0.02 }); box(-5.56, y + 2.95, -4.45, 2.1, 0.1, 1.9, "#8b97c8", { r: 0.02 }); box(-5.56, y + 2.88, -4.45, 1.5, 0.05, 1.3, "#fff1dc", { r: 0.02, glow: 3 }); box(-5.56, y + 0.1, -5.35, 2.1, 2.85, 0.06, "#e9c58f", { r: 0.01 });
    const out = ease(open * 1.6 - 0.6); person(mix(-5.56, -5.1, out), mix(-4.5, -2.35, out), mix(0, 0.5, out), out > 0.02 && out < 0.98 ? "walk" : "stand", t, 4, { y: y + 0.12 * (1 - out), look: { top: AMBER, legs: "#26305c" } });
    if (out > 0.4) shade(-5.1, -2.35, 1, 1, 0.5);
    doors(open);
  }
  function doors(open) { for (const k of [-1, 1]) box(-5.56 + k * (0.55 + open * 0.52), 0.02, -3.36, 1.08 - open * 0.94, 2.96, 0.05, "#aebbe8", { r: 0.01 }); }

  /* Somebody walking a round: stops are [x, z, seconds to wait there] */
  function stroll(stops, t, look, o = {}) {
    const pace = o.pace ?? 1.25, legs = stops.map((a, i) => { const b = stops[(i + 1) % stops.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, d, wait: a[2] || 0, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; });
    let c = (t + (o.from || 0)) % legs.reduce((s, l) => s + l.wait + l.d / pace, 0);
    for (const l of legs) {
      if (c < l.wait) return person(l.a[0], l.a[1], l.a[3] ?? l.yaw, l.a[4] || "stand", t, look, o);
      c -= l.wait; if (c < l.d / pace) { const k = (c * pace) / l.d; return person(mix(l.a[0], l.b[0], k), mix(l.a[1], l.b[1], k), l.yaw, "walk", t, look, o); } c -= l.d / pace;
    }
  }

  /* ---------- 7: the studio ---------- */

  const studio = {
    name: "Studio", light: { night: [1.06, 0.86, 0.62], day: [1.02, 0.98, 0.93] },
    desks: [[-1.7, -1.9], [1.1, -1.9], [3.9, -1.9], [-3.9, 1.5], [-1.1, 1.5], [1.7, 1.5]],
    build() {
      shell(7, { floor: ["#c99c6c", 1, 0.42], wall: "#eef1fd", side: "#dfe5f9", ink: "#ff9a5c" });
      as("roll", 0.1, 0.7, 4.3, -5.5, () => { box(0.7, 1.15, -5.55, 7.2, 3.1, 0.08, "#ffffff", { r: 0.04 }); box(0.7, 1.05, -5.48, 7.2, 0.08, 0.16, "#aebbe8", { r: 0.02 }); });
      const board = lettering.drawing(900, 380, (g, font) => {
        g.lineWidth = 6; const cell = (x, y, w, h, s) => { g.strokeRect(x, y, w, h); font(30, 600, false); g.fillText(s, x + 14, y + h / 2 + 11); }, line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
        cell(20, 150, 130, 80, "client"); cell(230, 150, 120, 80, "API"); cell(430, 40, 150, 80, "cache"); cell(430, 150, 150, 80, "queue"); cell(430, 260, 180, 80, "database"); cell(680, 90, 170, 80, "worker"); cell(680, 210, 170, 80, "worker");
        line([150, 190], [230, 190]); line([350, 170], [390, 170], [390, 80], [430, 80]); line([350, 190], [430, 190]); line([350, 210], [390, 210], [390, 300], [430, 300]); line([580, 180], [630, 180], [630, 130], [680, 130]); line([580, 200], [630, 200], [630, 250], [680, 250]); line([765, 290], [765, 330], [610, 330]);
      });
      as("roll", 0.4, 0.7, 4.1, -5.5, () => sign(board, -2.6, 1.3, -5.5, 2.75, "#2f4bd0"));
      this.desks.forEach(([x, z], i) => { desk(x, z, Math.PI, { screens: i % 3 === 1 ? 1 : 2, top: "#f6ead8" }); chair(x, z + 0.98, Math.PI, ["#33407c", "#4a5fd0", "#ff8a4c"][i % 3]); });
      as("rise", 0.45, -3.2, 0, 4.4, () => {
      box(-3.2, 0, 4.4, 3.2, 1.05, 0.85, "#e9edfb", { r: 0.06 }); box(-3.2, 1.05, 4.4, 3.4, 0.07, 1, "#c99c6c", { r: 0.03 }); box(-4.2, 1.12, 4.35, 0.62, 0.7, 0.55, "#252f63", { r: 0.06 }); box(-4.2, 1.3, 4.63, 0.4, 0.2, 0.02, "#ffd9a0", { r: 0.005, glow: 1.4 });
      for (let i = 0; i < 4; i++) box(-3.3 + i * 0.22, 1.12, 4.25 + (i % 2) * 0.2, 0.1, 0.12, 0.1, pick(["#ffffff", "#ff8a4c", "#f4c14d"]), { r: 0.03 });
      });
      sofa(5.55, 3.7, -Math.PI / 2, 2.9, "#4a5fd0"); as("grow", 0.75, 3.9, 0, 3.7, () => { box(3.9, 0, 3.7, 1.1, 0.42, 1.1, "#c99c6c", { r: 0.08 }); box(3.8, 0.42, 3.6, 0.5, 0.03, 0.34, "#c9d3f2", { r: 0.01 }); });
      plant(6.1, -4.8, 1.5); plant(5.9, 1.4, 1.1); plant(-6.1, 4.9, 1.1);
      as("rise", 0.35, 6.2, 0, -2.2, () => box(6.2, 0, -2.2, 0.7, 2.7, 2.2, "#dfe6fb", { r: 0.03 })); for (let y = 0; y < 4; y++) for (let i = 0; i < 9; i++) as("fly", 0.5 + y * 0.09 + i * 0.02, 5.84, 0.35 + y * 0.64, -3.1 + i * 0.22, () => box(5.84, 0.2 + y * 0.64, -3.1 + i * 0.22, 0.05, rnd(0.34, 0.5), 0.16, pick(["#ff8a4c", "#3f6df0", "#f4c14d", "#23b7a0", "#7a5af0", "#e8506a"]), { r: 0.01 }));
    },
    play(t) {
      this.desks.forEach(([x, z], i) => { if (i !== 4) person(x, z + 0.86, Math.PI, "type", t + i * 1.3, [0, 3, 6, 5, 0, 7][i]); });
      stroll([[-0.4, -4.4, 6, Math.PI, "point"], [-2.9, -4.2, 0], [-2.9, 3.4, 4, 0.2], [-2.6, -0.4, 0], [-0.4, -0.3, 0], [-0.4, -4.4, 0]], t, 2);
      person(5.2, 3.1, -Math.PI / 2, "sit", t, 1, { carry: true });
      return [[0.4, 7 * ROOM.h + 3.4, -4.6, 3.4, 0.5, 0.52, 0.6]];
    },
  };

  /* ---------- 6: the AI lab ---------- */

  const COLS = 22, ROWS = 10, slotAt = (i) => { const c = (i * 7 + 3) % COLS, r = 1 + ((i * 5 + Math.floor(i / 3)) % (ROWS - 3)); return [-3.62 + c * 0.47, 0.36 + r * 0.5, -5.3]; };
  const lab = {
    name: "AI lab", light: { night: [0.66, 0.74, 0.94], day: [0.96, 1, 1.05] }, core: [1.5, 1.95, 0.5],
    dots: Array.from({ length: 84 }, () => ({ a: rnd(0, 6.28), r: rnd(1.05, 1.95), h: rnd(-0.75, 0.85), s: rnd(0.12, 0.42) * (rnd() < 0.5 ? 1 : -1), k: rnd(0.035, 0.075), c: pick(["#8fb4ff", "#ffffff", "#7fe3ff", "#b9a2ff"]) })),
    build() {
      shell(6, { floor: ["#dfe6f8", 0, 0.8], wall: "#dbe2f6", side: "#eef2fd", strip: "#e2f1ff", ink: "#4a5fd0" });
      box(1.55, 0.2, -5.58, 10.7, 5.3, 0.1, "#aebbe8", { r: 0.02 });
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) as("fly", (c / COLS) * 0.55 + (r / ROWS) * 0.3 + ((r * 7 + c * 3) % 5) * 0.028, -3.62 + c * 0.47, 0.58 + r * 0.5, -5.32, () => box(-3.62 + c * 0.47, 0.36 + r * 0.5, -5.36 + rnd(0, 0.1), 0.41, 0.43, 0.42, pick(["#e9eefd", "#d2dcf9", "#f3e8d6", "#b9c7f4", "#ffffff", "#9fb1ee", "#f7d9b8"]), { r: 0.03, x: THIN }));
      const [x, , z] = this.core; as("rise", 0.1, x, 0, z, () => { box(x, 0, z, 3.7, 0.22, 3.7, "#eef2fd", { r: 0.1 }); box(x, 0.2, z, 3.1, 0.2, 3.1, "#c9d5f7", { r: 0.1 }); box(x, 0.36, z, 1.5, 0.5, 1.5, "#2a3672", { r: 0.2 }); box(x, 0.215, z + 1.86, 3.2, 0.03, 0.02, CYAN, { r: 0, glow: 2 }); box(x + 1.86, 0.215, z, 0.02, 0.03, 3.2, CYAN, { r: 0, glow: 2 }); });
      as("rise", 0.45, 5.1, 0, -2.9, () => { box(5.1, 0.1, -2.9, 2.7, 3.3, 0.16, "#202a55", { r: 0.05, yaw: 0.22 }); put(5.12, 1.85, -2.81, 2.5, 3, 0.02, "#202a55", { r: 0.005, kind: KIND.screen, x: [2, 3.3, 1.35, 0], q: about(1, 0.22) }); });
      desk(-2.7, 1.2, Math.PI * 0.74, { screens: 2, mix: 1, top: "#ffffff" }); chair(-3.4, 1.9, Math.PI * 0.74, "#4a5fd0"); desk(-1.2, 4.1, Math.PI, { screens: 2, top: "#ffffff" }); chair(-1.2, 5, Math.PI, "#33407c");
      plant(6.1, 1.2, 1.2); plant(-6.1, 4.9, 1.1); as("grow", 0.6, 5.2, 0, 4.4, () => { box(5.2, 0, 4.4, 1.4, 0.9, 0.8, "#ffffff", { r: 0.06 }); for (let i = 0; i < 3; i++) box(4.9 + i * 0.32, 0.9, 4.4, 0.24, 0.3, 0.24, pick(["#9fb1ee", "#f7d9b8", "#7fe3ff"]), { r: 0.04 }); });
    },
    play(t) {
      const y0 = 6 * ROOM.h, [x, y, z] = this.core, run = t - stage.lab.at, busy = run >= 0 && run < 5, beat = busy ? Math.max(0, 1 - Math.abs(run - 1.6) * 0.9) : 0, bob = Math.sin(t * 1.1) * 0.07;
      as("grow", 0.45, x, y, z, () => ball(x, y + bob, z, 0.6 + beat * 0.09 + Math.sin(t * 2.2) * 0.015, "#9fdcff", { glow: 1.15 + beat * 2.4 }));
      as("grow", 0.7, x, y, z, () => { for (const d of this.dots) { const a = d.a + t * d.s * (busy ? 3 : 1), h = d.h + Math.sin(t * 0.9 + d.a * 3) * 0.12; box(x + Math.cos(a) * d.r, y + h, z + Math.sin(a) * d.r, d.k, d.k, d.k, d.c, { r: 0.01, glow: 1 + beat * 1.6 }); } });
      // the chunks it asked for leave the shelf, circle the core and go home
      stage.lab.picks.forEach((id, i) => {
        const [sx, sy, sz] = slotAt(id), go = ease((run - i * 0.16) / 1.15), home = ease((run - 4.4 - i * 0.1) / 1), k = go * (1 - home); if (run < 0) return;
        const a = t * 1.1 + i * (Math.PI / 2), tx = x + Math.cos(a) * 1.55, tz = z + Math.sin(a) * 1.55, ty = y + 0.35 + Math.sin(t * 2 + i) * 0.1;
        const px = mix(sx, tx, k), py = mix(sy, ty, k) + Math.sin(k * Math.PI) * 0.7, pz = mix(sz + (run > 0 ? 0.35 : 0), tz, k);
        put(px, py, pz, 0.46, 0.48, 0.16 + 0.26 * (1 - k), i ? "#ffd48a" : AMBER, { r: 0.04, glow: 0.9 + k * 0.9, q: about(1, k * (a + 1.5)) });
        if (k > 0.5 && home < 0.1) beam([px, py, pz], [x, y + bob, z], 0.05, AMBER, 1.6 * (k - 0.5) * 2);
      });
      as("grow", 0.45, x, 0.43, z, () => sheet(x, 0.43, z, 5.4, 5.4, "#7fc8ff", { glow: 0.5 + beat * 0.6 }));
      person(-3.28, 1.78, Math.PI * 0.74, "type", t, 5); person(-1.2, 4.96, Math.PI, "type", t + 2, 3);
      stroll([[4.2, 1.7, 5, -2.1, "point"], [4.4, 3.2, 0], [0.8, 3.3, 3, Math.PI], [3.6, 3.2, 0]], t, 0, { carry: true });
      return [[x, y0 + y, z, 4.6 + beat * 2, 0.45 + beat, 0.75 + beat * 0.7, 1.1 + beat * 0.3]];
    },
  };

  /* ---------- 5: one building, three tenants ---------- */

  const SUITES = [{ x: -2.05, c: "#23c7ad", rug: "#1c9c89", who: 3 }, { x: 1.6, c: "#ff8a5c", rug: "#d9683c", who: 1 }, { x: 5.2, c: "#8f7bff", rug: "#6a57d8", who: 5 }];
  const tenants = {
    name: "Tenants", light: { night: [0.92, 0.83, 0.71], day: [1, 0.98, 0.95] },
    build() {
      shell(5, { floor: ["#c7cfe8", 0, 0.62], wall: "#e6ebfb", side: "#dbe2f6", ink: "#33407c" });
      SUITES.forEach(({ x, c, rug }, i) => as("rise", i * 0.3, x, 0, -3.2, () => {
        box(x, 0.02, -3.2, 3.2, 0.03, 4.6, rug, { r: 0.01 }); box(x, 0, -5.5, 3.3, 3.5, 0.12, c, { r: 0.02 });
        for (const k of [-1, 1]) put(x + k * 1.72, 1.75, -3.2, 0.05, 3.5, 4.7, c, { r: 0, kind: KIND.glass, x: [0.1, 1], q: about(1, 0) });
        for (const k of [-1, 1]) put(x + k * 1.17, 1.75, -0.86, 1.05, 3.5, 0.05, c, { r: 0, kind: KIND.glass, x: [0.09, 1] });
        box(x, 3.5, -0.86, 3.5, 0.5, 0.12, "#1f2a5c", { r: 0.03 }); sign(lettering.word("Tenant " + "ABC"[i], 80, 700, false), x - 0.75, 3.62, -0.78, 0.27, "#ffffff", { glow: 1.2 });
        desk(x - 0.3, -3.1, Math.PI, { screens: 1, show: 1, w: 1.6, top: "#ffffff" }); chair(x - 0.3, -2.15, Math.PI, "#33407c");
        box(x + 0.95, 0.03, -4.7, 1, 1.15, 0.95, "#33407c", { r: 0.07 }); box(x + 0.95, 0.2, -4.21, 0.78, 0.82, 0.05, "#8b97c8", { r: 0.02 }); put(x + 0.95, 0.62, -4.16, 0.3, 0.3, 0.07, "#dfe6fb", { r: 0.03 });
        box(x + 0.86, 0, -0.55, 0.16, 1.15, 0.16, "#33407c", { r: 0.03 }); if (i !== 1) plant(x + (i ? 1.1 : -1.1), -1.6, 0.8);
      }));
      as("drop", 0.35, 1.6, 0, 3.4, () => { box(1.6, 0, 3.4, 3.4, 0.5, 2, "#33407c", { r: 0.1 }); box(1.6, 0.5, 3.4, 2.9, 0.5, 1.6, "#4559b8", { r: 0.1 }); box(1.6, 1, 3.4, 2.4, 0.45, 1.25, "#6b80e0", { r: 0.1 }); sign(lettering.word("One backend", 80, 700, false), 0.72, 0.62, 4.24, 0.26, "#ffffff", { glow: 0.9 }); });
      as("grow", 0.6, 1.6, 0, 2.4, () => { box(1.6, 0.012, 1.5, 0.16, 0.02, 1.9, "#8b97c8", { r: 0 }); box(1.6, 0.012, 0.55, 7.4, 0.02, 0.16, "#8b97c8", { r: 0 }); SUITES.forEach(({ x }) => box(x, 0.012, -0.1, 0.16, 0.02, 1.3, "#8b97c8", { r: 0 })); });
      plant(-6, 4.9, 1.1); sofa(-3.7, 3.9, Math.PI, 2.4, "#4a5fd0");
    },
    play(t) {
      const { active, verdict, at } = stage.tenants, y0 = 5 * ROOM.h, since = t - at;
      SUITES.forEach(({ x, c, who }, i) => {
        const me = i === active, ok = me ? (verdict < 0 && since < 2.2 ? RED : GREEN) : "#52608f";
        as("rise", i * 0.3, x, 0, -3.2, () => box(x + 0.86, 1.05, -0.46, 0.12, 0.16, 0.02, ok, { r: 0.01, glow: me ? 3 : 0.2 })); person(x - 0.3, -2.28, Math.PI, "type", t + i * 2, who);
        if (me) as("grow", 0.6 + i * 0.1, x, 0, -3.2, () => { for (let k = 0; k < 3; k++) sheet(x, 0.06 + k * 0.004, -3.2, 3.6, 5, c, { glow: 0.16 }); });
        for (let k = 0; k < 4; k++) { const p = (t * (me ? 0.75 : 0.3) + k / 4) % 1, len = Math.abs(x - 1.6), total = 1.9 + len + 1.2, d = p * total, px = d < 1.9 ? 1.6 : d < 1.9 + len ? 1.6 + Math.sign(x - 1.6) * (d - 1.9) : x, pz = d < 1.9 ? 2.4 - d : d < 1.9 + len ? 0.5 : 0.5 - (d - 1.9 - len); as("grow", 0.9, px, 0.03, pz, () => box(px, 0.03, pz, 0.22, 0.06, 0.22, c, { r: 0.02, glow: me ? 2.6 : 0.5 })); }
      });
      const g = SUITES[active]; as("drop", 0.35, 1.6, 0, 3.4, () => box(1.6, 1.46, 3.4, 2.1, 0.04, 1, g.c, { r: 0.02, glow: 1.6 + Math.sin(t * 4) * 0.4 }));
      stroll([[g.x + 0.35, 0.35, 5, Math.PI + 0.3], [g.x - 0.5, 1.5, 0], [-0.9, 1.9, 1.5, 1.2], [g.x - 0.4, 1.4, 0]], t, 2, { badge: g.c });
      person(-3.9, 4.35, Math.PI, "sit", t, 6, { carry: true });
      const rgb = Engine.rgb(g.c); return [[g.x, y0 + 2.6, -3, 4.2, rgb[0] * 1.7, rgb[1] * 1.7, rgb[2] * 1.7], [1.6, y0 + 1.9, 3.4, 2.6, rgb[0], rgb[1], rgb[2]]];
    },
  };

  /* ---------- 4: the gates know your face ---------- */

  const LANES = [0.4, 2.2, 4], GATE = 1.4;
  const gates = {
    name: "Gates", light: { night: [0.8, 0.86, 0.94], day: [0.98, 1, 1.02] }, crowd: [], next: 0.6, id: 1041, flaps: [0, 0, 0],
    build() {
      shell(4, { room: 2.3, strip: "#dff0ff", floor: ["#4a5686", 0, 0.95], wall: "#dbe2f6", side: "#e6ebfb", ink: "#33407c" });
      for (let i = 0; i <= 3; i++) as("slide", 0.1 + i * 0.14, GATE, 0, 0, () => { const z = LANES[0] - 0.9 + i * 1.8; box(GATE, 0, z, 2.1, 1, 0.3, "#e9edfb", { r: 0.1 }); box(GATE, 1, z, 1.9, 0.05, 0.22, "#26305c", { r: 0.02 }); box(GATE + 1.06, 0.62, z, 0.02, 0.1, 0.18, CYAN, { r: 0, glow: 1.6 }); });
      LANES.forEach((z, i) => as("slide", 0.1 + i * 0.14, GATE, 0, 0, () => { box(GATE + 0.6, 1, z - 0.9, 0.07, 0.85, 0.07, "#8b97c8", { r: 0.02 }); box(GATE + 0.62, 1.8, z - 0.9, 0.1, 0.42, 0.34, "#202a55", { r: 0.04 }); }));
      for (let i = 0; i < 3; i++) { const x = -2.2 + i * 2.75; as("roll", 0.2 + i * 0.16, x, 4.05, -5.5, () => { box(x, 1.5, -5.55, 2.55, 2.55, 0.1, "#202a55", { r: 0.05 }); put(x, 2.78, -5.48, 2.4, 2.4, 0.02, "#202a55", { r: 0, kind: KIND.screen, x: [3, i * 7.3, 1.1, 0] }); }); }
      as("rise", 0.7, 0, 4.35, -5.58, () => sign(lettering.word("Look at the camera, keep walking", 80, 650, false), -3.42, 4.35, -5.58, 0.34, "#33407c"));
      box(5.7, 0, -5.55, 1.9, 3.1, 0.14, "#8b97c8", { r: 0.03 }); box(5.7, 0, -5.5, 1.6, 2.9, 0.1, "#141b40", { r: 0.01 }); box(-6.85, 0, -2.62, 0.14, 3, 1.3, "#8b97c8", { r: 0.03 }); box(-6.8, 0, -2.62, 0.1, 2.8, 1.04, "#141b40", { r: 0.01 });
      desk(-1.3, -3.7, Math.PI, { screens: 2, show: 3, mix: 0, w: 2.2, top: "#ffffff" }); chair(-1.3, -2.75, Math.PI);
      plant(-6.1, 4.9, 1.1); sofa(-3.6, 4.8, Math.PI, 2.2, "#23a08c");
    },
    /* Everyone walks the same way: door, lane, camera, gate, door. The answer comes first, the check afterwards. */
    step(dt) {
      this.next -= dt * stage.gates.speed;
      if (this.next <= 0 && this.crowd.length < 16) { this.next = 1.1 + Math.random() * 1.5; const lane = Math.floor(Math.random() * 3); this.crowd.push({ id: ++this.id, lane, d: 0, look: Math.floor(Math.random() * 8), pace: 1.35 + Math.random() * 0.3, scan: 0, path: [[5.7, -5], [5.5, -2.6], [4.9, LANES[lane]], [GATE + 1.5, LANES[lane]], [GATE - 1.6, LANES[lane]], [-3.4, 0.2], [-6.5, -2.62]] }); }
      for (const p of this.crowd) {
        const stop = 2.4 + Math.hypot(0.6, LANES[p.lane] + 2.6) + (4.9 - GATE - 1.5);  // where the camera looks at you
        const ahead = this.crowd.find((q) => q !== p && q.lane === p.lane && q.d > p.d && q.d - p.d < 0.95);
        if (p.d >= stop - 0.02 && p.scan < 1) { p.wait = true; p.scan += dt * 1.6; if (p.scan >= 1) { p.wait = false; stage.gates.onScan?.(p); } continue; }
        p.wait = !!ahead; if (!ahead) p.d = p.scan < 1 ? Math.min(stop, p.d + dt * p.pace) : p.d + dt * p.pace;
      }
      LANES.forEach((_, i) => { const pass = this.crowd.some((p) => p.lane === i && p.scan >= 1 && Math.abs(this.where(p).x - GATE) < 1.5); this.flaps[i] += ((pass ? 1 : 0) - this.flaps[i]) * Math.min(1, dt * 9); });
      this.crowd = this.crowd.filter((p) => !this.where(p).end);
    },
    where(p) { let d = p.d; for (let i = 0; i < p.path.length - 1; i++) { const [a, b] = [p.path[i], p.path[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < l) return { x: mix(a[0], b[0], d / l), z: mix(a[1], b[1], d / l), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; d -= l; } return { x: -9, z: 0, end: true }; },
    play(t) {
      const y0 = 4 * ROOM.h; let busy = 0;
      for (const p of this.crowd) {
        const { x, z, yaw } = this.where(p); person(x, z, yaw, p.wait ? "stand" : "walk", t * 1.05 + p.id, p.look, { badge: p.scan >= 1 ? GREEN : null });
        if (p.wait && p.scan > 0) { busy = 1; const cam = [GATE + 0.68, 2.02, LANES[p.lane] - 0.9], sweep = 1.55 + Math.sin(p.scan * Math.PI) * 0.5; for (const k of [-0.16, 0, 0.16]) beam([x - 0.1, sweep + k, z], cam, 0.12, GREEN, 0.9); box(x - 0.18, sweep, z, 0.03, 0.03, 0.5, GREEN, { r: 0, glow: 5 }); }
      }
      LANES.forEach((z, i) => as("slide", 0.1 + i * 0.14, GATE, 0, 0, () => { const o = this.flaps[i], c = o > 0.3 ? GREEN : RED; for (const k of [-1, 1]) box(GATE, 0.28, z + k * (0.4 + o * 0.34), 0.06, 0.78, 0.7 - o * 0.6, o > 0.3 ? "#bff5da" : "#d5defa", { r: 0.02, glow: 0.12 }); box(GATE + 0.69, 1.86, z - 0.9, 0.02, 0.3, 0.24, c, { r: 0.01, glow: 2.6 }); box(GATE, 1.055, z - 0.9, 1.5, 0.012, 0.1, c, { r: 0, glow: 2.2 }); }));
      person(-1.3, -2.86, Math.PI, "type", t, 0); return [[GATE, y0 + 2, 2.2, 3.4, 0.1, 0.4 + busy * 0.3, 0.3], [0.6, y0 + 2.8, -4.7, 3.2, 0.1, 0.5, 0.42]];
    },
  };

  /* ---------- 3: operations ----------
     A small, honest model of a queue with workers: random arrivals, one job at a
     time per server, retries, and work handed back when a server dies. */

  const Ops = (() => {
    const pods = Array.from({ length: 8 }, (_, i) => ({ i, on: i < 5, job: null, heat: 0, boot: 0 })), tally = { done: 0, lost: 0, dead: 0, redo: 0 };
    let jobs = [], queue = [], clock = 0, due = 0.3, rate = 3, scaleAt = 0, sum = 0; const flags = { queue: true, scale: false }, line = new Uint8Array(256);
    const up = () => pods.filter((p) => p.on).length, slot = (n) => [6.2 - (n % 22) * 0.5, 0.86 + Math.floor(n / 22) * 0.5, 0.5], home = (p) => [-3.7 + p.i * 1.43, 1.25, 3.2];
    const put_ = (j, state) => { j.state = state; j.t = 0; j.from = [j.x, j.y, j.z]; };
    function arrive() { const j = { x: -5.7, y: 5.4, z: 0.5, born: clock, tries: 0, state: "in", t: 0, from: [-5.7, 5.4, 0.5] }; jobs.push(j); if (flags.queue || pods.some((p) => p.on && !p.job && !p.boot)) queue.push(j); else { put_(j, "lost"); tally.lost++; } }
    function set(p, on) { if (p.on === on) return; p.on = on; p.boot = on ? 0.9 : 0; if (!on && p.job) { const j = p.job; p.job = null; if (flags.queue) { put_(j, "in"); queue.unshift(j); tally.redo++; } else { put_(j, "lost"); tally.lost++; } } }
    function step(dt) {
      clock += dt; for (due -= dt; due <= 0; due += -Math.log(1 - Math.random()) / rate) if (jobs.length < 420) arrive(); else tally.lost++;
      if (flags.scale && clock > scaleAt) { const n = up(); if (queue.length > 6 && n < 8) { set(pods.find((p) => !p.on), true); scaleAt = clock + 1; } else if (!queue.length && n > Math.max(2, Math.ceil(rate / 0.95) + 1)) { const idle = pods.filter((p) => p.on && !p.job).pop(); if (idle) set(idle, false); scaleAt = clock + 1.6; } }
      for (const p of pods) {
        p.heat += ((p.job ? 1 : 0) - p.heat) * Math.min(1, dt * 6); if (p.boot > 0) { p.boot = Math.max(0, p.boot - dt); continue; }
        if (!p.on) continue;
        if (!p.job) { const j = queue.shift(); if (j) { p.job = j; j.tries++; put_(j, "go"); p.left = 0.34 + 0.45 + Math.random() * 0.4; } continue; }
        p.left -= dt; if (p.left > 0) continue; const j = p.job; p.job = null;
        if (Math.random() < 0.04) { if (j.tries < 3) { put_(j, "in"); queue.push(j); tally.redo++; } else { put_(j, "lost"); tally.dead++; } } else { put_(j, "done"); tally.done++; j.took = clock - j.born; }
      }
      queue.forEach((j, n) => { j.n = n; });
      for (const j of jobs) {
        j.t += dt; let to, k, hop = 0;
        if (j.state === "in") { to = slot(j.n); k = Math.min(1, j.t / 0.7); hop = 0.2; if (k >= 1) { j.x += (to[0] - j.x) * Math.min(1, dt * 9); j.y += (to[1] - j.y) * Math.min(1, dt * 9); j.z += (to[2] - j.z) * Math.min(1, dt * 9); continue; } }
        else if (j.state === "go") { const p = pods.find((q) => q.job === j); if (!p) continue; to = home(p); k = Math.min(1, j.t / 0.34); hop = 1.1; }
        else if (j.state === "done") { to = [j.from[0], 4.6, j.from[2]]; k = Math.min(1, j.t / 0.8); if (k >= 1) j.gone = true; }
        else { to = [j.from[0] - 0.4, 0.2, j.from[2] + 2]; k = Math.min(1, j.t / 0.8); hop = 1.2; if (j.t > 1.1) j.gone = true; }
        const e = ease(k); j.x = mix(j.from[0], to[0], e); j.y = mix(j.from[1], to[1], e) + Math.sin(e * Math.PI) * hop; j.z = mix(j.from[2], to[2], e);
      }
      jobs = jobs.filter((j) => !j.gone);
      if ((sum += dt) > 0.12) { sum = 0; line.copyWithin(0, 1, 128); line.copyWithin(128, 129, 256); line[127] = Math.min(255, (queue.length / 60) * 255); line[255] = (pods.filter((p) => p.job).length / 8) * 255; }
    }
    const longest = () => queue.reduce((m, j) => Math.max(m, clock - j.born), 0);
    return { pods, tally, flags, line, step, set, up, home, longest, get jobs() { return jobs; }, get waiting() { return queue.length; }, get rate() { return rate; }, set rate(n) { rate = n; }, reset() { Object.assign(tally, { done: 0, lost: 0, dead: 0, redo: 0 }); } };
  })();

  const ops = {
    name: "Operations", light: { night: [0.36, 0.44, 0.78], day: [0.62, 0.7, 0.95] },
    build() {
      shell(3, { floor: ["#2c376e", 2, 0.25], wall: "#26305f", side: "#2c376e", trim: "#4a5aa8", strip: AMBER, lamp: 2, ink: "#ffb238", inkGlow: 0.5 });
      as("roll", 0.05, 1.3, 5.4, -5.5, () => { box(1.3, 0.9, -5.55, 10.4, 4.5, 0.1, "#141b40", { r: 0.05 }); put(-0.35, 3.15, -5.47, 6.7, 4.1, 0.02, "#141b40", { r: 0, kind: KIND.screen, x: [4, 1, 1.25, 0] }); for (const [y, s] of [[4.2, 5], [2.12, 11]]) put(4.8, y, -5.47, 3.2, 1.98, 0.02, "#141b40", { r: 0, kind: KIND.screen, x: [1, s, 1.05, 0] }); });
      for (const x of [-2.4, 0.9, 4.2]) { desk(x, -2.9, Math.PI, { screens: 3, mix: 1, w: 2.7, top: "#4559b8" }); chair(x, -1.95, Math.PI, "#1f2a5c"); }
      as("slide", 0.15, 0.9, 0, 0.5, () => { box(0.9, 0.55, 0.5, 11.4, 0.14, 0.7, "#4a5aa8", { r: 0.05 }); box(0.9, 0.69, 0.86, 11.4, 0.03, 0.03, AMBER, { r: 0, glow: 1.2 }); for (let x = -4.5; x < 6.6; x += 2.16) box(x, 0, 0.5, 0.1, 0.56, 0.4, "#33407c", { r: 0.02 }); });
      box(-5.7, 5.3, 0.5, 1, 0.5, 1, "#8b97c8", { r: 0.06 }); box(-6.35, 5.5, 0.5, 0.9, 0.12, 0.12, "#8b97c8", { r: 0.02 }); as("rise", 0.1, -5.7, 0, 0.5, () => box(-5.7, 0, 0.5, 0.9, 0.7, 0.9, "#33407c", { r: 0.08 }));
      Ops.pods.forEach((p) => { const [x, , z] = Ops.home(p); as("grow", 0.1 + p.i * 0.03, x, 0, z, () => box(x, 0, z, 1.12, 0.12, 1.12, "#4a5aa8", { r: 0.04 })); });
    },
    play(t) {
      const y0 = 3 * ROOM.h;
      for (const p of Ops.pods) {
        const [x, , z] = Ops.home(p), on = p.on && !p.boot, c = !p.on ? "#4a5686" : p.boot ? AMBER : p.job ? CYAN : GREEN, wake = p.boot ? 0.5 + 0.5 * Math.sin(t * 22) : 1;
        as("drop", 0.25 + p.i * 0.09, x, 0, z, () => {
        box(x, 0.12, z, 0.92, p.on ? 1.72 : 1.5, 0.92, p.on ? "#dfe6fb" : "#5a6796", { r: 0.09 });
        for (let i = 0; i < 5; i++) box(x, 0.36 + i * 0.27, z + 0.455, 0.66, 0.12, 0.03, on && (Math.floor(t * 9 + i * 3 + p.i) % 5 < 2 + p.heat * 3) ? c : "#26305c", { r: 0.01, glow: on ? 1.2 + p.heat * 1.4 : 0 });
        box(x, p.on ? 1.82 : 1.6, z, 0.6, 0.05, 0.6, c, { r: 0.02, glow: p.on ? 2.6 * wake : 0.05 }); if (p.on) sheet(x, 0.14, z, 2.3, 2.3, c, { glow: 0.2 + p.heat * 0.4 });
        });
      }
      let n = 0; for (const j of Ops.jobs) { if (++n > 260) break; const c = j.state === "done" ? GREEN : j.state === "lost" ? RED : j.tries > 1 ? "#ff9d5c" : AMBER, k = j.state === "done" ? 1 - j.t / 0.8 : j.state === "lost" ? Math.max(0, 1 - Math.max(0, j.t - 0.7) / 0.4) : 1; if (k > 0.02) as("grow", 0.75, j.x, j.y, j.z, () => put(j.x, j.y, j.z, 0.36 * k, 0.36 * k, 0.36 * k, c, { r: 0.05, glow: 0.75, q: j.state === "in" ? undefined : about(1, j.t * 5) })); }
      as("roll", 0.6, -5.7, 5.3, 0.5, () => beam([-5.7, 0.7, 0.5], [-5.7, 5.3, 0.5], 0.9, AMBER, 0.35));
      [-2.4, 0.9, 4.2].forEach((x, i) => person(x, -2.06, Math.PI, "type", t + i, [2, 5, 6][i]));
      return [[0.9, y0 + 1.3, 0.9, 3.6, 0.5, 0.3, 0.08], [1, y0 + 1.6, 3.2, 4.2, 0.12, 0.42, 0.42], [-0.3, y0 + 3.1, -4.4, 4.2, 0.2, 0.32, 0.8], [4.8, y0 + 3.1, -4.4, 3, 0.35, 0.3, 0.5]];
    },
  };

  /* ---------- 2: the people floor ---------- */

  const TEAMS = [["StatusNeo", "#3f6df0"], ["Kellton", "#ff8a4c"], ["Spacepe", "#23b7a0"], ["Oodles", "#f4b83d"], ["SEO Digital India", "#7a5af0"]];
  const people = {
    name: "People", light: { night: [1.12, 0.88, 0.62], day: [1.04, 0.99, 0.93] },
    build() {
      shell(2, { floor: ["#8fa3e6", 2, 0.12], wall: "#fbeedd", side: "#f6e4cc", trim: "#e0c49c", ink: "#ff8a4c" });
      TEAMS.forEach(([name, c], i) => { const x = -2.95 + i * 2.05; as("roll", i * 0.15, x, 4.24, -5.5, () => { box(x, 1.5, -5.56, 1.8, 2.7, 0.08, "#ffffff", { r: 0.04 }); box(x, 2.35, -5.51, 1.6, 1.7, 0.03, c, { r: 0.02 }); ball(x, 3.32, -5.52, 0.3, "#ffffff"); box(x, 2.38, -5.52, 1.12, 0.62, 0.4, "#ffffff", { r: 0.19 }); const l = lettering.word(name, 70, 700, false), h = Math.min(0.26, 1.55 / l.ratio); sign(l, x - (h * l.ratio) / 2, 1.8, -5.51, h, "#26305c"); }); box(x, 4.2, -5.52, 0.1, 1.5, 0.02, c, { r: 0 }); });
      // table tennis, because every software company has one
      as("drop", 0.3, 2.7, 0, 1.3, () => { box(2.7, 0.86, 1.3, 4.6, 0.09, 2.5, "#1e59c9", { r: 0.02 }); box(2.7, 0.952, 1.3, 4.5, 0.004, 0.05, "#ffffff", { r: 0 }); for (const k of [-1, 1]) box(2.7, 0.952, 1.3 + k * 1.21, 4.6, 0.004, 0.05, "#ffffff", { r: 0 }); box(2.7, 0.95, 1.3, 0.04, 0.26, 2.7, "#ffffff", { r: 0 }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(2.7 + a * 1.8, 0, 1.3 + b * 0.9, 0.12, 0.86, 0.12, "#33407c", { r: 0.02 }); });
      as("rise", 0.2, -3.2, 0, 1.8, () => { box(-3.2, 0.78, 1.8, 2.1, 0.08, 3.8, "#ffffff", { r: 0.04 }); box(-3.2, 0, 1.8, 0.5, 0.78, 2.2, "#c9d3f2", { r: 0.06 }); }); for (const [x, z, a] of [[-4.6, 0.8, 1], [-4.6, 2.8, 1], [-1.8, 0.8, -1], [-1.8, 2.8, -1]]) chair(x, z, (a * Math.PI) / 2, a > 0 ? "#ff8a4c" : "#3f6df0"); for (const [x, z] of [[-3.6, 0.8], [-2.7, 2.7], [-3.7, 2.6]]) as("drop", 0.6, x, 0.86, z, () => box(x, 0.86, z, 0.42, 0.03, 0.3, "#8b97c8", { r: 0.01 }));
      [[5.6, -3.6, "#ff8a4c"], [4.2, -4.1, "#23b7a0"], [5.4, -2, "#f4b83d"]].forEach(([x, z, c], i) => as("drop", 0.35 + i * 0.16, x, 0, z, () => { ball(x, 0.42, z, 0.62, c, {}); ball(x - 0.12, 0.85, z - 0.22, 0.42, c, {}); }));
      plant(-6.1, 5, 1.1); plant(-0.6, -4.9, 1.1); as("rise", 0.3, 0.1, 0, -4.9, () => { box(0.1, 0, -4.9, 0.8, 1.9, 0.7, "#e9edfb", { r: 0.05 }); box(0.1, 1, -4.53, 0.6, 0.6, 0.02, CYAN, { r: 0.01, glow: 0.8 }); });
    },
    play(t) {
      // the rally: the ball crosses the table once a beat
      const beat = t * 1.15, k = beat % 1, side = Math.floor(beat) % 2 ? 1 : -1, bx = mix(-side * 2.15, side * 2.15, k), drift = (n) => Math.sin(n * 2.4) * 0.8, bz = 1.3 + mix(drift(Math.floor(beat)), drift(Math.floor(beat) + 1), k), by = 1 + Math.abs(Math.sin((k < 0.62 ? k / 0.62 : 1 + (k - 0.62) / 0.6) * Math.PI)) * (k < 0.62 ? 0.62 : 0.4);
      as("grow", 0.95, 2.7 + bx, by, bz, () => ball(2.7 + bx, by + 0.05, bz, 0.075, "#ffffff", { glow: 0.8 }));
      for (const s of [-1, 1]) { const mine = s === side ? k : 1 - k, z = 1.3 + mix(drift(Math.floor(beat) + (s === side ? 1 : 0)), drift(Math.floor(beat) + 1), 0.5) * 0.8, x = 2.7 + s * 2.95; person(x, z, (-s * Math.PI) / 2, "point", t * 3 + s, s > 0 ? 6 : 2); const h = rig(x, z, (-s * Math.PI) / 2, 1.14); as("grow", 0.95, x, 1, z, () => h(0.36, 1.12 + mine * 0.1, 0.55, 0.05, 0.26, 0.22, "#e8433d", { r: 0.02 })); }
      [[-4.5, 0.8, 1, 0], [-4.5, 2.8, 1, 4], [-1.9, 0.8, -1, 3], [-1.9, 2.8, -1, 7]].forEach(([x, z, a, l], i) => person(x, z, (a * Math.PI) / 2, i % 2 ? "sit" : "type", t + i, l));
      stroll([[0.6, -3.9, 4, -2.6], [2.6, -3.4, 0], [2.6, -3.9, 3, Math.PI], [0.8, -3.3, 0]], t, 5, { carry: true }); person(5.55, -3.25, 0.2, "sit", t, 1, { y: 0.16, carry: true });
      // the team being read about has its lights on
      const at = stage.people.team, px = -2.95 + at * 2.05, c = TEAMS[at][1], glow = Engine.rgb(c);
      as("roll", 0.75, px, 4.3, -5.5, () => { box(px, 1.42, -5.57, 1.96, 2.86, 0.09, c, { r: 0.04, glow: 1.5 }); box(px, 4.32, -5.3, 0.5, 0.09, 0.5, "#ffffff", { r: 0.03, glow: 3.2 }); beam([px, 1.5, -5.42], [px, 4.32, -5.42], 1.5, c, 0.4); });
      return [[1, 2 * ROOM.h + 3.4, -4.6, 4.4, 0.6, 0.46, 0.3], [px, 2 * ROOM.h + 3, -4.2, 2.6, glow[0] * 1.6, glow[1] * 1.6, glow[2] * 1.6]];
    },
  };

  /* ---------- 1: the server room ---------- */

  const RACKS = [
    ["Languages and frameworks", ["Python", "JavaScript", "Golang", "Django", "Django REST", "FastAPI", "GraphQL", "Flask", "LangChain"]],
    ["Databases and messaging", ["PostgreSQL", "MySQL", "MongoDB", "ChromaDB", "SQLite", "Redis", "Elasticsearch", "Kafka", "RabbitMQ", "Celery", "WebSockets"]],
    ["Cloud, DevOps and tools", ["Docker", "AWS", "Azure", "Jenkins", "CI/CD", "GitLab, GitHub", "Swagger, Postman", "Pytest", "OAuth2, JWT"]],
  ];
  const UNITS = []; RACKS.forEach(([, list], r) => list.forEach((name, i) => UNITS.push({ name, r, x: -2.35 + r * 3.75, y: 4.72 - i * 0.415, out: 0, lit: 0 })));
  const servers = {
    name: "Server room", light: { night: [0.4, 0.52, 0.98], day: [0.66, 0.78, 1.08] },
    build() {
      shell(1, { floor: ["#aab7e2", 3, 0.6], wall: "#2c376e", side: "#33407c", trim: "#4a5aa8", strip: "#7fb4ff", lamp: 2.2, ink: "#8fb0ff", inkGlow: 0.35 });
      UNITS.forEach((u) => { u.plate = lettering.plate(u.name); });
      RACKS.forEach(([title], r) => {
        const x = -2.35 + r * 3.75; as("rise", r * 0.1, x, 0, -1.6, () => { for (const k of [-1, 1]) box(x + k * 1.66, 0, -1.6, 0.16, 5.3, 1.5, "#1a2250", { r: 0.02 }); box(x, 5.2, -1.6, 3.48, 0.16, 1.5, "#1a2250", { r: 0.02 }); box(x, 0, -1.6, 3.2, 0.28, 1.5, "#1a2250", { r: 0.02 }); box(x, 0.28, -2.2, 3.16, 4.9, 0.1, "#0e1434", { r: 0 });
        sign(lettering.word(title, 60, 600, false), x - 1.58, 5.45, -0.84, 0.2, "#c9d5ff", { glow: 0.9 });
        const n = RACKS[r][1].length; for (let i = n; i < 11; i++) box(x, 4.72 - i * 0.415 - 0.19, -1.6, 3.12, 0.38, 1.4, "#1f2a5c", { r: 0.015 });
      }); });
      for (let i = 0; i < 7; i++) { const x = -3.4 + i * 1.62; as("rise", 0.1 + i * 0.05, x, 0, -4.9, () => { box(x, 0, -4.9, 1.5, 4.7, 1.1, "#141b40", { r: 0.02 }); for (let k = 0; k < 10; k++) put(x, 0.5 + k * 0.43, -4.33, 1.36, 0.38, 0.04, "#26305c", { r: 0.01, kind: KIND.rack, x: [0.0001 * (i + k * 7), 0, 0.0001 * (i + k * 7), 0], glow: 0 }); }); }
      as("grow", 0.45, -4, 5.3, -3.1, () => { for (const [z, c] of [[-3.3, "#ff8a4c"], [-3.1, "#3f6df0"], [-2.9, "#23b7a0"]]) box(1.4, 5.32, z, 11, 0.07, 0.07, c, { r: 0.03 }); box(1.4, 5.24, -3.1, 11.2, 0.05, 0.6, "#8b97c8", { r: 0.01 }); });
      as("grow", 0.5, -4.3, 0, 2.7, () => { box(-4.3, 0, 2.7, 1.3, 0.95, 0.8, "#8b97c8", { r: 0.05 }); put(-4.3, 1.2, 2.55, 0.8, 0.5, 0.03, "#202a55", { r: 0.01, kind: KIND.screen, x: [0, 4, 1.2, 0], q: about(1, 0.25) }); box(-4.25, 0.95, 2.8, 0.6, 0.03, 0.36, "#dfe6fb", { r: 0.01 }); });
      [[4.8, 3.9, 0.9], [5.6, 4.1, 0.6], [5, 3, 0.45]].forEach(([x, z, h], i) => as("drop", 0.55 + i * 0.12, x, 0, z, () => box(x, 0, z, 0.8, h, 0.7, pick(["#c99c6c", "#b98a5a"]), { r: 0.03 })));
    },
    play(t, dt) {
      const { lit, picked } = stage.rack, k = 1 - Math.exp(-dt * 9), y0 = ROOM.h;
      UNITS.forEach((u, i) => {
        const on = i === picked, near = lit.has(i); u.out += ((on ? 1 : near ? 0.22 : 0) - u.out) * k; u.lit += ((on ? 1 : near ? 0.6 : lit.size ? -0.2 : 0.12) - u.lit) * k;
        as("slide", 0.3 + u.r * 0.1 + (4.72 - u.y) * 0.1, u.x, u.y, -1.6, () => put(u.x, u.y, -1.6 + u.out * 0.95, 3.12, 0.385, 1.4, on ? "#4559b8" : near ? "#33407c" : "#232e63", { r: 0.02, kind: KIND.rack, x: u.plate, glow: Math.max(0.02, u.lit) }));
      });
      person(-4.35, 3.55, Math.PI, "type", t, 7, { look: { top: "#f2f5ff" } }); stroll([[3.2, 2.2, 5, Math.PI, "point"], [-1.6, 2.4, 4, Math.PI], [0.9, 3, 0]], t, 3, { carry: true });
      const p = picked >= 0 ? UNITS[picked] : null; return [[1.4, y0 + 2.6, 0.6, 5, 0.12, 0.2, 0.6], [-3, y0 + 2.4, -3.6, 3, 0.1, 0.45, 0.4], ...(p ? [[p.x, y0 + p.y, 1, 2.6, 0.3, 0.42, 1.2]] : [])];
    },
  };

  /* ---------- G: the lobby ---------- */

  const lobby = {
    name: "Lobby", light: { night: [1.16, 0.93, 0.68], day: [1.05, 1, 0.94] },
    build() {
      shell(0, { floor: ["#dfe4f2", 0, 1], wall: "#c08a58", side: "#eef1fd", trim: "#8a5f38", ink: "#33407c" });
      for (let i = 0; i < 40; i++) as("rise", i * 0.014, -3.9 + i * 0.27, 0.2, -5.56, () => box(-3.9 + i * 0.27, 0.2, -5.56, 0.11, 5.3, 0.12, "#a87345", { r: 0.02, x: THIN }));
      as("grow", 0.6, 1.2, 3.5, -5.46, () => sign(lettering.word("Mohd Sakib", 150, 800), -1.9, 3.1, -5.46, 0.92, "#fff4e2", { glow: 1.9 }));
      as("rise", 0.2, 1.4, 0, -2.3, () => { box(1.4, 0, -2.3, 5.4, 1.12, 1.1, "#f2f5ff", { r: 0.1 }); box(1.4, 1.12, -2.3, 5.6, 0.08, 1.25, "#33407c", { r: 0.03 }); box(1.4, 0.12, -1.72, 5, 0.05, 0.04, AMBER, { r: 0, glow: 2.2 }); sign(lettering.word("Reception", 80, 650, false), 0.5, 0.5, -1.73, 0.32, "#33407c");
      box(0.3, 1.2, -2.2, 0.8, 0.46, 0.05, "#202a55", { r: 0.02 }); box(3.3, 1.2, -2.2, 0.36, 0.3, 0.36, "#f2f5ff", { r: 0.08 }); ball(3.3, 1.75, -2.2, 0.34, "#4e9a68", { kind: KIND.leaf }); });
      sofa(5.5, 1.6, -Math.PI / 2, 3, "#3f6df0"); sofa(3.4, 4.6, Math.PI, 2.6, "#ff8a4c"); as("grow", 0.6, 3.5, 0, 2.3, () => { box(3.5, 0, 2.3, 1.7, 0.4, 1.2, "#c08a58", { r: 0.1 }); box(3.3, 0.4, 2.2, 0.5, 0.03, 0.36, "#ffffff", { r: 0.01 }); });
      as("grow", 0.1, 0, 0, 2.6, () => { box(0, 0.021, 2.6, 5.6, 0.02, 4, "#4a5fd0", { r: 0.01 }); box(0, 0.024, 2.6, 5, 0.021, 3.4, "#5b71e4", { r: 0.01 }); }); plant(6.1, -4.7, 1.7); plant(-6, 4.9, 1.2); plant(6.1, 4.2, 0.8); plant(-3.4, -4.6, 1.3);
    },
    play(t) {
      person(1.6, -3.2, 0, "stand", t, 4, { look: { top: "#33407c" } }); const got = t - stage.lobby.posted < 7; person(0.6, -0.7, Math.PI, got ? "point" : "stand", t, 1, { badge: got ? AMBER : null });
      if (got) { const k = Math.min(1, (t - stage.lobby.posted) / 0.9); put(mix(1.6, 0.6, ease(k)), 1.5 + Math.sin(ease(k) * Math.PI) * 0.9, mix(-2.4, -0.95, ease(k)), 0.5, 0.66, 0.03, "#ffffff", { r: 0.03, glow: 0.7, q: about(1, k * 6.28) }); }
      stroll([[-1.6, 4.6, 1, Math.PI], [-1.6, 1.2, 0], [-3.4, -1.4, 3, -2.6], [-3.2, 1, 0]], t, 6, { carry: true }); person(5.15, 1.1, -Math.PI / 2, "sit", t, 3, { carry: true }); person(3.9, 4.35, Math.PI, "sit", t + 1, 0);
      return [[1.6, 2.4, -1, 4, 0.55, 0.4, 0.22], [1.4, 3.6, -4.6, 3.6, 0.6, 0.42, 0.22]];
    },
  };

  const ALL = [lobby, servers, people, ops, gates, tenants, lab, studio];

  function build(engine) {
    ALL.forEach((f, n) => { const made = Building.collect(n, () => manners(f.how || "grow", () => f.build())); made.solid.forEach((d, m) => engine.add(n, m, d)); made.clear.forEach((d, m) => engine.add(n, m, d, { clear: true })); engine.bakeRelief(n); });
    engine.setAtlas(lettering.canvas);
  }

  /* Moving things: the machinery, and life on the floors that are out → { live, liveSee, glows } */
  function play(out, t, dt) {
    const live = [[], [], []], see = [[], [], []], glows = [];
    const keep = (made) => { made.solid.forEach((d, m) => { for (const v of d) live[m].push(v); }); made.clear.forEach((d, m) => { for (const v of d) see[m].push(v); }); };
    if (out.includes(4)) gates.step(dt);
    keep(Building.collect(0, () => ALL.forEach((_, n) => Tower.parts(n, t))));
    for (const n of out) keep(Building.collect(n, () => manners(ALL[n].how || "grow", () => {
      const k = Tower.power(n); for (const g of ALL[n].play(t, dt)) glows.push([...g.slice(0, 4), g[4] * k, g[5] * k, g[6] * k]);
      as("still", 0, 0, 0, 0, () => lift(n, t));
    })));
    return { live: live.map((a) => new Float32Array(a)), liveSee: see.map((a) => new Float32Array(a)), glows };
  }

  return { ALL, build, play, stage, Ops, UNITS, RACKS, SUITES, COLS, ROWS, gates };
})();
