/* index.js
   Puts the page together: the pictures next to the projects and jobs, the tools, the
   questions, the form and the menu, and the one loop that moves everything. The words are in
   index.html, the look in index.css, the first screen in opening.js, the flight in tour.js,
   the race in race.js, what is solid in stage.js, the beads in beads.js and their pictures
   in pictures.js. */
(() => {
  "use strict";
  const { $, $$, node, text, jobs, projects, repos, places, mention, uses, answer, me: owner } = Page, root = document.documentElement;
  clearTimeout(window.plain); root.classList.add("js"); const plain = setTimeout(() => root.classList.remove("js"));   // if anything below fails, this turns the page into plain HTML
  for (const e of $$("#year")) e.textContent = new Date().getFullYear();

  /* ---------- a place for a picture next to everything that has one ---------- */

  const pic = (draw, title) => { const e = node("div", { className: "pic" }, Pictures.sheet(draw, title)); e.ariaHidden = "true"; return e; };
  const watch = (e, what) => { Tour.watch(e, what); return e; };
  for (const p of projects) p.el.append(node("div", { className: "project__text" }, ...p.el.childNodes), watch(pic(p.draw, p.name), () => [p.draw, p.name]));
  // One picture for a whole list: it shows the row that is pointed at, or the one in the middle of the screen
  function follow(rows, into) {
    let now = rows[0], held = null; const e = pic(now.draw, now.name), show = (r) => { if (r !== now) { now = r; e.replaceChildren(Pictures.sheet(r.draw, r.name)); } }; into(e);
    for (const r of rows) for (const [a, b] of [["pointerenter", "pointerleave"], ["focusin", "focusout"]]) { r.el.addEventListener(a, () => { held = r; show(r); }); r.el.addEventListener(b, () => { held = null; }); }
    watch(e, () => { if (!held) { const mid = innerHeight * 0.46; let best = 1e9, at = now; for (const r of rows) { const q = r.el.getBoundingClientRect(), d = q.top < mid && q.bottom > mid ? 0 : Math.min(Math.abs(q.top - mid), Math.abs(q.bottom - mid)); if (d < best) { best = d; at = r; } } show(at); } return [now.draw, now.name]; });
  }
  if (repos.length) follow(repos, (e) => $(".repos").after(e));
  if (jobs.length) { const list = $("#joblist"), box = node("div", { className: "jobs" }); list.before(box); box.append(list); follow(jobs, (e) => box.append(e)); for (const j of jobs) $("h3", j.el).before(watch(pic(j.draw, j.name), () => [j.draw, j.name])); }

  /* ---------- the gate ---------- */

  const write = $("#write"), msg = $("#msg"), who = $("#name"), topic = $("#topic"), note = $("#writeNote"); let opened = false;
  if ($("#who")) {
    const box = $("#who"), say = $("#whoSay"), gate = pic("lock", ""); box.append(watch(gate, () => [opened ? "open" : "lock", ""]));
    for (const b of $$("button", box)) { b.ariaPressed = "false"; b.addEventListener("click", () => { for (const o of $$("button", box)) o.ariaPressed = String(o === b); say.textContent = b.dataset.say; if (topic) topic.value = b.dataset.topic; if (!opened) { opened = true; gate.replaceChildren(Pictures.sheet("open")); } }); }
  }

  /* ---------- the tools. How wide one is set shows how often it was used ---------- */

  const used = $("#used"), tools = [];
  for (const li of $$(".tools li")) { const t = text(li), c = node("button", { type: "button", className: "tool", ariaPressed: "false", textContent: t }); c.uses = uses(t); li.replaceChildren(c); tools.push(c); }
  const most = Math.max(1, ...tools.map((c) => c.uses.length)); for (const c of tools) c.style.setProperty("--wide", `${Math.round(66 + 59 * (c.uses.length / most) ** 0.8)}%`);
  function tell(c) {
    // Up to three places with the line that says what it was for, the others by name only
    for (const o of tools) o.ariaPressed = String(o === c); const t = text(c), to = (p) => node("button", { type: "button", textContent: p.name, onclick: () => Tour.go(p.el) }), told = c.uses.filter((p) => mention(p, t)).slice(0, 3), rest = c.uses.filter((p) => !told.includes(p));
    used.replaceChildren(node("h3", { textContent: t }), told.length ? node("ul", {}, ...told.map((p) => node("li", {}, to(p), node("span", { textContent: mention(p, t) })))) : "",
      rest.length ? node("p", { className: "used__rest" }, told.length ? "Also in " : "Used in ", ...rest.flatMap((p, i) => [i ? (i === rest.length - 1 ? " and " : ", ") : "", to(p)])) : told.length ? "" : node("p", { textContent: "On my list, but no job or project on this page uses it." }));
  }
  // In one column the answer belongs next to the tool that was pressed
  const settle = (c) => { const one = innerWidth <= 900, box = one && c ? c.closest(".toolbox") : null; if (box ? box.nextElementSibling !== used : !one && used.parentElement !== $(".stack")) { if (box) box.after(used); else $(".stack").append(used); } };
  for (const c of tools) { c.addEventListener("click", () => { tell(c); settle(c); }); c.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") tell(c); }); } if (tools.length) tell(tools.slice().sort((a, b) => b.uses.length - a.uses.length)[1] || tools[0]);

  /* ---------- questions ---------- */

  const ask = $("#ask"), said = $("#answer");
  function reply(q) {
    const a = answer(q), from = a.from && a.from !== "Contact" ? a.from : ""; said.replaceChildren(node("p", { textContent: a.say }), node("p", {}, a.quote ? `“${a.quote}” ` : "", a.el ? node("a", { href: "#", className: "link", textContent: a.none ? "Write a message" : from ? `See it under ${from}` : "See it on the page", onclick: (e) => { e.preventDefault(); if (a.none) draft(q); else Tour.go(a.el); } }) : ""));
  }
  $("#askForm")?.addEventListener("submit", (e) => { e.preventDefault(); const q = ask.value.trim(); if (q) reply(q); else ask.focus(); });
  $("#tries")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { ask.value = text(b); reply(ask.value); } });
  if ($("#questions")) $("#questions").append(watch(pic("robot", ""), () => ["robot", ""]));

  /* ---------- the form ----------
     Every offer, and "ask me about this one", opens it with the first words already written */

  function draft(words) { if (!write) return; msg.value = `Hello ${owner.call},\n\n${words}\n\n`; Tour.go($("#contact"), () => msg.focus({ preventScroll: true })); }
  for (const p of projects) $('.go a[href="#contact"]', p.el)?.addEventListener("click", (e) => { if (!write) return; e.preventDefault(); e.stopImmediatePropagation(); draft(`I have a question about this project: ${p.name}.`); });
  for (const li of $$("#offers li")) { const s = text(li); li.replaceChildren(node("span", { textContent: s }), node("button", { type: "button", textContent: "Ask for this", ariaLabel: `Ask for this: ${s}`, onclick: () => draft(`I need this: ${/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1)}.`) })); }
  write?.addEventListener("input", () => { note.textContent = "Opens your mail app with everything filled in."; });
  write?.addEventListener("submit", (e) => {
    e.preventDefault(); if (!msg.value.trim()) { note.textContent = "Write a message first."; msg.focus(); return; } if (!who.value.trim()) { note.textContent = "Add your name, so I know who is asking."; who.focus(); return; }
    location.href = `${$('.ways a[href^="mailto:"]').getAttribute("href")}?subject=${encodeURIComponent(topic.value)}&body=${encodeURIComponent(`${msg.value.trim()}\n\n${who.value.trim()}`)}`; note.textContent = "Your mail app should be open now. If it is not, copy the address below.";
  });
  $("#copyMail")?.addEventListener("click", async (e) => { const b = e.currentTarget, a = $("a", b.parentElement); try { await navigator.clipboard.writeText(text(a)); b.textContent = "Copied"; } catch { b.textContent = "Select it"; getSelection().selectAllChildren(a); } setTimeout(() => { b.textContent = "Copy"; }, 1800); });

  /* ---------- how long the visitor was in there, and how long the browser really took ---------- */

  let since = 0, real = null; const spent = $("#spent"), push = $("#push"), count = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  try { if (PerformanceObserver.supportedEntryTypes.includes("event")) new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId && push?.contains(e.target)) real = Math.max(real || 0, Math.round(e.duration)); }).observe({ type: "event", durationThreshold: 16, buffered: true }); } catch { /* not every browser measures clicks */ }
  push?.addEventListener("click", () => { real ??= 0; });
  if (spent && window.IntersectionObserver) new IntersectionObserver(([e]) => {
    if (!since || !e.isIntersecting) return; const s = Math.round((performance.now() - since) / 1000), m = Math.floor(s / 60);
    spent.textContent = `Time is running again. You spent ${[m && count(m, "minute"), (s % 60 || !m) && count(s % 60, "second")].filter(Boolean).join(" and ")} inside 200 milliseconds.${real == null ? "" : ` Your browser answered the real one in ${real ? `${real} ms` : "less than 16 ms"}.`}`;
  }).observe(spent);

  /* ---------- the menu, and links to a part of the page ---------- */

  const menu = $("#menu"), nav = $("#nav"), shut = (back) => { if (!nav.classList.contains("is-open")) return; nav.classList.remove("is-open"); menu.setAttribute("aria-expanded", "false"); menu.textContent = "Menu"; if (back) menu.focus(); };
  menu?.addEventListener("click", () => { if (nav.classList.contains("is-open")) return shut(); nav.classList.add("is-open"); menu.setAttribute("aria-expanded", "true"); menu.textContent = "Close"; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") shut(true); }); addEventListener("pointerdown", (e) => { if (!e.target.closest("#bar")) shut(); });
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return; const id = a.getAttribute("href").slice(1), el = id && document.getElementById(id); if (!el) return; e.preventDefault(); shut();
    const land = () => { history.replaceState(null, "", id === "top" ? location.pathname + location.search : `#${id}`); if (id !== "top") { el.tabIndex = -1; el.style.outline = "none"; el.focus({ preventScroll: true }); } };
    // The big button plays the fall and the first scene, every other link goes there at once
    if (a.id === "push" && Tour.touring && Tour.stops[0]) { scrollTo({ top: 0, behavior: "instant" }); Tour.play(Tour.stops[0].at + Tour.size.vh * 0.86, (whole) => { if (whole) land(); }); } else Tour.go(el, (whole) => { if (whole) land(); });
  });

  /* ---------- the loop ---------- */

  const canvas = $("#stage"); let stage = null, beads = null, sharp = 1, slow = 0, last = 0, lost = false, back = false;
  try { stage = Stage.open(canvas); } catch (e) { console.warn(e); } const small = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  if (stage) { beads = Beads.create(small ? 2400 : 4200); sharp = Math.min(devicePixelRatio || 1, small ? 2 : 1.75); } else $("#short")?.remove();
  function size() { const { W, H } = Tour.size; stage?.size(W, H, sharp); }
  function layout() { if (used) settle(); Tour.measure(); beads?.forget(); size(); }
  function mode(on) { const able = !!stage && !lost; on = on && able; root.classList.toggle("gl", able && (on || !Tour.still.matches)); Tour.mode(on); layout(); }
  $("#short")?.addEventListener("click", () => mode(!Tour.touring)); Race.ready = layout; for (const b of $$("[data-race]")) b.addEventListener("click", () => { shut(); if (stage) Race.open(b); });
  // If the graphics card gives up, the page goes on without the flight until it is back
  canvas.addEventListener("webglcontextlost", () => { back = Tour.touring; lost = true; mode(false); }); canvas.addEventListener("webglcontextrestored", () => { lost = false; mode(back); });
  // While somebody reads and nothing moves, a third of the frames is enough. That is for the battery
  let awake = 0, skip = 0; for (const e of ["pointermove", "pointerdown", "scroll", "keydown"]) addEventListener(e, () => { awake = performance.now(); }, { passive: true });
  function tick(now) {
    requestAnimationFrame(tick); const idle = Tour.touring && !Race.on && now - awake > 6000 && Tour.where.calm === 1; if (idle && ++skip % 3) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (!since && scrollY > 8) since = now; root.classList.toggle("moved", scrollY > (Tour.touring ? innerHeight * 1.2 : 40));
    if (Race.on) Race.frame(dt, now, stage, beads); else Tour.frame(dt, now, stage, beads);
    // A slow computer gets fewer pixels, not fewer pictures
    if (stage && !idle && (Tour.touring || Race.on)) { slow = slow * 0.95 + (dt > 0.024 ? 1 : 0) * 0.05; if (slow > 0.7 && sharp > 0.8) { sharp = Math.max(0.8, sharp * 0.8); slow = 0; size(); } }
  }
  let wait = 0; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(layout, 120); });
  let put = null; mode(!Tour.still.matches); const start = () => { const stayed = put == null || Math.abs(scrollY - put) < 4; layout(); const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el && stayed) { scrollTo({ top: el.id === "top" ? 0 : el.getBoundingClientRect().top + scrollY, behavior: "instant" }); put = scrollY; } };
  start(); document.fonts.load("900 100px Archivo").then(start, () => {}); addEventListener("load", layout); // The page is measured again when something in it grows, or when the typeface arrives late
  if (window.ResizeObserver) { let seen = ""; const line = $("h1 .w"), eye = new ResizeObserver(() => { const now = `${root.scrollHeight} ${line?.offsetWidth}`; if (now !== seen) { seen = now; Tour.measure(); } }); eye.observe($("#main")); if (line) eye.observe(line); }
  requestAnimationFrame(tick); clearTimeout(plain);
})();
