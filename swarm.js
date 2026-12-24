/* swarm.js
   The simulation: orders come in, builders build them, reviewers check them. Nothing in it is
   played back. Every builder and every reviewer really does one thing after another, and the
   numbers and the sentence below the floor are read off the simulation as it runs. */
const Swarm = (() => {
  "use strict";
  const { $, COUNT } = Page, { min, max, sin, cos, ceil, sqrt, floor, random, round, PI } = Math, { still, INK, PALE, by } = Team;
  const area = $("#floor"), FETCH = 0.32, DESK = 0.3, TRAY = 0.32, CHECK = 0.42, BATCH = 60, RAW = [0.93, 0.94, 0.92], OK = [0.76, 0.95, 0.42];
  let builders = [], checkers = [], orders = [], inbox = [], tray = [], t = 0, start = 0, due = 0, next = 0, done = 0, lost = 0, age = 0, work = null, ended = 0, queue = true, W = 1, H = 1, party = [];
  const soft = (p) => p * p * (3 - 2 * p), num = (n, one, many = `${one}s`) => `${n <= 12 ? COUNT[n].toLowerCase() : n} ${n === 1 ? one : many}`, cap = (s) => s[0].toUpperCase() + s.slice(1);

  /* ---------- places on the floor, in its own pixels ---------- */

  const narrow = () => W < 640, size = () => (narrow() ? 10.5 : min(16, 9 + W / 200));
  function grid(k, n, x0, x1, y0, y1) { const w = (x1 - x0) * W, h = (y1 - y0) * H, c = max(1, ceil(sqrt(n * w / h))), r = ceil(n / c), i = k % c, j = floor(k / c), inRow = j === r - 1 ? n - j * c : c; return [x0 * W + (i + 0.5 + (c - inRow) / 2) * w / c, y0 * H + (j + 0.5) * h / r]; }
  const pile = (k, x) => { const g = size() * 1.05, rows = max(4, floor(H * 0.68 / g)); return [x * W + (floor(k / rows) - 1) * g * 1.5, H * 0.94 - (k % rows) * g]; };
  const deskOf = (b) => grid(b.i, builders.length, narrow() ? 0.17 : 0.19, narrow() ? 0.55 : 0.61, 0.25, 0.97), seatOf = (c) => grid(c.i, checkers.length, 0.775, 0.875, 0.25, 0.97);
  const staff = (list, n, make) => { while (list.length < n) list.push(make(list.length)); while (list.length > n) { const x = list.pop(); if (x.order) { const o = x.order; o.by = null; if (o.st === "check") { tray.unshift(o); o.st = "tray"; } else { inbox.unshift(o); o.st = "in"; } } } };
  const worker = (i) => ({ i, st: "idle", at: t, len: 0, x: W * 0.4, y: H * 0.5, order: null, face: random() * 6 });
  const go = (w, st, len) => { w.st = st; w.at = t; w.len = len; w.x0 = w.x; w.y0 = w.y; };

  function send() { if (inbox.length + tray.length > 240) return; if (!running()) { start = t; done = lost = age = ended = 0; work = { build: 0, check: 0, ofBuild: 0, ofCheck: 0 }; } due += BATCH; next = t; }
  const left = () => orders.filter((o) => o.st !== "out" && o.st !== "lost").length, running = () => due > 0 || left() > 0, busy = (l) => l.filter((w) => w.st !== "idle").length;

  function step(dt) {
    t += dt; for (const p of party) { p.t += dt; p.y -= p.v * dt; p.x += sin(p.t * 3 + p.f) * 60 * dt; } party = party.filter((p) => p.y > -60);
    if (!area) return; const box = area.getBoundingClientRect(); W = box.width || 1; H = box.height || 1;
    while (due > 0 && t >= next) { due--; next += 0.035; const o = { st: "in", born: t, since: t, x: -20, y: H * (0.2 + random() * 0.6) }; orders.push(o); if (queue || builders.some((b) => b.st === "idle" && !b.promised)) { inbox.push(o); if (!queue) { const b = builders.find((q) => q.st === "idle" && !q.promised); if (b) b.promised = true; } } else { o.st = "lost"; o.since = t; lost++; } }
    for (const b of builders) {
      const over = t - b.at >= b.len;
      if (b.st === "idle" && inbox.length) { b.promised = false; b.order = inbox.shift(); b.order.by = b; b.order.st = "wait"; go(b, "fetch", FETCH); }
      else if (b.st === "fetch" && over) { age = max(age, t - b.order.since); b.order.st = "held"; go(b, "carry", DESK); }
      else if (b.st === "carry" && over) go(b, "build", 0.42 + random() * 0.3);
      else if (b.st === "build" && over) { b.order.made = true; go(b, "deliver", TRAY); }
      else if (b.st === "deliver" && over) { const o = b.order; o.st = "tray"; o.since = t; o.by = null; tray.push(o); b.order = null; go(b, "idle", 0.25); }
    }
    for (const c of checkers) {
      if (c.st === "idle" && tray.length) { const o = c.order = tray.shift(); age = max(age, t - o.since); o.st = "check"; o.by = c; go(c, "check", CHECK); }
      else if (c.st === "check" && t - c.at >= c.len) { const o = c.order; o.st = "out"; o.since = t; o.by = null; done++; c.order = null; go(c, "idle", 0); }
    }
    orders = orders.filter((o) => !((o.st === "out" || o.st === "lost") && t - o.since > 0.8));
    if (work && !ended) { work.build += busy(builders) * dt; work.check += busy(checkers) * dt; work.ofBuild += builders.length * dt; work.ofCheck += checkers.length * dt; if (!running()) ended = t; }
    // where everybody stands now
    const k = 1 - Math.exp(-dt * 14); for (const b of builders) {
      const [dx, dy] = deskOf(b), [ix, iy] = pile(min(inbox.length, 11), 0.075), [tx, ty] = pile(min(tray.length, 24), narrow() ? 0.6 : 0.68), p = soft(min(1, b.len ? (t - b.at) / b.len : 1)); let gx = dx, gy = dy;
      if (still.matches) { b.x = dx; b.y = dy; } else { if (b.st === "fetch") [gx, gy] = [b.x0 + (ix - b.x0) * p, b.y0 + (iy - b.y0) * p]; else if (b.st === "carry" || b.st === "idle") [gx, gy] = [b.x0 + (dx - b.x0) * p, b.y0 + (dy - b.y0) * p]; else if (b.st === "deliver") [gx, gy] = [b.x0 + (tx - b.x0) * p, b.y0 + (ty - b.y0) * p]; const s = b.st === "build" ? sin(t * 26 + b.face) * 2.2 : 0; b.vx = (gx - b.x) / max(dt, 0.001); b.x = gx + s; b.y = gy + (b.st === "idle" ? sin(t * 2 + b.face) * 1.5 : 0); if (b.st === "idle" && b.x0 == null) { b.x = dx; b.y = dy; } }
    }
    for (const c of checkers) { const [x, y] = seatOf(c); c.x += (x - c.x) * k; c.y += (y - c.y) * k; }
    inbox.forEach((o, i) => { o.gx = pile(i, 0.075); }); tray.forEach((o, i) => { o.gx = pile(i, narrow() ? 0.6 : 0.68); });
    for (const o of orders) { const g = size(); let to = o.gx || [o.x, o.y]; if (o.st === "held") to = [o.by.x - g * 0.3, o.by.y - g * 1.15]; else if (o.st === "check") to = [o.by.x - g * 0.9, o.by.y - g * 0.7]; else if (o.st === "out") to = [W * 1.03, o.y - 1]; else if (o.st === "lost") to = [o.x + 1.2, H * 1.15]; const e = o.st === "held" ? 1 - Math.exp(-dt * 40) : o.st === "out" || o.st === "lost" ? 1 - Math.exp(-dt * 5) : k; o.x += (to[0] - o.x) * e; o.y += (to[1] - o.y) * e; }
  }

  /* ---------- what is going on, in one sentence ---------- */

  function report() {
    const n = builders.length, m = checkers.length, a = inbox.length + due, z = tray.length;
    if (!running()) { if (!ended) return `${cap(num(n, "builder"))} and ${num(m, "reviewer")} are ready.`; const s = (ended - start).toFixed(1); if (lost) return `${done} shipped in ${s} s and ${lost} lost. Without a queue, an order that finds no free builder has nowhere to wait.`;
      // whoever was busiest is what the others had to wait for
      const x = round(work.build / work.ofBuild * 100), y = round(work.check / work.ofCheck * 100), who = (k, one) => (k === 1 ? `${one} was` : `${one}s were`); return y > x ? `${done} shipped in ${s} s. The ${who(m, "reviewer")} busy ${y}% of the time, the ${n === 1 ? "builder" : "builders"} only ${x}%, so add reviewers, not builders.` : `${done} shipped in ${s} s. The ${who(n, "builder")} busy ${x}% of the time, the ${m === 1 ? "reviewer" : "reviewers"} only ${y}%, so more builders would help here.`;
    }
    if (z > 5 && z >= a * 0.5) return `${z} finished orders are waiting for ${num(m, "reviewer")}. More builders would only make that pile bigger.`;
    if (a > 5) return `${a} orders are waiting for a builder${z > 5 ? `, and ${z} for ${m === 1 ? "the" : "a"} reviewer` : ""}.`;
    if (!due) return left() === 1 ? "1 order is left on the floor." : `${left()} orders are left on the floor.`;
    return "Nobody is waiting for long. This mix works.";
  }

  function items() {
    if (!area) return { arrows: party.map(flake), cards: [] };
    const arrows = [], cards = [], box = area.getBoundingClientRect(), s = size(), X = box.left, Y = box.top;
    if (box.bottom > -60 && box.top < innerHeight + 60 && box.width) {
      const col = by.builder.col; for (const b of builders) arrows.push({ x: X + b.x, y: Y + b.y, z: 60, s, rz: 0.5 + max(-0.5, min(0.5, (b.vx || 0) * 0.0006)), ry: max(-0.7, min(0.7, (b.vx || 0) * 0.0012)), rx: 0.1, col, eye: INK, blink: 0 });
      for (const c of checkers) arrows.push({ x: X + c.x, y: Y + c.y + (c.st === "check" && !still.matches ? sin((t - c.at) / c.len * PI) * -4 : 0), z: 60, s: s * 1.35, rz: 0.5, rx: 0.1, ry: -0.2, col: PALE, eye: INK, blink: 0 });
      for (const o of orders) { const q = o.st === "out" || o.st === "lost" ? max(0, 1 - (t - o.since) / 0.8) : 1; cards.push({ x: X + o.x, y: Y + o.y, z: o.by ? 90 : 20, s: s * 0.56, rz: o.st === "held" ? 0.12 : 0, ry: 0.2, rx: 0.25, col: o.st === "lost" ? [1, 0.3, 0.25] : o.st === "out" ? OK : o.made ? by.painter.col : RAW, a: q }); }
    }
    arrows.push(...party.map(flake)); return { arrows, cards };
  }
  const flake = (p) => ({ x: p.x, y: p.y, z: 300, s: p.s, rz: sin(p.t * 3 + p.f) * 0.5, ry: p.t * 4 + p.f, rx: 0.2, col: p.col, eye: INK, blink: 0 });
  const cheer = () => { if (!still.matches) for (let i = 0; i < 70; i++) party.push({ x: random() * innerWidth, y: innerHeight + 40 + random() * 700, v: 420 + random() * 380, s: 11 + random() * 20, f: random() * 6, t: 0, col: [by.planner, by.builder, by.painter][i % 3].col }); };

  staff(builders, 6, worker); staff(checkers, 1, worker);
  return { step, items, send, report, cheer, get stats() { return { build: `${busy(builders)} / ${builders.length}`, check: `${busy(checkers)} / ${checkers.length}`, in: inbox.length + due, tray: tray.length, out: done, lost, age: max(age, ...inbox.slice(0, 1).map((o) => t - o.since), ...tray.slice(0, 1).map((o) => t - o.since)) }; }, set builders(n) { staff(builders, n, worker); }, set checkers(n) { staff(checkers, n, worker); }, set queue(v) { queue = v; } };
})();
