/* parts.js
   Hundreds of small parts in the air: gears, discs, rings, rods, balls. Each one hangs somewhere on the straight
   line from the lamp to one point of a word or a drawing. So it can drift along that line and turn as it likes:
   its shadow stays where it is, and all the shadows together are the word. */
const Parts = (() => {
  "use strict";
  if (!GL || !Light) return null;
  const { gl, HEAD, TOOLS } = GL, { view } = Light, { PI, sin, cos, sqrt, hypot, min, max, floor, exp, abs } = Math;

  /* ---------- the shapes ---------- */

  const few = view.light, tri = (out, a, b, c) => { for (const p of [a, b, c]) out.push(...p); };
  function lathe(line, turns, round) {   // a line [radius, height] turned around the upright axis
    const out = [], n = line.length - 1, edge = (i) => { const [r0, y0] = line[i], [r1, y1] = line[i + 1], l = hypot(r1 - r0, y1 - y0) || 1; return [(y1 - y0) / l, -(r1 - r0) / l]; }, at = (i, k) => { if (!round) return edge(k); const a = edge(max(0, i - 1)), b = edge(min(n - 1, i)), l = hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    const p = (i, j, k) => { const t = j / turns * 2 * PI, [r, y] = line[i], [nr, ny] = at(i, k); return [r * cos(t), y, r * sin(t), nr * cos(t), ny, nr * sin(t)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < turns; j++) { const a = p(i, j, i), b = p(i + 1, j, i), c = p(i + 1, j + 1, i), d = p(i, j + 1, i); if (line[i + 1][0] > 1e-4) tri(out, a, b, c); if (line[i][0] > 1e-4) tri(out, a, c, d); } return out;
  }
  function plate(rim, hole, half) {   // an outline [angle, radius] with a round hole, as thick as twice "half"
    const out = [], n = rim.length, p = (i, r) => { const [a, q] = rim[(i + n) % n]; const s = r ?? q; return [s * cos(a), s * sin(a)]; };
    for (let i = 0; i < n; i++) {
      const a = p(i), b = p(i + 1), c = p(i, hole), d = p(i + 1, hole); for (const z of [1, -1]) { const v = (q) => [q[0], q[1], z * half, 0, 0, z]; tri(out, v(c), v(a), v(b)); tri(out, v(c), v(b), v(d)); }
      const side = (q, r, nx, ny) => { const v = (s, z) => [s[0], s[1], z * half, nx, ny, 0]; tri(out, v(q, -1), v(r, -1), v(r, 1)); tri(out, v(q, -1), v(r, 1), v(q, 1)); }, l = hypot(b[0] - a[0], b[1] - a[1]) || 1; side(a, b, (b[1] - a[1]) / l, -(b[0] - a[0]) / l); const m = hypot(c[0] + d[0], c[1] + d[1]) || 1; side(c, d, -(c[0] + d[0]) / m, -(c[1] + d[1]) / m);
    } return out;
  }
  function box(half, soft) {   // with rounded edges
    const out = [], a = half - soft, g = [-half, -half + soft * 0.3, -a, a, half - soft * 0.3, half], v = (q) => { const c = q.map((x) => max(-a, min(a, x))), d = q.map((x, i) => x - c[i]), l = hypot(...d) || 1; return [...c.map((x, i) => x + d[i] / l * soft), ...d.map((x) => x / l)]; };
    for (let f = 0; f < 3; f++) for (const s of [half, -half]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const q = (u, w) => { const r = [0, 0, 0]; r[f] = s; r[(f + 1) % 3] = u; r[(f + 2) % 3] = w; return v(r); }; const A = q(g[i], g[j]), B = q(g[i + 1], g[j]), C = q(g[i + 1], g[j + 1]), D = q(g[i], g[j + 1]); tri(out, A, B, C); tri(out, A, C, D); } return out;
  }
  const arc = (n, from, to, r, x = 0, y = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [max(0, x + r * cos(a)), y + r * sin(a)]; }), T = few ? 12 : 20;
  const cog = (n) => { const rim = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, s = 2 * PI / n; rim.push([a, 0.76], [a + s * 0.3, 0.76], [a + s * 0.42, 1], [a + s * 0.86, 1]); } return rim; }, discs = []; for (const y of [-0.74, -0.24, 0.26]) discs.push([y === -0.74 ? 0 : 0.62, y], [0.76, y], [0.8, y + 0.05], [0.8, y + 0.39], [0.76, y + 0.44], [y === 0.26 ? 0 : 0.62, y + 0.44]);
  const SHAPES = {   // every one of them fits into a ball with the radius 1
    ball: lathe(arc(few ? 8 : 12, -PI / 2, PI / 2, 0.94), T, true), base: lathe(discs, T), rod: lathe([...arc(5, -PI / 2, 0, 0.34, 0, -0.62), ...arc(5, 0, PI / 2, 0.34, 0, 0.62)], few ? 10 : 14, true),
    ring: lathe(arc(few ? 8 : 12, -PI, PI, 0.22, 0.74), T + 4, true), cog: plate(cog(9), 0.36, 0.24), nut: plate(Array.from({ length: 6 }, (_, i) => [i / 6 * 2 * PI, 0.98]), 0.5, 0.36), cube: box(0.62, 0.13),
  }, KINDS = Object.keys(SHAPES), solids = Object.fromEntries(KINDS.map((k) => [k, GL.solid(new Float32Array(SHAPES[k]), [3, 3])]));

  /* ---------- where a part is ---------- */

  const PLACE = `
    layout(location=0) in vec3 corner; layout(location=1) in vec3 normal;
    layout(location=2) in vec4 a;   // the point it stands for (x, y), how big its shadow is, how far along the line it hangs: 0 at the lamp, 1 on the wall
    layout(location=3) in vec4 b;   // how far it drifts, chance, how fast it turns, what it is made of
    uniform vec4 from;              // where the middle of the drawing is, how big it is, how much of it is there
    uniform vec4 home;              // where the lamp has to be for it, seen from the middle. If the whole pile is turned: around which point of this line
    uniform vec4 poke;              // a hand in it: x, y, how strong, how far it reaches
    uniform mat3 turn; uniform float groups; uniform vec4 gone[3];   // the parts belong to up to twelve groups, and a whole group can be taken out
    vec3 way; float tidy=0., hurt=0.;   // tidy: how much the finished shadow stands for all of them. hurt: a hand has scared this one
    mat3 spin(float c, float t){ vec3 k=normalize(vec3(sin(c*91.7),cos(c*57.3)+.2,sin(c*33.1+1.))); float s=sin(t), q=cos(t), p=1.-q; return mat3(k.x*k.x*p+q,k.x*k.y*p+k.z*s,k.x*k.z*p-k.y*s, k.x*k.y*p-k.z*s,k.y*k.y*p+q,k.y*k.z*p+k.x*s, k.x*k.z*p+k.y*s,k.y*k.z*p-k.x*s,k.z*k.z*p+q); }
    vec3 where(){
      float grow=clamp(from.w*1.5-b.y*.5,0.,1.); grow=1.-pow(1.-grow,3.); float u=(a.w+b.x*sin(view.w*(.22+b.y*.25)+b.y*40.))*mix(.12,1.,grow);
      vec3 S=vec3(a.xy*from.z,0.), p=home.xyz+(S-home.xyz)*u; float q=0.; if(groups>.5){ int g=int(min(b.y,.9999)*groups); q=gone[g/4][g%4]; } mat3 r=spin(b.y,view.w*b.z+b.y*6.28); way=turn*(r*normal); vec3 m=home.xyz*home.w; p=vec3(from.xy,0.)+m+turn*(p-m);
      if(poke.z>.001){ vec2 d=S.xy+from.xy-poke.xy; float k=poke.z*exp(-dot(d,d)/(poke.w*poke.w)); hurt=min(k*4.,1.); p+=vec3(normalize(d+(b.yz-.5)*9.)*poke.w*(.5+b.y),poke.w*(b.y*2.-.3))*k*(.35+.65*u); }   // whoever touches a letter scares the parts that stand for it
      if(q>0.){ p.xy+=vec2(b.z*q*90.,q*q*620.); p.z+=q*(1.-q)*160.; }
      return p+turn*(r*corner)*(1.-smoothstep(.75,1.,q))*(1.-tidy*(1.-hurt))*((FAT*a.z*from.z-LESS)*u*smoothstep(0.,.2,grow)*mix(1.,home.z/length(S-home.xyz),.85)); }`;
  // They are drawn a little bigger than their shadows are: nobody sees that, and there is more to look at
  const draw_ = GL.program(`${HEAD}
#define FAT 1.32
#define LESS 0.
${PLACE} out vec3 N; out vec3 P; flat out float K;
    void main(){ vec3 p=where(); N=way; P=p; K=b.w; vec3 s=seen(p); gl_Position=spot(s.xy,p.z); }`, `${HEAD} ${TOOLS}
    uniform vec4 coat[6]; in vec3 N; in vec3 P; flat in float K; out vec4 o;   // the last number of a coat: 0 lacquer, 1 metal
    void main(){
      vec3 n=normalize(N), v=normalize(vec3(pane.xy,FAR)-P); if(dot(n,v)<0.) n=-n; vec4 m=coat[int(K+.5)]; vec3 dif=vec3(0.), spe=vec3(0.); float sharp=mix(70.,34.,m.w);
      for(int i=0;i<3;i++){ vec3 d=lamp[i].xyz-P; float l=length(d); d/=l; float f=lamp[i].w*min(lamp[i].z*lamp[i].z/(l*l),1.7); dif+=gel[i].rgb*f*max(dot(n,d),0.); spe+=gel[i].rgb*f*pow(max(dot(n,normalize(d+v)),0.),sharp); }
      vec3 r=reflect(-v,n), e; if(r.z<-.02){ vec2 q=P.xy+r.xy*(P.z/-r.z); e=wall(q.y)*pool(q)+dim(q.y); } else e=dim(P.y)*.8+vec3(.55,.5,.62)*smoothstep(.80,.93,r.z)*smoothstep(-.35,.1,-r.y-.1)*.5;   // it mirrors the wall behind it, and the dim room in front
      float f=.045+.955*pow(1.-max(dot(n,v),0.),5.); vec3 c=mix(m.rgb*(dif*.8+dim(P.y)*1.6)+e*f+spe*1.1,m.rgb*(e*1.25+dif*.25+spe*2.4),m.w); o=vec4(film(c),1.); }`, "parts");
  const cast_ = GL.program(`${HEAD}
#define FAT 1.
#define LESS min(1.8,a.z*from.z*.5)
${PLACE} uniform vec4 eye[3]; uniform float which; uniform float whole;
    void main(){ vec3 l=eye[int(which)].xyz; tidy=smoothstep(.7,1.,whole*(1.-smoothstep(4.,30.,length(l-vec3(from.xy+home.xy,home.z))))); vec3 p=where(); float k=l.z/max(l.z-p.z,1.); gl_Position=vec4((l.xy+(p.xy-l.xy)*k)/view.xy*2.-1.,p.z<l.z-4.?0.:2.,1.); gl_Position.y*=-1.; }`, `${HEAD} out vec4 o; void main(){ o=vec4(1.); }`, "casts");
  // The finished shadow. It holds together as long as the lamp hangs where it should, and falls apart into the shadows of the parts when it does not
  const mark_ = GL.program(`${HEAD} uniform vec4 eye[3]; uniform float which; uniform vec4 from; uniform vec4 home; uniform vec4 size; uniform vec4 hole; uniform vec4 fringe; out vec2 at; out vec2 real; flat out float A;
    void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))-.5; at=c+.5; vec3 l=eye[int(which)].xyz, h=vec3(from.xy+home.xy,home.z), S=vec3(from.xy+c*size.xy*from.z,0.), p=h+(S-h)*.6; float k=l.z/max(l.z-p.z,1.), off=length(l-h); real=S.xy; A=(1.-smoothstep(4.,30.,off))*size.z; gl_Position=vec4((l.xy+(p.xy-l.xy)*k+fringe.xy)/view.xy*2.-1.,0.,1.); gl_Position.y*=-1.; }`, `${HEAD}
    uniform sampler2D map; uniform vec4 from; uniform vec4 hole; uniform float ink; in vec2 at; in vec2 real; flat in float A; out vec4 o; void main(){ vec4 t=texture(map,at); float a=A*(ink>.5?t.a:smoothstep(-.7,.7,t.r*from.z)); if(hole.z>.001){ vec2 q=real-hole.xy; a*=1.-hole.z*smoothstep(hole.w,hole.w*.55,length(q)); } o=vec4(vec3(a),1.); }`, "mark");

  /* ---------- one word or one drawing made of parts ---------- */

  const ONE = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), pick = (list, c) => { let s = c * list.reduce((n, [, w]) => n + w, 0); for (const [k, w] of list) if ((s -= w) <= 0) return k; return list[0][0]; };
  const BIG = [["base", 3], ["cog", 4], ["cube", 2], ["ring", 2], ["ball", 2], ["nut", 2]], SMALL = [["ball", 4], ["rod", 3], ["nut", 2], ["ring", 2], ["cube", 2], ["cog", 2]], COATS = [[0, 4], [1, 3], [2, 2.4], [3, 2.4], [4, 1.6], [5, 1.2]];
  function cloud({ map, most, big, small, chance = GL.chance, near = 0.34, far = 0.92, ink = null }) {
    const dots = Shapes.pack(map, { most, big, small, chance }), lists = Object.fromEntries(KINDS.map((k) => [k, []])), size = Math.max(...dots.map((d) => d.r), 1);
    for (const d of dots) { const large = d.r > size * 0.5, kind = pick(large ? BIG : SMALL, chance()), u = near + (far - near) * chance() ** 0.62; lists[kind].push(d.x - map.w / 2, d.y - map.h / 2, d.r * 1.02, u, 0.03 + 0.05 * chance(), chance(), (0.25 + chance() * 0.8) * (chance() < 0.5 ? -1 : 1), pick(COATS, chance())); }
    const crowds = KINDS.map((k) => lists[k].length && GL.crowd(solids[k], [4, 4], new Float32Array(lists[k]))).filter(Boolean), art = ink ? GL.texture({ w: ink.width, h: ink.height }) : GL.texture({ w: map.w, h: map.h, kind: "half", data: map.deep });
    const c = { x: 0, y: 0, scale: 1, there: 0, home: { x: 0, y: 0, z: 400 }, turn: ONE, pivot: 0, coats: COAT, poke: [0, 0, 0, 90], hole: [0, 0, 0, 90], whole: 1, fringe: 3, lift: 0, w: map.w, h: map.h, count: dots.length, groups: 0, gone: new Float32Array(12), art, drop() { for (const q of crowds) q.drop(); art.drop(); } };
    const place = () => ({ from: [c.x, c.y - view.cam - c.lift * c.scale, c.scale, c.there], home: [c.home.x, c.home.y + c.lift * c.scale, c.home.z, c.pivot], poke: c.poke, turn: c.turn, groups: c.groups, gone: c.gone }); c.near = (m = 300) => c.y + c.h * c.scale / 2 + m > view.cam && c.y - c.h * c.scale / 2 - m < view.cam + view.h;
    c.draw = (b) => { if (c.there <= 0 || !c.near() || !draw_.check()) return; GL.use(draw_, { ...b, ...place(), coat: c.coats }); for (const q of crowds) q.draw(); };
    // While the lamp hangs where it should and nobody is touching the letters, the finished shadow is all there is to see: then the hundreds of small ones are not drawn at all
    c.cast = (b, i) => { if (c.there <= 0 || !c.near()) return; const e = b.eye, off = hypot(e[i * 4] - c.x - c.home.x, e[i * 4 + 1] + view.cam - c.y - c.home.y, e[i * 4 + 2] - c.home.z), set = { ...b, ...place(), which: i, whole: c.whole }; if ((c.whole < 1 || off > 4 || c.poke[2] > 0.002) && cast_.check()) { GL.use(cast_, set); for (const q of crowds) q.draw(); } if (c.whole > 0.001 && off < 30 && mark_.check()) { GL.use(mark_, { ...set, map: art, ink: ink ? 1 : 0, size: [map.w, map.h, c.whole, 0], hole: c.hole, fringe: [(i - 1) * c.fringe, [0.2, -0.45, 0.35][i] * c.fringe, 0, 0] }); GL.quads(); } };
    return c;
  }
  // chrome, pearl, black lacquer, gold, and a little red and blue
  const COAT = new Float32Array([0.93, 0.94, 0.97, 1, 0.86, 0.80, 0.74, 0, 0.012, 0.010, 0.018, 0, 0.95, 0.62, 0.25, 1, 0.86, 0.10, 0.16, 0, 0.10, 0.16, 0.72, 0]);
  // A word in the heavy type of the page. The letters fill the map up to a small margin
  function word(text, family, most, more = {}) {
    const tall = 190, pad = 14, pen = document.createElement("canvas").getContext("2d"), font = (n) => `900 ${n}px ${family}`; pen.font = font(200); const m = pen.measureText(text), up = pen.measureText("H").actualBoundingBoxAscent || 140, k = tall / up, left = m.actualBoundingBoxLeft * k, w = m.actualBoundingBoxRight * k + left;
    const over = max(0, m.actualBoundingBoxAscent * k - tall - 6), under = max(0, m.actualBoundingBoxDescent * k - 6), map = Shapes.map(w + pad * 2, tall + pad * 2 + over + under, (p) => { p.font = font(200 * k); p.fillText(text, pad + left, pad + over + tall); }), c = cloud({ map, most, big: 24, small: 3.2, ...more }); c.lift = (over - under) / 2; return { wide: w, tall, cloud: c };   // a hat or a tail on a letter does not move the line
  }
  // A drawing of the library. The parts are laid out for what stands still in it, the shadow itself is drawn again and again
  const Q = 0.45, plans = new Map(), plan = (name) => { if (!plans.has(name)) { const s = Figures.size(name); plans.set(name, Shapes.map(s.w * Q, s.h * Q, (p) => Figures.paint(p, name, { rest: true }, Q))); } return plans.get(name); };   // can be done some time before
  function figure(name, most, sharp = 1, more = {}) {
    const s = Figures.size(name), map = plan(name), ink = document.createElement("canvas"); ink.width = Math.round(s.w * sharp); ink.height = Math.round(s.h * sharp); const pen = ink.getContext("2d", { willReadFrequently: true });
    const c = cloud({ map, most, big: 26 * Q / 0.6, small: 2.6 * Q / 0.6, ink, ...more }); plans.delete(name); return { cloud: c, w: map.w, h: map.h, paint(state) { Figures.paint(pen, name, state, sharp); c.art.draw(ink); } };
  }
  return { cloud, word, figure, plan, KINDS };
})();
