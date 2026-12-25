/* ice.js
   The name. Every letter is a block of ice that floats: half of it stands in the light, the rest hangs
   under water. The letters are read from the <h1>, drawn once in the typeface of the page and turned into
   a map of distances to the edge. The graphics card cuts the ice out of that map. */
const Ice = (() => {
  "use strict";
  if (!GL) return null;
  const { gl, HEAD, TOOLS } = GL, { min, max, abs, sqrt, floor, ceil } = Math, W = 192, H = 256, PAD = 0.17, MOST = 26, MANY = 64;   // PAD: free room around a letter, in letter heights. MOST: different letters, MANY: letters in all

  /* ---------- how far is it to the edge? ---------- */

  function line(f, n, d, v, z) {   // the smallest (x-i)²+f(i) for every x (Felzenszwalb and Huttenlocher)
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
  }
  function spread(g, w, h) { const n = max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int16Array(n), z = new Float64Array(n + 1); for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; line(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = sqrt(d[x]); } return g; }
  const pen = Object.assign(document.createElement("canvas"), { width: 760, height: H }).getContext("2d", { willReadFrequently: true });
  function map(char, font) {   // the letter fills the height of the map, less the free room
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, 760, H); pen.font = font.replace("%", 400); const m = pen.measureText(char), cap = pen.measureText("H").actualBoundingBoxAscent || 280, up = max(cap, m.actualBoundingBoxAscent), low = max(0, m.actualBoundingBoxDescent), wide = max(20, m.actualBoundingBoxRight + m.actualBoundingBoxLeft);
    const size = up + (low > cap * 0.06 ? low : 0), room = PAD * size, k = H / (size + 2 * room), w = min(760, ceil((wide + 2 * room) * k)); pen.setTransform(k, 0, 0, k, (room + m.actualBoundingBoxLeft) * k, (room + up) * k); pen.fillStyle = "#fff"; pen.fillText(char, 0, 0);
    const ink = pen.getImageData(0, 0, w, H).data, a = new Float64Array(w * H), b = new Float64Array(w * H); for (let i = 0; i < a.length; i++) { const v = ink[i * 4 + 3] / 255; a[i] = v >= 1 ? 0 : v <= 0 ? 1e9 : max(0, 0.5 - v) ** 2; b[i] = v >= 1 ? 1e9 : v <= 0 ? 0 : max(0, v - 0.5) ** 2; } spread(a, w, H); spread(b, w, H);
    const rough = new Float32Array(W * H), fine = new Float32Array(W * H), unit = 1 / (size * k); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = (x + 0.5) / W * w - 0.5, i = max(0, min(w - 2, floor(f))), t = max(0, min(1, f - i)), j = y * w + i; rough[y * W + x] = ((a[j] - b[j]) * (1 - t) + (a[j + 1] - b[j + 1]) * t) * unit; }
    for (let turn = 0; turn < 2; turn++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let sum = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) sum += rough[max(0, min(H - 1, y + v)) * W + max(0, min(W - 1, x + u))] * (2 - abs(u)) * (2 - abs(v)); fine[y * W + x] = sum / 16; } rough.set(fine); }   // without the small steps of the picture
    return { map: fine, wide: wide / size };
  }

  /* ---------- the shader: walks along every ray until it meets the ice, then looks through it ---------- */

  const VERTEX = `${HEAD}
    layout(location=0) in vec4 place;  // middle on the screen, width and height without the free room
    layout(location=1) in vec4 turn;   // leaning left or right, nodding, looking left or right, number of the letter
    layout(location=2) in vec2 more;   // how thick, how much light it has of its own
    flat out vec4 S; flat out vec4 T; flat out vec2 M; out vec2 at;
    void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; S=place; T=turn; M=more; at=place.xy+c*(place.zw*.5+vec2(place.w*.24+24.,place.w*.2+20.)); gl_Position=vec4(at/view.xy*2.-1.,0.,1.); gl_Position.y*=-1.; }`;
  const FRAGMENT = `${HEAD} ${TOOLS}
    uniform sampler2DArray maps; uniform sampler2D behind; uniform vec4 sky[4]; uniform vec4 sun; uniform vec4 deep; uniform vec4 glow;
    flat in vec4 S; flat in vec4 T; flat in vec2 M; in vec2 at; out vec4 o;
    const float PAD=${PAD.toFixed(3)};
    mat3 R;
    float flat_(vec2 p){ vec2 full=S.zw+2.*PAD*S.w, u=p/full+.5; return texture(maps,vec3(clamp(u,.003,.997),T.w)).r*S.w; }
    float solid(vec3 p){ float r=S.w*.032; vec2 q=vec2(flat_(p.xy),abs(p.z)-M.x)+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
    vec3 facing(vec3 p){ vec2 e=vec2(S.w*.012,0.); return normalize(vec3(solid(p+e.xyy)-solid(p-e.xyy),solid(p+e.yxy)-solid(p-e.yxy),solid(p+e.yyx)-solid(p-e.yyx))); }
    void main(){
      float edge=top(at.x), under=smoothstep(-.6,.6,at.y-edge);
      vec2 px=at; if(under>.5){ px.x=view.x*.5+(at.x-view.x*.5)/1.026; px+=vec2(sin(at.y*.045+view.w*1.7+at.x*.01),cos(at.x*.05-view.w*1.3))*1.6*smoothstep(0.,40.,at.y-edge); }   // water bends what is in it
      vec3 eye=vec3(view.x*.5,min(view.y*.42,water.x-view.z),1500.), d=normalize(vec3(px,0.)-eye); vec3 k=cos(T.xyz), j=sin(T.xyz);
      R=mat3(k.z,0.,-j.z, 0.,1.,0., j.z,0.,k.z)*mat3(1.,0.,0., 0.,k.y,j.y, 0.,-j.y,k.y)*mat3(k.x,j.x,0., -j.x,k.x,0., 0.,0.,1.);
      vec3 a=transpose(R)*(eye-vec3(S.xy,0.)), r=transpose(R)*d, p=a, best=a; float t=(a.z-M.x-2.)/-r.z, last=(a.z+M.x+2.)/-r.z, s, m=1e5;
      for(int i=0;i<34;i++){ p=a+r*t; s=solid(p); if(s<m){ m=s; best=p; } if(s<.35||t>last) break; t+=max(s*.92,.3); }
      p=best; float cover=1.-smoothstep(.35,1.5,m); if(cover<=0.){ o=vec4(0.); return; }
      vec3 n=facing(p); float bump=S.w*.05;
      // ice is not smooth: it breaks in planes and has small dents
      vec2 q=p.xy/bump+T.w*17.; vec2 e=vec2(.35,0.); float big=.30, k0=grain(q*.55+p.z/bump*.4); n.xy+=vec2(grain(q*.55+e+p.z/bump*.4)-k0,grain(q*.55+e.yx+p.z/bump*.4)-k0)*-big*2.; float k1=grain(q*2.3+4.); n.xy+=vec2(grain(q*2.3+4.+e)-k1,grain(q*2.3+4.+e.yx)-k1)*-.32; n=normalize(n);
      // through the ice
      vec3 b=refract(r,n,1./1.28); vec3 w=p+b*2.; float len=0.; for(int j=0;j<7;j++){ float g=-solid(w); if(g<.4) break; g=max(g,1.5); w+=b*g; len+=g; }
      vec3 N=R*n, B=R*b, V=-d; float thick=len/S.w; vec2 off=B.xy/max(-B.z,.25)*(len+S.w*.55);
      vec2 look=(px+off)/view.xy; look.y=1.-look.y; vec3 lens=vec3(texture(behind,look+vec2(.0022,0.)).r,texture(behind,look).g,texture(behind,look-vec2(.0022,0.)).b);
      float f=.035+.965*pow(1.-max(dot(N,V),0.),5.), up=max(-N.y,0.), sunny=max(dot(N,normalize(sun.xyz)),0.); vec3 mirror=reflect(d,N);
      // above the water the sun stands behind it: the front lies in blue shade, what looks at the sun is warm, and thin places let the light through
      vec3 to=normalize(vec3(water.y-at.x,(water.z-at.y)*.8-40.,-260.)); float toward=max(dot(N,to),0.); vec3 shade=mix(vec3(.50,.62,.90),vec3(.86,.80,.98),clamp(-N.y*.8+.35,0.,1.));
      vec3 snow=shade*(.70+.34*sunny)+sky[0].rgb*toward*1.25+sky[1].rgb*max(N.x*sign(to.x),0.)*.22+up*vec3(.34,.30,.36); float crack=smoothstep(.60,.74,grain(q*vec2(.9,.5)+11.))*.5;
      vec3 through=lens*exp(-thick*vec3(1.3,.50,.22)); float back=pow(max(dot(d,normalize(vec3(water.yz,-900.)-vec3(at,0.))),0.),10.); vec3 light=back*sky[0].rgb*exp(-thick*1.3)*1.9;
      vec3 over=mix(through,snow,.76+up*.2-crack*.35)+light+f*mix(sky[3].rgb*1.6+.10,sky[1].rgb*1.5,smoothstep(-.3,.6,mirror.x*sign(to.x)))*1.1+vec3(1.,.92,.8)*pow(max(dot(mirror,to),0.),40.)*1.6;
      // below: light that has come down through the water, a net of it on the faces, and a glow from inside
      float low=max(at.y-edge,0.), day=exp(-low/(view.y*.80)); vec3 aqua=mix(deep.rgb,glow.rgb,day*day); float lace=net(p.xy/S.w*3.1+vec2(T.w*1.7,p.z/S.w*2.),view.w*.75);
      vec3 blue=mix(lens*vec3(.72,1.,1.10)*exp(-thick*vec3(1.1,.30,.10)),aqua*(.40+.80*up+.50*sunny+.42*exp(-thick*2.2)),.56)+aqua*lace*(.22+.9*up)*day+f*aqua*1.5+vec3(.75,1.,1.)*pow(up,3.)*.35*day;
      float wet=smoothstep(14.,0.,edge-at.y)*(1.-under); over=mix(over,over*vec3(.66,.82,.92),wet);
      o=vec4(mix(over,blue,under),1.)*cover; }`;

  /* ---------- the letters, and how they float ---------- */

  const program = GL.program(VERTEX, FRAGMENT, "ice"), maps = GL.texture({ w: W, h: H, layers: MOST, kind: "half" }), crowd = GL.crowd(null, [4, 4, 2], MANY), cuts = new Map(); let letters = [];
  function cut(char, font) { const key = char + font; if (cuts.has(key)) return cuts.get(key); const c = map(char, font); c.layer = cuts.size % MOST; gl.activeTexture(gl.TEXTURE0 + maps.unit); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, c.layer, W, H, 1, gl.RED, gl.FLOAT, c.map); c.map = null; cuts.set(key, c); return c; }
  // rows: [{ word, x, y, w, h }], y is the middle of the letters measured from the still surface
  function set(rows, font) {
    const old = letters; letters = []; for (const row of rows) {
      const list = [...row.word].map((c) => (c === " " ? { gap: 0.2 } : { cut: cut(c, font) })), GAP = 0.05, wide = list.reduce((s, l) => s + (l.gap ?? l.cut.wide), 0) + GAP * (list.length - 1), h = min(row.h, row.w / wide), all = wide * h; let x = row.x + (row.w - all) * (row.align ?? 0.5);
      for (const l of list) { const w = (l.gap ?? l.cut.wide) * h; if (l.cut) { const i = letters.length, was = old[i]; letters.push({ cut: l.cut, x: x + w / 2, rest: row.y, w, h, y: was ? was.y : 0, vy: was ? was.vy : 0, a: was ? was.a : 0, va: 0, nod: was ? was.nod : 0, vn: 0, look: 0, late: i * 0.13, out: was ? was.out : false, glow: 0 }); } x += w + GAP * h; }
    } letters.length = min(letters.length, MANY); return letters;
  }
  // One step in time. surface(x) is the height of the water there, push(x, how much) moves it
  function float(dt, surface, push, calm, some = letters) {
    for (const l of some) {
      if (calm) { l.y = 0; l.a = 0; l.nod = 0; continue; }
      const h = surface(l.x), slope = (surface(l.x + l.w * 0.5) - surface(l.x - l.w * 0.5)) / l.w, held = l.held; const lift = held ? 0 : max(-2700, min(2700, (h - l.y) * 26)) - l.vy * 2.7; l.vy += lift * dt; if (held) { const go = held.y - l.y; l.vy += (go * 160 - l.vy * 20) * dt; l.va += (max(-0.35, min(0.35, held.x / l.w)) - l.a) * 60 * dt; }
      const was = l.y; l.y += l.vy * dt; l.va += ((slope * 0.8 - l.a) * 34 - l.va * 3.4) * dt; l.a += l.va * dt; l.vn += ((l.vy * 0.0009 - l.nod) * 30 - l.vn * 3) * dt; l.nod += l.vn * dt;
      const speed = (l.y - was) / dt; if (abs(speed) > 14) push(l.x, max(-420, min(420, speed)), l.w * 0.8, dt * 1.5);
    }
  }
  function draw(behind, set, top) {
    if (!program.check()) return; let n = 0; const d = crowd.data; for (const l of letters) { const y = top + l.rest + l.y; if (y + l.h < -80 || y - l.h > innerHeight + 80) continue; d.set([l.x, y, l.w, l.h, l.a, l.nod, l.look, l.cut.layer, l.h * 0.17, l.glow], n++ * 10); } if (!n) return;
    GL.use(program, { ...set, behind, maps }); GL.blend("over"); crowd.draw(n);
  }
  return { set, float, draw, spread, get letters() { return letters; }, ready: () => program.check() };
})();
