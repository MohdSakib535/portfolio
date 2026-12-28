/* index.js
   Puts the page together: the menu and the links, the questions and the form. The words are in index.html,
   the look in index.css, the wall and what hangs in front of it in the scripts named after it. */
const Site = (() => {
  "use strict";
  const { $, $$, node, text, projects, jobs, answer, me: owner } = Page, root = document.documentElement;
  clearTimeout(window.plain); root.classList.add("js"); const plain = setTimeout(() => root.classList.remove("js"));   // if anything below fails, this turns the page into plain HTML
  for (const e of $$("#year")) e.textContent = new Date().getFullYear();

  /* ---------- going to a part of the page ---------- */

  const calm = matchMedia("(prefers-reduced-motion: reduce)"), smooth = () => (calm.matches || Light?.view.still ? "instant" : "smooth"), veil = node("div", { className: "veil", ariaHidden: "true" }); document.body.append(veil);
  function go(el, then) {
    if (el.matches(".is-short")) $(".unfold", el)?.click();
    const part = el.matches(".room"), first = part ? $(".head, .about, .asking", el) || el : el, inner = part && first !== el ? parseFloat(getComputedStyle(first).paddingTop) || 0 : 0, aim = el.id === "top" ? 0 : Math.max(0, first.getBoundingClientRect().top + inner + scrollY - innerHeight * (part ? 0.13 : 0.2)), top = Math.min(aim, root.scrollHeight - innerHeight), way = top - scrollY;
    // A long way is not raced through: it gets dark for a moment, and the last bit is scrolled in the light again
    if (smooth() === "smooth" && Math.abs(way) > innerHeight * 1.7) { veil.classList.add("is-shut"); setTimeout(() => { scrollTo({ top: top - Math.sign(way) * innerHeight * 0.4, behavior: "instant" }); requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.remove("is-shut"); scrollTo({ top, behavior: "smooth" }); })); }, 190); } else scrollTo({ top, behavior: smooth() });
    if (then) { const t0 = performance.now(), wait = () => { if (Math.abs(scrollY - top) < 2 || performance.now() - t0 > 1600) then(); else requestAnimationFrame(wait); }; wait(); }
  }

  /* ---------- the menu ---------- */

  const menu = $("#menu"), nav = $("#nav"), shut = (back) => { if (!nav.classList.contains("is-open")) return; nav.classList.remove("is-open"); menu.setAttribute("aria-expanded", "false"); menu.textContent = "Menu"; if (back) menu.focus(); };
  menu?.addEventListener("click", () => { if (nav.classList.contains("is-open")) return shut(); nav.classList.add("is-open"); menu.setAttribute("aria-expanded", "true"); menu.textContent = "Close"; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") shut(true); }); addEventListener("pointerdown", (e) => { if (!e.target.closest?.("#bar")) shut(); });
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return; const id = a.getAttribute("href").slice(1), el = id && document.getElementById(id); if (!el) return; e.preventDefault(); shut();
    go(el, () => { history.replaceState(null, "", id === "top" ? location.pathname + location.search : `#${id}`); if (id !== "top") { el.tabIndex = -1; el.style.outline = "none"; el.focus({ preventScroll: true }); } });
  });
  // The link of the part that is on the screen is marked
  const parts = $$('a[href^="#"]', nav).map((a) => [a, document.getElementById(a.hash.slice(1))]).filter(([, e]) => e); let here = null;
  function mark() { const y = innerHeight * 0.45; let now = null; for (const [a, e] of parts) { const r = e.getBoundingClientRect(); if (r.top <= y && r.bottom > y) now = a; } if (now !== here) { here?.classList.remove("is-here"); here?.removeAttribute("aria-current"); now?.classList.add("is-here"); now?.setAttribute("aria-current", "true"); here = now; } }
  const top = () => root.classList.toggle("is-top", scrollY < innerHeight * 0.1); addEventListener("scroll", () => { mark(); top(); }, { passive: true });

  /* ---------- nothing moves, if somebody wants it that way ---------- */

  const still = $$("[data-still]"); for (const b of still) b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; for (const e of still) e.setAttribute("aria-pressed", String(on)); root.classList.toggle("still", on); Light?.hush(on); shut(); });
  // The bar of a phone's browser takes the colour of the wall
  const tint = $('meta[name="theme-color"]'), first = tint?.content; let shown = "", turn = 0; Light?.step(() => { if (turn++ % 12) return; const c = scrollY < innerHeight * 0.4 ? first : Light.dark(scrollY); if (c !== shown) { shown = c; tint?.setAttribute("content", c); } });

  /* ---------- on a phone the details are folded away ----------
     The first lines stay, a button brings the rest. index.css says up to which width */

  function fold(el, after, label) { const b = node("button", { type: "button", className: "unfold", textContent: label }); el.classList.add("is-short"); b.setAttribute("aria-expanded", "false"); b.addEventListener("click", () => { const short = el.classList.toggle("is-short"); b.setAttribute("aria-expanded", String(!short)); b.textContent = short ? label : "Show less"; }); after.after(b); }
  for (const p of projects) { const last = $(".next", p.el) || $("ul", p.el); if (last) fold(p.el, last, "How it works"); }
  for (const j of jobs) if (j.points.length > 3) fold(j.el, $("ul", j.el), `${j.points.length - 2} more`);

  /* ---------- questions ---------- */

  const ask = $("#ask"), said = $("#answer"), small = () => innerWidth < 821;
  function reply(q, a) {
    const from = a.from && a.from !== "Contact" ? a.from : ""; said.classList.remove("is-in"); void said.offsetWidth; said.classList.add("is-in");
    said.replaceChildren(node("p", { className: "answer__say", textContent: a.say }), node("p", {}, a.quote ? `“${a.quote}” ` : "", a.el ? node("a", { href: "#", className: "link", textContent: a.none ? "Write a message" : from ? `See it under ${from}` : "See it on the page", onclick: (e) => { e.preventDefault(); if (a.none) draft(q); else go(a.el); } }) : ""));
    const r = said.getBoundingClientRect(), low = small() ? 84 : 20; if (r.bottom > innerHeight - low) scrollBy({ top: r.bottom - innerHeight + low + 20, behavior: smooth() });   // on a phone the answer comes out below the box
  }
  const send = (q) => { const a = answer(q); if (small()) ask.blur(); if (Torch) { said.replaceChildren(); Torch.find(a, () => reply(q, a)); } else reply(q, a); };
  $("#askForm")?.addEventListener("submit", (e) => { e.preventDefault(); const q = ask.value.trim(); if (q) send(q); else ask.focus(); });
  $("#tries")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { ask.value = text(b); send(ask.value); } });

  /* ---------- the form ----------
     Every offer, and "ask me about this one", opens it with the first words already written */

  const write = $("#write"), msg = $("#msg"), who = $("#name_"), topic = $("#topic"), note = $("#writeNote");
  function draft(words) { if (!write) return; msg.value = `Hello ${owner.call},\n\n${words}\n\n`; go(write, () => msg.focus({ preventScroll: true })); }
  for (const p of projects) $('.go a[href="#contact"]', p.el)?.addEventListener("click", (e) => { if (!write) return; e.preventDefault(); e.stopImmediatePropagation(); draft(`I have a question about this project: ${p.name}.`); });
  for (const li of $$("#offers li")) { const s = text(li); li.replaceChildren(node("button", { type: "button", textContent: s, ariaLabel: `Ask for this: ${s}`, onclick: () => draft(`I need this: ${/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1)}.`) })); }
  write?.addEventListener("input", () => { note.textContent = "Opens your mail app with everything filled in."; });
  write?.addEventListener("submit", (e) => {
    e.preventDefault(); if (!who.value.trim()) { note.textContent = "Add your name, so I know who is asking."; who.focus(); return; } if (!msg.value.trim()) { note.textContent = "Write a message first."; msg.focus(); return; }
    Guest?.send(); location.href = `${$('.ways a[href^="mailto:"]').getAttribute("href")}?subject=${encodeURIComponent(topic.value)}&body=${encodeURIComponent(`${msg.value.trim()}\n\n${who.value.trim()}`)}`; note.textContent = "Your mail app should be open now. If it is not, copy the address.";
  });
  $("#copyMail")?.addEventListener("click", async (e) => { const b = e.currentTarget, a = $("a", b.parentElement); try { await navigator.clipboard.writeText(text(a)); b.textContent = "Copied"; } catch { b.textContent = "Select it"; getSelection().selectAllChildren(a); } setTimeout(() => { b.textContent = "Copy"; }, 1800); });

  /* ---------- start ---------- */

  const jump = () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el && scrollY < 4 && el.id !== "top") scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY), behavior: "instant" }); };
  Light?.start(); jump(); mark(); top(); document.fonts?.ready.then(() => { Light?.measure(); jump(); });
  clearTimeout(plain); return { go };
})();
