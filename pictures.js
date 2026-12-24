/* pictures.js
   What the beads can turn into, drawn on a sheet of 400 by 320. A picture is a list of shapes
   from back to front: [outline, colour] is filled in, [line, colour, width] stays a line, and
   what lies in front stands out further.
   Colours: w cream, k dark, r red, g orange, b yellow, a pink, p ice blue.
   To add one, give it a name here and use that name as data-draw in index.html. */
const Pictures = (() => {
  "use strict";
  const R = (x, y, w, h, r = 10) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
  const person = (x, y) => [[C(x, y, 27), "w"], [`M${x - 46} ${y + 96}c0-74 92-74 92 0Z`, "w"]];
  const LIST = {
    search: [[R(156, 30, 142, 188, 14), "p"], [R(112, 52, 142, 188, 14), "a"], [R(68, 74, 142, 200, 14), "w"], ["M92 108H168", "k", 11], ["M92 136H186", "k", 11], ["M92 164H186", "b", 15], ["M92 192H176", "k", 11], ["M92 220H150", "k", 11], [C(262, 178, 56), "g"], [C(262, 178, 56), "k", 20], ["M306 222 350 266", "k", 28]],
    bank: [["M200 30 352 108H48Z", "k"], [C(200, 80, 17), "b"], [R(66, 118, 268, 22, 5), "p"], [R(84, 150, 38, 104, 6), "b"], [R(148, 150, 38, 104, 6), "a"], [R(214, 150, 38, 104, 6), "g"], [R(278, 150, 38, 104, 6), "w"], [R(50, 264, 300, 28, 7), "k"]],
    face: [["M62 92V52a14 14 0 0 1 14-14h40", "p", 15], ["M338 92V52a14 14 0 0 0-14-14h-40", "p", 15], ["M62 228v40a14 14 0 0 0 14 14h40", "p", 15], ["M338 228v40a14 14 0 0 1-14 14h-40", "p", 15], ["M136 292c0-52 128-52 128 0Z", "a"], [R(134, 70, 132, 172, 62), "b"], ["M128 146C118 74 152 44 202 44c50 0 84 32 70 102-10-30-22-42-34-48-26 22-76 20-110 48Z", "k"], [C(174, 160, 9), "k"], [C(228, 160, 9), "k"], ["M178 200q23 18 46 0", "k", 9]],
    graph: [["M108 92 206 168 316 78", "k", 9], ["M206 168 122 258", "k", 9], ["M206 168 306 248", "k", 9], ["M306 248 316 78", "k", 9], [C(108, 92, 38), "b"], [C(316, 78, 28), "a"], [C(122, 258, 28), "g"], [C(306, 248, 42), "w"], [C(206, 168, 48), "p"]],
    video: [[R(40, 52, 320, 216, 24), "k"], [R(58, 70, 136, 180, 14), "p"], ...person(126, 138), [R(206, 70, 136, 180, 14), "a"], ...person(274, 138), [C(324, 90, 8), "b"]],
    table: [[R(52, 44, 296, 232, 20), "w"], [R(52, 44, 296, 56, 20), "k"], [R(76, 122, 72, 28, 8), "p"], [R(164, 122, 72, 28, 8), "g"], [R(252, 122, 72, 28, 8), "a"], [R(76, 166, 72, 28, 8), "g"], [R(164, 166, 72, 28, 8), "b"], [R(252, 166, 72, 28, 8), "p"], [R(76, 210, 72, 28, 8), "a"], [R(164, 210, 72, 28, 8), "p"], [R(252, 210, 72, 28, 8), "g"]],
    chart: [[R(74, 186, 50, 90, 10), "p"], [R(142, 138, 50, 138, 10), "a"], [R(210, 166, 50, 110, 10), "g"], [R(278, 92, 50, 184, 10), "b"], ["M56 284H346", "k", 10], ["M98 140 166 88 234 118 304 44", "k", 10], [C(304, 44, 15), "w"]],
    chat: [[R(56, 46, 208, 116, 28), "p"], ["M96 150v52l50-46Z", "p"], [R(146, 136, 200, 112, 28), "a"], ["M306 236v52l-52-46Z", "a"], [C(116, 104, 11), "w"], [C(160, 104, 11), "w"], [C(204, 104, 11), "w"], ["M182 180H308", "k", 11], ["M182 206H270", "k", 11]],
    cart: [["M48 62h42l34 138h176", "k", 16], ["M100 92h238l-28 84H122Z", "b"], [C(150, 246, 24), "p"], [C(282, 246, 24), "p"], [R(166, 44, 62, 48, 8), "a"], [R(236, 28, 50, 64, 8), "g"]],
    truck: [[R(38, 78, 196, 136, 14), "p"], ["M240 116h64l50 54v44H240Z", "b"], ["M260 134h38l30 36h-68Z", "w"], [C(108, 226, 32), "k"], [C(292, 226, 32), "k"], [C(108, 226, 12), "g"], [C(292, 226, 12), "g"]],
    lock: [["M138 150V112a62 62 0 0 1 124 0v38", "w", 26], [R(92, 144, 216, 146, 28), "b"], [C(200, 204, 22), "k"], ["M200 208V250", "k", 19]],
    open: [["M138 150V86a62 62 0 0 1 124 0v10", "w", 26], [R(92, 144, 216, 146, 28), "p"], ["M156 216l32 32 58-62", "k", 22]],
    line: [[R(300, 74, 62, 172, 31), "w"], [R(226, 74, 62, 172, 31), "w"], [R(152, 74, 62, 172, 31), "w"], [R(78, 74, 62, 172, 31), "w"], [R(4, 44, 62, 172, 31), "b"], ["M35 236v50", "k", 14], ["M14 266 35 288 56 266", "k", 14]],
    base: [["M72 66V254c0 62 256 62 256 0V66Z", "w"], ["M72 134c0 58 256 58 256 0", "k", 17], ["M72 198c0 58 256 58 256 0", "k", 17], ["M72 66c0-56 256-56 256 0s-256 56-256 0Z", "p"], ["M72 66c0-56 256-56 256 0s-256 56-256 0Z", "k", 15]],
    ok: [["M46 124a40 40 0 0 1 80 0c0 48-80 62-80 112h84", "r", 38], ["M206 84a38 38 0 0 1 38 38v76a38 38 0 0 1-76 0v-76a38 38 0 0 1 38-38Z", "g", 38], ["M322 84a38 38 0 0 1 38 38v76a38 38 0 0 1-76 0v-76a38 38 0 0 1 38-38Z", "g", 38]],
    cloud: [["M116 238a58 58 0 0 1-6-116 84 84 0 0 1 160-14 66 66 0 0 1 12 130Z", "w"], ["M200 276V166", "p", 18], ["M162 202 200 162 238 202", "p", 18]],
    code: [[R(48, 48, 304, 224, 22), "k"], ["M144 118 98 160 144 202", "g", 18], ["M256 118 302 160 256 202", "a", 18], ["M218 104 182 216", "b", 18]],
    bolt: [["M222 28 104 178h78l-22 114 136-162h-84Z", "b"]],
    heart: [["M200 276C40 178 74 56 146 56c30 0 46 20 54 38 8-18 24-38 54-38 72 0 106 122-54 220Z", "a"]],
    robot: [["M200 74V36", "k", 10], [C(200, 32, 14), "b"], [R(96, 74, 208, 158, 36), "p"], [R(122, 106, 156, 78, 26), "k"], [C(166, 145, 14), "g"], [C(234, 145, 14), "g"], ["M166 210H234", "w", 10], [R(60, 122, 26, 62, 10), "a"], [R(314, 122, 26, 62, 10), "a"], [R(140, 244, 120, 40, 12), "k"]],
    mail: [[R(52, 68, 296, 190, 20), "w"], ["M58 82 200 184 342 82", "p", 16], [C(336, 74, 26), "b"]],
    quiz: [[R(82, 24, 236, 272, 24), "w"], [R(106, 50, 60, 60, 14), "b"], ["M121 81l12 13 20-27", "k", 12], ["M190 80H290", "k", 13], [R(106, 130, 60, 60, 14), "r"], ["M123 147l26 26M149 147l-26 26", "w", 12], ["M190 160H262", "k", 13], [R(106, 210, 60, 60, 14), "b"], ["M121 241l12 13 20-27", "k", 12], ["M190 240H282", "k", 13]],
    compass: [[C(200, 160, 140), "k"], [C(200, 160, 114), "w"], ["M200 62v20M200 238v20M102 160h20M278 160h20", "k", 13], ["M254 83 223 176 177 144Z", "r"], ["M146 237 223 176 177 144Z", "p"], [C(200, 160, 13), "k"]],
    tune: [["M58 72H342", "k", 20], ["M58 160H342", "k", 20], ["M58 248H342", "k", 20], ["M58 72H262", "b", 20], ["M58 160H132", "g", 20], ["M58 248H226", "a", 20], [C(262, 72, 38), "b"], [C(132, 160, 38), "g"], [C(226, 248, 38), "a"], [C(262, 72, 13), "k"], [C(132, 160, 13), "k"], [C(226, 248, 13), "k"]],
    sync: [["M36 88V232c0 38 128 38 128 0V88Z", "w"], ["M36 88c0-36 128-36 128 0s-128 36-128 0Z", "a"], ["M36 160c0 36 128 36 128 0", "k", 13], ["M236 88V232c0 38 128 38 128 0V88Z", "w"], ["M236 88c0-36 128-36 128 0s-128 36-128 0Z", "p"], ["M236 160c0 36 128 36 128 0", "k", 13], ["M176 160H222M203 138l23 22-23 22", "g", 15]],
    pin: [["M200 296C98 190 114 40 200 40s102 150 0 256Z", "b"], [C(200, 128, 34), "w"]],
  };
  const NS = "http://www.w3.org/2000/svg", names = Object.keys(LIST);
  const make = (tag, set) => { const e = document.createElementNS(NS, tag); for (const k in set) e.setAttribute(k, set[k]); return e; };
  // The picture asked for, or one that always is the same for the same title
  const pick = (name, title = "") => (LIST[name] ? name : names[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % names.length]);
  function sheet(name, title = "") {
    const list = LIST[pick(name, title)], svg = make("svg", { viewBox: "0 0 400 320", class: "sheet", "aria-hidden": "true" });
    for (const [d, c, w] of list) { const g = make("g", { class: `shape c-${c}` }); g.append(make("path", w ? { d, class: "line", "stroke-width": w } : { d, class: "fill" })); svg.append(g); }
    return svg;
  }
  // The same picture as points: where a bead goes, how far forward, and its colour. The points
  // sit as close as `most` beads allow
  const kept = new Map(), COLOURS = "wkrgbap";
  let pen = null;
  function points(name, title, most) {
    name = pick(name, title); const key = `${name} ${most}`; if (kept.has(key)) return kept.get(key);
    pen ||= document.createElement("canvas").getContext("2d"); pen.lineCap = pen.lineJoin = "round";
    const list = LIST[name].map(([d, c, w]) => [new Path2D(d), COLOURS.indexOf(c), w]); let out;
    for (let step = 6.6; ; step *= 1.06) {
      out = []; const high = step * 0.866;
      for (let j = 0; j * high <= 320; j++) for (let i = 0; i * step <= 400; i++) {
        const x = (i + (j % 2) / 2) * step, y = j * high;
        for (let n = list.length - 1; n >= 0; n--) { const [path, c, w] = list[n]; if (w) pen.lineWidth = w; if (w ? pen.isPointInStroke(path, x, y) : pen.isPointInPath(path, x, y)) { out.push(x - 200, y - 160, n / list.length, c); break; } }
      }
      if (out.length / 4 <= most) { out = { step, count: out.length / 4, at: new Float32Array(out) }; break; }
    }
    kept.set(key, out); return out;
  }
  return { sheet, points };
})();
