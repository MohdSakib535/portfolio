/* sonar.js
   The round screen beside the question. Every job, project and part of the page is a point on it. A
   question goes out as a ring, the points that know something light up, and the answer comes back. */
const Sonar = (() => {
  "use strict";
  const scope = document.getElementById("scope"); if (!GL || !Life || !scope) return null;
  const { $, node, entries, answer } = Page, { HEAD, TOOLS } = GL, { view, hand, clamp } = Sea, { min, max, sin, cos, exp, hypot, sqrt, PI } = Math, TAU = PI * 2, MOST = 24, HUE = { job: 0, project: 1, repo: 2, part: 3 };
  const spots = [...["About", "Education", "Stack", "What I can take on", "Contact"].map((name, i) => ({ name, kind: "part", el: [$("#about"), $(".school"), $("#stack"), $("#offers"), $("#contact")][i] })).filter((s) => s.el), ...entries.map((e) => ({ name: e.name, kind: e.kind, el: e.el }))].slice(0, MOST);
  spots.forEach((s, i) => { const a = i * 2.39996 + 0.7, r = 0.22 + 0.66 * sqrt((i + 0.35) / spots.length); s.x = cos(a) * r; s.y = sin(a) * r; s.r = r; s.a = (a % TAU + TAU) % TAU; s.now = 0; s.hit = 0; }); const data = new Float32Array(MOST * 4);
  let box = { x: 0, y: 0, r: 1 }, sent = null, clock = 0, labels = new Map(); Sea.sizes.push(() => { const b = scope.getBoundingClientRect(); box = { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, r: min(b.width, b.height) / 2 }; });

  function label(s, on) { let e = labels.get(s); if (on && !e) { e = node("span", { className: "echo", textContent: s.name }); e.style.left = `${clamp(50 + s.x * 44, 17, 83)}%`; e.style.top = `${50 + s.y * 44}%`; labels.set(s, e); scope.append(e); } if (!on && e) { e.remove(); labels.delete(s); } }
  const SPEED = 1.35;   // radii in a second
  function send(q, back) {
    const a = answer(q), known = new Set([a.from, ...(a.places || []).map((p) => p.name)]), hits = a.none ? [] : spots.filter((s) => known.has(s.name)); for (const s of spots) { label(s, false); s.hit = 0; } if (view.still || scope.offsetWidth < 40) { for (const s of hits.slice(0, 5)) { s.hit = 1; label(s, true); } Sea.next(); back(); return; }
    const best = hits.find((s) => s.name === a.from) || hits[0]; sent = { at: clock, hits, best, back, wait: best ? best.r * 2 / SPEED : 1.25 };
  }
  const on = () => box.r > 20 && box.y + box.r > view.cam - 60 && box.y - box.r < view.cam + view.h + 60, sweep = () => (clock * 0.9) % TAU;
  Sea.step((dt) => {
    clock += dt; if (sent) { const t = clock - sent.at; for (const s of sent.hits) if (!s.hit && t * SPEED > s.r) { s.hit = 1; if (labels.size < 5) label(s, true); } if (t > sent.wait && sent.back) { sent.back(); sent.back = null; } if (t > 2.6) sent = null; else Sea.next(); }
    if (!on()) return; const hx = (hand.x - box.x) / (box.r * 0.88), hy = (hand.y + view.cam - box.y) / (box.r * 0.88), near = hand.on && hypot(hx, hy) < 1 ? spots.reduce((b, s) => { const d = hypot(s.x - hx, s.y - hy); return d < b.d ? { s, d } : b; }, { d: 0.11 }).s : null; scope.style.cursor = near ? "pointer" : "";
    for (const [i, s] of spots.entries()) { const past = ((sweep() - s.a) % TAU + TAU) % TAU; s.now = max(0.10 + 0.90 * exp(-past * 0.85), s.hit * (0.85 + 0.15 * sin(clock * 9)), near === s ? 1 : 0); if (!s.hit) label(s, near === s); data.set([s.x, s.y, s.now + s.hit * 0.9, HUE[s.kind]], i * 4); }
  });
  scope.addEventListener("click", (e) => { const b = scope.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / (box.r * 0.88), y = (e.clientY - b.top - b.height / 2) / (box.r * 0.88), s = spots.reduce((m, p) => { const d = hypot(p.x - x, p.y - y); return d < m.d ? { p, d } : m; }, { d: 0.13 }).p; if (s) Site.go(s.el); });

  const glass = GL.program(`${HEAD} uniform vec4 box; out vec2 k; out vec2 at; void main(){ k=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*1.12; at=box.xy+k*box.z; gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} uniform vec4 box; uniform vec4 spot[${MOST}]; uniform vec4 ping; uniform vec4 echo; uniform float turn; uniform sampler2D behind; in vec2 k; in vec2 at; out vec4 o;
    const vec3 INK=vec3(.10,.95,.70); vec3 hue(float h){ return h<.5?vec3(1.,.62,.18):h<1.5?vec3(.16,1.,.74):h<2.5?vec3(.66,.42,1.):vec3(.30,.72,1.); }
    void main(){ float r=length(k), px=1.4/box.z, R=.88; vec2 p=k/R; float q=length(p), a=atan(p.y,p.x); vec3 c=vec3(0.); float cover=0.;
      if(q<1.){ cover=1.; float past=mod(turn-a,6.2831853), beam=exp(-past*1.35)*.34+exp(-past*22.)*.45; c=mix(vec3(.004,.030,.036),vec3(.002,.010,.020),q*q); c+=INK*beam*(.16+.26*(1.-q))*(.8+.4*grain(at*.5+view.w*30.));
        float line=0.; for(int i=1;i<5;i++) line+=smoothstep(px*1.5,0.,abs(q-float(i)*.25)); line+=.7*(smoothstep(px*1.3,0.,abs(p.x))+smoothstep(px*1.3,0.,abs(p.y))); float tick=abs(fract(a/6.2831853*72.)-.5); line+=smoothstep(.10,.03,.5-tick)*step(.945,q)*step(q,.985); c+=INK*line*.060;
        for(int i=0;i<${MOST};i++){ vec4 s=spot[i]; if(s.z<=0.) continue; float d=length(p-s.xy); vec3 h=hue(s.w); c+=h*s.z*(smoothstep(.024,.010,d)*1.1+exp(-d*24.)*.34); if(s.z>1.1) c+=h*smoothstep(px*2.,0.,abs(d-.055-.02*sin(view.w*6.)))*.5; }
        if(ping.z>0.){ float f=q-ping.x; c+=INK*(exp(-abs(f)*46.)*.95+exp(f*9.)*step(f,0.)*.16)*ping.z; } if(echo.z>0.){ float f=length(p-echo.xy)-echo.w; c+=vec3(1.,.80,.40)*exp(-abs(f)*52.)*.85*echo.z; }
        // the glass over it
        c+=vec3(.55,.85,.95)*smoothstep(.30,.0,length((p-vec2(-.40,-.62))*vec2(.62,1.7)))*.040+vec3(.3,.7,.8)*pow(q,14.)*.045; }
      float ring=abs(r-.94)-.055, rim=smoothstep(px,-px,ring); if(rim>0.){ float h=clamp((r-.94)/.055,-1.,1.), z=sqrt(max(0.,1.-h*h)); vec3 n=normalize(vec3(k/max(r,.001)*h,z*.8+.05)); float up=max(-n.y*.8+n.z*.3,0.); vec3 m=vec3(.055,.085,.13)*(.4+1.5*up)+vec3(.55,.85,1.)*pow(max(dot(n,normalize(vec3(-.35,-.75,.55))),0.),24.)*.9+INK*.09*smoothstep(-.2,-1.,h); float bolt=length(vec2((fract(a/6.2831853*12.+.5)-.5)*6.2831853/12.*r,r-.94)); m=mix(m,vec3(.02,.03,.05)+vec3(.35,.5,.6)*smoothstep(.018,.0,length(vec2((fract(a/6.2831853*12.+.5)-.5)*6.2831853/12.*r,r-.94)-vec2(-.006,-.006)))*.8,smoothstep(.024,.018,bolt)); c=mix(c,m,rim); cover=max(cover,rim); }
      vec3 aura=INK*exp(-max(r-1.,0.)*26.)*.035*(1.-cover)*smoothstep(1.12,1.0,r); if(q>=1.&&rim<1.&&r<.94) { c=mix(vec3(.004,.02,.026),c,rim); cover=1.; } o=vec4(c*cover+aura,cover); }`, "sonar");
  Sea.add("mid", (b, behind) => {
    if (!on() || !glass.check()) return; const t = sent ? clock - sent.at : 9, e = sent?.best, back = e ? t - e.r / SPEED : -1;
    GL.use(glass, { ...b, behind, box: [box.x, box.y - view.cam, box.r, 0], spot: data, turn: sweep() > PI ? sweep() - TAU : sweep(), ping: [t * SPEED, 0, sent ? clamp(1.6 - t * SPEED * 0.9, 0, 1) : 0, 0], echo: [e ? e.x : 0, e ? e.y : 0, e && back > 0 ? clamp(1.35 - back * SPEED / max(0.3, e.r) * 0.75, 0, 1) : 0, max(0, back) * SPEED] }); GL.blend("over"); GL.quad();
  });
  return { send, spots };
})();
