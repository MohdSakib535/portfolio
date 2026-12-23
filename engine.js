/* engine.js
   A small WebGL2 renderer written for this page. It knows how to draw rounded
   boxes by the thousand, rooms with soft shadows, glass walls with offices
   behind them, a sky, and bloom. building.js decides what stands where and
   index.js decides where the camera is. No libraries. */
const Engine = (() => {
  "use strict";

  const ROOM = { w: 14, d: 35 / 3, h: 6.2, n: 8 };          // one floor of the tower
  const CELL = { w: 7 / 3, h: 3.1 };                         // one window
  const GRID = { cols: 78, rows: 16, x0: -133 };             // every window in the word, left to right
  const KIND = { matte: 0, floor: 1, screen: 2, rack: 3, city: 4, leaf: 5, metal: 6, ground: 7, glass: 10, decal: 11, blob: 12, beam: 13 };

  /* ---------- small maths ---------- */

  const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const colours = new Map();
  function rgb(hex) {
    let c = colours.get(hex);
    if (!c) colours.set(hex, (c = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)))));
    return c;
  }
  function multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function invert(m) {
    const o = new Float32Array(16), a = Array.from(m);
    const s = [a[0] * a[5] - a[4] * a[1], a[0] * a[6] - a[4] * a[2], a[0] * a[7] - a[4] * a[3], a[1] * a[6] - a[5] * a[2], a[1] * a[7] - a[5] * a[3], a[2] * a[7] - a[6] * a[3]];
    const c = [a[8] * a[13] - a[12] * a[9], a[8] * a[14] - a[12] * a[10], a[8] * a[15] - a[12] * a[11], a[9] * a[14] - a[13] * a[10], a[9] * a[15] - a[13] * a[11], a[10] * a[15] - a[14] * a[11]];
    const d = 1 / (s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0]);
    o[0] = (a[5] * c[5] - a[6] * c[4] + a[7] * c[3]) * d; o[1] = (-a[1] * c[5] + a[2] * c[4] - a[3] * c[3]) * d; o[2] = (a[13] * s[5] - a[14] * s[4] + a[15] * s[3]) * d; o[3] = (-a[9] * s[5] + a[10] * s[4] - a[11] * s[3]) * d;
    o[4] = (-a[4] * c[5] + a[6] * c[2] - a[7] * c[1]) * d; o[5] = (a[0] * c[5] - a[2] * c[2] + a[3] * c[1]) * d; o[6] = (-a[12] * s[5] + a[14] * s[2] - a[15] * s[1]) * d; o[7] = (a[8] * s[5] - a[10] * s[2] + a[11] * s[1]) * d;
    o[8] = (a[4] * c[4] - a[5] * c[2] + a[7] * c[0]) * d; o[9] = (-a[0] * c[4] + a[1] * c[2] - a[3] * c[0]) * d; o[10] = (a[12] * s[4] - a[13] * s[2] + a[15] * s[0]) * d; o[11] = (-a[8] * s[4] + a[9] * s[2] - a[11] * s[0]) * d;
    o[12] = (-a[4] * c[3] + a[5] * c[1] - a[6] * c[0]) * d; o[13] = (a[0] * c[3] - a[1] * c[1] + a[2] * c[0]) * d; o[14] = (-a[12] * s[3] + a[13] * s[1] - a[14] * s[0]) * d; o[15] = (a[8] * s[3] - a[9] * s[1] + a[10] * s[0]) * d;
    return o;
  }

  /* cam: { x, y, z, az, el, dist, fov, sx, sy } — orbit around a point; sx/sy slide
     the picture sideways without changing the perspective, to leave room for text. */
  function camera(cam, aspect) {
    const ce = Math.cos(cam.el), se = Math.sin(cam.el), sa = Math.sin(cam.az), ca = Math.cos(cam.az);
    const back = [sa * ce, se, ca * ce], right = [ca, 0, -sa], up = [-sa * se, ce, -ca * se];
    const eye = [cam.x + back[0] * cam.dist, cam.y + back[1] * cam.dist, cam.z + back[2] * cam.dist];
    const dot = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
    const view = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1];
    const f = 1 / Math.tan(cam.fov / 2), near = Math.max(0.5, cam.dist * 0.08), far = cam.dist + 1500;
    const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, -cam.sx, -cam.sy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const vp = multiply(proj, view);
    return { vp, ivp: invert(vp), eye, right, up, back, f, aspect };
  }

  /* ---------- shaders ---------- */

  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define C(r,g,b) pow(vec3(r,g,b)/255., vec3(2.2))
const float FH = 6.2, HW = 7., HD = 5.83333;
layout(std140) uniform Frame {
  mat4 vp; mat4 ivp;
  vec4 eye;        // xyz, time
  vec4 sun;        // direction to the light, 0 night .. 1 day
  vec4 opt;        // how far apart the letters are, where the haze starts, pixel width, pixel height
  vec4 floorL[8];  // light of each floor, how far its glass is open
  vec4 glowP[8];   // small lights: xyz, reach
  vec4 glowC[8];
};
float h11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h12(i), h12(i + vec2(1,0)), f.x), mix(h12(i + vec2(0,1)), h12(i + vec2(1,1)), f.x), f.y); }
vec3 sky(vec3 d){
  float h = d.y, day = sun.w;
  float west = clamp(dot(normalize(d.xz + 1e-4), normalize(vec2(-.62, -.78)))*.5 + .5, 0., 1.);
  vec3 n = mix(C(40.,92.,158.), C(12.,42.,106.), smoothstep(-.02, .15, h));
  n = mix(n, C(4.,10.,34.), smoothstep(.04, .46, h));
  n = mix(n, C(128.,176.,214.), .5*exp(-max(h, 0.)*15.)*west*west); n = mix(n, C(255.,176.,110.), .8*exp(-max(h + .004, 0.)*46.)*west*west);
  vec3 l = mix(C(232.,241.,253.), C(150.,196.,255.), smoothstep(0., .3, h));
  l = mix(l, C(74.,138.,246.), smoothstep(.16, .85, h));
  l += C(255.,240.,214.)*.35*pow(max(dot(d, sun.xyz), 0.), 24.);
  return mix(n, l, day);
}
vec3 haze(vec3 c, vec3 p, float k){
  float r = length(p - eye.xyz), a = 1. - exp(-max(r - opt.y*(k > .004 ? .55 : 1.), 0.)*k);
  return mix(c, mix(C(26.,52.,112.), C(212.,228.,250.), sun.w), clamp(a, 0., 1.));
}
vec3 outdoors(vec3 n){
  float day = sun.w, u = n.y*.5 + .5;
  vec3 amb = mix(mix(C(15.,20.,42.), C(58.,82.,134.), u), mix(C(138.,154.,186.), C(196.,216.,250.), u)*.7, day);
  float nl = max(dot(n, sun.xyz), 0.);
  return amb + mix(C(255.,160.,110.)*.12, C(255.,240.,216.)*1.15, day)*nl;
}
`;

  const BOX_VS = HEAD + `
