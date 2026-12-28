/* tools.js
   Every tool is a plate on a mobile, the kind that hangs from a ceiling and turns in the wind. Its size is how many of
   the jobs and projects on this page use it; that is looked up, not written down. The plates are real buttons. */
const Tools = (() => {
  "use strict";
  const { $, $$, node, text, uses, mention } = Page, pool = $("#toolboxes"), panel = $("#used"); if (!pool || !panel) return null;
  const { min, max, abs, sin, cos, sqrt, hypot, exp, round } = Math, groups = $$(".toolbox", pool).map((el) => ({ el, title: $("h3", el), items: [] })), all = [];

  /* ---------- the buttons, and the panel that says where a tool was used ---------- */

  for (const g of groups) for (const li of $$(".tools li", g.el)) { const name = text(li), at = uses(name), b = node("button", { type: "button", className: "tool", textContent: name }); b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `${name}, ${at.length ? `in ${at.length} ${at.length === 1 ? "place" : "places"}` : "not in a project here"}`); li.replaceChildren(b); const t = { name, at, b, g, a: 0, va: 0, f: 0, vf: 0, seed: all.length * 1.618 }; g.items.push(t); all.push(t); b.addEventListener("click", () => pick(t, true)); }
  let opened = 0; const shut = () => panel.classList.remove("is-open"), open = () => panel.classList.contains("is-open");
  addEventListener("scroll", () => { if (open() && abs(scrollY - opened) > 120) shut(); }, { passive: true }); addEventListener("pointerdown", (e) => { if (open() && !panel.contains(e.target) && !e.target.closest?.(".tool")) shut(); }); addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
  function pick(t, touched) {
    for (const o of all) o.b.setAttribute("aria-pressed", String(o === t)); const kind = { job: "Job", project: "Project", repo: "On GitHub" };
    const list = t.at.map((p) => { const line = mention(p, t.name), id = p.el.id || (p.el.id = `at-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`); return node("li", {}, node("a", { href: `#${id}`, textContent: p.name }), ` ${kind[p.kind]}`, line ? node("p", { textContent: line }) : null); });
    const most = 6; panel.replaceChildren(node("div", {}, node("h3", { textContent: t.name }), node("p", { textContent: t.at.length ? `In ${t.at.length} of the jobs and projects on this page.` : "On my list, but not in a job or project on this page." })), node("ul", {}, ...list.slice(0, most), list.length > most ? node("li", { textContent: `And in ${list.length - most} more: ${Page.few(t.at.slice(most).map((p) => p.name))}.` }) : null), node("button", { type: "button", className: "used__shut", textContent: "Close", onclick: () => shut() }));
    if (touched) { opened = scrollY; panel.scrollTop = 0; panel.classList.add("is-open"); t.vf += 5.2; t.va += t.side * 1.6; for (const o of t.g.items) if (o !== t) { o.vf += (Math.random() - 0.5) * 2.4; o.va += (Math.random() - 0.5) * 1.6; } if (Light?.view.still) Light.next(); }   // on a small screen the panel comes up from below, so that nobody has to look for it
  }
  pick([...all].map((t) => [t, t.at.filter((p) => mention(p, t.name)).length]).sort((a, b) => b[1] - a[1])[0][0]);   // to begin with, the one there is most to say about
  if (!GL || !Light || !Plates) return { pick, all };

  /* ---------- how they hang ----------
     From the end of every beam hangs a plate, from the other end hangs the next beam. The big plates come first */

  const { view, hand, clamp } = Light, most = max(...all.map((t) => t.at.length), 1), stack = $(".stack"), pools = []; let box = null, shape = "", tall = 0;
  for (const g of groups) { g.items.sort((a, b) => b.at.length - a.at.length || b.name.length - a.name.length); g.items.forEach((t, i) => { t.side = i % 2 ? -1 : 1; t.shadow = Plates.plate({ r: 14, z: 90 }); t.beam = Plates.string({ thick: 0.9 }); t.thread = Plates.string({ thick: 0.4 }); t.down = Plates.string({ thick: 0.4 }); }); g.top = Plates.string({ thick: 0.4 }); }
  Light.sizes.push(() => {
    const w = pool.clientWidth, narrow = w < 640, key = `${w}|${view.w < 821 ? view.tall : ""}|${document.fonts.status}`, fresh = key !== shape;
    if (fresh) {
      shape = key; for (const t of all) { const k = sqrt(t.at.length / most); t.b.style.fontSize = `${(narrow ? 13.5 + 3.5 * k : 14.5 + 6 * k).toFixed(1)}px`; t.w = t.b.offsetWidth; t.h = t.b.offsetHeight; }
      const row = narrow ? 27 : 37, head = narrow ? 46 : 58, lay = (g) => { let y = 0, x = 0, l = 0, r = 0; for (const t of g.items) { t.arm = t.w / 2 + (narrow ? 13 : 17); t.short = clamp(t.arm * 0.36, 14, 30); t.y = y; t.out = x + t.side * t.arm; const e = t.out + t.side * t.w / 2; l = min(l, e); r = max(r, e); t.low = y + 13 + t.h; x -= t.side * t.short; y += max(row, t.h * 0.86); } g.l = -l; g.r = r; g.high = max(...g.items.map((t) => t.low)); }; groups.forEach(lay);
      const cols = narrow ? 1 : w < 980 ? 2 : 4; let y0 = 0; pools.length = 0; for (let i = 0; i < groups.length; i += cols) { const line = groups.slice(i, i + cols), high = head + max(...line.map((g) => g.high)); let p = pools[pools.length - 1]; if (!p || y0 + high - p.from > view.tall * 0.95) { if (p) y0 += narrow ? 56 : 30; pools.push(p = { from: y0, groups: [], head }); } p.groups.push(...line); p.to = y0 + high; const need = line.reduce((s, g) => s + g.l + g.r, 0), gap = (w - need) / line.length; let x = 0; for (const g of line) { g.x = narrow ? w * 0.5 + (g.l - g.r) / 2 : x + gap / 2 + g.l; g.y = y0 + head; x += g.l + g.r + gap; } y0 += high + (narrow ? 34 : 70); } tall = y0 - (narrow ? 34 : 70); pool.style.setProperty("--pool", `${round(tall + 20)}px`);
      for (const g of groups) { g.title.style.left = `${g.x}px`; g.title.style.top = `${g.y - head}px`; }
    } const r = pool.getBoundingClientRect(); box = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; if (fresh) pools.forEach(room); put();
  });
  // Three lamps hang where there is most room between the plates, and as near to the middle as that allows. They hang far in
  // front of the wall: x is where the reader sees them
  const gap = () => (view.w < 600 ? 25 : min(52, 26 + view.w * 0.017)), deep = () => (view.w < 600 ? 420 : 600);
  function room(p) {
    const r = min(26, 15 + view.w * 0.009), wide = gap() + r + 4, high = gap() * 0.3 + r + 4, mid = (p.from + p.to) / 2, k = 2200 / (2200 - deep()); let most = -1e9;
    const plates = p.groups.flatMap((g) => [{ x: g.x, y: g.y - p.head + 16, w: g.title.offsetWidth, h: 32 }, ...g.items.map((t) => ({ x: g.x + t.out, y: g.y + t.y + 13 + t.h / 2, w: t.w, h: t.h }))]);
    for (let y = p.from + high; y <= p.to - high; y += 14) for (let x = wide - box.x; x <= view.w - box.x - wide; x += 14) {
      const free = min(...plates.map((t) => max(abs(x - t.x) - t.w / 2 - wide, abs(y - t.y) - t.h / 2 - high))), s = min(free, 16) - 70 * abs(y - mid) / (p.to - p.from) - 12 * abs(x - box.w / 2) / box.w; if (s > most) { most = s; p.x = view.w / 2 + (box.x + x - view.w / 2) / k; p.y = y; }
    }
  }
  // From the angles to the places: everything hangs on the beam above it
  function put() {
    for (const g of groups) { let x = box.x + g.x, y = box.y + g.y, z = 92; Object.assign(g.top, { x0: x, y0: y - (g.y > 60 ? 26 : 26), x1: x, y1: y, z0: z, z1: z });
      for (const [i, t] of g.items.entries()) { const c = cos(t.a), s = sin(t.a), d = sin(t.f), ex = x + t.side * t.arm * c, ey = y + d * t.arm, ez = z + t.side * t.arm * s, rx = x - t.side * t.short * c, ry = y - d * t.short, rz = z - t.side * t.short * s, next = g.items[i + 1], py = ey + 13 + t.h / 2;
        Object.assign(t.beam, { x0: ex, y0: ey, z0: ez, x1: rx, y1: ry, z1: rz }); Object.assign(t.thread, { x0: ex, y0: ey, z0: ez, x1: ex, y1: ey + 14, z1: ez }); t.cx = ex; t.cy = py; const k = 1 + (ez - 92) / 900; Object.assign(t.shadow, { x: ex, y: py, w: t.w * k, h: t.h * k, z: ez }); t.b.style.transform = `translate(${(ex - box.x - t.w / 2).toFixed(1)}px,${(py - box.y - t.h / 2).toFixed(1)}px) rotate(${(d * t.side * 7).toFixed(2)}deg) scale(${k.toFixed(3)})`; t.b.style.zIndex = round(ez);
        if (next) { const gap = next.y - t.y; Object.assign(t.down, { x0: rx, y0: ry, z0: rz, x1: rx, y1: ry + gap, z1: rz, a: 1 }); x = rx; y = ry + gap; z = rz; } else t.down.a = 0; } }
  }
  const on = () => box && box.y < view.cam + view.h + 100 && box.y + box.h > view.cam - 100;
  Light.step((dt) => {
    if (!on()) return; if (view.still) { for (const t of all) t.a = t.f = t.va = t.vf = 0; put(); return; } const h = min(dt, 1 / 40), px = hand.x, py = hand.at + scrollY;
    for (const t of all) { const idle = 0.34 * sin(view.time * 0.31 + t.seed) + 0.12 * sin(view.time * 0.83 + t.seed * 2.3); t.va += (-(t.a - idle) * 1.7 - t.va * 1.0) * h; t.vf += (-t.f * 46 - t.vf * 3.4) * h; if (hand.on && t.cx) { const d = hypot(t.cx - px, t.cy - py), k = max(0, 1 - d / 150); if (k) { t.va += clamp(hand.vx, -30, 30) * k * 0.055 * t.side; t.vf += clamp(hand.vy, -30, 30) * k * 0.05; } } t.a = clamp(t.a + t.va * h, -1.05, 1.05); t.f = clamp(t.f + t.vf * h, -0.42, 0.42); } put();
  });
  // On a wide screen all of them hang in one light. On a phone they hang one below the other, in two or three
  groups.forEach((g, i) => Light.halt(stack, () => {
    const p = pools[i], narrow = view.w < 600; if (!p) return null; const r = stack.getBoundingClientRect();
    return { x: p.x, y: box.y + p.y, z: deep(), ax: box.x + box.w / 2, ay: box.y + (p.from + p.to) / 2, wide: narrow ? 0.66 : 0.98, power: narrow ? 1.4 : 1.2, fan: view.w * (narrow ? 0.44 : 0.12), gap: gap(), swing: 70, cord: narrow ? 150 : 0, soft: narrow ? 90 : 110,
      door: [-1e5, i ? box.y + p.from - 26 : r.top + scrollY - 30, 1e5, pools[i + 1] ? box.y + p.to + 30 : r.bottom + scrollY - (view.w < 821 ? 26 : 4)] };
  }, { lit: { getBoundingClientRect() { const p = pools[i] || { from: 0, to: 1 }, t = (box ? box.y : 0) - scrollY; return { left: 0, right: view.w, width: view.w, top: t + p.from, bottom: t + p.to, height: p.to - p.from }; } } }));
  return { pick, all };
})();
