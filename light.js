/* light.js
   One tall wall behind the whole page. Every part of the page has three coloured lamps of its own in front of it, and
   there are the shadows of everything that hangs between. This is also the one loop that draws the page: other
   scripts add their things to it. */
const Light = (() => {
  "use strict";
  const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!GL) return null;
  const { gl, canvas, HEAD, TOOLS, QUAD } = GL, { min, max, abs, cos, exp, round, ceil, hypot } = Math, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
  // w, h: the size of the picture. cam: where its upper edge lies on the page. top: where the window begins in it, tall: how
  // high the window is. light: a phone or a tablet, to be drawn with less effort
  const view = { w: 0, h: 0, cam: 0, top: 0, tall: 0, time: 0, dt: 0.016, dpr: 1, fine: 1, still: false, light: matchMedia("(pointer: coarse)").matches }, hand = { x: -1e4, y: -1e4, at: -1e4, vx: 0, vy: 0, on: false, rest: 0 };
  // The picture is a little higher than the window (--spare in index.css). A browser scrolls the page before the scripts hear
  // of it; with some picture to spare nobody sees that. What is still missing is filled with the plain colours of the wall
  const stage = canvas.parentElement; let spare = 120;

  /* ---------- colours. They are in index.css: every part of the page says how its wall is painted ---------- */

  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (s) => { const m = s.trim().match(/^#([0-9a-f]{6})$/i); if (!m) return [0.03, 0.01, 0.05]; const n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255].map((v) => linear(v / 255)); };
  let stops = [], shades = [], length = 1; const css = (n, e = root) => getComputedStyle(e).getPropertyValue(n);
  function tone(y, stops_ = stops) { let i = 0; while (i < stops_.length - 2 && stops_[i + 1].y < y) i++; const a = stops_[i], b = stops_[i + 1] || a, k = clamp((y - a.y) / max(1, b.y - a.y), 0, 1); return [0, 1, 2].map((j) => mix(a.c[j], b.c[j], k)); }

  /* ---------- the lamps ----------
     Every part of the page has three of its own (a halt). They are lit before the reader gets there and stay lit, so nothing
     goes on or off while the page is being scrolled. Where a part comes in from below its lamps still hang beside their places,
     and the three shadows of a thing slide into one while it is scrolled up: the page itself is the motor. After a push the
     lamps swing, each at its own pace */

  const BESIDE = [[-1, 0.16, 0.05], [0.08, -0.3, -0.05], [0.98, 0.3, 0.02]], AWAY = [[-1, -0.2], [0.25, 0.42], [0.85, -0.3]], PACE = [2.35, 2.62, 2.9], PLAIN = { swing: 90, cord: 0, glass: 1, part: 0, door: null, soft: 150, leak: 0.07 };
  const lamps = [0, 1, 2].map((i) => ({ i, on: 1, bright: 0, c_: [1, 1, 1] }));   // the three switches. They count for the whole page
  const halts = []; let zones = [], main = null;
  function halt(el, where, more = {}) {
    const h = { el, where, at: null, top: 0, low: 0, from: -1e5, to: 1e5, goal: 0, awake: false, glow: 0, since: 0, apart: 0, base: null, now: { x: 0, y: 0, z: 500, ax: 0, ay: 0, wide: 0.9, power: 1, gap: 40, fan: 0, ...PLAIN }, L: new Float32Array(12), A: new Float32Array(12), E: new Float32Array(12), B: new Float32Array(4), ...more };
    h.lamps = BESIDE.map(([a, b, c], i) => ({ i, a, b, c, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, held: null, glow: 0 })); halts.push(h); return h;
  }
  // The page is cut into zones, one for every halt. The light of one ends before the next one begins, so each zone is drawn
  // with three lamps only, however many places are on the screen
  function divide() {
    const box = (h) => h.el.getBoundingClientRect(), end = (h) => (h.at.door && h.at.door[3] < 9e4 ? h.at.door[3] : box(h).bottom + scrollY), start = (h) => (h.at.door && h.at.door[1] > -9e4 ? h.at.door[1] : box(h).top + scrollY);
    zones = halts.filter((h) => h.at).sort((a, b) => a.top + a.low - b.top - b.low); let from = -1e5;
    zones.forEach((h, i) => { const n = zones[i + 1]; h.from = from; h.to = from = n ? max(from + 1, round((end(h) + start(n)) / 2)) : 1e5; h.goal = min(h.top - view.tall * 0.42, length - view.tall); });
  }
  // Which place does the reader see most of? It keeps that until another one is clearly better. Its lamps can be taken by the hand
  function nearest() {
    const a = scrollY, b = a + view.tall; let best = null, most = -1e9;
    for (const h of zones) { const over = min(b, h.low) - max(a, h.top), part = over / max(1, min(h.low - h.top, view.tall)), s = over <= 0 ? over / view.tall : h === main ? part + 0.14 : part - 0.12 * (1 - min(1, part * 2.5)); if (s > most) { most = s; best = h; } } return best;
  }
  const away = (h) => (view.still ? 0 : clamp((h.goal - scrollY) / (view.tall * 0.5), 0, 1));   // 1 where it comes in, 0 as soon as there is enough of it to see
  function rouse(h) {   // the reader is coming, or is here all of a sudden: then the lamps go on while one is looking
    h.awake = true; h.since = 0; Object.assign(h.now, PLAIN, h.at); h.apart = away(h); if (!view.still && h.top < scrollY + view.tall * 0.8 && h.low > scrollY) for (const l of h.lamps) { l.ox = AWAY[l.i][0] * h.now.swing; l.oy = AWAY[l.i][1] * h.now.swing; } h.enter?.();
  }
  // Words are easy to read where it is dark: the light ends before they begin, whether they stand beside, above or below the lit place
  function door(lit, words) {
    const p = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY }; }, h = p(lit), d = [-1e5, -1e5, 1e5, 1e5];
    for (const e of words) { const r = e && p(e); if (!r || r.r - r.l < 2) continue; if (r.l >= h.r - 8) d[2] = min(d[2], r.l - 12); else if (r.r <= h.l + 8) d[0] = max(d[0], r.r + 12); else if (r.t >= h.b - 8) d[3] = min(d[3], r.t - 6); else if (r.b <= h.t + 8) d[1] = max(d[1], r.b + 6); } return d;
  }
  function hang(h, dt) {
    const n = h.now, still = view.still; h.since += dt; h.glow = still ? 1 : min(1, h.glow + dt / 0.62); Object.assign(n, h.at); h.live?.(n, dt);
    h.apart = still ? 0 : h.apart + (away(h) - h.apart) * (1 - exp(-dt * 20)); const s = n.swing * ease(h.apart), early = 1 - clamp((h.since - 1.1) / 0.5, 0, 1);   // at first they come to rest quickly, a push later on lasts longer
    for (const l of h.lamps) {
      l.glow = clamp(h.glow * 1.9 - l.i * 0.42, 0, 1) * (flash < 0 ? 1 : flash < 0.15 ? 1 + flash * 9 : flash < 4.6 ? 0 : clamp((flash - 4.6) / 0.7 - l.i * 0.25, 0, 1)); l.dx = AWAY[l.i][0] * s; l.dy = AWAY[l.i][1] * s; const x = n.x + l.a * n.gap + l.dx, y = n.y + l.b * n.gap + l.dy;
      if (still) l.ox = l.oy = l.oz = l.vx = l.vy = l.vz = 0;
      else if (l.held) { const k = 1 - exp(-dt * 16), dx = l.held.x - x - l.ox, dy = l.held.y - y - l.oy; l.vx = dx * k / dt; l.vy = dy * k / dt; l.ox += dx * k; l.oy += dy * k; }
      else { const w = PACE[l.i] * (1 + 1.35 * early), c = 1.05 + (2 * w - 1.05) * early, t = dt / 3; for (let i = 0; i < 3; i++) { l.vx += (-w * w * l.ox - c * l.vx) * t; l.vy += (-w * w * 2.6 * l.oy - (c + 0.8) * l.vy) * t; l.vz += (-w * w * 1.1 * l.oz - c * l.vz) * t; l.ox += l.vx * t; l.oy += l.vy * t; l.oz += l.vz * t; } }
      l.x = x + l.ox; l.y = y + l.oy; l.z = n.z + l.c * n.gap + l.oz;
    }
  }
  // Somebody moves the air near a lamp. In pixels of the window
  const push = (x, y, dx, dy, reach = 150) => { for (const h of zones) if (h.base) for (const l of h.lamps) { const s = place(l), d = hypot(s.x - x, s.y - y), k = max(0, 1 - d / reach); l.vx += dx * k; l.vy += dy * k * 0.4; l.vz += (dx - dy) * 0.25 * k; } };
  // Where the reader sees something that hangs in front of the wall (x, y on the page), in pixels of the window
  function place(p) { const cx = view.w * 0.5, cy = view.tall * 0.42, k = 2200 / (2200 - p.z); return { x: cx + (p.x - cx) * k, y: cy + (p.y - scrollY - cy) * k, k }; }

  /* ---------- the wall ---------- */

  // Plaster, put on by hand: which way every point of it leans. Worked out once, at the start; it repeats after TILE pixels
  const TILE = view.light ? 512 : 1024; let stucco = null;
  const trowel = GL.program(`#version 300 es
    void main(){ gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.); }`, `#version 300 es
    precision highp float; uniform sampler2D noise; uniform float tile; out vec4 o;
    float knot(ivec2 i, int n, int k){ return texelFetch(noise,(((i%n+n)%n)+ivec2(k*37,k*71))&255,0).r; }
    float grid(vec2 p, float per, int k){ int n=int(max(per*tile+.5,1.)); vec2 q=p*float(n), f=fract(q); ivec2 i=ivec2(floor(q)); f=f*f*(3.-2.*f); return mix(mix(knot(i,n,k),knot(i+ivec2(1,0),n,k),f.x),mix(knot(i+ivec2(0,1),n,k),knot(i+ivec2(1,1),n,k),f.x),f.y); }
    float rough(vec2 p){ return (grid(p,.011,0)*.5+grid(p,.022,1)*.25+grid(p,.044,2)*.125+grid(p,.088,3)*.0625)*5.2+grid(p,.16,4)*.55+grid(p,.62,5)*.34; }
    void main(){ vec2 p=gl_FragCoord.xy/(tile*2.); float d=2./tile, h=rough(p); o=vec4((h-vec2(rough(p+vec2(d,0.)),rough(p+vec2(0.,d))))*.544+.5,0.,1.); }`, "trowel");
  const wall = GL.program(QUAD, `${HEAD} ${TOOLS}
    uniform sampler2D shade; uniform sampler2D print; uniform sampler2D stucco; uniform float tile; uniform vec4 after; uniform vec4 lampo[3]; uniform vec4 aimo[3]; uniform vec4 dooro; uniform vec2 zoneo; in vec2 at; out vec4 o;   // after: how much the wall still glows, how far the page has moved since, the edge of the light then
    void main(){
      vec2 p=vec2(at.x,at.y+view.z); vec3 n=normalize(vec3((texture(stucco,p/tile).rg-.5)*.625,1.)), sum=vec3(0.); float g=gate(at,door,zone);
      if(g>.002){ vec2 u=vec2(at.x/view.x,1.-at.y/view.y), e=.8/view.xy; vec3 free=(textureLod(shade,u,0.).rgb*2.+textureLod(shade,u+e,0.).rgb+textureLod(shade,u-e,0.).rgb+textureLod(shade,u+vec2(e.x,-e.y),0.).rgb+textureLod(shade,u-vec2(e.x,-e.y),0.).rgb)/6.;
        for(int i=0;i<3;i++){ vec3 d=vec3(at,0.)-lamp[i].xyz; float l=length(d); d/=l; float a=max(dot(n,-d),0.)*mix(1.,pow(max(-d.z,.001),.6),.8); sum+=gel[i].rgb*(a*fall(lamp[i],l)*cone(i,d)*free[i]); } sum*=g; }
      vec3 c=(wall(at.y)*sum+dim(at.y)*(.72+.28*n.z+(n.x+n.y)*.5))*(.943+.14*(grain(p*.004)*.5+grain(p*.0083+7.3)*.25));
      if(after.x>.002){ vec2 q=vec2(at.x,at.y+after.y), w=vec2(q.x/view.x,1.-q.y/view.y); if(w.y>0.&&w.y<1.){ vec3 s=textureLod(print,w,0.).rgb; float k=0.; for(int i=0;i<3;i++){ vec3 d=vec3(q,0.)-lampo[i].xyz; float l=length(d); d/=l; k+=fall(lampo[i],l)*max(-d.z,0.)*smoothstep(after.z,after.w,dot(d,aimo[i].xyz))*s[i]; } k*=gate(q,dooro,zoneo); c+=vec3(.055,.62,.30)*after.x*min(k,2.4)*(.8+.4*grain(p*.013)); } }
      o=vec4(film(c),1.); }`, "wall");

  /* ---------- the lamps themselves: a ball of milky glass on a thin cable ---------- */

  const bulbs = GL.program(`${HEAD}
    uniform vec4 size; flat out int I; out vec2 at; flat out vec4 S;
    void main(){ I=gl_InstanceID%3; bool cable=gl_InstanceID<3; vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec3 s=seen(lamp[I].xyz); float r=size.x*s.z; vec2 p;
      if(cable){ float up=s.y+40.; p=s.xy+vec2(c.x*4.,-r*.8-(c.y*.5+.5)*up); p.x+=(p.y-s.y)*-size[I+1]; } else p=s.xy+c*r*6.6;
      at=p; S=vec4(s.xy,r,cable?1.:0.); gl_Position=spot(p,lamp[I].z); }`, `${HEAD} ${TOOLS}
    uniform vec4 size; uniform vec4 lit; uniform float cord; flat in int I; in vec2 at; flat in vec4 S; out vec4 o; vec3 bright(vec3 c){ return film(c); }
    void main(){ vec2 d=at-S.xy; float on=lit[I]; vec3 g=gel[I].rgb/max(gel[I].r,max(gel[I].g,gel[I].b));
      if(S.w>.5){ float x=d.x+d.y*size[I+1]; float a=smoothstep(1.7,.7,abs(x)); if(cord>1.) a*=smoothstep(-cord,-cord*.35,d.y); vec3 c=mix(vec3(.02),g*.8,exp(d.y/190.)*on)+.03; o=vec4(bright(c)*a,a); return; }
      float r=length(d), R=S.z, a=smoothstep(R+.8,R-.8,r); vec2 q=d/R; float z=sqrt(max(1.-dot(q,q),0.));
      vec3 tint=pow(g,vec3(.4545)), hot=mix(tint*mix(.30,.86,on),mix(tint*.42,mix(tint,vec3(1.),.70),on),pow(z,1.7)); hot+=.35*pow(max(dot(vec3(q,z),normalize(vec3(-.45,-.6,.65))),0.),60.); float cap=smoothstep(1.2,-1.2,abs(d.x)-R*.34)*smoothstep(1.2,-1.2,abs(d.y+R*1.02)-R*.22); 
      vec3 c=min(hot,1.); c=mix(c,vec3(.10,.08,.11)+.12*smoothstep(-.3,.1,q.x)*smoothstep(.3,-.1,q.x),cap); a=max(a,cap);
      float halo=(exp(-r/(R*1.1))*.62+exp(-r/(R*3.))*.23)*on*(1.-smoothstep(R*2.6,R*6.5,r)); o=vec4(c*a+g*halo*(1.-a),a); }`, "bulbs");
  // The cable comes out of the dark at the upper end of the zone. Only on the first screen it comes from above
  function glass(h) { const l = h.lamps[1], room = h.from < -9e4 ? 0 : max(60, (l.y - h.from) * 0.92), cord = h.now.cord && room ? min(h.now.cord, room) : h.now.cord || room; GL.use(bulbs, { ...h.base, cord, size: [min(26, 15 + view.w * 0.009), ...h.lamps.map((l) => (l.ox + l.dx) / 900)] }); GL.quads(6); }

  // Whatever the lamps shone on goes on glowing when all of them are out, and the last shadows stay on the wall for a while
  let print = null, after = 0, kept = null, flash = -1, dim = false; const dark = () => lamps.every((l) => !l.on) || (flash >= 0 && flash < 4.6);
  const keep = (list) => { if (!print) print = GL.picture(shade.w, shade.h); else print.size(shade.w, shade.h); shade.copy(print); kept = { cam: view.cam, of: new Map(list.map((h) => [h, { lampo: h.L.slice(), aimo: h.A.slice(), beam: h.base.beam, dooro: h.base.door, zoneo: h.base.zone }])) }; after = 1; };
  let shade = null, flow = 0, was = 0, late = 0.016; const casts = [], things = { air: [], front: [] }, steps = [];

  /* ---------- how big everything is ---------- */

  function measure() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; spare = parseFloat(css("--spare")) || 120; view.w = w; view.h = h; view.tall = h - spare; length = stage.clientHeight;
    const parts = [...document.querySelectorAll("[data-wall]")]; stops = []; shades = []; for (const p of parts) { const r = p.getBoundingClientRect(), y = r.top + scrollY; for (const [list, name] of [[stops, "--wall"], [shades, "--shade"]]) { const all = ["", "-mid", "-end"].map((end) => css(name + end, p).trim()); const e = min(0.16, 74 / max(1, r.height)); for (const [k, c] of all[1] || all[2] ? [[0, all[0]], [0.5, all[1]], [1, all[2]]] : [[e, all[0]], [1 - e, all[0]]]) if (c) list.push({ y: y + r.height * k, c: rgb(c), css: c }); } }
    for (const list of [stops, shades]) list.sort((a, b) => a.y - b.y);
    stage.style.background = `linear-gradient(${shades.map((p) => `${p.css} ${round(p.y)}px`).join(", ")})`; lamps.forEach((l) => { l.c_ = rgb(css(`--gel-${l.i + 1}`)); }); fit();
    for (const f of api.sizes) f(view); for (const h of halts) { const r = (h.lit || h.el).getBoundingClientRect(); h.top = r.top + scrollY; h.low = r.bottom + scrollY; h.at = h.where({ x: r.left, y: h.top, w: r.width, h: r.height }, view); } divide();
  }
  // How many dots the picture has. That empties it, so it is only done right before it is drawn again
  let fits = true; function fit() {
    fits = true; const most = Math.sqrt(8.3e6 / (view.w * view.h)), d = max(0.5, round(min(devicePixelRatio || 1, view.light ? 1.75 : 2, most) * view.fine * 4) / 4), cw = round(view.w * d), ch = round(view.h * d); view.dpr = d; if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const q = min(1, d * 0.62), bw = round(view.w * q), bh = round(view.h * q); if (!shade) shade = GL.picture(bw, bh); else shade.size(bw, bh);
  }

  /* ---------- the loop ---------- */

  let before = 0, asked = 0, touched = 0, scrolled = -1e4, skip = false; const wake = () => { touched = performance.now(); }; for (const type of ["pointermove", "pointerdown", "keydown", "scroll", "wheel"]) addEventListener(type, wake, { passive: true }); addEventListener("scroll", () => { scrolled = performance.now(); }, { passive: true });
  function frame(now) {
    asked = 0; if (document.hidden || GL.lost) return; const lazy = view.time > 7 && now - touched > (view.light ? 12000 : 25000); if (lazy && (skip = !skip)) { ask(); return; }   // nobody has touched the page for a while: every second picture is enough, and a phone stays cool
    const gap = (now - before) / 1000 || 0.016; before = now; late += (min(gap, 0.1) - late) * 0.12; tick(min(0.05, max(0.001, gap))); if (!view.still || --left > 0) ask(); if (!lazy && !view.still && view.time > 1.5) pace(gap); else gaps.length = 0;
  }
  // If the graphics card does not keep up, the picture is drawn smaller. If that is no help it was not the card: some phones
  // allow only thirty pictures a second to save their battery, and then it may as well be sharp. Sharper only while the page rests
  const SIZES = [1, 0.86, 0.72, 0.57, 0.45]; let size = 0, best = 0, quick = 0, trial = null, raised = false; const gaps = [], resize = (n) => { size = n; view.fine = SIZES[n]; fits = false; };
  function pace(gap) {
    if (GL.busy()) { gaps.length = 0; return; } gaps.push(gap); if (gaps.length < 24 && !(gaps.length > 6 && gaps.length * gaps[gaps.length - 1] > 0.7)) return; const each = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps.length = 0;   // the middle one: a single hiccup says nothing
    if (trial) { if (trial.wait-- > 0) return; const { from, was } = trial; trial = null; if (each > was * 0.9) { best = 9; resize(from); return; } }
    if (best > 3) return; if (each > 0.024 && size < 4) { if (raised) best = size + 1; trial = { from: size, was: each, wait: 1 }; resize(min(4, size + (raised ? 1 : each > 0.055 ? 4 : 2))); quick = 0; } else if (each < 0.0185 && size > best && ++quick > 14 && performance.now() - scrolled > 500) { quick = 0; raised = true; resize(size - 1); }
  }
  // If nothing moves, a picture is only drawn when something has changed, and then twice: some things are measured while the first one is drawn
  let left = 0; const ask = () => { if (!asked && !GL.lost) asked = requestAnimationFrame(frame); }, next = () => { left = 2; ask(); }, G = new Float32Array(12), W = new Float32Array(20), D = new Float32Array(20), WIDE = [-1e5, -1e5, 1e5, 1e5], NONE = [0, 0, 0, 1], APART = [[-1, 0.3], [0.1, -0.7], [0.9, 0.4]];
  // What the shaders have to know about a halt: every lamp in the picture, where it points, and the place its shadows are cast from. At rest that is nearly the same for all three
  function set(h, cam, all) {
    const n = h.now, a = cos(n.wide); for (const l of h.lamps) { const i = l.i, w = lamps[i].bright * l.glow, dx = n.ax + l.a * n.fan - l.x, dy = n.ay - l.y, d = hypot(dx, dy, l.z); h.B[i] = w; h.L.set([l.x, l.y - cam, l.z, w * n.power], i * 4); h.A.set([dx / d, dy / d, -l.z / d, a], i * 4); h.E.set([n.x + l.dx + l.ox + APART[i][0] * n.part, n.y + l.dy + l.oy + APART[i][1] * n.part - cam, n.z + l.oz, 1], i * 4); }
    h.base = { ...all, halt: h, lamp: h.L, lit: h.B, aim: h.A, eye: h.E, beam: n.wide < 0.3 ? [cos(n.wide * 1.2), cos(n.wide * 0.88)] : [a - 0.085, a + 0.05], door: n.door ? [n.door[0], n.door[1] - cam, n.door[2], n.door[3] - cam] : WIDE, jamb: [n.soft, n.leak], zone: [h.from - cam, h.to - cam] };
  }
  function tick(dt) {
    if (wall.failed || trowel.failed) { GL.leave(); return; } if (!stops.length || !shades.length) { measure(); if (!stops.length || !shades.length) { setTimeout(next, 80); return; } } if (!fits) fit();
    view.dt = dt; view.time += view.still ? 0 : dt; const at = scrollY; flow = view.still ? 0 : flow + (clamp((at - was) / dt, -6000, 6000) - flow) * (1 - exp(-dt * 14)); was = at;
    // most of the picture to spare lies where the page is going, and more of it if a picture takes long. In steps of four, so that every pixel keeps its place on the page
    const cam = 4 * ceil(clamp(at - spare * (0.5 - 0.44 * clamp(flow / 1300, -1, 1)) + clamp(flow * clamp(late - 0.012, 0, 0.08), -spare * 0.5, spare * 0.5), 0, max(0, length - view.h)) / 4); if (cam !== view.cam || !canvas.style.transform) { view.cam = cam; canvas.style.transform = `translate3d(0,${cam}px,0)`; } view.top = at - cam; if (hand.on) hand.y = hand.at + view.top;
    hand.rest += dt; if (flash >= 0 && (flash += dt) > 6) flash = -1; for (const l of lamps) l.bright = view.still ? l.on : l.bright + (l.on - l.bright) * (1 - exp(-dt * (l.on ? 5 : 11)));
    main = nearest(); const close = [], ahead = view.tall * 0.4; for (const h of zones) { if (!h.awake && h.to > at - ahead && h.from < at + view.tall + ahead) rouse(h); if (h.awake && h.to > cam - 420 && h.from < cam + view.h + 420) { hang(h, dt); close.push(h); } else h.base = null; }
    const out = dark(); if (out) after *= exp(-dt / 4.2); else if (kept && (after *= exp(-dt * 7)) < 0.002) kept = null; for (const s of steps) s(dt, view); hand.vx *= 0.86; hand.vy *= 0.86; if (!stucco && trowel.check()) stucco = GL.pattern(TILE * 2, trowel, { noise: GL.noise, tile: TILE }); if (!stucco || !wall.check()) { next(); return; }
    lamps.forEach((l, i) => G.set([...l.c_, 1], i * 4)); [0, 0.25, 0.5, 0.75, 1].forEach((k, i) => { W.set([...tone(cam + view.h * k), 1], i * 4); D.set([...tone(cam + view.h * k, shades), 1], i * 4); });
    const all = { view: [view.w, view.h, cam, view.time % 1000], pane: [view.w * 0.5, view.top + view.tall * 0.42, view.tall, view.top], gel: G, paint: W, dusk: D, noise: GL.noise, shade, stucco, tile: TILE }, seen = close.filter((h) => h.to > cam && h.from < cam + view.h); for (const h of close) set(h, cam, all); api.base = main?.base || null;
    const rows = (h, tall) => { const k = tall / view.h, a = round(clamp(h.from - cam, 0, view.h) * k), b = round(clamp(h.to - cam, 0, view.h) * k); gl.scissor(0, tall - b, 16384, b - a); };   // only this zone
    shade.into(); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); GL.blend("shade"); gl.enable(gl.SCISSOR_TEST); for (const h of seen) { rows(h, shade.h); for (let i = 0; i < 3; i++) if (h.L[i * 4 + 3] > 0.01) { gl.colorMask(i === 0, i === 1, i === 2, false); for (const f of casts) f(h.base, i); } } gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); if (out && !dim) keep(seen); dim = out;
    GL.screen(); GL.blend(null); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); for (const h of seen) { rows(h, canvas.height); const k = kept?.of.get(h); GL.use(wall, k ? { ...h.base, print, after: [after, cam - kept.cam, ...k.beam], lampo: k.lampo, aimo: k.aimo, dooro: k.dooro, zoneo: k.zoneo } : { ...h.base, after: NONE }); GL.full(); } gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST); for (const f of things.air) f(); gl.disable(gl.DEPTH_TEST); GL.blend("over"); if (bulbs.check()) for (const h of close) if (h.now.glass) glass(h); if (api.base) for (const f of things.front) f(api.base); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH]); if (!api.lit) { api.lit = true; root.classList.add("lit"); } if (view.still && GL.busy()) setTimeout(next, 90);
  }

  /* ---------- work that can wait ----------
     It is done piece by piece, when the processor has nothing else to do, and not while the page is being scrolled */

  const jobs = []; let waiting = false; const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1200 }) : (f) => setTimeout(f, 40);
  function work() { waiting = false; if (performance.now() - scrolled < 180) { waiting = true; setTimeout(() => idle(work), 150); return; } jobs.shift()?.(); if (jobs.length) { waiting = true; idle(work); } }
  const later = (...list) => { jobs.push(...list); if (!waiting && jobs.length) { waiting = true; idle(work); } };

  /* ---------- the pointer ---------- */

  function move(e) { const x = e.clientX, y = e.clientY + view.top; if (!hand.on || hypot(x - hand.x, e.clientY - hand.at) > 0.5) hand.rest = 0; if (hand.on) { hand.vx = mix(hand.vx, x - hand.x, 0.6); hand.vy = mix(hand.vy, e.clientY - hand.at, 0.6); } hand.x = x; hand.y = y; hand.at = e.clientY; hand.on = true; }
  let going = 0, first = null; const taps = [], mouse = (e) => e.pointerType === "mouse", away_ = () => { hand.on = false; hand.x = hand.y = hand.at = -1e4; hand.vx = hand.vy = 0; };
  addEventListener("pointermove", move, { passive: true }); document.addEventListener("pointerleave", (e) => { if (mouse(e)) away_(); }); addEventListener("blur", away_);
  // The button of a mouse counts at once. A finger may only want to scroll: there it has to be a real tap, and it is remembered for a moment
  addEventListener("pointerdown", (e) => { clearTimeout(going); if (mouse(e)) { if (!e.button) for (const f of taps) f(e); return; } away_(); move(e); first = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, { passive: true });
  addEventListener("pointerup", (e) => { if (mouse(e)) return; if (first && hypot(e.clientX - first.x, e.clientY - first.y) < 12 && performance.now() - first.t < 500) for (const f of taps) f(e); first = null; clearTimeout(going); going = setTimeout(away_, 800); }, { passive: true });
  addEventListener("pointercancel", () => { first = null; away_(); });   // now it scrolls

  const api = {
    view, hand, calm, lamps, sizes: [], watched: [], base: null, mix, clamp, rgb, css, tone, measure,
    dark: (y) => `#${tone(y, shades).map((v) => round(255 * min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("")}`, next, tick, place, push, wake, door, halt, later,
    get at() { return main; }, get zones() { return zones; }, get shade() { return shade; }, get pictures() { return size; },
    cast(f) { casts.push(f); }, add(layer, f) { things[layer].push(f); }, step(f) { steps.push(f); }, tap(f) { taps.push(f); },
    start() { view.still = calm.matches || api.quiet; was = scrollY; measure(); addEventListener("resize", () => { if (canvas.clientWidth === view.w && canvas.clientHeight === view.h) return; measure(); next(); });   // the bar of a phone's browser that comes and goes changes nothing here
      // Something has become higher or lower, and everything below it has moved. That is drawn at once, before anybody sees it
      const sizes = new ResizeObserver(() => { measure(); if (api.lit && !document.hidden && !GL.lost) tick(0.001); next(); }); for (const e of [document.body, ...api.watched]) sizes.observe(e); addEventListener("scroll", next, { passive: true }); document.addEventListener("visibilitychange", () => { before = performance.now(); next(); }); next(); },
    flash() { if (!view.still) { flash = 0; next(); } },
    hush(on) { api.quiet = on; view.still = on || calm.matches; before = performance.now(); next(); },
  };
  calm.addEventListener("change", () => { view.still = calm.matches || api.quiet; next(); });
  return api;
})();