layout(location=0) in vec3 aC; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iP; layout(location=3) in vec4 iH; layout(location=4) in vec4 iQ; layout(location=5) in vec4 iC; layout(location=6) in vec4 iX;
uniform float uMirror;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vF; flat out vec4 vC; flat out vec4 vX; flat out vec4 vH;
vec3 turn(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  vec3 l = aC*(iH.xyz - iP.w) + aN*iP.w;
  vec3 w = turn(iQ, l) + iP.xyz;
  if (iH.w > 59.) w.x += (iX.w)*opt.x;      // the other letters step aside
  vN = turn(iQ, aN); vL = l; vF = aN; vC = iC; vX = iX; vH = iH; vW = w;
  w.y *= uMirror;
  gl_Position = vp*vec4(w, 1.);
}`;

  const BOX_FS = HEAD + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vF; flat in vec4 vC; flat in vec4 vX; flat in vec4 vH;
uniform sampler2DArray uRelief; uniform sampler2D uAtlas, uGrid, uChart;
uniform float uMirror;
out vec4 o;
const vec2 TAP[12] = vec2[12](vec2(.23,.1),vec2(-.13,.24),vec2(-.22,-.14),vec2(.12,-.25),vec2(.52,.31),vec2(-.29,.55),vec2(-.58,-.2),vec2(.24,-.58),vec2(.9,-.22),vec2(.28,.94),vec2(-.95,.22),vec2(-.3,-.93));
float top(vec2 p, float f){ return texture(uRelief, vec3(p/vec2(16., 13.7) + .5, f)).r*FH; }
/* How much ceiling a point can see. The relief map holds the tallest thing over
   every spot of a floor, so desks darken what is under and around them. */
float open_(vec3 p, vec3 n, float f){
  vec3 q = vec3(p.x, p.y - f*FH, p.z) + n*.14; float s = 0., w = 0.;
  for (int i = 0; i < 12; i++) {
    float r = length(TAP[i])*1.15, k = 1./(1. + r*1.5);
    s += clamp((top(q.xz + TAP[i]*1.15, f) - q.y)/(r*1.05 + .14), 0., 1.)*k; w += k;
  }
  return 1. - s/w;
}
vec3 indoors(vec3 p, vec3 n, vec3 v, float f, out float ao){
  vec4 L = floorL[int(f)]; float y = p.y - f*FH; ao = open_(p, n, f);
  float side = 1. - abs(n.y);
  ao *= mix(1., mix(.62, 1., smoothstep(0., .7, y)), side);                       // walls and legs meet the floor
  vec3 c = L.rgb*(.30 + .08*n.y)*mix(.42, 1., ao);
  c += L.rgb*(max(n.y, 0.)*.78 + side*.4*mix(.72, 1.25, smoothstep(.4, 5.6, y)))*ao;
  c += sky(vec3(.3, .35, .9))*(.18 + .3*max(n.z, 0.))*smoothstep(-6., 6., p.z)*mix(.55, 1.5, sun.w)*mix(.5, 1., ao);
  for (int i = 0; i < 8; i++) {
    float r = glowP[i].w; if (r <= 0.) continue;
    vec3 d = glowP[i].xyz - p; float q = dot(d, d);
    c += glowC[i].rgb*(max(dot(n, d/sqrt(q + .01)), 0.)*.8 + .2)/(1. + q*4./(r*r))*mix(.55, 1., ao);
  }
  return c;
}
float bar(float x, float half_, float soft){ return smoothstep(half_ + soft, half_ - soft, abs(x)); }
/* The ceiling lights and lamps again, mirrored in a polished floor */
vec3 polish(vec3 p, vec3 n, vec3 v, float f, float gloss){
  vec3 r = reflect(-v, n); float y = p.y - f*FH; if (r.y < .02) return vec3(0);
  vec2 c = p.xz + r.xz*((5.0 - y)/r.y); float s = .5 + .9*(1. - gloss);
  float b = (bar(c.x + 4.6, .1, s) + bar(c.x, .1, s))*bar(c.y, 3.8, .9);
  vec3 a = floorL[int(f)].rgb*b*1.5;
  for (int i = 0; i < 8; i++) {
    float q = glowP[i].w; if (q <= 0.) continue;
    vec3 d = glowP[i].xyz - p; float l = length(d); a += glowC[i].rgb*pow(max(dot(r, d/l), 0.), mix(18., 90., gloss))*.9/(1. + l*l*.06);
  }
  float fr = .05 + .95*pow(1. - max(dot(n, v), 0.), 4.);
  return a*fr*gloss;
}
/* What is on a monitor: 0 code, 1 dashboard, 2 answer being written, 3 face mesh, 4 the live chart, 5 a plain label */
vec3 monitor(vec2 u, float type, float seed, float aspect){
  float t = eye.w; vec3 bg = C(12.,17.,46.);
  if (type < .5) {
    float rows = 15., y = (1. - u.y)*rows + floor(t*(.7 + h11(seed)*.8)); float r = floor(y), f = fract(y);
    float x = u.x*24.*aspect*.7 - 1.2 - floor(h11(r + seed*7.)*3.)*1.6;
    float on = step(.3, f)*step(f, .72)*step(0., x), a = 0.; vec3 c = vec3(0); float e = 0.;
    for (int i = 0; i < 4; i++) { float w = 1.4 + h12(vec2(r, float(i) + seed))*4.6; if (x > e && x < e + w && h12(vec2(r + 3., seed)) > .14) { a = 1.; float k = h12(vec2(r*3. + float(i), seed)); c = k < .3 ? C(255.,176.,92.) : k < .55 ? C(120.,200.,255.) : k < .75 ? C(140.,236.,190.) : C(196.,206.,240.); } e += w + .7; }
    return bg + c*a*on*1.25;
  }
  if (type < 1.5) {
    vec3 c = bg; float b = 0.;
    vec2 g = u*vec2(3., 2.); vec2 q = fract(g), id = floor(g);
    float in_ = step(.06, q.x)*step(q.x, .94)*step(.09, q.y)*step(q.y, .91); c += C(30.,40.,92.)*in_*.7;
    vec2 z = (q - vec2(.06, .09))/vec2(.88, .82); float s = h12(id + seed);
    if (s < .5) { float w = z.x*7., h = .2 + .6*h12(vec2(floor(w), s*9.) + floor(t*.8 + s*3.)); b = step(z.y, h)*step(.18, fract(w)); c += (s < .25 ? C(90.,150.,255.) : C(80.,220.,190.))*b*in_*.9; }
    else { float yy = .5 + .22*sin(z.x*7. + t*.9 + s*20.) + .1*sin(z.x*17. - t*1.7); c += C(255.,170.,80.)*smoothstep(.05, .0, abs(z.y - yy))*in_*1.7; c += C(255.,170.,80.)*step(z.y, yy)*in_*.18; }
    return c;
  }
  if (type < 2.5) {
    float rows = 9., y = (1. - u.y)*rows, r = floor(y), f = fract(y); float len = .4 + .5*h11(r + seed);
    float shown = clamp(fract(t*.09 + seed)*14. - r, 0., 1.);
    float on = step(.34, f)*step(f, .66)*step(.08, u.x)*step(u.x, .08 + len*shown*.84);
    return bg + mix(C(214.,224.,255.), C(150.,130.,255.), step(7., r))*on*1.3;
  }
  if (type < 3.5) {
    vec2 q = (u - .5)*vec2(aspect, 1.)*2.; float d = length(q*vec2(1.25, .92)) - .72; float face = smoothstep(.02, .0, abs(d));
    vec2 g = abs(fract(q*4.2 + vec2(0., sin(t)*.1)) - .5); float mesh = smoothstep(.06, .0, min(g.x, abs(g.x - g.y)))*step(d, 0.);
    float scan = exp(-abs(q.y - sin(t*1.6)*.9)*14.);
    return bg*.8 + C(90.,240.,200.)*(face + mesh*.5 + scan*1.2);
  }
  if (type < 4.5) {
    vec3 c = bg*.7; float v = texture(uChart, vec2(u.x, .25)).r, w = texture(uChart, vec2(u.x, .75)).r;
    c += C(38.,54.,120.)*step(.965, fract(u.y*5.))*.8;
    c += C(90.,150.,255.)*(step(u.y, v*.86 + .04)*.32 + smoothstep(.022, .0, abs(u.y - v*.86 - .04))*2.2);
    c += C(255.,140.,70.)*(step(u.y, w*.86 + .02)*.3 + smoothstep(.02, .0, abs(u.y - w*.86 - .02))*2.2);
    return c;
  }
  return bg;
}
void main(){
  vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(eye.xyz - vec3(vW.x, vW.y*uMirror, vW.z)); if (uMirror < 0.) v.y = -v.y;
  float day = sun.w; int k = int(mod(vH.w + .5, 60.)); vec3 col = vC.rgb, glow = vec3(0); float gloss = 0., alpha = 1.;
  vec2 u = vL.xy/vH.xy*.5 + .5;
  float fl = clamp(floor(vW.y/FH), 0., 7.);
  bool in_ = vH.w < 59. && abs(vW.x) < HW + .03 && abs(vW.z) < HD + .03 && vW.y > -.05 && vW.y < FH*8. - .02;

  if (k == ${KIND.floor}) {
    gloss = vX.x; float st = vX.y;
    if (st < .5) { col *= .94 + .1*vnoise(vW.xz*1.7) + .04*vnoise(vW.xz*9.); vec2 g = abs(fract(vW.xz/2.33333) - .5); col *= 1. - .16*smoothstep(.492, .497, max(g.x, g.y)); }                // concrete
    else if (st < 1.5) { float r = floor(vW.z/.34), q = vW.x/2.6 + h11(r)*3.; col *= .8 + .34*h12(vec2(floor(q), r)); col *= 1. - .3*smoothstep(.47, .5, abs(fract(vW.z/.34) - .5)); }          // planks
    else if (st < 2.5) { vec2 t = floor(vW.xz/1.16667); col *= .86 + .22*h12(t) + .06*vnoise(vW.xz*22.); }                                                                                      // carpet tile
    else { vec2 g = fract(vW.xz/.58333); float hole = step(.16, g.x)*step(g.x, .84)*step(.5, fract(g.y*4.)); col *= mix(1., .55, hole*step(.5, h12(floor(vW.xz/1.16667) + 4.))); }            // vented tile
  }
  if (k == ${KIND.screen}) {
    if (vF.z > .5) { glow = monitor(u, vX.x, vX.y, vH.x/vH.y)*vX.z; if (vX.x > 4.6 && vX.x < 5.6) glow = C(12.,17.,46.)*.6; col = vec3(0); vec2 e = min(u, 1. - u)*vH.xy; glow *= smoothstep(.0, .03, min(e.x, e.y)); }
    else col = C(20.,24.,44.);
  }
  if (k == ${KIND.rack} && vF.z > .5) {
    vec2 e = min(u, 1. - u)*vH.xy*2.; float edge = smoothstep(.0, .035, min(e.x, e.y)); col *= mix(.4, 1., edge);
    vec2 a = vec2(mix(vX.x, vX.z, u.x), mix(vX.w, vX.y, u.y)); float ink = texture(uAtlas, a).r;
    float x = (1. - u.x)*vH.x*2., s = h12(vec2(floor(vW.y*20.), vX.x*991.));
    float led = 0.; vec3 lc = vec3(0);
    for (int i = 0; i < 4; i++) { float cx = .16 + float(i)*.13; float d = length(vec2(x - cx, (u.y - .5)*vH.y*2.)); float on = step(.35, h12(vec2(floor(eye.w*(3. + s*5.) + float(i)*7.), s*97. + float(i)))); lc += (i == 0 ? C(120.,255.,190.) : C(110.,190.,255.))*smoothstep(.045, .02, d)*(.15 + on*2.6); }
    glow = (mix(C(170.,190.,240.), C(255.,255.,255.), clamp(vC.a, 0., 1.))*ink*(.55 + vC.a*1.6) + lc*(.7 + vC.a*.6))*edge;
    float w = clamp(vC.a, 0., 1.); col = mix(col, C(60.,80.,190.), w*.7);
    vec3 lit; float ao = 1.; if (in_) lit = indoors(vW, n, v, fl, ao); else lit = outdoors(n);
    o = vec4(haze(col*lit + glow, vW, .0011), 1.); return;
  }
  if (k == ${KIND.city}) {
    vec3 p = vL + vH.xyz; vec2 c = abs(vF.x) > .5 ? p.zy : p.xy; vec2 g = c/vec2(2.7, 3.1), id = floor(g), q = fract(g);
    float win = step(.16, q.x)*step(q.x, .84)*step(.24, q.y)*step(q.y, .8)*step(abs(vF.y), .5);
    float r = h12(id + vX.xy*37.), on = step(1. - vX.z, r)*win; vec3 tint = mix(C(255.,190.,120.), C(170.,205.,255.), step(.72, h12(id*1.7 + vX.y)));
    glow = tint*on*(.05 + .2*h12(id + 9.))*(1. - day); col = mix(col, mix(C(160.,186.,226.), C(214.,226.,244.), vX.z), day); col *= 1. - win*.22*day;
  }
  if (k == ${KIND.leaf}) { float q = vnoise(vW.xz*3.1 + vW.y*2.3); n = normalize(n + (vec3(vnoise(vW.xy*5.), vnoise(vW.yz*5. + 7.), vnoise(vW.zx*5. + 3.)) - .5)*1.1); col *= .62 + .75*q; }
  if (k == ${KIND.metal}) gloss = .5;

  if (k == ${KIND.ground}) {
    vec2 p = vW.xz; float road = smoothstep(27., 27.6, p.y)*smoothstep(47., 46.4, p.y);
    vec3 pave = mix(C(74.,90.,142.), C(214.,222.,236.), day), tar = mix(C(38.,46.,86.), C(118.,130.,152.), day);
    vec2 g = abs(fract(p/4.66667) - .5); float dist = length(vW - eye.xyz);
    pave *= .94 + .1*vnoise(p*.22) - .1*smoothstep(.488, .496, max(g.x, g.y))*smoothstep(260., 60., dist);
    col = mix(pave, tar, road); float dash = step(.5, fract(p.x/9.))*smoothstep(.22, .12, abs(p.y - 37.)); col = mix(col, mix(C(120.,130.,190.), C(245.,248.,252.), day), dash*road*.7);
    vec3 lit = outdoors(vec3(0, 1, 0)); float shade = 1.;
    if (opt.x < 1. && day > .02 && vW.z < HD && vW.z > -70.) { // the word's own shadow: walk from the ground to the sun through the letters
      float s = 0.; float t0 = (-HD - vW.z)/sun.z, t1 = (HD - vW.z)/sun.z; float a = max(min(t0, t1), 0.), b = max(max(t0, t1), 0.);
      float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      if (b > 0.) for (int i = 0; i < 16; i++) { vec3 q = vW + sun.xyz*mix(a, b, (float(i) + jit)/16.); vec2 c = vec2((q.x - ${GRID.x0.toFixed(1)})/${(GRID.cols * CELL.w).toFixed(4)}, 1. - q.y/49.6); if (c.x > 0. && c.x < 1. && c.y > 0. && c.y < 1.) s = max(s, texture(uGrid, c).b); }
      shade = 1. - .62*s*day;
    }
    vec3 c = col*lit*shade;
    vec2 near = max(abs(p - vec2(-42., 0.)) - vec2(91., HD), 0.); c *= 1. - .5*exp(-length(near)*.22)*(1. - step(1., opt.x));
    vec2 self = max(abs(p) - vec2(HW, HD), 0.); c *= 1. - .45*exp(-length(self)*.5);
    c += floorL[0].rgb*floorL[0].a*.3*exp(-length(self)*.34);
    float fr = pow(1. - max(dot(vec3(0,1,0), v), 0.), 5.); alpha = 1. - mix(.3, .14, day)*(1. - road*.4)*(.55 + .45*vnoise(vec2(p.x*.35, p.y*.08)));
    vec3 hz = haze(c, vW, .0026); alpha = mix(alpha, 1., smoothstep(opt.y*.9, opt.y*2., dist)); o = vec4(hz*alpha, alpha); return;
  }
  if (k == ${KIND.glass}) { float fr = .06 + .6*pow(1. - abs(dot(n, v)), 3.); vec3 r = sky(reflect(-v, n)); vec2 e = min(u, 1. - u)*vH.xy*2.; float rim = in_ && vX.y > .5 ? smoothstep(.06, .02, min(e.x, e.y)) : 0.; vec3 c = r*fr*.8 + vC.rgb*vX.x + vC.rgb*rim*.7; o = vec4(c, clamp(fr*.55 + vX.x*.6 + rim*.4, 0., 1.)); return; }
  if (k == ${KIND.decal}) { float a = texture(uAtlas, vec2(mix(vX.x, vX.z, u.x), mix(vX.w, vX.y, u.y))).r; vec3 lit; float ao; lit = in_ ? indoors(vW, n, v, fl, ao) : outdoors(n); o = vec4((vC.rgb*lit + vC.rgb*vC.a)*a, a); return; }
  if (k == ${KIND.blob}) { float a = smoothstep(1., .0, length(u*2. - 1.))*vX.x; o = vec4(vec3(0), a*a); return; }
  if (k == ${KIND.beam}) { float a = vX.x > .5 ? smoothstep(1., 0., length(u*2. - 1.)) : pow(max(1. - abs(u.x*2. - 1.), 0.), 1.5)*smoothstep(0., .1, u.y)*(vX.y > .5 ? u.y : 1.); o = vec4(vC.rgb*vC.a*a*a, 0.); return; }

  vec3 lit; float ao = 1.;
  if (in_) lit = indoors(vW, n, v, fl, ao); else lit = outdoors(n)*(vH.w > 59. ? 1. : 1.);
  vec3 c = col*lit + col*vC.a + glow;
  if (in_ && gloss > 0.) c += polish(vW, n, v, fl, gloss)*mix(.3, 1., ao);
  if (in_ && k == 0) c += floorL[int(fl)].rgb*pow(1. - max(dot(n, v), 0.), 4.)*.07*ao;
  o = vec4(haze(c, vW, k == ${KIND.city} ? .0052 : .0011)*(uMirror < 0. ? exp(-vW.y*.075) : 1.), 1.);
}`;

  /* One pane of the curtain wall. The room behind it does not exist: a ray is cut
     against an imaginary box, so every office has depth from every angle. */
  const PANE_VS = HEAD + `
layout(location=0) in vec2 aQ;
layout(location=2) in vec4 iA;  // corner, side (0 front, 1 right, -1 left)
layout(location=3) in vec4 iB;  // size, column, row
layout(location=4) in vec4 iD;  // seed, group, floor, order
uniform float uMirror;
out vec2 vU; out vec3 vV; out vec3 vW; flat out vec4 vB; flat out vec4 vD; flat out vec3 vNn;
void main(){
  float s = iA.w; vec3 r = s == 0. ? vec3(1,0,0) : vec3(0,0,-s), n = s == 0. ? vec3(0,0,1) : vec3(s,0,0);
  vec3 w = iA.xyz + r*aQ.x*iB.x + vec3(0, aQ.y*iB.y, 0);
  w.x += iD.y*opt.x;
  if (iD.z > -.5) { // the tower's glass lifts out of the way of the floor you are on
    float a = floorL[int(iD.z)].a; a = clamp(a*1.7 - iD.w*.7, 0., 1.); a = a*a*(3. - 2.*a);
    w.y += a*FH; w += n*.07*step(.001, a);
  }
  vW = w; vU = aQ; vB = iB; vD = iD; vNn = n;
  vec3 v = w - eye.xyz; if (uMirror < 0.) v.y = -w.y - eye.y, v.y = -v.y;
  vV = vec3(dot(v, r), v.y, dot(v, n));
  w.y *= uMirror; gl_Position = vp*vec4(w, 1.);
}`;

  const PANE_FS = HEAD + `
in vec2 vU; in vec3 vV; in vec3 vW; flat in vec4 vB; flat in vec4 vD; flat in vec3 vNn;
uniform sampler2D uGrid; uniform float uMirror;
out vec4 o;
void main(){
  if (vD.z > 6.5 && vW.y > FH*8.) discard;
  float day = sun.w; vec2 size = vB.xy, p = vU*size; vec3 v = normalize(vV);
  vec4 cell = texelFetch(uGrid, ivec2(vB.zw), 0); float side = abs(vNn.x);
  float on = cell.r*1.6*mix(1., .34, side);

  // the office
  vec2 id = vec2(floor((vB.z + side*vD.x*40.)/2.), vB.w); float R = h12(id*1.31 + 5.), wide = size.x*2., deep = 4.6;
  vec3 a = vec3(p.x + mod(vB.z, 2.)*size.x, p.y, 0.), d = vec3(v.x + (v.x < 0. ? -1e-4 : 1e-4), v.y + (v.y < 0. ? -1e-4 : 1e-4), min(v.z, -.02));
  float tx = (d.x > 0. ? wide - a.x : -a.x)/d.x, ty = (d.y > 0. ? size.y - a.y : -a.y)/d.y, tz = -deep/d.z;
  float t = min(tx, min(ty, tz)); vec3 q = a + d*t; vec3 wall = mix(C(236.,222.,206.), C(206.,218.,238.), step(.62, R)); vec3 c;
  if (t == tz) {
    c = wall*(.4 + .42*q.y/size.y); float z = h11(R*91.);
    vec2 g = vec2(q.x/wide, q.y/size.y);
    if (z < .35) c *= 1. - .5*step(.55, g.y)*step(g.y, .6) - .4*step(.3, g.y)*step(g.y, .34) - .35*step(.6, g.y)*step(g.y, .76)*step(.45, h12(vec2(floor(g.x*17.), R)));
    else if (z < .6) c = mix(c, C(120.,190.,255.)*1.5, step(.3, g.x)*step(g.x, .72)*step(.42, g.y)*step(g.y, .78));
    else if (z < .8) c = mix(c, mix(C(230.,120.,80.), C(80.,110.,220.), h11(R*17.))*.7, step(.2, g.x)*step(g.x, .5)*step(g.y, .7));
  } else if (t == ty) c = d.y > 0. ? mix(wall*.55, vec3(3.4), step(.18, fract(q.x/wide*2.))*step(fract(q.x/wide*2.), .82)*step(abs(fract(-q.z/2.3) - .5), .13)) : mix(C(70.,72.,96.), C(120.,92.,70.), step(.5, R))*.5;
  else c = wall*(.34 + .2*q.y/size.y);
  float tf = -1.25/d.z; // desks and people stand just behind the glass
  if (tf < t) { vec3 f = a + d*tf; float x = f.x - wide*(.3 + .4*h11(R*31.)), hy = f.y; float desk = step(abs(x), 1.1)*step(hy, .8)*step(.68, hy) + step(abs(abs(x) - 1.), .06)*step(hy, .8);
    float scr = step(abs(x - .35), .42)*step(.95, hy)*step(hy, 1.45), man = max(step(length(vec2(x + .5, (hy - 1.42))), .17), step(length(vec2(x + .5, (hy - .98)*.8)), .3)*step(.7, hy))*step(.35, h11(R*53.));
    c = mix(c, C(40.,40.,70.)*.5, clamp(desk + man, 0., 1.)); c = mix(c, C(130.,190.,255.)*1.6, scr); }
  float seed = h12(vec2(vB.z*1.7 + side*31., vB.w*2.3 + vD.x)); vec3 warm = seed < .74 ? C(255.,206.,146.) : seed < .93 ? C(214.,228.,255.) : C(255.,150.,92.);
  c *= warm; float blind = h11(seed*41.); if (blind > .7) c = mix(c, warm*.42, step(1. - (blind - .7)*2.6, vU.y));
  c *= mix(.62, 1., h11(seed*77.));
  vec3 lit = c*on*mix(2.1, .26, day); lit += C(255.,178.,60.)*cell.g*1.3;
  c = lit + c*mix(.012, .12, day);

  // the glass in front of it
  vec3 view = normalize(vW - eye.xyz); if (uMirror < 0.) view.y = -view.y; vec3 n = normalize(vNn + (vec3(h11(seed*5.), h11(seed*9.), h11(seed*13.)) - .5)*.035);
  vec3 r = reflect(view, n); float fr = mix(.05, .52, day) + .9*pow(1. - max(dot(-view, n), 0.), 5.);
  vec3 back = r.y > 0. ? sky(vec3(r.x, r.y*1.4 + .1*day, r.z)) : mix(mix(C(14.,20.,56.), C(150.,170.,204.), day), sky(vec3(r.x, .05, r.z)), .5); back = mix(back, back*(C(128.,170.,226.)*(1. + .5*vnoise(vec2(r.x*7. + vW.x*.02, r.y*22. + vW.y*.05))) + max(dot(vNn, sun.xyz), 0.)*.22), day);
  c = mix(c, back, clamp(fr, 0., 1.));

  // frame, with a deeper band where a floor meets the next
  float band = mod(vB.w, 2.) > .5 ? .34 : .07; vec2 e = min(p, size - p); float w = fwidth(p.x)*.8 + 1e-3, h = fwidth(p.y)*.8 + 1e-3;
  float m = max(1. - smoothstep(.085 - w, .085 + w, e.x), max(1. - smoothstep(band - h, band + h, p.y), 1. - smoothstep(.06 - h, .06 + h, size.y - p.y)));
  vec3 metal = mix(C(34.,44.,104.), C(238.,243.,250.), day)*outdoors(vNn); metal += warm*on*.035*(1. - day);
  c = mix(c, metal, m);
  c = haze(c, vW, .0011); if (uMirror < 0.) c *= exp(-vW.y*mix(.075, .04, day));
  o = vec4(c, 1.);
}`;

  const FULL_VS = `#version 300 es
out vec2 vU; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vU = p; gl_Position = vec4(p*2. - 1., 1., 1.); }`;

  const SKY_FS = HEAD + `in vec2 vU; out vec4 o;
void main(){
  vec4 a = ivp*vec4(vU*2. - 1., 1., 1.); vec3 d = normalize(a.xyz/a.w - eye.xyz); float day = sun.w; vec3 c = sky(vec3(d.x, abs(d.y), d.z))*(d.y < 0. ? .7 : 1.);
  if (d.y > 0.) {
    vec2 p = d.xz/(d.y + .22); float n = vnoise(p*1.4 + eye.w*.004)*.55 + vnoise(p*3.3 + 4.)*.3 + vnoise(p*7.1 + 9.)*.15; float w = smoothstep(.52, .86, n)*smoothstep(.0, .2, d.y);
    c = mix(c, mix(C(74.,68.,150.), vec3(1.), day), w*mix(.2, .6, day));
    vec2 g = vec2(atan(d.x, d.z)*90., d.y*110.), id = floor(g); float s = h12(id); vec2 q = fract(g) - .5 - (vec2(h12(id + 3.), h12(id + 7.)) - .5)*.7;
    c += vec3(.8, .88, 1.)*step(.955, s)*smoothstep(.09, .0, length(q))*(.4 + .6*sin(eye.w*(1. + s) + s*90.)*.5 + .3)*smoothstep(.06, .4, d.y)*(1. - day)*1.1;
  }
  o = vec4(c, 1.);
}`;

  const RELIEF_VS = `#version 300 es
layout(location=0) in vec3 aC; layout(location=1) in vec3 aN; layout(location=2) in vec4 iP; layout(location=3) in vec4 iH; layout(location=4) in vec4 iQ;
uniform float uBase; out float vY; vec3 turn(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){ vec3 w = turn(iQ, aC*(iH.xyz - iP.w) + aN*iP.w) + iP.xyz; float y = w.y - uBase; vY = y/6.2;
  gl_Position = vec4(w.x/8., w.z/6.85, 0., 1.); if (iP.y - iH.y - uBase > 4.3 || iH.w > 9.5) gl_Position = vec4(9., 9., 0., 1.); }`;
  const RELIEF_FS = `#version 300 es
precision highp float; in float vY; out vec4 o; void main(){ o = vec4(clamp(vY, 0., 1.)); }`;

  const DOWN_FS = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; in vec2 vU; out vec4 o;
