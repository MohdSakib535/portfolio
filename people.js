/* people.js
   Draws the crowd: 1,024 people with a phone each, the engineer at his desk, the
   servers, and every request in the air. WebGL2, written by hand, nothing imported.
   It only draws. Who stands where and who holds what is decided in crowd.js. */
const People = (() => {
  "use strict";
  const { sin, cos, tan, PI, abs, max, min, hypot } = Math, TAU = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t, sat = (x) => max(0, min(1, x));
  const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  const PART = { torso: 0, head: 1, hair: 2, arm: 3, hand: 4, phone: 5, seat: 6, leg: 7, shoe: 8, neck: 9 };
  const STRIDE = 28;                  // floats per person: seven vec4s, see the vertex shader

  /* ---------- shapes ---------- */

  class Mesh {
    constructor() { this.v = []; this.i = []; }
    get at() { return this.v.length / 9; }
    push(p, n, part, t = 0, side = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], part, t, side); }
    grid(base, nu, nv) { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } }
    // Any surface given as a function of (u, v). Its normals point away from `core`.
    skin(fn, nu, nv, part, core = [0, 1.34, 0]) {
      const base = this.at, e = 2e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = fn(u, v), a = fn(u + e, v), b = fn(u - e, v), c = fn(u, min(1, v + e)), d = fn(u, max(0, v - e));
        const x = a.map((k, m) => k - b[m]), y = c.map((k, m) => k - d[m]), o = p.map((k, m) => k - core[m]);
        let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n);
        if (l < 1e-9) { n = o; l = hypot(...o) || 1; }
        if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) l = -l;
        this.push(p, n.map((k) => k / l), part, v);
      }
      this.grid(base, nu, nv);
    }
    ball(c, r, nu, nv, part, side = 0) {
      const base = this.at;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const f = (i / nu) * TAU, h = (j / nv) * PI, d = [sin(h) * sin(f), cos(h), sin(h) * cos(f)], q = d.map((k, m) => k / r[m]), l = hypot(...q); this.push(d.map((k, m) => c[m] + k * r[m]), q.map((k) => k / l), part, 0, side); }
      this.grid(base, nu, nv);
    }
    // A limb. The vertex shader bends it: here it is only "angle around" and "how far along".
    limb(part, side, around, along) {
      const base = this.at;
      for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) { const f = (i / around) * TAU; this.push([cos(f), sin(f), 0], [cos(f), sin(f), 0], part, j / along, side); }
      this.grid(base, around, along);
    }
    phone(w, h, d, r, seg) {
      const ring = []; for (let q = 0; q < 4; q++) for (let k = 0; k <= seg; k++) { const f = (q + k / seg) * PI / 2; ring.push([[1, -1, -1, 1][q] * (w / 2 - r) + cos(f) * r, [1, 1, -1, -1][q] * (h / 2 - r) + sin(f) * r, cos(f), sin(f)]); }
      const n = ring.length;
      for (const z of [1, -1]) { const base = this.at; ring.forEach(([x, y]) => this.push([x, y, z * d / 2], [0, 0, z], PART.phone, z > 0 ? 1 : 0)); for (let k = 1; k < n - 1; k++) this.i.push(base, base + k, base + k + 1); }
      const base = this.at; ring.concat([ring[0]]).forEach(([x, y, a, b]) => { this.push([x, y, d / 2], [a, b, 0], PART.phone, 0.5); this.push([x, y, -d / 2], [a, b, 0], PART.phone, 0.5); });
      for (let k = 0; k < n; k++) { const a = base + k * 2; this.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
  }

  const HEAD = { x: 0.205, y: 0.238, z: 0.214, c: 1.34 };
  const curve = (stops) => (y) => { let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++; const [a, b] = [stops[k], stops[k + 1]], t = smooth(a[0], b[0], y); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  const TORSO = curve([[0.05, 0.25, 0.17], [0.5, 0.275, 0.185], [0.86, 0.325, 0.195], [0.99, 0.3, 0.17], [1.08, 0.16, 0.125], [1.14, 0.085, 0.085]]);

  function body(hi, legs) {
    const m = new Mesh(), k = hi ? 2.2 : 1, n = (x) => Math.round(x * k);
    m.skin((u, v) => { const f = u * TAU, y = mix(0.05, 1.14, v), [w, d] = TORSO(y), p = 0.8, s = sin(f), c = cos(f); return [Math.sign(s) * abs(s) ** p * w, y, Math.sign(c) * abs(c) ** p * d]; }, n(12), n(7), PART.torso, [0, 0.6, 0]);
    m.skin((u, v) => { const f = u * TAU; return [sin(f) * 0.083, mix(1.02, 1.22, v), cos(f) * 0.083]; }, n(8), 1, PART.neck, [0, 1.1, 0]);
    m.skin((u, v) => { const f = u * TAU, h = v * PI, j = 1 - 0.17 * smooth(0.5, 1, v); return [HEAD.x * sin(h) * sin(f) * j, HEAD.c + HEAD.y * cos(h), HEAD.z * sin(h) * cos(f) * j]; }, n(12), n(9), PART.head);
    if (hi) { for (const s of [-1, 1]) m.ball([s * 0.205, 1.325, -0.012], [0.03, 0.055, 0.042], 10, 8, PART.neck); m.ball([0, 1.3, 0.208], [0.03, 0.036, 0.034], 10, 8, PART.neck); }
    for (const s of [-1, 1]) { m.limb(PART.arm, s, n(5), n(5)); m.ball([0, 0, 0], [0.058, 0.062, 0.058], n(6), n(4), PART.hand, s); }
    if (legs) for (const s of [-1, 1]) { m.limb(PART.leg, s, 14, 12); m.ball([0, 0, 0], [0.075, 0.055, 0.125], 14, 10, PART.shoe, s); }
    else {
      m.phone(0.62, 0.98, 0.05, 0.1, hi ? 6 : 2);
      const a = m.at; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) m.push([x * 0.5, mix(-0.5, 1.1, y), -0.24], [0, 0.3, 0.95], PART.seat, y); m.i.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    return m;
  }

  // Where hair stops, as an angle above the middle of the head, going round from the face
  const hairline = (f, front = 0.68, back = -0.62) => { const a = abs(((f + PI) % TAU + TAU) % TAU - PI); return mix(mix(front, -0.02, smooth(0.62, 1.42, a)), back, smooth(1.5, 2.5, a)); };
  const shell = (f, h, k) => [HEAD.x * k * cos(h) * sin(f), HEAD.c + HEAD.y * k * sin(h), HEAD.z * k * cos(h) * cos(f)];
  const HAIR = [
    // short
    (m, n) => m.skin((u, v) => { const f = u * TAU, h = mix(PI / 2, hairline(f), v); return shell(f, h, 1.015 + 0.13 * (1 - v ** 7)); }, n(12), n(5), PART.hair),
    // swept up at the front
    (m, n) => m.skin((u, v) => { const f = u * TAU, h = mix(PI / 2, hairline(f, 0.74), v), a = abs(((f + PI) % TAU + TAU) % TAU - PI); return shell(f, h, 1.015 + (0.13 + 0.2 * smooth(1.2, 0, a) * smooth(0.25, 0.8, v)) * (1 - v ** 9)); }, n(14), n(6), PART.hair),
    // long, down past the shoulders
    (m, n) => m.skin((u, v) => { const f = u * TAU, a = abs(((f + PI) % TAU + TAU) % TAU - PI), top = mix(0.62, 0.0, smooth(0.45, 1.0, a)), drop = 0.42 * smooth(0.72, 1.12, a), s = v * 1.5, h = mix(PI / 2, top, min(1, s)), p = shell(f, h, 1.03 + 0.12 * (1 - min(1, s) ** 6 * (1 - smooth(0.72, 1.12, a)))), t = max(0, s - 1) * 2; return [p[0] * (1 + 0.12 * t), p[1] - drop * t, p[2] * (1 - 0.1 * t) - 0.02 * t]; }, n(14), n(7), PART.hair),
    // tied up in a bun
    (m, n) => { m.skin((u, v) => { const f = u * TAU, h = mix(PI / 2, hairline(f, 0.7), v); return shell(f, h, 1.012 + 0.075 * (1 - v ** 7)); }, n(12), n(5), PART.hair); m.ball([0, 1.645, -0.06], [0.1, 0.09, 0.1], n(8), n(6), PART.hair); },
    // curls
    (m, n) => m.skin((u, v) => { const f = u * TAU, h = mix(PI / 2, hairline(f, 0.6, -0.5) , v); return shell(f, h, 1.02 + (0.27 + 0.035 * sin(f * 9) * sin(v * 19)) * (1 - v ** 8)); }, n(16), n(7), PART.hair),
    // turban
    (m, n) => m.skin((u, v) => { const f = u * TAU, a = abs(((f + PI) % TAU + TAU) % TAU - PI), low = mix(0.5, 0.02, smooth(0.3, 1.3, a)), h = mix(PI / 2, low, v), k = 1.12 + 0.24 * smooth(0, 0.55, v) * (1 - v ** 9) + 0.05 * smooth(0.9, 0, a); return shell(f, h, k); }, n(16), n(7), PART.hair),
    // headscarf, with the opening for the face cut out in the shader
    (m, n) => m.skin((u, v) => { const f = u * TAU, y = mix(1.62, 0.93, v), d = (y - HEAD.c) / (HEAD.y * 1.19), r = y > 1.33 ? Math.sqrt(max(0, 1 - d * d)) * 1.2 : mix(1.19, 1.3, smooth(1.33, 1.0, y)) - 0.16 * smooth(1.33, 1.16, y) * smooth(0.98, 1.12, y); return [HEAD.x * r * sin(f) * (1 + 0.2 * smooth(1.08, 0.93, y)), y, HEAD.z * r * cos(f)]; }, n(16), n(10), PART.hair),
    // cap with a brim
    (m, n) => { m.skin((u, v) => { const f = u * TAU, h = mix(PI / 2, 0.36, v); return shell(f, h, 1.1 + 0.03 * v); }, n(14), n(5), PART.hair); m.skin((u, v) => { const f = mix(-0.95, 0.95, u), r = mix(1.0, 1.75 - 0.35 * abs(f) ** 2, v); return [HEAD.x * 1.08 * sin(f) * mix(1, 1.12, v), HEAD.c + 0.105 - 0.05 * v - 0.05 * f * f * v, HEAD.z * cos(f) * r]; }, n(10), 2, PART.hair, [0, 1.2, 0]); },
  ];

  // A box with round edges, for any size: corners are moved by the shader, so one mesh fits all
  function roundBox(seg = 4) {
    const v = [], idx = [], cols = 4 * (seg + 1), rows = 2 * (seg + 1);
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const q = Math.floor(i / (seg + 1)) % 4, f = (q + (i % (seg + 1)) / seg) * PI / 2, low = j > seg, h = ((low ? j - 1 : j) / (2 * seg)) * PI; v.push(sin(h) * sin(f), cos(h), sin(h) * cos(f), [1, 1, -1, -1][q], low ? -1 : 1, [1, -1, -1, 1][q]); }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    for (const base of [0, (rows - 1) * (cols + 1)]) for (let i = 1; i < cols - 1; i++) idx.push(base, base + i, base + i + 1);
    return { v, i: idx };
  }

  /* ---------- colours of real people ---------- */

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const SKIN = ["#f0c39a", "#dfa878", "#cc8f5f", "#b87a4b", "#9c6238", "#7d4b2b", "#5e3822", "#e8b48c"];
  const HAIRS = ["#17120f", "#241a15", "#3a261b", "#0f0f14", "#8b8a8c", "#6a2f1c", "#d8452e", "#f2b531", "#1f9d8c", "#e9e4da", "#3d4fd1", "#c13b76"];
  const SHIRTS = ["#f4f1ec", "#23252e", "#e0503a", "#f0a72c", "#1f9d8c", "#3d4fd1", "#c13b76", "#7fb8e8", "#6b7a3a", "#8a2f3d", "#f6cfd6", "#4a3a8c", "#ff7a3d", "#dfe7f2"];

  /* ---------- shaders ---------- */

  const LIGHT = `
  uniform vec3 uKey, uSky, uBg, uBg2; uniform vec3 uSun; uniform float uEdge;
  vec3 ramp(float v, vec3 d, vec3 m, vec3 l) { v = clamp(v, 0., 1.); return v < .5 ? mix(d, m, v * 2.) : mix(m, l, v * 2. - 1.); }`;

  const PEOPLE_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aQ;   // aQ: part, how far along, side
  layout(location=3) in vec4 i0;   // x y z, body turn
  layout(location=4) in vec4 i1;   // phone up, phone lit, true colours, waving
  layout(location=5) in vec4 i2;   // phone colour, what it shows
  layout(location=6) in vec4 i3;   // head turn, head tilt, mood, cheering
  layout(location=7) in vec4 i4;   // skin, shirt, hair, features
  layout(location=8) in vec4 i5;   // block, fade into the background, old light to new light, seat
  layout(location=9) in vec4 i6;   // phase, size, stride, talking
  uniform mat4 uVP; uniform float uTime, uCalm; uniform vec3 uSkin[8], uHair[12], uShirt[14], uTone[18];
  out vec3 vN, vW, vL; out vec2 vS; flat out int vPart, vBits; flat out vec3 vSkin, vHair, vBeard, vShirt, vD, vM, vH, vPhone; flat out vec4 vA, vB; out float vT;
  mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
  void main() {
    int part = int(aQ.x + .5); float s = aQ.z, t = aQ.y, ph = i6.x, live = 1. - uCalm;
    float lift = i1.x, wave = i1.w, cheer = i3.w, sway = sin(uTime * .8 + ph) * .018 * live, breath = sin(uTime * 1.6 + ph * 3.) * .006 * live;
    vec3 p = aP, n = aN; vL = aP;
    vec3 rest = vec3(s * .13, .74, .30), up = vec3(s * .30, 1.13, .42), high = vec3(s * .50, 1.66 + .05 * sin(uTime * 10. + ph) * live, .08), hello = vec3(.47 + .12 * sin(uTime * 9. + ph) * live, 1.6, .16);
    vec3 S = vec3(s * .275, .985, .0), H = mix(mix(rest, up, lift), high, cheer); if (s > 0.) H = mix(H, hello, wave);
    if (i6.z > .001 || i5.w < -.5) { float g = sin(ph) * i6.z; H = mix(vec3(s * .17, .72, .36), vec3(s * .33, .55, -s * g * .3), step(.001, i6.z)); if (s > 0.) H = mix(H, hello, wave); H = mix(H, high, cheer); }
    float free = max(cheer, s > 0. ? wave : 0.); vec3 E = mix(S, H, .5) + vec3(s * .17, -.17, -.04) * (1. - .6 * free);
    if (part == 3) {
      vec3 a = mix(S, E, t), b = mix(E, H, t), T = normalize(b - a + 1e-4), U = normalize(cross(T, vec3(0., .2, 1.))), V = cross(T, U);
      n = U * aP.x + V * aP.y; p = mix(a, b, t) + n * mix(.072, .046, t); vL = vec3(p.xy, p.z);
    } else if (part == 4) { p += H; vL = p; }
    else if (part == 5) {
      float a = mix(2.5, 0., smoothstep(0., 1., lift)); vec3 C = mix(vec3(0., .78, .34), vec3(0., 1.2, .47), lift); 
      p.yz = rot(a) * p.yz; n.yz = rot(a) * n.yz; p = p * mix(.62, 1., lift) * (1. - cheer) + C;
    } else if (part == 1 || part == 2 || part == 9) {
      if (part == 9 && aP.y < 1.23 && abs(aP.x) < .1 && aP.z < .15) { } else {
        float pit = i3.y + breath * 2.; vec3 o = vec3(0., 1.14, 0.); p -= o; p.yz = rot(pit) * p.yz; n.yz = rot(pit) * n.yz; p.xz = rot(-i3.x) * p.xz; n.xz = rot(-i3.x) * n.xz; p += o;
      }
    } else if (part == 6) { float k = clamp(i5.w, 0., 1.); if (i5.w > 1.5) p.y = max(p.y, .02); p.y = mix(0., p.y, k); p.x *= k; }
    else if (part == 7 || part == 8) {
      float g = sin(ph + (s > 0. ? 3.14159 : 0.)) * i6.z, k = max(0., cos(ph + (s > 0. ? 3.14159 : 0.))) * i6.z;
      vec3 hip = vec3(s * .105, .60, .0), foot = vec3(s * .12, .07 + k * .13, g * .34), knee = mix(hip, foot, .5) + vec3(0., 0., .05 + k * .16);
      if (part == 7) { vec3 a = mix(hip, knee, t), b = mix(knee, foot, t), T = normalize(b - a), U = normalize(cross(T, vec3(0., 0., 1.))), V = cross(T, U); n = U * aP.x + V * aP.y; p = mix(a, b, t) + n * mix(.105, .07, t); }
      else p += foot + vec3(0., -.012, .045); vL = p;
    }
    if (part == 0) p.z += breath * smoothstep(.6, .95, p.y);
    if (part != 6 && part < 7 || part == 9) p.x += sway * p.y;
    p *= i6.y; p.xz = rot(-i0.w) * p.xz; n.xz = rot(-i0.w) * n.xz;
    vW = p + i0.xyz; vN = n; vPart = part; vS = aP.xy; vT = t;
    int b = int(i5.x + .5); vD = mix(uTone[b * 3], uTone[9 + b * 3], i5.z); vM = mix(uTone[b * 3 + 1], uTone[10 + b * 3], i5.z); vH = mix(uTone[b * 3 + 2], uTone[11 + b * 3], i5.z);
    vSkin = uSkin[int(i4.x + .5)]; vShirt = uShirt[int(i4.y + .5)]; vHair = uHair[int(i4.z + .5)]; vBeard = i4.z > 5.5 ? uHair[1] : vHair; vBits = int(i4.w + .5);
    vPhone = i2.rgb; vA = vec4(i1.xyz, i2.w); vB = vec4(i3.z, i6.w, i5.y, pow(max(0., sin(uTime * .55 + ph * 5.)), 160.) * live + step(1.5, i3.w));
    gl_Position = uVP * vec4(vW, 1.);
  }`;

  const PEOPLE_FS = `#version 300 es
  precision highp float;
  in vec3 vN, vW, vL; in vec2 vS; flat in int vPart, vBits; flat in vec3 vSkin, vHair, vBeard, vShirt, vD, vM, vH, vPhone; flat in vec4 vA, vB; in float vT;
  uniform vec3 uEye; uniform float uTime; ${LIGHT}
  out vec4 o;
  vec4 far(vec3 c) { return vec4(mix(c, gl_FragCoord.y < uEdge ? uBg2 : uBg, vB.z), 1.); }   // the last rows dissolve into the sky behind them
  float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
  float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  vec3 face(vec3 skin) {
    vec3 d = normalize((vL - vec3(0., 1.34, 0.)) / vec3(.205, .238, .214)); float x = atan(d.x, d.z), y = asin(clamp(d.y, -1., 1.)), ax = abs(x), px = max(fwidth(y), .002) * 1.1;
    vec3 c = skin, ink = mix(vBeard, vec3(.07, .04, .04), .6); if (d.z < 0.) return c;
    c = mix(c, skin * vec3(1.15, .66, .6), .34 * exp(-(pow(ax - .58, 2.) + pow(y + .17, 2.)) * 24.));
    if ((vBits & 1) != 0) { float top = mix(-.40, .04, smoothstep(.28, 1.0, ax)); c = mix(c, vBeard, .93 * smoothstep(px + .03, -px, y - top)); }
    if ((vBits & 9) != 0) c = mix(c, vBeard, .95 * smoothstep(px, -px, length(vec2(x * .24, y + .25 + x * x * .35)) - .058));
    float mood = vB.x, talk = vB.y, my = -.37 + mood * 2.3 * x * x - mood * .045, open = talk * (.10 + .05 * sin(uTime * 17.));
    float mouth = open > .01 ? length(vec2(x * .55, (y + .40) * 1.0)) - open : max(abs(y - my) - .021, ax - .2);
    c = mix(c, vec3(.36, .06, .08), smoothstep(px, -px, mouth) * (open > .01 ? 1. : .85)); if (open > .01) c = mix(c, vec3(1.), smoothstep(px, -px, max(mouth, -(y + .36 - open * .1))) * .9);
    float shut = clamp(vB.w, 0., 1.), eye = length(vec2(ax - .36, (y - .05) / mix(1.45, .14, shut))) - .066; c = mix(c, vec3(.06, .04, .05), smoothstep(px, -px, eye));
    c = mix(c, vec3(1.), smoothstep(px, -px, length(vec2(ax - .345 - .0 * x, y - .085)) - .019) * (1. - shut));
    c = mix(c, ink, .9 * smoothstep(px, -px, line(vec2(ax, y), vec2(.25, .235 + mood * .02), vec2(.47, .22 + mood * .015)) - .019));
    if ((vBits & 2) != 0) { float g = abs(length(vec2(ax - .36, y - .04)) - .165) - .016; g = min(g, max(abs(y - .06) - .014, ax - .2)); g = min(g, max(abs(y - .05) - .014, .52 - ax)); c = mix(c, vec3(.05, .05, .07), smoothstep(px, -px, g)); }
    if ((vBits & 4) != 0) c = mix(c, vec3(.75, .05, .1), smoothstep(px, -px, length(vec2(x, y - .36)) - .032));
    return c;
  }
  // What a phone shows, once you are close enough to see it
  float icon(vec2 p, float px) {
    int k = int(vA.w + .5); float d = 1.;
    if (k == 1) d = abs(length(p) - .13) - .022; else if (k == 2) { float a = atan(p.y, p.x) + uTime * 5.; d = max(abs(length(p) - .12) - .02, -.05 + .1 * step(1.2, mod(a, 6.2832))); }
    else if (k == 3) d = min(line(p, vec2(-.11, .0), vec2(-.03, -.09)), line(p, vec2(-.03, -.09), vec2(.13, .10))) - .026;
    else if (k == 4) d = min(line(p, vec2(-.09), vec2(.09)), line(p, vec2(-.09, .09), vec2(.09, -.09))) - .026;
    return smoothstep(px, -px, d);
  }
  void main() {
    vec3 N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0. && vPart == 2) N = -N;
    vec3 base; float ao = 1., gloss = 0., nat = vA.z, glow = vA.y;
    if (vPart == 5) {
      bool front = vT > .75; float px = fwidth(vS.y), rim = rbox(vS, vec2(.31, .49), .1), scr = rbox(vS, vec2(.275, .455), .07);
      vec3 dark = vec3(.10, .10, .13), cover = mix(dark, vShirt.gbr * .62, step(.3, fract(dot(vShirt, vec3(7.1, 3.7, 5.3)) + dot(vSkin, vec3(13., 7., 3.))))), shell = mix(ramp(.13, vD, vM, vH), front ? dark : mix(dark, cover, nat), max(nat, glow * .6)), c = shell * (.7 + .5 * max(dot(N, uSun), 0.));
      if (front) { float in_ = smoothstep(px, -px, scr); vec3 off = shell * .55 + .05 * smoothstep(.02, .0, abs(vS.x + vS.y * .4 - .05) - .09); vec3 on = vPhone * (1. - .55 * icon(vS * vec2(1., 1.), px)); c = mix(c, mix(off, on, glow), in_); }
      else if (vT < .25) { float cam = length(vS - vec2(-.17, .33)) - .062; c = mix(c, c * .4, smoothstep(px, -px, cam)); }
      o = far(c); return;
    }
    if (vPart == 6) { vec3 c = ramp(.10 + .10 * vT, vD, vM, vH) * mix(.55, 1., vT); o = far(c); return; }
    if (vPart == 0) { base = vShirt; int k = vBits >> 4; if (k == 1) base = mix(base, vec3(.96), step(.5, fract(vL.y * 9.)) * .85); else if (k == 2) base = mix(base, vHair, smoothstep(.035, .03, abs(vL.x)) * step(0., N.z)); else if (k == 3) base *= mix(1., .72, step(.5, fract(vL.x * 7.)) * .7); ao = smoothstep(.15, .98, vL.y) * .8 + .2; ao *= .72 + .28 * smoothstep(.02, .16, length(vL.xz) + max(0., 1.0 - vL.y)); }
    else if (vPart == 3) { base = vT < (vBits >= 48 ? .96 : .52) ? vShirt : vSkin; ao = .55 + .45 * smoothstep(.5, 1.1, vL.y); }
    else if (vPart == 1) { base = face(vSkin); ao = .82 + .18 * smoothstep(1.12, 1.3, vL.y); }
    else if (vPart == 2) {
      base = vHair; int k = vBits >> 4;
      if (k == 4) { vec3 d = normalize((vL - vec3(0., 1.33, 0.)) / vec3(.205, .238, .214)); float x = atan(d.x, d.z), y = asin(clamp(d.y, -1., 1.)), e = length(vec2(x / .82, (y - .02) / .72)) - 1.; if (e < 0. && vL.z > 0. && vL.y > 1.15) discard; ao = .62 + .38 * smoothstep(0., .16, e); ao *= .75 + .25 * smoothstep(.93, 1.2, vL.y); }
      else if (k == 5) { float a = atan(vL.x, vL.z + .02); ao = .72 + .28 * smoothstep(.0, .35, abs(fract((vL.y - 1.3) * 9. + abs(a) * .9) - .5)); }
      else { gloss = .22; ao = .8 + .2 * smoothstep(1.2, 1.5, vL.y); }
    }
    else if (vPart == 7) { base = vec3(.13, .16, .27); ao = .75 + .25 * smoothstep(.6, .3, vL.y); } else if (vPart == 8) { base = vL.y < .035 ? vec3(.95) : vec3(.93, .92, .9); }
    else base = vPart == 4 ? vSkin : vSkin * .93;
    if (vPart == 9 && vL.y < 1.2) ao *= .62;
    float dif = clamp(dot(N, uSun) * .62 + .38, 0., 1.), sky = .5 + .5 * N.y, fr = pow(1. - max(dot(N, V), 0.), 3.), spec = pow(max(dot(N, normalize(uSun + V)), 0.), 40.) * gloss;
    float lum = dot(base, vec3(.34, .52, .14)), v = (lum * .82 + .10) * (.30 + .92 * dif) * ao + fr * .16 + spec * .5;
    vec3 duo = ramp(v, vD, vM, vH), real = base * (uKey * dif * 1.08 + uSky * sky * .5) * ao + uSky * fr * .22 + spec, c = mix(duo, real, nat);
    // The phone lights whoever is holding it
    vec3 L = vec3(0., mix(.8, 1.2, vA.x), .62) - vL; float near = glow * exp(-dot(L, L) * 4.5); c += vPhone * near * (.25 + .5 * base) * mix(.55, .8, nat);
    o = far(c);
  }`;

  const BOX_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aN; layout(location=1) in vec3 aC;
  layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3;   // centre + turn, half size + radius, colour + glow, tilt
  uniform mat4 uVP; out vec3 vN, vW; flat out vec4 vC;
  void main() { float r = min(i1.w, min(i1.x, min(i1.y, i1.z))); vec3 p = aC * (i1.xyz - r) + aN * r, n = aN; float s = sin(i3.x), c = cos(i3.x); p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz; s = sin(-i0.w); c = cos(-i0.w); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; vW = p + i0.xyz; vN = n; vC = i2; gl_Position = uVP * vec4(vW, 1.); }`;
  const BOX_FS = `#version 300 es
  precision highp float; in vec3 vN, vW; flat in vec4 vC; uniform vec3 uEye; ${LIGHT} out vec4 o;
  void main() { vec3 N = normalize(vN), V = normalize(uEye - vW); float dif = clamp(dot(N, uSun) * .62 + .38, 0., 1.), fr = pow(1. - max(dot(N, V), 0.), 3.); vec3 c = vC.rgb * (uKey * dif * 1.05 + uSky * (.5 + .5 * N.y) * .5) + uSky * fr * .15; o = vec4(mix(c, vC.rgb * (.92 + .2 * dif), clamp(vC.a, 0., 1.)), 1.); }`;

  // Light, requests and shadows are all the same thing: a soft stroke from a to b
  const STROKE_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 aP; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2;   // a + radius, b + softness, colour + cover
  uniform mat4 uVP; uniform vec2 uView; out vec2 vP; flat out float vLen; flat out vec4 vC; flat out float vSoft;
  void main() {
    vC = i2; vSoft = abs(i1.w);
    if (i1.w < 0.) { vec3 c = (i0.xyz + i1.xyz) * .5, h = (i1.xyz - i0.xyz) * .5; vLen = 0.; vP = aP; vec3 w = c + vec3(aP.x * max(i0.w, abs(h.x)), 0., aP.y * max(i0.w * .8, abs(h.z))); gl_Position = uVP * vec4(w, 1.); return; }
    vec4 a = uVP * vec4(i0.xyz, 1.), b = uVP * vec4(i1.xyz, 1.); vec2 pa = a.xy / a.w * uView, pb = b.xy / b.w * uView, d = pb - pa; float l = length(d), r = max(i0.w * uVP[1][1] / a.w * uView.y * 1., 1.6); r = i0.w > 0. ? r : -i0.w;
    d = l > .5 ? d / l : vec2(1., 0.); if (l <= .5) l = 0.; vec2 n = vec2(-d.y, d.x); vLen = l / r; vP = vec2(mix(-1., vLen + 1., aP.x * .5 + .5), aP.y);
    vec2 q = pa + d * vP.x * r + n * vP.y * r; float w = mix(a.w, b.w, .5), z = mix(a.z / a.w, b.z / b.w, .5); gl_Position = vec4(q / uView * w, z * w, w);
  }`;
  const STROKE_FS = `#version 300 es
  precision highp float; in vec2 vP; flat in float vLen; flat in vec4 vC; flat in float vSoft; out vec4 o;
  void main() { float d = length(vec2(vP.x - clamp(vP.x, 0., vLen), vP.y)), k = vSoft > 1.5 ? exp(-d * d * 4.) * smoothstep(1., .6, d) : smoothstep(1., 1. - max(vSoft, fwidth(d) * 1.5), d), tail = vLen > 0. ? mix(1., .0, clamp(vP.x / vLen, 0., 1.)) : 1.; k *= tail; o = vec4(vC.rgb * k, vC.a * k); }`;

  /* ---------- the renderer ---------- */

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
    const program = (vs, fs) => {
      const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p["log" + type] = s; }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(p["log" + gl.VERTEX_SHADER]), gl.getShaderInfoLog(p["log" + gl.FRAGMENT_SHADER])].join("\n"));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u };
    };
    const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    const point = (loc, size, stride, at, each = 0) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(loc, each); };
    const live = () => gl.createBuffer(), folk = live(), one = live(), boxes = live(), strokes = live();

    const people = program(PEOPLE_VS, PEOPLE_FS), box = program(BOX_VS, BOX_FS), stroke = program(STROKE_VS, STROKE_FS);
    function solid(mesh, inst) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(new Float32Array(mesh.v)); point(0, 3, 9, 0); point(1, 3, 9, 3); point(2, 3, 9, 6); buffer(new Uint16Array(mesh.i), gl.ELEMENT_ARRAY_BUFFER);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let k = 0; k < 7; k++) point(3 + k, 4, STRIDE, k * 4, 1); return { vao, n: mesh.i.length, inst };
    }
    const hairMesh = (make, k) => { const m = new Mesh(); make(m, (x) => Math.round(x * k)); return m; };
    const LOD = [false, true].map((hi) => ({ body: solid(body(hi), folk), hair: HAIR.map((h) => solid(hairMesh(h, hi ? 2.2 : 1), folk)) })), self = { body: solid(body(true, true), one), hair: solid(hairMesh(HAIR[1], 2.4), one) };
    const rb = roundBox(), boxVao = gl.createVertexArray(); gl.bindVertexArray(boxVao); buffer(new Float32Array(rb.v)); point(0, 3, 6, 0); point(1, 3, 6, 3); buffer(new Uint16Array(rb.i), gl.ELEMENT_ARRAY_BUFFER); gl.bindBuffer(gl.ARRAY_BUFFER, boxes); for (let k = 0; k < 4; k++) point(2 + k, 4, 16, k * 4, 1);
    const strokeVao = gl.createVertexArray(); gl.bindVertexArray(strokeVao); buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); point(0, 2, 2, 0); gl.bindBuffer(gl.ARRAY_BUFFER, strokes); for (let k = 0; k < 3; k++) point(1 + k, 4, 12, k * 4, 1);
    gl.bindVertexArray(null);

    const flat = (list) => new Float32Array(list.flatMap(hex)); gl.useProgram(people.p); gl.uniform3fv(people.u.uSkin, flat(SKIN)); gl.uniform3fv(people.u.uHair, flat(HAIRS)); gl.uniform3fv(people.u.uShirt, flat(SHIRTS));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    const fill = (buf, data, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW); };
    const lit = (p, f) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, f.vp); if (p.u.uEye) gl.uniform3fv(p.u.uEye, f.eye); if (p.u.uKey) { gl.uniform3fv(p.u.uKey, f.key); gl.uniform3fv(p.u.uSky, f.sky); gl.uniform3fv(p.u.uSun, f.sun); } if (p.u.uBg) { gl.uniform3fv(p.u.uBg, f.bg[0]); gl.uniform3fv(p.u.uBg2, f.bg[1]); gl.uniform1f(p.u.uEdge, f.edge); } };
    const group = (g, n, first = 0) => { if (!n) return; gl.bindVertexArray(g.vao); if (first !== g.first) { gl.bindBuffer(gl.ARRAY_BUFFER, g.inst); for (let k = 0; k < 7; k++) gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, STRIDE * 4, (first * STRIDE + k * 4) * 4); g.first = first; } gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, n); };

    function draw(f) {
      if (gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      lit(people, f); gl.uniform1f(people.u.uTime, f.time); gl.uniform1f(people.u.uCalm, f.calm ? 1 : 0); gl.uniform3fv(people.u.uTone, f.tones);
      if (f.count) { fill(folk, f.folk, f.count * STRIDE); const set = LOD[f.close ? 1 : 0]; group(set.body, f.count); f.runs.forEach(([first, n], h) => { if (HAIR[h]) group(set.hair[h], n, first); }); }
      if (f.self) { gl.uniform3fv(people.u.uKey, f.lamp); gl.uniform3fv(people.u.uSky, f.air); fill(one, f.self, STRIDE); group(self.body, 1); group(self.hair, 1); }
      if (f.boxCount) { fill(boxes, f.boxes, f.boxCount * 16); lit(box, f); gl.bindVertexArray(boxVao); gl.drawElementsInstanced(gl.TRIANGLES, rb.i.length, gl.UNSIGNED_SHORT, 0, f.boxCount); }
      if (f.strokeCount) { fill(strokes, f.strokes, f.strokeCount * 12); gl.enable(gl.BLEND); gl.depthMask(false); gl.useProgram(stroke.p); gl.uniformMatrix4fv(stroke.u.uVP, false, f.vp); gl.uniform2f(stroke.u.uView, canvas.width / 2, canvas.height / 2); gl.bindVertexArray(strokeVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.strokeCount); }
    }
    return { gl, draw };
  }

  /* ---------- the camera ----------
     `at` is a point in the world, `on` is where it has to appear on screen (pixels),
     `scale` is how many pixels one unit takes there. The picture is shifted, not
     turned, so people stay upright wherever the layout puts them. */
  function camera({ w, h, at, on, scale, yaw = 0, pitch = 0.15, fov = 0.46 }) {
    const f = 1 / tan(fov / 2), dist = h * f / (2 * scale), cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), a = f * h / w;
    const eye = [at[0] + sy * cp * dist, at[1] + sp * dist, at[2] + cy * cp * dist], X = [cy, 0, -sy], Z = [sy * cp, sp, cy * cp], Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    const d = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]), near = 1, far = dist + 90, zz = (far + near) / (near - far), zw = 2 * far * near / (near - far), ox = (on[0] / w) * 2 - 1, oy = 1 - (on[1] / h) * 2;
    const V = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], T = [d(X), d(Y), d(Z)], vp = new Float32Array(16);
    for (let c = 0; c < 4; c++) { const x = c < 3 ? V[c * 3] : T[0], y = c < 3 ? V[c * 3 + 1] : T[1], z = c < 3 ? V[c * 3 + 2] : T[2], one = c < 3 ? 0 : 1; vp[c * 4] = a * x - ox * z; vp[c * 4 + 1] = f * y - oy * z; vp[c * 4 + 2] = zz * z + zw * one; vp[c * 4 + 3] = -z; }
    const project = (x, y, z) => { const q = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / q * 0.5 + 0.5) * w, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / q * 0.5) * h, (h * f) / (2 * q)]; };
    return { vp, eye, project, dist };
  }

  return { create, camera, hex, STRIDE, HAIRS, SHIRTS, SKIN, styles: HAIR.length, mix, sat, smooth };
})();
