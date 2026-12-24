/* crowd.js
   1,024 people. Where each one stands, what their phone shows, where they look and
   how they react. One phone is one pixel, one user and one request. */

/* ---------- letters made of people ---------- */
const Pixels = (() => {
  "use strict";
  // 5 by 7. Each character is seven rows, each row five dots written as one base-32 digit.
  const SMALL = {
    A: "ehhvhhh", B: "uhhuhhu", C: "ehggghe", D: "uhhhhhu", E: "vgguggv", F: "vgguggg", G: "ehgnhhf", H: "hhhvhhh", I: "e44444e", J: "72222ic", K: "hikokih", L: "ggggggu", M: "hrllhhh", N: "hpljhhh", O: "ehhhhhe", P: "uhhuggg", Q: "ehhhlid", R: "uhhukih", S: "fgge11u", T: "v444444", U: "hhhhhhe", V: "hhhhha4", W: "hhhllla", X: "hha4ahh", Y: "hha4444", Z: "v1248gv",
    0: "ehhhhhe", 1: "4c4444e", 2: "eh1248v", 3: "v2421he", 4: "26aiv22", 5: "vgu11he", 6: "68guhhe", 7: "v124888", 8: "ehhehhe", 9: "ehhf12c", "?": "eh12404", "!": "4444404", ".": "00000cc", ",": "0000c48", ":": "0cc0cc0", ";": "0cc0c48", "-": "000e000", "_": "000000v", "/": "1124 8gg".replace(" ", ""), "+": "044v440", "&": "cik8lid", "#": "aavavaa", "@": "eh1dlle", "'": "4480000", '"': "aaa0000", "(": "2488842", ")": "8422248", "%": "op248j3", "=": "00v0v00", "*": "04lel40", "<": "248g842", ">": "8421248", "♥": "0avve40",
  };
  // 7 by 10 with strokes two people thick, for the words that open and close the show
  const BIG = {
    S: ".#####.|#######|##...##|##.....|######.|.######|.....##|##...##|#######|.#####.", A: ".#####.|#######|##...##|##...##|##...##|#######|#######|##...##|##...##|##...##", K: "##...##|##..###|##.###.|#####..|####...|####...|#####..|##.###.|##..###|##...##", I: "##|##|##|##|##|##|##|##|##|##", B: "######.|#######|##...##|##...##|######.|######.|##...##|##...##|#######|######.",
    T: "######|######|..##..|..##..|..##..|..##..|..##..|..##..|..##..|..##..", Y: "##..##|##..##|##..##|##..##|######|.####.|..##..|..##..|..##..|..##..", 1: "..##|.###|####|..##|..##|..##|..##|..##|..##|..##", "!": "##|##|##|##|##|##|##|..|##|##",
    O: ".#####.|#######|##...##|##...##|##...##|##...##|##...##|##...##|#######|.#####.", 0: ".#####.|#######|##...##|##...##|##...##|##...##|##...##|##...##|#######|.#####.", 2: ".#####.|#######|##...##|.....##|....###|...###.|..###..|.###...|#######|#######", 3: ".#####.|#######|##...##|.....##|..####.|..####.|.....##|##...##|#######|.#####.", 4: "....###|...####|..##.##|.##..##|##...##|#######|#######|.....##|.....##|.....##", 5: "#######|#######|##.....|######.|#######|.....##|.....##|##...##|#######|.#####.", 6: ".#####.|#######|##...##|##.....|######.|#######|##...##|##...##|#######|.#####.",
  };
  const trim = (rows) => { let a = 9, b = 0; rows.forEach((r) => r.forEach((on, x) => { if (on) { a = Math.min(a, x); b = Math.max(b, x); } })); return rows.map((r) => r.slice(a, b + 1)); };
  const small = {}, big = {};
  for (const k in SMALL) small[k] = trim([...SMALL[k]].map((c) => [16, 8, 4, 2, 1].map((bit) => !!(parseInt(c, 32) & bit))));
  for (const k in small) { const wide = small[k][0].length > 3 ? (r) => r.flatMap((on, x) => (x === 0 || x === r.length - 1 ? [on, on] : [on])) : (r) => r; big[k] = small[k].flatMap((r, y) => (y % 3 === 0 ? [wide(r), wide(r)] : [wide(r)])); }
  for (const k in BIG) big[k] = BIG[k].split("|").map((r) => [...r].map((c) => c === "#"));

  const tidy = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/❤️?|💙|💛/gu, "♥").toUpperCase();
  const known = (text) => [...tidy(text)].every((c) => c === " " || c === "\n" || SMALL[c]);
  // One line as rows of dots
  function line(text, set) {
    const tall = set === big ? 10 : 7, rows = Array.from({ length: tall }, () => []); let first = true;
    for (const c of tidy(text)) { const g = set[c]; if (!g) { rows.forEach((r) => r.push(...Array(c === " " && !first ? (set === big ? 1 : 2) : 0).fill(false))); continue; } if (!first) rows.forEach((r) => r.push(false)); g.forEach((r, y) => rows[y].push(...r)); first = false; }
    return rows;
  }
  // Scripts the little font cannot spell are drawn by the browser and read back as dots
  function drawn(text, tall) {
    const { max } = Math;
    const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), k = 8, font = `600 ${tall * k * 0.8}px "Kohinoor Devanagari", "Nirmala UI", "Noto Sans Devanagari", sans-serif`; x.font = font; const w = Math.ceil(x.measureText(text).width / k) + 2; c.width = w * k; c.height = tall * k; x.font = font; x.textBaseline = "middle"; x.fillText(text, k, (tall * k) / 2 + k * 0.4);
    const d = x.getImageData(0, 0, c.width, c.height).data, rows = Array.from({ length: tall }, (_, r) => Array.from({ length: w }, (_, q) => { let s = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) s += d[((r * k + a) * c.width + q * k + b) * 4 + 3]; return s / (k * k) > 118; })), ink = rows.map((r) => r.some(Boolean)); return rows.slice(max(0, ink.indexOf(true)), ink.lastIndexOf(true) + 1 || 1);
  }
  // Break a message into lines of at most `width` dots
  function wrap(text, width) {
    const out = []; let now = ""; const fits = (s) => (line(s, small)[0].length <= width);
    for (const part of text.split("\n")) { for (let word of part.split(/\s+/).filter(Boolean)) { if (fits(now ? `${now} ${word}` : word)) { now = now ? `${now} ${word}` : word; continue; } if (now) out.push(now); while (!fits(word)) { let n = word.length; while (n > 1 && !fits(word.slice(0, n))) n--; out.push(word.slice(0, n)); word = word.slice(n); } now = word; } if (now) out.push(now); now = ""; }
    return out;
  }
  return { small, big, line, wrap, known, drawn, width: (t, bold = false) => line(t, bold ? big : small)[0].length };
})();

