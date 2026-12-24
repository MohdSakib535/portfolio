/* beads.js
   A few thousand glossy beads. They hang in the shaft as if somebody had stopped time, come
   together as the picture of whatever is on the screen, and fall down when time runs again.
   A pointer pushes them aside, and they come back slowly. */
const Beads = (() => {
  "use strict";
  const { PI, sin, cos, sqrt, min, max, random, exp, floor } = Math;
  // The colours of pictures.js, in the same order: cream, dark, red, orange, yellow, pink, ice blue
  const COLOUR = [[1, 0.945, 0.886], [0.19, 0.02, 0.035], [0.89, 0.09, 0.06], [1, 0.41, 0.07], [1, 0.76, 0.1], [1, 0.62, 0.66], [0.66, 0.85, 1]];
  const DEPTH = 5200, smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), out = (x) => 1 - (1 - x) ** 3;

  function create(n) {
    const list = () => new Float32Array(n), data = new Float32Array(n * Stage.BEAD);
    const angle = list(), far = list(), deep = list(), size = list(), hue = new Uint8Array(n), chance = list();                      // where a bead hangs
    const ax = list(), ay = list(), az = list(), ar = list(), ac = new Float32Array(n * 3), t = list().fill(1), wait = list();   // where its last move began
    const ox = list(), oy = list(), vx = list(), vy = list();                                                                     // how far it was pushed
    for (let i = 0; i < n; i++) { angle[i] = random() * 2 * PI; far[i] = 0.3 + 0.85 * sqrt(random()); deep[i] = random() * DEPTH; size[i] = 3.5 + 9 * random() ** 2.4; chance[i] = random(); const h = random(); hue[i] = h < 0.44 ? 0 : h < 0.7 ? 1 : h < 0.82 ? 2 : h < 0.95 ? 3 : 4; }
    let goal = null, heap = null, time = 0;

    // A heap that fills the pit from the floor up, a little higher here and there. It lies there in
    // layers: what was passed first is at the bottom
    function pile(w, h, layer) {
      if (heap && heap.w === w) return heap; const r = max(5.5, min(9, sqrt(w * h * 0.62 / n) * 0.5)), cells = [], step = r * 2, high = step * 0.87, hill = (x) => 0.62 + 0.24 * sin(x / w * 5.1 + 0.8) + 0.14 * sin(x / w * 13 + 2);
      for (let j = 0; j < 90; j++) for (let i = 0; i * step < w + step; i++) { const x = (i + (j % 2) / 2) * step; cells.push([x, j * high + r, (j * high) / hill(x) + random() * r * 3, null]); }
      cells.sort((a, b) => a[2] - b[2]); heap = { w, r, at: cells.slice(0, min(n, floor(w * h * 0.6 / (r * r * 3.48)))) }; const some = heap.at.length; while (heap.at.length < n) heap.at.push([0, 0, 0, null, true]); heap.at.forEach((c, i) => { c[3] = layer(min(1, max(0, i / some + (random() - 0.5) * 0.09)), random()); }); for (let i = n - 1; i > 0; i--) { const k = floor(random() * (i + 1));[heap.at[i], heap.at[k]] = [heap.at[k], heap.at[i]]; } return heap;
    }

    /* next: null for the shaft, { el, points } for a picture inside el, { el, fall: true } for the heap */
    function aim(next, scroll) {
      if ((next && goal && next.el === goal.el && next.points === goal.points) || (!next && !goal)) return; const had = goal?.fall ? n : goal?.points.count || 0, has = next?.fall ? n : next?.points.count || 0;
      for (let i = 0; i < n; i++) {
        if (i >= had && i >= has) continue; const k = i * 8;
        ax[i] = data[k]; ay[i] = data[k + 1] + scroll; az[i] = data[k + 2]; ar[i] = data[k + 3]; ac[i * 3] = data[k + 4]; ac[i * 3 + 1] = data[k + 5]; ac[i * 3 + 2] = data[k + 6];
        t[i] = 0; wait[i] = next?.fall ? chance[i] * 1.5 : i < has ? chance[i] * 0.35 : chance[i] * 0.2; if (next?.fall && (ay[i] - scroll > 0 || az[i] > 500 || az[i] < -400)) { ay[i] = scroll - 500 - chance[i] * 900; az[i] = 0; ar[i] = 7; }
      }
      goal = next;
    }

    /* v: { W, H, scroll, x, y, z (camera), road(z) => [x, y], wide, high, calm, mouse, burst,
       tints (five colours for the beads in the shaft), layer(0…1) => colour of a layer in the heap } */
    function move(dt, v) {
      time += dt; const F = Stage.F, { W, H, scroll, x: cx, y: cy, z: cz, calm, mouse, burst, tints } = v, step = min(dt, 0.05), back = exp(-step * 2.6), near = burst == null ? 0 : min(260, n >> 3);
      let box = null, scale = 1, count = 0, at = null, fall = null; if (goal) { box = goal.el.getBoundingClientRect(); if (goal.fall) { fall = pile(box.width, box.height, v.layer); count = n; } else { scale = box.width / 400; count = goal.points.count; at = goal.points.at; } }
      const mx = mouse.x - W / 2, my = mouse.y - H / 2, bx = box ? box.left + box.width / 2 - W / 2 : 0, by = box ? box.top + box.height / 2 - H / 2 : 0;
      const ty = at ? sin(time * 0.5) * 0.16 + (mouse.on ? max(-1, min(1, (mx - bx) / W)) * 0.6 : 0) : 0, tx = at ? sin(time * 0.37 + 1) * 0.1 - (mouse.on ? max(-1, min(1, (my - by) / H)) * 0.5 : 0) : 0, cyaw = cos(ty), syaw = sin(ty), cpit = cos(tx), spit = sin(tx), radius = at ? goal.points.step * 0.5 * scale : 0;
      for (let i = 0, k = 0; i < n; i++, k += 8) {
        let x, y, z, r, c, gloss = 1;
        if (i >= n - near) {   // set free by the button: they fly out of the page
          const e = out(min(1, max(0, burst - 0.02 - chance[i] * 0.05) * 3.2)), a = angle[i], s = e * (0.25 + chance[i]); x = v.bx + cos(a) * s * W * 0.62 - cx; y = v.by + sin(a) * s * H * 0.72 - cy - sin(e * PI) * 60; z = -cz - s * 620 * far[i]; r = burst > 0.02 ? size[i] * 1.15 : 0; c = tints[hue[i]]; if (z < -F * 0.9) r = 0;
          data[k] = x; data[k + 1] = y; data[k + 2] = z; data[k + 3] = r; data[k + 4] = c[0]; data[k + 5] = c[1]; data[k + 6] = c[2]; data[k + 7] = 1; continue;
        }
        if (i < count) {
          if (fall) { const p = fall.at[i]; x = box.left + p[0] - W / 2; y = box.bottom - p[1] - H / 2; z = 0; r = p[4] ? 0 : fall.r; c = p[3]; }
          else { const p = i * 4, u = at[p] * scale, w = at[p + 1] * scale, d = -at[p + 2] * 62 * scale, zz = d * cyaw - u * syaw; x = bx + u * cyaw + d * syaw; y = by + w * cpit - zz * spit; z = zz * cpit + w * spit; r = radius; c = COLOUR[at[p + 3]]; }
        } else {
          const a = angle[i] + time * 0.012, d = ((deep[i] - time * 14 - cz) % DEPTH + DEPTH) % DEPTH - F * 0.94, q = v.road(d + cz); x = q[0] + cos(a) * far[i] * v.wide - cx; y = q[1] + sin(a) * far[i] * v.high - cy; z = d; c = tints[hue[i]];
          r = size[i] * (1 + 0.5 * far[i]) * min(1, (d + F * 0.94) / 200) * min(1, (DEPTH - F * 0.94 - d) / 900) * (1 - calm);
        }
        let red = c[0], green = c[1], blue = c[2];
        if (t[i] < 1) {
          if (wait[i] > 0) wait[i] -= step; else t[i] = min(1, t[i] + step / (fall ? 1.5 : 0.95)); const q = t[i], sx = ax[i], sy = ay[i] - scroll, sz = az[i], j = i * 3;
          if (fall) { const g = q < 0.72 ? (q / 0.72) ** 2 : 1 - 0.1 * sin((q - 0.72) / 0.28 * PI) * (0.4 + chance[i]), e = smooth(q * 1.2); x = sx + (x - sx) * e; y = sy + (y - sy) * g; z = sz + (z - sz) * e; r = ar[i] + (r - ar[i]) * e; red = ac[j] + (red - ac[j]) * e; green = ac[j + 1] + (green - ac[j + 1]) * e; blue = ac[j + 2] + (blue - ac[j + 2]) * e; }
          else { const e = smooth(q), s = sin(e * PI), a = angle[i]; x = sx + (x - sx) * e + cos(a) * s * 46; y = sy + (y - sy) * e + sin(a) * s * 46; z = sz + (z - sz) * e - s * 170 * chance[i]; r = ar[i] + (r - ar[i]) * e; red = ac[j] + (red - ac[j]) * e; green = ac[j + 1] + (green - ac[j + 1]) * e; blue = ac[j + 2] + (blue - ac[j + 2]) * e; }
        }
        // the pointer
        const w = F / (z + F); if (mouse.on && w > 0) { const dx = x * w - mx, dy = y * w - my, d2 = dx * dx + dy * dy, R = 92; if (d2 < R * R) { const d = sqrt(d2) || 1, f = (1 - d / R) * 2400 * step; vx[i] += dx / d * f; vy[i] += dy / d * f; } }
        if (vx[i] || vy[i] || ox[i] || oy[i]) { vx[i] -= ox[i] * 7 * step; vy[i] -= oy[i] * 7 * step; vx[i] *= back; vy[i] *= back; ox[i] += vx[i] * step; oy[i] += vy[i] * step; if (ox[i] * ox[i] + oy[i] * oy[i] < 0.01 && vx[i] * vx[i] + vy[i] * vy[i] < 0.5) ox[i] = oy[i] = vx[i] = vy[i] = 0; x += ox[i]; y += oy[i]; }
        data[k] = x; data[k + 1] = y; data[k + 2] = z; data[k + 3] = r; data[k + 4] = red; data[k + 5] = green; data[k + 6] = blue; data[k + 7] = gloss;
      }
      return near;
    }
    return { n, data, aim, move, get goal() { return goal; }, forget() { heap = null; } };
  }
  return { create };
})();
