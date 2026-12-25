/* stage.js
   Draws everything that is solid: the big button, the shaft behind it, the arrow, the rings
   and walls, and the beads. One WebGL canvas behind the page.

   One unit is one pixel of the page. At depth 0 a thing lies exactly on the words, and what is
   further away gets smaller. x goes right, y goes down, z goes into the screen. */
const Stage = (() => {
  "use strict";
  const { PI, sin, cos, tan, acos, atan2, hypot, min, max } = Math, THING = 16, BEAD = 8;   // numbers for one thing and for one bead
  const F = 900, NEAR = 0.07, FAR = 11;   // how far the eye is from the page, and what it can see, counted in F

  /* ---------- shapes ----------
     A ring is a pill-shaped line, a slab is a pill-shaped block with soft edges. Both are bent
     into any size by the graphics card, so there is one mesh of each. */

  function pillMesh(profile, closed) {
    const data = [], index = [], H = 40, around = [];
    for (const side of [1, -1]) for (let k = 0; k <= H; k++) { const a = (side > 0 ? -PI / 2 : PI / 2) + k / H * PI; around.push([cos(a), sin(a), side]); }
    const n = around.length, m = profile.length;
    for (const [c, s, face, fill] of profile) for (const [x, y, side] of around) data.push(x, y, side, fill, c, s, face);
    for (let i = 0; i < (closed ? m : m - 1); i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = ((i + 1) % m) * n + j, d = ((i + 1) % m) * n + (j + 1) % n; index.push(a, b, c, b, d, c); }
    return { data: new Float32Array(data), index: new Uint16Array(index), sizes: [4, 3] };
  }
  const arc = (from, to, n, face) => Array.from({ length: n + 1 }, (_, k) => { const a = from + (to - from) * k / n; return [cos(a), sin(a), face, 1]; });
  const ring = pillMesh(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 2 * PI; return [cos(a), sin(a), 0, 1]; }), true);
  const slab = pillMesh([[0, -1, -1, 0], [0, -1, -1, 0.5], ...arc(-PI / 2, 0, 7, -1), ...arc(0, PI / 2, 5, 1), [0, 1, 1, 0]], false);

  // The arrow. Corners as x, y and how round they are. Its tip is at 0, 0 and it is 1 long
  function arrowMesh() {
    const points = [[0, 0, 0.8], [0, 16.5, 1], [3.8, 13, 0.4], [6.2, 18.6, 0.8], [9.1, 17.3, 0.8], [6.7, 11.9, 0.4], [11.8, 11.9, 1]].map(([x, y, r]) => [x / 18.6, -y / 18.6, r / 18.6]), mid = [4.3 / 18.6, -10.4 / 18.6], line = [], n = points.length;
    points.forEach(([x, y, r], i) => {
      const p = points[(i + n - 1) % n], q = points[(i + 1) % n], la = hypot(p[0] - x, p[1] - y), lb = hypot(q[0] - x, q[1] - y), ax = (p[0] - x) / la, ay = (p[1] - y) / la, bx = (q[0] - x) / lb, by = (q[1] - y) / lb;
      const half = acos(max(-1, min(1, ax * bx + ay * by))) / 2, t = r / tan(half), m = hypot(ax + bx, ay + by), cx = x + (ax + bx) / m * r / sin(half), cy = y + (ay + by) / m * r / sin(half), a = atan2(y + ay * t - cy, x + ax * t - cx); let d = atan2(y + by * t - cy, x + bx * t - cx) - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
      for (let k = 0; k <= 6; k++) line.push([cx + r * cos(a + d * k / 6), cy + r * sin(a + d * k / 6)]);
    });
    const N = line.length, half = 0.085, bevel = 0.055, dome = 0.03, rings = [], front = [], inset = line.map((p, i) => { const a = line[(i + N - 1) % N], b = line[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    for (let k = 0; k <= 5; k++) { const f = k / 5 * PI / 2, s = bevel * (1 - cos(f)); front.push(line.map((p, i) => [p[0] - inset[i][0] * s, p[1] - inset[i][1] * s, half - bevel + bevel * sin(f)])); }
    const rim = front[5]; for (let k = 1; k <= 4; k++) { const q = k / 4; front.push(rim.map((p) => [mid[0] + (p[0] - mid[0]) * (1 - q), mid[1] + (p[1] - mid[1]) * (1 - q), half + dome * (1 - (1 - q) ** 2)])); }
    rings.push(...front.map((r) => r.map(([x, y, z]) => [x, y, -z])).reverse(), ...front);
    const data = [], index = [], m = rings.length;
    for (let i = 0; i < m; i++) for (let j = 0; j < N; j++) {
      const p = rings[i][j], a = rings[i][(j + N - 1) % N], b = rings[i][(j + 1) % N], u = rings[max(0, i - 1)][j], v = rings[min(m - 1, i + 1)][j], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
      let q = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], l = hypot(...q); if (l < 1e-9) { q = [0, 0, p[2] < 0 ? -1 : 1]; l = 1; }
      data.push(p[0], -p[1], p[2], 0, q[0] / l, -q[1] / l, q[2] / l); if (i < m - 1) { const o = i * N, k = (j + 1) % N; index.push(o + j, o + k, o + N + j, o + k, o + N + k, o + N + j); }
    }
    return { data: new Float32Array(data), index: new Uint16Array(index), sizes: [4, 3], own: 1 };
  }

  /* ---------- the shaders ---------- */

  const HEAD = `#version 300 es
    precision highp float;
    uniform vec4 view;        // width, height, F, device pixels in a pixel
    uniform vec4 lamp;        // where the road ends on the screen, how bright it is there, how much light the studio gives
    uniform vec4 edge, glow;  // the two colours of this moment. edge.w: how calm it has to be, glow.w: time
    uniform vec3 room;        // the colour of the walls, which shows in every shadow
    `;
  const PLACE = `vec4 place(vec3 p){ float w=(p.z+view.z)/view.z; return vec4(p.x/view.x*2., -p.y/view.y*2., ${((FAR + NEAR) / (FAR - NEAR)).toFixed(6)}*w-${(2 * FAR * NEAR / (FAR - NEAR)).toFixed(6)}, w); }`;
  const LIGHT = `
    vec2 here(){ return vec2(gl_FragCoord.x, view.y*view.w-gl_FragCoord.y)/view.w; }
    vec3 backdrop(vec2 f){ vec2 q=(f-lamp.xy)/max(view.x,view.y); q.y*=1.25; float d=dot(q,q), k=1.-edge.w; vec3 c=mix(edge.rgb, glow.rgb, min((exp(-d*5.5)*(.42+.4*k)+exp(-d*46.)*.55*k)*lamp.z,1.)); return c+(1.-c)*glow.rgb*exp(-d*260.)*.6*k*lamp.z; }
    // One studio for everything: a wide lamp above, a thin one at the left, and the light at the end of the road
    vec3 shade(vec3 c, vec3 n, vec3 p, float gloss, float ball){
      vec3 v=normalize(vec3(0.,0.,-view.z)-p), r=reflect(-v,n);
      vec3 end=vec3((lamp.xy-view.xy*.5)*5., view.z*4.);
      float d=smoothstep(-.45,.95,dot(n,normalize(vec3(-.38,-.74,-.56)))), b=max(dot(n,normalize(end-p))+.15,0.), rim=pow(1.-abs(dot(n,v)),3.);
      float box=smoothstep(.30,.52,-r.y)*smoothstep(1.02,.86,-r.y)*smoothstep(.82,.55,abs(r.x+.12))*step(r.z,.4), strip=smoothstep(.1,.03,abs(r.x+.8))*smoothstep(.62,.4,abs(r.y));
      float s=dot(r,normalize(vec3(-.42,-.72,-.55))), spot=smoothstep(.90,.965,s)*.8+pow(max(s,0.),7.)*.14;
      vec3 wall=mix(vec3(dot(room,vec3(.3,.5,.2))),room,.5), o=mix(c*(.16+.56*wall), c*1.03+.012, d)*mix(1.,lamp.w,.6);
      o+=mix(c,glow.rgb,.35)*b*lamp.z*.42;
      o+=mix(box*.62+strip*.4,spot,ball)*gloss*lamp.w+mix(vec3(1.),glow.rgb,.6)*rim*(.16*lamp.w+.34*lamp.z)*gloss*mix(1.,.6,ball);
      return min(o+c*max(gloss-1.,0.),1.); }
    vec3 air(vec3 c, float w){ return mix(c, backdrop(here()), smoothstep(1.5,8.6,w)); }`;
  const TURN = `mat3 turn(vec3 r){ float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z); return mat3(e,f,0.,-f,e,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,a,b,0.,-b,a)*mat3(c,0.,-d,0.,1.,0.,d,0.,c); }`;

  const THING_V = `${HEAD} ${PLACE} ${TURN}
    layout(location=0) in vec4 g;    // around: x, y, which end of the pill, how far from the middle
    layout(location=1) in vec3 h;    // across: out, forward, which face
    layout(location=2) in vec4 at;   // x, y, z, size
    layout(location=3) in vec4 tilt; // turned by x, y, z; how solid
    layout(location=4) in vec4 form; // half length, radius, edge, half depth
    layout(location=5) in vec4 paint;// colour, gloss. More than 1 shines by itself
    uniform float own; out vec3 N, P; flat out vec4 C; flat out float A;
    void main(){ vec3 p, n;
      if(own>.5){ p=g.xyz; n=h; } else { p=vec3((vec2(g.z*form.x,0.)+g.xy*(form.y+form.z*h.x))*g.w, h.z*(form.w-form.z)+form.z*h.y); n=vec3(g.xy*(h.x+.14*g.w*abs(h.z)), h.y); }
      mat3 R=turn(tilt.xyz); p=R*(p*at.w)+at.xyz; N=R*n; P=p; C=paint; A=tilt.w; gl_Position=place(p); }`;
  const THING_F = `${HEAD} ${LIGHT} in vec3 N, P; flat in vec4 C; flat in float A; out vec4 o;
    void main(){ float w=(P.z+view.z)/view.z; vec3 c=air(shade(C.rgb,normalize(N),P,C.a,0.),w); float a=A*smoothstep(.08,.34,w); o=vec4(c,1.)*a; }`;

  const BEAD_V = `${HEAD} ${PLACE}
    layout(location=0) in vec2 q; layout(location=2) in vec4 at; layout(location=3) in vec4 paint;
    uniform float lag;  // how far the camera went while the shutter was open, counted in F
    out vec3 S; out vec3 P; flat out vec4 C; flat out vec4 D;
    void main(){ vec3 p=at.xyz; float w=max((p.z+view.z)/view.z,.02), u=w+lag, r=at.w/w; vec2 a=p.xy/w, b=p.xy/u, d=b-a; float l=length(d); if(l>220.){ d*=220./l; l=220.; } vec2 x=l>.4?d/l:vec2(1.,0.), y=vec2(-x.y,x.x); if(l<=.4) l=0.;
      float k=r+1.5; vec2 m=vec2(q.x>0.?l+k:-k, q.y*k); S=vec3(m,l); D=vec4(x,r,w); P=p; C=paint;
      vec4 c=place(vec3(0.,0.,p.z)); vec2 s=a+x*m.x+y*m.y; c.xy=vec2(s.x/view.x*2.,-s.y/view.y*2.)*w; gl_Position=at.w<=0.||w<.09?vec4(0.,0.,2.,1.):c; }`;
  const BEAD_F = `${HEAD} ${LIGHT} in vec3 S, P; flat in vec4 C, D; out vec4 o;
    void main(){ vec2 e=vec2(S.x-clamp(S.x,0.,S.z),S.y); float d=length(e); if(C.a<0.){ o=vec4(C.rgb,1.)*-C.a*(1.-smoothstep(D.z*.25,D.z,d)); return; } float a=1.-smoothstep(D.z-.9/view.w,D.z+.6/view.w,d); if(a<.02) discard;
      vec2 u=(D.xy*e.x+vec2(-D.y,D.x)*e.y)/D.z; float z=sqrt(max(1.-dot(u,u),0.)); vec3 n=vec3(u,-z); vec3 c=air(shade(C.rgb,n,P+n*D.z,C.a,1.),D.w);
      a*=smoothstep(.09,.4,D.w)*mix(1.,.55,smoothstep(0.,60.,S.z)*clamp(S.x/max(S.z,1.),0.,1.)); o=vec4(c,1.)*a; }`;

  const FLAT_V = `#version 300 es
    layout(location=0) in vec2 q; void main(){ gl_Position=vec4(q,0.,1.); }`;
  const FLAT_F = `${HEAD} ${LIGHT} uniform vec4 pill, ink; uniform vec2 what; uniform float lag; out vec4 o;
    float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 f=here(), p=abs(f-pill.xy); p.x=max(p.x-pill.z,0.); float s=length(p)-pill.w;
      if(what.x<.5) o=vec4(backdrop(f)+(grain(gl_FragCoord.xy+fract(glow.w)*91.)-.5)*.014,1.);
      else if(what.x<1.5) o=vec4(1.-smoothstep(-.6,.6,s));
      else if(what.x<2.5) o=vec4(ink.rgb,1.)*ink.a*(1.-smoothstep(-what.y,what.y,s));
      else { // a wave that runs away from the pill: light on the side of the lamp, shadow on the other
        vec2 q=f-pill.xy; q.x-=clamp(q.x,-pill.z,pill.z); float l=length(q), u=(l-pill.w-what.y)/lag, k=sin(u*2.3)*exp(-u*u*.42)*dot(q/max(l,.01),vec2(-.42,-.9))*ink.a; o=k>0.?vec4(k*.8):vec4(ink.rgb,1.)*-k*.8; } }`;

  // The letters of the headline: cards with a picture of the letter, from which its relief is worked out.
  // pill.xy says where the lamp has gone to
  const TYPE_V = `${HEAD} ${PLACE} ${TURN}
    layout(location=0) in vec2 q; layout(location=2) in vec4 at; layout(location=3) in vec4 tilt; layout(location=4) in vec4 cell; layout(location=5) in vec4 paint;
    uniform vec2 card, what; uniform float own; out vec2 U; out vec3 P; flat out vec4 C; flat out mat3 R;   // own: how deep the page lies, for the shadows
    void main(){ R=turn(tilt.xyz); U=cell.xy+(q*.5+.5)*cell.zw; vec3 p=R*vec3(q*cell.zw*card*.5*at.w,0.)+at.xyz; C=paint;
      if(what.x>.5) p=vec3(q*cell.zw*card*.5*at.w+at.xy+vec2(.26,.7)*(what.y*.5+max(own-at.z,0.)*.8),own);
      P=p; gl_Position=place(p); }`;
  const TYPE_F = `${HEAD} ${LIGHT} uniform sampler2D type, relief; uniform vec2 card, what; uniform vec4 ink, pill; in vec2 U; in vec3 P; flat in vec4 C; flat in mat3 R; out vec4 o;
    float puff(vec2 u){ float g=texture(relief,u).r; return g*(1.6-.6*g); }
    void main(){ float w=(P.z+view.z)/view.z, near=smoothstep(.08,.34,w);
      if(what.x>.5){ o=vec4(ink.rgb,1.)*ink.a*smoothstep(.02,1.,texture(relief,U).g)*near; return; }
      float t=texture(type,U).a, a=clamp((t-.5)/max(fwidth(t),.004)+.5,0.,1.)*near; if(a<.01) discard;
      vec2 d=vec2(1.2)/card; vec2 g=vec2(puff(U+vec2(d.x,0.))-puff(U-vec2(d.x,0.)), puff(U+vec2(0.,d.y))-puff(U-vec2(0.,d.y)))/2.4*what.y;
      // black lacquer: a wide lamp above, the sky all around, and the page it stands on from below
      vec3 n=normalize(R*vec3(-g,-1.)), v=normalize(vec3(0.,0.,-view.z)-P), r=reflect(-v,n); r.xy+=pill.xy; float rim=1.-max(dot(n,v),0.), top=-r.y;
      float lampe=smoothstep(.34,.62,top)*smoothstep(1.04,.80,top)*smoothstep(.95,.45,abs(r.x+.1));
      vec3 c=C.rgb*(.8+.5*max(-n.y,0.))+room*(rim*rim*.55+.10*smoothstep(.0,.8,r.y))*C.a+mix(vec3(1.),glow.rgb,.35)*C.a*(lampe*.86+pow(max(dot(r,normalize(vec3(-.5,-.62,-.6))),0.),40.)*.5);
      o=vec4(min(c,1.),1.)*a; }`;

  /* ---------- drawing ---------- */


  function open(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
    const NAMES = ["view", "lamp", "edge", "glow", "room", "own", "lag", "pill", "ink", "what", "card"];
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = { p }; for (const n of NAMES) u[n] = gl.getUniformLocation(p, n); return u; };
    const fill = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
    let things, beads, flat, type, meshes, quad, balls, cards, letters = null, face = null, bump = null, dpr = 1, W = 1, H = 1;
    function build() {
      things = program(THING_V, THING_F); beads = program(BEAD_V, BEAD_F); flat = program(FLAT_V, FLAT_F); type = program(TYPE_V, TYPE_F);
      meshes = Object.fromEntries(Object.entries({ arrow: arrowMesh(), ring, slab }).map(([name, m]) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); fill(gl.ARRAY_BUFFER, m.data); m.sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, i * 16); }); fill(gl.ELEMENT_ARRAY_BUFFER, m.index);
        const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, THING * 4, k * 16); gl.vertexAttribDivisor(2 + k, 1); } return [name, { vao, inst, count: m.index.length, own: m.own || 0 }];
      }));
      quad = gl.createVertexArray(); gl.bindVertexArray(quad); const corners = fill(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (const k of [2, 3]) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } balls = { vao, inst };
      const deck = gl.createVertexArray(); gl.bindVertexArray(deck); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); const hand = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hand); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, THING * 4, k * 16); gl.vertexAttribDivisor(2 + k, 1); } cards = { vao: deck, inst: hand }; face = bump = null; gl.useProgram(type.p); gl.uniform1i(gl.getUniformLocation(type.p, "type"), 0); gl.uniform1i(gl.getUniformLocation(type.p, "relief"), 1); if (letters) print(letters);
      gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    }
    build(); canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", build);

    // Lists of things are plain numbers, 16 for each. long: half of the straight part of the pill,
    // r: its radius, edge: how thick a ring is and how round the edge of a block, deep: half as deep as
    const thing = (list, x, y, z, { size = 1, rx = 0, ry = 0, rz = 0, solid = 1, long = 0, r = 1, edge = 1, deep = 1, colour, gloss = 1 }) => list.push(x, y, z, size, rx, ry, rz, solid, long, r, edge, deep, colour[0], colour[1], colour[2], gloss);
    const block = (list, x, y, z, o) => thing(list, x, y, z, { ...o, r: o.r - o.edge });
    // The sheet with the letters of the headline, from opening.js
    function print(sheet) {
      letters = sheet; const make = (small) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      face ||= make(gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, face); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas); gl.generateMipmap(gl.TEXTURE_2D);
      bump ||= make(gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, bump); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, sheet.rw, sheet.rh, 0, gl.RG, gl.FLOAT, sheet.relief);
    }
    function headline(s, t, cast) { set(type, { ...s, ...t.sky }); gl.disable(gl.DEPTH_TEST); gl.uniform2f(type.card, letters.w, letters.h); gl.uniform2f(type.what, cast ? 1 : 0, t.high); gl.uniform4f(type.ink, ...s.shadow, 0.5); gl.uniform4f(type.pill, ...t.light, 0, 0); gl.uniform1f(type.own, t.page); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bump); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, face); gl.bindVertexArray(cards.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cards.inst); if (cast) gl.bufferData(gl.ARRAY_BUFFER, t.cards, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); gl.enable(gl.DEPTH_TEST); }
    let room = new Float32Array(THING * 64);
    function set(u, s) { gl.useProgram(u.p); gl.uniform4f(u.view, W, H, F, dpr); gl.uniform4f(u.lamp, s.lamp[0], s.lamp[1], s.lamp[2], s.lamp[3]); gl.uniform4f(u.edge, ...s.edge, s.calm); gl.uniform4f(u.glow, ...s.glow, s.time); gl.uniform3f(u.room, ...(s.room || s.edge)); }
    // First what is solid. What can be seen through comes last (faint) and hides nothing behind it
    function solids(s, lists, faint) {
      if (!lists) return; set(things, s); gl.depthMask(!faint);
      for (const name in meshes) {
        const l = lists[name], m = meshes[name]; if (!l?.length) continue; if (room.length < l.length) room = new Float32Array(l.length * 2); let n = 0; for (let i = 0; i < l.length; i += THING) if (l[i + 7] > 0.01 && (l[i + 7] < 0.99) === !!faint) { for (let k = 0; k < THING; k++) room[n + k] = l[i + k]; n += THING; } if (!n) continue;
        gl.uniform1f(things.own, m.own); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferData(gl.ARRAY_BUFFER, room.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, n / THING);
      }
      gl.depthMask(true);
    }
    function dots(s, from, n) { if (n <= 0) return; set(beads, s); gl.uniform1f(beads.lag, s.lag || 0); gl.bindVertexArray(balls.vao); gl.bindBuffer(gl.ARRAY_BUFFER, balls.inst); for (const k of [2, 3]) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, BEAD * 4, from * BEAD * 4 + (k - 2) * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    function sheet(s, what, pill = [0, 0, 0, 0], ink = [0, 0, 0, 0], blur = 1) { gl.disable(gl.DEPTH_TEST); set(flat, s); gl.uniform1f(flat.lag, s.lag || 1); gl.uniform2f(flat.what, what, blur); gl.uniform4f(flat.pill, ...pill); gl.uniform4f(flat.ink, ...ink); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); }

    return {
      F, thing, block, print,
      get dpr() { return dpr; },
      size(w, h, sharp) { W = w; H = h; dpr = sharp; const x = Math.round(w * sharp), y = Math.round(h * sharp); if (canvas.width !== x || canvas.height !== y) { canvas.width = x; canvas.height = y; } },
      /* s.edge, s.glow, s.lamp, s.calm, s.time   the light
         s.inside  things in the shaft            s.front   things on or above the page
         s.hole    the pill through which the shaft is seen, or null when we are in it
         s.shade   soft shadows on the page       s.beads   numbers, s.count of them, the last s.near in front */
      draw(s) {
        if (gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (s.count) { gl.bindBuffer(gl.ARRAY_BUFFER, balls.inst); gl.bufferData(gl.ARRAY_BUFFER, s.beads.subarray(0, s.count * BEAD), gl.DYNAMIC_DRAW); }
        const near = s.near || 0;
        if (s.inside) { gl.blendFunc(gl.ONE, gl.ZERO); sheet(s, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); solids(s, s.inside); dots(s, 0, s.count - near); solids(s, s.inside, true); }
        if (s.hole) { gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); sheet(s, 1, s.hole); gl.clear(gl.DEPTH_BUFFER_BIT); }
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const t = s.opening && letters ? s.opening : null;
        for (const w of t?.waves || []) sheet({ ...s, lag: w.wide }, 3, w.pill, [...s.shadow, w.power], w.at);
        if (t) headline(s, t, true); for (const q of s.shade || []) sheet(s, 2, q.pill, q.ink, q.blur); if (t) headline(s, t, false); solids(s, t ? { ring: s.front.ring, slab: s.front.slab } : s.front); if (t) solids({ ...s, ...t.sky }, { arrow: s.front.arrow }); dots(s, s.count - near, near);
        if (t?.count) { gl.bindBuffer(gl.ARRAY_BUFFER, balls.inst); gl.bufferData(gl.ARRAY_BUFFER, t.loose.subarray(0, t.count * BEAD), gl.DYNAMIC_DRAW); gl.depthMask(false); dots({ ...s, ...t.sky }, 0, t.count); gl.depthMask(true); }
      },
    };
  }
  return { open, F, BEAD };
})();
