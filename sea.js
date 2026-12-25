/* sea.js
   The water behind the whole page: the sky above it, its surface, the light that falls in, and the one
   loop that draws everything. Other scripts hang their own things into it with Sea.add(). */
const Sea = (() => {
  "use strict";
  const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!GL) return null;
  const { gl, canvas, HEAD, TOOLS, QUAD } = GL, { min, max, abs, sin, cos, exp, round, floor, ceil, hypot, random } = Math, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  // w, h: the size of the picture. cam: where its upper edge lies on the page. top: where the window begins in it, tall: how
  // high the window is. rush: 1 while the page is being scrolled. light: a phone or a tablet, to be drawn with less effort
  const view = { w: 0, h: 0, cam: 0, top: 0, tall: 0, time: 0, dt: 0.016, dpr: 1, fine: 1, rush: 0, still: false, light: matchMedia("(pointer: coarse)").matches }, hand = { x: -1e4, y: -1e4, at: -1e4, vx: 0, vy: 0, on: false, rest: 0 };
  // The picture is this much higher than the window. A browser scrolls the page before the scripts hear of it; with some
  // picture to spare nobody sees that. What is still missing is filled with the plain colours of the water
  const stage = canvas.parentElement, EDGE = 120;

  /* ---------- colours. They are in index.css: every part of the page says what its water looks like ---------- */

  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (s) => { const m = s.trim().match(/^#([0-9a-f]{6})$/i); if (!m) return [0, 0.2, 0.3]; const n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255].map((v) => linear(v / 255)); };
  let stops = [], calmed = [], sky = new Float32Array(16), surface = 0, sun = [0, 0], length = 1;
  function tone(y) { let i = 0; while (i < stops.length - 2 && stops[i + 1].y < y) i++; const a = stops[i], b = stops[i + 1] || a, k = clamp((y - a.y) / max(1, b.y - a.y), 0, 1); return [0, 1, 2].map((j) => mix(a.c[j], b.c[j], k)); }
  // How deep this place on the page is, in metres
  function metres(y) { let i = 0; while (i < stops.length - 2 && stops[i + 1].y < y) i++; const a = stops[i], b = stops[i + 1] || a, k = clamp((y - a.y) / max(1, b.y - a.y), 0, 1); return mix(a.m, b.m, k); }

  /* ---------- the surface: a row of columns, each pulled by its neighbours ---------- */

  const N = 256, up = new Float32Array(N), speed = new Float32Array(N), sent = new Float32Array(N), wave = GL.texture({ w: N, h: 1, kind: "half" });
  const swell = (x, t) => 4.6 * sin(x * 0.0061 + t * 0.92) + 2.7 * sin(x * 0.0137 - t * 1.31 + 1.7) + 1.3 * sin(x * 0.029 + t * 2.1);
  const at = (x) => { const p = clamp(x / view.w * N - 0.5, 0, N - 1.001), i = floor(p), k = p - i; return up[i] * (1 - k) + up[i + 1] * k + (view.still ? 0 : swell(x, view.time)); };
  function push(x, v, w, k = 0.055) { const a = floor((x - w * 1.6) / view.w * N), b = floor((x + w * 1.6) / view.w * N); for (let i = max(0, a); i <= min(N - 1, b); i++) { const d = ((i + 0.5) / N * view.w - x) / w; speed[i] += v * k * (1 - 8 * d * d) * exp(-4 * d * d); } }   // what goes down in the middle comes up around it
  function ripple(dt) {
    const steps = 3, h = dt / steps, c = (520 / view.w * N) ** 2; for (let s = 0; s < steps; s++) { for (let i = 0; i < N; i++) { const l = up[max(0, i - 1)], r = up[min(N - 1, i + 1)]; speed[i] += (c * min(1, (0.9 / (h * h)) / c) * (l + r - 2 * up[i]) - up[i] * 15 - speed[i] * 1.9) * h; } for (let i = 0; i < N; i++) up[i] = clamp(up[i] + speed[i] * h, -58, 58); }
  }

  /* ---------- the water and the sky ---------- */

  const back = GL.program(QUAD, `${HEAD} ${TOOLS}
    uniform vec4 sky[4]; uniform vec4 tone[3]; uniform vec4 quiet[3]; in vec2 at; out vec4 o;
    // Behind words the water lies in the shade, so that they can be read
    float shade(vec2 p){ float m=0.; for(int i=0;i<3;i++){ vec2 d=max(abs(p-quiet[i].xy)-max(quiet[i].zw-vec2(46.,34.),0.),0.); m=max(m,exp(-pow(dot(d,d)/15000.,.72))*step(1.,quiet[i].z)); } return m; }
    void main(){
      float edge=top(at.x), t=view.w, y=at.y/view.y; vec3 c;
      if(at.y<edge){
        float h=(water.x-view.z-at.y)/max(pane.z*.40,300.); vec2 s=(at-water.yz); float r=length(s);
        c=mix(sky[0].rgb,sky[1].rgb,smoothstep(0.,.30,h)); c=mix(c,sky[2].rgb,smoothstep(.18,.68,h)); c=mix(c,sky[3].rgb,smoothstep(.55,1.15,h));
        float cl=cloud(vec2(at.x*.0042+t*.006,at.y*.017+3.)), streak=cloud(vec2(at.x*.0018-t*.003,at.y*.030+9.)), m=smoothstep(.46,.80,cl*.55+streak*.52)*smoothstep(.02,.30,h);
        vec3 lit=mix(sky[0].rgb*1.25,sky[1].rgb*1.05,smoothstep(.0,.8,h)); c=mix(c,mix(lit,sky[2].rgb*.72,smoothstep(.50,.92,cl)),m*.62);
        c+=sky[0].rgb*(exp(-r/70.)*.55+exp(-r/330.)*.34); c=mix(c,vec3(3.2,2.7,1.9),smoothstep(32.,29.,r));
        // the sea as far as one can see, with the sun on it
        float far=(water.x-view.z-10.-at.y); if(far<0.){ float g=grain(vec2(at.x*.05,at.y*1.7+t*1.6))*grain(vec2(at.x*.013-t*.5,at.y*.9)); c=mix(mix(tone[0].rgb*.42,sky[2].rgb*.60,.45),sky[0].rgb*2.2,smoothstep(.20,.55,g)*exp(-abs(at.x-water.y)/(view.x*.10))); c+=sky[1].rgb*.10*smoothstep(-14.,0.,far); }
      } else {
        float d=at.y-edge, deep=at.y+view.z-water.x; c=y<.5?mix(tone[0].rgb,tone[1].rgb,y*2.):mix(tone[1].rgb,tone[2].rgb,y*2.-1.);
        float day=water.w; vec2 from=vec2(water.y,water.x-view.z-pane.z*.34), s=at-from; float a=s.x/max(s.y,1.), fall=exp(-max(deep,0.)/(pane.z*1.35));
        float ray=grain(vec2(a*7.+t*.05,t*.07))*.62+grain(vec2(a*19.-t*.08,5.+t*.05))*.38; float dim=shade(at); ray=smoothstep(.42,.92,ray)*exp(-a*a*.35)*(1.-.94*dim);
        c+=(c*1.5+vec3(.05,.12,.12))*ray*fall*1.0*min(1.,day*1.4);
        c*=1.+.55*exp(-d/46.)*step(0.,deep); c+=tone[0].rgb*net(vec2(at.x*.012,d*.055+a),t*.8)*exp(-d/38.)*.55;   // the surface from below
        float murk=cloud(vec2(at.x*.0016+t*.008,(at.y+view.z)*.0022-t*.01)); c*=.80+murk*.42*(1.-.7*dim); c*=1.-dim*.40*smoothstep(.03,.16,dot(c,vec3(.2126,.7152,.0722)));
      }
      o=vec4(c,1.); }`, "water");
  // Everything is added up as light. This turns it into colours for a screen, without steps in the soft parts
  const show = GL.program(QUAD, `${HEAD} uniform sampler2D behind; in vec2 at; out vec4 o;
    void main(){ vec3 c=texture(behind,vec2(at.x/view.x,1.-at.y/view.y)).rgb; o=vec4(c,1.); }`, "show");
  const line = GL.program(QUAD, `${HEAD} ${TOOLS} uniform vec4 tone[3]; uniform vec4 sky[4]; in vec2 at; out vec4 o;
    void main(){ float e=top(at.x), d=at.y-e; if(abs(d)>26.){ o=vec4(0.); return; } float tilt=(top(at.x+3.)-top(at.x-3.))/6.;
      float thin=smoothstep(2.1,.5,abs(d-1.)), body=smoothstep(-1.,1.,d)*exp(-max(d,0.)/7.5), g=.55+.45*grain(vec2(at.x*.02-view.w*.6,view.w*.4));
      vec3 c=mix(tone[0].rgb*1.6+.12,sky[0].rgb*1.25,clamp(.45+tilt*2.2,0.,1.)); float a=body*.55; o=vec4(c*a,a*.75); o+=vec4(vec3(1.,.97,.92)*g,.8)*thin*(.55+abs(tilt)); }`, "line");

  let picture = null, last = null, was = 0, flow = 0;
  const things = { far: [], mid: [], near: [] }, steps = [];
  const base = () => ({ view: [view.w, view.h, view.cam, view.time % 1000], pane: [view.w * 0.5, view.top + view.tall * 0.42, view.tall, view.top], water: [surface, sun[0], sun[1] - view.cam, view.day], noise: GL.noise, wave });

  /* ---------- the last step: from light to a screen ---------- */

  const finish = GL.program(QUAD, `${HEAD} uniform sampler2D light; in vec2 at; out vec4 o;
    void main(){ vec3 c=max(texture(light,vec2(at.x/view.x,1.-at.y/view.y)).rgb,0.); float m=max(c.r,max(c.g,c.b)); if(m>.72){ float k=.72+.28*(1.-exp(-(m-.72)/.55)); c=mix(c*k/m,vec3(k),clamp((m-.95)*.42,0.,.75)); } c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.; o=vec4(c,1.); }`, "finish");

  function measure() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; view.w = w; view.h = h; view.tall = h - EDGE; length = stage.clientHeight;
    const style = getComputedStyle(root); [0, 1, 2, 3].forEach((i) => sky.set([...rgb(style.getPropertyValue(`--sky-${i}`)), 1], i * 4));
    const parts = [...document.querySelectorAll("[data-depth]")]; stops = []; for (const p of parts) { const r = p.getBoundingClientRect(), s = getComputedStyle(p); stops.push({ y: r.top + scrollY, c: rgb(s.getPropertyValue("--water")), css: s.getPropertyValue("--water"), m: +p.dataset.depth }); if (p === parts[parts.length - 1]) stops.push({ y: r.bottom + scrollY, c: rgb(s.getPropertyValue("--below") || s.getPropertyValue("--water")), css: s.getPropertyValue("--below"), m: +(p.dataset.floor || p.dataset.depth) }); }
    surface = parseFloat(getComputedStyle(parts[0]).getPropertyValue("--surface")) / 100 * view.tall || view.tall * 0.35; if (stops[0]) stops[0].y = surface; stage.style.background = `linear-gradient(${["var(--sky-3)", `var(--sky-2) ${surface * 0.4}px`, `var(--sky-1) ${surface * 0.72}px`, `var(--sky-0) ${surface}px`, ...stops.map((p) => `${p.css} ${round(p.y)}px`)].join(", ")})`; sun = [w * (w < 700 ? 0.74 : 0.66), surface - (w < 700 ? 34 : 52)];
    const d = max(0.5, round(min(devicePixelRatio || 1, view.light ? 1.75 : 2) * view.fine * 4) / 4); view.dpr = d; const cw = round(w * d), ch = round(h * d); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const bw = round(w * min(1, d * 0.62)), bh = round(h * min(1, d * 0.62)); if (!picture) { picture = GL.picture(bw, bh); last = GL.picture(cw, ch); } else { picture.size(bw, bh); last.size(cw, ch); }
    calmed = [...document.querySelectorAll("[data-quiet]")].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + scrollY + r.height / 2, r.width / 2, r.height / 2]; });
    for (const f of api.sizes) f(view);
  }

  let before = 0, asked = 0, touched = 0, skip = false; const wake = () => { touched = performance.now(); }; for (const type of ["pointermove", "pointerdown", "keydown", "scroll", "wheel"]) addEventListener(type, wake, { passive: true });
  function frame(now) {
    asked = 0; if (document.hidden || GL.lost) return; const lazy = view.time > 7 && now - touched > (view.light ? 3000 : 25000); if (lazy && (skip = !skip)) { next(); return; }   // nobody has touched the page for a while: every second picture is enough, and a phone stays cool
    const gap = (now - before) / 1000 || 0.016; before = now; tick(min(0.05, max(0.001, gap))); if (!view.still) next(); if (!lazy && !view.still && view.time > 1.5) pace(gap); else gaps.length = 0;
  }

  // If the graphics card does not keep up, the picture is drawn smaller. If that is no help it was not the card: some phones
  // allow only thirty pictures a second to save their battery, and then it may as well be sharp
  const SIZES = [1, 0.86, 0.72, 0.57, 0.45]; let size = 0, best = 0, quick = 0, trial = null, raised = false; const gaps = []; const resize = (n) => { size = n; view.fine = SIZES[n]; measure(); };
  function pace(gap) {
    if (GL.busy()) { gaps.length = 0; return; } gaps.push(gap); if (gaps.length < 24 && !(gaps.length > 6 && gaps.length * gaps[gaps.length - 1] > 0.7)) return; const each = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps.length = 0;   // the middle one: a single hiccup says nothing
    if (trial) { if (trial.wait-- > 0) return; const { from, was } = trial; trial = null; if (each > was * 0.9) { best = 9; resize(from); return; } }
    if (best > 3) return; if (each > 0.024 && size < 4) { if (raised) best = size + 1; trial = { from: size, was: each, wait: 1 }; resize(min(4, size + (raised ? 1 : each > 0.055 ? 4 : 2))); quick = 0; } else if (each < 0.0185 && size > best && ++quick > 14) { quick = 0; raised = true; resize(size - 1); }
  }
  const next = () => { if (!asked && !GL.lost) asked = requestAnimationFrame(frame); };
  function tick(dt) {
    if (back.failed || show.failed || finish.failed) { GL.leave(); return; }
    view.dt = dt; view.time += view.still ? 0 : dt; const at_ = scrollY, gone = at_ - was, runs = abs(gone) > 26 * dt; was = at_; flow += (clamp(gone / dt, -4000, 4000) - flow) * (1 - exp(-dt * 12)); view.rush += ((runs ? 1 : 0) - view.rush) * (1 - exp(-dt * (runs ? 20 : 2.6)));
    // most of the picture to spare lies where the page is going. In steps of four, so that every pixel keeps its place on the page
    const cam = 4 * ceil(clamp(at_ - EDGE * 0.5 * (1 - clamp(flow / 1300, -1, 1)), 0, max(0, length - view.h)) / 4); if (cam !== view.cam || !canvas.style.transform) { view.cam = cam; canvas.style.transform = `translate3d(0,${cam}px,0)`; } view.top = at_ - cam; if (hand.on) hand.y = hand.at + view.top;
    const m = metres(at_ + view.tall * 0.5); view.metres = metres(at_ + view.tall * clamp(at_ / max(1, length - view.tall), 0, 1)); view.day = view.still && at_ < 1 ? 1 : exp(-m / 420);
    const wet = surface - view.cam > -140; if (wet && !view.still) ripple(dt); if (wet) { for (let i = 0; i < N; i++) sent[i] = up[i] + (view.still ? 0 : swell((i + 0.5) / N * view.w, view.time)); wave.set(sent); }
    hand.rest += dt; for (const s of steps) s(dt, view); hand.vx *= 0.86; hand.vy *= 0.86; if (!back.check() || !finish.check() || !show.check()) { next(); return; }
    const b = base(), tones = new Float32Array(12); [0, 0.5, 1].forEach((k, i) => tones.set([...tone(view.cam + view.h * k), 1], i * 4)); b.tone = tones; b.sky = sky; b.quiet = new Float32Array(12); calmed.filter((q) => abs(q[1] - view.cam - view.h / 2) < view.h / 2 + q[3] + 160).slice(0, 3).forEach((q, i) => b.quiet.set([q[0], q[1] - view.cam, q[2], q[3]], i * 4)); api.base = b;
    picture.into(); GL.blend(null); GL.use(back, b); GL.full(); for (const f of things.far) f(b, true);
    last.into(); GL.blend(null); GL.use(show, { ...b, behind: picture }); GL.full(); for (const f of things.far) f(b, false); for (const f of things.mid) f(b, picture);
    for (const f of things.near) f(b, picture); if (wet && line.check()) { GL.use(line, b); GL.blend("over"); GL.full(); }
    GL.screen(); GL.blend(null); GL.use(finish, { ...b, light: last }); GL.full(); if (!api.wet) { api.wet = true; root.classList.add("wet"); } if (view.still && GL.busy()) setTimeout(next, 90);
  }

  /* ---------- the pointer ---------- */

  function move(e) { const x = e.clientX, y = e.clientY + view.top; if (!hand.on || hypot(x - hand.x, e.clientY - hand.at) > 0.5) hand.rest = 0; if (hand.on) { hand.vx = mix(hand.vx, x - hand.x, 0.6); hand.vy = mix(hand.vy, e.clientY - hand.at, 0.6); } const line = surface - view.cam; if (hand.on && !view.still && abs(y - line) < 60 && hypot(hand.vx, hand.vy) > 1) push(x, clamp(hand.vy * 18 + abs(hand.vx) * 5, -260, 260), 46); hand.x = x; hand.y = y; hand.at = e.clientY; hand.on = true; }
  let going = 0, first = null; const taps = [], mouse = (e) => e.pointerType === "mouse", away = () => { hand.on = false; hand.x = hand.y = hand.at = -1e4; hand.vx = hand.vy = 0; };
  addEventListener("pointermove", move, { passive: true }); document.addEventListener("pointerleave", (e) => { if (mouse(e)) away(); }); addEventListener("blur", away);
  // The button of a mouse counts at once. A finger may only want to scroll: there it has to be a real tap, and it is remembered for a moment
  addEventListener("pointerdown", (e) => { clearTimeout(going); if (mouse(e)) { if (!e.button) for (const f of taps) f(e); return; } away(); move(e); first = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, { passive: true });
  addEventListener("pointerup", (e) => { if (mouse(e)) return; if (first && hypot(e.clientX - first.x, e.clientY - first.y) < 12 && performance.now() - first.t < 500) for (const f of taps) f(e); first = null; clearTimeout(going); going = setTimeout(away, 800); }, { passive: true });
  addEventListener("pointercancel", () => { first = null; away(); });   // now it scrolls

  const api = {
    view, hand, calm, onto: (behind) => (behind ? picture : last).into(), sizes: [], base: null, mix, clamp, rgb, tone, metres, push, at, get surface() { return surface; }, get sun() { return sun; }, get stops() { return stops; }, measure, next, tick,
    add(layer, f) { things[layer].push(f); }, step(f) { steps.push(f); }, tap(f) { taps.push(f); }, wake,
    start() { view.still = calm.matches || api.quiet; was = scrollY; measure(); addEventListener("resize", () => { if (canvas.clientWidth === view.w && canvas.clientHeight === view.h) return; measure(); next(); });   // the bar of a phone's browser that comes and goes changes nothing here
      new ResizeObserver(() => { measure(); next(); }).observe(document.body); addEventListener("scroll", next, { passive: true }); document.addEventListener("visibilitychange", () => { before = performance.now(); next(); }); next(); },
    hush(on) { api.quiet = on; view.still = on || calm.matches; before = performance.now(); next(); },
  };
  calm.addEventListener("change", () => { view.still = calm.matches || api.quiet; next(); });
  return api;
})();
