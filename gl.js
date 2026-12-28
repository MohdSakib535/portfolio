/* gl.js
   The little that is needed to talk to the graphics card: programs, textures, pictures to draw into,
   and the pieces of shader that several scripts share. */
const GL = (() => {
  "use strict";
  const canvas = document.getElementById("wall"), gl = canvas?.getContext("webgl2", { alpha: false, antialias: true, depth: true, powerPreference: "high-performance" });
  if (!gl) return null; const root = document.documentElement, farewells = []; let lost = false; root.classList.add("gl");
  // If the graphics card gives up, the page goes on in plain colours. When it is back the page starts again, unless somebody has begun to write
  function leave() { if (lost) return; lost = true; root.classList.remove("gl", "lit"); for (const f of farewells) f(); }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); leave(); }); canvas.addEventListener("webglcontextrestored", () => { if (![...document.querySelectorAll("input, textarea")].some((e) => e.value.trim())) location.reload(); });
  const late = gl.getExtension("KHR_parallel_shader_compile"); gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

  // Everything stands or hangs in front of one tall wall: x and y in pixels of the page, z is how far it is from the wall
  const HEAD = `#version 300 es
    precision highp float;
    uniform vec4 view;      // the picture: width, height, where its upper edge lies on the page; and the seconds
    uniform vec4 pane;      // the window in it: the point the reader looks at (x, y), its height, where it begins
    uniform vec4 lamp[3];   // the three lamps: where they hang, and how bright they are
    uniform vec4 gel[3];    // their colours
    uniform vec4 aim[3];    // where they point, and how wide
    uniform vec4 paint[5];  // the wall at five heights of the picture, from the upper edge to the lower one
    uniform vec4 dusk[5];   // and the same wall where no lamp reaches it
    uniform vec2 beam;      // the edge of the light: where it ends and where it is full
    uniform vec4 door;      // the lamps have doors, like those of a stage: where the light ends to the left, above, to the right, below
    uniform vec2 jamb;      // how softly it ends, and how much of it gets through
    uniform vec2 zone;      // the part of the page that belongs to these three lamps: where it begins and ends. At its borders their light is gone
    uniform sampler2D noise;
    const float FAR=2200.;  // how far the reader is from the wall
    vec3 seen(vec3 p){ float k=FAR/(FAR-p.z); return vec3(pane.xy+(p.xy-pane.xy)*k,k); }
    vec4 spot(vec2 p, float z){ return vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,-z/2400.,1.); }`;
  const TOOLS = `
    float grain(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(noise,(i+f+.5)/256.).r; }
    float cloud(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*grain(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
    vec3 wall(float y){ y=clamp(y/view.y,0.,.9999)*4.; int i=int(y); return mix(paint[i].rgb,paint[i+1].rgb,y-float(i)); }
    vec3 dim(float y){ y=clamp(y/view.y,0.,.9999)*4.; int i=int(y); return mix(dusk[i].rgb,dusk[i+1].rgb,y-float(i)); }
    float fall(vec4 l, float d){ return l.w*pow(l.z*l.z/(d*d),.84); }   // light gets weaker with the distance, here a little less than in nature
    float cone(int i, vec3 way){ return smoothstep(beam.x,beam.y,dot(way,aim[i].xyz)); }
    float gate(vec2 p, vec4 d, vec2 z){ vec2 a=smoothstep(vec2(0.),vec2(jamb.x),p-d.xy), b=smoothstep(vec2(0.),vec2(jamb.x),d.zw-p); return mix(jamb.y,1.,a.x*a.y*b.x*b.y)*smoothstep(0.,110.,p.y-z.x)*smoothstep(0.,110.,z.y-p.y); }
    // How much light of all three arrives here on a bare wall
    vec3 pool(vec2 p){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ vec3 d=vec3(p,0.)-lamp[i].xyz; float l=length(d); d/=l; s+=gel[i].rgb*(fall(lamp[i],l)*max(-d.z,0.)*cone(i,d)); } return s*gate(p,door,zone); }
    // From light to colours for a screen, without steps in the soft parts
    vec3 film(vec3 c){ c=max(c,0.); c=1.-exp(-c*1.18); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); return c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/170.; }`;
  const QUAD = `${HEAD}
    out vec2 at; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); at=vec2(p.x,1.-p.y)*view.xy; gl_Position=vec4(p*2.-1.,.999,1.); }`;

  /* ---------- programs. Compiled in the background, used once they are ready ---------- */

  const all = [];
  function program(vertex, fragment, name = "") {
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
    const p = { id: gl.createProgram(), at: new Map(), ready: false, name }, a = make(gl.VERTEX_SHADER, vertex), b = make(gl.FRAGMENT_SHADER, fragment); gl.attachShader(p.id, a); gl.attachShader(p.id, b); gl.linkProgram(p.id);
    p.check = (wait) => { p.asked = true; if (p.ready || p.failed) return p.ready; if (!wait && late && !gl.getProgramParameter(p.id, late.COMPLETION_STATUS_KHR)) return false; if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) { p.failed = true; if (!gl.isContextLost()) console.warn(`${name}: ${gl.getShaderInfoLog(b) || gl.getShaderInfoLog(a) || gl.getProgramInfoLog(p.id)}`); return false; } return (p.ready = true); };
    p.u = (n) => { if (!p.at.has(n)) p.at.set(n, gl.getUniformLocation(p.id, n)); return p.at.get(n); }; all.push(p); return p;
  }
  function use(p, set = {}) { gl.useProgram(p.id); for (const n in set) { const v = set[n], at = p.u(n); if (at == null) continue; if (typeof v === "number") gl.uniform1f(at, v); else if (v.unit != null) gl.uniform1i(at, sit(v)); else if (v.length === 9) gl.uniformMatrix3fv(at, false, v); else if (v.length > 4) gl.uniform4fv(at, v); else gl[`uniform${v.length}f`](at, ...v); } return p; }

  /* ---------- textures ---------- */

  // There are few places for textures and many textures: the one that has not been needed for the longest time makes room
  const seats = new Array(Math.min(16, gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS))).fill(null); let turn = 0;
  function sit(t) { t.used = ++turn; if (seats[t.unit] === t) return t.unit; let i = seats.indexOf(null); if (i < 0) i = seats.reduce((a, s, k) => (s.used < seats[a].used ? k : a), 0); seats[i] = t; t.unit = i; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.id); return i; }
  function texture({ w = 1, h = 1, data = null, kind = "bytes", repeat = false }) {
    const [inside, format, type] = { bytes: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], grey: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], half: [gl.R16F, gl.RED, gl.FLOAT] }[kind];
    const t = { id: gl.createTexture(), unit: -1, used: 0, w, h }, bind = () => { gl.activeTexture(gl.TEXTURE0 + sit(t)); gl.bindTexture(gl.TEXTURE_2D, t.id); }; bind(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    t.set = (d) => { bind(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.w, t.h, format, type, d); };
    t.size = (nw, nh, d = null) => { if (t.w === nw && t.h === nh && !d) return false; t.w = nw; t.h = nh; bind(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inside, nw, nh, 0, format, type, d); return true; };
    t.draw = (c) => { bind(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); }; t.drop = () => { gl.deleteTexture(t.id); if (seats[t.unit] === t) seats[t.unit] = null; }; return t;
  }
  // A picture to draw into
  function picture(w, h) {
    const t = texture({ w, h }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.id, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); t.frame = f;
    t.into = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, t.w, t.h); }; t.copy = (to) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.frame); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }; return t;
  }
  // A pattern that is worked out once and then only looked up. It can be laid side by side without a seam
  function pattern(size, p, set) { const t = texture({ w: size, h: size, repeat: true }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.id, 0); gl.viewport(0, 0, size, size); gl.disable(gl.BLEND); use(p, set); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); return t; }
  const screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); };

  let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const noise = texture({ w: 256, h: 256, kind: "grey", repeat: true, data: Uint8Array.from({ length: 65536 }, () => chance() * 256) });

  /* ---------- many of the same thing: one shape, a list of places ---------- */

  // shape: { id: buffer of corners, order, sizes, count }. per: how many numbers each of the things has. moving: they change all the time.
  // A corner that several triangles share is kept, and worked out, only once
  function solid(data, sizes) {
    const per = sizes.reduce((s, n) => s + n, 0), known = new Map(), corners = [], order = []; for (let i = 0; i < data.length; i += per) { let key = ""; for (let j = 0; j < per; j++) key += `${Math.round(data[i + j] * 1e3)},`; let n = known.get(key); if (n == null) { known.set(key, n = corners.length / per); for (let j = 0; j < per; j++) corners.push(data[i + j]); } order.push(n); }
    gl.bindVertexArray(null); const id = gl.createBuffer(), by = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, id); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, by); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); return { id, order: by, sizes, count: order.length };
  }
  function crowd(shape, per, data, moving = false) {
    const vao = gl.createVertexArray(), b = gl.createBuffer(), stride = per.reduce((s, n) => s + n, 0); gl.bindVertexArray(vao); let at = 0, k = 0;
    if (shape) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shape.order); gl.bindBuffer(gl.ARRAY_BUFFER, shape.id); const s = shape.sizes.reduce((x, n) => x + n, 0); for (const n of shape.sizes) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k++, n, gl.FLOAT, false, s * 4, at * 4); at += n; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, moving ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); at = 0; for (const n of per) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(k++, 1); at += n; } gl.bindVertexArray(null);
    return { data, stride, count: data.length / stride, draw(count = data.length / stride) { if (!count) return; gl.bindVertexArray(vao); if (moving) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride); } if (shape) gl.drawElementsInstanced(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0, count); else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); }, drop() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); } };
  }
  const empty = gl.createVertexArray(), full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }, quads = (n = 1) => { gl.bindVertexArray(empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
  const blend = (how) => { if (!how) { gl.disable(gl.BLEND); return; } gl.enable(gl.BLEND); if (how === "add") gl.blendFunc(gl.ONE, gl.ONE); else if (how === "shade") gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  const busy = () => all.some((p) => p.asked && !p.ready && !p.failed);   // something is still being made that should be on the screen
  return { canvas, gl, HEAD, TOOLS, QUAD, program, use, texture, picture, pattern, screen, noise, solid, crowd, full, quads, blend, chance, busy, leave, onleave: (f) => farewells.push(f), get lost() { return lost; } };
})();
