/* index.js
   Puts the page together: the menu and the links, the questions, the form and the depth. The words are
   in index.html, the look in index.css, the water and what lives in it in the scripts named after it. */
const Site = (() => {
  "use strict";
  const { $, $$, node, text, projects, jobs, answer, me: owner } = Page, root = document.documentElement;
  clearTimeout(window.plain); root.classList.add("js"); const plain = setTimeout(() => root.classList.remove("js"));   // if anything below fails, this turns the page into plain HTML
  for (const e of $$("#year")) e.textContent = new Date().getFullYear();

  /* ---------- going to a part of the page ---------- */

  const calm = matchMedia("(prefers-reduced-motion: reduce)"), smooth = () => (calm.matches || Sea?.view.still ? "instant" : "smooth");
  function go(el, then) {
    if (el.matches(".is-short")) $(".unfold", el)?.click();
    const part = el.matches(".sea"), first = part ? $(".head, .about, .ask", el) || el : el, top = el.id === "top" ? 0 : Math.max(0, first.getBoundingClientRect().top + scrollY - innerHeight * (part ? 0.13 : 0.2)); scrollTo({ top, behavior: smooth() });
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
  for (const [a, e] of parts) a.append(node("small", { textContent: `${(+e.dataset.depth || 0).toLocaleString("en")} m`, ariaHidden: "true" }));   // on a phone the menu is the plan of the dive
  function mark() { const y = innerHeight * 0.45; let now = null; for (const [a, e] of parts) { const r = e.getBoundingClientRect(); if (r.top <= y && r.bottom > y) now = a; } if (now !== here) { here?.classList.remove("is-here"); here?.removeAttribute("aria-current"); now?.classList.add("is-here"); now?.setAttribute("aria-current", "true"); here = now; } }
  const top = () => root.classList.toggle("is-top", scrollY < innerHeight * 0.1); addEventListener("scroll", () => { mark(); top(); }, { passive: true });

  /* ---------- how deep, and still water ---------- */

  const metres = $("#metres"), still = $$("[data-still]"); let depth = -1;
  const zone = $("#zone"), ZONES = [[200, "Sunlight zone"], [1000, "Twilight zone"], [4000, "Midnight zone"], [6000, "The abyss"], [1e9, "The trench"]], tint = $('meta[name="theme-color"]'), byte = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0"); let shown = "", turn = 0, beyond = "";
  Sea?.step(() => {
    const m = Math.max(0, Math.round(Sea.view.metres)); if (m !== depth) { depth = m; metres.textContent = m.toLocaleString("en"); const z = ZONES.find(([d]) => m < d)[1]; if (zone.textContent !== z) zone.textContent = z; }
    // where a phone lets the page be pulled over its end, there is sky at the top and sand at the bottom
    const end = scrollY < Sea.surface ? "--sky-3" : scrollY > root.scrollHeight - innerHeight * 1.5 ? "--sand" : ""; if (end !== beyond) { beyond = end; root.style.backgroundColor = end ? `var(${end})` : ""; }
    if (turn++ % 6) return; const c = `#${(scrollY < Sea.surface * 0.8 ? Sea.rgb(getComputedStyle(root).getPropertyValue("--sky-2")) : Sea.tone(scrollY)).map(byte).join("")}`; if (c !== shown) { shown = c; tint?.setAttribute("content", c); }   // the bar of a phone's browser takes the colour of the water
  });

  // Down by itself, at a pace for reading. Anything the reader does ends it
  const dives = $$("[data-dive]"); let diving = 0, at = 0;
  function dive(on) {
    if (!!diving === on) return; for (const b of dives) { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Stop" : "Auto dive"; } cancelAnimationFrame(diving); diving = 0; root.style.scrollBehavior = on ? "auto" : ""; if (!on) return;
    const end = () => root.scrollHeight - innerHeight; at = scrollY >= end() - 4 ? 0 : scrollY; let was = performance.now(), v = 0; const step = (t) => { const dt = Math.min(0.05, (t - was) / 1000); was = t; v += (Math.max(130, innerHeight * 0.2) - v) * Math.min(1, dt * 1.2); at += v * dt; scrollTo(0, at); if (at >= end()) dive(false); else diving = requestAnimationFrame(step); }; diving = requestAnimationFrame(step);
  }
  for (const b of dives) b.addEventListener("click", () => { dive(!diving); shut(); }); for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) addEventListener(type, (e) => { if (diving && !e.target.closest?.("[data-dive]")) dive(false); }, { passive: true });
  for (const b of still) b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; for (const e of still) e.setAttribute("aria-pressed", String(on)); root.classList.toggle("still", on); Sea?.hush(on); shut(); });

  /* ---------- on a phone the details are folded away ----------
     The first lines stay, a button brings the rest. index.css says up to which width */

  function fold(el, after, label) { const b = node("button", { type: "button", className: "unfold", textContent: label }); el.classList.add("is-short"); b.setAttribute("aria-expanded", "false"); b.addEventListener("click", () => { const short = el.classList.toggle("is-short"); b.setAttribute("aria-expanded", String(!short)); b.textContent = short ? label : "Show less"; }); after.after(b); }
  for (const p of projects) { const last = $(".next", p.el) || $("ul", p.el); if (last) fold(p.el, last, "How it works"); }
  for (const j of jobs) if (j.points.length > 3) fold(j.el, $("ul", j.el), `${j.points.length - 2} more`);

  /* ---------- questions ---------- */

  const ask = $("#ask"), said = $("#answer");
  function reply(q) {
    const a = answer(q), from = a.from && a.from !== "Contact" ? a.from : ""; said.classList.remove("is-in"); void said.offsetWidth; said.classList.add("is-in");
    said.replaceChildren(node("p", { className: "answer__say", textContent: a.say }), node("p", {}, a.quote ? `“${a.quote}” ` : "", a.el ? node("a", { href: "#", className: "link", textContent: a.none ? "Write a message" : from ? `See it under ${from}` : "See it on the page", onclick: (e) => { e.preventDefault(); if (a.none) draft(q); else go(a.el); } }) : ""));
    const r = said.getBoundingClientRect(), low = small() ? 84 : 20; if (r.bottom > innerHeight - low) scrollBy({ top: r.bottom - innerHeight + low + 20, behavior: smooth() });   // on a phone the answer comes out below the box
  }
  const small = () => innerWidth < 821, send = (q) => {
    if (small()) { ask.blur(); const f = $("#askForm").getBoundingClientRect(); if ($("#scope").getBoundingClientRect().bottom > innerHeight - 60) scrollBy({ top: f.top - 14, behavior: smooth() }); }   // the keyboard goes, the screen of the sonar comes into sight
    if (Sonar) { said.replaceChildren(); Sonar.send(q, () => reply(q)); } else reply(q);
  };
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
    e.preventDefault(); if (!msg.value.trim()) { note.textContent = "Write a message first."; msg.focus(); return; } if (!who.value.trim()) { note.textContent = "Add your name, so I know who is asking."; who.focus(); return; }
    Ground?.send(); location.href = `${$('.ways a[href^="mailto:"]').getAttribute("href")}?subject=${encodeURIComponent(topic.value)}&body=${encodeURIComponent(`${msg.value.trim()}\n\n${who.value.trim()}`)}`; note.textContent = "Your mail app should be open now. If it is not, copy the address.";
  });
  $("#copyMail")?.addEventListener("click", async (e) => { const b = e.currentTarget, a = $("a", b.parentElement); try { await navigator.clipboard.writeText(text(a)); b.textContent = "Copied"; } catch { b.textContent = "Select it"; getSelection().selectAllChildren(a); } setTimeout(() => { b.textContent = "Copy"; }, 1800); });

  /* ---------- light on the headings ----------
     The bright net on the floor of a pool: light that falls through small waves and is bent together.
     Every ray is followed once, on a tile whose edges fit each other. */

  function net(n) {
    const c = node("canvas", { width: n, height: n }), pen = c.getContext("2d"), pic = pen.createImageData(n, n), sum = new Float32Array(n * n), waves = [[1, 2], [2, -1], [3, 1], [-2, 3], [1, -4], [4, 3], [-5, 2], [3, -5]].map(([a, b], i) => [a, b, 0.0150 / Math.hypot(a, b) ** 0.55, i * 1.9]), T = Math.PI * 2;
    for (let j = 0; j < n * 1.5; j++) for (let i = 0; i < n * 1.5; i++) { const x = i / n / 1.5, y = j / n / 1.5; let u = x, v = y; for (const [a, b, h, p] of waves) { const s = Math.cos((a * x + b * y) * T + p) * h; u += s * a * 0.5; v += s * b * 0.5; } const px = ((u % 1 + 1) % 1) * n, py = ((v % 1 + 1) % 1) * n, k = px | 0, l = py | 0, f = px - k, g = py - l, k1 = (k + 1) % n, l1 = (l + 1) % n; sum[l * n + k] += (1 - f) * (1 - g); sum[l * n + k1] += f * (1 - g); sum[l1 * n + k] += (1 - f) * g; sum[l1 * n + k1] += f * g; }
    for (let i = 0; i < sum.length; i++) { const k = Math.min(1, Math.max(0, sum[i] / 2.25 - 0.55) * 0.42); pic.data.set([255, 255, 255, 255 * k], i * 4); } pen.putImageData(pic, 0, 0); return c;
  }
  if (Sea) setTimeout(() => net(Sea.view.light ? 144 : 256).toBlob((b) => { if (b) root.style.setProperty("--net", `url(${URL.createObjectURL(b)})`); }), Sea.view.light ? 4200 : 900);

  /* ---------- start ---------- */

  const jump = () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el && scrollY < 4 && el.id !== "top") scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY), behavior: "instant" }); };
  Sea?.start(); jump(); mark(); top(); document.fonts?.ready.then(() => { Sea?.measure(); jump(); });
  clearTimeout(plain); return { go };
})();
