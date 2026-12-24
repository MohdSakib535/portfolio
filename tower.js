/* tower.js
   The tower is a machine. While the lift travels, its floors turn one after the
   other like the thread of a screw. When the lift stops, that floor slides out
   like a drawer, lands on a dial, puts its furniture up and can be turned by hand. */
const Tower = (() => {
  "use strict";
  const { ROOM } = Engine, { box, sheet, on } = Building.kit;
  const LAST = 8, RAD = Math.PI / 180, HW = 7.16, HD = 6, GAP = 1, AMBER = "#ffb238", STEEL = "#c3cdec";
  const THREAD = 22 * RAD, REST = 2.2 * RAD;                  // how far one floor is turned against the next: on the way, and standing still
  const FAR = [-56 * RAD, 30 * RAD];                          // a room can be turned this far before a wall gets in the way
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

  const floors = Array.from({ length: LAST + 1 }, (_, f) => ({ f, turn: 0, out: 0, yaw: 0, hand: 0, boot: f === LAST ? 1 : 0, v: { turn: 0, out: 0, yaw: 0, hand: 0 } }));
  let held = null, touched = 0;

  /* A weight on a spring: quick is how fast it answers, calm is how little it swings (1 = not at all) */
  function pull(m, key, goal, quick, calm, dt) { m.v[key] += ((goal - m[key]) * quick * quick - m.v[key] * 2 * calm * quick) * dt; m[key] += m.v[key] * dt; }

  /* pos: where the lift is, 0 the street .. 8 the lobby. aim(f): how the room should stand. */
  function step(dt, pos, aim, still, ready) {
    const here = LAST - pos, u = pos - Math.floor(pos), loose = (REST + (THREAD - REST) * smooth(0.1, 0.46, u) * smooth(0.9, 0.54, u)) * smooth(0.12, 0.5, pos);
    for (const m of floors) {
      const gap = Math.abs(m.f - here), want = m.f < LAST && ready ? 1 - smooth(0.07, 0.42, gap) : 0;
      if (still) { m.turn = (m.f - here) * loose; m.out = want > 0.5 ? 1 : 0; m.boot = m.f === LAST ? 1 : m.out; m.yaw = m.out * (aim(m.f) + m.hand); continue; }
      const n = 3, h = dt / n;
      for (let i = 0; i < n; i++) {
        pull(m, "turn", (m.f - here) * loose, clamp(13 - gap, 7, 13), 0.62, h);       // floors further away answer later: the turn runs through the tower
        if (m.f === LAST) continue;
        pull(m, "out", want, want < m.out ? 9.5 : 6.4, 0.8, h);
        if (held !== m.f) { const far = clamp(m.hand + aim(m.f), ...FAR) - aim(m.f), home = gap > 0.12; if (home || Math.abs(far - m.hand) > 1e-6) pull(m, "hand", home ? 0 : far, home ? 7 : 10, 1, h); else { m.hand += m.v.hand * h; m.v.hand *= Math.exp(-h * 2.6); } }
        pull(m, "yaw", (aim(m.f) + m.hand) * smooth(0.66, 0.97, m.out), held === m.f ? 26 : 6, held === m.f ? 1 : 0.52, h);
      }
      if (m.f < LAST) m.boot = clamp(m.boot + (want > 0.5 && m.out > 0.42 ? dt / 1.5 : want < 0.72 ? -dt / 0.5 : 0));
    }
  }

  // a room that is turned needs more space behind it
  const slid = (m) => Math.max(0, m.out) * (HD * 2 + GAP) + Math.max(0, HW * Math.abs(Math.sin(m.yaw)) + HD * Math.cos(m.yaw) - HD) * clamp(m.out);
  const poses = () => floors.map((m) => [m.turn, slid(m), m.yaw, m.boot]);
  const glass = (f) => smooth(0.05, 0.55, floors[f].out);
  /* The lamps come on when the room stands: one blink, then steady */
  const power = (f) => { const b = floors[f].boot; return b < 0.06 ? b * 10 : b < 0.11 ? 0.6 - (b - 0.06) * 9 : 0.15 + 0.85 * smooth(0.11, 0.34, b); };

  const spin = (p, a) => { const s = Math.sin(a), c = Math.cos(a); return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]; };
  const toRoom = (f, p) => { const m = floors[f], q = spin(p, -m.turn); q[2] -= slid(m); return spin(q, -m.yaw); };
  const toWorld = (f, p) => { const m = floors[f], q = spin(p, m.yaw); q[2] += slid(m); return spin(q, m.turn); };

  /* ---------- turning a room by hand ---------- */

  const hold = (f) => { held = f; floors[f].v.hand = 0; };
  function drag(by, dt) {
    if (held === null) return; const m = floors[held], a = m.hand + by, all = a, lim = [FAR[0], FAR[1]]; let over = 0;
    if (all < lim[0] - 0.02) over = lim[0] - all; else if (all > lim[1] + 0.02) over = all - lim[1];
    m.hand = m.hand + by / (1 + over * 9); m.v.hand += ((by / Math.max(dt, 0.004)) - m.v.hand) * 0.35; touched = 1;
  }
  const drop = () => { const m = held === null ? null : floors[held]; held = null; if (m) m.v.hand = clamp(m.v.hand, -5, 5); };

  /* ---------- the parts that can be seen moving ---------- */

  const RING = 9.9, PARTS = 64;
  function parts(f, t) {
    const m = floors[f], base = f * ROOM.h, S = slid(m), low = f ? -0.62 : 0.02, k = smooth(0.55, 1, m.out), warm = held === f ? 1 : api.warm ? 0.45 : 0;
    // seams of light between two floors that turn against each other
    const below = f ? floors[f - 1].turn : 0, slip = smooth(0.2, 0.85, Math.abs(m.turn - below) / THREAD), glow = Math.max(slip * 2.4, m.out > 0.02 ? 1.9 * smooth(0, 0.3, m.out) : 0);
    if (glow > 0.03) on("room", f, () => { for (const z of [-1, 1]) box(0, base - 0.2, z * 5.985, 14.3, 0.06, 0.05, AMBER, { r: 0, glow }); for (const x of [-1, 1]) box(x * 7.15, base - 0.2, 0, 0.05, 0.06, 11.95, AMBER, { r: 0, glow }); });
    if (m.out < 0.01) return;
    // the arms that push it out
    on("slot", f, () => {
      for (const x of [-4.4, 4.4]) {
        box(x, base - 0.31, 0.05, 0.78, 0.2, 11.3, STEEL, { r: 0.03 }); box(x, base - 0.11, 0.05, 0.09, 0.015, 11.1, AMBER, { r: 0, glow: 1.6 * smooth(0, 0.2, m.out) });
        box(x, base - 0.28, S / 2, 0.52, 0.2, 11.2, "#8b97c8", { r: 0.03 }); box(x, base - 0.08, S / 2, 0.07, 0.015, 11.2, AMBER, { r: 0, glow: 1.6 * smooth(0, 0.2, m.out) });
      }
      // four pistons take the weight of the floors above
      const up = smooth(0.7, 1, m.out); if (up > 0.02) for (const x of [-6.3, 6.3]) for (const z of [-5.25, 5.25]) {
        box(x, base - 0.34, z, 0.5, 0.7, 0.5, STEEL, { r: 0.1 }); box(x, base + 5.3, z, 0.5, 0.5, 0.5, STEEL, { r: 0.1 });
        box(x, base + 0.3, z, 0.3, 2.45 * up, 0.3, STEEL, { r: 0.14 }); box(x, base + 5.4 - 2.55 * up, z, 0.3, 2.55 * up, 0.3, STEEL, { r: 0.14 });
      }
    });
    // the dial it lands on: it opens like an iris
    if (k > 0.02) {
      const R = RING * (0.55 + 0.45 * k), wide = (2 * Math.PI * R) / PARTS * 1.03;
      on("cart", f, () => {
        for (let i = 0; i < PARTS; i++) { const a = (i / PARTS) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R; box(x, base + low - 0.06, z, wide, 0.09, 0.2, "#8b97c8", { r: 0, yaw: a }); box(x, base + low + 0.03, z, wide, 0.02, 0.07, AMBER, { r: 0, yaw: a, glow: (0.9 + warm * 1.6) * k }); }
      });
      on("room", f, () => { for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, long = i % 3 ? 0.34 : 0.7; box(Math.sin(a) * (R - 0.35 - long / 2), base + low, Math.cos(a) * (R - 0.35 - long / 2), 0.07, 0.03, long, i % 3 ? "#9fb2e8" : "#ffffff", { r: 0, yaw: a, glow: (0.35 + warm * 0.9) * k }); } });
    }
  }
  const seen = (f) => floors[f].out > 0.004;

  const api = { step, poses, slid: (f) => slid(floors[f]), glass, power, parts, seen, toRoom, toWorld, hold, drag, drop, warm: false, get held() { return held; }, get touched() { return touched; }, floors, OUT: HD * 2 + GAP, RING };
  return api;
})();
