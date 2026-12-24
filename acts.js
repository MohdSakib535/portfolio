/* acts.js
   What the crowd does in each part of the page. Nothing in here knows a project, a job or
   a tool by name: the words come from index.html (page.js reads them) and the pictures from
   pictures.js. A part that is not in the page is never made, so any of them can be deleted. */
const Acts = (() => {
  "use strict";
  const { $, $$, node, text, COUNT } = Page, { N, S, show, paint, phone, cheer, until, screen, who, now } = Crowd, { hex, sat, mix } = People, { min, max, abs, floor, round, hypot, random } = Math;
  const WHITE = hex("#fffbef"), GREEN = hex("#19e08c"), AMBER = hex("#ffb52e"), RED = hex("#ff3b52"), plural = (n, word) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;
  const V = { w: 0, h: 0, floor: 0, wide: true, cols: 40, rows: 15, mid: 7, live: false };               // filled in by index.js
  const over = $("#over"), pinned = (cls) => { const e = node("div", { className: cls }); over.append(e); return e; }, at = (e, x, y) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  const write = (e, words) => { if (e.textContent !== words) e.textContent = words; };
  const picture = (name) => { if (name && !Pictures[name]) console.warn(`There is no picture called “${name}”. There are: ${Object.keys(Pictures).join(", ")}.`); return Pictures[name] || null; };
  // The word the crowd spells for something: its data-say, or the first real word of its name
  const wordFor = (el, name) => el.dataset.say || name.split(/[\s:,–-]+/).find((w) => w.length > 2 && !/^(the|and|for|with)$/i.test(w)) || name;

  /* ---------- the crowd as a screen ----------
     Words as large as the visible part of the crowd allows, and small moving pictures. */

  const board = (() => {
    const INK = { "#": WHITE, y: hex("#ffd23f"), g: GREEN, r: RED, b: hex("#8fdcff") }; let tape = null, off = 0, film = null, step_ = 0, due = 0, then = null, needs = 0;
    const clear = () => { tape = film = then = null; needs = 0; };

    // One bold line, or one bold line for each word, or small lines, or a line that walks past
    function say(words, { tail = false, colour = WHITE, ...way } = {}) {
      clear(); const flat = words.replace(/\s+/g, " ").trim(), known = Pixels.known(words), room = V.cols - 1, opts = { cy: V.mid, speed: 90, ...way };
      const bold = (rows) => known && rows.length * 12 - 2 <= V.rows && rows.every((t) => Pixels.width(t, true) <= room);
      if (!words.includes("\n")) {
        if (bold([flat])) return show(flat, colour, { ...opts, big: true });
        const halves = flat.includes(" ") ? flat.split(" ") : flat.length === 4 ? [flat.slice(0, 2), flat.slice(2)] : [];
        if (halves.length > 1 && bold(halves)) return show(halves, colour, { ...opts, big: true, gap: 2 });
      }
      if (known && flat.split(" ").every((t) => Pixels.width(t) <= room)) { const rows = Pixels.wrap(words, room); if (rows.length < 2 || rows.length * 8 <= V.rows + 0.5) return show(rows, colour, opts); }
      const dots = known ? Pixels.line(flat, V.rows >= 12 ? Pixels.big : Pixels.small) : Pixels.drawn(flat, min(14, floor(V.rows))), w = dots[0].length, part = floor(V.cols) - 2; if (w <= V.cols) return show([dots], colour, opts);
      // While somebody is typing they show the end of it, and the whole of it afterwards
      show([dots.map((r) => (tail ? r.slice(w - part) : r.slice(0, part)))], colour, { ...opts, speed: 400 }); tape = dots.map((r) => [...r, ...Array(14).fill(false)]); off = tail ? -6 : -1; due = S.t + 1.1; needs = 1.6 + (w - part) * 0.075;
    }

    const lay = (rows, way) => { const f = Crowd.form(), left = round((f.cols - rows[0].length) / 2), top = round(V.mid + (rows.length - 1) / 2); paint((i, c, r) => { const mark = rows[top - r]?.[c - left]; return !mark || mark === "." ? null : mark === "-" ? [WHITE, 0] : [INK[mark] || WHITE, 1]; }, way); };
    function draw(steps, way = {}) { clear(); step_ = 0; lay(steps[0], { from: "left", speed: 60, ...way }); film = steps.length > 1 && !S.calm ? steps : null; due = S.t + 1.4; }

    // A picture with its word beside it or under it. If there is no room for both they take
    // turns, and if the picture is too tall for this window the word is enough
    function card(word, pic) {
      if (!pic || pic[0].length > V.rows + 1) return say(word);
      const w = pic[0][0].length, h = pic[0].length, side = (a, b) => { const n = max(a.length, b.length), row = (rows, y) => rows[y - floor((n - rows.length) / 2)] || ".".repeat(rows[0].length); return Array.from({ length: n }, (_, y) => `${row(a, y)}...${row(b, y)}`); };
      const under = (a, b) => { const n = max(a[0].length, b[0].length), mid = (r) => r.padStart(floor((n - r.length) / 2) + r.length, ".").padEnd(n, "."); return [...a.map(mid), mid(""), mid(""), ...b.map(mid)]; };
      if (Pixels.known(word)) for (const set of [Pixels.big, Pixels.small]) {
        const t = Pixels.line(word, set).map((r) => r.map((on) => (on ? "#" : ".")).join("")), tw = t[0].length, th = t.length;
        if (w + 3 + tw <= V.cols - 2.5 && th <= V.rows && h <= V.rows + (w + 3 + tw < V.cols * 0.6 ? 1 : 0)) return draw(pic.map((p) => side(p, t)));
        if (max(w, tw) <= V.cols - 2.5 && h + 2 + th <= V.rows + 0.5) return draw(pic.map((p) => under(p, t)));
      }
      draw(pic); then = { at: S.t + 3.6, word };
    }

    function step() {
      if (then && S.t > then.at) return say(then.word); if (S.t < due) return;
      if (film) { due = S.t + max(0.3, 1.7 / film.length); step_ = (step_ + 1) % film.length; lay(film[step_], { from: "none" }); }
      // Everybody in the row keeps the phone up and only the light moves from hand to hand
      if (tape) {
        due = S.t + (S.calm ? 0.4 : 0.075); const f = Crowd.form(), w = tape[0].length, h = tape.length, left = round((f.cols - V.cols) / 2), top = round(V.mid + (h - 1) / 2), lit = (c, y, n) => tape[y]?.[(((c - left + n) % w) + w) % w];
        paint((i, c, r) => { const y = top - r; return y < -1 || y > h ? null : [WHITE, lit(c, y, off) ? 1 : 0]; }, { from: "none" }); off++;
        for (let i = 0; i < N; i++) { const y = top - f.row[i]; if (y >= -1 && y <= h && now.lift[i] > 0.7) now.glow[i] = lit(f.col[i], y, off - 1) ? 1 : 0; }
      }
    }
    return { say, draw, card, step, clear, get needs() { return needs; } };
  })();

  // Goes through a list by itself, and stays with whatever the visitor points at
  const roll = (items, on, secs = () => 2.8) => {
    let k = 0, next = 0, held = false, live = false;
    const go = (i, more = 0) => { k = i; items.forEach((e, n) => e.classList.toggle("is-on", n === i)); on(i); next = S.t + max(secs(i), board.needs) + more; };
    items.forEach((e, i) => {
      e.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse" && live) { held = true; go(i); } });
      e.addEventListener("pointerleave", () => { if (held) next = S.t + 1.8; held = false; });
      e.addEventListener("click", () => { if (live && !held) go(i, 2); });
    });
    return { enter() { live = true; held = false; if (items.length) go(k); }, leave() { live = false; items.forEach((e) => e.classList.remove("is-on")); }, step() { if (!held && S.t > next && items.length > 1) go((k + 1) % items.length); } };
  };

  const make = {};

  /* ---------- 09:00, doors open ---------- */

  make.hero = (el) => {
    const tally = $("#heroTally"), button = $("#letThem"), title = $("h1", el), word = wordFor(el, "Hello"); let running = false, over_ = 0;
    const line = Load.create({ count: 1, hands: 84, tell(i, s) { if (s === Load.FLY) phone(i, 1, 1, WHITE, 1); else if (s === Load.DONE) phone(i, 1, 1, GREEN, 3); } });
    const name = () => board.say(word, { speed: 55 });
    button.addEventListener("click", () => { if (running) return; running = true; over_ = 0; board.clear(); line.reset(); button.disabled = true; for (let i = 0; i < N; i++) line.click(i, 0.1 + random() * 0.95); until.glad.fill(S.t + 3); });
    return {
      line, get running() { return running; },
      enter() { if (!running) name(); }, leave() { if (running) { running = false; line.reset(); button.disabled = false; write(tally, ""); } },
      step(dt) {
        line.step(dt); const t = line.tally; title.style.setProperty("--press", sat(line.waiting / 620).toFixed(3));
        if (!running) return;
        if (!over_) { write(tally, t.done < N ? `${plural(t.asked, "click")}, ${plural(t.done, "answer")}` : "1,024 clicks, 1,024 answers. Nobody saw an error page."); if (t.done >= N && !line.busy) { over_ = S.t + 5.2; board.say("200 OK", { colour: GREEN, from: [V.wide ? 45 : 28, 0], speed: 60 }); cheer(3.2, [now.x[31], 0]); } }
        else if (S.t > over_) { running = false; button.disabled = false; button.textContent = "Let them click again"; name(); }
      },
    };
  };

  /* ---------- about: what he can take on ---------- */

  make.about = (el) => { const items = $$(".offers li", el); return roll(items, (i) => board.say(wordFor(items[i], text(items[i])), { speed: 60 })); };

  /* ---------- noon: ask the crowd ----------
     Every person remembers one line of the page, so the crowd lights up as a map of what is
     close to the question. The search itself is in page.js. */

  make.ask = () => {
    const L = Page.lines, form = $("#askForm"), field = $("#ask"), out = $("#answer"), bubble = pinned("bubble"), words = node("p"), cite = node("cite"), tags = [1, 2, 3].map(() => pinned("tag")); bubble.append(words, cite);
    let home = null, homeForm = null, inside = null, heads = [], best = [], job = 0, asked = false, first = 0, live = false;
    // Neighbouring lines of the page sit next to each other in the crowd
    function settle() {
      const f = Crowd.form(); if (homeForm === f) return; homeForm = f; const cols = V.cols - 3, rows = V.rows - 1, nx = max(1, round(Math.sqrt((L.length * cols) / (rows * 1.3)))), ny = Math.ceil(L.length / nx);
      const spots = L.map((_, k) => { const r = floor(k / nx), c = r % 2 ? nx - 1 - (k % nx) : k % nx; return [(f.cols - 1) / 2 + ((c + 0.5) / nx - 0.5) * cols, f.rows - 1.5 - ((r + 0.5) / ny) * rows]; });
      home = new Uint16Array(N); inside = new Uint8Array(N); heads = spots.map(() => [1e9, 0]); for (let i = 0; i < N; i++) { inside[i] = abs(f.col[i] - (f.cols - 1) / 2) < cols / 2 + 0.4 ? 1 : 0; let b = 1e9; spots.forEach(([x, y], k) => { const d = hypot(f.col[i] - x, (f.row[i] - y) * 1.15) + who.lag[i] * 0.7; if (d < b) { b = d; home[i] = k; } }); const d = hypot(f.col[i] - spots[home[i]][0], f.row[i] - spots[home[i]][1]); if (d < heads[home[i]][0]) heads[home[i]] = [d, i]; }
    }
    const HOT = hex("#fff6a8"), WARM = hex("#ffd23f"), COOL = hex("#a5e2ff");
    function glow(list, speed = 90) { settle(); const s = new Float32Array(L.length), top = max(0.12, list[0].s); list.forEach((b) => { s[b.i] = b.s; }); const lead = heads[list[0].i][1]; paint((i) => { const v = s[home[i]] / top; if (i === lead || !inside[i] || v < 0.16 || who.lag[i] > 0.35 + v) return null; const c = v > 0.92 ? HOT : v > 0.5 ? WARM : COOL; return [c, 0.72 + 0.28 * v]; }, { from: "left", speed }); }
    const quiet = () => { bubble.classList.remove("is-on"); tags.forEach((t) => t.classList.remove("is-on")); S.talker = -1; };
    async function run(question) {
      const list = Page.search(question), sure = list[0].s > 0.1, mine = ++job; asked = true; best = sure ? list.slice(0, 4).filter((b) => b.s > 0.05) : []; quiet();
      const top = L[list[0].i], line = sure ? top.line : "Nobody here knows that one. Ask me directly, at the end of the page."; write(out, sure ? `${line} Source: ${top.from}.` : line); if (!V.live) return;
      if (sure) glow(list); else { paint(() => null); until.glum.fill(S.t + 1.6); settle(); }
      const lead = heads[sure ? list[0].i : floor(L.length / 2)][1]; bubble.i = lead; words.textContent = line; cite.textContent = sure ? `Source: ${top.from}, similarity ${list[0].s.toFixed(2)}` : ""; words.style.minHeight = ""; await new Promise((r) => setTimeout(r, S.calm ? 0 : 650)); if (mine !== job || !live) return;
      S.talker = lead; bubble.y = null; bubble.classList.add("is-on"); best.slice(1).forEach((b, n) => { const t = tags[n]; t.i = heads[b.i][1]; t.replaceChildren(node("b", { textContent: b.s.toFixed(2) }), ` ${L[b.i].from}`); t.classList.add("is-on"); });
      if (S.calm) return; const h = words.offsetHeight; words.style.minHeight = `${h}px`; for (let n = 2; n < line.length + 3; n += 3) { if (mine !== job) return; words.textContent = line.slice(0, n); await new Promise((r) => setTimeout(r, 16)); } words.textContent = line; if (mine === job) setTimeout(() => { if (mine === job) S.talker = -1; }, 500);
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); const q = field.value.trim() || field.placeholder; field.value = q; run(q); });
    field.addEventListener("input", () => { if (!V.live || !live) return; const q = field.value.trim(); job++; quiet(); asked = true; if (q.length < 2) return paint(() => null, { speed: 200 }); const l = Page.search(q); if (l[0].s > 0.05) glow(l, 220); else paint(() => null, { speed: 200 }); });
    for (const b of $$("#askChips button")) b.addEventListener("click", () => { field.value = text(b); run(field.value); });
    return {
      enter() { live = true; first = S.t + 0.9; paint(() => null); if (asked && field.value) run(field.value); }, leave() { live = false; job++; quiet(); homeForm = null; },
      step(dt) {
        if (!asked && S.t > first) { field.value = field.placeholder; run(field.placeholder); }
        // The answer hangs under whoever gives it, or above them if there is no room, and it
        // never hides the question: then it simply lies on the crowd
        if (bubble.classList.contains("is-on")) {
          const x = screen.x[bubble.i], y = screen.y[bubble.i], s = screen.s[bubble.i], w = bubble.offsetWidth, h = bubble.offsetHeight, left = max(14, min(V.w - w - 14, x - w * 0.24)), under = y + s * 0.42 + 14, above = y - s * 0.62 - h - 12, free = form.getBoundingClientRect().bottom + 10, up = under + h + 4 > V.floor, loose = up && above < free, goal = loose ? min(free, V.floor - h - 8) : up ? above : under;
          bubble.y = bubble.y == null || S.calm ? goal : mix(bubble.y, goal, min(1, dt * 14)); bubble.classList.toggle("is-up", up); bubble.classList.toggle("is-loose", loose); bubble.style.setProperty("--tip", `${(x - left).toFixed(0)}px`); at(bubble, left, bubble.y);
        }
        const box = bubble.getBoundingClientRect(); for (const t of tags) if (t.i != null && t.classList.contains("is-on")) { const w = t.offsetWidth, x = max(8, min(V.w - w - 8, screen.x[t.i] - w / 2)), y = screen.y[t.i] - screen.s[t.i] * 0.75 - 26; at(t, x, y); t.style.visibility = x + w > box.left - 6 && x < box.right + 6 && y + 30 > box.top - 12 && y < box.bottom + 12 ? "hidden" : ""; }
      },
      // Tap somebody and they tell you the line they remember
      tap(i) { settle(); const k = home[i]; asked = true; quiet(); const mine = ++job; paint((j) => (home[j] === k && j !== i ? [HOT, 0.9] : null), { speed: 160 }); bubble.i = i; words.style.minHeight = ""; words.textContent = L[k].line; cite.textContent = `Source: ${L[k].from}`; write(out, L[k].line); S.talker = i; bubble.y = null; bubble.classList.add("is-on"); setTimeout(() => { if (mine === job) S.talker = -1; }, 2400); return true; },
    };
  };

  /* ---------- the projects ----------
     Any number of them, each made from its block in index.html: first its picture and its
     word, then the tools it was built with, one after the other. */

  make.project = (el) => {
    const p = Page.projects.find((q) => q.el === el), box = $(".built", el), pic = picture(p.draw), word = wordFor(el, p.name), chips = p.tools.map((t) => node("span", { textContent: t }));
    if (box) box.replaceChildren(...chips.flatMap((c, i) => (i ? [node("i", { className: "sr", textContent: ", " }), c] : [c])));
    return roll([$("h2", el), ...chips].filter(Boolean), (i) => (i ? board.say(p.tools[i - 1], { speed: 120 }) : board.card(word, pic)), (i) => (i ? 2.2 : pic ? 6.5 : 4));
  };
  make.more = (el) => { const items = $$(".repos li", el); return roll(items, (i) => board.card(wordFor(items[i], text($("b", items[i]))), picture(items[i].dataset.draw)), () => 5.5); };

  /* ---------- 21:00: everyone at once ---------- */

  make.load = (el) => {
    const line_ = $("#loadSay"), out = { wait: $("#sWait"), done: $("#sDone"), lost: $("#sLost"), age: $("#sAge") }, holder = $("#servers"), title = $("h2", el), all = $("#allNow"), power = $("#power"); let live = false, storm = 0, hold = 0, due = 0, tick = 0, rest = new Float32Array(N).fill(Infinity);
    const DIM = hex("#39407e");
    const line = Load.create({ count: 8, hands: 10, on: 5, tell(i, s) { if (s === Load.FLY && line.st[i] === s) phone(i, 1, 1, AMBER, 2); else if (s === Load.DONE) { phone(i, 1, 1, GREEN, 3); rest[i] = S.t + (storm ? 99 : 1.6 + who.lag[i]); until.glad[i] = S.t + 1.5; } else if (s === Load.LOST) { phone(i, 1, 1, RED, 4); rest[i] = S.t + (storm ? 99 : 2.4); until.glum[i] = S.t + 5; } } });
    const tell = (words, secs = 0) => { write(line_, words); hold = S.t + secs; };
    const buttons = line.servers.map((s) => { const b = node("button", { type: "button" }); b.setAttribute("aria-label", `Server ${s.i + 1}`); b.setAttribute("aria-pressed", String(s.on)); b.addEventListener("click", () => { const held = line.turn(s, !s.on); tell(s.on ? `Server ${s.i + 1} is booting.` : !held ? `Server ${s.i + 1} is off.` : line.flags.queue ? `Server ${s.i + 1} died holding ${plural(held, "request")}. They went back to the front of the queue.` : `Server ${s.i + 1} died holding ${plural(held, "request")}. With no queue, they are gone.`, 3); }); holder.append(b); return b; });
    all.addEventListener("click", () => { rest.fill(Infinity); line.reset(); storm = 1; for (let i = 0; i < N; i++) line.click(i, random()); tell("All 1,024 of them, in one second.", 1.1); });
    power.addEventListener("click", () => { const off = line.up() > 0; line.servers.forEach((s) => line.turn(s, !off)); power.textContent = off ? "Power back on" : "Cut the power"; tell(off ? (line.flags.queue ? "Every server is down. The queue is holding on to every request." : "Every server is down, and there is nowhere to wait.") : "All eight servers are booting.", 3); });
    $("#oQueue").addEventListener("change", (e) => { line.flags.queue = e.target.checked; if (!e.target.checked) for (let i = 0; i < N; i++) if (line.st[i] === Load.WAIT) line.st[i] = Load.FLY; tell(e.target.checked ? "The queue is back. Whoever comes too early can wait." : "No queue. If every server is busy, the next person gets an error. Now press “Everyone, now”.", 4); });
    $("#oScale").addEventListener("change", (e) => { line.flags.scale = e.target.checked; tell(e.target.checked ? "Autoscaling is on. Servers start when the line grows." : "Autoscaling is off. It’s up to you now.", 3); });
    function comment() {
      const t = line.tally, n = line.up(), w = line.waiting;
      if (storm === 1 && !line.busy && t.asked >= N) { storm = 2; if (!t.lost) { cheer(2.6); tell(`1,024 clicks, 1,024 answers. The last one waited ${line.longest.toFixed(1)} seconds.`, 6); } else tell(`${plural(t.lost, "person")} just saw an error page.`.replace("persons", "people"), 7); for (let i = 0; i < N; i++) rest[i] = S.t + 3 + who.lag[i] * 2.5; }
      if (storm === 2 && S.t > hold - 2) storm = 0; if (S.t < hold) return;
      if (!n) return tell(w ? "Nobody is serving. Everyone waits, and nobody is lost." : "Every server is off.");
      if (w > 60) return tell(`${COUNT[n]} ${n === 1 ? "server" : "servers"}, ${plural(w, "person").replace("persons", "people")} in line, oldest first.`);
      if (!storm) tell(`${COUNT[n]} ${n === 1 ? "server is" : "servers are"} up. Press a server to switch it off.`);
    }
    return {
      line, buttons, enter() { live = true; paint(() => null, { dim: DIM }); }, leave() { live = false; title.style.setProperty("--press", 0); },
      step(dt) {
        if (!storm && live) for (due += dt * 16; due > 1; due--) { const i = floor(random() * N); if (!line.active(i) && rest[i] === Infinity) line.click(i); }
        line.step(dt); for (let i = 0; i < N; i++) if (S.t > rest[i]) { rest[i] = Infinity; if (!line.active(i)) { line.st[i] = Load.IDLE; phone(i, 0, 0, DIM); } }
        title.style.setProperty("--press", sat(line.waiting / 760).toFixed(3));
        if (++tick % 5) return; write(out.wait, line.waiting.toLocaleString("en-IN")); write(out.done, line.tally.done.toLocaleString("en-IN")); write(out.lost, line.tally.lost.toLocaleString("en-IN")); write(out.age, `${line.longest.toFixed(1)} s`); out.lost.parentElement.classList.toggle("is-bad", line.tally.lost > 0); out.wait.parentElement.classList.toggle("is-warm", line.waiting > 60);
        buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(line.servers[i].on))); if (line.up() && power.textContent !== "Cut the power") power.textContent = "Cut the power"; comment();
      },
      tap(i) { if (!line.active(i)) line.click(i); return false; },
    };
  };

  // After the storm: where a queue did this in real work, collected from the jobs and the
  // projects. A few lights stay on, the way they do in any crowd at night.
  const proof = $("#proof");
  if (proof) {
    const names = proof.dataset.uses.split(","), rows = Page.places.map((p) => [p.name, names.map((n) => Page.mention(p, n.trim())).find(Boolean)]).filter(([, line]) => line);
    if (rows.length) proof.append(...rows.map(([name, line]) => node("div", {}, node("dt", { textContent: name }), node("dd", { textContent: line })))); else proof.closest(".scene").remove();
  }
  make.proof = () => {
    let next = 0, on = false; const c = hex("#ffd9a0"), late = (i) => who.lag[i] > 0.6;
    return {
      enter() { on = true; paint((i) => (late(i) ? [c, 0.25 + 0.6 * who.lag[i] ** 6, 3] : null), { from: [32, 0], speed: 40 }); }, leave() { on = false; },
      step() { if (S.t < next || S.calm) return; next = S.t + 0.09; const i = floor(random() * N); phone(i, late(i) ? 0 : 1, late(i) ? 0 : 0.5, c, 3); setTimeout(() => { if (on) phone(i, late(i) ? 1 : 0, late(i) ? 0.4 : 0, c, 3); }, 1600); },
    };
  };

  /* ---------- the years ---------- */

  make.jobs = () => {
    const items = Page.jobs.map((j) => j.el), years = Page.jobs.map((j) => j.year); let k = -1;
    const pick = (i) => { if (i === k || !items[i]) return; k = i; items.forEach((li, n) => li.classList.toggle("is-on", n === i)); board.say(years[i], { colour: hex(getComputedStyle(items[i]).getPropertyValue("--team").trim()), speed: 45 }); };
    return {
      get year() { return years[max(0, k)]; }, enter() { k = -1; }, leave() { k = -1; items.forEach((li) => li.classList.remove("is-on")); },
      step() { let b = 0, d = 1e9; items.forEach((li, i) => { const r = li.getBoundingClientRect(), e = abs(r.top + min(r.height / 2, 130) - V.h * (V.wide ? 0.46 : 0.62)); if (e < d) { d = e; b = i; } }); pick(b); },
    };
  };

  /* ---------- 06:00: the tools ----------
     Where each one was used is looked up in the jobs and the projects. */

  make.stack = (el) => {
    const used = $("#used"), press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", String(b === on))); let word = "", live = false, touched = false, turn = 0, k = 0;
    const lay = (title, note, rows, other = "") => used.replaceChildren(node("h4", { textContent: title }), node("p", { className: "used__n", textContent: note }), rows.length ? node("ul", {}, ...rows.map(([a, b], n) => { const li = node("li", {}, node("b", { textContent: a }), b ? " " : null, b ? node("span", { textContent: b }) : null); li.style.setProperty("--n", n); return li; })) : node("p", { textContent: other }));
    const spell = (words) => { word = words; if (live) board.say(words, { speed: 190 }); };
    const tools = $$(".tools li", el).map((li) => {
      const name = text(li), where = Page.places.map((p) => [p, Page.mention(p, name)]).filter(([, line]) => line !== null), b = node("button", { type: "button", textContent: name }), t = { name, where, b }; b.classList.toggle("is-thin", !where.length); li.replaceChildren(b);
      b.addEventListener("click", () => { touched = true; pick(t); }); b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { touched = true; pick(t); } }); return t;
    });
    function pick(t) { if (!t || word === t.name) return; press(tools.map((x) => x.b), t.b); spell(t.name); const n = t.where.length; lay(t.name, n ? `Used in ${n === 1 ? "one place" : `${n} places`}` : "", t.where.map(([p, line]) => [p.name, n > 4 ? "" : line]), "On my skill list, though none of the jobs or projects on this page names it."); }
    const start = [...tools].sort((a, b) => abs(a.where.length - 3) - abs(b.where.length - 3))[0], known = tools.filter((t) => t.where.length);
    const tabs = [null, ...Page.places].map((p) => {
      const b = node("button", { type: "button", textContent: p ? p.name : "Everything" });
      b.addEventListener("click", () => { touched = true; press(tabs, b); const here = tools.filter((t) => !p || t.where.some(([q]) => q === p)); tools.forEach((t) => t.b.classList.toggle("is-off", !here.includes(t))); if (!p) return pick(start); press(tools.map((t) => t.b), null); spell(p.say || p.name); lay(p.name, plural(here.length, "tool"), [], p.lead || p.meta); }); return b;
    });
    $("#places").append(...tabs); press(tabs, tabs[0]); pick(start);
    return { enter() { live = true; const w = word; word = ""; spell(w); turn = S.t + 3; }, leave() { live = false; }, step() { if (!touched && known.length && S.t > turn) { pick(known[k++ % known.length]); turn = S.t + max(3.4, board.needs); } } };
  };

  /* ---------- the day after: your turn ---------- */

  make.contact = (el) => {
    const form = $("#write"), msg = $("#msg"), who_ = $("#who"), topic = $("#topic"), note = $("#writeNote"), mail = text($('.ways a[href^="mailto:"]')), HELLO = ["HELLO", "HI!", "YES?"]; let last = "", live = false, idle = 0, k = 0, sent = 0, asked = "";
    const typed = () => (document.activeElement === who_ && who_.value.trim() ? `Hi, ${who_.value.trim().split(" ")[0]}!` : msg.value.trim());
    const change = () => { if (!live || !V.live) return; const t = typed(); if (t === last) return; last = t; if (t) board.say(t, { tail: true, speed: 160 }); idle = S.t + (t ? 1e9 : 1); };
    // Tabbing into a field may leave its label behind the crowd, so it is brought out again
    const out = (e) => { const y = e.closest("p").getBoundingClientRect().top - $(".stand", el).offsetHeight - 24; if (V.live && V.wide && y < 0) scrollBy({ top: y, behavior: "instant" }); };
    [msg, who_].forEach((e) => { e.addEventListener("input", change); e.addEventListener("focus", () => { change(); requestAnimationFrame(() => out(e)); }); });
    form.addEventListener("submit", (e) => {
      e.preventDefault(); const name = who_.value.trim(), body = `${msg.value.trim() || `${msg.placeholder},`}${name ? `\n\n${name}` : ""}`; if (V.live) { board.say("THANKS", { from: "up", speed: 40 }); cheer(4); sent = S.t + 5; } write(note, "Your mail app should be open. If nothing happened, the address above works too.");
      setTimeout(() => { location.href = `mailto:${mail}?subject=${encodeURIComponent(topic.value === "Something else" ? "Hello from your portfolio" : topic.value)}&body=${encodeURIComponent(body)}`; }, V.live && !S.calm ? 900 : 0);
    });
    // Every project can be asked about: its own link to this form writes the first line
    for (const p of Page.projects) { topic.append(node("option", { textContent: p.name })); $$('a[href="#contact"]', p.el).forEach((a) => a.addEventListener("click", () => { topic.value = p.name; if (!msg.value.trim() || msg.value === asked) msg.value = asked = `Tell me more about the ${p.name}.`; })); }
    $("#copyMail").addEventListener("click", async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(mail); b.textContent = "Copied"; } catch { b.textContent = "Press ⌘C"; } setTimeout(() => { b.textContent = "Copy"; }, 1800); });
    return {
      enter() { live = true; last = "\0"; idle = 0; const t = msg.value.trim(); if (t) { last = t; board.say(t, { tail: true }); idle = 1e9; } S.look = () => [0, 0.02]; }, leave() { live = false; S.look = null; },
      step() { if (sent && S.t > sent) { sent = 0; last = "\0"; change(); idle = 0; } if (!sent && !msg.value.trim() && S.t > idle && !(document.activeElement === who_ && who_.value)) { board.say(HELLO[k++ % HELLO.length], { speed: 70 }); idle = S.t + 4; } },
    };
  };

  return { V, board, make };
})();
