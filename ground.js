/* ground.js
   The floor of the sea. Nothing up there reaches down here, so what grows here brings its own light, and
   shines when something comes near. A message that is sent rises from here in a bubble. */
const Ground = (() => {
  "use strict";
  const part = document.getElementById("contact"); if (!GL || !Life || !part) return null;
  const { HEAD, TOOLS } = GL, { FOG } = Life, { view, hand, clamp } = Sea, { min, max, abs, sin, exp, floor, hypot, round } = Math, LIGHTS = 8;
  const HUES = [[1.0, 0.16, 0.42], [0.08, 0.80, 1.0], [1.0, 0.52, 0.10], [0.50, 0.22, 1.0], [0.16, 1.0, 0.52]]; let bottom = 0, tall = 300, plants = [], width = 0, wave = -9, boatAt = null, words = null, message = null;

  Sea.sizes.push(() => {
    const r = part.getBoundingClientRect(), boat = part.querySelector(".landed")?.getBoundingClientRect(); bottom = r.bottom + scrollY; tall = clamp(view.w * 0.25, 230, 400); boatAt = boat ? { x: boat.left + boat.width / 2, r: boat.width / 2 } : null;
    // The last words of the page stand on the sand: it is darker there, and nothing grows in front of them
    const lines = [...part.querySelectorAll(".foot p")].map((p) => p.getBoundingClientRect()); words = lines.length ? { l: min(...lines.map((r) => r.left)), r: max(...lines.map((r) => r.right)), top: r.bottom - min(...lines.map((r) => r.top)), low: r.bottom - max(...lines.map((r) => r.bottom)) } : null;
    if (abs(width - view.w) < 2) return; width = view.w; let seed = 11; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, small = view.w < 700;
    // They stand in groups, the tall ones further back
    plants = []; const groups = max(4, round(view.w / 185)); for (let g = 0; g < groups; g++) { const gx = (g + 0.2 + chance() * 0.6) / groups * view.w, hue = g % HUES.length, n = 3 + floor(chance() * 4); for (let i = 0; i < n; i++) { const deep = chance(), kind = chance() < 0.36 ? 1 : chance() < 0.35 ? 2 : 0; plants.push({ x: gx + (chance() - 0.5) * (small ? 70 : 130), up: (0.30 - deep * 0.21) * tall, h: (small ? 48 : 62) * (0.55 + chance() * 1.15) * (0.75 + deep * 0.55) * (kind === 2 ? 0.62 : 1), kind, hue: chance() < 0.8 ? hue : (hue + 2) % HUES.length, seed: chance() * 9, bend: 0, v: 0, lit: 0.2, deep }); } }
    if (boatAt) plants = plants.filter((p) => abs(p.x - boatAt.x) > boatAt.r * 0.74 + p.h * 0.24); if (words) plants = plants.filter((p) => p.up > words.top - 6 || p.x < words.l - 20 || p.x > words.r + 20); plants.sort((a, b) => a.deep - b.deep);
  });
  const on = () => bottom - tall < view.cam + view.h + 40;
  Sea.step((dt) => {
    if (message) { const m = message; m.v += (-330 - m.v) * dt * 1.3; m.y += m.v * dt; m.x += sin(m.t * 3) * 26 * dt; m.t += dt; if (Math.random() < dt * 26) Life.bubble(m.x + (Math.random() - 0.5) * 34, m.y + 34, 2 + Math.random() * 5, 30); if (m.y < view.cam - 90) message = null; else Sea.next(); }
    if (!on()) return; const t = view.time, y = bottom - view.cam;
    for (const p of plants) { const py = y - p.up - p.h * 0.5, dx = p.x - hand.x, d = hypot(dx, (py - hand.y) * 0.8), near = hand.on ? clamp(1 - d / 150, 0, 1) : 0, run = wave > 0 ? exp(-((((t - wave) * 900 - abs(p.x - (boatAt?.x ?? 0))) / 150) ** 2)) : 0, want = 0.24 + 0.10 * sin(t * 0.8 + p.seed * 4) + near * 0.9 + run; p.lit += (want - p.lit) * (1 - exp(-dt * (want > p.lit ? 9 : 1.6))); if (view.still) { p.bend = 0.1 * sin(p.seed * 3); continue; } p.v += ((0.16 * sin(t * 0.75 + p.x * 0.006 + p.seed * 0.3) + near * clamp(dx / 60, -1, 1) * 0.35 - p.bend) * 22 - p.v * 4) * dt + near * hand.vx * 0.012; p.bend = clamp(p.bend + p.v * dt, -0.9, 0.9); }
  });

  const AREA = `${HEAD} uniform vec4 box; out vec2 at; void main(){ vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); at=box.xy+k*box.zw; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`;
  const floor_ = GL.program(AREA, `${HEAD} ${TOOLS} ${FOG} uniform vec4 box; uniform vec4 words; uniform vec4 lamp[${LIGHTS}]; uniform vec4 hue[${LIGHTS}]; in vec2 at; out vec4 o;
    vec3 pool(vec2 p,float flat_,float far){ vec3 s=vec3(0.); for(int i=0;i<${LIGHTS};i++){ vec2 d=(p-lamp[i].xy)*vec2(1.,flat_); s+=hue[i].rgb*lamp[i].w*exp(-dot(d,d)/(lamp[i].z*lamp[i].z*far)); } return s; }
    void main(){ float y=box.y+box.w-at.y, H=box.w; vec3 day=murk(at.y), c=vec3(0.); float a=0.;
      for(int i=0;i<3;i++){ float f=float(i), h=H*(.98-.24*f)*(.22+.78*cloud(vec2(at.x*(.0026+.0011*f)+f*7.3,f*3.1+2.))), m=smoothstep(-1.2,1.2,h-y); vec3 k=day*(1.75-.42*f)+vec3(.010,.013,.040)*(1.4-.35*f); k*=.72+.45*cloud(vec2(at.x*.012+f*5.,at.y*.019)); k+=pool(at,1.5,5.+3.*f)*(.018+.05*exp(-max(h-y,0.)/13.))*(.4+.5*f); c=mix(c,k,m); a=max(a,m); }
      float h=H*.335+H*.05*(cloud(vec2(at.x*.0045+3.,1.))-.5)*2., m=smoothstep(-1.2,1.2,h-y); if(m>0.){ float z=clamp((h-y)/h,0.,1.), far=1./(z+.16), g=cloud(vec2(at.x*.010*far*.32+2.,far*1.1)); float rip=sin(far*7.5+at.x*.010*(1.+far*.12)+g*7.), k=.5+.5*rip*(.25+.75*smoothstep(.04,.42,z)); vec3 sand=mix(vec3(.17,.13,.19),vec3(.36,.27,.30),k*.75+.25*grain(at*vec2(.5,.9)));
        vec3 light=pool(at,2.9,1.)*(.55+.75*k)+pool(at,2.9,9.)*.17*(.6+.5*k); vec3 s=sand*(light*1.15+day*1.5+vec3(.020,.022,.050)*(.5+z)); s+=light*smoothstep(.93,1.,k)*.05; s*=1.-.45*z; vec2 w=max(abs(at-words.xy)-words.zw,0.); s*=1.-.74*exp(-pow(dot(w,w)/1500.,.7)); c=mix(c,s,m); a=max(a,m); }
      o=vec4(c*a,a); }`, "floor");
  const bed = GL.crowd(null, [4, 4, 4], 110), plant = GL.program(`${HEAD} layout(location=0) in vec4 place; layout(location=1) in vec4 more; layout(location=2) in vec4 tint; out vec2 k; flat out vec4 P; flat out vec4 M; flat out vec4 C; void main(){ vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)); float wide=.62+abs(more.x)*.9; k=vec2(c.x*wide,mix(-.10,1.28,c.y)); P=place; M=more; C=tint; vec2 at=place.xy+vec2(k.x,-k.y)*place.z; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} in vec2 k; flat in vec4 P; flat in vec4 M; flat in vec4 C; out vec4 o;
    vec2 stalk(vec2 p,float lean,float long_,float wob){ float t=clamp(p.y/long_,0.,1.); float x=lean*t*t*long_+wob*sin(t*5.-view.w*1.5+M.z*3.)*t*.045; return vec2(p.x-x,t); }
    void main(){ float lit=C.w, px=1.3/P.z; vec3 hue=C.rgb, c=vec3(0.); float a=0., glow=0., kind=M.y;
      if(kind<.5){ // a whip with beads of light
        for(int i=0;i<3;i++){ float f=float(i)-1., len=1.-.24*abs(f)-.10*fract(M.z*3.+f); vec2 s=stalk(k-vec2(f*.05,0.),M.x+f*.34,len,1.+f*.4); float d=length(vec2(s.x,k.y-clamp(k.y,0.,len)))-mix(.024,.010,s.y), bead=length(vec2(s.x,(fract(s.y*7.)-.5)/7.*len))-.021*step(.10,s.y), tip=length(vec2(s.x,k.y-len))-.048; float m=smoothstep(px,-px,d); c=mix(c,hue*(.16+.30*s.y)*(.35+lit)+.012,m); a=max(a,m); m=smoothstep(px,-px,min(bead,tip)); c=mix(c,(hue*1.5+.35)*(.25+1.35*lit),m); a=max(a,m); glow+=exp(-max(tip,0.)*13.)*.34+exp(-max(d,0.)*20.)*.09; } }
      else if(kind<1.5){ // a feather
        vec2 s=stalk(k,M.x,1.,1.); float stem=abs(s.x)-mix(.022,.007,s.y), w=.27*sin(clamp((s.y-.12)/.88,0.,1.)*3.14159)*(1.-.35*s.y); float u=s.y*19.-abs(s.x)*15., bar=(abs(fract(u)-.5)-.20)/19., leaf=max(bar,abs(s.x)-w); leaf=max(leaf,k.y-1.); float m=smoothstep(px,-px,leaf); vec3 e=mix(hue*.30,hue*1.25+.18,smoothstep(.2,1.,abs(s.x)/max(w,.01))); c=mix(c,e*(.20+1.15*lit),m); a=max(a,m); stem=max(stem,max(k.y-1.,-k.y)); m=smoothstep(px,-px,stem); c=mix(c,hue*.5*(.4+lit),m); a=max(a,m); glow+=exp(-max(abs(s.x)-w,0.)*15.)*.13*smoothstep(1.15,.75,k.y)*smoothstep(-.02,.2,k.y); }
      else { // a mouth full of soft arms
        float body=length((k-vec2(0.,.15))*vec2(1.,.82))-.15; for(int i=0;i<9;i++){ float f=(float(i)-4.)/4.; vec2 s=stalk(k-vec2(f*.115,.25),M.x*1.3+f*.95+.10*sin(view.w*1.3+float(i)*2.),.66-.16*f*f,1.6); float len=.66-.16*f*f, d=length(vec2(s.x,k.y-.25-clamp(k.y-.25,0.,len)))-mix(.034,.017,s.y), tip=length(vec2(s.x,k.y-.25-len))-.030; float m=smoothstep(px,-px,d); c=mix(c,mix(hue*.35,hue*1.15+.10,s.y)*(.22+1.05*lit)*(.72+.28*float(i%2)),m); a=max(a,m); m=smoothstep(px,-px,tip); c=mix(c,(hue+.55)*(.35+1.2*lit),m); a=max(a,m); glow+=exp(-max(tip,0.)*15.)*.10; } float m=smoothstep(px,-px,body); c=mix(c,hue*(.13+.35*lit)*(.6+.8*k.y*2.)*(.75+.25*sin(k.x*60.)),m); a=max(a,m); }
      float away=smoothstep(.62+abs(M.x)*.9,.25,abs(k.x-M.x*k.y*.6))*smoothstep(1.28,1.05,k.y)*smoothstep(-.10,.05,k.y); vec3 g=hue*glow*lit*away; o=vec4(c*a+g*(1.-a*.6),a); }`, "plants");
  // A letter in a bubble
  const post = GL.program(`${HEAD} uniform vec4 box; out vec2 k; out vec2 at; void main(){ k=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*2.4; at=box.xy+k*box.z; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} uniform sampler2D behind; uniform vec4 box; in vec2 k; in vec2 at; out vec4 o; void main(){ float r=length(k)*(1.+.02*sin(atan(k.y,k.x)*3.+view.w*4.)), px=1.4/box.z, cover=smoothstep(1.+px,1.-px,r); vec3 warm=vec3(1.,.70,.32), glow=warm*exp(-max(r-1.,0.)*3.2)*.30*smoothstep(2.4,1.6,length(k)); if(cover<=0.){ o=vec4(glow,0.); return; } float z=sqrt(max(0.,1.-r*r)), rim=pow(1.-z,2.); vec2 u=(at-k*box.z*(.3+z))/view.xy; vec3 c=texture(behind,vec2(u.x,1.-u.y)).rgb+warm*(.10+.50*rim);
      float a=.18*sin(view.w*1.7); vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*k; float e=length(max(abs(p)-vec2(.44,.29),0.))-.05; c=mix(c,vec3(1.,.93,.80)*(1.15-.25*p.y),smoothstep(px,-px,e)); float fold=abs(p.y+.32-(.44-abs(p.x))*.78)-.018; c=mix(c,vec3(.55,.30,.16),smoothstep(px,-px,max(fold,e+.03))*.9); c+=vec3(1.)*(smoothstep(.24,.08,length(k-vec2(-.42,-.52)))*.8+rim*.12); o=vec4(c*cover+glow*(1.-cover),cover); }`, "post");

  Sea.add("far", (b) => {
    if (!on() || !floor_.check()) return; const y = bottom - view.cam, lamp = new Float32Array(LIGHTS * 4), hue = new Float32Array(LIGHTS * 4); let n = 0; if (boatAt) { lamp.set([boatAt.x - boatAt.r * 0.35, y - tall * 0.17, 230, 1.5], 0); hue.set([1, 0.80, 0.50, 0], 0); n = 1; }
    const groups = new Map(); for (const p of plants) { const key = floor(p.x / 170), g = groups.get(key) || { x: 0, y: 0, l: 0, h: [0, 0, 0] }; g.x += p.x * p.lit; g.y += p.up * p.lit; g.l += p.lit; HUES[p.hue].forEach((v, i) => { g.h[i] += v * p.lit; }); groups.set(key, g); }
    for (const g of [...groups.values()].sort((p, q) => q.l - p.l).slice(0, LIGHTS - n)) { lamp.set([g.x / g.l, y - g.y / g.l, 130, min(1.1, g.l * 0.5)], n * 4); hue.set([...g.h.map((v) => v / g.l), 0], n * 4); n++; } GL.use(floor_, { ...b, box: [0, y - tall, view.w, tall], words: words ? [(words.l + words.r) / 2, y - (words.top + words.low) / 2, (words.r - words.l) / 2, (words.top - words.low) / 2] : [0, -9999, 0, 0], lamp, hue }); GL.blend("over"); GL.quad();
  });
  Sea.add("near", (b, behind) => {
    if (on() && plant.check()) { let n = 0; const y = bottom - view.cam; for (const p of plants) bed.data.set([p.x, y - p.up, p.h, 0, p.bend, p.kind, p.seed, 0, ...HUES[p.hue], p.lit], n++ * 12); GL.use(plant, b); GL.blend("over"); bed.draw(min(n, 110)); }
    if (message && post.check()) { const k = min(1, message.t * 3); GL.use(post, { ...b, behind, box: [message.x, message.y - view.cam, 40 * k, 0] }); GL.blend("over"); GL.quad(); }
  });
  function send() { if (view.still) return; const r = part.querySelector("form button[type=submit]").getBoundingClientRect(); message = { x: r.left + r.width / 2, y: r.top + scrollY - 10, v: 0, t: 0 }; wave = view.time; Life.burst(message.x, message.y, 12, 40); Sea.next(); }
  return { send, get plants() { return plants; } };
})();
