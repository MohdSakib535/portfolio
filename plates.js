/* plates.js
   Flat things that hang a little in front of the wall: labels, panels, buttons, the plates of the tools, and the wires
   that hold them. The things themselves are ordinary HTML. Here they get their shadows, three each, one for every lamp. */
const Plates = (() => {
  "use strict";
  if (!GL || !Light) return null;
  const { HEAD } = GL, { view } = Light, { max, min } = Math, MOST = 90, LINES = 160, all = [], wires = [];
  const quads = GL.crowd(null, [4, 4], new Float32Array(MOST * 8), true), lines = GL.crowd(null, [4, 4], new Float32Array(LINES * 8), true);
  // place: middle and half of the size. more: how round the corners are, how far from the wall, how strong the shadow is
  const flat = GL.program(`${HEAD} layout(location=0) in vec4 place; layout(location=1) in vec4 more; uniform float which; out vec2 q; flat out vec4 S; flat out float A;
    void main(){ vec3 l=lamp[int(which)].xyz; float k=l.z/max(l.z-more.y,1.), soft=1.5+more.y*.035; vec2 c=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*(place.zw+soft*2.), p=place.xy-vec2(0.,view.z)+c; q=c; S=vec4(place.zw,more.x,soft); A=more.z; p=l.xy+(p-l.xy)*k; gl_Position=vec4(p/view.xy*2.-1.,0.,1.); gl_Position.y*=-1.; }`, `${HEAD} in vec2 q; flat in vec4 S; flat in float A; out vec4 o; void main(){ vec2 d=abs(q)-S.xy+S.z; float r=length(max(d,0.))+min(max(d.x,d.y),0.)-S.z; o=vec4(vec3(A*smoothstep(S.w,-S.w,r)),1.); }`, "plates");
  // A wire from one point to another. ends: x, y, x, y. more: how far both ends are from the wall, how thick
  const WIRE = `layout(location=0) in vec4 ends; layout(location=1) in vec4 more; vec3 at_(float s){ return vec3(mix(ends.xy,ends.zw,s)-vec2(0.,view.z),mix(more.x,more.y,s)); }`;
  const wire = GL.program(`${HEAD} ${WIRE} out float e; flat out vec3 C; void main(){ vec3 p=at_(float(gl_VertexID>>1)); vec2 d=normalize(ends.zw-ends.xy+1e-4), n=vec2(-d.y,d.x); e=float(gl_VertexID&1)*2.-1.; p.xy+=n*e*(more.z+1.); C=vec3(more.w); e*=more.z+1.; gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`, `${HEAD} in float e; flat in vec3 C; out vec4 o; void main(){ float a=smoothstep(1.4,.3,abs(e)); o=vec4(mix(vec3(.13,.06,.15),vec3(.95,.85,.78),C.x)*a,a); }`, "wires");
  const thin = GL.program(`${HEAD} ${WIRE} uniform float which; out float e; void main(){ vec3 p=at_(float(gl_VertexID>>1)), l=lamp[int(which)].xyz; float k=l.z/max(l.z-p.z,1.); vec2 d=normalize(ends.zw-ends.xy+1e-4), n=vec2(-d.y,d.x); p.xy=l.xy+(p.xy-l.xy)*k; e=float(gl_VertexID&1)*2.-1.; p.xy+=n*e*2.4; gl_Position=vec4(p.xy/view.xy*2.-1.,0.,1.); gl_Position.y*=-1.; }`, `${HEAD} in float e; out vec4 o; void main(){ o=vec4(vec3(.62*smoothstep(1.,.2,abs(e))),1.); }`, "thin");

  // Only what lies in this part of the page
  let shown = 0, strung = 0, last = null; function gather(from, to, both) {
    const seen = (y, h) => y + h > from && y - h < to; shown = strung = 0; if (both) for (const p of all) if (p.a > 0.01 && shown < MOST && seen(p.y, p.h)) quads.data.set([p.x, p.y, p.w / 2, p.h / 2, min(p.r, p.h / 2, p.w / 2), p.z, p.a, 0], shown++ * 8);
    for (const w of wires) if (w.a !== 0 && strung < LINES && seen((w.y0 + w.y1) / 2, Math.abs(w.y1 - w.y0) / 2)) lines.data.set([w.x0, w.y0, w.x1, w.y1, w.z0, w.z1, w.thick, w.tone], strung++ * 8);
  }
  Light.cast((b, i) => {
    if (b !== last) { last = b; gather(max(b.halt.from, view.cam) - 60, min(b.halt.to, view.cam + view.h) + 60, true); }
    if (shown && flat.check()) { GL.use(flat, { ...b, which: i }); quads.draw(shown); } if (strung && thin.check()) { GL.use(thin, { ...b, which: i }); lines.draw(strung); }
  });
  Light.add("front", (b) => { gather(view.cam - 60, view.cam + view.h + 60, false); if (strung && wire.check()) { GL.use(wire, b); lines.draw(strung); } });

  const plate = (o) => { const p = { x: 0, y: 0, w: 0, h: 0, r: 20, z: 26, a: 1, ...o }; all.push(p); return p; }, string = (o) => { const w = { x0: 0, y0: 0, x1: 0, y1: 0, z0: 60, z1: 60, thick: 0.7, tone: 0, a: 1, ...o }; wires.push(w); return w; };
  // Something of the page that stays where it is
  const fixed = []; function of(el, z = 26, more = {}) { const p = plate({ z, el, ...more }); fixed.push(p); return p; }
  Light.sizes.push(() => { for (const p of fixed) { const r = p.el.getBoundingClientRect(); p.x = r.left + r.width / 2; p.y = r.top + scrollY + r.height / 2; p.w = r.width; p.h = r.height; p.a = r.width && getComputedStyle(p.el).position !== "fixed" ? 1 : 0; p.r = parseFloat(getComputedStyle(p.el).borderTopLeftRadius) || 0; } });
  for (const [sel, z] of [[".first .button", 20], [".shadow", 24], [".repos .card", 34], [".used", 30], [".offers li", 14], [".write :is(input, textarea, select)", 12]]) for (const el of document.querySelectorAll(sel)) of(el, z);
  return { plate, string, of };
})();
