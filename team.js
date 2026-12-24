/* team.js
   Who the four agents are and how they work. They have a big seat in the opening, a small one
   on the order bar and one on the big name at the end. A job is handed out with give(); an
   agent does its jobs one after the other, and the four of them work side by side. What the
   visitor asks for goes first.

   The fifth is not an agent but the person whose page this is: a hand (`me`). It rests beside
   its own name and has the last word: a coloured part goes out when the hand has pressed it.

   Every .part of the page starts as the raw response of an API. assemble() turns it into the
   page: the agents pick up each line where it stands in the response and carry it to its
   place, growing on the way. What they carry is the real text of the page, not a copy. */
const Team = (() => {
  "use strict";
  const { $, $$, node, text } = Page, { min, max, abs, sin, cos, exp, hypot, atan2, sqrt, PI } = Math;
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)"), desk = $("#desk"), bar = $("#order"), hero = $("#top"), tags = $("#tags");
  const SMALL = 17, LEAN = 0.52, INK = [0.08, 0.09, 0.115], PALE = [0.965, 0.97, 0.95], GREEN = [0.76, 0.95, 0.42], clamp = (v, a = 0, b = 1) => max(a, min(b, v)), wait = (ms) => new Promise((r) => setTimeout(r, still.matches ? 0 : ms)), angle = (d) => ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  const soft = (p) => p * p * (3 - 2 * p), land = (p) => 1 - (1 - p) ** 3, settle = (p) => 1 - (1 - p) ** 3 * (1 - 2.1 * p), P = { x: innerWidth / 2, y: innerHeight / 2, on: false, idle: 99 };
  const colour = (name) => { const c = getComputedStyle(root).getPropertyValue(name).trim(); return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); };

  /* ---------- the four ---------- */

  const list = $$(".seat").map((seat, i) => {
    const id = seat.dataset.agent, name = text($("b", seat)), tag = node("span", { className: `tag tag--${id}` }, node("b", { textContent: name }), node("i")); tags.append(tag);
    return { id, i, name, seat, tag, col: colour(`--${id}`), eye: INK, x: innerWidth * (0.6 + i * 0.1), y: -80 - i * 60, s: SMALL, rz: LEAN, rx: 0, ry: 0, vx: 0, vy: 0, hop: 0, grip: 0, blink: 2 + i * 1.7, load: 0, jobs: [], working: false, act: null, talk: 0, bend: [0.05, 0.16, -0.3, 0.1][i], home: false };
  });
  const by = Object.fromEntries(list.map((a) => [a.id, a]));
  const sign = $(".bar__name"), me = { ...list[0], id: "me", i: 4, name: Page.me.call, hand: true, seat: null, x: innerWidth * 0.3, y: 34, s: 12, aim: null, jobs: [], bend: -0.18 };
  me.tag = node("span", { className: "tag tag--me" }, node("b", { textContent: me.name }), node("i")); tags.append(me.tag); by.me = me; const all = [...list, me];
  // Jobs wait in line. What the visitor asked for (`first`) goes ahead of building the page
  const give = (who, job, first = false) => new Promise((done) => { const a = by[who] || who, at = first ? a.jobs.findIndex((j) => !j.first) : -1; a.load++; a.jobs.splice(at < 0 ? a.jobs.length : at, 0, { job, done, first }); if (!a.working) work(a); });
  async function work(a) { a.working = true; await null; while (a.jobs.length) { const { job, done } = a.jobs.shift(); try { await job(a); } catch (e) { console.error(e); } a.load--; done(); } a.working = false; }
  const free = (...ids) => (ids.length ? ids.map((i) => by[i]) : list).slice().sort((a, b) => a.load - b.load)[0];
  const say = (a, words, ms = 2400) => { a = by[a] || a; $("i", a.tag).textContent = words; a.talk = clock + ms / 1000; };

  /* ---------- moving ---------- */

  let clock = 0, tweens = [], hurry = 1;
  const tween = (ms, fn) => new Promise((done) => { if (still.matches || document.hidden) { fn(1); done(); } else tweens.push({ t: 0, ms, fn, done }); });
  // Where the middle of a small arrow is when its tip is at x, y
  const tip = (x, y) => [x + sin(LEAN) * Arrows.TIP * SMALL, y + cos(LEAN) * Arrows.TIP * SMALL];
  // The same for the hand and the end of its finger, however it is turned
  const point = (a) => { const [u, v] = Arrows.FINGER, c = cos(a.rz), d = sin(a.rz); return [(c * u - d * v) * a.s, -(d * u + c * v) * a.s]; }, touch = (x, y, a = me) => { const [u, v] = point(a); return [x - u, y - v]; };
  // Fly to a place that may be moving, in a curve that is this agent's own
  function fly(a, to, ms = 320) {
    const x0 = a.x, y0 = a.y; let far = 0; { const [x, y] = to(); far = hypot(x - x0, y - y0); } ms = clamp(ms * (0.55 + far / 900), 120, 900) / hurry;
    return tween(ms, (p) => { const [x, y] = to(), e = soft(p), b = sin(p * PI) * a.bend; a.act = clock; a.x = x0 + (x - x0) * e - (y - y0) * b; a.y = y0 + (y - y0) * e + (x - x0) * b; });
  }
  const stay = (a, at, ms) => tween(ms / hurry, () => { a.act = clock; [a.x, a.y] = at(); });
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }, seen = (el, m = 0) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > -m && r.top < innerHeight + m; };

  // Take an element from (dx, dy), where it is k times as large, to where it belongs
  async function carry(a, el, { dx, dy, k = 1, ms = 430, start, unit = 1 }) {
    const b = box(el), put = (e) => { el.style.transform = `translate(${dx / unit * (1 - e)}px, ${dy / unit * (1 - e)}px) scale(${k + (1 - k) * e})`; }, at = (e) => tip(b.x - scrollX + dx * (1 - e) + min(10, b.w * 0.1), b.y - scrollY + dy * (1 - e) + min(14, b.h * k * 0.5 + b.h * (1 - k) * 0.4 * e));
    el.style.transformOrigin = "0 0"; if (seen(el, 400) || start) await fly(a, () => at(0), 240); a.grip = 1; start?.(); put(0); el.classList.add("is-held"); el.style.setProperty("--hand", `var(--${a.id})`);
    if (seen(el, 500)) await tween((ms + min(260, hypot(dx, dy) * 0.25)) / hurry, (p) => { const e = settle(p); put(e); a.act = clock; [a.x, a.y] = at(e); });
    el.style.transform = el.style.transformOrigin = ""; el.classList.remove("is-held"); a.grip = 0; a.hop = 1;
  }
  // Something a visitor dragged away comes back
  const lost = new Map(); let scolded = 0; const TALK = ["That goes here.", "I had just put that down.", "Third time. I am writing this down.", "Fine. I have all day.", "You would make a good tester."];
  async function mend(el) {
    const [dx, dy, unit] = lost.get(el) || []; if (dx == null) return; const a = free("builder", "painter", "planner"); el.dataset.back = "1"; if (el.dataset.key === "name") say(me, "Careful, that’s my name."); else say(a, TALK[min(scolded++, TALK.length - 1)]);
    await give(a, () => { const [x, y, u] = lost.get(el) || [0, 0, 1]; lost.delete(el); if (x || y) { el.style.transform = ""; return carry(a, el, { dx: x, dy: y, unit: u, ms: 520 }); } }, true); delete el.dataset.back;
  }

  /* ---------- the raw response and the page ---------- */

  const parts = [], q = (s) => JSON.stringify(s), esc = (s) => s.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;"));
  const value = (el) => (el.dataset.value ? el.dataset.value : el.matches("ul, ol") ? [...el.children].map((e) => text(e)) : el.matches(".built") ? (el.children.length ? [...el.children].map((e) => text(e)) : text(el).split(/\s*,\s*/)) : el.matches("a") ? el.getAttribute("href") : text(el));
  function prepare(el, { url = el.dataset.get } = {}) {
    const inside = $(".part__in", el), rows = $$("[data-key]", el).filter((e) => !e.closest(".needs-js[hidden]")), raw = node("div", { className: "raw" }), data = {}; raw.setAttribute("aria-hidden", "true");
    const add = (html, row = null) => { const e = node("span", { innerHTML: html }); raw.append(e); if (row) (row.lines ||= []).push(e); return e; };
    const part = { el, rows: rows.map((e) => ({ el: e })), raw, url, state: "raw", data }; add("{");
    for (const row of part.rows) { const k = row.el.dataset.key, v = row.el.json ?? (row.el.matches(".art, form, pre, #sorts, #used") ? null : value(row.el)); if (v == null) { add(`  <b>${q(k)}</b>: <i>…</i>,`, row); continue; } data[k] = v; if (v && typeof v === "object" && !Array.isArray(v)) { add(`  <b>${q(k)}</b>: {`, row); for (const n in v) add(`    ${q(n)}: ${esc(q(v[n]))},`, row); add("  },", row); } else if (Array.isArray(v) && !row.el.matches(".built, #toolboxes, .hero__try")) { add(`  <b>${q(k)}</b>: [`, row); v.forEach((s) => add(`    ${esc(q(s)).replace(/","/g, '", "')},`, row)); add("  ],", row); } else add(`  <b>${q(k)}</b>: ${esc(q(v).replace(/","/g, '", "'))},`, row); }
    add("}"); inside.prepend(raw); part.rows.forEach((r) => r.el.setAttribute("data-row", "")); el.classList.add("is-raw"); parts.push(part); return part;
  }
  const finish = (part) => { part.state = "page"; part.el.classList.remove("is-raw", "is-busy"); part.el.classList.add("is-page"); for (const r of part.rows) r.el.style.opacity = r.el.style.transform = ""; part.done?.(); };
  function unmake(part) { part.state = "raw"; part.el.classList.remove("is-page", "is-busy"); part.el.classList.add("is-raw"); for (const r of part.rows) for (const l of r.lines) l.style.opacity = ""; }

  async function assemble(part) {
    if (part.state !== "raw") return; part.state = "busy"; part.el.classList.add("is-busy"); if (still.matches || !seen(part.el)) return finish(part);
    const crew = [by.builder, by.planner], jobs = [];
    // From the bottom up, so nothing lands on a line that is still waiting
    for (const row of part.rows.slice().reverse()) {
      const el = row.el; if (el.matches(".art")) { jobs.push(give("painter", () => (part.state === "busy" && seen(el) ? paint(el, row) : show(el, row)))); continue; }
      const a = part.crew ? by[part.crew[jobs.length % part.crew.length]] : crew[jobs.length % 2];
      jobs.push(give(a, async () => {
        if (part.state !== "busy" || !seen(part.el)) return show(el, row); const line = row.lines[0].getBoundingClientRect(), to = el.getBoundingClientRect(); if (!to.width) return show(el, row);
        const k = clamp(13 / parseFloat(getComputedStyle(el).fontSize), 0.1, 1); await carry(a, el, { dx: line.left + 14 - to.left, dy: line.top - to.top, k, start: () => show(el, row) });
      }));
    }
    const all_ = Promise.all(jobs), out = part.stamp?.(all_); await all_; if (part.state !== "busy") return;
    await out; if (part.state === "busy") finish(part);
  }
  const show = (el, row) => { el.style.opacity = 1; for (const l of row.lines) l.style.opacity = 0; };

  // Painter pours the background, then draws with its own tip: along every outline, and the colour goes in
  async function paint(el, row) {
    const a = by.painter, svg = $("svg", el), shapes = $$(".shape", svg), each = 1500 / shapes.length; shapes.forEach((g) => g.classList.add("is-blank")); el.classList.add("is-dry"); show(el, row);
    await fly(a, () => { const r = el.getBoundingClientRect(); return tip(r.left + r.width * 0.5, r.top + r.height * 0.5); }, 300); a.hop = 1; el.classList.remove("is-dry"); if (!a.jobs.some((j) => j.first)) await wait(220);
    for (const g of shapes) {
      const path = g.firstChild, len = path.getTotalLength(), m = path.getScreenCTM(), y0 = scrollY, on = (p) => { const c = path.getPointAtLength(len * p); return tip(m.a * c.x + m.e, m.d * c.y + m.f + y0 - scrollY); };
      if (!seen(el) || a.jobs.some((j) => j.first)) { g.classList.remove("is-blank"); continue; } // out of sight, or the visitor is waiting
      await fly(a, () => on(0), 90); g.classList.remove("is-blank"); g.classList.add("is-drawing"); path.style.strokeDasharray = len; a.grip = 1; await tween(max(70, each * (0.4 + min(1.2, len / 900))) / hurry, (p) => { path.style.strokeDashoffset = len * (1 - p); a.act = clock; [a.x, a.y] = on(p); }); path.style.strokeDasharray = path.style.strokeDashoffset = ""; g.classList.remove("is-drawing"); a.grip = 0;
    }
  }

  /* ---------- where they rest ---------- */

  let dark = false; const range = new Range(), lastLine = (el) => { range.selectNodeContents(el); const l = range.getClientRects(); return l[l.length - 1] || el.getBoundingClientRect(); };
  const seatOpen = () => hero && !hero.hidden && hero.getBoundingClientRect().bottom > innerHeight * 0.52;
  // The hand points at the end of a headline it has pressed, if there is room, or else at the name in the bar
  const left = (el) => min(...[el, ...el.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => r.left));
  const spots = [[$("#top h1 > *"), () => (innerWidth > 900 ? left(by.planner.seat) - 8 : innerWidth - 18)], [$("#contact h2"), () => innerWidth - 40, true]].filter(([el]) => el), grab = $("#hand");
  const away = (el) => !!el && (el.classList.contains("is-dragged") || lost.has(el) || !!el.dataset.back);
  function place() {
    for (const spot of spots) {
      const [el, right, tight] = spot, box = el.parentElement.getBoundingClientRect(); if (el.closest(".is-raw, .is-busy, [hidden]")) continue;
      // somebody has dragged the headline away: wait where it was
      if (away(el) || away(el.nextElementSibling)) { const l = spot.last; if (l && box.top + l.dy > 40 && box.top + l.dy < innerHeight - 70) return { ...l, x: box.left + l.dx, y: box.top + l.dy }; continue; }
      const r = lastLine(el), next = el.nextElementSibling?.matches("h1 > *") ? lastLine(el.nextElementSibling).right : 0, x = max(r.right, next), s = min(r.height * 0.68, (right() - x) / 2.45, 100);
      if (r.width && s > 24 && r.top > 40 && r.bottom < innerHeight - 70) { const at = { x: x + s * 0.14, y: r.top + r.height * (tight && innerWidth < 900 ? 0.5 : 0.58), s, big: true, el, base: tight && innerWidth < 900 ? 1.32 : 1.02 }; spot.last = { ...at, dx: at.x - box.left, dy: at.y - box.top }; return at; }
    }
    const r = lastLine(sign); return { x: r.right + 7, y: r.top + r.height * 0.46, s: 14.5, big: false, base: 1.2 };
  }
  // At the end of the page the four stand on the big name. It is drawn once, small, to see how high every letter reaches
  const end = $("#sign"); let sky = null;
  function letters() {
    const r = end.getBoundingClientRect(), css = getComputedStyle(end), size = parseFloat(css.fontSize), key = `${Math.round(r.width)} ${size} ${document.fonts?.status}`; if (sky?.key === key) return sky;
    const k = 0.25, pad = size * 0.5, c = node("canvas", { width: Math.ceil(r.width * k) || 1, height: Math.ceil((r.height + 2 * pad) * k) || 1 }), g = c.getContext("2d", { willReadFrequently: true }), word = end.firstChild; g.scale(k, k); g.font = `${css.fontWeight} ${size}px ${css.fontFamily}`; const up = g.measureText("x").fontBoundingBoxAscent;
    let from = Infinity, to = 0; for (let i = 0; i < word.length; i++) { range.setStart(word, i); range.setEnd(word, i + 1); const q = range.getBoundingClientRect(); if (!word.data[i].trim() || !q.width) continue; g.fillText(word.data[i], q.left - r.left, q.top - r.top + pad + up); from = min(from, q.left - r.left); to = max(to, q.right - r.left); }
    const px = g.getImageData(0, 0, c.width, c.height).data, top = Array.from({ length: c.width }, (_, x) => { let y = 0; while (y < c.height && px[(y * c.width + x) * 4 + 3] < 90) y++; return y / k - pad; }), s = clamp(size * 0.17, SMALL, 42);
    // near its share of the name each one looks for the flattest place to stand
    const feet = list.map((_, i) => { const want = from + (to - from) * [0.1, 0.36, 0.64, 0.9][i]; let best = null; for (let x = want - size * 0.3; x <= want + size * 0.3; x += 1 / k) { const under = top.slice(max(0, Math.round((x - s * 0.55) * k)), Math.round((x + s * 0.55) * k)); const high = min(...under); if (!under.length || high > r.height * 0.8) continue; const cost = max(...under) - high + abs(x - want) * 0.25; if (!best || cost < best.cost) best = { cost, x, y: high }; } return best || { x: want, y: 0 }; });
    return (sky = { key, feet, s });
  }

  /* ---------- one frame ---------- */

  function step(dt) {
    clock += dt; const live = tweens; tweens = []; hurry = 1 + max(0, list.reduce((n, a) => n + a.load, 0) - 9) * 0.12;
    for (const w of live) { w.t += dt * 1000; const p = min(1, w.t / w.ms); w.fn(p); if (p < 1) tweens.push(w); else w.done(); }
    const b = bar.getBoundingClientRect(), typing = document.activeElement?.id === "ask", seats = seatOpen(), last = !seats && end ? end.getBoundingClientRect() : null, ends = last && last.top < b.top - 56 && last.bottom > 90; P.idle += dt;
    for (const a of all) {
      const busy = a.act === clock || a.load > 0, x0 = a.x, y0 = a.y; let size = a.hand ? (innerWidth < 700 ? 30 : 42) : SMALL, aim = a.aim ?? (a.hand ? 0.45 : LEAN), seat = false;
      if (!busy) {
        // at rest they watch the visitor, or the order being typed
        const look = typing && !a.hand ? [b.left + 150, b.top + 28] : P.on && P.idle < 6 ? [P.x, P.y] : null, turn = look ? -atan2(look[0] - a.x, a.y - look[1]) : null, float = still.matches ? 0 : sin(clock * 1.1 + a.i * 1.9); let tx, ty;
        if (a.hand) { const p = place(), { base } = p; seat = p.big; a.flat = seat && base > 1.2; size = p.s; aim = base + (seat && turn != null ? clamp(angle(turn - base), -0.2, 0.2) : 0); [tx, ty] = touch(p.x + (1 + float) * size * 0.04, p.y); handle(p); }
        else if (seats) { const r = a.seat.getBoundingClientRect(); seat = true; tx = r.left + r.width / 2; ty = r.top + r.width * 0.5; size = r.width * 0.5; ty += float * size * 0.035; aim = turn ?? [0.62, 0.34, -0.42, 0.12][a.i] + (still.matches ? 0 : sin(clock * 0.7 + a.i * 2) * 0.07); }
        else if (ends) { const { feet, s } = letters(), f = feet[a.i]; size = s; tx = last.left + f.x; ty = last.top + f.y - s * 0.74; aim = turn == null ? 0 : clamp(turn, -0.3, 0.3); if (!still.matches && !a.hop && Math.random() < dt * 0.16) a.hop = 1; }
        else { tx = b.right - 34 - (3 - a.i) * 37; ty = b.top - 15 + (still.matches ? 0 : sin(clock * 1.6 + a.i * 1.3) * 1.6); if (typing) aim = 1.15; else if (look) aim = LEAN + clamp((a.x - look[0]) / 900, -0.35, 0.35); }
        const k = still.matches ? 1 : 1 - exp(-dt * (a.near ? 60 : 6.5)); a.x += (tx - a.x) * k; a.y += (ty - a.y) * k; a.near = !seat && hypot(tx - a.x, ty - a.y) < 14;
      }
      a.home = seat; const k = 1 - exp(-dt * 9), quick = still.matches && !busy ? 1 : k; a.s += (size - a.s) * quick; const vx = (a.x - x0) / dt, vy = (a.y - y0) / dt, calm = still.matches ? 0 : 1; a.vx += (vx - a.vx) * k; a.vy += (vy - a.vy) * k;
      a.rz += angle(aim + clamp(a.vx * 0.0003, -0.4, 0.4) * calm * (a.hand ? 0.5 : 1) - a.rz) * (quick === 1 ? 1 : 1 - exp(-dt * (seat ? 4.2 : 12))); const big = clamp((a.s - 30) / 60);
      const px = P.on ? clamp((P.x - a.x) / 600, -1, 1) : 0, py = P.on ? clamp((P.y - a.y) / 500, -1, 1) : 0; a.ry += ((clamp(a.vx * 0.0011, -0.8, 0.8) + big * (px * 0.42 + sin(clock * 0.8 + a.i) * 0.12)) * calm - a.ry) * k; a.rx += ((clamp(a.vy * 0.0009, -0.7, 0.7) + big * (py * 0.3 + 0.16)) * calm - a.rx) * k;
      a.hop = max(0, a.hop - dt * 3.4); a.blink -= dt; if (a.blink < -0.13) a.blink = 1.6 + Math.random() * 4; a.px = px; a.py = py;
      a.lift = (a.lift || 0) + ((busy || seat ? 0 : 1) - (a.lift || 0)) * k; const talking = a.talk > clock, on = a.x > 0 && a.x < innerWidth && a.y > -10 && a.y < innerHeight && (talking || (!seat && a.act === clock)); a.tag.classList.toggle("is-on", on); a.tag.classList.toggle("is-talking", talking); if (on) { const [u, v] = a.hand ? (seat && a.flat ? [0, -a.s * 0.62 - 34] : [-a.s * (seat ? 0.75 : 0.1), a.s * (seat ? 0.92 : 1.05) + 6]) : seat ? [a.s * 0.75, -a.s * 0.95] : [15 - 25 * a.lift, 14 - 58 * a.lift]; a.tag.style.transform = `translate(${clamp(a.x + u, 6, innerWidth - a.tag.offsetWidth - 6).toFixed(1)}px, ${clamp(a.y + v, 6, innerHeight - 40).toFixed(1)}px)`; }
    }
  }
  // The hand in the opening can be pressed: a real button lies where it is drawn
  let where = ""; function handle(p) { if (!grab) return; const on = p.big && p.el === spots[0][0]; if (grab.hidden === on) grab.hidden = !on; if (!on) return; const h = hero.getBoundingClientRect(), now = [p.x - h.left, p.y - h.top - p.s * 0.35, p.s * 2.2, p.s * 1.6].map((v) => `${Math.round(v)}px`); if (now.join() !== where) { where = now.join(); [grab.style.left, grab.style.top, grab.style.width, grab.style.height] = now; } }
  // `under` says that somebody sits in the opening, below the order bar
  const items = () => all.map((a) => {
    const j = still.matches ? 0 : sin(a.hop * PI) * a.hop, g = a.grip * 0.08, big = clamp((a.s - 30) / 60), night = a.id === "reviewer" && dark && !a.home, base = { under: a.home, z: 400 + a.s * 2 - a.i, rx: a.rx, ry: a.ry, rz: a.rz, shade: 0.12 + big * 0.12 };
    // the hand does not jump, it presses
    if (a.hand) return { ...base, x: a.x - sin(a.rz) * j * a.s * 0.3, y: a.y - cos(a.rz) * j * a.s * 0.3, s: a.s, hand: true, col: PALE, cuff: !a.home && root.dataset.tone === "dark" ? GREEN : INK, eye: [-1, 0, 0], rim: a.s < 40 && root.dataset.tone !== "dark" ? clamp((40 - a.s) / 20) * 1.15 : 0, lift: 0.55 - j * 0.35 };
    return { ...base, x: a.x, y: a.y - j * a.s * 0.4, s: a.s * (1 - g), sx: 1 - j * 0.12 + g, sy: 1 + j * 0.16 - g, col: a.id === "reviewer" ? (night ? PALE : INK) : a.col, eye: a.id === "reviewer" && !night ? PALE : INK, blink: a.blink < 0 ? 1 - abs(a.blink + 0.065) / 0.065 : 0, lx: a.px * 1, ly: -a.py, lift: big ? 0.55 + j * 0.3 : 0.5 + a.grip * 0.4 };
  });

  return { list, all, me, by, give, free, say, fly, stay, tip, point, touch, tween, carry, mend, lost, parts, prepare, assemble, unmake, finish, step, items, seen, wait, still, P, clamp, INK, PALE, set dark(v) { dark = v; }, get clock() { return clock; }, get busy() { return tweens.length > 0 || all.some((a) => a.load); } };
})();
