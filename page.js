/* page.js
   Reads index.html: the jobs, the projects, the tools. Nothing about them is written down a
   second time, so a change in the text reaches the sundial, the mobile and the answers by itself. */
const Page = (() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
  const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  // whose page it is: the name in the bar, and the short one
  const sign = $(".bar__name"), me = { name: text(sign), call: sign?.dataset.call || text(sign) };
  // "Backend Developer, New Delhi <span>May 2024 to June 2025</span>" becomes one line with commas
  const parts = (e) => (e ? [...e.childNodes].map((k) => k.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ") : "");
  const sentences = (s) => (s.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) || []).map((t) => t.trim()).filter((t) => t.split(" ").length > 5);

  /* ---------- the jobs and the projects ---------- */

  const read = (el, kind) => ({
    el, kind, name: text($("h2, h3, b", el)),
    meta: parts($(".meta", el)), lead: text($(".lead, a span:not(.card)", el)), points: $$("li, p:not([class])", el).map(text), link: text($(".go", el)), next: text($(".next", el)),
    tools: text($(".built", el)).split(/\s*,\s*/).filter(Boolean),
  });
  const jobs = $$("#joblist > li").map((el) => read(el, "job")), projects = $$(".project").map((el) => read(el, "project")), repos = $$(".repos li").map((el) => read(el, "repo")), places = [...jobs, ...projects, ...repos].filter((p) => p.tools.length || p.kind === "repo"), entries = [...projects, ...repos, ...jobs];
  for (const j of jobs) j.year = (j.meta.match(/\b(?:19|20)\d\d\b/) || [String(new Date().getFullYear())])[0];
  // "June 2025 to September 2026" is 1 year 3 months. Without two dates to read, nothing is said
  const MONTHS = "january february march april may june july august september october november december".split(" "), months = (m, y) => +y * 12 + MONTHS.indexOf(m.toLowerCase());
  for (const j of jobs) { const d = j.meta.match(new RegExp(`(${MONTHS.join("|")}) (\\d{4}) to (?:(${MONTHS.join("|")}) (\\d{4})|now)`, "i")), today = new Date(); if (!d) continue; const n = (d[3] ? months(d[3], d[4]) : today.getFullYear() * 12 + today.getMonth()) - months(d[1], d[2]), y = Math.floor(n / 12), m = n % 12, some = (k, w) => (k ? `${k} ${w}${k === 1 ? "" : "s"}` : ""); j.months = Math.max(1, n); j.open = !d[3]; j.from = months(d[1], d[2]); j.to = j.from + j.months; j.span = `${[some(y, "year"), some(m, "month")].filter(Boolean).join(" ") || "New"}${d[3] ? "" : " so far"}`; }
  // Does this job or project name this tool? Gives the line that says so, "" if the tool is
  // only in its list, title or link, and null if it is not there at all. "GitLab, GitHub" matches either one.
  const safe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  function mention(place, tool) {
    const is = new RegExp(`(^|[^a-z0-9])(${tool.split(/\s*,\s*/).map(safe).join("|")})(?![a-z0-9])`, "i");
    return [place.lead, ...place.points].find((l) => is.test(l)) ?? ([...place.tools, place.name, place.link].some((t) => is.test(t)) ? "" : null);
  }

  /* ---------- words in the text that are worked out from the jobs and the tools ---------- */

  const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"], counted = { jobs: COUNT[jobs.length] || jobs.length, teams: (COUNT[jobs.length] || String(jobs.length)).toLowerCase(), now: jobs[0]?.name, role: jobs[0]?.meta.split(",")[0], since: jobs.length ? Math.min(...jobs.map((j) => +j.year)) : null, tools: $$(".tools li").length };
  for (const e of $$("[data-count]")) if (counted[e.dataset.count] != null) { e.textContent = counted[e.dataset.count]; const next = e.nextSibling; if (/^(one|1)$/i.test(e.textContent) && next?.nodeType === 3) next.data = next.data.replace(/^(\s+\w+?)s\b/, "$1"); }   // one team, two teams

  /* ---------- every line of the page ----------
     Where it comes from, what it says, extra words it should be found by (data-also in the
     HTML) and how much it counts: a sentence is a better answer than a list. */

  const lines = [], add = (from, line, el = null, weight = 1, also = "") => { if (line) lines.push({ from, line, el, also: `${el?.closest("[data-also]")?.dataset.also || ""} ${also}`, weight }); };
  for (const e of $$(".first .lead, .about__say > p")) sentences(text(e)).forEach((s) => add("About", s, e));
  for (const e of $$(".facts div")) add("About", `${text($("dt", e))}: ${text($("dd", e))}`, e, 0.8);
  for (const e of $$("#offers li")) add("What I can take on", text(e), e);
  for (const e of $$("#experience h2")) add("Experience", `${text(e)}.`, e);
  for (const j of jobs) { add(j.name, `${j.name}: ${j.meta}${j.span ? `. ${j.span[0].toUpperCase()}${j.span.slice(1)}.` : ""}`, $(".meta", j.el), 1, "long time"); j.points.filter((p) => p.split(" ").length > 3).forEach((p) => add(j.name, p, j.el)); }
  for (const p of projects) { add(p.name, p.lead, p.el); p.points.forEach((l) => add(p.name, l, p.el)); add(p.name, p.next, p.el, 0.9); }
  for (const p of places) if (p.tools.length) add(p.name, `Built with ${p.tools.join(", ")}`, p.el, 0.6);
  for (const e of $$(".repos li")) add("GitHub", `${text($("b", e))}: ${text($("a span:not(.card)", e))}`, e);
  for (const e of $$(".school")) add("Education", parts(e), e);
  for (const e of $$(".tools")) add("Stack", `${text(e.previousElementSibling)}: ${$$("li", e).map(text).join(", ")}`, e, 0.9);
  for (const e of $$("#contact .head .lead")) add("Contact", sentences(text(e))[0], e);
  $$(".ways div").forEach((e, i) => add("Contact", `${text($("dt", e))}: ${text($("a", e))}`, e, i ? 0.9 : 1));   // the first way is the preferred one

  /* ---------- the search ----------
     Real retrieval over real text: every line is a TF-IDF vector and so is the question, and
     the closest line wins. A word nobody used counts for the nearest one somebody did. */

  // The name of the person is in half of the questions and says nothing about any of them
  const STOP = new Set(`${me.name.toLowerCase()} ${me.call.toLowerCase()} s a an and are as at be been by can did do does for from has have he her his how i in into is it its me my of on or our she so that the their them they this to used use uses using was we were what when where which who why will with you your know knows worked about any ever tell there experience`.split(" "));
  const stem = (w) => w.replace(/(ations|ation|ings|ing|ies|ed|es|s)$/, (m, _, k) => (k > 3 ? (m === "ies" ? "y" : "") : m));
  const words = (s) => (s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]|[a-z0-9]/g) || []).filter((w) => !STOP.has(w)).map(stem);
  const docs = lines.map((l) => words(`${l.from} ${l.line}`)), more = lines.map((l) => words(l.also)), df = new Map(); docs.forEach((d, i) => new Set([...d, ...more[i]]).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
  function vector(list) {
    const v = new Map(); for (const [w, k] of list) v.set(w, Math.max(k, v.get(w) || 0)); let len = 0;
    for (const [w, k] of v) { const x = k * Math.log(1 + docs.length / df.get(w)); v.set(w, x); len += x * x; } len = Math.sqrt(len) || 1; for (const [w, x] of v) v.set(w, x / len); return v;
  }
  // An extra word finds its line equally well however many of them there are
  const vectors = docs.map((d, i) => { const v = vector(d.map((w) => [w, 1])); for (const w of more[i]) v.set(w, Math.max(v.get(w) || 0, 0.42)); return v; }), known = [...df.keys()];
  // One letter wrong, missing, extra or swapped
  const typo = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false; let i = 0; while (a[i] && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); };
  const near = (w) => (df.has(w) ? [[w, 1]] : known.filter((k) => (w.length > 2 && k.startsWith(w)) || (k.length > 3 && w.startsWith(k)) || typo(w, k)).map((k) => [k, 0.7]));
  function search(question) {
    const asked = words(question).map(near), q = vector(asked.flat()), sure = asked.length ? Math.sqrt(asked.filter((n) => n.length).length / asked.length) : 0;
    return vectors.map((v, i) => { let s = 0; for (const [w, x] of q) s += x * (v.get(w) || 0); return { i, s: s * sure * lines[i].weight }; }).sort((a, b) => b.s - a.s);
  }

  /* ---------- a question, and the best answer the page has ---------- */

  const few = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`), tools = $$(".tools li").map(text), uses = (tool) => places.filter((p) => mention(p, tool) != null);
  const toolIn = (s) => tools.find((t) => t.split(/\s*,\s*/).some((n) => new RegExp(`(^|[^a-z0-9])${safe(n)}(?![a-z0-9])`, "i").test(s))) || tools.find((t) => (s.toLowerCase().match(/[a-z]{5,}/g) || []).some((w) => t.toLowerCase().startsWith(w) && (!df.has(w) || stem(t.toLowerCase()) === w)));   // "postgres", but not a word with a meaning of its own on this page, like "graph"
  function answer(q) {
    const tool = toolIn(q);
    if (tool) { const at = uses(tool), line = at.map((p) => mention(p, tool)).find(Boolean), names = at.map((p) => p.name), near = search(q).slice(0, 3).map((h) => h.i); return at.length ? { places: at, near, say: `${/^(where|which|what)\b/i.test(q) ? "" : "Yes. "}${tool} is in ${few(names.length > 5 ? [...names.slice(0, 4), `${names.length - 4} more`] : names)}.`, quote: line, from: at.find((p) => mention(p, tool) === line)?.name, el: at[0].el } : { say: `${tool} is on the tool list, but no job or project on this page uses it.`, el: $("#stack") }; }
    if (!words(q).length) return { say: lines[0].line, from: lines[0].from, el: lines[0].el };   // "who is …?" with nothing but the name
    const hits = search(q), [best] = hits; if (best && best.s > 0.16) { const l = lines[best.i]; return { say: l.line, from: l.from, el: l.el, i: best.i, near: hits.slice(1, 4).map((h) => h.i) }; }
    return { none: true, say: `Nothing on this page answers that. Ask ${me.call} directly.`, el: $("#contact") };
  }

  return { $, $$, node, text, me, lines, jobs, projects, repos, places, entries, mention, uses, few, answer, COUNT };
})();
