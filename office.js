/* The post office: a small working model of a message queue.

   Letters arrive at random (a Poisson process), wait in one line, and go to
   whichever postman is free first. A postman who leaves mid-delivery puts the
   letter back at the front (an unacknowledged message). A letter with a bad
   address is retried from the back of the line, and after three failures it
   goes to the dead letter office so that it can't block the rest. */
(() => {
  "use strict";

  const view = document.getElementById("simView");
  const g = view && view.getContext("2d");
  if (!g) return;

  const el = (id) => document.getElementById(id);
  const ui = {
    say: el("simSay"), rate: el("simRate"), rateOut: el("simRateOut"), staffOut: el("simStaffOut"),
    less: el("simLess"), more: el("simMore"), queue: el("simQueue"), post: el("simPost"), pause: el("simPause"),
    wait: el("cWait"), age: el("cAge"), done: el("cDone"), lost: el("cLost"), dead: el("cDead"),
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const INK = "#16205a", NIGHT = "#0d1340", AQUA = "#9fd8da", PALE = "#b3e2e2", RED = "#d8232a";
  const YELLOW = "#f7c843", KHAKI = "#dba632", WHITE = "#fffdf6", SKIN = "#a8683c", ALARM = "#ff8a80";
  const CREW = 8, TRIES = 3, STEP = 1 / 60, TAU = Math.PI * 2;
  let LW = 42, LH = 28; // a letter, in CSS pixels; smaller on small screens
  const LEG = { pick: 0.12, out: 0.34, drop: 0.09, back: 0.31 }; // seconds, before each postman's own pace
  const COUNT = ["Nobody", "One postman", "Two postmen", "Three postmen", "Four postmen", "Five postmen", "Six postmen", "Seven postmen", "Eight postmen"];

  const rand = (a, b) => a + Math.random() * (b - a);
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);

  /* ---------- state ---------- */

  let W = 0, H = 0, S = 1, room = null, back = null;
  let clock = 0, rate = 3, nextIn = 0, queueOn = true;
  let letters = [], queue = [], pops = [], press = 0, lastLost = -9, wasBusy = false;
  const tally = { done: 0, lost: 0, dead: 0 };
  const crew = Array.from({ length: CREW }, (_, i) => ({ i, on: i < 4, here: i < 4 ? 1 : 0, phase: "idle", t: 0, pace: 1, dir: 1, x: 0, roll: 0, lit: 0, letter: null }));
  const onDuty = () => crew.filter((p) => p.on).length;

  /* ---------- the room ---------- */

  function plan() {
    const wide = W >= 900, r = { wide, k: wide ? 0.84 : 0.68, lanes: [] };
    [LW, LH] = wide ? [42, 28] : [34, 23];
    if (wide) {
      r.counter = { x: 28, y: Math.round(H * 0.3), w: 132, h: 112 };
      r.dead = { x: 28, y: H - 66, w: 132, h: 46 };
      r.q = { x0: 240, x1: Math.round(W * 0.66), y0: 98, y1: H - 30, px: 51, py: 54 };
      const x0 = Math.round(W * 0.72) + 26, pitch = (H - 76) / CREW;
      r.k = Math.min(0.84, pitch / 62);
      for (let i = 0; i < CREW; i++) r.lanes.push({ x0, x1: W - 142, y: Math.round(70 + pitch * (i + 1)), h: pitch, left: x0 - 34, right: W - 28, house: 76 });
      const lx = r.lanes[0].left;
      r.labels = [
        [28, r.counter.y + 136, "Counter", "the API"],
        [28, r.dead.y - 40, "Dead letter office", "failed three times"],
        [r.q.x0 - LW / 2, 36, "Queue", "Kafka, RabbitMQ, Celery"],
        [lx, 36, "Postmen", "the workers; click one to send them home"],
      ];
    } else {
      r.counter = { x: 14, y: 42, w: 116, h: 88 };
      r.dead = { x: W - 130, y: 84, w: 116, h: 46 };
      r.q = { x0: 14 + LW / 2, x1: W - 14 - LW / 2, y0: 228, y1: 366, px: 40, py: 40 };
      const top = 398, pitch = (H - top - 6) / 4, col = (W - 28 - 12) / 2;
      for (let i = 0; i < CREW; i++) {
        const left = 14 + (i % 2) * (col + 12);
        r.lanes.push({ x0: left + 22, x1: left + col - 60, y: Math.round(top + pitch * (Math.floor(i / 2) + 1)), h: pitch, left, right: left + col, house: 34 });
      }
      r.labels = [
        [14, 152, "Counter", "the API"],
        [W - 130, 152, "Dead letters", "failed three times"],
        [14, 203, "Queue", "Kafka, RabbitMQ, Celery", true],
        [14, 392, "Postmen", "the workers; tap one", true],
      ];
    }
    const q = r.q;
    q.cols = Math.floor((q.x1 - q.x0) / q.px) + 1;
    q.x0 = q.x1 - (q.cols - 1) * q.px;
    q.rows = Math.max(2, Math.floor((q.y1 - q.y0) / q.py) + 1);
    q.room = q.cols * q.rows;
    r.ledge = { x: r.counter.x + r.counter.w / 2, y: r.counter.y + r.counter.h - 34 };
    return r;
  }

  /* The line snakes: the head is at the top right, next to the postmen. */
  function slot(i) {
    const q = room.q, n = Math.min(i, q.room - 1), row = Math.floor(n / q.cols), col = n % q.cols;
    return { x: row % 2 ? q.x0 + col * q.px : q.x1 - col * q.px, y: q.y0 + row * q.py };
  }

  function paintRoom() {
    back = document.createElement("canvas");
    back.width = view.width; back.height = view.height;
    const c = back.getContext("2d");
    c.scale(S, S);

    // the rails letters wait on
    const q = room.q;
    c.strokeStyle = PALE; c.lineWidth = 1.5; c.globalAlpha = queueOn ? 0.34 : 0.14;
    if (!queueOn) c.setLineDash([3, 7]);
    for (let r = 0; r < q.rows; r++) {
      const y = q.y0 + r * q.py + LH / 2 + 4, a = q.x0 - LW / 2 - 4, b = q.x1 + LW / 2 + 4;
      c.beginPath(); c.moveTo(a, y); c.lineTo(b, y);
      if (r < q.rows - 1) {
        const end = r % 2 ? b : a, s = r % 2 ? 1 : -1, bend = room.wide ? 15 : 7;
        c.moveTo(end, y); c.bezierCurveTo(end + s * bend, y, end + s * bend, y + q.py, end, y + q.py);
      }
      c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = 1;

    // the counter
    const k = room.counter, x = k.x, y = k.y, w = k.w, h = k.h;
    c.fillStyle = WHITE; c.fillRect(x, y, w, h);
    c.fillStyle = RED; c.fillRect(x - 6, y - 4, w + 12, 28);
    c.fillStyle = WHITE; c.font = "800 condensed 21px Anek, sans-serif"; c.textAlign = "center"; c.textBaseline = "alphabetic";
    c.fillText("डाकघर", x + w / 2, y + 17);
    c.fillStyle = NIGHT; c.fillRect(x + 12, y + 32, w - 24, h - 66);
    c.strokeStyle = AQUA; c.lineWidth = 2;
    for (let i = 1; i < 7; i++) { const bx = x + 12 + ((w - 24) * i) / 7; c.beginPath(); c.moveTo(bx, y + 32); c.lineTo(bx, y + h - 34); c.stroke(); }
    c.fillStyle = YELLOW; c.fillRect(x - 6, y + h - 34 + LH / 2, w + 12, 8);
    c.fillStyle = "rgb(22 32 90 / .16)"; for (let i = 0; i < 3; i++) c.fillRect(x + 12 + (i * (w - 18)) / 3, y + h - 9, (w - 42) / 3, 4);

    // the dead letter tray
    const d = room.dead;
    c.fillStyle = NIGHT; c.fillRect(d.x, d.y, d.w, d.h);
    c.strokeStyle = ALARM; c.lineWidth = 2; c.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);

    // a street per postman, a house at the end of each
    room.lanes.forEach((l, i) => {
      c.strokeStyle = PALE; c.globalAlpha = 0.34; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(l.left, l.y + 1); c.lineTo(l.right, l.y + 1); c.stroke(); c.globalAlpha = 1;
      house(c, l, i);
    });

    // names
    c.textAlign = "left";
    for (const [lx, ly, name, note, inline] of room.labels) {
      c.fillStyle = WHITE; c.font = "700 18px Anek, sans-serif"; c.fillText(name, lx, ly);
      const at = inline ? c.measureText(name).width + 9 : 0;
      c.fillStyle = PALE; c.font = "400 15px Anek, sans-serif"; c.fillText(note, lx + at, inline ? ly : ly + 19);
    }
  }

  const windowsOf = (l) => {
    const h = Math.min(40, l.h - 12), x = l.right - l.house, y = l.y - h;
    return l.house > 50 ? [[x + 30, y + 9, 13, 13], [x + 52, y + 9, 13, 13]] : [[x + 17, y + 8, 11, 11]];
  };

  function house(c, l, i) {
    const h = Math.min(40, l.h - 12), x = l.right - l.house, y = l.y - h, wall = [AQUA, YELLOW, WHITE, RED][(i * 3 + (i >> 2)) % 4];
    c.fillStyle = wall; c.fillRect(x, y, l.house, h); c.fillRect(x - 4, y - 5, l.house + 8, 6);
    if (l.house > 50) c.fillRect(x + (i % 2 ? 10 : 46), y - 12, 16, 8);
    c.fillStyle = INK; c.fillRect(x + 8, l.y - 24, l.house > 50 ? 14 : 8, 24);
    for (const r of windowsOf(l)) c.fillRect(...r);
  }

  /* ---------- letters ---------- */

  const kinds = [
    { fill: WHITE, flap: true }, { fill: AQUA, flap: true }, { fill: "#f6e2ab", flap: false }, { fill: WHITE, flap: true },
    { fill: YELLOW, flap: true, mine: true },
  ];

  function printLetters() {
    for (const k of kinds) {
      const c = (k.img = document.createElement("canvas")).getContext("2d");
      c.canvas.width = (LW + 4) * S * 1.5; c.canvas.height = (LH + 4) * S * 1.5;
      c.scale(S * 1.5, S * 1.5); c.translate(2, 2);
      c.fillStyle = k.fill; c.strokeStyle = INK; c.lineWidth = 1.4; c.lineJoin = "round";
      c.fillRect(0, 0, LW, LH); c.strokeRect(0, 0, LW, LH);
      c.globalAlpha = 0.75; c.lineWidth = 1.1; c.beginPath();
      if (k.flap) { c.moveTo(0, 0); c.lineTo(LW / 2, LH * 0.56); c.lineTo(LW, 0); }
      else { c.moveTo(LW * 0.52, 4); c.lineTo(LW * 0.52, LH - 4); for (const y of [7, 11, 15]) { c.moveTo(4, y); c.lineTo(LW * 0.44, y); } }
      c.stroke(); c.globalAlpha = 1;
      c.fillStyle = RED; c.fillRect(LW - 9, 3, 6, 7.5);
    }
  }

  function arrive(mine) {
    letters.push({
      mode: "in", t: 0, born: clock, mine, bad: !mine && Math.random() < 0.035, tries: 0, kind: mine ? 4 : Math.floor(rand(0, 4)),
      x: -60, y: -60, from: room.ledge.x + rand(-0.36, 0.36) * room.counter.w, a: rand(-0.6, 0.6), spin: rand(-0.6, 0.6), tilt: rand(-0.07, 0.07), s: mine ? 1.3 : 1, o: 1,
    });
  }

  function land(l) {
    press = 1;
    if (queueOn) {
      l.mode = "line"; queue.push(l);
      if (l.mine) say(onDuty() ? `Yours is number ${queue.length} in the queue.` : `Yours is number ${queue.length} in the queue, with nobody on duty to take it.`, 2.6);
      return;
    }
    const free = crew.find((p) => p.on && p.phase === "idle");
    if (free) hand(free, l); else turnAway(l);
  }

  function turnAway(l) {
    Object.assign(l, { mode: "lost", t: 0, vx: rand(-150, -90), vy: rand(-190, -120) });
    tally.lost++; lastLost = clock;
    pops.push({ x: room.ledge.x + rand(-26, 26), y: room.counter.y - 8, t: 0, text: "503" });
    if (l.mine) say("Yours was turned away. Every postman was out, and there was no queue to wait in.", 5);
  }

  function deliver(l) {
    l.mode = "done"; l.t = 0; tally.done++;
    if (l.mine) say(`Your letter was delivered in ${(clock - l.born).toFixed(1)} seconds.`, 5);
  }

  const pileSpot = (n) => ({ x: room.dead.x + 24 + ((n * 29) % (room.dead.w - 46)), y: room.dead.y + room.dead.h - 13 - (Math.floor(n / 4) % 3) * 9 });

  function bury(l) {
    l.mode = "dead"; l.spot = pileSpot(tally.dead++); l.tilt = rand(-0.25, 0.25);
    const pile = letters.filter((o) => o.mode === "dead");
    if (pile.length > 12) pile[0].gone = true;
    once("dead", "Third failure. That letter goes to the dead letter office, so it can't hold up the others.", 4.5);
  }

  function move(l, dt) {
    const glide = (x, y, speed) => { const f = 1 - Math.exp(-dt * speed); l.x += (x - l.x) * f; l.y += (y - l.y) * f; l.a += (l.tilt - l.a) * f; };
    if (l.mode === "in") {
      l.t = Math.min(1, l.t + dt / 0.46);
      l.x = mix(l.from, room.ledge.x, l.t); l.y = mix(-24, room.ledge.y, l.t * l.t); l.a = mix(l.spin, 0, l.t);
      if (l.t >= 1) land(l);
    } else if (l.mode === "line") {
      const s = slot(l.n); glide(s.x, s.y, 11); l.s += ((l.mine ? 1.25 : 1) - l.s) * 0.12;
    } else if (l.mode === "dead") {
      glide(l.spot.x, l.spot.y, 7);
    } else if (l.mode === "done") {
      l.t += dt / 0.16; l.s = Math.max(0, 1 - l.t); if (l.t >= 1) l.gone = true;
    } else if (l.mode === "lost") {
      l.t += dt / 0.8; l.vy += 620 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a -= 4 * dt; l.o = Math.max(0, 1 - l.t); if (l.t >= 1) l.gone = true;
    }
  }

  /* ---------- postmen ---------- */

  function hand(p, l) { p.letter = l; p.phase = "pick"; p.t = 0; p.pace = rand(0.85, 1.2); l.mode = "held"; }

  const basket = (p) => { const l = room.lanes[p.i]; return { x: p.x + p.dir * 21 * room.k, y: l.y - 40 * room.k }; };

  function work(p, dt) {
    const lane = room.lanes[p.i], ride = (x) => { p.roll += (x - p.x) / 9; p.x = x; };
    p.lit = Math.max(0, p.lit - dt * 1.7);
    p.here += ((p.on ? 1 : 0) - p.here) * Math.min(1, dt * 9);
    if (!p.on) return;
    if (p.phase === "idle") {
      if (queue.length) hand(p, queue.shift());
      return;
    }
    p.t += dt / (LEG[p.phase] * p.pace);
    const t = ease(Math.min(1, p.t)), l = p.letter;
    if (p.phase === "out") ride(mix(lane.x0, lane.x1, t));
    if (p.phase === "back") ride(mix(lane.x1, lane.x0, t));
    if (l) {
      const b = basket(p), f = p.phase === "pick" ? 1 - Math.exp(-dt * 24) : 1;
      l.x += (b.x - l.x) * f; l.y += (b.y - l.y) * f; l.a *= 0.8; l.s += ((l.mine ? 1 : 0.68) - l.s) * 0.25;
    }
    if (p.t < 1) return;
    p.t = 0;
    if (p.phase === "pick") { p.phase = "out"; p.dir = 1; }
    else if (p.phase === "out") {
      p.phase = "drop";
      if (l.bad) { l.tries++; once("retry", "One letter has a bad address. It goes to the back of the queue for another try.", 4); }
      else { deliver(l); p.letter = null; p.lit = 1; }
    }
    else if (p.phase === "drop") { p.phase = "back"; p.dir = -1; }
    else {
      p.phase = "idle"; p.dir = 1; p.letter = null;
      if (l) { if (l.tries >= TRIES) bury(l); else if (queueOn) { l.mode = "line"; queue.push(l); } else turnAway(l); }
    }
  }

  function setDuty(p, on) {
    if (p.on === on) return;
    p.on = on;
    if (!on && p.letter) {
      const l = p.letter;
      if (queueOn) { l.mode = "line"; queue.unshift(l); once("unacked", "That postman left with a letter in hand, so it went back to the front of the queue.", 4.5); }
      else turnAway(l);
    }
    Object.assign(p, { phase: "idle", t: 0, dir: 1, letter: null, x: room.lanes[p.i].x0 });
    const n = onDuty();
    ui.staffOut.textContent = n; ui.less.disabled = n === 0; ui.more.disabled = n === CREW;
  }

  /* ---------- what the caption says ---------- */

  let quietUntil = 0;
  const told = new Set();
  const seconds = () => performance.now() / 1000;
  function say(text, hold = 1.6) {
    if (warming || ui.say.textContent === text) return;
    ui.say.textContent = text; quietUntil = seconds() + hold;
  }
  function once(key, text, hold) {
    if (warming || told.has(key) || seconds() < quietUntil) return;
    told.add(key); say(text, hold);
  }

  function comment() {
    if (seconds() < quietUntil) return;
    const n = onDuty(), who = COUNT[n].toLowerCase(), waiting = queue.length, swamped = rate > n * 1.12;
    if (waiting > 9 && swamped) wasBusy = true;
    if (waiting < 4) wasBusy = false;
    if (!queueOn) say(clock - lastLost < 2.5 ? "No queue. When every postman is out, the next letter is turned away." : "No queue. That works for as long as it stays quiet.");
    else if (!n) say("Nobody is on duty. Letters wait in the queue until someone comes back.");
    else if (waiting > 5 && swamped) say(`Letters arrive faster than ${who} can deliver them. The queue holds the rest.`);
    else if (wasBusy) say("The rush has passed. The queue is emptying, and every letter still gets its turn.");
    else if (waiting > 7) say("A sudden burst. The queue evens it out.");
    else say(`Steady. ${COUNT[n]} ${n === 1 ? "is" : "are"} keeping up.`);
  }

  function count() {
    let oldest = 0;
    for (const l of queue) oldest = Math.max(oldest, clock - l.born);
    ui.wait.textContent = queue.length; ui.age.textContent = oldest.toFixed(1) + " s";
    ui.done.textContent = tally.done; ui.lost.textContent = tally.lost; ui.dead.textContent = tally.dead;
    ui.lost.parentElement.classList.toggle("is-bad", tally.lost > 0);
    ui.dead.parentElement.classList.toggle("is-bad", tally.dead > 0);
  }

  /* ---------- time ---------- */

  function step(dt) {
    clock += dt; rehearse(dt);
    press = Math.max(0, press - dt * 7);
    for (nextIn -= dt; nextIn <= 0; nextIn += -Math.log(1 - Math.random()) / rate) arrive(false);
    for (const p of crew) work(p, dt);
    queue.forEach((l, i) => { l.n = i; });
    for (const l of letters) move(l, dt);
    for (const p of pops) p.t += dt / 0.9;
    letters = letters.filter((l) => !l.gone); pops = pops.filter((p) => p.t < 1);
  }

  function setRate(n) {
    if (rate === n) return;
    rate = n; ui.rate.value = n;
    ui.rateOut.textContent = `${n} letter${n === 1 ? "" : "s"} a second`;
  }

  /* The first time it comes into view it plays one rush by itself, so nobody has
     to guess what the controls do. The first touch of any control ends it. */
  let show = still ? -1 : 0;
  function rehearse(dt) {
    if (show < 0 || warming) return;
    show += dt;
    if (show < 2.4) return;
    if (show < 9.2) setRate(Math.min(10, 3 + Math.floor((show - 2.4) * 9)));
    else if (show < 10.2) setRate(Math.max(2, 10 - Math.floor((show - 9.2) * 10)));
    else if (queue.length < 3) { setRate(3); show = -1; }
  }

  let warming = true;
  function warmUp() {
    for (let i = 0; i < 14 / STEP; i++) step(STEP);
    Object.assign(tally, { done: 0, lost: 0, dead: 0 });
    letters = letters.filter((l) => l.mode !== "dead"); pops = []; warming = false;
  }

  /* ---------- drawing ---------- */

  function rider(p) {
    const lane = room.lanes[p.i], k = room.k, idle = p.on && p.phase === "idle";
    g.save(); g.translate(p.x, lane.y + (idle ? 0 : Math.sin(p.roll * 1.6) * 0.5)); g.scale(p.dir * k, k);
    g.lineCap = g.lineJoin = "round";
    const line = (w, color, ...pts) => { g.lineWidth = w; g.strokeStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    const bike = 0.42 + 0.58 * p.here;
    g.globalAlpha = bike;
    for (const wx of [-15, 15]) {
      g.lineWidth = 2.2; g.strokeStyle = PALE; g.beginPath(); g.arc(wx, -10, 9, 0, TAU); g.stroke();
      const c = Math.cos(p.roll) * 8.5, s = Math.sin(p.roll) * 8.5;
      line(0.9, PALE, [wx - c, -10 - s], [wx + c, -10 + s]); line(0.9, PALE, [wx + s, -10 - c], [wx - s, -10 + c]);
    }
    line(2.6, WHITE, [-15, -10], [-2, -10], [-7, -26], [-15, -10]); line(2.6, WHITE, [-7, -26], [9, -27], [-2, -10]); line(2.6, WHITE, [8, -33], [9, -27], [15, -10]);
    line(2.8, WHITE, [-12, -29], [-4, -29]); line(2.6, WHITE, [8, -33], [13, -33]);
    if (p.here > 0.02) {
      const a = p.roll * 0.62, foot = [-2 + Math.cos(a) * 5, -9 + Math.sin(a) * 5];
      g.globalAlpha = p.here;
      g.fillStyle = RED; g.fillRect(-25, -30, 14, 13); g.fillStyle = WHITE; g.fillRect(-23, -34, 9, 4);
      line(6, KHAKI, [-8, -31], [(-8 + foot[0]) / 2 + 7, (-31 + foot[1]) / 2 - 3], foot);
      line(10, YELLOW, [-8, -33], [0, -48]);
      line(4.4, KHAKI, [0, -47], [6, -38], [12, -34]);
      g.fillStyle = SKIN; g.beginPath(); g.arc(4, -58, 5.6, 0, TAU); g.fill();
      g.fillStyle = RED; g.beginPath(); g.arc(4, -59.5, 6.4, Math.PI, 0); g.fill(); line(2.6, RED, [4, -59.4], [13, -59]);
    }
    g.restore();
  }

  function paintLetter(l) {
    const w = LW + 4, h = LH + 4;
    g.save(); g.translate(l.x, l.y); g.rotate(l.a); g.scale(l.s, l.s); g.globalAlpha = l.o;
    g.drawImage(kinds[l.kind].img, -w / 2, -h / 2, w, h);
    if (l.tries) {
      g.strokeStyle = RED; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < l.tries; i++) { const x = -12 + i * 8; g.moveTo(x, 2); g.lineTo(x + 5, 8); g.moveTo(x + 5, 2); g.lineTo(x, 8); }
      g.stroke();
    }
    g.restore();
    if (l.mine && l.mode !== "done") { g.fillStyle = YELLOW; g.font = "700 16px Anek, sans-serif"; g.textAlign = "center"; g.fillText("yours", l.x, l.y - 21); }
  }

  let hover = -1;
  function draw() {
    g.setTransform(S, 0, 0, S, 0, 0);
    g.clearRect(0, 0, W, H);
    if (hover >= 0) { const l = room.lanes[hover]; g.fillStyle = "rgb(179 226 226 / .12)"; g.fillRect(l.left, l.y - l.h + 2, l.right - l.left, l.h - 2); }
    g.drawImage(back, 0, 0, W, H);

    for (const p of crew) if (p.lit > 0) { g.globalAlpha = Math.min(1, p.lit * 1.5); g.fillStyle = "#ffe9a3"; for (const r of windowsOf(room.lanes[p.i])) g.fillRect(...r); }
    g.globalAlpha = 1;

    const over = queue.length - room.q.room;
    for (const l of letters) if (l.mode === "dead") paintLetter(l);
    for (let i = queue.length - 1; i >= 0; i--) if (i < room.q.room || queue[i].mine) paintLetter(queue[i]);
    if (over > 0) {
      const s = slot(room.q.room), text = `+${over} more`;
      g.font = "700 16px Anek, sans-serif"; const w = g.measureText(text).width + 16;
      g.fillStyle = YELLOW; g.fillRect(s.x - w / 2, s.y - 13, w, 26); g.fillStyle = INK; g.textAlign = "center"; g.fillText(text, s.x, s.y + 6);
    }
    crew.forEach(rider);
    for (const l of letters) if (l.mode !== "dead" && l.mode !== "line") paintLetter(l);

    // the rubber stamp comes down on every letter the counter accepts
    const n = room.wide ? 1 : 0.62;
    g.save(); g.translate(room.ledge.x + 20 * n, room.ledge.y - (33 - ease(press) * 17) * n); g.scale(n, n);
    g.fillStyle = WHITE; g.beginPath(); g.arc(0, -5, 6.5, 0, TAU); g.rect(-2.5, 0, 5, 9); g.fill();
    g.fillStyle = RED; g.fillRect(-11, 8, 22, 7); g.restore();

    for (const p of pops) { g.globalAlpha = 1 - p.t * p.t; g.fillStyle = ALARM; g.font = "800 condensed 24px Anek, sans-serif"; g.textAlign = "center"; g.fillText(p.text, p.x, p.y - ease(p.t) * 26); }
    g.globalAlpha = 1;
  }

  let raf = 0, then = 0, owed = 0, tick = 0, running = !still;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - then) / 1000); then = now;
    if (running) for (owed += dt; owed >= STEP; owed -= STEP) step(STEP);
    if (++tick % 8 === 0) { count(); if (running) comment(); }
    draw();
  }

  function setRunning(on) {
    running = on; ui.pause.textContent = on ? "Pause" : still && !clockStarted ? "Start" : "Resume"; if (on) clockStarted = true;
  }
  let clockStarted = !still;

  function resize() {
    const box = view.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    W = box.width; H = box.height; S = Math.min(2, devicePixelRatio || 1);
    view.width = Math.round(W * S); view.height = Math.round(H * S);
    room = plan(); printLetters(); paintRoom();
    for (const p of crew) if (p.phase === "idle") p.x = room.lanes[p.i].x0;
    for (const l of letters) if (l.mode === "dead") l.spot = pileSpot(letters.indexOf(l));
    if (warming) warmUp();
    count(); draw();
  }

  /* ---------- controls ---------- */

  // the caption is only read aloud to people who are actually using the controls
  const byHand = (fn) => (e) => { show = -1; ui.say.setAttribute("aria-live", "polite"); fn(e); if (!raf) draw(); };
  ui.rate.addEventListener("input", byHand(() => setRate(+ui.rate.value)));
  ui.more.addEventListener("click", byHand(() => { const p = crew.find((c) => !c.on); if (p) setDuty(p, true); }));
  ui.less.addEventListener("click", byHand(() => { const p = crew.filter((c) => c.on).pop(); if (p) setDuty(p, false); }));
  ui.queue.addEventListener("change", byHand(() => { queueOn = ui.queue.checked; quietUntil = 0; paintRoom(); }));
  ui.pause.addEventListener("click", byHand(() => setRunning(!running)));
  ui.post.addEventListener("click", byHand(() => { if (!running) setRunning(true); arrive(true); }));

  const laneAt = (e) => {
    const b = view.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    return room.lanes.findIndex((l) => x >= l.left && x <= l.right && y > l.y - l.h && y <= l.y);
  };
  view.addEventListener("click", byHand((e) => { const i = laneAt(e); if (i >= 0) setDuty(crew[i], !crew[i].on); }));
  view.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { hover = laneAt(e); view.style.cursor = hover >= 0 ? "pointer" : ""; } });
  view.addEventListener("pointerleave", () => { hover = -1; });

  if (still) ui.pause.textContent = "Start";
  document.fonts.load("700 18px Anek", "डाकघर Queue").catch(() => {}).then(() => { if (room) paintRoom(); });
  new ResizeObserver(resize).observe(view);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { then = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }, { threshold: 0.25 }).observe(view);
})();