vec3 s(vec2 d){ vec3 c = min(texture(uT, vU + d*uPx).rgb, vec3(24.)); if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.7, l); c /= 1. + max(c.r, max(c.g, c.b))*.25; } return c; }
void main(){ o = vec4((s(vec2(0))*4. + s(vec2(-1)) + s(vec2(1)) + s(vec2(-1,1)) + s(vec2(1,-1)))/8., 1.); }`;
  const UP_FS = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uPx; in vec2 vU; out vec4 o;
void main(){ vec3 c = vec3(0); vec2 p = uPx; c += texture(uT, vU + vec2(-2,0)*p).rgb + texture(uT, vU + vec2(2,0)*p).rgb + texture(uT, vU + vec2(0,2)*p).rgb + texture(uT, vU + vec2(0,-2)*p).rgb;
  c += 2.*(texture(uT, vU + vec2(-1,1)*p).rgb + texture(uT, vU + vec2(1,1)*p).rgb + texture(uT, vU + vec2(1,-1)*p).rgb + texture(uT, vU + vec2(-1,-1)*p).rgb); o = vec4(c/12., 1.); }`;
  const FINISH_FS = `#version 300 es
precision highp float; uniform sampler2D uT, uB; uniform float uBloom, uDim; in vec2 vU; out vec4 o;
vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)), f = x < .08 ? x - 6.25*x*x : .04; c -= f; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float n = 1. - .0576/(p + .24 - .76); c *= n/p; return mix(c, vec3(n), 1. - 1./(.15*(p - n) + 1.)); }
void main(){ vec3 c = texture(uT, vU).rgb + texture(uB, vU).rgb*uBloom; c = neutral(c*1.04); vec2 q = vU - .5; c *= 1. - dot(q, q)*.32*uDim; c = mix(12.92*c, 1.055*pow(max(c, vec3(0)), vec3(1./2.4)) - .055, step(.0031308, c));
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); o = vec4(c + (n - .5)/255., 1.); }`;

  /* ---------- meshes ---------- */

  function mesh(seg) {
    const steps = seg ? Array.from({ length: 2 * seg + 2 }, (_, i) => (i <= seg ? [-1, -Math.tan((Math.PI / 4) * (1 - i / seg))] : [1, Math.tan((Math.PI / 4) * ((i - seg - 1) / seg))])) : [[-1, 0], [1, 0]];
    const v = [], idx = [], k = steps.length;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b = (a + 1) % 3, c = (a + 2) % 3, at = v.length / 6;
      for (const [cj, nj] of steps) for (const [ci, ni] of steps) {
        const co = [0, 0, 0], no = [0, 0, 0]; co[a] = s; co[b] = ci; co[c] = cj; no[a] = s; no[b] = ni; no[c] = nj;
        const l = Math.hypot(...no); v.push(...co, no[0] / l, no[1] / l, no[2] / l);
      }
      for (let j = 0; j < k - 1; j++) for (let i = 0; i < k - 1; i++) { const p = at + j * k + i, q = p + 1, r = p + k, t = r + 1; idx.push(...(s > 0 ? [p, q, t, p, t, r] : [p, t, q, p, r, t])); }
    }
    return { v: new Float32Array(v), idx: new Uint16Array(idx) };
  }

  const STRIDE = 20; // floats per box: position+radius, half size+kind, rotation, colour+glow, four of its own

  /* ---------- the renderer ---------- */

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) return null;
    const float = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    const HDR = float ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + "\n" + src.split("\n").map((l, i) => i + 1 + ": " + l).slice(0, 400).join("\n").slice(0, 200));
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const block = gl.getUniformBlockIndex(p, "Frame"); if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
      const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
      return { p, at };
    }
    const P = { box: program(BOX_VS, BOX_FS), pane: program(PANE_VS, PANE_FS), sky: program(FULL_VS, SKY_FS), relief: program(RELIEF_VS, RELIEF_FS), down: program(FULL_VS, DOWN_FS), up: program(FULL_VS, UP_FS), finish: program(FULL_VS, FINISH_FS) };

    const meshes = [0, 1, 4].map((seg) => {
      const m = mesh(seg), vb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      return { vb, ib, n: m.idx.length };
    });
    const empty = gl.createVertexArray();

    function boxes(data, m, usage) {
      const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshes[m].vb);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshes[m].ib); gl.bindVertexArray(null);
      return { vao, buf, m, n: (data.length || 0) / STRIDE };
    }

    const corner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    function panes(data) {
      const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      gl.bindVertexArray(null); return { vao, n: data.length / 12 };
    }

    /* ---------- textures ---------- */

    const texture = (target, min, mag, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(target, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(target, k, v); return t; };
    const grid = texture(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GRID.cols, GRID.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const chart = texture(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 2, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(256));
    const atlas = texture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    const relief = texture(gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.LINEAR); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, 256, 220, ROOM.n);
    const reliefFb = gl.createFramebuffer();

    const frame = gl.createBuffer(), block = new Float32Array(32 + 12 + 32 + 32 + 32);
    gl.bindBuffer(gl.UNIFORM_BUFFER, frame); gl.bufferData(gl.UNIFORM_BUFFER, block.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frame);

    /* ---------- targets ---------- */

    let W = 0, H = 0, scene = null, chain = [];
    const samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, HDR[0], gl.SAMPLES)?.[0] || 0);
    function target(w, h) {
      const t = texture(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, HDR[0], w, h, 0, HDR[1], HDR[2], null);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fb, w, h };
    }
    function resize(w, h) {
      w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (w === W && h === H) return;
      W = w; H = h; canvas.width = w; canvas.height = h;
      if (scene) { gl.deleteTexture(scene.t); gl.deleteFramebuffer(scene.fb); gl.deleteFramebuffer(scene.ms); scene.rb.forEach((r) => gl.deleteRenderbuffer(r)); chain.forEach((c) => { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.fb); }); }
      scene = target(w, h); scene.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, scene.ms);
      scene.rb = [[HDR[0], gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, at]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; });
      chain = []; for (let i = 0, a = w, b = h; i < 6 && Math.min(a, b) > 12; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(target(a, b)); }
    }

    /* ---------- content ---------- */

    const world = { out: [], floors: Array.from({ length: ROOM.n }, () => []), panes: null };
    const live = [0, 1, 2].map((m) => boxes(new Float32Array(0), m, gl.DYNAMIC_DRAW)); const liveSee = [0, 1, 2].map((m) => boxes(new Float32Array(0), m, gl.DYNAMIC_DRAW));
    /* where: "out" or a floor number. clear: glass and lettering, drawn last. base: the ground. mirror: false keeps it out of the reflection */
    function add(where, m, data, how = {}) { if (data.length) (where === "out" ? world.out : world.floors[where]).push({ ...boxes(new Float32Array(data), m, gl.STATIC_DRAW), ...how }); }
    const setPanes = (data) => { world.panes = panes(new Float32Array(data)); };
    function setAtlas(source) { gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
    function setGrid(bytes) { gl.bindTexture(gl.TEXTURE_2D, grid); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID.cols, GRID.rows, gl.RGBA, gl.UNSIGNED_BYTE, bytes); }
    function setChart(bytes) { gl.bindTexture(gl.TEXTURE_2D, chart); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 2, gl.RED, gl.UNSIGNED_BYTE, bytes); }

    const drawBoxes = (b) => { if (!b.n) return; gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[b.m].n, gl.UNSIGNED_SHORT, 0, b.n); };

    /* The tallest thing over every spot of a floor, seen from straight above */
    function bakeRelief(f) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, reliefFb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, relief, 0, f);
      gl.viewport(0, 0, 256, 220); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.relief.p); gl.uniform1f(P.relief.at.uBase, f * ROOM.h);
      for (const b of world.floors[f]) if (!b.clear) drawBoxes(b);
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    }

    const feed = (list, arrays) => list.forEach((b, i) => { const a = arrays?.[i]; b.n = a ? a.length / STRIDE : 0; if (b.n) { gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); } });

    /* s: { cam, time, day, sun, apart, floors: [[r,g,b,open]×8], glows: [[x,y,z,reach,r,g,b]], live, liveSee, bloom, see: [from, to], ground } */
    function draw(s) {
      const c = s.cam;
      block.fill(0); block.set(c.vp, 0); block.set(c.ivp, 16); block.set([...c.eye, s.time], 32); block.set([...s.sun, s.day], 36); block.set([s.apart, s.haze, W, H], 40);
      s.floors.forEach((f, i) => block.set(f, 44 + i * 4));
      s.glows.slice(0, 8).forEach((g, i) => { block.set(g.slice(0, 4), 76 + i * 4); block.set(g.slice(4, 7), 108 + i * 4); });
      gl.bindBuffer(gl.UNIFORM_BUFFER, frame); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, block);
      feed(live, s.live); feed(liveSee, s.liveSee);

      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.ms); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(P.sky.p); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, relief); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, grid); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, chart); gl.activeTexture(gl.TEXTURE0);
      const useBox = (mirror) => { const { p, at } = P.box; gl.useProgram(p); gl.uniform1i(at.uRelief, 0); gl.uniform1i(at.uAtlas, 1); gl.uniform1i(at.uGrid, 2); gl.uniform1i(at.uChart, 3); gl.uniform1f(at.uMirror, mirror); };
      const usePane = (mirror) => { const { p, at } = P.pane; gl.useProgram(p); gl.uniform1i(at.uGrid, 2); gl.uniform1f(at.uMirror, mirror); gl.bindVertexArray(world.panes.vao); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, world.panes.n); gl.enable(gl.CULL_FACE); };

      const [from, to] = s.see;
      if (s.ground) {
        gl.frontFace(gl.CW); usePane(-1); useBox(-1); world.out.forEach((b) => !b.clear && !b.base && b.mirror !== false && drawBoxes(b)); gl.frontFace(gl.CCW);
        gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); useBox(1); world.out.forEach((b) => b.base && drawBoxes(b)); gl.disable(gl.BLEND);
      }
      useBox(1); world.out.forEach((b) => !b.clear && !b.base && drawBoxes(b));
      for (let f = from; f <= to; f++) world.floors[f].forEach((b) => !b.clear && drawBoxes(b));
      live.forEach(drawBoxes); usePane(1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); useBox(1);
      world.out.forEach((b) => b.clear && drawBoxes(b)); for (let f = from; f <= to; f++) world.floors[f].forEach((b) => b.clear && drawBoxes(b)); liveSee.forEach(drawBoxes);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindVertexArray(empty);
      const pass = (prog, src, dst, w, h, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, w, h); gl.useProgram(prog.p); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(prog.at.uT, 0); set?.(prog.at); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      chain.forEach((c2, i) => { const src = i ? chain[i - 1] : scene; pass(P.down, src.t, c2.fb, c2.w, c2.h, (at) => { gl.uniform2f(at.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(at.uFirst, i ? 0 : 1); }); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = chain.length - 1; i > 0; i--) pass(P.up, chain[i].t, chain[i - 1].fb, chain[i - 1].w, chain[i - 1].h, (at) => gl.uniform2f(at.uPx, 0.5 / chain[i].w, 0.5 / chain[i].h));
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chain[0].t); gl.activeTexture(gl.TEXTURE0);
      pass(P.finish, scene.t, null, W, H, (at) => { gl.uniform1i(at.uB, 1); gl.uniform1f(at.uBloom, s.bloom); gl.uniform1f(at.uDim, 1 - s.day * 0.8); });
    }

    return { gl, add, setPanes, setAtlas, setGrid, setChart, bakeRelief, resize, draw, world, size: () => [W, H] };
  }

  return { create, camera, rgb, ROOM, CELL, GRID, KIND, STRIDE };
})();