const Crowd = (() => {
  "use strict";
  const N = 1024, { STRIDE, mix, sat, smooth } = People, TAU = Math.PI * 2, { sin, abs, min, max, floor, hypot, atan2, exp } = Math;
  let seed = 20260924; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (list) => list[floor(rnd() * list.length)], floats = (n = N) => new Float32Array(n);

  /* ---------- places to stand ---------- */

  const W = 0.86, H = 0.98, D = 0.62;
  // `place` says in which column and row somebody stands; every stand has the same steps
  const seats = (cols, rows, place) => { const f = { cols, rows, x: floats(), y: floats(), z: floats(), col: new Int16Array(N), row: new Int16Array(N) }; for (let i = 0; i < N; i++) { const [c, r] = place(i % 64, i >> 6, i); f.col[i] = c; f.row[i] = r; f.x[i] = (c - (cols - 1) / 2) * W; f.y[i] = r * H; f.z[i] = -r * D; } return f; };
  const wide = seats(64, 16, (c, r) => [c, r]), tall = seats(32, 32, (c, r) => [c >> 1, r * 2 + (c & 1)]), ribbon = seats(128, 8, (c, r) => [c * 2 + (r >> 3), r & 7]);
  // Tall screens: forty across, so that a five-letter name still fits in bold letters. The last row is short and stands in the middle
  const slim = seats(40, 26, (c, r, i) => [(i % 40) + (i >= 1000 ? 8 : 0), floor(i / 40)]);

  /* ---------- who they are ---------- */

  const who = { skin: floats(), shirt: floats(), hair: floats(), bits: floats(), size: floats(), phase: floats(), lag: floats(), style: new Uint8Array(N) }, order = [];
  for (let i = 0; i < N; i++) {
    const r = rnd(), s = r < 0.27 ? 0 : r < 0.42 ? 1 : r < 0.63 ? 2 : r < 0.73 ? 3 : r < 0.81 ? 4 : r < 0.86 ? 5 : r < 0.93 ? 6 : r < 0.97 ? 7 : 8, cloth = s >= 5 && s <= 7, man = s < 2 || s === 5 || s === 7 || s === 8 || (s === 4 && rnd() < 0.5), old = rnd() < 0.09;
    who.style[i] = s; who.skin[i] = pick([0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6, 7]); who.shirt[i] = floor(rnd() * People.SHIRTS.length); who.hair[i] = cloth ? 6 + floor(rnd() * 6) : old ? 4 : pick([0, 0, 1, 1, 2, 3, 3, 5]);
    let bits = 0; if (man && rnd() < (s === 5 ? 0.9 : 0.34)) bits |= 1; else if (man && rnd() < 0.16) bits |= 8; if (rnd() < 0.21) bits |= 2; if (!man && s !== 6 && rnd() < 0.24) bits |= 4; bits |= (s === 6 ? 4 : s === 5 ? 5 : pick([0, 0, 0, 1, 2, 3])) << 4;
    who.bits[i] = bits; who.size[i] = 0.95 + rnd() * 0.12; who.phase[i] = rnd() * TAU; who.lag[i] = rnd();
  }
  const jx = floats().map(() => (rnd() - 0.5) * 0.12), jz = floats().map(() => (rnd() - 0.5) * 0.1);
  for (let s = 0; s <= 8; s++) { const list = []; for (let i = 0; i < N; i++) if (who.style[i] === s) list.push(i); order.push(list); }

  /* ---------- what they are doing ---------- */

  const now = { x: floats(), y: floats(), z: floats(), lift: floats(), glow: floats(), r: floats(), g: floats(), b: floats(), nat: floats(), wave: floats(), cheer: floats(), mood: floats().fill(0.5), yaw: floats(), pit: floats(), hop: floats(), seat: floats().fill(1), talk: floats(), light: floats() };
  const vel = { lift: floats(), hop: floats() }, tile = floats();
  const goal = { lift: floats(), glow: floats(), r: floats(), g: floats(), b: floats(), tile: floats() }, next = { lift: floats(), glow: floats(), r: floats(), g: floats(), b: floats(), tile: floats(), at: floats().fill(Infinity) };
  const until = { cheer: floats(), wave: floats(), glum: floats(), glad: floats() }, poke = { at: floats().fill(Infinity), k: floats() };
  const screen = { x: floats(), y: floats(), s: floats() };
  const S = { a: wide, b: wide, w: 0, t: 0, nat: 0, focus: [0, 1, 12], talker: -1, pointer: { x: -1e4, y: -1e4, on: false, r: 130 }, edge: -1e4, turn: 0, fade: [99, 100], calm: false, look: null };

  const form = () => (S.w < 0.5 ? S.a : S.b);
  const phone = (i, lift, glow, c, icon = 0, wait = 0) => { next.lift[i] = lift; next.glow[i] = glow; next.r[i] = c[0]; next.g[i] = c[1]; next.b[i] = c[2]; next.tile[i] = icon; next.at[i] = S.t + wait; };

  // Repaint every phone. `fn(i, col, row)` returns [colour, glow, icon] for a raised phone, or nothing.
  function paint(fn, { from = "left", speed = 70, dim = null, jitter = 0.16 } = {}) {
    const f = form();
    for (let i = 0; i < N; i++) {
      const c = f.col[i], r = f.row[i], v = fn(i, c, r), d = S.calm || from === "none" ? 0 : from === "left" ? c : from === "right" ? f.cols - c : from === "up" ? r * 2.2 : hypot(c - from[0], r - from[1]);
      const wait = S.calm || from === "none" ? 0 : d / speed + who.lag[i] * jitter; if (v) phone(i, 1, v[1] ?? 1, v[0], v[2] ?? 0, wait); else phone(i, 0, 0, dim || [1, 1, 1], 0, wait);
    }
  }
  // Which people make up this text? A set of (col, row) of the current formation.
  function spell(text, { big = false, cx, cy, gap = 1 } = {}) {
    const f = form(), set = big ? Pixels.big : Pixels.small, lines = (Array.isArray(text) ? text : [text]).map((t) => (typeof t === "string" ? Pixels.line(t, set) : t)), h = lines.reduce((n, l) => n + l.length + gap, -gap), on = new Uint8Array(f.cols * f.rows);
    let top = Math.round((cy ?? (f.rows - 1) / 2) + (h - 1) / 2); const mid = cx ?? (f.cols - 1) / 2;
    for (const l of lines) { const left = Math.round(mid - (l[0].length - 1) / 2); l.forEach((r, y) => r.forEach((v, x) => { const c = left + x, q = top - y; if (v && c >= 0 && c < f.cols && q >= 0 && q < f.rows) on[q * f.cols + c] = 1; })); top -= l.length + gap; }
    return { on, has: (c, r) => on[r * f.cols + c] === 1 };
  }
  const show = (text, colour, opts = {}) => { const s = spell(text, opts); paint((i, c, r) => (s.has(c, r) ? [colour, 1, opts.icon || 0] : null), opts); return s; };

  const cheer = (secs = 2.4, from = null) => { for (let i = 0; i < N; i++) { const d = from ? hypot(now.x[i] - from[0], now.y[i] - from[1]) / 26 : 0; until.cheer[i] = S.t + secs * (0.6 + who.lag[i] * 0.7) + d; until.glad[i] = until.cheer[i] + 1.5; if (S.calm) until.cheer[i] = 0; } };
  // A push at a point on screen that travels outwards through the crowd
  function push(px, py, reach = 9, k = 1) { for (let i = 0; i < N; i++) { const s = screen.s[i] || 30, d = hypot(screen.x[i] - px, screen.y[i] - py) / s; if (d < reach) { poke.at[i] = S.t + d / 15 + who.lag[i] * 0.05; poke.k[i] = k * (1 - d / reach); } } }
  const nearest = (px, py, reach = 1.1) => { let best = -1, bd = 1e9; for (let i = 0; i < N; i++) { const d = hypot(screen.x[i] - px, screen.y[i] - py) / (screen.s[i] || 1); if (d < bd && d < reach) { bd = d; best = i; } } return best; };

  /* ---------- one moment ---------- */

  let turned = -1; const folk = new Float32Array(N * STRIDE), runs = Array.from({ length: 9 }, () => [0, 0]);
  function step(dt, t, cam, view) {
    S.t = t; const { a, b, w, pointer: P } = S, same = a === b, k1 = 1 - exp(-dt * 9), k2 = 1 - exp(-dt * 14), k3 = 1 - exp(-dt * 5), quick = S.calm ? 1 : 0, fresh = S.turn !== turned; turned = S.turn;
    const ahead = 3 * sat(1 - S.edge / (view.h * 0.3));                                             // near the top it runs ahead, for those whose heads are above the picture
    for (let i = 0; i < N; i++) {
      if (t >= next.at[i]) { goal.lift[i] = next.lift[i]; goal.glow[i] = next.glow[i]; goal.r[i] = next.r[i]; goal.g[i] = next.g[i]; goal.b[i] = next.b[i]; goal.tile[i] = next.tile[i]; next.at[i] = Infinity; }
      if (t >= poke.at[i]) { const k = poke.k[i]; poke.at[i] = Infinity; if (!S.calm) vel.hop[i] += 2.6 * k; now.glow[i] = max(now.glow[i], k * 0.8); until.glad[i] = t + 1 + k; if (k > 0.55) until.wave[i] = t + 0.9 + who.lag[i]; }
      // where they stand
      let x = b.x[i], y = b.y[i], z = b.z[i], seat = 1;
      if (!same) { const e = smooth(0, 1, sat(w * 1.6 - who.lag[i] * 0.35 - abs(a.x[i]) * 0.006)), dx = b.x[i] - a.x[i], dy = b.y[i] - a.y[i], far = min(1, hypot(dx, dy) / 3), up = sin(e * Math.PI) * far; x = a.x[i] + dx * e; y = a.y[i] + dy * e + (S.calm ? 0 : up * 1.5); z = a.z[i] + (b.z[i] - a.z[i]) * e + up * 1.2; seat = 1 - min(1, up * 2.4); }
      vel.hop[i] -= 13 * dt; now.hop[i] += vel.hop[i] * dt; if (now.hop[i] <= 0) { now.hop[i] = 0; vel.hop[i] = 0; const c = now.cheer[i]; if (c > 0.5 && !S.calm && rnd() < dt * 7) vel.hop[i] = 1.7 + who.lag[i] * 1.2; }
      now.x[i] = x + jx[i]; now.y[i] = y + now.hop[i]; now.z[i] = z + jz[i]; now.seat[i] = seat;
      const [sx, sy, ss] = cam.project(now.x[i], now.y[i] + 1.3, now.z[i]); screen.x[i] = sx; screen.y[i] = sy; screen.s[i] = ss;
      // the colour of the next part rises through the crowd, and whoever it reaches jumps up: a stadium wave
      const lit = sat((sy + ss * ahead - S.edge) / (ss * 0.7) + 0.5); if (fresh) now.light[i] = lit; else { if (now.light[i] < 0.5 !== lit < 0.5 && !S.calm) { vel.hop[i] += 1.7 + who.lag[i]; until.cheer[i] = max(until.cheer[i], t + 0.34 + who.lag[i] * 0.2); } now.light[i] = lit; }
      // how close the pointer is, and what that does to them
      const px = P.x - sx, py = P.y - sy, d = P.on ? hypot(px, py) / max(P.r, ss * 1.6) : 9, near = d < 1 ? 1 - d * d : 0;
      const shy = near > 0.25 && goal.lift[i] > 0.5 && P.peek !== false ? 1 : 0, cheering = until.cheer[i] > t && goal.lift[i] < 0.5 ? 1 : 0, waving = until.wave[i] > t || (near > 0.62 && who.lag[i] > 0.45 && !cheering) ? 1 : 0;
      const lg = goal.lift[i] * (1 - shy * 0.92), v = ((lg - now.lift[i]) * 150 - vel.lift[i] * 17) * dt; vel.lift[i] += v; now.lift[i] += vel.lift[i] * dt; if (quick) { now.lift[i] = goal.lift[i]; vel.lift[i] = 0; }
      now.glow[i] += (goal.glow[i] - now.glow[i]) * k2; now.r[i] += (goal.r[i] - now.r[i]) * k2; now.g[i] += (goal.g[i] - now.g[i]) * k2; now.b[i] += (goal.b[i] - now.b[i]) * k2; tile[i] = goal.tile[i];
      now.nat[i] += (max(S.nat, near > 0.05 ? min(1, near * 2.2) : 0, S.talker === i ? 1 : 0) - now.nat[i]) * k3;
      now.wave[i] += (waving - now.wave[i]) * k1; now.cheer[i] += (cheering - now.cheer[i]) * k1;
      now.mood[i] += ((until.glum[i] > t ? -0.9 : cheering || waving || near > 0.3 || until.glad[i] > t ? 1 : 0.35) - now.mood[i]) * k1; now.talk[i] += ((S.talker === i ? 1 : cheering ? 0.9 : 0) - now.talk[i]) * k1;
      let yaw, pit; if (near > 0) { yaw = max(-1, min(1, px / (ss * 2.6))) * 0.95; pit = max(-0.6, min(0.55, (P.y - sy) / (ss * 3))) * 0.8; } else if (S.look) { [yaw, pit] = S.look(i); } else { const g = sin(t * 0.23 + who.phase[i] * 9); yaw = atan2(S.focus[0] - now.x[i], S.focus[2] - now.z[i]) * 0.85 + (g > 0.86 ? 0.5 * (who.lag[i] - 0.5) * 2 : 0); pit = atan2(now.y[i] - S.focus[1], hypot(S.focus[2] - now.z[i], S.focus[0] - now.x[i])) * 0.6; }
      now.yaw[i] += (yaw - now.yaw[i]) * k1; now.pit[i] += (pit - now.pit[i]) * k1;
    }
    // Only the people in the picture are sent to the graphics card, sorted by hairstyle
    let n = 0; const m = 60;
    for (let s = 0; s < 9; s++) {
      runs[s][0] = n;
      for (const i of order[s]) {
        const ss = screen.s[i], mx = m + ss * 1.2; if (screen.x[i] < -mx || screen.x[i] > view.w + mx || screen.y[i] < -mx - ss || screen.y[i] > view.h + mx + ss) continue;
        const o = n++ * STRIDE, f = S.w < 0.5 ? a : b;
        folk[o] = now.x[i]; folk[o + 1] = now.y[i]; folk[o + 2] = now.z[i]; folk[o + 3] = now.yaw[i] * 0.25; folk[o + 4] = now.lift[i]; folk[o + 5] = now.glow[i]; folk[o + 6] = now.nat[i]; folk[o + 7] = now.wave[i];
        folk[o + 8] = now.r[i]; folk[o + 9] = now.g[i]; folk[o + 10] = now.b[i]; folk[o + 11] = tile[i]; folk[o + 12] = now.yaw[i] * 0.75; folk[o + 13] = now.pit[i]; folk[o + 14] = now.mood[i]; folk[o + 15] = now.cheer[i];
        folk[o + 16] = who.skin[i]; folk[o + 17] = who.shirt[i]; folk[o + 18] = who.hair[i]; folk[o + 19] = who.bits[i]; folk[o + 20] = 0; folk[o + 21] = smooth(S.fade[0], S.fade[1], screen.y[i]); folk[o + 22] = now.light[i]; folk[o + 23] = f.row[i] === 0 && now.seat[i] > 0.98 ? 2 : now.seat[i];
        folk[o + 24] = who.phase[i]; folk[o + 25] = who.size[i]; folk[o + 26] = 0; folk[o + 27] = now.talk[i];
      }
      runs[s][1] = n - runs[s][0];
    }
    return n;
  }

  // Where a person's phone is, for requests to leave from and answers to come back to
  const hand = (i) => [now.x[i], now.y[i] + mix(0.8, 1.25, now.lift[i]), now.z[i] + 0.5];

  return { N, S, W, H, D, forms: { wide, tall, slim, ribbon }, who, now, until, screen, folk, runs, form, phone, paint, spell, show, cheer, push, nearest, step, hand };
})();
