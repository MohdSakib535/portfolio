/* page.js
   Reads index.html: the jobs, the projects, the tools. Nothing about them is written down a
   second time, so a change in the text reaches the crowd, the search and the tool list by
   itself. */
const Page = (() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
  const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  // "Backend Developer, New Delhi <span>May 2024 to June 2025</span>" becomes one line with commas
  const parts = (e) => (e ? [...e.childNodes].map((k) => k.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ") : "");
  const sentences = (s) => (s.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) || []).map((t) => t.trim()).filter((t) => t.split(" ").length > 5);

  /* ---------- the jobs and the projects ---------- */

  const read = (el, kind) => ({
    el, kind, name: text($("h2, h3", el)), say: el.dataset.say || "", draw: el.dataset.draw || "",
    meta: parts($(".meta", el)), lead: text($(".lead", el)), points: $$("li, p:not([class])", el).map(text), link: text($(".go", el)),
    tools: text($(".built", el)).split(/\s*,\s*/).filter(Boolean),
  });
  const jobs = $$("#joblist > li").map((el) => read(el, "job")), projects = $$(".project").map((el) => read(el, "project")), places = [...jobs, ...projects].filter((p) => p.tools.length);
  for (const j of jobs) j.year = (j.meta.match(/\b(?:19|20)\d\d\b/) || [String(new Date().getFullYear())])[0];

  // Does this job or project name this tool? Gives the line that says so, "" if the tool is
  // only on its list, and null if it is not there at all. "GitLab, GitHub" matches either one.
  const safe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  function mention(place, tool) {
    const is = new RegExp(`(^|[^a-z0-9])(${tool.split(/\s*,\s*/).map(safe).join("|")})(?![a-z0-9])`, "i");
    return [place.lead, ...place.points, place.link].find((l) => is.test(l)) ?? (place.tools.some((t) => is.test(t)) ? "" : null);
  }

  /* ---------- numbers in the text that count something on the page ---------- */

  const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"], counted = { jobs: COUNT[jobs.length] || jobs.length, since: jobs.length ? Math.min(...jobs.map((j) => +j.year)) : null, tools: $$(".tools li").length };
  for (const e of $$("[data-count]")) if (counted[e.dataset.count] != null) e.textContent = counted[e.dataset.count];

  /* ---------- every line of the page ----------
     Where it comes from, what it says, extra words it should be found by (data-also in the
     HTML) and how much it counts: a sentence is a better answer than a list. */

  const lines = [], add = (from, line, el = null, weight = 1) => { if (line) lines.push({ from, line, also: el?.closest("[data-also]")?.dataset.also || "", weight }); };
  for (const e of $$(".hero .lead, .about__text > p")) sentences(text(e)).forEach((s) => add("About", s, e));
  for (const e of $$("#offers li")) add("What I can take on", text(e), e);
  for (const e of $$(".jobs h2")) add("Experience", text(e), e);
  for (const j of jobs) { add(j.name, `${j.name}: ${j.meta}`, $(".meta", j.el)); j.points.filter((p) => p.split(" ").length > 3).forEach((p) => add(j.name, p, j.el)); }
  for (const p of projects) { add(p.name, p.lead, p.el); p.points.forEach((l) => add(p.name, l, p.el)); }
  for (const p of places) add(p.name, `Built with ${p.tools.join(", ")}`, null, 0.6);
  for (const e of $$(".repos li")) add("GitHub", `${text($("b", e))}: ${text($("span", e))}`, e);
  for (const e of $$(".school")) add("Education", parts(e), e);
  for (const e of $$(".tools")) add("Stack", `${text(e.previousElementSibling)}: ${$$("li", e).map(text).join(", ")}`, e, 0.9);
  for (const e of $$(".contact__say .lead")) add("Contact", sentences(text(e))[0], e);
  for (const e of $$(".ways div")) if (/@|\d{4}/.test(text($("a", e)))) add("Contact", `${text($("dt", e))}: ${text($("a", e))}`, e, 0.9);

  /* ---------- the search ----------
     Real retrieval over real text: every line is a TF-IDF vector and so is the question, and
     the closest line wins. A word nobody used counts for the nearest one somebody did. */

  const STOP = new Set("a an and are as at be been by can did do does for from has have he her his how i in into is it its me my of on or our she so that the their them they this to used use uses using was we were what when where which who why will with you your know knows worked about any ever tell there experience".split(" "));
  const stem = (w) => w.replace(/(ations|ation|ings|ing|ies|ed|es|s)$/, (m, _, k) => (k > 3 ? (m === "ies" ? "y" : "") : m));
  const words = (s) => (s.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]|[a-z0-9]/g) || []).filter((w) => !STOP.has(w)).map(stem);
  const docs = lines.map((l) => words(`${l.from} ${l.line}`)), more = lines.map((l) => words(l.also)), df = new Map(); docs.forEach((d, i) => new Set([...d, ...more[i]]).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
  function vector(list) {
    const v = new Map(); for (const [w, k] of list) v.set(w, Math.max(k, v.get(w) || 0)); let len = 0;
    for (const [w, k] of v) { const x = k * Math.log(1 + docs.length / df.get(w)); v.set(w, x); len += x * x; } len = Math.sqrt(len) || 1; for (const [w, x] of v) v.set(w, x / len); return v;
  }
  const vectors = docs.map((d, i) => vector([...d.map((w) => [w, 1]), ...more[i].map((w) => [w, 0.7])])), known = [...df.keys()];
  // One letter wrong, missing, extra or swapped
  const typo = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false; let i = 0; while (a[i] && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); };
  const near = (w) => (df.has(w) ? [[w, 1]] : known.filter((k) => (w.length > 2 && k.startsWith(w)) || (k.length > 3 && w.startsWith(k)) || typo(w, k)).map((k) => [k, 0.7]));
  function search(question) {
    const asked = words(question).map(near), q = vector(asked.flat()), sure = asked.length ? Math.sqrt(asked.filter((n) => n.length).length / asked.length) : 0;
    return vectors.map((v, i) => { let s = 0; for (const [w, x] of q) s += x * (v.get(w) || 0); return { i, s: s * sure * lines[i].weight }; }).sort((a, b) => b.s - a.s);
  }

  return { $, $$, node, text, jobs, projects, places, mention, lines, search, COUNT };
})();
