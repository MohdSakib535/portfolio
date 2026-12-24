/* arrows.js
   Draws the agents, solid cursor arrows with eyes, the small cards they carry, and the hand:
   the cursor of the person they work for. One transparent WebGL layer over the page, measured
   in the page's own pixels, so an arrow can touch a real heading. Without WebGL the same
   things are drawn flat. */
const Arrows = (() => {
  "use strict";
  const { PI, sin, cos, tan, acos, atan2, hypot, min, max } = Math;
  // Corners as x, y and how round they are. The tip looks up
  const DART = [[0, 1.12, 0.17], [-0.8, -0.78, 0.21], [0, -0.42, 0.2], [0.8, -0.78, 0.21]], CARD = [[1, 0.7, 0.2], [-1, 0.7, 0.2], [-1, -0.7, 0.2], [1, -0.7, 0.2]];
  // The hand is five fingers and a palm. Each is [outline, half as thick as, bevel, how far forward]
  const limb = (x, y, u, v, r) => { const l = hypot(u - x, v - y), a = (u - x) / l * r, b = (v - y) / l * r, k = r * 0.97; return [[u + a - b, v + b + a, k], [x - a - b, y - b + a, k], [x - a + b, y - b - a, k], [u + a + b, v + b - a, k]]; };
  const FINGER = [-0.17, 1.15], GLOVE = [[limb(-0.17, -0.25, -0.17, 0.98, 0.17), 0.2, 0.15, 0.08], [limb(0.12, -0.24, 0.12, 0.25, 0.155), 0.2, 0.14, 0.1], [limb(0.37, -0.26, 0.37, 0.15, 0.145), 0.2, 0.13, 0.08], [limb(0.6, -0.29, 0.6, 0.03, 0.125), 0.18, 0.11, 0.05], [[[0.68, -0.06, 0.12], [-0.34, -0.06, 0.12], [-0.3, -0.72, 0.24], [0.6, -0.72, 0.24]], 0.22, 0.12, 0], [limb(-0.16, -0.46, -0.6, 0.02, 0.155), 0.18, 0.14, 0.06]], CUFF = [[[[0.6, -0.66, 0.09], [-0.32, -0.66, 0.09], [-0.32, -1, 0.09], [0.6, -1, 0.09]], 0.29, 0.08, 0]];

  function outline(points, steps = 7) {
    const out = [], n = points.length;
    points.forEach(([x, y, r], i) => {
      const p = points[(i + n - 1) % n], q = points[(i + 1) % n], la = hypot(p[0] - x, p[1] - y), lb = hypot(q[0] - x, q[1] - y), ax = (p[0] - x) / la, ay = (p[1] - y) / la, bx = (q[0] - x) / lb, by = (q[1] - y) / lb;
      const half = acos(max(-1, min(1, ax * bx + ay * by))) / 2, t = r / tan(half), m = hypot(ax + bx, ay + by), cx = x + (ax + bx) / m * r / sin(half), cy = y + (ay + by) / m * r / sin(half);
      const a = atan2(y + ay * t - cy, x + ax * t - cx); let d = atan2(y + by * t - cy, x + bx * t - cx) - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
      for (let k = 0; k <= steps; k++) out.push([cx + r * cos(a + d * k / steps), cy + r * sin(a + d * k / steps)]);
    });
    return out;
  }
  const dart = outline(DART), TIP = max(...dart.map((p) => p[1]));

  // An outline becomes a solid with soft edges and a slightly swollen face
  function solid(line, half, bevel, dome, mid) {
    const n = line.length, rings = [], front = [], B = 6, D = 4;
    const inset = line.map((p, i) => { const a = line[(i + n - 1) % n], b = line[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    for (let k = 0; k <= B; k++) { const f = k / B * PI / 2, s = bevel * (1 - cos(f)), z = half - bevel + bevel * sin(f); front.push(line.map((p, i) => [p[0] - inset[i][0] * s, p[1] - inset[i][1] * s, z])); }
    const edge = front[B]; for (let k = 1; k <= D; k++) { const q = k / D; front.push(edge.map((p) => [mid[0] + (p[0] - mid[0]) * (1 - q), mid[1] + (p[1] - mid[1]) * (1 - q), half + dome * (1 - (1 - q) ** 2)])); }
    rings.push(...front.map((r) => r.map(([x, y, z]) => [x, y, -z])).reverse(), ...front);
    const data = [], index = [], m = rings.length;
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
      const p = rings[i][j], a = rings[i][(j + n - 1) % n], b = rings[i][(j + 1) % n], u = rings[max(0, i - 1)][j], v = rings[min(m - 1, i + 1)][j], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
      let q = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], l = hypot(...q); if (l < 1e-7 || (!dome && (i <= D || i >= m - 1 - D))) { q = [0, 0, p[2] < 0 ? -1 : 1]; l = 1; }
      data.push(...p, q[0] / l, q[1] / l, q[2] / l); if (i < m - 1) { const o = i * n, k = (j + 1) % n; index.push(o + j, o + k, o + n + j, o + k, o + n + k, o + n + j); }
    }
    return { data: new Float32Array(data), index: new Uint16Array(index) };
  }

  // Several solids that move as one
  function group(list) {
    const data = [], index = []; for (const [points, half, bevel, z] of list) { const line = outline(points, 6), mid = [0, 1].map((i) => line.reduce((n, p) => n + p[i], 0) / line.length), m = solid(line, half, bevel, 0, mid), from = data.length / 6; m.data.forEach((v, i) => data.push(i % 6 === 2 ? v + z : v)); m.index.forEach((i) => index.push(from + i)); }
    return { data: new Float32Array(data), index: new Uint16Array(index) };
  }

  const TURN = `mat3 turn(vec3 r){float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z);
    return mat3(e,f,0.,-f,e,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,a,b,0.,-b,a)*mat3(c,0.,-d,0.,1.,0.,d,0.,c);}`;
  const VS = `#version 300 es
    precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; layout(location=5) in vec4 d; layout(location=6) in vec4 e;
    uniform vec2 view; out vec3 N, P, F; flat out vec4 C, D, E; ${TURN}
    void main(){ mat3 R=turn(b.xyz); vec3 w=R*(p*vec3(c.xy,1.))*a.w; N=R*n; if(e.w>0.) w+=vec3(normalize(N.xy+1e-5)*e.w,-60.); F=n; P=p; C=c; D=d; E=vec4(e.xyz,b.w); gl_Position=vec4((a.x+w.x)/view.x*2.-1., 1.-(a.y-w.y)/view.y*2., -(a.z+w.z)/3000., 1.); }`;
  const FS = `#version 300 es
    precision highp float; in vec3 N, P, F; flat in vec4 C, D, E; out vec4 o;
    float pill(vec2 p, float h, float r){ return length(p-vec2(0.,clamp(p.y,-h,h)))-r; }
    void main(){ if(D.w>1.5){ o=vec4(D.rgb,1.)*E.w; return; } vec3 n=normalize(N), l=normalize(vec3(-.42,.72,.62)), h=normalize(l+vec3(0.,0.,1.)); float w=clamp(dot(n,l)*.62+.38,0.,1.); w=w*w*(3.-2.*w);
      vec3 c=mix(pow(D.rgb,vec3(1.35))*.5, D.rgb*1.04+.03, w); c+=pow(max(dot(n,h),0.),34.)*.34; c+=pow(1.-max(n.z,0.),3.)*.2*max(n.y+.35,0.);
      if(E.x>=0. && F.z>.55 && P.z>0.){ vec2 q=P.xy-vec2(C.z*.06,-.14+C.w*.05); q.x=abs(q.x)-.175; float open=1.-D.w, e=pill(q,.075*open,.062*mix(.45,1.,open)), s=fwidth(e); c=mix(c,E.rgb,1.-smoothstep(-s,s,e)); vec2 g=q-vec2(q.x*0.-.012,.055); float k=length(g)-.02; c=mix(c,vec3(1.)-E.rgb*.6,(1.-smoothstep(-s,s,k))*open*step(E.x,.5)); }
      o=vec4(min(c,1.),1.)*E.w; }`;
  const SVS = `#version 300 es
    precision highp float; layout(location=0) in vec2 q; layout(location=2) in vec4 a; layout(location=3) in vec4 b; uniform vec2 view; out vec2 P; flat out vec3 K;
    void main(){ vec2 c=a.xy+vec2(.16,.34)*b.w*a.w, w=q*(1.5+b.w*.5)*a.w; float s=sin(b.z), k=cos(b.z); vec2 y=vec2(q.x,-q.y)*(1.5+b.w*.5); P=vec2(k*y.x+s*y.y,-s*y.x+k*y.y); K=vec3(b.x,b.y,a.z); gl_Position=vec4((c.x+w.x)/view.x*2.-1.,1.-(c.y+w.y)/view.y*2.,0.,1.); }`;
  const SFS = `#version 300 es
    precision highp float; in vec2 P; flat in vec3 K; out vec4 o; float limb(vec2 p, vec2 a, vec2 b, float r){ vec2 q=p-a, e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r; } const vec2 V[4]=vec2[4](vec2(0.,.92),vec2(-.66,-.66),vec2(0.,-.36),vec2(.66,-.66));
    void main(){ float d=dot(P-V[0],P-V[0]), s=1.; for(int i=0,j=3;i<4;j=i,i++){ vec2 e=V[j]-V[i], w=P-V[i], b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b)); bvec3 c=bvec3(P.y>=V[i].y,P.y<V[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.; }
      float k=s*sqrt(d); if(K.z>.5) k=min(min(limb(P,vec2(-.17,-.2),vec2(-.17,.98),.15),limb(P,vec2(-.2,-.4),vec2(-.62,.02),.13)),min(limb(P,vec2(0.,-.4),vec2(.36,-.18),.36),limb(P,vec2(-.06,-.72),vec2(.34,-.72),.26)));
      float a=K.x*(1.-smoothstep(-K.y,K.y,k)); o=vec4(vec3(.05,.07,.1)*a,a); }`;

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) return flat(canvas);
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return { p, view: gl.getUniformLocation(p, "view") }; };
    const main = program(VS, FS), dark = program(SVS, SFS), FLOATS = 20;
    const buffer = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
    function shape(mesh, attrs, floats, per) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(gl.ARRAY_BUFFER, mesh.data); attrs.forEach(([at, size, off, stride]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, off); });
      if (mesh.index) buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index); const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let k = 0; k < per; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, floats * 4, k * 16); gl.vertexAttribDivisor(2 + k, 1); } gl.bindVertexArray(null); return { vao, inst, count: mesh.index ? mesh.index.length : 4, floats };
    }
    const six = [[0, 3, 0, 24], [1, 3, 12, 24]], arrow = shape(solid(dart, 0.27, 0.16, 0.05, [0, -0.06]), six, FLOATS, 5), card = shape(solid(outline(CARD, 4), 0.16, 0.1, 0, [0, 0]), six, FLOATS, 5), glove = shape(group(GLOVE), six, FLOATS, 5), cuff = shape(group(CUFF), six, FLOATS, 5), quad = shape({ data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) }, [[0, 2, 0, 8]], 8, 2);
    let room = new Float32Array(FLOATS * 64);
    function pack(list, floats, put) { if (room.length < list.length * floats) room = new Float32Array(list.length * floats * 2); list.forEach((q, i) => room.set(put(q), i * floats)); return room.subarray(0, list.length * floats); }
    const send = (s, data) => { gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.inst); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); };
    // the last number is the width of an outline, and is only used together with blink: 2
    const body = (q) => [q.x, q.y, q.z || 0, q.s, q.rx || 0, q.ry || 0, q.rz || 0, q.a ?? 1, q.sx ?? 1, q.sy ?? 1, q.lx || 0, q.ly || 0, ...q.col, q.blink || 0, ...(q.eye || [-1, 0, 0]), q.rim || 0];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    // `under` is the crowd of the simulation, and an agent in its seat. They pass below the bars, so
    // `holes` are cut out of them, row by row where a bar has round corners
    const cuts = (r) => { const n = Math.min(r.round, r.height / 2), out = [[r.left, r.top + n, r.width, r.height - 2 * n]]; for (let y = 0; y < n; y += 2) { const x = n - Math.sqrt(n * n - (n - y - 1) ** 2), h = Math.min(2, n - y); out.push([r.left + x, r.top + y, r.width - 2 * x, h], [r.left + x, r.top + r.height - y - h, r.width - 2 * x, h]); } return out; };
    function draw({ w, h, under, holes, arrows }) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (under.arrows.length || under.cards.length) { layer(w, h, under.arrows, under.cards); const k = canvas.width / w; gl.enable(gl.SCISSOR_TEST); for (const [x, y, a, b] of holes.flatMap(cuts)) { const low = Math.round((h - y - b) * k); gl.scissor(Math.round(x * k), low, Math.max(0, Math.round(a * k)), Math.max(0, Math.round((h - y) * k) - low)); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST); }
      layer(w, h, arrows, []);
    }
    function layer(w, h, arrows, cards) {
      const low = arrows.filter((q) => q.shade); if (low.length) { gl.disable(gl.DEPTH_TEST); gl.useProgram(dark.p); gl.uniform2f(dark.view, w, h); send(quad, pack(low, 8, (q) => [q.x, q.y, q.hand ? 1 : 0, q.s, q.shade * (q.a ?? 1), 0.08 + q.lift * 0.4, q.rz || 0, q.lift])); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, low.length); }
      gl.enable(gl.DEPTH_TEST); gl.useProgram(main.p); gl.uniform2f(main.view, w, h);
      const hands = arrows.filter((q) => q.hand);
      for (const [s, list] of [[card, cards], [arrow, arrows.filter((q) => !q.hand)], [glove, hands.map((q) => ({ ...q, rim: 0 }))], [cuff, hands.map((q) => ({ ...q, col: q.cuff, rim: 0 }))], [glove, hands.filter((q) => q.rim).map((q) => ({ ...q, col: q.cuff, blink: 2 }))]]) if (list.length) { send(s, pack(list, FLOATS, body)); gl.drawElementsInstanced(gl.TRIANGLES, s.count, gl.UNSIGNED_SHORT, 0, list.length); }
      gl.bindVertexArray(null);
    }
    return { draw, solid: true };
  }

  // The same arrows with a light half and a dark half
  function flat(canvas) {
    const g = canvas.getContext("2d"), glove = GLOVE.map(([p]) => outline(p)), sleeve = CUFF.map(([p]) => outline(p)), rgb = (c, k) => `rgb(${c.map((v) => Math.round(min(1, v * k) * 255)).join(",")})`, path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, -y) : g.moveTo(x, -y))); g.closePath(); };
    return { solid: false, draw({ w, h, under, holes, arrows }) {
      g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0); g.clearRect(0, 0, w, h);
      for (const [list, pts] of [[under.cards, CARD], [under.arrows, dart], [null], [arrows, dart]]) if (!list) { for (const r of holes) g.clearRect(r.left, r.top, r.width, r.height); } else for (const q of list) {
        g.save(); g.globalAlpha = q.a ?? 1; g.translate(q.x, q.y); g.rotate(-(q.rz || 0)); g.scale(q.s * (q.sx ?? 1), q.s * (q.sy ?? 1)); if (q.hand) { for (const [all, c] of [[sleeve, q.cuff], [glove, q.col]]) for (const p of all) { path(p); g.fillStyle = rgb(c, 1); g.fill(); g.strokeStyle = "rgba(0,0,0,.34)"; g.lineWidth = 0.035; g.stroke(); } g.restore(); continue; } path(pts); g.fillStyle = rgb(q.col, 1); g.fill();
        if (pts === dart) { g.save(); g.clip(); g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(0, -2, 2, 4); g.restore(); g.fillStyle = rgb(q.eye, 1); for (const x of [-0.175, 0.175]) { g.beginPath(); g.ellipse(x + (q.lx || 0) * 0.06, 0.14 - (q.ly || 0) * 0.05, 0.06, 0.13 * (1 - (q.blink || 0)) + 0.01, 0, 0, 7); g.fill(); } }
        g.restore();
      }
    } };
  }

  return { create, TIP, FINGER };
})();
