/* orders.js
   Understands what the visitor asks the team for, in plain words, and gets it done. An order
   is cut into tasks, each task goes to one agent, and the ticket above the order bar shows how
   far they are. Everything an order changes is in `state`, so Undo is a matter of putting the
   old state back.

   No model reads the orders: it is a list of patterns, and questions are answered by the
   search in page.js. An order may also be an address, such as /tools?q=kafka. */
const Orders = (() => {
  "use strict";
  const { $, $$, node, text, jobs, projects, repos, entries, places, mention, lines, words, search, COUNT, me: owner } = Page, { say, fly, stay, tip, by, seen, wait, still, parts } = Team, give = (who, job) => Team.give(who, job, true);
  const root = document.documentElement, main = $("#main"), ticket = $("#ticket"), input = $("#ask");

  /* ---------- the parts of the page, by the words people use for them, in the order of index.html ---------- */

  const GROUPS = [
    { id: "work", name: "Work", is: /\b(work|projects?|portfolio|github|repos?|kaam)\b/, els: [$("#work"), $("#more")] },
    { id: "about", name: "About", is: /\b(offers?|about|services?|bio)\b/, els: [$("#about")] },
    { id: "experience", name: "Experience", is: /\b(experiences?|jobs?|career|history|companies|naukri|versions?)\b/, els: [$("#experience")] },
    { id: "systems", name: "Agents", is: /\b(agents?|team|simulation|swarm|systems?|queue demo)\b/, els: [$("#systems"), $(".proof")] },
    { id: "stack", name: "Stack", is: /\b(stack|tools?|skills?|tech(nologies)?)\b/, els: [$("#stack")] },
    { id: "contact", name: "Contact", is: /\b(contact|message|form)\b/, els: [$("#contact")] },
  ].map((g) => ({ ...g, els: g.els.filter(Boolean) })).filter((g) => g.els.length);
  const HUES = { green: ["#c3f26b", "#f6f7f3"], pink: ["#ffb3da", "#fff4fa"], red: ["#ff9c8c", "#fff5f3"], orange: ["#ffb56e", "#fff8f0"], yellow: ["#ffe056", "#fffcec"], blue: ["#a3c8ff", "#f2f7ff"], purple: ["#cfbcff", "#f8f5ff"], teal: ["#82e6dd", "#f0fbfa"], white: ["#e4e7e2", "#ffffff"], grey: ["#c8cdd3", "#f4f5f6"], brown: ["#dcb893", "#fbf6f1"] };
  const SAME = { violet: "purple", lilac: "purple", lavender: "purple", cyan: "teal", turquoise: "teal", mint: "teal", gold: "yellow", gray: "grey", silver: "grey", rose: "pink", magenta: "pink", lime: "green", navy: "blue", gulabi: "pink", laal: "red", neela: "blue", hara: "green", peela: "yellow", narangi: "orange", baingani: "purple" };
  // Words that stand for many: what counts as "AI" and so on. General terms only, no names of projects
  const MEANS = { ai: "ai|llms?|rag|gen ?ai|langchain|langgraph|agents?|agentic|embeddings?|language model|facial recognition|speech-to-text|knowledge graph", cloud: "aws|azure|ec2|s3|cloudfront|rds|docker|cloudwatch|deployed", data: "sql|postgres(?:ql)?|mysql|mongodb|redis|duckdb|pandas|csv|chromadb|neo4j|database", "real time": "kafka|websockets?|webrtc|real-time|live", security: "jwt|role-based|tenant(?:s|-level)?|isolation|oauth2?", api: "apis?|rest|graphql|endpoints?|fastapi", queue: "kafka|celery|rabbitmq|queue|background" };
  const ALSO = [[/\b(gen ?ai|artificial intelligence|machine learning|ml|llms?)\b/, "ai"], [/\breal-?time\b/, "real time"], [/\b(databases?|db)\b/, "data"], [/\bapis\b/, "api"], [/\b(devops|deployment)\b/, "cloud"], [/\b(queues|async|background)\b/, "queue"]];
  const safe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"), everything = (e) => [e.name, e.meta, e.lead, ...e.points, e.tools.join(", ")].join(" \n ");
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`), few = (a, n = 3) => (a.length > n ? `${a.slice(0, n).join(", ")} and ${a.length - n} more` : list(a));

  /* ---------- the state of the page ---------- */

  const fresh = () => ({ tone: "light", hue: "green", zoom: 0, short: false, raw: false, only: null, hide: [], order: GROUPS.map((g) => g.id), version: 0 });
  let state = fresh(), listen = () => {}; const marks = typeof Highlight === "function" && CSS.highlights;
  const finds = (o, e) => new RegExp(`(^|[^a-z0-9])(${o.find})(?![a-z0-9])`, "i").test(everything(e));

  function render(next) {
    const was = state; state = next; const [ground, paper] = HUES[next.hue], night = next.tone === "dark"; root.dataset.tone = next.tone; root.style.setProperty("--ground", ground); if (night) root.style.removeProperty("--paper"); else root.style.setProperty("--paper", paper); $("meta[name=theme-color]").content = night ? "#14161c" : paper;
    root.style.setProperty("--zoom", 1 + next.zoom * 0.12); root.toggleAttribute("data-short", next.short);
    if (was.order !== next.order) for (const id of next.order) for (const el of GROUPS.find((g) => g.id === id)?.els || []) main.append(el);
    const newest = next.version || jobs.length; for (const e of entries) e.el.hidden = (next.only && !finds(next.only, e)) || (e.kind === "job" && e.version > newest) || false;
    for (const g of GROUPS) for (const el of g.els) { const mine = entries.filter((e) => el.contains(e.el)), empty = next.only && (mine.length ? mine.every((e) => e.el.hidden) : g.id === "about" || g.id === "systems"); el.hidden = next.hide.includes(g.id) || !!empty; }
    const known = next.version && next.version < jobs.length ? jobs.find((j) => j.version === next.version).known : null; for (const t of $$(".tool")) t.classList.toggle("is-later", !!known && !known.some((k) => t.dataset.tool.split(/\s*,\s*/).some((n) => n.toLowerCase() === k.toLowerCase())));
    if (marks) { marks.delete("found"); if (next.only) { const re = new RegExp(`(^|[^a-z0-9])(${next.only.find})(?![a-z0-9])`, "gi"), found = []; for (const e of entries) if (!e.el.hidden) { const w = document.createTreeWalker(e.el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (!n.parentElement.closest(".raw, .req")) for (const m of n.data.matchAll(re)) { const r = new Range(), a = m.index + m[1].length; r.setStart(n, a); r.setEnd(n, a + m[2].length); found.push(r); } } marks.set("found", new Highlight(...found)); } }
    listen(state);
  }

  // Colours change in a circle that grows from the tip of whoever paints
  async function repaint(a, next) {
    await fly(a, () => [innerWidth * 0.5, innerHeight * 0.42], 420); a.grip = 1;
    if (!document.startViewTransition || still.matches) { render(next); a.grip = 0; return; }
    const x = a.x, y = a.y, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), v = document.startViewTransition(() => render(next)); try { await v.ready; root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 640, easing: "cubic-bezier(.3,0,.2,1)", pseudoElement: "::view-transition-new(root)" }); await v.finished; } catch { /* the page has changed all the same */ } a.grip = 0; a.hop = 1;
  }
  const placeOf = (el) => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 84);
  // Blocks glide from where they were to where they are now, with an agent on the first of them
  const blocks = () => $$(".part, .swarm, .work__head, .jobs__head, .school").filter((e) => seen(e, 120)); let turn = Promise.resolve();
  const relayout = (a, next, goal, keep) => (turn = turn.then(async () => {
    const lead = blocks()[0]; if (lead && a) await fly(a, () => { const r = lead.getBoundingClientRect(); return tip(r.left + 40, Team.clamp(r.top + 20, 90, innerHeight * 0.6)); }, 260);
    const anchor = keep && blocks().find((e) => e.getBoundingClientRect().bottom > 120), y = anchor?.getBoundingClientRect().top, old = new Map(blocks().map((e) => [e, e.getBoundingClientRect()])); render(next());
    const g = typeof goal === "function" ? goal() : goal; if (g && !g.hidden) scrollTo({ top: placeOf(g), behavior: "instant" }); else if (anchor && !anchor.hidden && scrollY > 4) scrollBy({ top: anchor.getBoundingClientRect().top - y, behavior: "instant" }); if (still.matches) return;
    const now = blocks(), T = 560, easing = "cubic-bezier(.3,1.25,.4,1)"; for (const e of now) { const p = old.get(e), q = e.getBoundingClientRect(), d = p ? p.top - q.top : 0; if (p && Math.abs(d) < innerHeight) { if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: T, easing }); } else e.animate([{ transform: "translateY(90px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: T, easing }); }
    if (a && now[0]) await stay(a, () => { const r = now[0].getBoundingClientRect(); return tip(r.left + 40, Team.clamp(r.top + 20, 90, innerHeight - 160)); }, T);
  }));
  const goTo = (el) => { scrollTo({ top: placeOf(el), behavior: still.matches ? "instant" : "smooth" }); };

  /* ---------- the answers ---------- */

  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function api(path) {
    const [where, query = ""] = path.replace(/^(get|post)\s+/i, "").replace(/\/$/, "").split("?"), p = where.toLowerCase().split("/").filter(Boolean), want = new URLSearchParams(query), term = want.get("q") || want.get("tool") || "";
    const full = (e) => ({ name: e.name, ...(e.kind === "job" && { version: e.version }), ...(e.meta && { role: e.meta }), ...(e.lead && { summary: e.lead }), ...(e.points.length && { points: e.points }), ...(e.tools.length && { built_with: e.tools }) }), fit = (l) => (term ? l.filter((x) => JSON.stringify(x).toLowerCase().includes(term.toLowerCase())) : l);
    if (!p.length) return { "try": [`/${owner.home}`, "/work", `/work?q=${encodeURIComponent((projects[0]?.tools[1] || "api").toLowerCase())}`, "/experience", "/experience/1", "/tools?q=sql", "/contact"] };
    if (p[0] === owner.home) return { name: owner.name, about: text($(".hero .lead")), offers: $$("#offers li").map((e) => text($("span", e) || e)) };
    if (p[0] === "work") { const l = [...projects, ...repos]; if (p[1]) { const e = l.find((x) => slug(x.name) === p[1]); return e ? full(e) : null; } return fit(l.map(full)); }
    if (p[0] === "experience" || p[0] === "jobs") { if (p[1]) { const e = jobs.find((x) => String(x.version) === p[1].replace("v", "") || slug(x.name) === p[1]); return e ? full(e) : null; } return fit(jobs.map(full)); }
    if (p[0] === "tools") return fit($$(".tool").map((e) => ({ name: e.dataset.tool, used_in: places.filter((x) => mention(x, e.dataset.tool) != null).map((x) => x.name) })));
    if (p[0] === "contact") return Object.fromEntries($$(".ways div").map((d) => [slug(text($("dt", d))), text($("a", d))]));
    return null;
  }
  const tools = () => $$(".tool").map((e) => e.dataset.tool), hasTool = (s) => tools().find((t) => t.split(/\s*,\s*/).some((n) => new RegExp(`(^|[^a-z0-9])${safe(n)}(?![a-z0-9])`, "i").test(s))) || tools().find((t) => (s.toLowerCase().match(/[a-z]{5,}/g) || []).some((w) => t.toLowerCase().startsWith(w)));
  function answer(q) {
    const tool = hasTool(q); if (tool) { const at = places.filter((p) => mention(p, tool) != null), line = at.map((p) => mention(p, tool)).find(Boolean); if (at.length) return { code: 200, say: `${/^(where|which|what)\b/i.test(q) ? "" : "Yes. "}${tool} is in ${few(at.map((p) => p.name))}.${line ? ` “${line}”` : ""}`, el: at[0].el }; return { code: 200, say: `${tool} is on the tool list, but no job or project on this page uses it.`, el: $("#stack") }; }
    if (!words(q).length) return { code: 200, say: lines[0].line, from: lines[0].from, el: lines[0].el };   // "who is …?" with nothing but the name
    const [best] = search(q); if (best && best.s > 0.16) { const l = lines[best.i]; return { code: 200, say: l.line, from: l.from, el: l.el }; }
    return { code: 404, say: `Nothing on this page answers that. Ask ${owner.call} directly.`, el: $("#contact") };
  }

  /* ---------- from words to tasks ---------- */

  const no = (code, words) => ({ who: "reviewer", label: "stops the order", no: code, words });
  const CUT = /\s*(?:,|;|\bthen\b|\band\b|\baur\b|\bphir\b|&)\s*/i;
  function plan(raw) {
    const s = raw.trim().toLowerCase().replace(/[“”"]/g, ""); if (/^(get\s+|post\s+)?\//.test(s)) return [{ who: "planner", label: `calls ${s.replace(/^(get|post)\s+/, "")}`, api: raw.trim() }];
    if (/\b(ignore|forget|disregard|override)\b.*\b(instructions?|rules?|prompts?|above)\b|system prompt|\bsudo\b|rm -rf|drop table|<script|jailbreak/.test(s)) return [no(403, "Nice try. This team only takes orders about the page.")];
    if (/\b(delete|destroy|erase|fire|kill|drop|mita)\b/.test(s)) return [no(403, `Nothing about ${owner.call} gets deleted. You can say “hide experience”, and I will let that through.`)];
    const whole = one(s); if (whole.length && whole[0].sure) return whole; const cuts = s.split(CUT).filter(Boolean); if (cuts.length > 1) { const all = cuts.map(one); if (all.every((t) => t.length)) return all.flat(); } return whole;
  }
  const only = (label, find) => { const hit = entries.filter((e) => finds({ find }, e)); return hit.length ? [{ who: "builder", label: `keeps only ${label}`, patch: { only: { label, find }, version: 0 }, goal: () => $$(".project, .more, .jobs").find((e) => !e.hidden && !e.closest("[hidden]")), words: `${hit.length} of ${entries.length} entries match: ${few(hit.map((e) => e.name))}.` }] : []; };
  const lead = (g) => ({ who: "planner", label: `leads the way to ${g.name}`, goal: g.els[0], look: true });
  function one(s) {
    s = s.trim(); const group = GROUPS.filter((g) => g.is.test(s)).sort((a, b) => s.search(a.is) - s.search(b.is))[0], ask = /^(what|which|where|who|when|why|how|does|do|is|are|can|has|have|did|kya|kaun|kahan|current)\b|\?$/.test(s);
    if (!s) return []; if (/^(undo|go back|wapas)\b/.test(s)) return [{ who: "builder", label: "takes the last order back", undo: true, sure: true }];
    if (/\b(reset|start over|back to normal|everything back|clear( all)?|original|latest( version)?|show (me )?(everything|all)|sab dikhao)\b/.test(s)) return [{ who: "builder", label: "puts everything back", patch: { ...fresh() }, keep: true, sure: true }];
    if (/\b(dance|party|celebrate|dj|nacho)\b/.test(s)) return [{ who: "painter", label: "starts it", party: true, words: "Back to work in five seconds." }];
    let m = s.match(/(\d+)\s*(?:more\s+)?(agents?|builders?|reviewers?)/); if (m && $("#systems")) return [{ who: "planner", label: `sets ${m[1]} ${m[2]} to work`, swarm: [m[2][0] === "r" ? "nCheck" : "nBuild", +m[1]], goal: $("#systems") }];
    m = s.match(/\bv(?:ersion)?\s*(\d+)\b/) || s.match(/\b((?:19|20)\d\d)\b/); if (m && !ask && !/kaafi/.test(s)) { const n = +m[1], j = n > 1900 ? jobs.find((x) => +x.year <= n) : jobs.find((x) => x.version === n); if (j) return [{ who: "builder", label: `rolls back to version ${j.version}`, patch: { version: j.version, only: null }, goal: $("#experience"), words: j.version === jobs.length ? `Version ${j.version} is the latest.` : `This is me at ${j.name}: ${j.known.length} tools on my lists by then. Say “latest” to come back.` }]; return [no(404, `There is no version ${m[1]}. They go from 1 to ${jobs.length}.`)]; }
    if (!ask && /\b(json|raw|api|response|code)\b/.test(s) && /\b(json|raw|response|show|see|view|dikhao)\b/.test(s)) return [{ who: "builder", label: "turns the page back into the response", patch: { raw: true }, sure: true, words: "This is what the team started from. Say “page” to have it built again." }];
    if (/^(show (me )?)?(the )?(page|ui|design|normal)( again| back)?$/.test(s)) return [{ who: "builder", label: "builds the page again", patch: { raw: false } }];
    if (group && /^(go( to)?|take me|jump|scroll|open|jao)\b/.test(s)) return [lead(group)];
    const hue = Object.keys({ ...HUES, ...SAME }).find((c) => new RegExp(`\\b${c}\\b`).test(s)); if (/\b(dark|night|black|kaala|kala|raat)\b/.test(s)) return [{ who: "painter", label: "paints the page dark", patch: { tone: "dark", ...(hue && { hue: SAME[hue] || hue }) } }]; if (/\b(light|day|bright|safed|din)\b/.test(s) && !/weight/.test(s)) return [{ who: "painter", label: "paints the page light", patch: { tone: "light" }}]; if (hue && !ask) return [{ who: "painter", label: `paints the page ${hue}`, patch: { hue: SAME[hue] || hue }}];
    if (/\b(bigger|larger|zoom in|increase|bada|bade)\b/.test(s)) return [{ who: "painter", label: "makes the text bigger", patch: (o) => ({ zoom: Math.min(3, o.zoom + 1) }), keep: true }]; if (/\b(smaller|zoom out|decrease|chh?ote)\b/.test(s)) return [{ who: "painter", label: "makes the text smaller", patch: (o) => ({ zoom: Math.max(-1, o.zoom - 1) }), keep: true }];
    if (/\b(short(er|en)?|brief|summar(y|ise|ize)|tl;?dr|quick|\d+[- ]?(s|sec|second|seconds|min|minute)s?|chh?ota)\b/.test(s)) return [{ who: "builder", label: "folds the details away", patch: { short: true }, keep: true, words: "One line per project and job. Say “longer” to get the details back." }]; if (/\b(long(er)?|full|details?|expand|lamba|poora)\b/.test(s) && !ask) return [{ who: "builder", label: "brings the details back", patch: { short: false }, keep: true }];
    if (group && /\b(hide|without|remove|skip|collapse|hatao|chhupao)\b/.test(s)) return [{ who: "builder", label: `hides ${group.name}`, patch: (o) => ({ hide: [...o.hide, group.id] }), keep: true }]; if (group && /\b(unhide|bring back)\b/.test(s)) return [{ who: "builder", label: `brings ${group.name} back`, patch: (o) => ({ hide: o.hide.filter((h) => h !== group.id) }), goal: group.els[0] }];
    if (group && /\b(first|top|up|last|bottom|end|above|before|below|under|after|upar|pehle|neeche)\b/.test(s) && !ask) { const other = GROUPS.find((g) => g !== group && g.is.test(s.split(/\b(?:above|before|below|under|after)\b/)[1] || "")); const end = !other && /\b(last|bottom|end|neeche)\b/.test(s), low = /\b(below|under|after)\b/.test(s), move = (o) => { const rest = o.order.filter((i) => i !== group.id); rest.splice(other ? rest.indexOf(other.id) + (low ? 1 : 0) : end ? rest.length : 0, 0, group.id); return { order: rest, hide: o.hide.filter((h) => h !== group.id) }; }; return [{ who: "builder", label: `moves ${group.name} ${other ? `${low ? "below" : "above"} ${other.name}` : end ? "to the end" : "to the top"}`, patch: move, goal: group.els[0], sure: true }]; }
    m = s.match(/^(?:sort|arrange|order)\b.*?(a to z|a-z|alphabet|name|used|use|kind|type)/); if (m && $("#stack")) return [{ who: "builder", label: "sorts the tools, and the others help", sort: /us/.test(m[1]) ? "use" : /kind|type/.test(m[1]) ? "kind" : "name", goal: $("#stack") }];
    if ($("#contact") && /\b(hire|recruit|freelance|call him|email|e-mail|get in touch)\b/.test(s) && !ask) return [{ who: "planner", label: "opens the contact form", goal: $("#contact"), look: true, words: "Good choice. Write a line, and your mail app does the rest." }];
    if (/\b(resume|résumé|cv)\b/.test(s)) return [{ who: "builder", label: "fetches the résumé", cv: true }];
    if (ask) return [{ who: "planner", label: "looks it up", ask: s }];
    const bare = s.replace(/^(please\s+)?(show( me)?|only|just|filter( by)?|see|find|with|sirf|dikhao)\s+/g, "").replace(/^(only|just|the|his|all|sirf)\s+/, "").replace(/\s+(only|please|projects?|work|jobs?|experience|stuff|entries|wala|wale|dikhao|kaam|ka|ki|ke)\b/g, "").replace(/\b(projects?|work|jobs?)\b.*(using|with|in)\s+/, "").trim(), means = MEANS[bare] ? bare : ALSO.find(([re]) => re.test(bare))?.[1];
    if (means) return only({ ai: "AI", api: "API" }[means] || means, MEANS[means]).map((t) => ({ ...t, label: `keeps only ${({ ai: "AI", api: "API" })[means] || means} work` }));
    if (group && (bare === "" || group.is.test(bare) && bare.split(" ").length < 3)) return [lead(group)];
    const tool = hasTool(bare); if (tool) return only(tool, [...tool.split(/\s*,\s*/), bare].map(safe).join("|")); if (bare.length > 2) { const hit = only(bare, safe(bare)); if (hit.length && hit[0]) return hit; const [best] = search(bare); if (best && best.s > 0.3) return [{ who: "planner", label: "looks it up", ask: bare }]; }
    return [];
  }

  /* ---------- the ticket ---------- */

  const WORDS = { 200: "OK", 202: "Accepted", 403: "Forbidden", 404: "Not found", 422: "Did not understand" }, tally = { given: 0, shipped: 0, refused: 0 }; let past = [], hideAt = 0, line = Promise.resolve();
  const status = (t, code) => { t.code.className = `code code--${String(code)[0]}`; t.code.textContent = `${code} ${WORDS[code]}`; };
  function open(words, verb = "POST /orders") {
    clearTimeout(hideAt); const code = node("b", { className: "code" }), rows = node("ul"), say_ = node("p", { className: "ticket__say" }), foot = node("p", { className: "ticket__foot" }), close = node("button", { type: "button", className: "ticket__x", ariaLabel: "Close", textContent: "×", onclick: shut });
    say_.setAttribute("role", "status"); ticket.replaceChildren(node("p", { className: "ticket__head" }, node("span", { textContent: verb }), code, close), node("p", { className: "ticket__ask", textContent: words }), rows, say_, foot); ticket.hidden = false; root.classList.add("has-ticket"); return { code, rows, say: say_, foot };
  }
  function shut() { clearTimeout(hideAt); ticket.hidden = true; root.classList.remove("has-ticket"); }
  const later = (ms) => { clearTimeout(hideAt); hideAt = setTimeout(() => { if (ticket.matches(":hover, :focus-within")) later(2500); else shut(); }, ms); };
  const step = (row, st) => { row.className = `is-${st}`; };

  async function perform(t, row, out) {
    step(row, "run"); const a = by[t.who]; if (t.words && !t.no) out.words.push(t.words);
    if (t.no) { out.code = t.no; out.words.push(t.words); say(a, "No."); if (t.no === 403) wag(); await give(a, async () => { await fly(a, () => { const r = ticket.getBoundingClientRect(); return tip(r.left + r.width * 0.5, r.top + 26); }, 260); const x = a.x, y = a.y; await Team.tween(620, (p) => { a.act = Team.clock; a.x = x + Math.sin(p * 26) * 16 * (1 - p); a.y = y; }); a.act = Team.clock; }); step(row, "no"); return; }
    if (t.ask) { await give(a, () => fly(a, () => [innerWidth * 0.5, innerHeight * 0.3], 360)); const r = answer(t.ask); out.code = r.code; out.words.push(r.say); out.el = r.el; step(row, r.code === 200 ? "ok" : "no"); return; }
    if (t.api) { const data = api(t.api); await give(a, () => fly(a, () => [innerWidth * 0.5, innerHeight * 0.3], 300)); out.code = data ? 200 : 404; if (data) out.json = JSON.stringify(data, null, 2); else out.words.push("There is nothing at that address. Send / to see the ones that work."); step(row, data ? "ok" : "no"); return; }
    if (t.undo) { const b = past.pop(); if (!b) { out.words.push("There is nothing to take back."); step(row, "no"); return; } await apply(a, b, { keep: true }); step(row, "ok"); return; }
    if (t.party) { Swarm.cheer(); for (const b of Team.all) give(b, async () => { const x = b.x, y = b.y; await Team.tween(1500, (p) => { b.act = Team.clock; b.x = x + Math.sin(p * 12 + b.i) * 40; b.y = y - Math.abs(Math.sin(p * 12 + b.i)) * 90; b.hop = 0.5; }); }); await wait(1500); step(row, "ok"); return; }
    if (t.sort) { goTo(t.goal); const p = parts.find((q) => q.el === t.goal); if (p) Team.finish(p); for (let k = 0; k < 24 && !seen($("#toolboxes")); k++) await wait(60); await Orders.sort(t.sort); step(row, "ok"); return; }
    if (t.swarm) { const el = $(`#${t.swarm[0]}`); el.value = t.swarm[1]; el.dispatchEvent(new Event("input", { bubbles: true })); goTo(t.goal); out.words.push(+el.value === t.swarm[1] ? "Watch who ends up waiting." : `${el.value} is as many as fit on the floor.`); await give(a, () => fly(a, () => [innerWidth * 0.5, innerHeight * 0.4], 500)); $("#send").click(); step(row, "ok"); return; }
    if (t.cv) { $(".bar__cv").click(); await wait(300); step(row, "ok"); return; }
    if (t.look) { goTo(t.goal); await give(a, async () => { await wait(350); await fly(a, () => { const r = ($("h2", t.goal) || t.goal).getBoundingClientRect(); return tip(r.left + Math.min(r.width, 340), Team.clamp(r.top + r.height * 0.6, 80, innerHeight - 160)); }, 520); a.hop = 1; await stay(a, () => [a.x, a.y], 500); }); step(row, "ok"); return; }
    await apply(a, t.patch, t); step(row, "ok");
  }
  const wag = () => give("me", async (a) => { say(a, "Not that one.", 2200); await fly(a, () => { const r = ticket.getBoundingClientRect(); return [r.left + r.width * 0.72, r.top - 34]; }, 420); await Team.tween(1300, (p) => { a.act = Team.clock; a.aim = Math.sin(p * 25) * 0.5 * (1 - p * 0.6); }); a.aim = null; });
  // `patch` is what changes. It is read as late as possible, because tasks run side by side
  async function apply(a, patch, { goal, keep } = {}) {
    const read = (s) => (typeof patch === "function" ? patch(s) : patch), want = read(state), same = (k) => JSON.stringify(want[k]) === JSON.stringify(state[k]), paints = ["tone", "hue"].filter((k) => k in want && !same(k)), rest = Object.keys(want).filter((k) => k !== "tone" && k !== "hue" && !same(k));
    if (rest.length) { await give(a, () => relayout(a, () => { const w = read(state); return { ...state, ...Object.fromEntries(rest.map((k) => [k, w[k]])) }; }, goal, keep)); if (rest.includes("raw")) await response(want.raw); }
    else if (goal && !paints.length) goTo(typeof goal === "function" ? goal() : goal);
    if (paints.length) await give("painter", () => (turn = turn.then(() => repaint(by.painter, { ...state, ...Object.fromEntries(paints.map((k) => [k, want[k]])) }))));
  }
  // The whole page as the response it came from, and back
  async function response(on) {
    for (const p of parts) { p.hold = on; if (on) { Team.finish(p); Team.unmake(p); } else if (seen(p.el)) Team.assemble(p); } if (on) await wait(300);
  }

  // An order given while the team is busy waits its turn
  const run = (words) => (line = line.then(() => fill(words)).catch((e) => console.error(e)));
  async function fill(words) {
    words = words.trim(); if (!words) return; const t0 = performance.now(), tasks = plan(words), isApi = !!tasks[0]?.api, t = open(words, isApi ? `GET ${words.replace(/^(get|post)\s+/i, "")}` : "POST /orders"), before = state, out = { code: 200, words: [], el: null, json: "" }; tally.given++; status(t, 202);
    const p = by.planner; await give(p, async () => { await fly(p, () => { const r = ticket.getBoundingClientRect(); return tip(r.left + 60, r.top + 58); }, 240); await stay(p, () => { const r = ticket.getBoundingClientRect(); return tip(r.left + 60 + ((performance.now() - t0) % 400) * 0.3, r.top + 58); }, 200); });
    if (!tasks.length) { status(t, 422); t.say.textContent = `I did not get that. Things I can do: paint the page any colour, show only one kind of work, make it shorter, move a part to the top, or answer a question about ${owner.call}.`; tally.refused++; say("planner", "Say that again?"); listen(state); later(11000); return; }
    const rows = tasks.map((k) => node("li", { className: "is-wait", style: `--who: var(--${k.who})` }, node("i"), node("b", { textContent: by[k.who].name }), ` ${k.label}`)); t.rows.replaceChildren(...rows);
    await Promise.all(tasks.map((k, i) => perform(k, rows[i], out))); const r = by.reviewer; if (out.code === 200) await give(r, async () => { await fly(r, () => { const b = t.code.getBoundingClientRect(); return tip(b.left + b.width * 0.5, b.bottom - 4); }, 300); r.hop = 1; });
    status(t, out.code); t.say.textContent = out.words.join(" "); if (out.json) t.say.replaceWith(node("pre", { className: "ticket__json", tabIndex: 0, textContent: out.json })); if (out.code === 200) tally.shipped++; else tally.refused++;
    const changed = before !== state && !tasks.some((k) => k.undo); if (changed) past.push(before); if (past.length > 20) past.shift();
    if (changed) t.foot.append(node("button", { type: "button", textContent: "Undo", onclick: () => run("undo") })); if (out.el && out.el.isConnected) t.foot.append(node("button", { type: "button", textContent: out.code === 404 ? `Write to ${owner.call}` : "Take me there", onclick: () => { shut(); point(out.el); } })); t.foot.append(node("span", { textContent: `${((performance.now() - t0) / 1000).toFixed(1)} s` }));
    listen(state); later(out.json || out.el ? 18000 : 7500);
  }
  // Scroll to something and have an agent stand next to it for a moment
  function point(el) { const b = el.closest("[hidden]"); if (b) render({ ...fresh(), tone: state.tone, hue: state.hue, zoom: state.zoom }); goTo(el.closest(".part") || el); const a = by.planner; give(a, async () => { await wait(500); await fly(a, () => { const r = el.getBoundingClientRect(); return tip(r.left + 30, Team.clamp(r.top + 40, 90, innerHeight - 170)); }, 420); a.hop = 1; await stay(a, () => { const r = el.getBoundingClientRect(); return tip(r.left + 30, Team.clamp(r.top + 40, 90, innerHeight - 170)); }, 1100); }); }

  return { run, plan, render, point, slug, tally, answer, api, shut, set listen(f) { listen = f; }, get state() { return state; }, sort: async () => {} };
})();
