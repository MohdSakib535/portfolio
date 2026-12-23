/* Page behaviour. Everything there is to read is already in index.html; this
   file prints the stamps, inks the postmarks, fills the sorting frame and
   posts the reply card. No dependencies. */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const node = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMAIL = "mohdsakib9398@gmail.com";

  /* ---------- the time in New Delhi ---------- */

  const delhi = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const nowInDelhi = () => Object.fromEntries(delhi.formatToParts(new Date()).map((p) => [p.type, p.value]));

  /* ---------- postmarks ---------- */

  let marks = 0;
  /* A circular date stamp, 200 units across: text around the ring, date inside. */
  function ring(top, bottom, mid, low = "") {
    const id = `mark${++marks}`;
    const centre = low
      ? `<text x="100" y="96" font-size="38" font-weight="700" text-anchor="middle">${mid}</text><text x="100" y="131" font-size="38" font-weight="700" text-anchor="middle">${low}</text>`
      : `<text x="100" y="117" font-size="48" font-weight="800" text-anchor="middle">${mid}</text>`;
    return `<g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="95" stroke-width="4.5"/><circle cx="100" cy="100" r="61" stroke-width="2.6"/></g>
      <path id="${id}a" d="M28 100a72 72 0 0 1 144 0" fill="none"/><path id="${id}b" d="M14 100a86 86 0 0 0 172 0" fill="none"/>
      <g font-size="21" font-weight="700" letter-spacing=".6" text-anchor="middle"><text><textPath href="#${id}a" startOffset="50%">${top}</textPath></text><text><textPath href="#${id}b" startOffset="50%">${bottom}</textPath></text></g>
      <g fill="currentColor"><circle cx="22" cy="104" r="3.4"/><circle cx="178" cy="104" r="3.4"/></g>${centre}`;
  }

  const waves = (x, length, ys, step, lift) =>
    `<path fill="none" stroke="currentColor" d="${ys.map((y) => `M${x} ${y}q${step / 2} ${-lift} ${step} 0${` t${step} 0`.repeat(Math.max(0, Math.round(length / step) - 1))}`).join("")}"/>`;

  function inkCancel(at) {
    $("#cancel").innerHTML = `<svg viewBox="0 0 340 150" focusable="false"><g transform="scale(.75)">${ring("NEW DELHI", `${at.hour}:${at.minute} IST`, `${at.day} ${at.month.toUpperCase()}`, at.year)}</g>
      <g stroke-width="2.6">${waves(147, 190, [21, 39, 57, 75, 93, 111, 129], 23.8, 11)}</g></svg>`;
  }

  function clock() {
    const boxes = $$("#pin i"), time = $("#clock");
    let minute = "";
    const tick = () => {
      const at = nowInDelhi(), digits = at.hour + at.minute + at.second;
      boxes.forEach((b, i) => { if (b.textContent !== digits[i]) b.textContent = digits[i]; });
      if (at.minute !== minute) { minute = at.minute; time.textContent = `${at.hour}:${at.minute}`; time.dateTime = `${at.hour}:${at.minute}+05:30`; inkCancel(at); }
      setTimeout(tick, 1005 - (Date.now() % 1000));
    };
    tick();
  }

  function postmarks() {
    for (const m of $$(".cds[data-top]")) {
      const d = m.dataset;
      m.innerHTML = `<svg viewBox="0 0 200 200" focusable="false">${ring(d.top, d.bottom, d.mid, d.low)}</svg>`;
    }
    const strike = new IntersectionObserver((seen) => {
      for (const e of seen) if (e.isIntersecting) { strike.unobserve(e.target); setTimeout(() => e.target.classList.add("is-struck"), e.target.id === "cancel" ? 1300 : 160); }
    }, { threshold: 0.55 });
    $$(".cds, .cancel").forEach((m) => strike.observe(m));
  }

  /* Cancellation lines: their length is the time spent in the job. */
  function tenure() {
    const posts = $$(".post[data-months]");
    const at = nowInDelhi(), month = new Date(`${at.month} 1, ${at.year}`);
    for (const p of posts) if ("open" in p.dataset) p.dataset.months = Math.max(1, (month.getFullYear() - 2026) * 12 + month.getMonth() - 8 + 1);
    const longest = Math.max(...posts.map((p) => +p.dataset.months));
    const words = (m) => [Math.floor(m / 12) && plural(Math.floor(m / 12), "year"), m % 12 && plural(m % 12, "month")].filter(Boolean).join(" ");
    const draw = () => {
      for (const p of posts) {
        const wave = $(".post__wave", p), months = +p.dataset.months, text = words(months) + ("open" in p.dataset ? " and counting" : "");
        const room = wave.clientWidth - 140; // what the label beside it needs
        const length = Math.max(1, Math.round((room * months) / longest / 14)) * 14;
        wave.innerHTML = `<svg width="${length}" height="30" viewBox="0 0 ${length} 30" focusable="false">${waves(0, length, [3, 9, 15, 21, 27], 14, 5.4)}</svg><span>${text}</span>`;
      }
    };
    let width = 0;
    new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - width) > 1) { width = e.contentRect.width; draw(); } }).observe($(".posts"));
  }

  /* ---------- the engraved stamps ---------- */

  function stamps() {
    const E = window.Engraver;
    if (!E || still) return; // the printed posters stay
    const RES = devicePixelRatio >= 2 ? 2 : 1.5;
    const OPEN = { catalogue: 1, portrait: 1, vault: 0.74, letterbox: 0 };
    const list = $$("[data-scene]").map((el) => {
      const d = el.dataset;
      return { el, canvas: el.matches("canvas") ? el : $("canvas", el), scene: d.scene, cut: "cut" in d, yaw0: +d.yaw, pitch0: +d.pitch, yaw: +d.yaw - 0.5, pitch: +d.pitch, x: 0, y: 0, turn: 0, open: false, t: 0, near: false, resting: false, w: 0, h: 0 };
    });
    const of = new Map(list.map((s) => [s.el, s]));
    let raf = 0, last = 0, quality = 1, slow = 0, off = false;

    const wake = () => { if (!raf && !off) { last = 0; raf = requestAnimationFrame(loop); } };

    function paint(s, scale) {
      const w = Math.round(s.w * RES * scale), h = Math.round(s.h * RES * scale);
      if (!w) return;
      if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
      if (E.draw(s.scene, s.canvas, { yaw: s.yaw, pitch: s.pitch, k: ease(s.t) * OPEN[s.scene], period: 2.8 * RES * scale, cut: s.cut })) s.canvas.classList.add("is-live");
    }

    function giveUp() { off = true; list.forEach((s) => s.canvas.classList.remove("is-live")); }

    function loop(now) {
      raf = 0;
      const gap = last ? now - last : 16, dt = Math.min(0.05, gap / 1000); last = now;
      // slower machines get fewer dots per inch while moving, then a full print at rest
      if (gap > 30) { if (++slow > 8) { slow = 0; if (quality > 0.5) quality *= 0.78; else if (gap > 60) return giveUp(); } } else if (slow) slow--;
      let busy = false;
      for (const s of list) {
        if (!s.near) continue;
        if (E.failed(s.scene)) { s.canvas.classList.remove("is-live"); continue; }
        if (!E.ready(s.scene)) { busy = true; continue; }
        const box = s.el.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) continue;
        const past = (box.top + box.height / 2) / innerHeight - 0.5;
        const f = 1 - Math.exp(-dt * 7), yaw = s.yaw0 + s.x * 0.42 + s.turn + past * 0.6, pitch = s.pitch0 - s.y * 0.13;
        const dy = (yaw - s.yaw) * f, dp = (pitch - s.pitch) * f, opening = s.open && s.t < 1 && OPEN[s.scene];
        s.yaw += dy; s.pitch += dp;
        if (opening) s.t = Math.min(1, s.t + dt / 1.6);
        if (Math.abs(dy) + Math.abs(dp) > 0.0006 || opening) { paint(s, quality); s.resting = false; busy = true; }
        else if (!s.resting) { paint(s, 1); s.resting = true; }
      }
      if (busy && !off) raf = requestAnimationFrame(loop);
    }

    const near = new IntersectionObserver((seen) => {
      for (const e of seen) { const s = of.get(e.target); s.near = e.isIntersecting; if (s.near) E.prepare(s.scene); }
      wake();
    }, { rootMargin: "45% 0px" });
    const shown = new IntersectionObserver((seen) => {
      for (const e of seen) if (e.isIntersecting) { of.get(e.target).open = true; wake(); }
    }, { threshold: 0.6 });
    const size = new ResizeObserver((seen) => {
      for (const e of seen) { const s = list.find((i) => i.canvas === e.target); s.w = s.canvas.clientWidth; s.h = s.canvas.clientHeight; s.resting = false; }
      wake();
    });

    addEventListener("scroll", wake, { passive: true });
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      for (const s of list) {
        if (!s.near) continue;
        const b = s.el.getBoundingClientRect();
        s.x = clamp((e.clientX - b.left - b.width / 2) / (innerWidth * 0.42), -1, 1); s.y = clamp((e.clientY - b.top - b.height / 2) / (innerHeight * 0.6), -1, 1);
      }
      wake();
    }, { passive: true });

    for (const s of list) {
      if (s.cut) continue;
      // touch: drag sideways to turn it. Click or tap: play its movement again.
      let from = null;
      s.el.addEventListener("pointerdown", (e) => { from = { x: e.clientX, turn: s.turn }; });
      s.el.addEventListener("pointermove", (e) => { if (from && e.pointerType !== "mouse") { s.turn = clamp(from.turn + (e.clientX - from.x) / 130, -1.1, 1.1); wake(); } });
      for (const end of ["pointerup", "pointercancel", "pointerleave"]) s.el.addEventListener(end, () => { from = null; });
      s.el.addEventListener("click", () => { s.t = 0; s.open = true; wake(); });
    }

    // the letterbox has lettering on it, so its font has to be there first
    document.fonts.load("800 40px Anek", "पत्र POST").catch(() => {}).then(() => list.forEach((s) => { near.observe(s.el); shown.observe(s.el); size.observe(s.canvas); }));
  }

  /* ---------- the sorting frame ---------- */

  // place: name, colour of its letters, colour of the stamp on them
  const PLACES = {
    kellton: ["Kellton", "#fffdf6", "#d8232a"],
    spacepe: ["Spacepe", "#9fd8da", "#d8232a"],
    oodles: ["Oodles", "#f7c843", "#16205a"],
    seo: ["SEO Digital India", "#f6e2ab", "#d8232a"],
    rag: ["RAG Q&A", "#fffdf6", "#16205a"],
    baas: ["BaaS platform", "#b3e2e2", "#16205a"],
    face: ["Attendance", "#f7c843", "#d8232a"],
  };

  const USED = {
    "Python": { kellton: "The survey platform’s services", spacepe: "Multi-tenant APIs", oodles: "CRM modules, plus Pandas and NumPy for business data", seo: "Freight-forwarding software", rag: "Ingestion, retrieval and the API", baas: "The banking backend", face: "The attendance backend" },
    "Django": { spacepe: "Multi-tenant backend with tenant-level isolation", oodles: "CRM for real estate", seo: "Freight-forwarding software", baas: "One backend for many tenants" },
    "Django REST": { spacepe: "The REST API, beside GraphQL", oodles: "Endpoints for the CRM modules", seo: "APIs for logistics operations", baas: "The REST side of the platform" },
    "FastAPI": { kellton: "High-performance services for a large survey platform", rag: "Upload, query, search-only and health endpoints", face: "Async APIs for users and attendance" },
    "GraphQL": { spacepe: "So the frontend fetches exactly what it needs", baas: "Beside REST and WebSockets on the same backend" },
    "LangChain": { kellton: "Response summaries, insights and question generation", rag: "Chunking, embeddings and retrieval" },
    "PostgreSQL": { kellton: "Survey metadata", spacepe: "Connections pooled with PgBouncer", face: "SQLAlchemy over asyncpg" },
    "MongoDB": { kellton: "Schema-less survey responses" },
    "ChromaDB": { rag: "Vector storage for every chunk" },
    "Kafka": { kellton: "Survey events into real-time processing and analytics" },
    "Celery": { spacepe: "Notifications, data sync and heavy computation", baas: "Background work, off the request path", face: "Verifies entries and builds reports" },
    "WebSockets": { baas: "Real-time updates" },
    "Docker": { kellton: "Every service in a container", rag: "Docker Compose for the API and the frontend" },
    "AWS": { seo: "EC2, S3, CloudFront and RDS, watched with CloudWatch" },
    "Azure": { kellton: "Where the containers run" },
    "Jenkins": { oodles: "Automated pipelines" },
    "CI/CD": { oodles: "Build and release, automated with Jenkins" },
    "GitLab, GitHub": { oodles: "Version control and team work on GitLab", rag: "Public repository on GitHub" },
    "Swagger, Postman": { rag: "Swagger and ReDoc for the API" },
    "OAuth2, JWT": { baas: "JWT authentication for every tenant" },
  };

  function rack() {
    const desk = $("#rackDesk"), bar = $("#rackFilter");
    const lay = (title, note, rows) => {
      const mail = rows.map(([b, text, [, c, k]], n) => {
        const li = node("li", { className: "mail" }, node("b", { textContent: b }), text);
        li.style.cssText = `--n:${n};--a:${[-0.8, 0.6, -0.3, 1][n % 4]}deg;--c:${c};--k:${k}`;
        return li;
      });
      const row = node("ul", {}, ...mail);
      desk.replaceChildren(node("div", {}, node("h4", { textContent: title }), node("p", { textContent: note })), ...(mail.length ? [row] : []));
      if (row.scrollWidth > row.clientWidth + 1) { row.tabIndex = 0; row.setAttribute("aria-label", `${title}, ${note}`); } // scrolls sideways on a phone
    };

    const slots = $$(".shelf li").map((li, at) => {
      const name = li.textContent.trim(), used = USED[name] || {}, places = Object.keys(used);
      const hole = node("span", { className: "slot__hole" }), shut = places.length ? places : [""];
      shut.forEach((p, n) => {
        const letter = node("i"), [, c, k] = PLACES[p] || ["", "#d9d3c1", "transparent"];
        letter.style.cssText = `--n:${shut.length - 1 - n};--a:${((at * 7 + n * 5) % 9) - 4}deg;--c:${c};--k:${k}`;
        hole.append(letter);
      });
      const button = node("button", { type: "button", className: "slot" }, hole, node("span", { className: "slot__label", textContent: name }));
      li.replaceChildren(button);
      return { button, name, used, places };
    });

    const press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", b === on));
    function pickTool(s) {
      press(slots.map((o) => o.button), s.button);
      if (s.places.length) lay(s.name, `Used in ${plural(s.places.length, "place")}`, s.places.map((p) => [PLACES[p][0], s.used[p], PLACES[p]]));
      else lay(s.name, "On my skill list, though none of the jobs or projects on this page names it.", []);
    }
    slots.forEach((s) => s.button.addEventListener("click", () => pickTool(s)));

    const tabs = [["", "Everything"], ...Object.entries(PLACES).map(([id, [name]]) => [id, name])].map(([id, name]) => {
      const b = node("button", { type: "button", textContent: name });
      b.addEventListener("click", () => {
        press(tabs, b);
        slots.forEach((s) => s.button.classList.toggle("is-off", !!id && !s.used[id]));
        $(".rack__frame").classList.toggle("is-sorted", !!id);
        if (!id) return pickTool(start);
        press(slots.map((s) => s.button), null);
        const here = slots.filter((s) => s.used[id]);
        lay(name, plural(here.length, "tool"), here.map((s) => [s.name, s.used[id], PLACES[id]]));
      });
      return b;
    });
    bar.append(...tabs);
    // a real frame has no gaps: unused holes finish each row
    for (const ul of $$(".shelf ul")) while (ul.children.length % 11) { const li = node("li", { className: "spare" }); li.setAttribute("aria-hidden", "true"); ul.append(li); }
    press(tabs, tabs[0]);
    const start = slots.find((s) => s.name === "FastAPI");
    pickTool(start);
  }

  /* ---------- the reply card ---------- */

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  }

  function reply() {
    const form = $("#replyForm"), hint = $("#replyHint"), other = $("#topicOther");
    const topic = () => { const r = form.elements.topic.value; return r === "Something else" ? other.textContent : r; };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const message = form.elements.message.value.trim(), from = form.elements.from.value.trim();
      if (!message) {
        hint.textContent = "The card is still blank. Write a line or two first.";
        form.elements.message.focus();
        return;
      }
      const body = message + (from ? `\n\n${from}` : "");
      const subject = topic() === "Something else" ? "Hello from your portfolio" : topic();
      const at = nowInDelhi(), stamp = $(".card__to", form);
      $(".card__mark", form)?.remove();
      stamp.append(node("span", { className: "cds card__mark is-struck", innerHTML: `<svg viewBox="0 0 200 200" focusable="false">${ring("POSTED", `${at.hour}:${at.minute} IST`, `${at.day} ${at.month.toUpperCase()}`, at.year)}</svg>` }));
      const again = node("button", { type: "button", textContent: "copy the message" });
      again.addEventListener("click", async () => { again.textContent = (await copy(body)) ? "copied" : "select and copy it"; });
      hint.replaceChildren("Your mail app should now be open. If it isn’t, ", again, ` and send it to ${EMAIL}.`);
      post(form).then(() => { location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; });
    });

    /* The card goes through the slot of the letterbox, when both are on screen. */
    async function post(from) {
      const box = $(".reply__box").getBoundingClientRect(), slot = { x: box.left + box.width * 0.56, y: box.top + box.height * 0.285 };
      if (still || slot.y < 60 || slot.y > innerHeight || slot.x > innerWidth) return;
      const b = $(".btn--red", from).getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      const letter = node("div", { className: "flying" });
      document.body.append(letter);
      const at = (px, py, s, r) => `translate(${px}px, ${py}px) scale(${s}) rotate(${r}deg)`;
      await letter.animate([
        { transform: at(x, y, 0.5, -4), opacity: 0 },
        { transform: at(x, y - 30, 1, -8), opacity: 1, offset: 0.16 },
        { transform: at((x + slot.x) / 2, Math.min(y, slot.y) - 70, 0.95, 7), opacity: 1, offset: 0.6 },
        { transform: at(slot.x, slot.y - 14, 0.55, 0), opacity: 1, offset: 0.9 },
        { transform: at(slot.x, slot.y + 4, 0.5, 0), opacity: 0 },
      ], { duration: 900, easing: "cubic-bezier(.4, .1, .4, 1)" }).finished.catch(() => {});
      letter.remove();
    }

    for (const a of $$("a[data-topic]")) a.addEventListener("click", () => {
      other.textContent = a.dataset.topic;
      other.closest("label").querySelector("input").checked = true;
    });

    const button = $("#copyEmail");
    button.addEventListener("click", async () => {
      button.textContent = (await copy(EMAIL)) ? "Copied" : "Press and hold to copy";
      setTimeout(() => { button.textContent = "Copy"; }, 1800);
    });
  }

  /* ---------- getting around ---------- */

  function navigation() {
    const nav = $("#nav"), menu = $(".bar__menu"), links = $$("a", nav);
    const toggle = (open) => { nav.classList.toggle("is-open", open); menu.setAttribute("aria-expanded", open); menu.textContent = open ? "Close" : "Menu"; };
    menu.addEventListener("click", () => toggle(!nav.classList.contains("is-open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) toggle(false); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) { toggle(false); menu.focus(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".bar")) toggle(false); });

    // the section under the middle of the screen is the current one; at a border, the later one
    const sections = $$("main > section[id]"), under = new Set();
    const here = new IntersectionObserver((seen) => {
      for (const e of seen) under[e.isIntersecting ? "add" : "delete"](e.target);
      const now = sections.findLast((s) => under.has(s));
      for (const a of links) if (now && a.hash === `#${now.id}`) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    }, { rootMargin: "-45% 0px -54% 0px" });
    sections.forEach((s) => here.observe(s));
  }

  $("#year").textContent = nowInDelhi().year;
  // one part failing must never take the others down with it
  for (const part of [navigation, clock, postmarks, tenure, rack, reply, stamps]) {
    try { part(); } catch (err) { console.error(err); }
  }
})();
