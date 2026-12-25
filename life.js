/* life.js
   What moves in the water by itself: a school of fish that comes along and swims away from the pointer,
   bubbles, drops that fly up when something hits the surface, and the fine snow of the deep. */
const Life = (() => {
  "use strict";
  if (!GL || !Sea) return null;
  const { HEAD, TOOLS } = GL, { view, hand, clamp, mix } = Sea, { min, max, abs, sin, cos, exp, sqrt, hypot, floor, PI, random } = Math, F = 1500;
  // Something at the depth z, seen from the reader's place
  const LENS = `const float F=${F}.; vec3 seen(vec3 p){ vec2 c=pane.xy; float k=F/(F-p.z); return vec3(c+(p.xy-c)*k,k); } vec4 spot(vec2 p){ return vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`;
  const FOG = `uniform vec4 tone[3]; vec3 murk(float y){ y/=view.y; return y<.5?mix(tone[0].rgb,tone[1].rgb,clamp(y*2.,0.,1.)):mix(tone[1].rgb,tone[2].rgb,clamp(y*2.-1.,0.,1.)); }`;

  /* ---------- fish ---------- */

  const mesh = (() => {   // the body is a row of rings, then come the fins
    const t = [0, 0.07, 0.19, 0.36, 0.56, 0.77, 1], hy = [0.01, 0.13, 0.225, 0.265, 0.21, 0.105, 0.035], hz = [0.01, 0.085, 0.13, 0.14, 0.105, 0.045, 0.012], S = 8, data = [], ring = (i, j) => { const a = j / S * 2 * PI, y = cos(a), z = sin(a), slope = (hy[min(6, i + 1)] - hy[max(0, i - 1)]) / (t[min(6, i + 1)] - t[max(0, i - 1)]) * 0.5; const n = [slope, y / max(hy[i], 0.03) * hy[i] * 1, z * hy[i] / max(hz[i], 0.012)], l = hypot(...n) || 1; return [1 - 2 * t[i], y * hy[i], z * hz[i], n[0] / l, n[1] / l, n[2] / l, 0]; };
    for (let i = 0; i < 6; i++) for (let j = 0; j < S; j++) { const a = ring(i, j), b = ring(i + 1, j), c = ring(i + 1, j + 1), d = ring(i, j + 1); data.push(...a, ...b, ...c, ...a, ...c, ...d); }
    const fin = (...p) => { for (const side of [1, -1]) for (const q of side > 0 ? p : [...p].reverse()) data.push(q[0], q[1], q[2] || 0, 0, 0.25, 0.97 * side, 1); };
    fin([-0.95, 0.02], [-1.5, 0.36], [-1.24, 0.02]); fin([-0.95, -0.02], [-1.24, -0.02], [-1.5, -0.36]); fin([0.18, 0.24], [-0.28, 0.43], [-0.52, 0.17]); fin([-0.05, -0.23], [-0.5, -0.15], [-0.42, -0.36]); return { data: new Float32Array(data), sizes: [3, 3, 1] };
  })();
  const MANY = 520, fishes = GL.crowd(mesh, [4, 4, 1], MANY), fishShader = GL.program(`${HEAD} ${LENS} ${FOG}
    layout(location=0) in vec3 corner; layout(location=1) in vec3 normal; layout(location=2) in float fin; layout(location=3) in vec4 place; layout(location=4) in vec4 way; layout(location=5) in float tint;
    out vec3 N; out vec3 L; out vec3 P; flat out vec2 K;
    void main(){ float x=corner.x, bend=sin(way.w-x*2.1)*.17*pow(clamp((1.-x)*.45,0.,1.4),1.5); vec3 c=corner+vec3(0.,0.,bend); vec3 f=normalize(way.xyz), u=normalize(vec3(0.,-1.,0.)-f*dot(f,vec3(0.,-1.,0.))), r=cross(f,u);
      vec3 w=place.xyz+place.w*(c.x*f+c.y*u+c.z*r), s=seen(w); N=normal.x*f+normal.y*u+normal.z*r; L=vec3(corner.xy,fin); P=vec3(s.xy,place.z); K=vec2(tint,place.w*s.z); gl_Position=spot(s.xy); }`, `${HEAD} ${TOOLS} ${FOG} uniform vec4 fish[2];
    in vec3 N; in vec3 L; in vec3 P; flat in vec2 K; out vec4 o;
    void main(){ if(P.y<top(P.x)) discard; vec3 n=normalize(N); float up=-n.y, side=abs(n.z), lit=.42+.58*smoothstep(-.7,.9,up);
      vec3 c=mix(fish[0].rgb,fish[1].rgb,K.x); c=mix(c,vec3(1.,.93,.82),smoothstep(-.02,-.16,L.y)*(1.-L.z)*.75); c=mix(c,c*c*.55,smoothstep(.10,.24,L.y)*(1.-L.z)*.8);
      float eye=length((L.xy-vec2(.70,.045))*vec2(1.,1.)); if(L.z<.5&&side>.25){ c=mix(c,vec3(.98),smoothstep(.075,.055,eye)); c=mix(c,vec3(.01,.02,.04),smoothstep(.045,.028,eye)); }
      c*=lit*(.75+.55*water.w); c+=vec3(1.,.9,.75)*pow(max(dot(n,normalize(vec3(.25,-.75,.6))),0.),18.)*.55*water.w; vec3 m=murk(P.y); c=mix(c,m,clamp((90.-P.z)/760.,.0,.86)); o=vec4(c,1.); }`, "fish");
  const school = Array.from({ length: MANY }, (_, i) => { const a = random() * 2 * PI, k = sqrt(random()); return { a, k, h: (random() * 2 - 1), x: 0, y: 0, z: 0, vx: 1, vy: 0, vz: 0, p: random() * 9, s: 9 + random() * 7 + (i % 23 === 0 ? 9 : 0), tint: random() < 0.72 ? random() * 0.25 : 0.75 + random() * 0.25, pace: 0.8 + random() * 0.5, fx: 1, fy: 0, fz: 0, off: false }; });
  let count = 0, heart = null, ordered = [], wide = 0, tall = 0;

  // The school keeps to open water, beside the words or between them. "clear" are the words, "blocks" the heights at which they leave no way past
  let clear = [], blocks = []; const words = (x, y) => clear.some((r) => y > r.c - 40 && y < r.d + 40 && x > r.a && x < r.b);
  const lowest = (m) => { const s = Sea.stops; for (let i = 0; i < s.length - 1; i++) if (s[i + 1].m >= m) return mix(s[i].y, s[i + 1].y, clamp((m - s[i].m) / max(1, s[i + 1].m - s[i].m), 0, 1)); return s.length ? s[s.length - 1].y : 0; };
  Sea.sizes.push(() => {
    clear = [...document.querySelectorAll("[data-clear]")].map((e) => { const r = e.getBoundingClientRect(); return { a: r.left - 18, b: r.right + 18, c: r.top + scrollY - 14, d: r.bottom + scrollY + 14 }; }).filter((r) => r.b - r.a > 40);
    const shut = view.w < 700 ? (y) => words(view.w * 0.5, y) : (y) => words(view.w * 0.25, y) && words(view.w * 0.75, y), end = lowest(620); blocks = [];
    for (let y = 0; y < end; y += 16) if (shut(y)) { const l = blocks[blocks.length - 1]; if (l && y - l.d < 130) l.d = y; else blocks.push({ c: y, d: y }); }
  });
  const room = (y) => { const m = view.w < 700 ? 74 : 44, b = blocks.find((q) => y > q.c - m && y < q.d + m); return b ? (y - b.c < b.d - y ? max(Sea.surface + 70, b.c - m) : b.d + m) : y; };
  const open_ = (y) => { const l = words(view.w * 0.25, y), r = words(view.w * 0.75, y); return l === r ? 0 : l ? 0.75 : 0.25; };   // words on one side only: the middle of the other one

  // Can the reader see this fish? And one comes in from the side, out of sight whatever its depth
  const seen = (f) => { const k = F / (F - f.z), x = view.w * 0.5 + (f.x - view.w * 0.5) * k, y = view.tall * 0.42 + (f.y - view.cam - view.top - view.tall * 0.42) * k; return x > -30 && x < view.w + 30 && y > -30 && y < view.tall + 30; };
  const enter = (f, left) => { const x = 44 + f.k * 200; f.x = view.w * 0.5 + (left ? -1 : 1) * (view.w * 0.5 + x) * (F - f.z) / F; f.y = heart.y + f.h * tall * 0.6; f.vx = left ? 150 : -150; f.vy = f.vz = 0; f.fx = left ? 1 : -1; f.fy = f.fz = 0; };

  // The middle of the school. It follows the reader, but at its own pace: nobody is chased when the page is scrolled fast.
  // Past words it goes by swimming off to the side, and it comes in again where there is room
  function guide(dt, t) {
    const from = view.cam + view.top, to = from + view.tall, out = min(300, view.w * 0.32 + 60); let y = room(clamp(from + view.tall * (0.60 + 0.16 * sin(t * 0.23)), Sea.surface + 150, max(Sea.surface + 200, lowest(520))));   // not into the dark
    const side = open_(y), x = view.w * (side ? side + 0.06 * sin(t * 0.17 + 0.9) : 0.5 + 0.40 * sin(t * 0.145 + 0.9)), z = 90 * sin(t * 0.19) - 60; wide = min(300, view.w * (side ? 0.16 : 0.24)); tall = min(150, view.tall * (view.w < 700 ? 0.10 : 0.17));
    const line = side && clear.find((r) => x > r.a - 40 && x < r.b + 40 && y > r.c - 130 && y < r.d + 70); if (line) y = line.c - 150;   // not where a caption stands
    const gone = heart && (heart.y < from - 120 || heart.y > to + 120); if (!heart || gone && view.still) { heart = { x, y, z }; for (const f of school) { aim(f, t); f.x = tx; f.y = ty; f.z = clamp(tz, -620, 260); f.fx = -sin(f.a); f.fz = cos(f.a); f.fy = 0; f.off = view.still && words(f.x, f.y); } return; }
    if (view.still) return;
    const left = heart.x < view.w / 2, there = side ? side < 0.5 : left, past = there !== left || blocks.some((b) => min(heart.y, y) < b.c && max(heart.y, y) > b.d);
    if (gone || past && (abs(heart.x - view.w / 2) > view.w / 2 + 700 || !school.some((f, i) => i < count && seen(f)))) { heart.y = y; heart.x = there ? -out : view.w + out; for (const f of school) if (!seen(f)) enter(f, there); }
    else if (past) heart.x += (left ? -200 : 200) * dt;
    else { const most = heart.x < 0 || heart.x > view.w ? 260 : 150; heart.x += clamp((x - heart.x) * 0.9, -most, most) * dt; heart.y += clamp((y - heart.y) * 1.1, -110, 110) * dt; }
    heart.z = mix(heart.z, z, 1 - exp(-dt));
  }
  let tx = 0, ty = 0, tz = 0;   // where a fish wants to be: on its own ring around the middle
  function aim(f, t) { const a = f.a + t * 0.55 * f.pace, squeeze = 0.8 + 0.35 * sin(t * 0.31 + f.h * 2); tx = heart.x + cos(a) * wide * (0.35 + f.k * 0.9) * squeeze + sin(t * 0.7 + f.p) * 22; ty = heart.y + f.h * tall * (0.7 + 0.4 * sin(t * 0.27 + f.a)) + cos(t * 0.9 + f.p * 2) * 12 + sin(a * 2) * 26; tz = heart.z + sin(a) * 260 * (0.35 + f.k * 0.8); }

  Sea.step((dt) => {
    const t = view.time; if (!view.w) return; count = min(MANY, floor(view.w * view.h / (view.w < 700 ? 3300 : 2300))); guide(dt, t); if (heart.y < view.cam - 900 || heart.y > view.cam + view.h + 900) { ordered = []; return; }
    const from = view.cam + view.top, to = from + view.tall, near = heart.y > from - 130 && heart.y < to + 130, cx = view.w * 0.5, cy = from + view.tall * 0.42, hx = hand.x, hy = hand.y + view.cam, alarm = 1 - clamp((hand.rest - 0.5) / 1.2, 0, 1), fear = hand.on ? 46 + 104 * alarm : 0;   // they get used to a hand that lies still
    if (!view.still) for (let i = 0; i < count; i++) {
      const f = school[i]; f.off = false; if (near && (f.y < from - 60 || f.y > to + 60) && !seen(f)) enter(f, heart.x < cx); aim(f, t);
      let ax = (tx - f.x) * 3.1, ay = (ty - f.y) * 3.1, az = (tz - f.z) * 3.1, most = 200; const pull = hypot(ax, ay, az); if (pull > 480) { ax *= 480 / pull; ay *= 480 / pull; az *= 480 / pull; }
      const k = F / (F - f.z), sx = cx + (f.x - cx) * k, sy = cy + (f.y - cy) * k;   // the hand and the words are on the screen, so its place there counts
      if (fear) { const dx = sx - hx, dy = sy - hy, d = hypot(dx, dy); if (d < fear) { most = 200 + 380 * alarm; const q = (1 - d / fear) ** 2 * 7280 / (d + 8); ax += dx * q; ay += dy * q; az += (f.z > 0 ? 1 : -1) * q * 20; } }
      for (const r of clear) if (sy > r.c && sy < r.d && sx > r.a && sx < r.b) { const l = sx - r.a + (r.a < 60 ? 900 : 0), q = r.b - sx + (r.b > view.w - 60 ? 900 : 0), u = sy - r.c, o = r.d - sy, n = min(l, q, u, o), v = 900 + 14 * min(n, 160); if (n === u) ay -= v; else if (n === o) ay += v; else if (n === q) ax += v; else ax -= v; }
      const drag = 1.9; f.vx += (ax - f.vx * drag) * dt; f.vy += (ay - f.vy * drag) * dt; f.vz += (az - f.vz * drag) * dt; const v = hypot(f.vx, f.vy, f.vz); if (v > most) { const q = 1 - (1 - most / v) * min(1, dt * 9); f.vx *= q; f.vy *= q; f.vz *= q; } f.x += f.vx * dt; f.y += f.vy * dt; f.z = clamp(f.z + f.vz * dt, -620, 260); if (f.y < Sea.surface + 26) { f.y = Sea.surface + 26; f.vy = abs(f.vy) * 0.4; }
      const turn = 1 - exp(-dt * 7), l = hypot(f.vx, f.vy * 0.75, f.vz) || 1; f.fx = mix(f.fx, f.vx / l, turn); f.fy = mix(f.fy, f.vy * 0.75 / l, turn); f.fz = mix(f.fz, f.vz / l, turn); f.p += dt * (5 + min(v, 400) * 0.045);
    }
    ordered = school.slice(0, count).filter((f) => !f.off).sort((a, b) => a.z - b.z);
  });
  function swim(b, from, to) { if (!fishShader.check() || !ordered.length) return; let n = 0; const d = fishes.data; for (const f of ordered) { if (f.z < from || f.z >= to) continue; const y = f.y - view.cam; if (y < -60 || y > view.h + 60) continue; d.set([f.x, y, f.z, f.s, f.fx, f.fy, f.fz, f.p, f.tint], n++ * 9); } const { gl } = GL; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); GL.use(fishShader, { ...b, fish: Life.paint }); GL.blend(null); fishes.draw(n); gl.disable(gl.CULL_FACE); }
  Sea.add("far", (b) => swim(b, -2000, 40)); Sea.add("near", (b) => swim(b, 40, 2000));

  /* ---------- bubbles ---------- */

  const bubbles = [], round_ = GL.crowd(null, [4, 1], 220), bubbleShader = GL.program(`${HEAD} ${LENS} layout(location=0) in vec4 place; layout(location=1) in float phase; out vec2 k; out vec2 at; flat out vec2 K;
    void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec3 s=seen(place.xyz); k=c; K=vec2(place.w*s.z,phase); at=s.xy+c*(place.w*s.z+1.5); gl_Position=spot(at); }`, `${HEAD} ${TOOLS} uniform sampler2D behind; ${FOG} in vec2 k; in vec2 at; flat in vec2 K; out vec4 o;
    void main(){ if(at.y<top(at.x)) discard; float w=.05*sin(atan(k.y,k.x)*3.+K.y+view.w*3.), r=length(k)*(1.+w); float cover=smoothstep(1.,1.-2.2/K.x,r); if(cover<=0.) discard;
      float z=sqrt(max(0.,1.-r*r)); vec2 u=(at-k*K.x*(1.2+z))/view.xy; vec3 c=texture(behind,vec2(u.x,1.-u.y)).rgb; float rim=pow(1.-z,2.6); vec3 day=murk(at.y);
      c=mix(c*1.04,day*2.2+vec3(.10,.16,.18)*(.3+water.w),rim*.75); c+=vec3(1.,.98,.94)*(smoothstep(.20,.05,length(k-vec2(-.38,-.48)))*.95+smoothstep(.62,.50,abs(r-.74)*8.)*max(0.,-k.y-k.x)*.0+smoothstep(.10,.0,abs(r-.80))*smoothstep(.3,1.,dot(normalize(k+1e-4),vec2(.62,.78)))*.35)*(.35+.65*water.w); float body=mix(clamp(.18+rim*1.4+smoothstep(.25,.05,length(k-vec2(-.38,-.48))),0.,1.),1.,water.w); o=vec4(c,1.)*cover*body; }`, "bubbles");
  function bubble(x, y, r = 3 + random() * 6, z = random() * 160 - 60) { if (bubbles.length < 210) bubbles.push({ x, y, z, r, v: 0, p: random() * 9, s: 0 }); }
  const burst = (x, y, n, wide = 30) => { for (let i = 0; i < n; i++) bubble(x + (random() - 0.5) * wide * 2, y + (random() - 0.5) * wide, 2 + random() ** 2 * 10); };
  let wait = 0; Sea.step((dt) => {
    if (view.still) return; wait -= dt; if (wait < 0) { wait = 0.35 + random() * 0.9; const n = random() < 0.25 ? 5 : 1, x = random() * view.w; for (let i = 0; i < n; i++) bubble(x + (random() - 0.5) * 34, view.cam + view.h + 30 + random() * 60, 2 + random() ** 3 * 13); }
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i], fast = 46 + sqrt(b.r) * 34; b.v += (fast - b.v) * dt * 2.2; b.y -= b.v * dt; b.s += dt; b.x += sin(b.s * 3.4 + b.p) * (10 + b.r) * dt; if (hand.on) { const dx = b.x - hand.x, dy = b.y - view.cam - hand.y, d = hypot(dx, dy); if (d < 90) b.x += dx / (d + 6) * (90 - d) * dt * 3; } const top = Sea.surface + Sea.at(b.x); if (b.y < top + b.r * 0.4) { if (b.r > 5) { Sea.push(b.x, -b.r * 9, 26); drop(b.x, top, 2, b.r * 9); } bubbles.splice(i, 1); } else if (b.y < view.cam - 120 || b.y > view.cam + view.h + 400) bubbles.splice(i, 1); }
  });
  Sea.add("near", (b, behind) => { if (!bubbles.length || !bubbleShader.check()) return; let n = 0; for (const u of bubbles) { const y = u.y - view.cam; if (y > -40 && y < view.h + 40) round_.data.set([u.x, y, u.z, min(u.r, u.r * u.s * 6), u.p], n++ * 5); } GL.use(bubbleShader, { ...b, behind }); GL.blend("over"); round_.draw(n); });

  /* ---------- drops ---------- */

  const drops = [], dots = GL.crowd(null, [4, 2], 260), dropShader = GL.program(`${HEAD} ${LENS} layout(location=0) in vec4 place; layout(location=1) in vec2 more; out vec2 k; flat out vec2 K;
    void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; k=c; K=more; vec2 v=vec2(cos(place.w),sin(place.w)); vec2 p=place.xy+(c.x*v*more.x*more.y+c.y*vec2(-v.y,v.x)*more.x); gl_Position=spot(p); }`, `${HEAD} uniform vec4 sky[4]; in vec2 k; flat in vec2 K; out vec4 o; void main(){ float r=length(k), a=smoothstep(1.,.55,r); vec3 c=mix(vec3(.62,.80,.92),vec3(1.,.95,.90),smoothstep(.6,-.8,k.y)); c+=vec3(.7)*smoothstep(.5,.1,length(k-vec2(-.25,-.35))); o=vec4(c,1.)*a*.86; }`, "drops");
  function drop(x, y, n, v) { for (let i = 0; i < n && drops.length < 250; i++) { const a = -PI / 2 + (random() - 0.5) * 1.5, s = v * (0.45 + random() * 0.9); drops.push({ x: x + (random() - 0.5) * 14, y: y - 2, vx: cos(a) * s, vy: sin(a) * s * 1.25, r: 1 + random() ** 2 * 3.6 }); } }
  Sea.step((dt) => { for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.vy += 1150 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const top = Sea.surface + Sea.at(d.x); if (d.vy > 0 && d.y > top) { Sea.push(d.x, d.r * 9, 12); drops.splice(i, 1); } } });
  Sea.add("near", (b) => { if (!drops.length || !dropShader.check()) return; let n = 0; for (const d of drops) dots.data.set([d.x, d.y - view.cam, 0, Math.atan2(d.vy, d.vx), d.r, 1 + min(1.6, hypot(d.vx, d.vy) / 420)], n++ * 6); GL.use(dropShader, b); GL.blend("over"); dots.draw(n); });

  /* ---------- snow of the deep: fine dust that shows how fast one sinks ---------- */

  const FLAKES = 260, snow = GL.crowd(null, [4], FLAKES), snowShader = GL.program(`${HEAD} ${TOOLS} ${LENS} ${FOG} layout(location=0) in vec4 seed; out vec2 k; flat out vec3 C;
    void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float z=mix(-900.,420.,seed.z), far=F/(F-z); vec2 p=vec2(seed.x*view.x+sin(view.w*.3+seed.w*40.)*26.,seed.y*view.y*1.1+view.w*(5.+seed.w*9.)-(view.z+pane.w)*far+pane.w); p.y=mod(p.y,view.y*1.1)-view.y*.05; float r=(1.+seed.w*1.7)*far; k=c;
      float under=smoothstep(4.,60.,p.y-(water.x-view.z)); C=(murk(p.y)*1.9+vec3(.03,.06,.07))*under*(.35+.65*smoothstep(-900.,200.,z)); gl_Position=spot(p+c*r*1.8); }`, `${HEAD} in vec2 k; flat in vec3 C; out vec4 o; void main(){ float a=smoothstep(1.,.1,length(k)); o=vec4(C*a*a*.85,0.); }`, "snow");
  for (let i = 0; i < FLAKES; i++) snow.data.set([GL.chance(), GL.chance(), GL.chance(), GL.chance()], i * 4);
  Sea.add("near", (b) => { if (!snowShader.check()) return; GL.use(snowShader, b); GL.blend("over"); snow.draw(min(FLAKES, floor(view.w * view.h / 5200))); });

  /* ---------- the light the deep makes by itself ----------
     Down there the water is full of tiny animals that flash when they are touched. So the pointer leaves a
     trail, and a click runs away as a ring. */

  const sparks = [], rings = [], flash = GL.crowd(null, [4, 2], 320), sparkShader = GL.program(`${HEAD} layout(location=0) in vec4 place; layout(location=1) in vec2 more; out vec2 k; flat out vec2 K; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; k=c; K=vec2(place.w,more.x); vec2 p=place.xy+c*place.z; gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`, `${HEAD} in vec2 k; flat in vec2 K; out vec4 o;
    void main(){ float r=length(k); vec3 c=mix(vec3(.10,.62,1.),vec3(.25,1.,.72),K.y); if(K.y>1.5){ float f=(r-.86)*16.; o=vec4(vec3(.22,.72,.90)*(exp(-f*f)*.62+exp(-abs(f)*.55)*.10)*smoothstep(1.,.96,r)*K.x,0.); return; } if(K.y<-.5){ o=vec4(vec3(.05,.16,.24)*(exp(-r*r*5.)-.0067)*K.x,0.); return; } o=vec4(c*(smoothstep(.34,.05,r)*1.3+exp(-r*4.5)*.42*smoothstep(1.,.5,r))*K.x,0.); }`, "sparks");
  const spark = (x, y, vx = 0, vy = 0) => { if (sparks.length < 290) { const a = random() * 2 * PI, s = random() * 34; sparks.push({ x: x + cos(a) * 9, y: y + sin(a) * 9, vx: vx * 0.25 + cos(a) * s, vy: vy * 0.25 + sin(a) * s, t: 0, long: 0.6 + random() * 1.3, r: 4 + random() ** 2 * 9, hue: random() }); } }, ring = (x, y, most = 170) => { rings.push({ x, y, t: 0, most }); Sea.next(); };
  let torch = 0; Sea.step((dt) => {
    const deep = hand.on ? clamp((Sea.metres(hand.y + view.cam) - 240) / 900, 0, 1) : 0; torch += (deep - torch) * (1 - exp(-dt * 6)); if (view.still) { sparks.length = rings.length = 0; return; }
    const v = hypot(hand.vx, hand.vy); if (deep > 0.03 && v > 1.5) for (let n = min(5, v / 7) * deep; n > 0; n--) if (random() < n) spark(hand.x - hand.vx * random(), hand.y + view.cam - hand.vy * random(), hand.vx * 8, hand.vy * 8);
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; if (s.t > s.long) { sparks.splice(i, 1); continue; } s.vx *= 1 - dt * 2.2; s.vy = s.vy * (1 - dt * 2.2) - 6 * dt; s.x += (s.vx + 12 * sin(s.t * 5 + s.hue * 20)) * dt; s.y += s.vy * dt; } for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > 1.1) rings.splice(i, 1);
  });
  Sea.tap((e) => { if (!view.still && e.clientY + scrollY > Sea.surface) ring(e.clientX, e.clientY + scrollY); });
  Sea.add("near", (b) => {
    if (!sparkShader.check()) return; let n = 0; if (torch > 0.02) flash.data.set([hand.x, hand.y, 250, torch, -1, 0], n++ * 6); for (const r of rings) { const k = 1 - (1 - r.t / 1.1) ** 3; flash.data.set([r.x, r.y - view.cam, (12 + r.most * k) / 0.86, (1 - r.t / 1.1) ** 1.5, 2, 0], n++ * 6); }
    for (const s of sparks) { const k = s.t / s.long; flash.data.set([s.x, s.y - view.cam, s.r, min(1, s.t * 14) * (1 - k) ** 1.4 * (0.7 + 0.3 * sin(s.t * 30 + s.hue * 50)), s.hue, 0], n++ * 6); } if (n) { GL.use(sparkShader, b); GL.blend("over"); flash.draw(n); }
  });

  return { spark, ring, bubble, burst, drop, bubbles, drops, get fish() { return ordered; }, LENS, FOG, paint: new Float32Array(8) };
})();
