/* index.js
   Runs the page. Scrolling moves the lift, the lift moves the camera, and the
   camera decides which floor is awake. Everything a visitor can read or press
   is ordinary HTML and works without the building. */
(() => {
  "use strict";
  const { $, $$ } = Demos, { stage, Ops, UNITS, SUITES } = Floors;
  const root = document.documentElement, canvas = $("#stage");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 900px)"), hovers = matchMedia("(hover: hover)");
  const NAMES = ["Roof", "Studio", "AI lab", "Tenants", "Gates", "Operations", "People", "Server room", "Lobby"], KEYS = "R7654321G", LAST = NAMES.length - 1;
  const RAD = Math.PI / 180, FOV = 24 * RAD, SPREAD = 2 * Math.tan(FOV / 2);
  const now = () => performance.now() / 1000;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const near = (dt, speed) => 1 - Math.exp(-dt * speed);     // how far to move towards a goal in this frame

  const demos = Demos.start(); clearTimeout(window.plain); root.classList.add("js");

  /* ---------- where are we? ----------
     Each section holds the lift while it is being read. Between two sections
     the lift travels: pos 2.5 is half way from stop 2 to stop 3. */

  const sections = $$("main [data-stop]");
  let vw = 1, vh = 1, words = 400, stops = [], goal = 0, pos = 0;
  function measure() {
    vw = root.clientWidth; vh = canvas.clientHeight || innerHeight; words = $("#hero-h").offsetTop; const y = scrollY, phone = small.matches;
    stops = sections.map((el) => { const r = el.getBoundingClientRect(); return { top: r.top + y, bottom: r.bottom + y }; });
    stops.forEach((s, k) => {
      const next = stops[k + 1];
      s.from = k ? s.top - vh * (phone ? 0.12 : 0.2) : 0;
      s.till = !next ? Infinity : !k ? vh * 0.04 : phone ? next.top - vh * 0.8 : Math.max(s.from, s.bottom - vh * 0.8);
    });
  }
  function locate(y) {
    for (let k = 0; k < LAST; k++) {
      if (y <= stops[k].till) return k;
      if (y < stops[k + 1].from) return k + smooth(stops[k].till, stops[k + 1].from, y);
    }
    return LAST;
  }
  // a lift does not stop between two floors: when the page rests, it goes on to the nearest one
  let moved = -9; const docked = (at) => (now() - moved > 0.4 ? Math.round(at) : at);
  // how far through the current section the reader is, 0 to 1
  const reading = (k) => { const s = stops[k]; return s && s.till > s.from && s.till < Infinity ? clamp((scrollY - s.from) / (s.till - s.from)) : 0.5; };

  /* ---------- the lift panel ---------- */

  const GLYPHS = {
    R: "11110100011000111110101001001010001", 7: "11111000010001000100010000100001000", 6: "01110100001000011110100011000101110", 5: "11111100001111000001000011000101110",
    4: "00010001100101010010111110001000010", 3: "11111000100010000010000011000101110", 2: "01110100010000100010001000100011111", 1: "00100011000010000100001000010001110",
    G: "01110100011000010111100011000101110", down: "00100001000010010101011100010000000", up: "00000001000111010101001000010000100",
  };
  const led = $("#led").getContext("2d"); let ledWas = "";
  function drawLed(key, way, t) {
    const roll = way ? Math.floor(t * 14) % 9 : 0, now = key + way + roll; if (now === ledWas) return; ledWas = now;
    const on = new Set(), plot = (glyph, x0, dy) => { for (let i = 0; i < 35; i++) if (GLYPHS[glyph][i] === "1") on.add(x0 + (i % 5) + ((1 + Math.floor(i / 5) + dy + 9) % 9) * 14); };
    if (way) { plot(way > 0 ? "down" : "up", 1, way * roll); plot(key, 8, 0); } else plot(key, 5, 0);
    led.clearRect(0, 0, 112, 72);
    for (let i = 0; i < 126; i++) { led.fillStyle = on.has(i) ? "#ffb238" : "#1b2350"; led.beginPath(); led.arc((i % 14) * 8 + 4, Math.floor(i / 14) * 8 + 4, 2.9, 0, 7); led.fill(); }
  }

  const lift = $("#lift"), liftOpen = $("#liftOpen"), keys = $$(".lift__keys a"), menu = $$(".bar__nav a");
  const BELONGS = { 2: 0, 3: 0, 4: 0, 5: 1, 6: 2, 7: 3, 8: 4 };       // which link in the top bar covers which stop
  let here = -1, asked = 0;
  function arriveAt(k) {
    if (k === here) return; here = k;
    keys.forEach((a, i) => (i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    menu.forEach((a, i) => (BELONGS[k] === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    $("#liftName").textContent = NAMES[k]; $("#ledText").textContent = `Now at: ${NAMES[k]}`;
    asked ||= k === 2 ? 1 : 0;
  }
  const panel = (open) => { lift.classList.toggle("is-open", open); liftOpen.setAttribute("aria-expanded", String(open)); };
  liftOpen.addEventListener("click", () => panel(!lift.classList.contains("is-open")));
  keys.forEach((a) => a.addEventListener("click", () => panel(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && lift.classList.contains("is-open")) { panel(false); liftOpen.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!lift.contains(e.target)) panel(false); });

  /* ---------- day shift, night shift ---------- */

  const shift = $("#shift"); let day = root.dataset.shift === "day" ? 1 : 0;
  function setShift(name) {
    root.dataset.shift = name; shift.setAttribute("aria-checked", String(name === "day"));
    $('meta[name="theme-color"]').content = name === "day" ? "#e9f1fd" : "#071032"; wake();
  }
  shift.addEventListener("click", () => { const name = root.dataset.shift === "day" ? "night" : "day"; setShift(name); try { localStorage.setItem("shift", name); } catch { /* private window */ } });

  /* ---------- things open when the lift gets there ---------- */

  const waiting = new Set();
  const watch = new IntersectionObserver((list) => { list.forEach((e) => (e.isIntersecting ? waiting.add(e.target) : waiting.delete(e.target))); reveal(); }, { rootMargin: "0px 0px -6% 0px" });
  $$(".floor__in > *").forEach((el) => { el.stop = +el.closest("[data-stop]").dataset.stop; watch.observe(el); });
  function reveal() {
    let n = 0; for (const el of waiting) { if (goal < el.stop - 0.45) continue; el.style.setProperty("--n", n++); el.classList.add("in"); waiting.delete(el); watch.unobserve(el); if (el.id === "signin") pass.drop(); }
  }

  /* ---------- people: the job being read lights up its team ---------- */

  const jobs = $$(".job"); let team = 2;
  function readJobs() {
    const line = innerHeight * (small.matches ? 0.5 : 0.42); let best = 0, gap = Infinity;
    jobs.forEach((j, i) => { const r = j.getBoundingClientRect(), d = r.top > line ? r.top - line : r.bottom < line ? line - r.bottom : 0; if (d < gap) { gap = d; best = i; } });
    if (stage.people.team !== best) { stage.people.team = best; jobs.forEach((j, i) => j.classList.toggle("is-now", i === best)); }
  }

  /* ---------- reception ---------- */

  const MAIL = "mohdsakib9398@gmail.com";
  const who = $("#who"), topic = $("#topic"), msg = $("#msg");
  function writePass() { const name = who.value.trim() || "Your name"; $("#passName").textContent = name; $("#passName").style.fontSize = `${clamp(330 / Math.max(...name.split(/\s+/).map((w) => w.length), 8), 17, 27)}px`; $("#passTopic").textContent = topic.value; }
  function tellTime() { const at = new Date(), say = (o) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", ...o }).format(at); $("#passDay").textContent = say({ day: "numeric", month: "short" }); $("#passTime").textContent = `${say({ hour: "2-digit", minute: "2-digit" })} IST`; }
  who.addEventListener("input", () => { writePass(); pass.nudge(60); });
  topic.addEventListener("change", () => { writePass(); pass.nudge(-190); });
  $$("[data-topic]").forEach((a) => a.addEventListener("click", () => { topic.value = a.dataset.topic; writePass(); }));
  $("#signin").addEventListener("submit", (e) => {
    e.preventDefault(); const name = who.value.trim(), text = msg.value.trim() || "Hello Sakib,";
    stage.lobby.posted = now(); pass.nudge(520); wake();
    location.href = `mailto:${MAIL}?subject=${encodeURIComponent(topic.value + (name ? `, from ${name}` : ""))}&body=${encodeURIComponent(name ? `${text}\n\n${name}` : text)}`;
    $("#signNote").textContent = `Your mail app should be open with the draft. If it isn’t, write to ${MAIL}.`;
  });
  $("#copyMail").addEventListener("click", async (e) => {
    const b = e.currentTarget; let ok = true;
    try { await navigator.clipboard.writeText(MAIL); } catch { const s = getSelection(); s.selectAllChildren($('.ways a[href^="mailto:"]')); ok = document.execCommand("copy"); }
    b.textContent = ok ? "Copied" : "Selected"; setTimeout(() => { b.textContent = "Copy"; }, 2200);
  });

  /* The pass hangs on its cord: a weight on a string that only pulls when it is tight */
  const pass = (() => {
    const box = $("#pass"), card = $("#passCard"), cords = $$("#cord path"), LONG = 136; let x = 0, y = 0, vx = 0, vy = 0, a = 0, va = 0, held = null, still = true, hung = false;
    function paint() {
      card.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${a.toFixed(4)}rad)`; card.style.backgroundPosition = `${clamp(50 + a * 160, 0, 100)}% ${clamp(40 + a * 90, 0, 100)}%`;
      const hx = 110 + x, hy = 160 + y, slack = Math.max(0, LONG - Math.hypot(x, y + LONG)) * 0.7;
      [-1, 1].forEach((k, i) => cords[i].setAttribute("d", `M${110 + k * 34} 24 Q${(110 + k * 20 + hx) / 2 + k * slack} ${(hy + 24) / 2 + slack} ${hx + k * 4} ${hy}`));
    }
    function step(dt) {
      if (still || !box.offsetParent) return; const n = 4, h = Math.min(dt, 0.033) / n;
      for (let i = 0; i < n; i++) {
        if (held) { vx = (held.x - x) * 14; vy = (held.y - y) * 14; } else vy += 2600 * h;
        const dx = x, dy = y + LONG, d = Math.hypot(dx, dy) || 1, over = d - LONG;
        if (over > 0) { const pull = over * 620 + Math.max(0, (vx * dx + vy * dy) / d) * 26; vx -= (dx / d) * pull * h; vy -= (dy / d) * pull * h; }
        const drag = Math.exp(-h * 1.5); vx *= drag; vy *= drag; x += vx * h; y += vy * h;
        va += (-(a + Math.atan2(dx, Math.max(40, dy))) * 150 - va * 6) * h; a += va * h;
      }
      if (!held && Math.abs(vx) + Math.abs(vy) + Math.abs(va * 60) < 1.2 && Math.abs(x) < 0.5) still = true;
      paint();
    }
    card.addEventListener("pointerdown", (e) => { card.setPointerCapture(e.pointerId); held = { px: e.clientX - x, py: e.clientY - y, x, y }; still = calm.matches; });
    card.addEventListener("pointermove", (e) => { if (held) { held.x = clamp(e.clientX - held.px, -260, 160); held.y = clamp(e.clientY - held.py, -120, 150); } });
    for (const type of ["pointerup", "pointercancel"]) card.addEventListener(type, () => { held = null; });
    paint();
    return { step, nudge(v) { if (!calm.matches) { vx += v; still = false; } }, drop() { if (!hung && !calm.matches) { hung = true; y = -300; vx = 170; a = 0.5; still = false; paint(); } } };
  })();

  /* ---------- the camera ---------- */

  const WORD = { x: -42, wide: 182 };                             // the five buildings, seen from the street
  const HEIGHT = [3.5, 19, 19, 19, 18, 20, 16, 15, 17];            // how steeply each floor is looked down upon, in degrees
  const STAND = [0, 6, 8, 8, 10, 8, 10, 10, 8];                     // how far each room is turned on its dial when it has just come out
  function stationOf(k) {
    const wide = vw / vh;
    if (small.matches) {
      const fov = 46 * RAD;    // a wide lens on a narrow screen, so the word still has depth
      if (!k && wide > 1.2) return { x: WORD.x - 4, y: 24, az: -26 * RAD, el: 5 * RAD, dist: 162 / (0.39 * 2 * Math.tan(fov / 2) * wide), sx: 0.53, sy: 0.04, fov };    // on its side: words left, building right
      if (!k) { const room = words - 64, tall = 0.44 * vw; return { x: WORD.x - 7, y: 22, az: -33 * RAD, el: 5 * RAD, dist: (158 / (0.93 * 2 * Math.tan(fov / 2) * wide)) * Math.max(1, tall / room), sx: 0, sy: 1 - (2 * (64 + room * 0.47)) / vh, fov }; }    // between the top bar and the words
      // the room has to fit between the top bar and the sheet with the words, which begins at 62% of the screen
      const dist = clamp(Math.max(19.5 / (1.07 * wide), 13.9 / (0.62 - 56 / vh)) / SPREAD, 40, 110), middle = Math.min(0.4, 0.62 - 16 / vh - 7.2 / (SPREAD * dist));
      return { x: 0, y: (LAST - k) * 6.2 + 2.3, z: Tower.OUT, az: 28 * RAD, el: (HEIGHT[k] + 1.5) * RAD, dist, sx: 0, sy: 1 - 2 * middle, fov: FOV };
    }
    if (!k) { const dist = Math.max(230, WORD.wide / (0.86 * SPREAD * wide)), scale = vh / (SPREAD * dist); return { x: WORD.x, y: 19, az: -16 * RAD, el: 3.5 * RAD, dist, sx: 0, sy: clamp(1 - (2 * (132 + 30.6 * scale)) / vh, 0.02, 0.36), fov: FOV }; }    // roofs just under the top bar
    return { x: 0, y: (LAST - k) * 6.2 + 2.2, z: Tower.OUT, az: 28 * RAD, el: HEIGHT[k] * RAD, dist: clamp(19.4 / (0.535 * SPREAD * wide), 42, 80), sx: 0.4, sy: 0, fov: FOV };
  }
  function cameraAt(p) {
    const k = Math.min(LAST - 1, Math.floor(p)), u = p - k, a = stationOf(k), b = stationOf(k + 1), c = {}, away = Math.sin(Math.PI * u) ** 2, by = Math.min(u, 1 - u);
    c.dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), u));
    const slide = Math.abs(a.dist - b.dist) > 1 ? (a.dist - c.dist) / (a.dist - b.dist) : smooth(0.06, 0.94, u);    // fly in a straight line
    for (const key of ["x", "y"]) c[key] = mix(a[key], b[key], slide);
    for (const key of ["az", "el", "sx", "sy", "fov"]) c[key] = mix(a[key], b[key], u);
    // between two floors the camera stands back to see the whole tower turn, and only then goes to meet the room that is coming out
    c.z = (k ? 1 - smooth(0, 0.38, by) : smooth(0.62, 1, u)) * b.z; if (k) c.dist *= 1 + 0.42 * away;
    return { ...c, haze: Math.exp(mix(Math.log(k ? a.dist * 1.4 + 30 : a.dist * 1.12), Math.log(b.dist * 1.4 + 30), u)) };
  }

  const SHAFT = Building.WORD.find((l) => l.name === "I").at + 0.5; let u_was = 0;
  const engine = Engine.create(canvas); let floorsReady = false, view = null;
  const pointer = { x: 0, y: 0, on: false, sx: 0, sy: 0 }, lean = { x: 0, y: 0, team: 2, zoom: 1 };
  let budget = small.matches ? 1.5e6 : 2.7e6, slow = 0, frames = 0, born = now();
  function fit() { if (!engine) return; const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h))); engine.resize(Math.round(w * k), Math.round(h * k)); }

  const SUN = [[-0.42, 0.35, -0.72], [-0.5, 0.62, 0.6]].map((v) => v.map((n) => n / Math.hypot(...v)));
  const join = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  function draw(t, dt) {
    const cam = cameraAt(pos), low = clamp(pos), still = calm.matches ? 1 : clamp((t - born) / 2.8), settle = (1 - still) ** 3, at = Math.round(pos), read = at ? (reading(at) - 0.5) * smooth(0.5, 0, Math.abs(pos - at)) : 0;
    const asking = t - stage.lab.at; lean.zoom += ((at === 2 && asking > 0.2 && asking < 4.6 ? 0.92 : 1) - lean.zoom) * near(dt, 2.2);
    lean.team += (stage.people.team - lean.team) * near(dt, 3); const people = Math.max(0, 1 - Math.abs(pos - 6));
    cam.az += lean.x * mix(5, 3.4, low) * RAD - settle * 13 * RAD + (calm.matches ? 0 : Math.sin(t * 0.21) * 0.7 * RAD);
    cam.el = Math.max(0.6 * RAD, cam.el + lean.y * mix(1.2, 2.2, low) * RAD); cam.dist *= (1 + settle * 0.3) * lean.zoom;
    if (at) { const more = Math.max(0, Tower.slid(LAST - at) - Tower.OUT); cam.z += more * 0.9; cam.dist += more * 0.5; }    // a room that is turned comes further out: keep it in the middle
    view = Engine.camera(cam, canvas.clientWidth / canvas.clientHeight);

    // the room turns slowly on its dial while its text is being read, and towards the team being read about
    const sway = hint(t, at), rest = (f) => STAND[LAST - f] * RAD + (LAST - f === at ? read * 16 * RAD + (lean.team - 2) * 2.4 * RAD * people : 0);
    Tower.warm = hover || sway !== null; Tower.step(dt, pos, (f) => rest(f) + (LAST - f === at ? sway ?? 0 : 0), calm.matches, floorsReady); if (sway !== null) handle(LAST - at, cam.az, rest(LAST - at));
    const lights = Floors.ALL.map(({ light }, f) => [0, 1, 2].map((i) => mix(light.night[i], light.day[i], day) * mix(mix(0.12, 0.45, day), 1, Tower.power(f))).concat(Tower.glass(f)));
    const see = floorsReady ? Floors.ALL.map((_, f) => f).filter(Tower.seen) : [];
    const u = clamp(pos, 1, LAST), k = Math.floor(u); stage.lift = (LAST - k - smooth(0.36, 0.64, u - k)) * 6.2;    // the lift only moves while the floors are shut
    const settled = pos > 0.97 && Math.abs(pos - at) < 0.02 && Tower.floors[LAST - at].boot > 0.7; stage.doors += ((settled ? 1 : 0) - stage.doors) * (calm.matches ? 1 : near(dt, settled ? 2.6 : 9));

    const where = pointer.on && pos < 0.4 ? windowAt(pointer.x, pointer.y) : null;
    const car = pos > 1 && !calm.matches ? { x: SHAFT, y: Engine.GRID.rows - (stage.lift + 1.6) / Engine.CELL.h, k: Math.min(1, Math.abs(pos - u_was) / Math.max(dt, 0.001)) } : null; u_was = pos;    // the lift's own light, running down the front of the tower
    engine.setGrid(Building.lights.step(dt, where, 3.2, car)); if (see.includes(3)) engine.setChart(Ops.line);
    const inside = floorsReady && pos > 0.05 ? Floors.play(see, t, dt) : null, street = pos < 1 ? Building.street(t) : null, both = (key) => (inside && street ? inside[key].map((a, i) => join(a, street[key][i])) : (inside || street)?.[key]);
    const sun = SUN[0].map((v, i) => mix(v, SUN[1][i], day)), l = Math.hypot(...sun);
    engine.draw({ cam: view, time: t, day, sun: sun.map((v) => v / l), apart: smooth(0.3, 0.92, pos), haze: cam.haze, floors: lights, live: both("live"), liveSee: both("liveSee"), glows: inside?.glows ?? [], poses: Tower.poses(), bloom: mix(0.2, 0.06, day), see, ground: true, mirror: pos < 0.96 || pos > 6.02 });
  }

  /* ---------- pointing at the building ---------- */

  // the spot under the pointer on an upright plane that faces the street, or the front of a room, wherever that room stands now
  function hit(z, px, py, floor = null) {
    if (!view) return null; const nx = (px / canvas.clientWidth) * 2 - 1, ny = 1 - (py / canvas.clientHeight) * 2, m = view.ivp;
    const un = (d) => { const w = m[3] * nx + m[7] * ny + m[11] * d + m[15]; return [0, 1, 2].map((i) => (m[i] * nx + m[4 + i] * ny + m[8 + i] * d + m[12 + i]) / w); };
    const [a, b] = [un(-1), un(1)].map((p) => (floor === null ? p : Tower.toRoom(floor, p))), k = (z - a[2]) / (b[2] - a[2]); return k > 0 && k < 1 ? [mix(a[0], b[0], k), mix(a[1], b[1], k)] : null;
  }
  function windowAt(px, py) { const p = hit(5.84, px, py); return p && { x: (p[0] - Engine.GRID.x0) / Engine.CELL.w, y: Engine.GRID.rows - p[1] / Engine.CELL.h }; }
  // what can be pressed on this floor → a function, or nothing
  function target(px, py) {
    const k = Math.round(pos); if (!engine || Math.abs(pos - k) > 0.08) return null; const f = LAST - k, y0 = f * 6.2; let p;
    if (k === 5 && (p = hit(3.66, px, py, f))) { const pod = Ops.pods.find((q) => Math.abs(Ops.home(q)[0] - p[0]) < 0.62 && p[1] - y0 > -0.1 && p[1] - y0 < 2.3); if (pod) return () => demos.drill.flip(pod.i); }
    if (k === 7 && (p = hit(-0.86, px, py, f))) { const i = UNITS.findIndex((u) => Math.abs(u.x - p[0]) < 1.6 && Math.abs(u.y - (p[1] - y0)) < 0.21); if (i >= 0) return () => demos.racks.pickUnit(i); }
    if (k === 3 && (p = hit(-0.86, px, py, f))) { const i = SUITES.findIndex((s) => Math.abs(s.x - p[0]) < 1.72 && p[1] - y0 > 0 && p[1] - y0 < 4.1); if (i >= 0) return () => demos.bank.pick(i); }
    return null;
  }
  // a place in the world → where that is on the screen, and how many pixels one metre is there
  function onScreen(c) {
    const m = view.vp, w = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15], W = canvas.clientWidth, H = canvas.clientHeight;
    return { x: ((m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / w * 0.5 + 0.5) * W, y: (0.5 - (m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / w * 0.5) * H, unit: (view.f * H) / 2 / w };
  }
  // the dial under the room that is out: which floor, and where it is on the screen
  function dial() {
    const k = Math.round(pos), f = LAST - k; if (!engine || !view || k < 1 || Math.abs(pos - k) > 0.12 || Tower.floors[f].out < 0.9) return null;
    const p = onScreen(Tower.toWorld(f, [0, f * 6.2 + 1.2, 0])); return { f, x: p.x, y: p.y, r: Tower.RING * p.unit };
  }
  const room = (x, y) => { const d = dial(); return d && Math.abs(x - d.x) < d.r && Math.abs(y - d.y) < d.r * 0.62 ? d : null; };
  function press(px, py) { if (engine && pos < 0.4) { const w = windowAt(px, py); if (w) Building.lights.wave(w.x, w.y); } else target(px, py)?.(); }
  const page = (el) => !!el.closest(".floor__in, .hero a, .lift, .bar, .foot");

  /* The first room that comes out shows that it can be turned: it sways, and a handle rides along on the ring.
     Once is enough. Whoever hurries on sees it again on the next floor, three times at most. */
  const tip = $("#tip"); let shown = 0, seen = 0, hover = false;
  function hint(t, at) {
    if (shown < 0) return null; const ready = at > 0 && Math.abs(pos - at) < 0.02 && Tower.floors[LAST - at].boot > 0.98;
    if (!shown && ready) { shown = t + (calm.matches ? 0 : 0.35); if (calm.matches) setTimeout(wake, 7100); }
    const age = t - shown; if (shown && (Tower.touched || age > 7)) shown = -1; else if (shown && !ready) { seen += 1 + Math.max(0, age); shown = seen > 3 || age > 2.5 ? -1 : 0; }
    const on = shown > 0 && age >= 0; tip.classList.toggle("is-on", on);
    return on ? (calm.matches ? 0 : Math.sin(age * 2.5) * 13 * RAD * smooth(0, 0.5, age) * smooth(6.2, 4.6, age)) : null;
  }
  function handle(f, az, rest) {
    const c = Tower.toWorld(f, [0, f * 6.2 - 0.6, 0]), a = az + Tower.floors[f].yaw - rest, p = onScreen([c[0] + Math.sin(a) * Tower.RING, c[1], c[2] + Math.cos(a) * Tower.RING]);
    tip.style.translate = `${p.x.toFixed(1)}px ${(small.matches ? Math.min(p.y, vh * 0.62 - 23) : p.y).toFixed(1)}px`;    // never under the sheet
  }

  let grip = null, turned = false;
  addEventListener("pointermove", (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = e.pointerType !== "touch" || e.buttons > 0; pointer.sx = clamp((e.clientX / vw) * 2 - 1, -1, 1); pointer.sy = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1);
    if (grip?.id === e.pointerId) {
      const by = e.clientX - grip.x, ms = e.timeStamp - grip.at; grip.x = e.clientX; grip.at = e.timeStamp; grip.gone += Math.abs(by);
      if (grip.gone > 7 && Tower.held === null) { Tower.hold(grip.f); turned = true; root.classList.add("is-turning"); }
      if (Tower.held !== null) { Tower.drag(by / grip.r, ms / 1000); wake(); }
      return;
    }
    if (!hovers.matches) return; const free = !page(e.target); hover = free && !!room(e.clientX, e.clientY);
    document.body.style.cursor = free && target(e.clientX, e.clientY) ? "pointer" : hover ? "grab" : "";
  }, { passive: true });
  addEventListener("pointerdown", (e) => { turned = false; const d = e.button || page(e.target) || root.classList.contains("is-zoomed") ? null : room(e.clientX, e.clientY); if (d) { grip = { id: e.pointerId, f: d.f, r: d.r * 0.9, x: e.clientX, at: e.timeStamp, gone: 0 }; root.classList.add("is-gripped"); } });
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { if (grip?.id === e.pointerId) { grip = null; Tower.drop(); root.classList.remove("is-gripped", "is-turning"); wake(); } });
  // the arrow keys turn it too
  addEventListener("keydown", (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key], d = way && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest?.("input, select, textarea") && dial();
    if (d) { Tower.hold(d.f); Tower.drag(way * (calm.matches ? 0.14 : 0.03), 0.03); Tower.drop(); wake(); }
  });
  window.visualViewport?.addEventListener("resize", () => root.classList.toggle("is-zoomed", visualViewport.scale > 1.02));
  root.addEventListener("pointerleave", () => { pointer.on = hover = false; });
  document.addEventListener("click", (e) => { if (!page(e.target) && !turned) press(e.clientX, e.clientY); });    // letting go of a room is not a click

  /* ---------- every frame ---------- */

  let last = now(), loop = 0, stirring = 0;
  function frame() {
    loop = 0; if (document.hidden) return; const t = now(), gap = t - last, dt = Math.min(0.05, gap); last = t;
    goal = docked(locate(scrollY)); reveal(); const before = pos; const gap_ = Math.abs(goal - pos), most = (0.95 + 1.15 * gap_) * dt;    // a lift is heavy: it follows the page, but never in a jump
    pos = calm.matches ? Math.round(goal) : gap_ < 0.0004 ? goal : pos + clamp((goal - pos) * near(dt, 6.5), -most, most);
    const want = root.dataset.shift === "day" ? 1 : 0; day = calm.matches ? want : Math.abs(want - day) < 0.002 ? want : day + clamp(want - day, -dt / 1.1, dt / 1.1);
    arriveAt(Math.round(pos)); drawLed(KEYS[here], calm.matches || Math.abs(pos - before) < 0.0012 ? 0 : Math.sign(pos - before), t);
    root.style.setProperty("--scrim", smooth(0.35, 0.95, pos).toFixed(3)); root.style.setProperty("--roof", clamp(scrollY / 120).toFixed(3)); root.style.setProperty("--away", smooth(0.04, 0.4, scrollY / vh).toFixed(3)); if (Math.abs(pos - 6) < 1) readJobs();
    if (Math.abs(pos - 5) < 0.95) demos.drill.step(dt); pass.step(dt);
    if (asked === 1 && (!engine || Tower.floors[6].boot > 0.96)) { asked = 2; demos.retrieval.first(); }    // the first question waits until the shelf is full
    if (engine) {
      const k = hovers.matches && !calm.matches ? near(dt, 3) : 0; lean.x += (pointer.sx - lean.x) * k; lean.y += (pointer.sy - lean.y) * k;
      // on a phone the page covers the building while it is being read: no need to draw then
      const s = stops[here]; lift.classList.toggle("is-quiet", small.matches && here > 0 && scrollY > s.top + vh * 0.2 && Math.abs(goal - here) < 0.01);
      const covered = small.matches && here && scrollY > s.top + vh * 0.64 && scrollY + vh < (stops[here + 1]?.top ?? Infinity);
      if (!covered) draw(t, dt); if (!covered && ++frames > 30 && gap < 0.2) { slow = mix(slow, Math.min(gap, 0.05), 0.04); if (slow > 0.024 && budget > 6e5) { budget *= 0.78; slow = 0.016; frames = 0; fit(); } }
    }
    if (!calm.matches || t < stirring) loop = requestAnimationFrame(frame);
  }
  // Someone who prefers less motion gets still pictures: one per floor, and a fresh one when something changes
  function wake() { stirring = now() + 0.6; if (!loop) { last = now(); loop = requestAnimationFrame(frame); } }
  setInterval(() => { if (document.hidden || (engine && !calm.matches)) return; if (here === 4 && calm.matches) Floors.gates.step(0.25); if (here === 4 && !engine) Floors.gates.step(0.05); if (here === 5) { demos.drill.step(0.25); wake(); } }, 250);

  addEventListener("scroll", () => { moved = now(); wake(); }, { passive: true });
  document.addEventListener("visibilitychange", wake); calm.addEventListener("change", wake);
  document.addEventListener("click", wake); document.addEventListener("input", wake);
  new ResizeObserver(() => { measure(); fit(); wake(); }).observe($("#main")); addEventListener("resize", () => { measure(); fit(); wake(); });

  /* ---------- opening time ---------- */

  $("#year").textContent = new Date().getFullYear(); writePass(); tellTime(); setInterval(tellTime, 20000);
  measure(); pos = goal = locate(scrollY); setShift(root.dataset.shift);
  if (!engine) { root.classList.add("no-gl"); return; }
  canvas.addEventListener("webglcontextlost", () => root.classList.add("no-gl"));
  Building.outside(engine); fit(); born = now(); if (calm.matches) Building.lights.skip(); root.classList.add("has-gl"); wake();
  // the signs inside are painted with the page's own typeface, so wait for it, but not for ever
  Promise.race([Promise.all(["800 40px", "650 40px"].map((f) => document.fonts.load(`${f} "HQ Sans"`))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => { Floors.build(engine); floorsReady = true; wake(); });
})();
