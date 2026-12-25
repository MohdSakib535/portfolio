/* rope.js
   The line beside the jobs. A buoy holds its upper end, an anchor the lower one. It has a knot for every
   month and a lamp for every job, which goes on when the reader gets there. All of it is counted from the
   dates in index.html. */
const Rope = (() => {
  "use strict";
  if (!GL || !Life) return null;
  const { $, jobs } = Page, list = document.getElementById("joblist"); if (!list || !jobs.length) return null;
  const { HEAD, TOOLS } = GL, { FOG } = Life, { view, hand, clamp } = Sea, { min, max, abs, sin, floor, sign } = Math;
  const N = 128, off = new Float32Array(N + 1), pace = new Float32Array(N + 1), LAMPS = 6; let x0 = 0, top = 0, end = 1, R = 5.6, knots = [], lamps = [], seen = false, paint = null;

  for (const j of jobs) if (j.months) j.el.style.setProperty("--months", j.months);   // a longer time is a longer piece of rope
  Sea.sizes.push(() => {
    const box = list.getBoundingClientRect(), room = parseFloat(getComputedStyle(list.firstElementChild).paddingLeft) || 0, last = $(".school")?.getBoundingClientRect(), s = getComputedStyle(document.documentElement); x0 = box.left + min(room * 0.36, 82); R = room < 100 ? 3.7 : 6;
    top = box.top + scrollY + (room < 100 ? -8 : 0); end = (last ? last.top + last.height * 0.5 : box.bottom) + scrollY + R * 3; paint = new Float32Array(["--rope-1", "--rope-2", "--lamp"].flatMap((c) => [...Sea.rgb(s.getPropertyValue(c)), 1]));
    lamps = jobs.map((j, i) => { const h = $("h2, h3", j.el).getBoundingClientRect(); return { y: h.top + scrollY + h.height / 2, on: lamps[i]?.on || 0, lit: lamps[i]?.lit || 0 }; });
    knots = jobs.flatMap((j, i) => { const n = j.months || 0, a = lamps[i].y + R * 6, b = (lamps[i + 1]?.y ?? end - R * 13) - R * 6; return Array.from({ length: n }, (_, k) => ({ y: a + (b - a) * (k + 0.5) / n, job: i })); });
  });
  const at = (y) => { const p = clamp((y - top) / (end - top), 0, 1) * N, i = min(N - 1, floor(p)), k = p - i, a = off[max(0, i - 1)], b = off[i], c = off[i + 1], d = off[min(N, i + 2)]; return x0 + b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))); };

  /* ---------- it swings: every piece is pulled by the two next to it ---------- */

  Sea.step((dt) => {
    seen = top < view.cam + view.h + 260 && end > view.cam - 260; if (!seen) return;
    for (const l of lamps) { const go = l.y - view.cam - view.top < view.tall * 0.74; if (go && !l.on) l.lit = view.still ? 9 : 0; l.on = go ? 1 : 0; l.lit = go ? l.lit + dt : 0; l.glow = go ? min(1, l.lit * 1.6) * (l.lit > 0.1 && l.lit < 0.17 || l.lit > 0.27 && l.lit < 0.31 ? 0.15 : 1) : max(0, (l.glow || 0) - dt * 3); }
    if (view.still) { off.fill(0); pace.fill(0); return; }
    const t = view.time, L = (end - top) / N, steps = 3, h = dt / steps, c = min((760 / L) ** 2, 0.5 / (h * h || 1)), hy = hand.y + view.cam;
    for (let s = 0; s < steps; s++) { for (let i = 1; i < N; i++) { const y = top + i * L; let a = c * (off[i - 1] - 2 * off[i] + off[i + 1]) - off[i] * 4 - pace[i] * 1.5 + 62 * sin(y * 0.0021 + t * 0.6) + 34 * sin(y * 0.0052 - t * 0.93); if (hand.on && abs(y - hy) < 60) { const dx = x0 + off[i] - hand.x, near = 44 - abs(dx); if (near > 0) a += (sign(dx || 1) * near * 95 + hand.vx * 130) * (1 - abs(y - hy) / 60); } pace[i] += a * h; } for (let i = 1; i < N; i++) off[i] = clamp(off[i] + pace[i] * h, -70, 70); }
    off[0] = 7 * sin(t * 0.7);
  });

  /* ---------- how it looks ---------- */

  const LIGHT = `uniform vec4 lamp[${LAMPS}]; uniform vec4 paint[3]; vec3 lamps(vec2 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${LAMPS};i++){ vec3 l=vec3(lamp[i].xy-p,26.); float d=length(l); s+=paint[2].rgb*lamp[i].z*(.30+.70*max(dot(n,l/d),0.))*exp(-d/170.)*(62./(d+34.)); } return s; }
    vec3 lit(vec3 c,vec3 n,vec2 p,float gloss){ float up=.5-.5*n.y; return c*(murk(p.y)*(1.2+2.2*up)+vec3(.050,.075,.095)*(.35+up)+lamps(p,n))+pow(max(n.z*.62-n.y*.72,0.),26.)*gloss*(murk(p.y)*3.+vec3(.10,.13,.16)); }`;
  const cord = GL.crowd(null, [4, 4, 2], 240), cordShader = GL.program(`${HEAD} layout(location=0) in vec4 ends; layout(location=1) in vec4 out_; layout(location=2) in vec2 run; uniform float thick; out vec2 k; out vec2 at; out vec2 side;
    void main(){ float a=float(gl_VertexID&1), b=float(gl_VertexID>>1)*2.-1.; side=mix(out_.xy,out_.zw,a); at=mix(ends.xy,ends.zw,a)+side*b*(thick+1.); k=vec2(mix(run.x,run.y,a),b*(thick+1.)/thick); gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} ${FOG} ${LIGHT} uniform float thick; in vec2 k; in vec2 at; in vec2 side; out vec4 o;
    void main(){ float v=clamp(k.y,-1.,1.), z=sqrt(max(.0,1.-v*v)), round_=asin(v)/3.14159, s=k.x/(thick*3.4); vec2 w=vec2(s+round_*1.5,s-round_*1.5)*2.; vec2 c=abs(fract(w)-.5)*2.; float weave=smoothstep(.0,.55,1.-max(c.x,c.y)), hue=step(.5,fract(w.x*.5))*step(.5,fract(w.y*.5));
      vec3 n=normalize(vec3(side*v,z)); vec3 col=mix(paint[0].rgb,paint[1].rgb,hue)*(.55+.45*weave); o=vec4(lit(col,n,at,.25),1.)*smoothstep(1.+1./thick,1.-.2/thick,abs(k.y)); }`, "rope");
  // Knots, lamps, the buoy and the anchor
  const things = GL.crowd(null, [4, 2], 80), thingShader = GL.program(`${HEAD} layout(location=0) in vec4 place; layout(location=1) in vec2 more; out vec2 k; out vec2 at; flat out vec4 K; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; k=c*(more.x>2.5?1.12:1.34); K=vec4(more,place.zw); float a=place.w; at=place.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*k*place.z; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} ${FOG} ${LIGHT} uniform sampler2D behind; in vec2 k; in vec2 at; flat in vec4 K; out vec4 o;
    float seg(vec2 p,vec2 a,vec2 b){ vec2 u=p-a, v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)); }
    float iron(vec2 p){ p.x=abs(p.x); float d=abs(length(p-vec2(0.,-.80))-.135)-.045; d=min(d,seg(p,vec2(0.,-.66),vec2(0.,.74))-.062); d=min(d,seg(p,vec2(0.,-.46),vec2(.33,-.46))-.050); vec2 q=p-vec2(0.,.10); float a=atan(q.x,q.y), b=min(a,1.16); d=min(d,length(q-vec2(sin(b),cos(b))*.70)-mix(.080,.050,b/1.16)); vec2 t=q-vec2(sin(1.16),cos(1.16))*.70; float c=cos(.62), s=sin(.62); t=mat2(c,s,-s,c)*t; d=min(d,max(abs(t.x)+t.y*.55-.115,-t.y-.17)); return d; }
    void main(){ float px=1.4/K.z, r=length(k); vec3 n=vec3(k,sqrt(max(0.,1.-r*r))), c; float on=K.y;
      if(K.x<.5){ // a knot
        vec2 q=k*vec2(1.,1.16); r=length(q); if(r>1.+px) discard; n=vec3(q,sqrt(max(0.,1.-r*r))); float turn=q.y*2.3+q.x*1.15+.35*sin(q.x*3.), f=fract(turn+.25)-.5, g=smoothstep(.50,.20,abs(f)); n=normalize(n+vec3(.30,.55,0.)*f*1.5); vec3 col=mix(paint[0].rgb,paint[1].rgb,step(.0,sin(turn*3.14159+.8))*.86)*(.35+.65*g); o=vec4(lit(col,n,at,.35)+paint[2].rgb*on*.05,1.)*smoothstep(1.+px,1.-px,r); return; }
      if(K.x<1.5){ // a lamp of glass
        vec2 e=abs(vec2(k.x,abs(k.y)-1.04))-vec2(.27-.05*step(1.1,abs(k.y)),.14); float cap=length(max(e,0.))+min(max(e.x,e.y),0.)-.045, ball=smoothstep(1.+px,1.-px,r), metal=smoothstep(px,-px,cap); if(max(ball,metal)<=0.) discard; float rim=pow(1.-n.z,2.4); vec2 u=(at-k*K.z*(.7+n.z))/view.xy; vec3 glass=texture(behind,vec2(u.x,1.-u.y)).rgb*1.15+rim*(murk(at.y)*2.6+vec3(.07,.12,.14));
        float beat=.93+.07*sin(view.w*2.3+at.y*.01); vec3 fire=paint[2].rgb*(.95+2.4*exp(-r*r*3.2)+.5*rim)*beat; c=mix(glass,fire,on*.96)+vec3(1.)*(smoothstep(.22,.06,length(k-vec2(-.42,-.46)))*.8+smoothstep(.09,.0,abs(r-.80))*smoothstep(.55,1.,dot(k/max(r,.01),vec2(.62,.78)))*.35)*(.45+.55*on); float a=ball*mix(.62+.38*rim,1.,on); vec3 N=normalize(vec3(k.x/.32,-.25,sqrt(max(.04,1.-k.x*k.x/.10)))); vec3 m=lit(vec3(.62,.68,.72),N,at,.9)*(.72+.28*step(.5,fract(k.y*9.)));
        o=mix(vec4(c,1.)*a,vec4(m,1.),metal); return; }
      if(K.x<2.5){ // the buoy
        float eye=abs(length(k-vec2(0.,-1.13))-.13)-.045; float ball=smoothstep(1.+px,1.-px,r), hook=smoothstep(px,-px,eye)*(1.-ball); if(max(ball,hook)<=0.) discard; float belt=smoothstep(.02+px,.02-px,abs(k.y+.05*n.z)-.24); c=mix(paint[0].rgb,paint[1].rgb,belt); c*=.82+.18*smoothstep(.0,.03,abs(abs(k.y+.05*n.z)-.24)); o=vec4(lit(c,n,at,1.5)*1.7,1.)*ball+vec4(lit(vec3(.6),vec3(0.,-.5,.8),at,.5),1.)*hook; return; }
      // the anchor
      vec2 h=vec2(.02,0.); float d=iron(k); if(d>px) discard; float up=clamp(-d/.060,0.,1.), z=sqrt(1.-(1.-up)*(1.-up)); vec2 g=vec2(iron(k+h.xy)-iron(k-h.xy),iron(k+h.yx)-iron(k-h.yx)); n=normalize(vec3(g/max(length(g),1e-4)*(1.-up),z+.05)); float rust=cloud(k*7.+3.); c=mix(vec3(.56,.62,.68),vec3(.75,.36,.20),smoothstep(.45,.72,rust)*.55); o=vec4(lit(c,n,at,1.1)*1.5,1.)*smoothstep(px,-px,d); }`, "lamps");
  const halo = GL.crowd(null, [4], LAMPS), haloShader = GL.program(`${HEAD} layout(location=0) in vec4 place; out vec2 k; flat out float on; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; k=c; on=place.w; vec2 p=place.xy+c*place.z; gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} uniform vec4 paint[3]; in vec2 k; flat in float on; out vec4 o; void main(){ float r=length(k), edge=smoothstep(1.,.35,r); if(edge<=0.) discard; float dust=.78+.44*grain(k*9.+view.w*.12); o=vec4(paint[2].rgb*(exp(-r*9.)*.62+exp(-r*3.1)*.135*dust)*on*edge,0.); }`, "halo");

  Sea.add("mid", (b, behind) => {
    if (!seen || !paint || !cordShader.check() || !thingShader.check() || !haloShader.check()) return; const { cam, h } = view, light = new Float32Array(LAMPS * 4), close = lamps.filter((l) => l.y > cam - 320 && l.y < cam + h + 320).slice(0, LAMPS), set = { ...b, lamp: light, paint, thick: R, behind }; let n = 0;
    for (const [i, l] of close.entries()) { const x = at(l.y), y = l.y - cam; light.set([x, y, l.glow, 0], i * 4); if (l.glow > 0.01) halo.data.set([x, y, R * 52, l.glow], n++ * 4); } GL.use(haloShader, set); GL.blend("over"); halo.draw(n); n = 0;
    const from = max(top, cam - 30), to = min(end, cam + h + 30), STEP = 9; let ya = from, xa = at(ya), slope = (at(ya + 4) - at(ya - 4)) / 8, na = [1 / Math.hypot(1, slope), -slope / Math.hypot(1, slope)];
    while (ya < to && n < 238) { const yb = min(to, ya + STEP), xb = at(yb), s = (at(yb + 4) - at(yb - 4)) / 8, l = Math.hypot(1, s), nb = [1 / l, -s / l]; cord.data.set([xa, ya - cam, xb, yb - cam, ...na, ...nb, ya - top, yb - top], n++ * 10); ya = yb; xa = xb; na = nb; } GL.use(cordShader, set); GL.blend("over"); cord.draw(n); n = 0;
    const tilt = (y) => -(at(y + 6) - at(y - 6)) / 12; for (const k of knots) if (k.y > cam - 20 && k.y < cam + h + 20 && n < 60) things.data.set([at(k.y), k.y - cam, R * 1.95, tilt(k.y), 0, lamps[k.job].glow || 0], n++ * 6);
    if (end > cam - 120 && end < cam + h + 160) things.data.set([at(end), end - cam + R * 7.6, R * 9.4, off[N - 6] * 0.012, 3, 0], n++ * 6); if (top > cam - 120 && top < cam + h + 60) things.data.set([at(top), top - cam - R * 4, R * 5.2, 0.12 * sin(view.time * 0.8), 2, 0], n++ * 6);
    for (const l of close) things.data.set([at(l.y), l.y - cam, R * 4.4, tilt(l.y), 1, l.glow || 0], n++ * 6); GL.use(thingShader, set); things.draw(n);
  });
  return { get lamps() { return lamps; }, get knots() { return knots; }, };
})();
