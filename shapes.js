/* shapes.js
   Outlines, and how to build them out of parts. A word or a drawing becomes a map that knows for every
   point how far the edge is. The map gives the finished shadow, and the room there is for round parts. */
const Shapes = (() => {
  "use strict";
  const { min, max, abs, sqrt, floor, ceil, hypot, round } = Math;

  /* ---------- how far is it to the edge? ---------- */

  function line(f, n, d, v, z) {   // the smallest (x-i)²+f(i) for every x (Felzenszwalb and Huttenlocher)
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
  }
  function spread(g, w, h) { const n = max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int16Array(n), z = new Float64Array(n + 1); for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; line(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = sqrt(d[x]); } return g; }

  // Draws something with a pen and measures it. The map says how deep a point lies inside, less than 0 is outside. In pixels of the map
  const sheet = document.createElement("canvas");
  function map(w, h, draw) {
    w = ceil(w); h = ceil(h); sheet.width = w; sheet.height = h; const pen = sheet.getContext("2d", { willReadFrequently: true }); pen.fillStyle = pen.strokeStyle = "#fff"; draw(pen);
    const ink = pen.getImageData(0, 0, w, h).data, a = new Float64Array(w * h), b = new Float64Array(w * h), deep = new Float32Array(w * h); for (let i = 0; i < a.length; i++) { const v = ink[i * 4 + 3] / 255; a[i] = v >= 1 ? 0 : v <= 0 ? 1e9 : max(0, 0.5 - v) ** 2; b[i] = v >= 1 ? 1e9 : v <= 0 ? 0 : max(0, v - 0.5) ** 2; }
    spread(a, w, h); spread(b, w, h); for (let i = 0; i < deep.length; i++) deep[i] = b[i] - a[i]; return { deep, w, h };
  }

  /* ---------- filling it with round things of all sizes ---------- */

  function pack({ deep, w, h }, { most, big, small, chance = Math.random, over = 0.9 }) {
    const room = Float32Array.from(deep), inside = [], out = []; for (let i = 0; i < room.length; i++) if (room[i] > small) inside.push(i); if (!inside.length) return out;
    for (let miss = 0; out.length < most && miss < 40;) {
      let at = -1, r = small; for (let k = 0; k < 30; k++) { const i = inside[floor(chance() * inside.length)]; if (room[i] > r) { r = room[i]; at = i; } } if (at < 0) { miss++; continue; } miss = 0;
      const x = at % w, y = floor(at / w); r = min(r, big * (0.62 + 0.38 * chance())); out.push({ x: x + 0.5, y: y + 0.5, r }); const reach = ceil(r + big), full = r * over;
      for (let v = max(0, y - reach); v <= min(h - 1, y + reach); v++) for (let u = max(0, x - reach); u <= min(w - 1, x + reach); u++) { const d = hypot(u - x, v - y) - full, i = v * w + u; if (d < room[i]) room[i] = d; }
    }
    return out;
  }
  return { map, pack };
})();
