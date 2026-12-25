/* gl.js
   The little that is needed to talk to the graphics card: programs, textures, pictures to draw into,
   and the pieces of shader that several scripts share. */
const GL = (() => {
  "use strict";
  const canvas = document.getElementById("sea"), gl = canvas?.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null; const root = document.documentElement, farewells = []; let lost = false; root.classList.add("gl");
  // If the graphics card gives up, the page goes on without the water. When it is back the page starts again, unless somebody has begun to write
  function leave() { if (lost) return; lost = true; root.classList.remove("gl", "wet"); for (const f of farewells) f(); }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); leave(); }); canvas.addEventListener("webglcontextrestored", () => { if (![...document.querySelectorAll("input, textarea")].some((e) => e.value.trim())) location.reload(); });
  const late = gl.getExtension("KHR_parallel_shader_compile"), wide = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

  const HEAD = `#version 300 es
    precision highp float; precision highp sampler2DArray;
    uniform vec4 view;    // the picture: width, height, where its upper edge lies on the page; and the seconds
    uniform vec4 pane;    // the window in it: the point the reader looks at (x, y), its height, where it begins
    uniform vec4 water;   // height of the still surface on the page, where the sun is (x, y), how bright the day still is here
    uniform sampler2D noise, wave;`;
  // Soft noise out of a small picture of chance. Cheaper than working it out
  const TOOLS = `
    float grain(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(noise,(i+f+.5)/256.).r; }
    float cloud(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*grain(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
    float top(float x){ return water.x-view.z+texture(wave,vec2(x/view.x,.5)).r; }   // where the surface is on the screen, waves and all
    // Light that a moving surface bundles into a net of bright lines
    float net(vec2 p, float t){ mat2 m=mat2(.8,.6,-.6,.8); float a=1.; for(int i=0;i<3;i++){ p=m*p*1.35+vec2(sin(p.y*1.1+t*(.9+float(i)*.23)),cos(p.x*1.2-t*(.8+float(i)*.17)))*.62; a=min(a,length(fract(p*.5)-.5)); } return pow(a,2.2)*7.; }`;
  const QUAD = `${HEAD}
    out vec2 at; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); at=vec2(p.x,1.-p.y)*view.xy; gl_Position=vec4(p*2.-1.,0.,1.); }`;

  /* ---------- programs. Compiled in the background, used once they are ready ---------- */

  const all = [];
  function program(vertex, fragment, name = "") {
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
    const p = { id: gl.createProgram(), at: new Map(), ready: false, name }, a = make(gl.VERTEX_SHADER, vertex), b = make(gl.FRAGMENT_SHADER, fragment); gl.attachShader(p.id, a); gl.attachShader(p.id, b); gl.linkProgram(p.id);
    p.check = (wait) => { p.asked = true; if (p.ready || p.failed) return p.ready; if (!wait && late && !gl.getProgramParameter(p.id, late.COMPLETION_STATUS_KHR)) return false; if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) { p.failed = true; if (!gl.isContextLost()) console.warn(`${name}: ${gl.getShaderInfoLog(b) || gl.getShaderInfoLog(a) || gl.getProgramInfoLog(p.id)}`); return false; } return (p.ready = true); };
    p.u = (n) => { if (!p.at.has(n)) p.at.set(n, gl.getUniformLocation(p.id, n)); return p.at.get(n); }; all.push(p); return p;
  }
  function use(p, set = {}) { gl.useProgram(p.id); for (const n in set) { const v = set[n], at = p.u(n); if (at == null) continue; if (typeof v === "number") gl.uniform1f(at, v); else if (v.unit != null) gl.uniform1i(at, v.unit); else if (v.length > 4) gl.uniform4fv(at, v); else gl[`uniform${v.length}f`](at, ...v); } return p; }

  /* ---------- textures ---------- */

  let units = 0;
  function texture({ w = 1, h = 1, data = null, kind = "bytes", repeat = false, layers = 0 }) {
    const [inside, format, type] = { bytes: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], grey: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], half: [gl.R16F, gl.RED, gl.FLOAT], light: wide ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] }[kind], target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    const t = { id: gl.createTexture(), unit: units++, w, h, target, format, type }; gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(target, t.id); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (layers) gl.texImage3D(target, 0, inside, w, h, layers, 0, format, type, data); else gl.texImage2D(target, 0, inside, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, k, v);
    t.set = (d) => { gl.activeTexture(gl.TEXTURE0 + t.unit); gl.texSubImage2D(target, 0, 0, 0, t.w, t.h, format, type, d); };
    t.size = (nw, nh) => { if (t.w === nw && t.h === nh) return false; t.w = nw; t.h = nh; gl.activeTexture(gl.TEXTURE0 + t.unit); gl.texImage2D(target, 0, inside, nw, nh, 0, format, type, null); return true; }; return t;
  }
  function picture(w, h, kind = "light") { const t = texture({ w, h, kind }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.id, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); t.into = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, t.w, t.h); }; return t; }
  const screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); };

  let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const noise = texture({ w: 256, h: 256, kind: "grey", repeat: true, data: Uint8Array.from({ length: 65536 }, () => chance() * 256) });

  /* ---------- many of the same thing: one shape, a list of places ---------- */

  function crowd(shape, per, most) {   // shape: numbers for every corner [{ size }…], per: numbers for every one of them
    const vao = gl.createVertexArray(), a = gl.createBuffer(), b = gl.createBuffer(), data = new Float32Array(most * per.reduce((s, n) => s + n, 0)), stride = per.reduce((s, n) => s + n, 0); gl.bindVertexArray(vao); let at = 0, k = 0;
    if (shape) { gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, shape.data, gl.STATIC_DRAW); const s = shape.sizes.reduce((x, n) => x + n, 0); for (const n of shape.sizes) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k++, n, gl.FLOAT, false, s * 4, at * 4); at += n; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); at = 0; for (const n of per) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(k++, 1); at += n; } gl.bindVertexArray(null);
    return { data, stride, most, draw(count, corners = shape ? shape.data.length / shape.sizes.reduce((x, n) => x + n, 0) : 4, mode = shape ? gl.TRIANGLES : gl.TRIANGLE_STRIP) { if (!count) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride); gl.drawArraysInstanced(mode, 0, corners, count); } };
  }
  const empty = gl.createVertexArray(), full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }, quad = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const blend = (how) => { if (!how) { gl.disable(gl.BLEND); return; } gl.enable(gl.BLEND); if (how === "add") gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  const busy = () => all.some((p) => p.asked && !p.ready && !p.failed);   // something is still being made that should be on the screen
  return { canvas, gl, HEAD, TOOLS, QUAD, program, use, texture, picture, screen, noise, crowd, full, quad, blend, chance, busy, leave, onleave: (f) => farewells.push(f), get lost() { return lost; } };
})();
