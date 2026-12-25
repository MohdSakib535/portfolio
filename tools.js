/* tools.js
   Every tool is a bubble. Its size is how many of the jobs and projects on this page use it; that is
   looked up, not written down. The words on the bubbles are real buttons. */
const Tools = (() => {
  "use strict";
  const { $, $$, node, text, uses, mention } = Page, pool = $("#toolboxes"), panel = $("#used"); if (!pool || !panel) return null;
  const { min, max, abs, sin, cos, sqrt, hypot, exp, round, floor, PI } = Math, groups = $$(".toolbox", pool).map((el) => ({ el, title: $("h3", el), items: [] })), all = [];

  /* ---------- the buttons, and the panel that says where a tool was used ---------- */

  for (const g of groups) for (const li of $$(".tools li", g.el)) { const name = text(li), at = uses(name), b = node("button", { type: "button", className: "tool", textContent: name }); b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `${name}, ${at.length ? `in ${at.length} ${at.length === 1 ? "place" : "places"}` : "not in a project here"}`); li.replaceChildren(b); const t = { name, at, b, g, r: 40, x: 0, y: 0, vx: 0, vy: 0, lit: 0, big: 1, poke: 0, seed: all.length * 1.618, late: 0 }; g.items.push(t); all.push(t); b.addEventListener("click", () => pick(t, true)); b.addEventListener("focus", () => { t.big = 1.06; }); }
  let opened = 0; const shut = () => panel.classList.remove("is-open"), open = () => panel.classList.contains("is-open");
  addEventListener("scroll", () => { if (open() && Math.abs(scrollY - opened) > 120) shut(); }, { passive: true }); addEventListener("pointerdown", (e) => { if (open() && !panel.contains(e.target) && !e.target.closest?.(".tool")) shut(); }); addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
  function pick(t, touched) {
    for (const o of all) o.b.setAttribute("aria-pressed", String(o === t)); const kind = { job: "Job", project: "Project", repo: "On GitHub" };
    const list = t.at.map((p) => { const line = mention(p, t.name), id = p.el.id || (p.el.id = `at-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`); return node("li", {}, node("a", { href: `#${id}`, textContent: p.name }), ` ${kind[p.kind]}`, line ? node("p", { textContent: line }) : null); });
    const most = 6; panel.replaceChildren(node("div", {}, node("h3", { textContent: t.name }), node("p", { textContent: t.at.length ? `In ${t.at.length} of the jobs and projects on this page.` : "On my list, but not in a job or project on this page." })), node("ul", {}, ...list.slice(0, most), list.length > most ? node("li", { textContent: `And in ${list.length - most} more: ${Page.few(t.at.slice(most).map((p) => p.name))}.` }) : null), node("button", { type: "button", className: "used__shut", textContent: "Close", onclick: () => shut() }));
    if (touched) { opened = scrollY; panel.scrollTop = 0; panel.classList.add("is-open"); }   // on a small screen it comes up from below, so that nobody has to look for it
    if (touched && GL && Life && !Sea.view.still) { t.poke = 1; const r = pool.getBoundingClientRect(); Life.burst(r.left + t.x, r.top + scrollY + t.y, 9, t.r * 0.8); for (const o of all) if (o !== t) { const dx = o.x - t.x, dy = o.y - t.y, d = hypot(dx, dy) || 1; if (d < t.r + o.r + 90) { o.vx += dx / d * 190; o.vy += dy / d * 190; } } }
  }
  pick([...all].map((t) => [t, t.at.filter((p) => mention(p, t.name)).length]).sort((a, b) => b[1] - a[1])[0][0]);   // to begin with, the one there is most to say about
  if (!GL || !Life) return { pick, all };

  /* ---------- where they float ---------- */

  const { HEAD, TOOLS } = GL, { FOG } = Life, { view, hand, clamp } = Sea, HUES = [[0.10, 0.75, 1.0], [1.0, 0.34, 0.62], [0.30, 1.0, 0.62], [0.62, 0.45, 1.0]], most = max(...all.map((t) => t.at.length)); let box = { x: 0, y: 0, w: 0, h: 0 }, arrived = -1, shape = "";
  Sea.sizes.push(() => {
    const w = pool.clientWidth, narrow = w < 640, half = !narrow && w < 980, key = `${w}`; if (key !== shape) {
      shape = key; const small = narrow ? 24 : w < 1150 ? 29 : 32, large = narrow ? 48 : w < 1150 ? 66 : 80; for (const t of all) { t.r = small + (large - small) * sqrt(t.at.length / most) * 0.98; const longest = max(...t.name.split(/[\s]+/).map((s) => s.length)); t.r = max(t.r, longest * (narrow ? 3.75 : 4.1) + 3); const size = clamp(t.r * 1.56 / (longest * 0.585), 11, narrow ? 17 : 25); t.b.style.fontSize = `${size.toFixed(1)}px`; t.b.style.width = t.b.style.height = `${(t.r * 2).toFixed(1)}px`; }
      const area = (g) => g.items.reduce((s, t) => s + PI * (t.r + 4) ** 2, 0) / (narrow ? 0.72 : 0.66), head = narrow ? 40 : 62; let high = 0;
      if (narrow) { let y = 0; for (const g of groups) { g.h = max(112, area(g) / w) + 16; g.x = 0; g.w = w; g.y = y + head; y += g.h + head + 14; } high = y; }
      else { const rows = half ? [groups.slice(0, 2), groups.slice(2)] : [groups]; let y = 0; for (const row of rows) { const sum = row.reduce((s, g) => s + sqrt(area(g)), 0), gap = 18, room = w - gap * (row.length - 1), tall = max(...row.map((g) => max(area(g) / (room * sqrt(area(g)) / sum), 2.1 * max(...g.items.map((t) => t.r))))) + 30; let x = 0; for (const g of row) { g.w = room * sqrt(area(g)) / sum; g.x = x; g.y = y + head; g.h = tall; x += g.w + gap; } y += tall + head + 20; } high = y; }
      pool.style.setProperty("--pool", `${round(high)}px`); for (const g of groups) { g.title.style.left = `${g.x + g.w / 2}px`; g.title.style.top = `${g.y - head}px`; g.items.forEach((t, i) => { const a = i * 2.4, k = sqrt((i + 0.5) / g.items.length); t.x = g.x + g.w * (0.5 + cos(a) * k * 0.40); t.y = g.y + g.h * (0.5 + sin(a) * k * 0.40); t.vx = t.vy = 0; }); }
      for (let i = 0; i < 420; i++) settle(1 / 60, false);
      if (arrived < 0) for (const t of all) t.late = 0.05 + (t.x / w) * 0.5 + (GL.chance() * 0.35);
    } const r = pool.getBoundingClientRect(); box = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; put();
  });
  function settle(dt, live) {
    const t = view.time, px = hand.x - box.x, py = hand.y + view.cam - box.y;
    for (const g of groups) { const mx = g.x + g.w / 2, my = g.y + g.h / 2; for (const b of g.items) {
      if (live && b.wait > 0) continue; let ax = (mx - b.x) * 1.1, ay = (my - b.y) * 1.5; if (live) { ax += 26 * sin(t * 0.7 + b.seed * 3); ay += 30 * sin(t * 0.55 + b.seed * 5) - 6; if (hand.on) { const dx = b.x - px, dy = b.y - py, d = hypot(dx, dy); if (d < b.r) { ax -= b.vx * 5; ay -= b.vy * 5; } else if (d < b.r + 70) { const k = (1 - (d - b.r) / 70) * 5; ax += hand.vx * 60 * k * 0.4 + dx / d * 70 * k; ay += hand.vy * 60 * k * 0.4 + dy / d * 70 * k; } } }
      const l = b.x - b.r - g.x, r = g.x + g.w - b.x - b.r, u = b.y - b.r - g.y, o = g.y + g.h - b.y - b.r; if (l < 0) ax -= l * 90; if (r < 0) ax += r * 90; if (u < 0) ay -= u * 90; if (o < 0) ay += o * 90; b.vx += (ax - b.vx * 2.6) * dt; b.vy += (ay - b.vy * 2.6) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    } }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if (a.g !== b.g && abs(a.x - b.x) > 200) continue; const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 1, over = a.r * a.big + b.r * b.big + 4 - d; if (over > 0) { const k = over * 0.5 * (live ? 0.35 : 0.6), wa = b.r / (a.r + b.r), wb = 1 - wa, nx = dx / d, ny = dy / d; a.x -= nx * k * 2 * wa; a.y -= ny * k * 2 * wa; b.x += nx * k * 2 * wb; b.y += ny * k * 2 * wb; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { a.vx += v * nx * wa; a.vy += v * ny * wa; b.vx -= v * nx * wb; b.vy -= v * ny * wb; } } }
  }
  const rise = (t) => (arrived < 0 ? view.h : t.k >= 1 ? 0 : (1 - t.k) ** 3 * view.h * 0.8);
  // Before they have come up the buttons already are where they belong, only not to be seen: so a keyboard finds them
  const put = () => { const come = arrived >= 0; pool.classList.toggle("is-below", !come); for (const t of all) { const s = t.b.matches(":hover") || t.b === document.activeElement ? 1.06 : 1; t.want = s; t.b.style.transform = `translate(${(t.x - t.r).toFixed(1)}px,${(t.y - t.r + (come ? rise(t) : 0)).toFixed(1)}px) scale(${t.big.toFixed(3)})`; } };
  pool.addEventListener("focusin", () => { if (arrived >= 0 && all.every((t) => t.k >= 1)) return; arrived = view.time - 9; for (const t of all) t.k = 1; put(); Sea.next(); });
  const on = () => box.y < view.cam + view.h + 100 && box.y + box.h > view.cam - 100;
  Sea.step((dt) => {
    if (!on()) return; if (arrived < 0 && box.y < view.cam + view.top + view.tall * 0.86) arrived = view.time; if (view.still) { arrived = 0; for (const t of all) { t.k = 1; t.lit = t.b.getAttribute("aria-pressed") === "true" ? 1 : 0; } put(); return; }
    for (const t of all) { t.k = arrived < 0 ? 0 : clamp((view.time - arrived - t.late) / 1.5, 0, 1); const press = t.b.getAttribute("aria-pressed") === "true"; t.lit += ((press ? 1 : 0) - t.lit) * (1 - exp(-dt * 7)); t.big += (((t.want || 1) + (press ? 0.05 : 0)) - t.big) * (1 - exp(-dt * 9)); t.poke *= exp(-dt * 2.4); }
    settle(min(dt, 1 / 40), true); put();
  });

  /* ---------- how they look: a skin that breaks the light into colours ---------- */

  const skins = GL.crowd(null, [4, 4], all.length), soap = GL.program(`${HEAD} layout(location=0) in vec4 place; layout(location=1) in vec4 more; out vec2 k; out vec2 at; flat out vec4 P; flat out vec4 C; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; k=c*1.30; P=place; C=more; at=place.xy+k*place.z; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} ${FOG} uniform sampler2D behind; uniform vec4 lamp; in vec2 k; in vec2 at; flat in vec4 P; flat in vec4 C; out vec4 o;
    void main(){ float a=atan(k.y,k.x), poke=P.w-floor(P.w), seed=floor(P.w), r=length(k)*(1.+.010*sin(a*3.+view.w*1.6+seed)+.055*poke*sin(a*4.+view.w*19.)), px=1.5/P.z, lit=C.w, cover=smoothstep(1.+px,1.-px,r); vec3 glow=lamp.rgb*lit*(exp(-max(r-1.,0.)*9.)*.42)*smoothstep(1.30,1.02,length(k)); if(cover<=0.){ o=vec4(glow,0.); return; }
      float z=sqrt(max(0.,1.-r*r)), rim=pow(1.-z,2.1); vec2 n=k/max(length(k),.001)*r, u=(at-n*P.z*(.18+1.1*pow(r,5.)))/view.xy; vec3 c=texture(behind,vec2(u.x,1.-u.y)).rgb*1.1;
      float film=n.y*1.3+cloud(k*1.6+vec2(seed*3.1,view.w*.10))*1.7+z*.7; vec3 bow=.5+.5*cos(6.2831*(film*vec3(1.,1.22,1.46)+vec3(.0,.33,.62)));
      c+=C.rgb*(.035+.10*rim+.055*smoothstep(-.4,.9,n.y)); c+=(mix(C.rgb,bow,.62)*rim*.62+bow*.030)*(1.-lit*.7); vec3 fire=lamp.rgb*(1.0+1.9*exp(-r*r*2.6)+.9*rim)*(.95+.05*sin(view.w*2.1+seed)); c=mix(c,fire,lit*.97);
      // the light of the sky in it: a window at the top, a small one below
      vec2 w=n-vec2(-.38,-.62); w=mat2(.84,-.54,.54,.84)*w; float win=smoothstep(.055,.0,length(max(abs(w)-vec2(.15,.045),0.))-.02); c+=vec3(.80,.95,1.)*win*(.24+.40*lit); c+=vec3(1.)*smoothstep(.055,.0,abs(r-.885))*smoothstep(.72,1.,dot(n/max(r,.01),vec2(.56,.83)))*.30;
      o=vec4(c*cover+glow*(1.-cover),cover); }`, "soap");
  GL.onleave(() => { pool.style.removeProperty("--pool"); pool.classList.remove("is-below"); for (const g of groups) g.title.removeAttribute("style"); for (const t of all) t.b.removeAttribute("style"); });
  let warm = new Float32Array([1, 0.8, 0.4, 1]); Sea.sizes.push(() => { warm = new Float32Array([...Sea.rgb(getComputedStyle(document.documentElement).getPropertyValue("--lamp")), 1]); });
  Sea.add("mid", (b, behind) => {
    if (!on() || !soap.check()) return; let n = 0; const list = [...all].sort((p, q) => p.lit - q.lit); for (const t of list) { const y = box.y + t.y + rise(t) - view.cam; if (y < -140 || y > view.h + 140) continue; skins.data.set([box.x + t.x, y, t.r * t.big, floor(t.seed * 7) + min(0.98, t.poke), ...HUES[groups.indexOf(t.g) % HUES.length], t.lit], n++ * 8); }
    GL.use(soap, { ...b, behind, lamp: warm }); GL.blend("over"); skins.draw(n);
  });
  return { pick, all, groups };
})();
