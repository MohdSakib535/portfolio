/* load.js
   One queue, some servers, 1,024 people. It runs twice on the page: once when the
   visitor lets everybody click in the opening, and once at night, when the servers
   and the queue can be switched off.

   A request leaves a phone, waits in line, is taken by a server and goes back to the
   phone it came from. If a server dies with requests in hand, they return to the front
   of the queue. Without a queue there is nowhere to wait, so they are lost. */
const Load = (() => {
  "use strict";
  const { N, hand, S, who } = Crowd, { sat, smooth } = People, { sin, max, min, PI } = Math;
  const IDLE = 0, FLY = 1, WAIT = 2, GO = 3, BACK = 4, DONE = 5, LOST = 6, TRIP = 0.25;

  function create({ count = 1, hands = 80, on = count, tell = () => {} }) {
    const st = new Uint8Array(N), at = new Float64Array(N), dur = new Float32Array(N), born = new Float64Array(N), due = new Float64Array(N).fill(Infinity), srv = new Int8Array(N), slot = new Float32Array(N), from = new Float32Array(N * 3), pos = new Float32Array(N * 3), was = new Float32Array(N * 3);
    const servers = Array.from({ length: count }, (_, i) => ({ i, on: i < on, busy: 0, boot: 0, heat: 0 })), flags = { queue: true, scale: false }, tally = { asked: 0, done: 0, lost: 0, age: 0 };
    let line = [], clock = 0, scaleAt = 0, place = { slot: () => [0, 0, 0], door: () => [0, 0, 0] };

    const set = (i, state, time) => { st[i] = state; at[i] = clock; dur[i] = time; from.set(pos.subarray(i * 3, i * 3 + 3), i * 3); tell(i, state); };
    const lose = (i) => { tally.lost++; set(i, LOST, 0.55); };
    const free = () => servers.filter((s) => s.on && !s.boot && s.busy < hands).sort((a, b) => a.busy - b.busy)[0];
    const take = (s, i) => { s.busy++; srv[i] = s.i; set(i, GO, TRIP); };
    const click = (i, wait = 0) => { due[i] = clock + wait; };
    const active = (i) => st[i] >= FLY && st[i] <= BACK;

    function turn(s, state) {
      if (s.on === state) return 0; s.on = state; s.boot = state ? 0.5 : 0; let held = 0;
      if (!state) { const back = []; for (let i = 0; i < N; i++) if (st[i] === GO && srv[i] === s.i) { held++; if (flags.queue) { back.push(i); set(i, FLY, 0.3); } else lose(i); } line = back.concat(line); s.busy = 0; }
      return held;
    }

    function step(dt) {
      clock += dt; const calm = S.calm;
      for (let i = 0; i < N; i++) {
        if (clock >= due[i]) { due[i] = Infinity; if (!active(i)) { const h = hand(i); pos.set(h, i * 3); born[i] = clock; tally.asked++; set(i, FLY, calm ? 0.05 : 0.7 + who.lag[i] * 0.45); if (flags.queue) line.push(i); } }
        const s = st[i]; if (!s || s === WAIT || s === DONE) continue; const over = clock - at[i] >= dur[i];
        if (s === FLY && over) { if (flags.queue || line.includes(i)) { st[i] = WAIT; if (!line.includes(i)) line.push(i); } else { const f = free(); if (f) take(f, i); else lose(i); } }
        else if (s === GO && over) { const f = servers[srv[i]]; f.busy = max(0, f.busy - 1); f.heat = 1; tally.done++; tally.age = max(tally.age, clock - born[i]); set(i, BACK, calm ? 0.05 : 0.5); }
        else if (s === BACK && over) { st[i] = DONE; tell(i, DONE); }
        else if (s === LOST && over) { st[i] = IDLE; }
      }
      // Whoever has waited longest goes first
      if (line.length) { let k = 0; const rest = []; for (const i of line) { const f = st[i] === WAIT && k < 400 ? free() : null; if (f) { take(f, i); k++; } else rest.push(i); } line = rest; }
      if (flags.scale && clock > scaleAt) { const up = servers.filter((s) => s.on).length; if (line.length > 60 && up < count) { turn(servers.find((s) => !s.on), true); scaleAt = clock + 0.35; } else if (!line.length && up > 3 && !servers.some((s) => s.busy)) { turn(servers.filter((s) => s.on).pop(), false); scaleAt = clock + 0.9; } }
      for (const s of servers) { s.boot = max(0, s.boot - dt); s.heat = max(0, s.heat - dt * 3); }
      line.forEach((i, n) => { slot[i] = slot[i] < 0 ? n : slot[i] + (n - slot[i]) * min(1, dt * 12); });
    }

    // Where a request is at some moment, so the tail can be drawn from where it just was
    function where(i, t, out, o) {
      const s = st[i], k = sat((t - at[i]) / dur[i]), e = s === FLY ? smooth(0, 1, k) : k * (2 - k), a = i * 3; let to, up = 0;
      if (s === FLY) { to = flags.queue ? place.slot(slot[i]) : place.door(servers[i % count]); up = 3.4 + who.lag[i] * 3; } else if (s === WAIT) { to = place.slot(slot[i]); out[o] = to[0]; out[o + 1] = to[1] + sin(t * 5 + slot[i] * 0.4) * 0.03; out[o + 2] = to[2]; return; }
      else if (s === GO) { to = place.door(servers[srv[i]]); up = 0.6; } else if (s === BACK) { to = hand(i); up = 1.6 + who.lag[i] * 2; } else { to = [from[a] + (who.lag[i] - 0.5) * 5, -0.4, from[a + 2] + 1.5]; up = 1.6; }
      const lift = sin(k * PI) * up; out[o] = from[a] + (to[0] - from[a]) * e; out[o + 1] = from[a + 1] + (to[1] - from[a + 1]) * e + lift; out[o + 2] = from[a + 2] + (to[2] - from[a + 2]) * e;
    }
    // Write every request in the air into the stroke buffer
    function draw(put, colours, r) {
      for (let i = 0; i < N; i++) {
        const s = st[i]; if (s < FLY || s === DONE) continue; const o = i * 3; where(i, clock, pos, o); const c = s === LOST ? colours.lost : s === BACK ? colours.done : s === GO ? colours.go : colours.wait, k = s === LOST ? 1 - sat((clock - at[i]) / dur[i]) : 1;
        if (s === WAIT || S.calm) put(pos[o], pos[o + 1], pos[o + 2], r, pos[o], pos[o + 1], pos[o + 2], 0.25, c, 1, k); else { where(i, clock - 0.07, was, o); put(pos[o], pos[o + 1], pos[o + 2], r * (s === BACK ? 0.8 : 1), was[o], was[o + 1], was[o + 2], 0.25, c, 1, k); }
      }
    }
    function reset() { st.fill(IDLE); due.fill(Infinity); line = []; servers.forEach((s) => { s.busy = 0; }); fresh(); }
    const fresh = () => Object.assign(tally, { asked: 0, done: 0, lost: 0, age: 0 });

    return { st, servers, flags, tally, step, draw, click, turn, reset, active, set place(p) { place = p; }, get waiting() { return line.length; }, get busy() { return st.some((s) => s >= FLY && s <= BACK) || due.some((d) => d < Infinity); }, get longest() { let m = 0; for (const i of line) m = max(m, clock - born[i]); return max(m, tally.age); }, up: () => servers.filter((s) => s.on).length };
  }

  return { create, IDLE, FLY, WAIT, GO, BACK, DONE, LOST };
})();
