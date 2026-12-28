/* moth.js
   Where there are lamps there is a moth. Now and then it comes and flies round them, close to the light, so its shadow on
   the wall is much larger than itself. Whoever catches it gets to read the first line ever written about a bug. */
const Moth = (() => {
  "use strict";
  if (!GL || !Light) return null;
  const { HEAD, TOOLS } = GL, { view, lamps, clamp } = Light, { sin, cos, hypot, exp, min, max } = Math, main = document.querySelector("main");
  // Two wings and a body, three flat pieces. The wings turn round the body
  const PLACE = `
    uniform vec4 at; uniform vec3 way; uniform float flap; out vec2 q; flat out int K;   // where it is and how large, where it flies to, how far the wings are up
    vec3 put(){ int c=gl_VertexID, i=gl_InstanceID; vec2 s=vec2(float(c&1),float(c>>1)); vec3 h=normalize(way), r=normalize(cross(h,vec3(.12,.2,1.))), u=cross(r,h); K=i; if(i==2){ q=(s*2.-1.)*vec2(.30,.86); return at.xyz+(r*q.x-h*q.y+u*.06)*at.w; } float side=i==0?-1.:1.; q=vec2(s.x*1.08,s.y*2.-1.); return at.xyz+(r*side*q.x*cos(flap)+u*q.x*sin(flap)-h*q.y)*at.w; }`;
  const SHAPE = `
    in vec2 q; flat in int K; mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float shape(){ if(K==2){ float b=length(q/vec2(.13,.52))-1.; vec2 f=vec2(abs(q.x)-.05,q.y+.46); float l=abs(f.x-.28*pow(max(-f.y,0.)/.36,1.6)*.7)-.014; return min(b*.13,f.y<0.&&f.y>-.36?l:1.); } return min(length(rot(.42)*(q-vec2(.50,-.30))/vec2(.57,.31))-1.,length(rot(-.55)*(q-vec2(.36,.34))/vec2(.42,.29))-1.)*.3; }`;
  const body = GL.program(`${HEAD} ${PLACE} out vec3 P; void main(){ vec3 p=put(); P=p; vec3 s=seen(p); gl_Position=spot(s.xy,p.z); }`, `${HEAD} ${TOOLS} ${SHAPE} in vec3 P; out vec4 o;
    void main(){ float d=shape(), w=fwidth(d)+.004, a=smoothstep(w,-w,d); if(a<.02) discard; vec3 n=normalize(cross(dFdx(P),dFdy(P))+1e-5), c=vec3(.50,.35,.22), s=dim(P.y)*1.8; if(K<2){ float r=length(q-vec2(0.,.05)); c=mix(c,vec3(.16,.08,.06),.85*smoothstep(.07,.01,abs(r-.70+.03*sin(q.y*21.)))); c=mix(c,vec3(.72,.55,.36),.7*smoothstep(.06,.01,abs(r-.86+.03*sin(q.y*21.)))); c=mix(c,vec3(.07,.03,.05),smoothstep(.14,.09,length(q-vec2(.52,-.32)))); c=mix(c,vec3(.95,.70,.34),smoothstep(.07,.04,length(q-vec2(.52,-.32)))); c*=.72+.4*smoothstep(.0,.5,q.x); } else c=vec3(.26,.15,.10);
      for(int i=0;i<3;i++){ vec3 l=lamp[i].xyz-P; float e=length(l); s+=gel[i].rgb*lamp[i].w*min(15000./(e*e),.85)*(.35+.65*abs(dot(n,l/e))); } o=vec4(film(c*s)*a,a); }`, "moth");
  const cast = GL.program(`${HEAD} ${PLACE} uniform float which; flat out float A; void main(){ vec3 p=put(), l=lamp[int(which)].xyz; float g=l.z-p.z, k=l.z/max(g,1.); A=smoothstep(8.,60.,l.z-at.z)*.86; gl_Position=vec4((l.xy+(p.xy-l.xy)*k)/view.xy*2.-1.,g<8.?2.:0.,1.); gl_Position.y*=-1.; }`, `${HEAD} ${SHAPE} flat in float A; out vec4 o; void main(){ float d=shape(), w=fwidth(d)*2.+.02; o=vec4(vec3(A*smoothstep(w,-w,d)),1.); }`, "moth's shadow");

  // It comes from outside, stays for a while and goes away again. here: 0 far away, 1 at the lamps
  let here = 0, wish = 0, wait = 7, a = 0, t = 0, fear = 0, x = 0, y = 0, z = 0, size = 0, spot = null; const way = [0, 1, 0.1], card = document.createElement("p"); card.className = "bug"; card.setAttribute("role", "status"); card.innerHTML = ""; main.append(card); let read = 0;
  const flying = () => here > 0.002 && spot?.base && !view.still;
  Light.step((dt) => {
    if (read > 0 && (read -= dt) <= 0) card.classList.remove("is-in"); if (view.still) { here = wish = 0; return; }
    const h = Light.at, home = !!h?.grab && h.glow > 0.9 && lamps.some((l) => l.on) && (h === spot || here < 0.01); if (home) spot = h; if (!home) wish = 0; else if ((wait -= dt) <= 0) { wish = wish ? 0 : 1; wait = wish ? 15 : 24 + Math.random() * 16; }
    here += ((wish ? 1 : 0) - here) * (1 - exp(-dt * (home ? 1.1 : 6))); if (here < 0.002) return; const now = spot.now; t += dt; fear *= exp(-dt * 1.2); a += dt * (2.3 + 0.9 * sin(t * 0.7) + fear * 5);
    // round and round, but never the same way twice. Between the lamps and the wall most of the time, for there it has a shadow
    const s = view.w < 760 ? 0.62 : 1, r = s * (108 + 30 * sin(t * 1.13) + fear * 150), far = (1 - here) ** 1.5, nx = now.x + cos(a) * r * 1.12 + sin(t * 9.1) * 9 * s + far * view.w * 0.7, ny = now.y - 12 + sin(a * 1.31 + 0.5) * r * 0.74 + sin(t * 11.7) * 10 * s - far * 420, nz = now.z - 74 * s + sin(a * 0.9 + 0.9) * r * 0.62 + sin(t * 7.3) * 8;
    if (x) { const k = 1 - exp(-dt * 9), l = hypot(nx - x, ny - y, nz - z) || 1; way[0] += ((nx - x) / l - way[0]) * k; way[1] += ((ny - y) / l - way[1]) * k; way[2] += ((nz - z) / l * 0.6 - way[2]) * k; } [x, y, z] = [nx, ny, nz]; size = (view.w < 760 ? 17 : 25) * (0.9 + 0.1 * here);
  });
  const set = (b) => ({ ...b, at: [x, y - view.cam, z, size], way, flap: 0.18 + 0.98 * sin(t * 44) });
  Light.cast((b, i) => { if (b.halt === spot && flying() && cast.check()) { GL.use(cast, { ...set(b), which: i }); GL.quads(3); } }); const draw = (b) => { if (body.check()) { GL.blend("over"); GL.use(body, set(b)); GL.quads(3); } };
  Light.add("air", () => { if (flying() && z <= spot.now.z) { draw(spot.base); GL.blend(null); } }); Light.add("front", () => { if (flying() && z > spot.now.z) draw(spot.base); });

  addEventListener("pointerdown", (e) => {
    if (e.button || !flying() || here < 0.6) return; const p = Light.place({ x, y, z }); if (hypot(p.x - e.clientX, p.y - e.clientY) > (e.pointerType === "mouse" ? 34 : 44)) return; e.stopPropagation(); if (e.pointerType === "mouse") e.preventDefault();
    card.replaceChildren(Object.assign(document.createElement("b"), { textContent: "“First actual case of bug being found.”" }), " Logbook of the Harvard Mark II, 9 September 1947. It was a moth, too."); const w = min(300, view.w - 40); card.style.width = `${w}px`; card.style.left = `${clamp(p.x - w * 0.5, 20, view.w - w - 20)}px`; card.style.top = `${clamp(p.y, 90, view.tall - 250) + scrollY + 40}px`; card.classList.add("is-in"); read = 9; fear = 1; wish = 0; wait = 30;
  }, { capture: true });
  return { come() { wish = 1; wait = 15; }, get at() { return { x, y, z, here, on: Light.place({ x, y, z }) }; } };
})();
