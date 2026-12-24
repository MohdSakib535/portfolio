/* light.js
   Real light on a flat page. Everything solid (letters, cards, marbles) is drawn
   into a small picture, a jump flood turns that into distances, and radiance
   cascades carry the light around it, so a marble throws coloured light and a
   letter throws a true shadow. Plain WebGL2, no libraries. */
const Light = (() => {
  "use strict";

  const VERT = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;

  // One rounded box per instance: a marble, a card and a rail are all the same shape
  const SHAPE_VERT = `#version 300 es
in vec2 q; in vec4 aBox, aForm, aGlow, aSkin; uniform vec2 uView; uniform float uPad;
out vec2 l; flat out vec4 box, form, glow, skin;
void main(){
  box = aBox; form = aForm; glow = aGlow; skin = aSkin;
  vec2 h = aBox.zw + uPad; l = (q * 2. - 1.) * h; float c = cos(aForm.y), s = sin(aForm.y);
  vec2 p = aBox.xy + mat2(c, s, -s, c) * l; vec2 n = p / uView; gl_Position = vec4(n.x * 2. - 1., 1. - n.y * 2., 0., 1.);
}`;

  const SDF = `
float rbox(vec2 p, vec2 h, float r){ vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }`;

  // form: corner radius, angle, solid, look · glow: colour, power
  const SHAPE_SCENE = `#version 300 es
precision highp float; in vec2 l; flat in vec4 box, form, glow, skin; uniform float uCell; out vec4 o; ${SDF}
void main(){
  if (form.z < .5) discard; float d = rbox(l, box.zw, form.x); float a = clamp(.5 - d / uCell, 0., 1.); if (a < .5) discard;
  o = vec4(glow.rgb * glow.a, 1.);
}`;

  const WORD_VERT = `#version 300 es
in vec2 q; in vec4 aBox, aUv, aGlow; in float aTurn; uniform vec2 uView;
out vec2 uv; flat out vec4 glow; out vec2 w; flat out float turn;
void main(){
  uv = mix(aUv.xy, aUv.zw, q); glow = aGlow; turn = aTurn; vec2 l = (q - .5) * aBox.zw; float c = cos(aTurn), s = sin(aTurn);
  vec2 p = aBox.xy + mat2(c, s, -s, c) * l; w = p; vec2 n = p / uView; gl_Position = vec4(n.x * 2. - 1., 1. - n.y * 2., 0., 1.);
}`;
  const WORD_SCENE = `#version 300 es
precision highp float; in vec2 uv; flat in vec4 glow; uniform sampler2D uInk; out vec4 o;
void main(){ float a = texture(uInk, uv).r; if (a < .5) discard; o = vec4(glow.rgb * glow.a, 1.); }`;

  const SEED = `#version 300 es
precision highp float; precision highp isampler2D; uniform sampler2D uScene; out ivec4 o;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); o = texelFetch(uScene, c, 0).a > .5 ? ivec4(c, 0, 0) : ivec4(-1); }`;

  const FLOOD = `#version 300 es
precision highp float; precision highp isampler2D; uniform isampler2D uSeed; uniform int uStep; out ivec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), size = textureSize(uSeed, 0), best = ivec2(-1); float d = 1e12;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 n = c + ivec2(x, y) * uStep; if (n.x < 0 || n.y < 0 || n.x >= size.x || n.y >= size.y) continue;
    ivec2 s = texelFetch(uSeed, n, 0).xy; if (s.x < 0) continue; vec2 v = vec2(s - c); float e = dot(v, v); if (e < d) { d = e; best = s; }
  }
  o = ivec4(best, 0, 0);
}`;

  const FAR = `#version 300 es
precision highp float; precision highp isampler2D; uniform isampler2D uSeed; out vec4 o;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy), s = texelFetch(uSeed, c, 0).xy; o = vec4(s.x < 0 ? 63. : min(63., distance(vec2(s), vec2(c))), 0., 0., 1.); }`;

  // One cascade: many short rays close to the probe grid, or few probes with many long rays
  const CASCADE = `#version 300 es
precision highp float; precision highp isampler2D;
uniform sampler2D uScene, uFar, uUpper; uniform isampler2D uSeed; uniform vec2 uSize; uniform vec3 uSky; uniform float uLevel, uBase, uLap, uDither, uFade; uniform bool uTop; out vec4 o;
const float TAU = 6.28318530718;
// Light on a flat page would reach too far, so it also fades with the way it has come
vec4 march(vec2 p, vec2 d, float len, float from){
  float t = 0.;
  for (int i = 0; i < 26; i++) {
    vec2 q = p + d * t; if (q.x < 0. || q.y < 0. || q.x >= uSize.x || q.y >= uSize.y) return vec4(0.);
    float s = texture(uFar, q / uSize).r;
    if (s < .72) { ivec2 at = texelFetch(uSeed, ivec2(q), 0).xy; return vec4(at.x < 0 ? vec3(0.) : texelFetch(uScene, at, 0).rgb / (1. + (from + t) * uFade), 1.); }
    t += s; if (t >= len) break;
  }
  return vec4(0.);
}
void main(){
  float n = exp2(uLevel), rays = 4. * n * n, from = uBase * (n * n - 1.) / 3., len = uBase * n * n;
  ivec2 block = ivec2(uSize) / int(n), c = ivec2(gl_FragCoord.xy), b = c / block; vec2 p = (vec2(c - b * block) + .5) * n;
  float group = float(b.x) + float(b.y) * n, m = n * 2.; vec2 wide = uSize / m, at = clamp(p / m, vec2(.5), wide - .5); vec3 sum = vec3(0.);
  for (int i = 0; i < 4; i++) {
    float k = group * 4. + float(i), a = (k + uDither) * TAU / rays; vec2 d = vec2(cos(a), sin(a)); vec4 hit = march(p + d * from, d, uTop ? 1200. : len + m * uLap, from);
    if (hit.a < .5) hit.rgb = uTop ? uSky : texture(uUpper, (vec2(mod(k, m), floor(k / m)) * wide + at) / uSize).rgb;
    sum += hit.rgb;
  }
  o = vec4(sum * .25, 1.);
}`;

  // Each frame aims its rays a little differently; the average is smooth and leaves a short afterglow
  const SETTLE = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uNew, uOld; uniform vec2 uShift; uniform float uFresh; out vec4 o;
void main(){ vec3 a = texture(uNew, uv).rgb; vec2 q = uv + uShift; bool out_ = q.y < 0. || q.y > 1.; o = vec4(out_ ? a : mix(texture(uOld, q).rgb, a, uFresh), 1.); }`;

  const LOOK = `
uniform sampler2D uLight; uniform vec2 uView, uLit; uniform float uCell; uniform vec4 uTone;
uniform vec4 uLamp[6]; uniform vec3 uTint[6];
vec3 lit(vec2 p){ return texture(uLight, vec2(p.x / uCell, uLit.y - p.y / uCell) / uLit).rgb; }
vec3 over(vec2 p){ vec3 s = vec3(0.); for (int i = 0; i < 6; i++) { vec2 v = p - uLamp[i].xy; s += uTint[i] * uLamp[i].w / (1. + dot(v, v) / (uLamp[i].z * uLamp[i].z)); } return s; }
// Bright light keeps its own hue instead of running to yellow or cyan
vec3 film(vec3 x){ float m = max(x.r, max(x.g, x.b)) + 1e-5; x = mix(pow(1. - exp(-x), vec3(uTone.y)), x / m * pow(1. - exp(-m), uTone.y), .72); float g = dot(x, vec3(.3, .5, .2)); return max(vec3(0.), mix(vec3(g), x, uTone.w)); }
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

  const FLOOR = `#version 300 es
precision highp float; in vec2 uv; uniform vec3 uFloor; uniform float uTop, uPins, uTime; out vec4 o; ${LOOK}
void main(){
  vec2 p = vec2(uv.x, 1. - uv.y) * uView; vec3 L = lit(p);
  vec2 g = mod(vec2(p.x - uView.x * .5, p.y + uTop), 28.) - 14.; float r = length(g), pin = smoothstep(1.9, .9, r);
  vec3 col = uFloor + film(L * uTone.x) * uTone.z * (1. + .75 * pin * uPins) + pin * uPins * .022;
  o = vec4(col + (grain(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 160., 1.);
}`;

  // Looks: 1 marble, 2 card, 3 glass rod, 4 flat, 5 open glass
  const SHAPE_FACE = `#version 300 es
precision highp float; in vec2 l; flat in vec4 box, form, glow, skin; uniform float uPx; out vec4 o; ${SDF} ${LOOK}
void main(){
  float look = form.w; if (look < .5) discard; float d = look > 4.5 ? -l.y - box.w : rbox(l, box.zw, form.x), a = clamp(.5 - d / uPx, 0., 1.); if (a <= 0.) discard;
  float c = cos(form.y), s = sin(form.y); mat2 turn = mat2(c, s, -s, c); vec2 p = box.xy + turn * l;
  vec2 e = vec2(.6, 0.); vec2 n = vec2(rbox(l + e.xy, box.zw, form.x) - rbox(l - e.xy, box.zw, form.x), rbox(l + e.yx, box.zw, form.x) - rbox(l - e.yx, box.zw, form.x));
  n = turn * normalize(n + 1e-5);
  if (look < 1.5) {                                   // a glowing marble
    vec2 m = l / box.zw; float r = length(m); vec3 col = skin.rgb * (1.04 - .3 * r * r) + pow(max(0., 1. - length(m - vec2(-.34, -.4)) * 1.55), 2.) * .55;
    o = vec4(col, 1.) * a * skin.a;
  } else if (look < 2.5) {                            // a card, its edge catching whatever light is outside
    vec3 out1 = film(lit(p + n * (5. - d)) * 1.5), out2 = film(lit(p + n * (14. - d)) * .9); float edge = smoothstep(1.7, .5, -d), soft = exp(d / 26.);
    vec3 col = skin.rgb + out2 * soft * .17 + over(p) * .1 + edge * (.085 + out1 * .95); o = vec4(col + (grain(gl_FragCoord.xy) - .5) / 200., 1.) * a * skin.a;
  } else if (look < 3.5) {                            // a glass rod
    vec3 near = film(lit(p + n * (4. - d)) * 1.2); float edge = smoothstep(1.8, .4, -d); o = vec4(min(vec3(.34) + near, 1.), 1.) * a * skin.a * mix(.34, 1., edge);
  } else if (look < 4.5) { o = vec4(skin.rgb, 1.) * a * skin.a; }
  else {                                              // a jar: straight up at the top, where it is open
    vec2 h = vec2(box.z, box.w + form.x), q = l + vec2(0., form.x); float w = 4.5, e2 = rbox(q, h - w, form.x - w), ring = abs(e2) - w, cover = clamp(.5 - ring / uPx, 0., 1.), in_ = clamp(.5 - e2 / uPx, 0., 1.);
    vec3 near = film(lit(p) * 1.1); float edge = smoothstep(2., .5, -ring), shine = smoothstep(.16, 0., abs(l.x / box.z + .78)) * smoothstep(-1., -.2, -l.y / box.w); float k = cover * mix(.3, .95, edge) + (1. - cover) * in_ * (.035 + shine * .05);
    o = vec4(min(mix(vec3(.4), skin.rgb, .35) + near * .8, 1.), 1.) * k * a * skin.a;
  }
}`;

  // The big letters: a solid face with an edge that takes the light around it
  const WORD_FACE = `#version 300 es
precision highp float; in vec2 uv, w; flat in vec4 glow; flat in float turn; uniform sampler2D uInk, uShape; uniform vec2 uTexel; uniform float uAmbient; uniform vec3 uFace; out vec4 o; ${LOOK}
void main(){
  float a = texture(uInk, uv).r; if (a <= .003) discard;
  vec2 e = uTexel * 3.; float d = texture(uShape, uv).r; vec2 g = vec2(texture(uShape, uv + vec2(e.x, 0.)).r - texture(uShape, uv - vec2(e.x, 0.)).r, texture(uShape, uv + vec2(0., e.y)).r - texture(uShape, uv - vec2(0., e.y)).r);
  float c = cos(turn), s = sin(turn); vec2 n = mat2(c, s, -s, c) * (g / max(length(g), 1e-4)); float deep = max(0., -d);
  vec3 near = film((lit(w + n * (deep + 9.)) + lit(w + n * (deep + 13.))) * .9), wide = film(lit(w + n * (deep + 26.)) * 1.4);
  float bevel = smoothstep(11., 0., deep), up = .5 - n.y * .5;
  vec3 col = uFace * uAmbient; col += (uFace - col) * min(over(w), 1.); col *= mix(1., .5 + .42 * up, bevel * bevel); col = mix(col, max(col, near), bevel * .8) + near * bevel * .22 + wide * exp(-deep / 18.) * .1;
  o = vec4(min(col, 1.) + (grain(gl_FragCoord.xy) - .5) / 255., 1.) * a;
}`;

  function start(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) return null;
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;

    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + src); return s; };
    const program = (vs, fs) => {
      const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); }
      return { p, u, at: (n) => gl.getAttribLocation(p, n) };
    };
    let P; try { P = { shapeScene: program(SHAPE_VERT, SHAPE_SCENE), wordScene: program(WORD_VERT, WORD_SCENE), seed: program(VERT, SEED), flood: program(VERT, FLOOD), far: program(VERT, FAR), cascade: program(VERT, CASCADE), settle: program(VERT, SETTLE), floor: program(VERT, FLOOR), shapeFace: program(SHAPE_VERT, SHAPE_FACE), wordFace: program(WORD_VERT, WORD_FACE) }; } catch (e) { console.warn("light.js:", e.message); return null; }

    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = (prog, buffer, stride, parts) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const at = prog.at("q"); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      if (buffer) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); for (const [name, n, off] of parts) { const a = prog.at(name); if (a < 0) continue; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(a, 1); } }
      gl.bindVertexArray(null); return v;
    };
    const shapeBuf = gl.createBuffer(), wordBuf = gl.createBuffer(), S = 16, W = 13;
    const shapeParts = [["aBox", 4, 0], ["aForm", 4, 4], ["aGlow", 4, 8], ["aSkin", 4, 12]], wordParts = [["aBox", 4, 0], ["aUv", 4, 4], ["aGlow", 4, 8], ["aTurn", 1, 12]];
    const V = { full: vao(P.seed, null), shapeScene: vao(P.shapeScene, shapeBuf, S, shapeParts), shapeFace: vao(P.shapeFace, shapeBuf, S, shapeParts), wordScene: vao(P.wordScene, wordBuf, W, wordParts), wordFace: vao(P.wordFace, wordBuf, W, wordParts) };
    // Every full-screen program must find q in the same place
    for (const k of ["flood", "far", "cascade", "settle", "floor"]) V[k] = vao(P[k], null);

    const MAX = 900; let shapes = new Float32Array(MAX * S), words = new Float32Array(200 * W), nShape = 0, nWord = 0;
    const target = (w, h, inner, filter) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
    };
    const drop = (x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } };
    let T = {}, fresh = true, turn = 0, lastTop = 0, view = { w: 1, h: 1, dpr: 1, cell: 2, lw: 1, lh: 1, levels: 5 };

    function size(w, h, dpr, cell) {
      const levels = 5, m = 1 << (levels - 1), lw = Math.ceil(w / cell / m) * m, lh = Math.ceil(h / cell / m) * m;
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      if (lw !== view.lw || lh !== view.lh) {
        Object.values(T).forEach(drop); const L = gl.LINEAR, N = gl.NEAREST;
        T = { scene: target(lw, lh, gl.RGBA16F, N), a: target(lw, lh, gl.RG16I, N), b: target(lw, lh, gl.RG16I, N), far: target(lw, lh, gl.R16F, L), c: target(lw, lh, gl.RGBA16F, L), d: target(lw, lh, gl.RGBA16F, L), e: target(lw, lh, gl.RGBA16F, L), f: target(lw, lh, gl.RGBA16F, L) }; fresh = true;
      }
      view = { w, h, dpr, cell, lw, lh, levels };
    }

    const picture = (source, filter = gl.LINEAR) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (source.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, source.width, source.height, 0, gl.RED, gl.FLOAT, source.data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return { t, w: source.width, h: source.height, drop: () => gl.deleteTexture(t) };
    };

    const tex = (loc, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
    const into = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
    const full = (v) => { gl.bindVertexArray(v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

    /* The frame: `scene.words` are groups that share one picture of their ink */
    const lamp = new Float32Array(24), tint = new Float32Array(18);
    function draw(scene) {
      const { lw, lh, cell, levels } = view;
      nShape = Math.min(MAX, scene.shapes.length / S); gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuf); gl.bufferData(gl.ARRAY_BUFFER, scene.shapes.subarray(0, nShape * S), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf); gl.bufferData(gl.ARRAY_BUFFER, scene.words, gl.DYNAMIC_DRAW);

      // The light grid is a little larger than the view, in whole blocks
      gl.disable(gl.BLEND); into(T.scene); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(P.wordScene.p); gl.uniform2f(P.wordScene.u.uView, lw * cell, lh * cell); gl.bindVertexArray(V.wordScene);
      for (const g of scene.groups) if (g.solid && g.count) { tex(P.wordScene.u.uInk, 0, g.ink.t); point(P.wordScene, wordParts, W, g.first); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.count); }
      gl.useProgram(P.shapeScene.p); gl.uniform2f(P.shapeScene.u.uView, lw * cell, lh * cell); gl.uniform1f(P.shapeScene.u.uPad, cell); gl.uniform1f(P.shapeScene.u.uCell, cell);
      gl.bindVertexArray(V.shapeScene); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nShape);

      gl.useProgram(P.seed.p); tex(P.seed.u.uScene, 0, T.scene.t); into(T.a); full(V.full); let from = T.a, to = T.b;
      gl.useProgram(P.flood.p); for (let step = 32; step >= 1; step >>= 1) { tex(P.flood.u.uSeed, 0, from.t); gl.uniform1i(P.flood.u.uStep, step); into(to); full(V.flood); [from, to] = [to, from]; }
      gl.useProgram(P.far.p); tex(P.far.u.uSeed, 0, from.t); into(T.far); full(V.far);

      const C = P.cascade.u; gl.useProgram(P.cascade.p); tex(C.uScene, 0, T.scene.t); tex(C.uFar, 1, T.far.t); tex(C.uSeed, 2, from.t); gl.uniform2f(C.uSize, lw, lh); gl.uniform1f(C.uBase, scene.base || 1); gl.uniform1f(C.uLap, .2); gl.uniform1f(C.uFade, cell / (scene.reach || 120)); turn = (turn + .61803398875) % 1; gl.uniform1f(C.uDither, turn); gl.uniform3fv(C.uSky, scene.sky); let out = T.c, old = T.d;
      for (let n = levels - 1; n >= 0; n--) { gl.uniform1f(C.uLevel, n); gl.uniform1i(C.uTop, n === levels - 1 ? 1 : 0); tex(C.uUpper, 3, old.t); into(out); full(V.cascade); [out, old] = [old, out]; }
      gl.useProgram(P.settle.p); tex(P.settle.u.uNew, 0, old.t); tex(P.settle.u.uOld, 1, T.e.t); gl.uniform2f(P.settle.u.uShift, 0, (lastTop - scene.top) / cell / lh); gl.uniform1f(P.settle.u.uFresh, fresh ? 1 : scene.fresh ?? .34); into(T.f); full(V.settle); [T.e, T.f] = [T.f, T.e]; fresh = false; lastTop = scene.top;
      const light = T.e;

      lamp.fill(0); tint.fill(0); for (let i = 0; i < 6; i++) { const k = scene.lamps[i]; if (k) { lamp.set([k.x, k.y, k.reach, k.power], i * 4); tint.set(k.colour, i * 3); } else lamp[i * 4 + 2] = 1; }
      into(null); const common = (u) => { tex(u.uLight, 0, light.t); gl.uniform2f(u.uView, scene.w, scene.h); gl.uniform2f(u.uLit, lw, lh); gl.uniform1f(u.uCell, cell); gl.uniform4fv(u.uTone, scene.tone || [10, .95, .64, 1.25]); if (u.uLamp) { gl.uniform4fv(u.uLamp, lamp); gl.uniform3fv(u.uTint, tint); } };
      gl.useProgram(P.floor.p); common(P.floor.u); gl.uniform3fv(P.floor.u.uFloor, scene.floor); gl.uniform1f(P.floor.u.uTop, scene.top); gl.uniform1f(P.floor.u.uPins, scene.pins ?? 1); gl.uniform1f(P.floor.u.uTime, scene.time); full(V.floor);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const F = P.wordFace.u; let ready = false;
      for (const g of scene.groups) if (g.face && g.count) {
        if (!ready) { gl.useProgram(P.wordFace.p); common(F); gl.bindVertexArray(V.wordFace); ready = true; }
        tex(F.uInk, 1, g.face.t); tex(F.uShape, 2, g.shape.t); gl.uniform2f(F.uTexel, 1 / g.shape.w, 1 / g.shape.h); gl.uniform1f(F.uAmbient, g.ambient); gl.uniform3fv(F.uFace, g.tone || [0.96, 0.96, 0.95]);
        point(P.wordFace, wordParts, W, g.first); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.count);
      }
      gl.useProgram(P.shapeFace.p); common(P.shapeFace.u); gl.uniform1f(P.shapeFace.u.uPad, 2); gl.uniform1f(P.shapeFace.u.uPx, 1 / view.dpr); gl.bindVertexArray(V.shapeFace); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nShape);
      gl.bindVertexArray(null);
    }
    // Draw a run of instances that does not start at zero
    function point(prog, parts, stride, first) { gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf); for (const [name, n, off] of parts) { const a = prog.at(name); if (a >= 0) gl.vertexAttribPointer(a, n, gl.FLOAT, false, stride * 4, (first * stride + off) * 4); } }

    return { gl, size, draw, picture, S, W, get view() { return view; } };
  }

  return { start };
})();
