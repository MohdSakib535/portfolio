/* torch.js
   Every line of the page is written on this wall, small and in the dark. There is a torch: it follows the pointer or a
   finger, wanders about by itself, and after a question it looks at the lines that come closest and stops at the best one. */
const Torch = (() => {
  "use strict";
  if (!GL || !Light) return null;
  const { $, node, lines } = Page, { view, hand, lamps, clamp } = Light, { sin, exp, hypot, min, max, PI } = Math, box = $("#lines"), room = $("#questions"); if (!box || !room) return null;
  // The order is mixed, so that the answers are not all in one corner
  const order = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.weight > 0.6).sort((a, b) => (a.i * 7919) % 101 - (b.i * 7919) % 101), spans = new Map(); const text = node("p"); for (const { l, i } of order) { const s = node("span", { textContent: `${l.line} ` }); spans.set(i, s); text.append(s); } box.append(text);
  let slide = 0, over = 0, area = null, x = 0, y = 0, vx = 0, vy = 0, way = [], wait = 0, done = null, found = null, reach = 120, dark = 0; const middle = (s) => { const r = s.getClientRects(), b = r[Math.floor((r.length - 1) / 2)] || s.getBoundingClientRect(), o = box.getBoundingClientRect(); return { x: clamp(b.left + b.width / 2 - o.left, reach * 0.5, o.width - reach * 0.5), y: b.top + b.height / 2 - o.top + slide }; };
  Light.sizes.push(() => { const r = box.getBoundingClientRect(); area = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; reach = view.w < 821 ? 92 : 132; if (!x) { x = area.w * 0.6; y = area.h * 0.4; } fit(); });
  // As large as fits. On a phone it would be too small to read: there the wall is higher than its place on the page, and goes along with the torch
  function fit() { const small = view.w < 821; for (let n = small ? 13 : 15.5; ; n -= 0.5) { box.style.fontSize = `${n}px`; if (small || n <= 12.5 || text.offsetHeight <= box.clientHeight + 4) break; } over = max(0, text.offsetHeight - box.clientHeight); slide = min(slide, over); }
  const stay = Light.halt(room, () => ({ x: 0, y: 0, z: 1000, wide: 0.12, power: 1.5, fan: 0, gap: 15, swing: 20, glass: 0 }), { lit: box, live(now) { if (!area) return; now.x = now.ax = area.x + x; now.y = now.ay = area.y + y - slide; now.wide = reach / 1000; now.fan = 1; } });
  Light.step((dt) => {
    if (!area || area.y > view.cam + view.h + 60 || area.y + area.h < view.cam - 60) return; const t = view.time, px = hand.x - area.x, py = hand.at + scrollY - area.y, inside = hand.on && px > 0 && py > 0 && px < area.w && py < area.h; let tx = area.w * (0.5 + 0.36 * sin(t * 0.23 + 1) + 0.08 * sin(t * 0.61)), ty = slide + area.h * (0.5 + 0.34 * sin(t * 0.31)), k = 1.6;
    if (way.length) { [tx, ty] = [way[0].x, way[0].y]; k = way.length > 1 ? 9 : 7; if (hypot(tx - x, ty - y) < (way.length > 1 ? 40 : 12) || view.still) { wait += dt; if (view.still) { const e = way[way.length - 1]; x = e.x; y = e.y; way = way.slice(-1); } if (way.length > 1) { if (wait > 0.04) { way.shift(); wait = 0; } } else if (done) { const f = done; done = null; wait = 0; found?.classList.add("is-found"); f(); } } }
    if (inside && !done) { way = []; tx = px; ty = py + slide; k = 11; slide = clamp(slide + (py < 54 ? py - 54 : py > area.h - 54 ? py - area.h + 54 : 0) * 5 * dt, 0, over); } if (view.still && !way.length) { tx = x; ty = y; }
    const w = k, n = 2, h = dt / n; for (let i = 0; i < n; i++) { vx += ((tx - x) * w * w - vx * 2 * w) * h; vy += ((ty - y) * w * w - vy * 2 * w) * h; x += vx * h; y += vy * h; } dark += (stay.glow * max(...lamps.map((l) => l.bright)) - dark) * (1 - exp(-dt * 9));
    if (way.length || view.still) slide += (clamp(y - area.h * 0.5, 0, over) - slide) * (view.still ? 1 : 1 - exp(-dt * 14)); if (over) text.style.transform = `translateY(${-slide.toFixed(1)}px)`;
    box.style.setProperty("--x", `${x.toFixed(1)}px`); box.style.setProperty("--y", `${(y - slide).toFixed(1)}px`); box.style.setProperty("--r", `${(reach * (view.still ? 1 : dark)).toFixed(1)}px`);
  });
  box.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") { hand.on = true; hand.x = e.clientX; hand.at = e.clientY; } }, { passive: true });
  // a: what page.js answered. near: the lines that came close, the best one first
  function find(a, then) {
    found?.classList.remove("is-found"); const goal = a.i != null ? a.i : lines.findIndex((l) => l.line === (a.quote || a.say)), at = goal >= 0 ? goal : lines.findIndex((l) => l.el === a.el); found = spans.get(at) || null; const stops = (a.near || []).filter((i) => i !== at && spans.has(i)).slice(0, 2).reverse().map((i) => middle(spans.get(i)));
    if (!found) { way = [...stops, { x: area.w / 2, y: area.h / 2 }]; } else way = [...stops, middle(found)]; wait = 0; done = then; if (view.still) Light.next();
    if (Light.at !== stay || stay.glow < 0.2) setTimeout(() => { if (done === then) { done = null; then(); } }, 2600);   // the lamps are off, or somebody has gone on
  }
  return { find, area: () => area };
})();
