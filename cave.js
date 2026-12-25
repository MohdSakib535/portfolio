/* cave.js
   The game. Something is down, somewhere in the dark: find the red light. A ping runs through the tunnels
   like a wave and shows the walls for a moment. Every cave is dug by chance, and checked for a way through. */
const Cave = (() => {
  "use strict";
  const el = document.getElementById("cave"); if (!GL || !Ice || !Life || !Creatures || !el) return null;
  const { $, node } = Page, { HEAD, TOOLS } = GL, { view, clamp, mix } = Sea, { min, max, abs, sin, exp, sqrt, floor, round, hypot, random } = Math, K = 5, say = $("#caveSay");
  let W = 0, H = 0, box = { x: 0, y: 0 }, cell = 18, used = 0, GW = 0, GH = 0, rock = null, far = null, start = null, goal = null, dist = null, flows = [], light = null, state = "ready", pings = 0, knocks = 0, took = 0, clock = 0, won = 0, woke = false, dirty = false, playing = false, stuck = 0;
  const boat = { x: 0, y: 0, vx: 0, vy: 0, yaw: 1.05, ax: 1, ay: 0, mood: 0, beat: 0 }, keys = new Set(), aim = { on: false, x: 0, y: 0 }, waves = [{ at: -99 }, { at: -99 }], sub = Creatures.portrait("boat");

  /* ---------- digging ---------- */

  const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function walk(ok, from) { const d = new Int16Array(GW * GH).fill(-1), q = [from]; d[from] = 0; for (let i = 0; i < q.length; i++) { const c = q[i]; for (const [x, y] of NEAR) { const n = c + x + y * GW; if (ok[n] && d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } } return { d, last: q[q.length - 1], n: q.length }; }
  function carve() {
    let best = null; for (let turn = 0; turn < 60; turn++) {
      let g = new Uint8Array(GW * GH); const edge = (x, y) => x < 2 || y < 2 || x > GW - 3 || y > GH - 3; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) g[y * GW + x] = edge(x, y) || random() < 0.475 ? 1 : 0;
      for (let k = 0; k < 5; k++) { const n = new Uint8Array(GW * GH); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { if (edge(x, y)) { n[y * GW + x] = 1; continue; } let s = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) s += g[(y + v) * GW + x + u]; n[y * GW + x] = s >= 5 ? 1 : 0; } g = n; }
      const free = new Uint8Array(GW * GH), left = []; for (let y = 2; y < GH - 2; y++) for (let x = 2; x < GW - 2; x++) { let s = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) s += g[(y + v) * GW + x + u]; if (!s) { free[y * GW + x] = 1; left.push(y * GW + x); } } if (left.length < 30) continue;
      const one = walk(free, left[floor(random() * left.length)]), two = walk(free, one.last), long = two.d[two.last], score = long * (0.6 + min(1, two.n / (GW * GH * 0.20)) * 0.4); if (!best || score > best.score) best = { score, g, free, a: one.last, b: two.last, long }; if (best.long > (GW + GH) * 1.25 && turn > 12) break;
    }
    rock = best.g; let { a, b } = best; const wide = GW > GH, side = (c) => (wide ? c % GW : floor(c / GW)); if (side(a) > side(b)) [a, b] = [b, a]; const at = (c) => ({ x: c % GW + 0.5, y: floor(c / GW) + 0.5 });
    // what cannot be reached from there is rock
    const open = new Uint8Array(GW * GH).map((_, i) => 1 - rock[i]), can = walk(open, a).d; for (let i = 0; i < rock.length; i++) if (can[i] < 0) rock[i] = 1;
    const tw = GW * K, th = GH * K, soft = new Float32Array(GW * GH), get = (x, y) => rock[clamp(y, 0, GH - 1) * GW + clamp(x, 0, GW - 1)]; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) s += get(x + u, y + v) * (2 - abs(u)) * (2 - abs(v)); soft[y * GW + x] = s / 16; }
    const s = (x, y) => soft[clamp(y, 0, GH - 1) * GW + clamp(x, 0, GW - 1)], A = new Float64Array(tw * th), B = new Float64Array(tw * th); for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const fx = (x + 0.5) / K - 0.5, fy = (y + 0.5) / K - 0.5, i = floor(fx), j = floor(fy), u = fx - i, v = fy - j, val = mix(mix(s(i, j), s(i + 1, j), u), mix(s(i, j + 1), s(i + 1, j + 1), u), v), wall = val > 0.5; A[y * tw + x] = wall ? 0 : 1e9; B[y * tw + x] = wall ? 1e9 : 0; } Ice.spread(A, tw, th); Ice.spread(B, tw, th);
    let d = new Float32Array(tw * th).map((_, i) => (A[i] - B[i]) / K); for (let k = 0; k < 3; k++) { const n = new Float32Array(tw * th); for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { let sum = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) sum += d[clamp(y + v, 0, th - 1) * tw + clamp(x + u, 0, tw - 1)] * (2 - abs(u)) * (2 - abs(v)); n[y * tw + x] = sum / 16; } d = n; } far = d;
    // The two ends are looked for again in the finished cave, on ways that are surely wide enough. How long the way is, is measured with every gap that might do
    const wider = (than) => new Uint8Array(GW * GH).map((_, i) => (D(i % GW + 0.5, floor(i / GW) + 0.5) > than ? 1 : 0)), ok = wider(1.35), seed = ok[a] ? a : ok[b] ? b : -1; if (seed < 0) return 0;
    const one = walk(ok, seed).last, ends = [one, walk(ok, one).last].sort((p, q) => side(p) - side(q)); start = at(ends[0]); goal = at(ends[1]); return walk(wider(0.6), ends[0]).d[ends[1]];
  }
  function dig() {
    for (let turn = 0; turn < 12; turn++) if (carve() > (GW + GH) * (0.72 - turn * 0.04)) break;
    const tw = GW * K, th = GH * K; if (!dist) dist = GL.texture({ w: tw, h: th, kind: "half", data: far }); else { dist.size(tw, th); dist.set(far); } if (!flows.length) flows = [0, 1].map(() => GL.texture({ w: GW, h: GH, kind: "half", data: new Float32Array(GW * GH).fill(999) })); else for (const f of flows) { f.size(GW, GH); f.set(new Float32Array(GW * GH).fill(999)); }
  }
  const D = (x, y) => { const fx = clamp(x * K - 0.5, 0, GW * K - 1.01), fy = clamp(y * K - 0.5, 0, GH * K - 1.01), i = floor(fx), j = floor(fy), u = fx - i, v = fy - j, w = GW * K, a = far[j * w + i], b = far[j * w + i + 1], c = far[(j + 1) * w + i], d = far[(j + 1) * w + i + 1]; return mix(mix(a, b, u), mix(c, d, u), v); };
  // How long sound needs from here to everywhere, round all the corners
  function flow(x, y) {
    const t = new Float32Array(GW * GH).fill(999), c = floor(y) * GW + floor(x); for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const n = c + u + v * GW; if (n >= 0 && n < t.length && !rock[n]) t[n] = hypot((n % GW) + 0.5 - x, floor(n / GW) + 0.5 - y); }
    const step = (i) => { if (rock[i]) return; const a = min(rock[i - 1] ? 999 : t[i - 1], rock[i + 1] ? 999 : t[i + 1]), b = min(rock[i - GW] ? 999 : t[i - GW], rock[i + GW] ? 999 : t[i + GW]), n = abs(a - b) < 1 ? (a + b + sqrt(2 - (a - b) ** 2)) / 2 : min(a, b) + 1; if (n < t[i]) t[i] = n; };
    for (let k = 0; k < 14; k++) { for (let yy = 1; yy < GH - 1; yy++) { for (let xx = 1; xx < GW - 1; xx++) step(yy * GW + xx); for (let xx = GW - 2; xx > 0; xx--) step(yy * GW + xx); } for (let yy = GH - 2; yy > 0; yy--) { for (let xx = 1; xx < GW - 1; xx++) step(yy * GW + xx); for (let xx = GW - 2; xx > 0; xx--) step(yy * GW + xx); } }
    for (let k = 0; k < 4; k++) { const n = t.slice(); for (let yy = 0; yy < GH; yy++) for (let xx = 0; xx < GW; xx++) { const i = yy * GW + xx; if (t[i] < 999) continue; let m = 999; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const X = xx + u, Y = yy + v; if (X >= 0 && Y >= 0 && X < GW && Y < GH) m = min(m, t[Y * GW + X] + hypot(u, v)); } n[i] = m; } t.set(n); } return t;
  }

  /* ---------- the rules ---------- */

  const hint = () => (matchMedia("(pointer: coarse)").matches ? "Ping to see. Steer with the stick, or tap where to go." : "Click to ping. The submarine follows your pointer."), some = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, tell = (s) => { say.textContent = s; };
  function fresh() { dig(); Object.assign(boat, { x: start.x, y: start.y, vx: 0, vy: 0, ax: goal.x > start.x ? 1 : -1, ay: 0 }); state = "ready"; pings = knocks = took = won = 0; waves[0].at = waves[1].at = -99; aim.on = false; tell(hint()); Sea.next(); }
  function ring() { const w = waves[0].at < waves[1].at ? waves[0] : waves[1], i = waves.indexOf(w); w.at = clock; flows[i].set(flow(boat.x, boat.y)); boat.mood = 1; Sea.next(); }
  const buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };
  function begin() { if (state === "done") { fresh(); ring(); } if (state === "ready") { state = "on"; tell("Find the red light."); } used = clock; Sea.next(); }
  function ping() { if (state === "done") return fresh(), ring(); state = "on"; used = clock; pings++; ring(); buzz(14); tell(`${some(pings, "ping")} so far. Steer to the red light.`); }
  function finish() {
    state = "done"; aim.on = false; buzz([30, 60, 30, 60, 90]); let best = pings; try { best = min(pings, +localStorage.getItem("cave") || 99); localStorage.setItem("cave", best); } catch {} const time = some(max(1, round(took)), "second");
    tell(`Back up, with ${some(pings, "ping")} in ${time}. ${pings < 3 ? "You could take my next shift." : pings < 6 ? "Well steered." : "It runs again, and that is what counts."}${best < pings ? ` Your best is ${some(best, "ping")}.` : ""}`);
  }
  const mouse = (e) => e.pointerType === "mouse", place = (e) => { const r = el.getBoundingClientRect(); aim.x = (e.clientX - r.left) / cell; aim.y = (e.clientY - r.top) / cell; };
  el.addEventListener("pointerdown", (e) => { if (e.button || !mouse(e)) return; e.preventDefault(); el.focus({ preventScroll: true }); place(e); ping(); aim.on = true; aim.till = 0; Sea.next(); });
  el.addEventListener("pointermove", (e) => { if (!mouse(e)) return; place(e); aim.on = state === "on"; aim.till = 0; Sea.next(); }); el.addEventListener("pointerleave", (e) => { if (mouse(e)) aim.on = false; });

  /* ---------- the same with two thumbs ----------
     A stick, and next to it the ping. A tap in the cave says where to go. A finger that moves over the cave scrolls the page */

  const stick = { on: false, x: 0, y: 0 }, go = $("#caveGo"), pad = node("div", { className: "pad", ariaHidden: "true" }, node("i")), knob = pad.firstChild, mark = node("i", { className: "cave__mark" }); go?.prepend(pad); el.append(mark);
  function lean(e) { const r = pad.getBoundingClientRect(), R = r.width * 0.31, x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R, l = max(1, hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${(stick.x * R).toFixed(1)}px,${(stick.y * R).toFixed(1)}px)`; Sea.next(); }
  const loose = () => { stick.on = false; stick.x = stick.y = 0; knob.style.transform = ""; pad.classList.remove("is-held"); };
  pad.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch {} stick.on = true; aim.on = false; pad.classList.add("is-held"); begin(); lean(e); show(); });
  pad.addEventListener("pointermove", (e) => { if (stick.on) lean(e); }); for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(type, loose); pad.addEventListener("contextmenu", (e) => e.preventDefault());
  Sea.tap((e) => { if (mouse(e) || !el.contains(document.elementFromPoint(e.clientX, e.clientY))) return; begin(); place(e); aim.on = true; aim.till = clock + 7; stuck = 0; mark.style.left = `${aim.x * cell}px`; mark.style.top = `${aim.y * cell}px`; mark.classList.remove("is-on"); void mark.offsetWidth; mark.classList.add("is-on"); show(); });
  // The whole game belongs on the screen while it is played
  function show() { const box_ = $("#play") || el, r = box_.getBoundingClientRect(), tall = innerHeight; if (r.top >= 0 && r.bottom <= tall) return; const top = r.height > tall - 16 ? r.top - 8 : r.bottom > tall ? r.bottom - tall + 10 : r.top - 10; scrollBy({ top, behavior: view.still ? "instant" : "smooth" }); }
  const WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  el.addEventListener("keydown", (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (WAY[k] && !e.metaKey && !e.ctrlKey) { e.preventDefault(); keys.add(k); begin(); } else if (k === " " || k === "Enter") { e.preventDefault(); if (!e.repeat) ping(); } }); addEventListener("keyup", (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); }); el.addEventListener("blur", () => keys.clear());
  let pressed = -1e4; $("#cavePing")?.addEventListener("pointerdown", (e) => { if (mouse(e)) return; pressed = performance.now(); ping(); show(); }); $("#cavePing")?.addEventListener("click", () => { if (performance.now() - pressed > 900) ping(); });
  $("#caveNew")?.addEventListener("click", () => { fresh(); ring(); });

  /* ---------- every step ---------- */

  Sea.sizes.push(() => { const r = el.getBoundingClientRect(); box = { x: r.left, y: r.top + scrollY }; if (abs(r.width - W) < 2 && abs(r.height - H) < 2) return; W = r.width; H = r.height; if (W < 60 || H < 60) return; cell = clamp(W / 70, 13.5, 18.5); GW = max(18, round(W / cell)); GH = max(16, round(H / cell)); cell = W / GW; dirty = true; });
  const on = () => W > 60 && box.y < view.cam + view.h + 40 && box.y + H > view.cam - 40;
  Sea.step((dt) => {
    const here = on(), now = here && state === "on" && clock - used < 20; if (now !== playing) { playing = now; document.documentElement.classList.toggle("is-playing", now); }   // what lies over the page makes room for the game
    if (!here) return; if (aim.on || stick.on || keys.size) used = clock; if (playing) Sea.wake(); if (dirty) { dirty = false; fresh(); } if (!far) return; clock += dt; const busy = state === "on" || clock - max(waves[0].at, waves[1].at) < 5 || (state === "done" && won < 0.999); if (busy) Sea.next();
    if (!woke && box.y + H * 0.45 < view.cam + view.top + view.tall) { woke = true; ring(); }   // the first look is free
    let fx = 0, fy = 0; if (state === "on") { took += dt; for (const k of keys) { fx += WAY[k][0]; fy += WAY[k][1]; } if (fx || fy) { const l = hypot(fx, fy); fx /= l; fy /= l; } else if (stick.on) { if (hypot(stick.x, stick.y) > 0.14) { fx = stick.x; fy = stick.y; } } else if (aim.on) { const dx = aim.x - boat.x, dy = aim.y - boat.y, l = hypot(dx, dy); if (l > 0.5) { const k = min(1, l / 3.2); fx = dx / l * k; fy = dy / l * k; } if (aim.till) { stuck = hypot(boat.vx, boat.vy) < 1.2 ? stuck + dt : 0; if (l < 0.8 || clock > aim.till || stuck > 0.9) aim.on = false; } } }
    const steps = 3, h = dt / steps, R = 1.12; for (let s = 0; s < steps; s++) {
      boat.vx += (fx * 36 - boat.vx * 3.3) * h; boat.vy += (fy * 36 - boat.vy * 3.3) * h; boat.x += boat.vx * h; boat.y += boat.vy * h; const d = D(boat.x, boat.y);
      if (d < R) { const e = 0.35, gx = D(boat.x + e, boat.y) - D(boat.x - e, boat.y), gy = D(boat.x, boat.y + e) - D(boat.x, boat.y - e), l = hypot(gx, gy) || 1, nx = gx / l, ny = gy / l, v = boat.vx * nx + boat.vy * ny; boat.x += nx * (R - d); boat.y += ny * (R - d); if (v < 0) { boat.vx -= nx * v * 1.4; boat.vy -= ny * v * 1.4; if (v < -4) { knocks++; buzz(8); Life.burst(box.x + (boat.x - nx) * cell, box.y + (boat.y - ny) * cell, 3, 6); } } }
    }
    const v = hypot(boat.vx, boat.vy), k = 1 - exp(-dt * 5); if (v > 0.8) { boat.ax += (boat.vx / v - boat.ax) * k; boat.ay += (boat.vy / v - boat.ay) * k; } if (abs(boat.vx) > 1) boat.side = boat.vx > 0 ? 1 : -1; boat.yaw += ((boat.side ?? 1) * 1.12 - boat.yaw) * (1 - exp(-dt * 5)); boat.mood += ((v > 1 ? 0.5 : 0) - boat.mood) * (1 - exp(-dt * 2)); boat.beat += dt * (1 + boat.mood * 2.6); won += ((state === "done" ? 1 : 0) - won) * (1 - exp(-dt * 1.7));
    if (state === "on" && hypot(boat.x - goal.x, boat.y - goal.y) < 2) { finish(); ring(); Life.burst(box.x + goal.x * cell, box.y + goal.y * cell, 16, 30); }
  });

  /* ---------- light and shadow ---------- */

  const PLACE = `${HEAD} uniform vec4 box; uniform vec4 grid; out vec2 k; out vec2 at;`, PARTS = `uniform vec4 grid; uniform sampler2D dist; uniform vec4 pos; uniform vec4 goal; uniform vec4 state; float D(vec2 p){ return texture(dist,p/grid.xy).r; } vec2 out_(vec2 p){ vec2 e=vec2(.22,0.); vec2 g=vec2(D(p+e.xy)-D(p-e.xy),D(p+e.yx)-D(p-e.yx)); return g/max(length(g),1e-4); }`;
  const rays = GL.program(`${PLACE} void main(){ k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); at=vec2(k.x,1.-k.y)*grid.xy; gl_Position=vec4(k*2.-1.,0.,1.); }`, `${HEAD} ${PARTS} in vec2 at; out vec4 o;
    float reach(vec2 p,vec2 l,float size){ vec2 v=l-p; float L=length(v), t=.06, s=1.; v/=max(L,1e-3); for(int i=0;i<30;i++){ if(t>L-.5) break; float d=D(p+v*t); s=min(s,.5+d/(size*t/max(L,.5)+.16)); if(s<=0.) return 0.; t+=clamp(d*.95,.14,2.6); } s=clamp(s,0.,1.); return s*s*(3.-2.*s); }
    void main(){ vec2 p=at; float d=D(p), deep=1.; if(d<.10){ deep=exp(min(d,0.)*1.25); p+=out_(p)*(.12-min(d,0.)); } if(deep<.02){ o=vec4(0.); return; }
      vec2 l=pos.xy+pos.zw*1.15, v=p-l; float L=length(v), cone=smoothstep(.70,.985,dot(v/max(L,.01),pos.zw)); vec3 c=vec3(1.,.84,.58)*(.62*exp(-length(p-pos.xy)/1.7)+cone*1.25/(1.+L*L*.022)*smoothstep(24.,10.,L))*reach(p,l,1.1);
      vec2 g=p-goal.xy; float G=length(g); vec3 hue=mix(vec3(1.,.075,.035),vec3(.12,1.,.42),goal.z); c+=hue*goal.w*(1.35/(1.+G*G*.085)+.55*exp(-G/1.4))*smoothstep(19.,7.,G)*reach(p,goal.xy,1.3); o=vec4(c*deep,1.); }`, "rays");
  const scene = GL.program(`${PLACE} void main(){ k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); at=k*box.zw; vec2 p=box.xy+at; gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} ${PARTS} uniform vec4 box; uniform vec4 wave_; uniform sampler2D light, flowA, flowB, boat; in vec2 k; in vec2 at; out vec4 o; const vec3 INK=vec3(.10,1.,.80);
    vec3 echo(float g,float age,float d,vec2 p){ if(age>7.||g>400.) return vec3(0.); float front=age*21., back=front-g; if(back<-1.) return vec3(0.); float stay=exp(-max(back,0.)/27.)*smoothstep(-.4,.5,back), wall=exp(-d*d*11.), lines=0.; if(d<0.){ float f=abs(fract(-d*1.35+.5)-.5)/1.35; lines=smoothstep(.10,.0,f)*exp(d*.62)*.40; } float run=exp(-abs(back)*2.6)*step(-.05,d); return INK*(stay*(wall*1.15+lines+exp(-abs(d)*2.6)*.16)+run*.65+stay*step(0.,d)*.022); }
    void main(){ vec2 h=abs(at-box.zw*.5)-box.zw*.5+grid.w; float r=length(max(h,0.))+min(max(h.x,h.y),0.)-grid.w, cover=smoothstep(.8,-.8,r); if(cover<=0.) discard; vec2 p=at/grid.z; float d=D(p), open=smoothstep(-.045,.045,d); vec3 L=texture(light,vec2(k.x,1.-k.y)).rgb+vec3(.16,.50,.56)*state.x*(.30+.95*exp(-length(p-goal.xy)*.05))*exp(min(d,0.)*.5);
      // rock
      float n0=cloud(p*.62+3.), n1=cloud(p*.62+vec2(3.12,3.)), n2=cloud(p*.62+vec2(3.,3.12)), g0=grain(p*3.1), layers=sin(p.y*2.4+n0*8.+p.x*.35); vec2 b=vec2(n1-n0,n2-n0)*7.+(g0-.5)*.25; vec2 u=d<0.&&d>-2.5?out_(p):vec2(0.); vec3 stone=mix(vec3(.17,.20,.29),vec3(.34,.25,.24),n0)*(.72+.28*layers)*(.75+.5*g0); vec3 c=stone*(L*(1.15+dot(b,u+vec2(.0,-.4))*1.4))+vec3(.0011,.0027,.0068); c+=L*exp(-abs(d+.04)*9.)*.42;
      // water, and the dust in it
      vec3 wet=vec3(.0011,.0027,.0068)+L*(.105+.05*cloud(p*.5+view.w*.12)); vec2 q=p*1.7+vec2(view.w*.10,-view.w*.17); vec2 i=floor(q), f=fract(q)-.5; float s=fract(sin(dot(i,vec2(41.3,289.1)))*4375.5); f+=vec2(fract(s*91.7)-.5,fract(s*37.3)-.5)*.78; wet+=L*smoothstep(.04+.07*fract(s*13.),.01,length(f))*step(.62,s)*.7; c=mix(c,wet,open);
      c+=echo(texture(flowA,p/grid.xy).r,wave_.x,d,p)+echo(texture(flowB,p/grid.xy).r,wave_.y,d,p);
      // what is down
      vec2 e=(p-goal.xy)*mat2(.985,.17,-.17,.985)/1.32; vec3 hue=mix(vec3(1.,.10,.05),vec3(.15,1.,.45),goal.z); float body=length(max(abs(e)-vec2(.62,.86),0.))-.14; if(body<.1){ float a=smoothstep(.04,-.04,body); vec3 m=vec3(.075,.090,.125)*(.45+L*.9)+vec3(.12,.15,.20)*smoothstep(-.05,-.14,body)*smoothstep(-.22,-.12,body)*(.35+L*.8); for(int j=0;j<3;j++){ vec2 t=e-vec2(0.,float(j)*.52-.52); float bay=length(max(abs(t)-vec2(.50,.13),0.))-.05; m=mix(m,vec3(.010,.013,.022)+L*.03,smoothstep(.03,-.03,bay)); float led=length(t-vec2(-.40,0.))-.055, slit=length(max(abs(t-vec2(.12,0.))-vec2(.26,.018),0.))-.012; float beat=j==1?goal.w:step(.35,fract(view.w*(1.3+float(j)*.7)+float(j)*.4)); m+=hue*(smoothstep(.03,-.03,led)*2.4*beat+smoothstep(.02,-.02,slit)*.20); } c=mix(c,m,a); }
      float G=length(p-goal.xy); c+=hue*goal.w*(exp(-G*1.15)*.40+exp(-G*.42)*.085);
      // the submarine
      vec2 w=(p-pos.xy)/7.+.5; if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ vec4 t=texture(boat,vec2(w.x,1.-w.y)); c=c*(1.-t.a)+t.rgb*.92; }
      c*=1.-.55*smoothstep(-70.,0.,r)*.55; o=vec4(c*cover,cover); }`, "cave");
  Sea.add("near", (b) => {
    if (!on() || !far || !rays.check() || !scene.check() || !sub.ready()) return; const beat = state === "done" ? 0.9 : 0.30 + 0.70 * exp(-((clock * 0.95) % 1) * 2.6), a = hypot(boat.ax, boat.ay) || 1, set = { ...b, box: [box.x, box.y - view.cam, W, H], grid: [GW, GH, cell, view.w < 821 ? 26 : 32], dist, pos: [boat.x, boat.y + (view.still ? 0 : 0.12 * sin(clock * 1.6)), boat.ax / a, boat.ay / a], goal: [goal.x, goal.y, won, beat], state: [won, 0, 0, 0] };
    const lw = round(W * 0.6), lh = round(H * 0.6); if (!light) light = GL.picture(lw, lh); else light.size(lw, lh); light.into(); GL.blend(null); GL.use(rays, set); GL.quad();
    const pic = sub.draw(b, clamp(round(cell * 7 * view.dpr / 16) * 16, 64, 320), { turn: [boat.yaw, 0.10 + clamp(boat.vy * 0.022, -0.3, 0.3) * 0.6, clamp(-boat.vy * 0.045, -0.42, 0.42) * (boat.side ?? 1)], mood: boat.mood, look: [boat.ax * 0.5, -boat.ay * 0.5], murk: [0.02 + won * 0.05, 0.05 + won * 0.08, 0.09 + won * 0.1], day: 0.12 + won * 0.3, beat: boat.beat });
    Sea.onto(); GL.use(scene, { ...set, light, flowA: flows[0], flowB: flows[1], boat: pic, wave_: [clock - waves[0].at, clock - waves[1].at, 0, 0] }); GL.blend("over"); GL.quad();
  });
  return { fresh, ping, boat, flow, room: D, get state() { return state; }, get goal() { return goal; }, get start() { return start; }, get size() { return { GW, GH, cell }; } };
})();
