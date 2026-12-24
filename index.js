/* index.js
   Puts the page together: gives every part its request line, watches the scroll, lets the
   visitor drag things about, and runs the one loop that moves the agents. The words are in
   index.html, the look in index.css, the agents in team.js, orders in orders.js, the
   simulation in swarm.js, the arrows in arrows.js and the pictures in pictures.js. */
(() => {
  "use strict";
  const { $, $$, node, text, jobs, projects, repos, places, mention, COUNT, me: owner } = Page, { P, by, still, parts } = Team, { min, max, hypot } = Math;
  const root = document.documentElement; clearTimeout(window.plain); root.classList.add("js");
  const fine = matchMedia("(hover: hover) and (pointer: fine)"), kb = (s) => { const n = new Blob([s]).size; return n < 1000 ? `${n} B` : `${(n / 1000).toFixed(1)} kB`; }, few = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  for (const e of $$("#year")) e.textContent = new Date().getFullYear();

  /* ---------- index.html holds plain words, the frames around them are added here ---------- */

  const toolButton = (name) => node("button", { type: "button", textContent: name, title: `Where else is ${name}?`, onclick: () => ask(`Where did ${owner.call} use ${name}?`) });
  for (const e of $$(".built")) e.replaceChildren(...text(e).split(/\s*,\s*/).filter(Boolean).map(toolButton));
  const KEYS = { h2: "name", h3: "name", ".meta": "role", ".lead": "summary", ul: "points", "p:not([class])": "summary", ".fresh": "new_here", ".built": "built_with", ".go": "link" };
  const name = (el) => { for (const s in KEYS) for (const e of $$(`:scope > ${s}`, el)) if (!e.dataset.key) e.dataset.key = KEYS[s]; };
  projects.forEach(({ el, name: title, draw }) => {
    name(el); $("h2, h3", el).dataset.drag = ""; const words = node("div", { className: "project__text" }, ...el.childNodes), art = node("div", { className: "art" }, Pictures.sheet(draw, title)); art.dataset.key = "picture"; el.classList.add("part"); el.dataset.get = `/work/${Orders.slug(title)}`; el.append(node("div", { className: "part__in" }, words, art));
  });
  for (const r of repos) $("a", r.el).prepend(Pictures.sheet(r.draw, r.name));
  jobs.forEach((j) => {
    const { el } = j, tag = node("p", { className: "job__v" }, node("b", { textContent: `v${j.version}`, ariaHidden: "true" }), j.span ? node("span", { textContent: j.span }) : null), body = node("div", { className: "job__text" }, ...el.childNodes); $("h3", body).dataset.drag = "";
    if (j.fresh.length && j.version > 1) $(".built", body)?.before(node("p", { className: "fresh" }, node("b", { textContent: `New in v${j.version}: ` }), few(j.fresh))); name(body);
    if (j.version < jobs.length) body.append(node("button", { type: "button", className: "link-btn roll", textContent: `Roll back to v${j.version}`, onclick: () => ask(`Roll back to v${j.version}`) }));
    el.classList.add("part", "job"); el.dataset.get = `/experience/${j.version}`; el.append(node("div", { className: "part__in" }, tag, body));
  });
  // Every offer, and "ask me about this one", opens the form with the first words already written
  const draft = (words) => { if (!write) return; msg.value = `Hello ${owner.call},\n\n${words}\n\n`; body(); Orders.point($("#contact")); setTimeout(() => msg.focus({ preventScroll: true }), 900); };
  for (const p of projects) $('.go a[href="#contact"]', p.el)?.addEventListener("click", (e) => { if (!write) return; e.preventDefault(); e.stopImmediatePropagation(); draft(`I have a question about this project: ${p.name}.`); });
  for (const li of $$("#offers li")) { const s = text(li); li.replaceChildren(node("span", { textContent: s }), node("button", { type: "button", className: "link-btn", textContent: "Ask for this", ariaLabel: `Ask for this: ${s}`, onclick: () => draft(`I need this: ${s[0].toLowerCase() === s[0] || /^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1)}.`) })); }
  // Jobs and projects that name one of the tools in data-uses
  if ($("#proof")) { const at = $("#proof"), uses = at.dataset.uses.split(/\s*,\s*/); for (const p of places) { const line = uses.map((u) => mention(p, u)).find(Boolean); if (line) at.append(node("div", {}, node("dt", { textContent: p.name }), node("dd", { textContent: line }))); } if (!at.children.length) at.closest("section").remove(); }

  /* ---------- the tools ---------- */

  const used = $("#used"), boxes = $$(".toolbox"), chips = [], used_ = (t) => places.filter((p) => mention(p, t) != null);
  for (const b of boxes) for (const li of $$(".tools li", b)) { const t = text(li), c = node("button", { type: "button", className: "tool", ariaPressed: "false" }, t); c.dataset.tool = t; c.uses = used_(t); c.home = b; c.nth = chips.length; if (c.uses.length) c.append(node("i", { textContent: c.uses.length, title: `${c.uses.length} on this page` })); li.replaceChildren(c); chips.push(c); }
  function tell(c) {
    for (const o of chips) o.setAttribute("aria-pressed", String(o === c)); const t = c.dataset.tool;
    used.replaceChildren(node("h3", { textContent: t }), c.uses.length ? node("ul", {}, ...c.uses.map((p) => node("li", {}, node("button", { type: "button", className: "link-btn", textContent: p.name, onclick: () => Orders.point(p.el) }), node("span", { textContent: mention(p, t) || (p.kind === "job" ? p.meta : p.lead) })))) : node("p", { textContent: "On my list, but no job or project on this page uses it." }));
  }
  if (chips.length) { $("#toolboxes").addEventListener("pointerover", (e) => { const c = e.target.closest(".tool"); if (c && e.pointerType === "mouse") tell(c); }); $("#toolboxes").addEventListener("click", (e) => { const c = e.target.closest(".tool"); if (c) tell(c); }); tell(chips.slice().sort((a, b) => b.uses.length - a.uses.length)[1] || chips[0]); }
  // Sorting is work for all four: each carries what it can and comes back for more
  let sorting = false;
  Orders.sort = async (how) => {
    if (sorting || !chips.length) return; sorting = true; for (const b of $$("#sorts button")) b.setAttribute("aria-pressed", String(b.dataset.sort === how)); const box = $("#toolboxes"), from = new Map(chips.map((c) => [c, c.getBoundingClientRect()]));
    const order = chips.slice().sort(how === "name" ? (a, b) => a.dataset.tool.localeCompare(b.dataset.tool) : how === "use" ? (a, b) => b.uses.length - a.uses.length || a.nth - b.nth : (a, b) => a.nth - b.nth); $(".toolbox--all", box)?.remove(); for (const b of boxes) b.hidden = how !== "kind";
    if (how === "kind") for (const c of order) { const ul = $(".tools", c.home); let li = [...ul.children].find((l) => !l.firstChild); if (!li) ul.append(li = node("li")); li.append(c); } else { box.append(node("div", { className: "toolbox toolbox--all" }, node("ul", { className: "tools" }, ...order.map((c) => node("li", {}, c))))); for (const b of boxes) $(".tools", b).replaceChildren(); }
    const jobs_ = order.map((c, i) => { const a = from.get(c), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (still.matches || (Math.abs(dx) < 1 && Math.abs(dy) < 1) || !Team.seen(c, 200)) return null; c.style.transform = `translate(${dx}px, ${dy}px)`; return Team.give(Team.list[i % 4], (w) => Team.carry(w, c, { dx, dy, ms: 90 })); }).filter(Boolean); await Promise.all(jobs_); sorting = false;
  };
  $("#sorts")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) Orders.sort(b.dataset.sort); });

  /* ---------- the form, and the request it writes ---------- */

  const write = $("#write"), msg = $("#msg"), who = $("#who"), topic = $("#topic"), note = $("#writeNote"), pre = $("#body");
  function body() {
    if (!write) return []; const miss = [!msg.value.trim() && "message", !who.value.trim() && "name"].filter(Boolean), line = (k, v, bad) => `  <b>"${k}"</b>: <span${bad ? ' class="bad"' : ""}>${JSON.stringify(v).replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;"))}</span>`;
    pre.innerHTML = `<b>POST /messages</b>\n{\n${line("name", who.value, !who.value.trim())},\n${line("about", topic.value)},\n${line("message", msg.value.replace(/\s+/g, " ").slice(0, 160), !msg.value.trim())}\n}\n\n${miss.length ? `<em class="bad">422</em> still needs a ${miss.join(" and a ")}` : '<em class="good">201</em> ready to go'}`; return miss;
  }
  write?.addEventListener("input", () => { body(); note.textContent = "Opens your mail app with everything filled in."; }); body();
  write?.addEventListener("submit", (e) => {
    e.preventDefault(); const miss = body(); if (miss.length) { const el = miss[0] === "message" ? msg : who; note.textContent = miss[0] === "message" ? "Write a message first." : "Add your name, so I know who is asking."; el.focus(); Team.say("reviewer", note.textContent); Team.give("reviewer", async (a) => { await Team.fly(a, () => { const r = el.getBoundingClientRect(); return Team.tip(r.right - 40, r.top + 18); }, 360); a.hop = 1; await Team.stay(a, () => { const r = el.getBoundingClientRect(); return Team.tip(r.right - 40, r.top + 18); }, 1100); }, true); return; }
    const to = $('.ways a[href^="mailto:"]').getAttribute("href"); location.href = `${to}?subject=${encodeURIComponent(topic.value)}&body=${encodeURIComponent(`${msg.value.trim()}\n\n${who.value.trim()}`)}`; note.textContent = "Your mail app should be open now. If it is not, copy the address below."; Team.say("reviewer", "201, created.");
  });
  $("#copyMail")?.addEventListener("click", async (e) => { const b = e.currentTarget, a = text($("a", b.parentElement)); try { await navigator.clipboard.writeText(a); b.textContent = "Copied"; } catch { b.textContent = "Select it"; getSelection().selectAllChildren($("a", b.parentElement)); } setTimeout(() => { b.textContent = "Copy"; }, 1800); });

  // What the response holds for the things that are not plain text
  const json = (el, v) => { if (el) el.json = v; }; json($("#toolboxes"), chips.map((c) => c.dataset.tool)); json($("#proof"), $$("#proof dt").map((e) => text(e))); json($(".ways"), Orders.api("/contact")); json($(".hero__try"), $$("#tries button").map((e) => text(e))); json($(".repos"), repos.map((r) => ({ name: r.name, summary: r.lead }))); json($(".services"), $$("#offers li > span").map((e) => text(e))); json($(".hero__go"), $$(".hero__go a").map((a) => a.getAttribute("href"))); json($(".facts"), Object.fromEntries($$(".facts div").map((d) => [Orders.slug(text($("dt", d))).replace(/-/g, "_"), text($("dd", d))])));

  /* ---------- the parts: request lines, and when the team gets to work ---------- */

  const flood = (part, on) => { const f = $(".flood", part.el); if (!f) return; const r = part.el.getBoundingClientRect(), a = Team.me, [u, v] = Team.point(a); f.style.setProperty("--x", `${a.x + u - r.left}px`); f.style.setProperty("--y", `${a.y + v - r.top}px`); f.classList.toggle("is-on", on); };
  for (const el of $$(".part")) {
    const part = Team.prepare(el), json = JSON.stringify(part.data, null, 2), req = node("button", { type: "button", className: "req", ariaExpanded: "false" }, node("b", { textContent: "GET" }), node("span", { textContent: part.url }), node("i", { textContent: "200" }), kb(json)); req.title = "See the response this was made from"; part.req = req; $(".part__in", el).prepend(req);
    part.done = () => { req.setAttribute("aria-expanded", "false"); $(".flood", el)?.classList.add("is-on"); };
    req.addEventListener("click", () => { if (part.state === "page") { Team.unmake(part); part.hold = true; req.setAttribute("aria-expanded", "true"); $(".flood", el)?.classList.remove("is-on"); } else { part.hold = false; Team.assemble(part); } });
    el.addEventListener("focusin", (e) => { if (part.state !== "page" && e.target !== req) { part.hold = false; Team.finish(part); } });
    // A coloured part goes out when the hand has pressed it: the green runs from the end of the finger
    if ($(".flood", el)) part.stamp = (built) => Team.give(Team.me, async (a) => {
      const beside = (d) => () => { const r = req.getBoundingClientRect(); return Team.touch(r.right - 10 + d, r.top + r.height * 0.5); }; let ready = false; built.then(() => { ready = true; }); a.aim = 1.25;
      await Team.fly(a, beside(44), 640); while (!ready) await Team.stay(a, beside(44 + Math.sin(Team.clock * 5) * 3), 60);
      if (part.state === "busy") { by.reviewer.hop = 1; Team.say("reviewer", "Checked. Over to you.", 1500); await Team.fly(a, beside(0), 260); a.hop = 1; await Team.wait(110); Team.say(a, el === parts[0].el ? "Good. Ship it." : "This part is yours.", 1900); flood(part, true); await Team.wait(300); } a.aim = null;
    });
  }
  parts[0].crew = ["builder", "planner", "painter"];
  const eye = new IntersectionObserver((list) => { for (const e of list) { const p = parts.find((q) => q.el === e.target); p.near = e.isIntersecting; if (p.near && p.state === "raw" && !p.hold && started) { clearTimeout(p.soon); p.soon = setTimeout(() => { if (p.near && !p.hold) Team.assemble(p); }, 90); } } }, { rootMargin: "-14% 0px -20% 0px" }); let started = false;
  addEventListener("beforeprint", () => parts.forEach((p) => Team.finish(p)));

  /* ---------- orders ---------- */

  const input = $("#ask"), order = $("#order"), foot = $("#footTally"), ask = (s) => { input.value = s; Orders.run(s).then(() => { if (input.value === s) input.value = ""; }); };
  order.addEventListener("submit", (e) => { e.preventDefault(); if (input.value.trim()) ask(input.value); else input.focus(); }); $("#tries")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ask(text(b)); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") { Orders.shut(); nav(false); } if (e.key === "/" && !e.target.closest("input, textarea, select")) { e.preventDefault(); input.focus(); } });
  const times = (n) => (n <= 12 ? COUNT[n].toLowerCase() : n), note_ = node("p", { className: "strip", hidden: true }); $(".bar").after(note_);
  Orders.listen = (s) => {
    const { given, shipped, refused } = Orders.tally; if (given) foot.textContent = `You gave the team ${times(given)} ${given === 1 ? "order" : "orders"}. ${shipped === given ? (given === 1 ? "It was done." : "All were done.") : `${COUNT[shipped] || shipped} done, ${times(refused)} turned down.`}`;
    const j = s.version && s.version < jobs.length ? jobs.find((q) => q.version === s.version) : null, say = [j && `You are looking at version ${j.version}, ${j.name}.`, s.only && `Showing only ${s.only.label}.`, s.short && "Details are folded away.", s.hide.length && "Some parts are hidden."].filter(Boolean); note_.hidden = !say.length; root.classList.toggle("has-strip", !!say.length); if (say.length) note_.replaceChildren(say.join(" "), " ", node("button", { type: "button", className: "link-btn", textContent: "Bring everything back", onclick: () => ask("Bring everything back") }));
    $$("[data-count=version]").forEach((e) => { e.textContent = j ? j.version : jobs.length; }); measure();
  };

  /* ---------- the simulation ---------- */

  const dial = (id, out, set) => { const e = $(id); if (!e) return; const f = () => { $(out).textContent = e.value; e.style.setProperty("--fill", `${(e.value - e.min) / (e.max - e.min) * 100}%`); set(+e.value); }; e.addEventListener("input", f); f(); }; dial("#nBuild", "#oBuild", (n) => { Swarm.builders = n; }); dial("#nCheck", "#oCheck", (n) => { Swarm.checkers = n; });
  $("#oQueue")?.addEventListener("change", (e) => { Swarm.queue = e.target.checked; }); $("#send")?.addEventListener("click", () => Swarm.send());
  if ($("#floor") && !still.matches) { const once = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; once.disconnect(); if (Swarm.report().endsWith("ready.")) Swarm.send(); }, { threshold: 0.7 }); once.observe($("#floor")); }
  const cells = { in: $("#sIn"), build: $("#sBuild"), check: $("#sCheck"), tray: $("#sTray"), out: $("#sOut"), lost: $("#sLost"), age: $("#sAge") }, line = $("#swarmSay"); let told = 0, spoke = 0; const shape = (s) => s.replace(/\d+/g, "#");
  function numbers(t) { if (!line || t - told < 0.12) return; const s = Swarm.stats; for (const k in cells) { const v = k === "age" ? `${s.age.toFixed(1)} s` : String(s[k]); if (cells[k].textContent !== v) cells[k].textContent = v; } const r = Swarm.report(), same = shape(line.textContent) === shape(r); if (same || t - spoke > 0.8) { if (line.textContent !== r) line.textContent = r; if (!same) spoke = t; } told = t; }

  /* ---------- pointer: the team watches it, and it can move things ---------- */

  const you = node("span", { className: "you", ariaHidden: "true", textContent: "You" }); document.body.append(you); let held = null;
  addEventListener("pointermove", (e) => {
    P.x = e.clientX; P.y = e.clientY; P.on = true; P.idle = 0; if (e.pointerType === "mouse" && fine.matches) { you.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 18}px)`; you.classList.add("is-on"); }
    if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (!held.go && hypot(dx, dy) < 5) return; if (!held.go) { held.go = true; held.el.classList.add("is-dragged"); root.classList.add("is-dragging"); getSelection()?.removeAllRanges(); } e.preventDefault(); held.now = [held.ox + dx, held.oy + dy]; held.el.style.transform = `translate(${held.now[0] / held.unit}px, ${held.now[1] / held.unit}px) rotate(${max(-7, min(7, dx / 60))}deg)`;
  }, { passive: false });
  addEventListener("pointerdown", (e) => {
    P.x = e.clientX; P.y = e.clientY; P.on = true; P.idle = 0; if (e.pointerType === "touch" || e.button) return; const el = e.target.closest("[data-drag], .art .shape"); if (!el || el.dataset.back || el.classList.contains("is-held") || el.closest(".is-raw, .is-busy")) return;
    const svg = el.closest("svg"), unit = svg ? svg.getScreenCTM().a : 1, [ox, oy] = Team.lost.get(el) || [0, 0]; clearTimeout(el.later); held = { el, x: e.clientX, y: e.clientY, ox, oy, unit, now: null }; e.preventDefault();
  });
  const drop = () => { if (!held) return; const { el, now, unit, go } = held; held = null; root.classList.remove("is-dragging"); if (!go) return; el.classList.remove("is-dragged"); el.style.transform = `translate(${now[0] / unit}px, ${now[1] / unit}px)`; Team.lost.set(el, [now[0], now[1], unit]); el.later = setTimeout(() => Team.mend(el), 650); };
  addEventListener("selectstart", (e) => { if (held) e.preventDefault(); });
  addEventListener("pointerup", (e) => { drop(); if (e.pointerType !== "mouse") setTimeout(() => { P.on = false; }, 1200); }); addEventListener("pointercancel", drop); document.addEventListener("pointerleave", () => { P.on = false; you.classList.remove("is-on"); });
  const LINES = { planner: ["One thing at a time.", "Give me something with an “and” in it.", "I only read the page. Ask it anything."], builder: ["Need something moved?", "Drag the headline. I will put it back.", "I lift with my tip."], painter: ["Say a colour.", "I drew all the pictures below.", "Try “make it pink”."], reviewer: ["No.", "Looks fine to me.", "Ask me to delete something."], me: [`Hello, I’m ${owner.call}.`, "The four arrows work for me.", "They build it. I decide what ships.", "The work is further down. It is better than the hand."] }, turn = {};
  for (const s of $$(".seat, .hand")) s.addEventListener("click", () => { const id = s.dataset.agent, a = by[id]; a.hop = 1; turn[id] = (turn[id] ?? -1) + 1; Team.say(a, LINES[id][turn[id] % LINES[id].length], 2600); });

  /* ---------- the menu ---------- */

  const menu = $("#menu"), nav = (open) => { root.classList.toggle("has-menu", open); menu.setAttribute("aria-expanded", String(open)); }; menu.addEventListener("click", () => nav(!root.classList.contains("has-menu"))); const links = $$(".bar__nav a[href^='#']").filter((a) => $(a.hash) || a.remove()); $("#nav").addEventListener("click", (e) => { if (e.target.closest("a")) nav(false); });
  for (const a of $$('a[href^="#"]')) a.addEventListener("click", (e) => { const t = $(a.hash); if (t?.closest("[hidden]") || t?.hidden) { e.preventDefault(); ask("Bring everything back"); setTimeout(() => Orders.point(t), 1800); } });
  const dark_ = $("#systems"), big = $("#sign"); let marks = []; const measure = () => { if (big) { const r = new Range(); r.selectNodeContents(big); const k = r.getBoundingClientRect().width / parseFloat(getComputedStyle(big).fontSize); if (k) big.style.setProperty("--wide", (k * 1.004).toFixed(3)); } marks = links.map((a) => { const t = $(a.hash), r = t.getBoundingClientRect(); return { a, y: t.hidden ? Infinity : r.top + scrollY }; }).sort((a, b) => a.y - b.y); here(); }, here = () => { const y = scrollY + innerHeight * 0.4, on = marks.filter((m) => m.y <= y).pop()?.a; for (const { a } of marks) a.toggleAttribute("aria-current", a === on); const r = dark_ ? dark_.getBoundingClientRect() : { top: Infinity, bottom: 0 }, over = r.top < innerHeight - 50 && r.bottom > innerHeight - 50, pale = over || root.dataset.tone === "dark"; root.classList.toggle("bar-light", pale); Team.dark = pale; };
  addEventListener("scroll", here, { passive: true });

  /* ---------- one loop ---------- */

  const canvas = $("#agents"), solid = [$(".bar"), $("#nav"), note_, order, $("#ticket")].map((el) => ({ el, round: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 })); let draw = null, last = 0, t = 0, cap = 2, slow = 0; try { draw = Arrows.create(canvas); } catch (e) { console.warn("The agents cannot be drawn in 3D here.", e); }
  const fit = () => { const d = min(cap, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }; fit(); addEventListener("resize", () => { fit(); measure(); }); new ResizeObserver(() => measure()).observe($("#main"));
  function frame(ms) {
    requestAnimationFrame(frame); if (document.hidden) { last = ms; return; } const real = (ms - last) / 1000 || 0.016, dt = min(0.05, max(0.001, real)); last = ms; t += dt;
    slow = real > 0.028 ? slow + 1 : max(0, slow - 0.5); if (slow > 45 && cap > 1) { cap = max(1, min(cap, devicePixelRatio || 1) * 0.75); slow = 0; fit(); }           // too slow for this machine: fewer pixels
    Team.step(dt); Swarm.step(dt); numbers(t); if (P.idle > 2.2) you.classList.remove("is-on"); if (!draw) return; const crowd = Swarm.items(), team = Team.items(); crowd.arrows.push(...team.filter((a) => a.under));
    draw.draw({ w: innerWidth, h: innerHeight, under: crowd, holes: solid.filter(({ el }) => !el.hidden).map(({ el, round }) => { const { left, top, width, height } = el.getBoundingClientRect(); return { left, top, width, height, round }; }), arrows: team.filter((a) => !a.under) });
  }
  requestAnimationFrame((ms) => { last = ms; frame(ms); }); canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", () => location.reload());
  const begin = () => { if (started) return; started = true; if (still.matches) parts.forEach((p) => Team.finish(p)); measure(); for (const p of parts) eye.observe(p.el); }; Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 900))]).then(() => setTimeout(begin, still.matches ? 0 : 450));
  window.Site = { ask, parts, get ready() { return parts[0].state === "page"; } };
})();
