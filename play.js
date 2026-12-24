/* play.js
   The five things a visitor can play with, each one a small model of a system:
   retrieval, tenants, attendance, a queue with servers, and the tools. The logic
   works on plain HTML; the marbles only act it out. */
const Play = (() => {
  "use strict";
  const { $, $$, node, clamp, mix, smooth, any, calm, paint, C, MIX, view, rect, near, shape, marble, line, lamp, sound, drop, dot, stops, send } = Page;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`, soon = (ms) => new Promise((r) => setTimeout(r, ms));
  const live = () => document.documentElement.classList.contains("gl");
  const wall = (x1, y1, x2, y2, t, o) => World.rail(x1, y1, x2, y2, t, { bounce: 0.3, ...o });

  /* ---------- retrieval ----------
     Real retrieval over real text: every passage becomes a TF-IDF vector, the
     question becomes another, and cosine similarity picks the closest four. */

  const PASSAGES = [
    ["Kellton", "At Kellton I built high-performance FastAPI services for a large, dynamic survey platform: survey configuration, response collection and analytics delivery."],
    ["Kellton", "Kafka carried survey submissions at Kellton into real-time processing, analytics pipelines and system integrations, in production."],
    ["Kellton", "The survey platform kept structured metadata in PostgreSQL and schema-less responses in MongoDB, a hybrid data layer I designed."],
    ["Kellton", "I integrated LangChain and generative AI at Kellton for automated response summaries, insight extraction and question generation."],
    ["Kellton", "Services at Kellton were containerised with Docker and deployed on Microsoft Azure cloud."],
    ["Spacepe", "At Spacepe I developed scalable Django REST APIs on a multi-tenant architecture with strict tenant-level data isolation and security."],
    ["Spacepe", "I added GraphQL APIs at Spacepe so the frontend could fetch exactly the data it needed."],
    ["Spacepe", "Celery ran the background jobs at Spacepe: notifications, data sync and heavy computation, away from the request."],
    ["Spacepe", "PgBouncer connection pooling improved database reliability and efficiency at Spacepe, on PostgreSQL."],
    ["Oodles Technologies", "At Oodles Technologies I developed CRM modules for real estate applications with Django REST."],
    ["Oodles Technologies", "I automated CI/CD pipelines with Jenkins at Oodles, and used GitLab for version control."],
    ["Oodles Technologies", "Pandas and NumPy handled business data processing and analysis at Oodles."],
    ["SEO Digital India", "At SEO Digital India I built freight-forwarding software for logistics operations with Django REST and frontend technologies, as a full stack developer."],
    ["SEO Digital India", "I deployed and managed AWS infrastructure at SEO Digital India: EC2 hosting, S3 storage, CloudFront delivery and RDS databases."],
    ["SEO Digital India", "CloudWatch monitoring and logging kept the AWS systems reliable at SEO Digital India."],
    ["SEO Digital India", "I worked directly with clients to gather requirements and deliver logistics solutions at SEO Digital India."],
    ["StatusNeo", "I currently work at StatusNeo in Gurugram as a Software Engineer, since September 2026."],
    ["Experience", "I have about five years of experience in backend engineering, since January 2022, across five companies and teams."],
    ["RAG project", "The RAG Q&A system ingests PDF, DOCX, TXT files and YouTube transcripts, with chunking, embeddings and ChromaDB vector storage."],
    ["RAG project", "A LangChain retrieval pipeline uses cosine similarity to fetch the top-k chunks before the LLM answers, so answers stay grounded in their source."],
    ["RAG project", "The RAG project has a FastAPI backend and a Streamlit frontend, containerised with Docker Compose."],
    ["Banking project", "The Banking-as-a-Service platform is multi-tenant, with secure JWT authentication and role-based access control."],
    ["Banking project", "The banking platform offers REST, GraphQL and WebSockets for data access and real-time updates, and integrates third-party APIs for financial transactions and payments."],
    ["Attendance project", "The facial recognition attendance system detects faces in real time and tracks attendance through FastAPI."],
    ["Attendance project", "The attendance system uses SQLAlchemy with asyncpg connection pooling, Alembic migrations, and Celery for verification and reports."],
    ["GitHub", "Agentic GraphRAG assistant: turns documents into a Neo4j knowledge graph and answers with a self-correcting LangGraph agent and citations."],
    ["GitHub", "FastAPI WebRTC rooms: video calls with live speech-to-text saved to Postgres and AI-written PDF summaries."],
    ["GitHub", "CSV query engine: ask questions in plain language and get the result of safe DuckDB SQL."],
    ["GitHub", "Data quality agent: scores a CSV, ranks its problems and runs AI-assisted cleaning."],
    ["Education", "I hold a B.Tech degree in Computer Science Engineering from JNTU Hyderabad, studied from 2017 to 2021."],
    ["Contact", "I am open to freelance work and collaborations. The quickest way to reach or hire me is email, or the form at the end of this page."],
    ["Location", "I live in New Delhi, India, and my current team is in Gurugram."],
    ["Skills", "Programming languages: Python first, then JavaScript and Golang."],
    ["Skills", "Databases I know: PostgreSQL, MySQL, MongoDB, SQLite, ChromaDB, Redis and Elasticsearch."],
    ["Skills", "Message queues and event-driven systems: Apache Kafka, RabbitMQ and Celery workers."],
    ["Skills", "Testing with Pytest, API documentation with Swagger, and authentication with OAuth2 and JWT."],
  ];
  const STOP = new Set("a an and are as at be been by can did do does for from has have he her his how i in into is it its me my of on or our she so that the their them they this to used use uses using was we were what when where which who why will with you your know knows worked work about any ever sakib mohd tell".split(" "));
  // Words that mean nearly the same thing count too, at a little under half weight
  const ALSO = {
    ai: "genai generative llm", llm: "generative langchain", llms: "generative langchain", rag: "retrieval chunks", langchain: "llm retrieval langgraph", kafka: "event-driven real-time queues", queue: "kafka celery", queues: "kafka celery background", messaging: "kafka rabbitmq queues",
    database: "databases postgresql", databases: "postgresql mongodb data", postgres: "postgresql", mongo: "mongodb", sql: "postgresql databases", aws: "ec2 s3 cloud", azure: "cloud docker", cloud: "aws azure ec2", docker: "containerised deployed", devops: "docker jenkins ci/cd", deploy: "deployed docker", deployment: "deployed docker",
    college: "degree b.tech", study: "degree b.tech studied", education: "degree b.tech", university: "degree b.tech", hire: "freelance email", available: "freelance", freelance: "collaborations hire", contact: "email reach", email: "reach contact", experience: "years", years: "experience",
    bank: "banking payments", payments: "banking financial", face: "facial attendance", attendance: "facial", security: "authentication jwt isolation", secure: "authentication jwt", auth: "authentication jwt oauth2", login: "authentication jwt", tenant: "multi-tenant tenant-level isolation", tenants: "multi-tenant tenant-level isolation", tests: "testing pytest", test: "testing pytest",
    current: "currently", company: "currently statusneo", job: "currently statusneo", now: "currently statusneo", employer: "currently statusneo", based: "live delhi", location: "live delhi", city: "live delhi", live: "delhi", language: "languages python", languages: "python golang", stack: "languages databases", crm: "real estate", video: "webrtc", graphql: "frontend", django: "rest",
  };
  const stem = (w) => w.replace(/(ations|ation|ings|ing|ies|ed|es|s)$/, (m, _, at) => (at > 3 ? (m === "ies" ? "y" : "") : m));
  const words = (s) => (s.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9]|[a-z0-9]/g) || []).filter((w) => !STOP.has(w)).map(stem);
  const index = (() => {
    const docs = PASSAGES.map(([from, text]) => words(`${from} ${text}`)), df = new Map(); docs.forEach((d) => new Set(d).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
    const idf = (w) => Math.log(1 + docs.length / (df.get(w) || docs.length * 4));
    const vector = (list, extra = []) => { const v = new Map(); list.forEach((w) => v.set(w, (v.get(w) || 0) + 1)); extra.forEach((w) => v.has(w) || v.set(w, 0.45)); let len = 0; for (const [w, n] of v) { const x = (n < 1 ? n : 1 + Math.log(n)) * idf(w); v.set(w, x); len += x * x; } len = Math.sqrt(len) || 1; for (const [w, x] of v) v.set(w, x / len); return v; };
    return { vectors: docs.map((d) => vector(d)), vector, known: (w) => df.has(w) };
  })();
  function search(question) {
    const raw = (question.toLowerCase().match(/[a-z0-9+#./-]+/g) || []).map((w) => w.replace(/[.?!/-]+$/, "")), q = index.vector(words(raw.join(" ")), words(raw.map((w) => ALSO[w] || "").join(" ")));
    return index.vectors.map((v, i) => { let s = 0; for (const [w, x] of q) s += x * (v.get(w) || 0); return { i, s }; }).sort((a, b) => b.s - a.s).slice(0, 4);
  }

  const CLUSTERS = [["Kellton", ["Kellton"]], ["Projects", ["RAG project", "Banking project", "Attendance project"]], ["Spacepe", ["Spacepe"]], ["Skills", ["Skills"]], ["SEO Digital India", ["SEO Digital India"]], ["GitHub", ["GitHub"]], ["Oodles", ["Oodles Technologies"]], ["About me", ["StatusNeo", "Experience", "Education", "Contact", "Location"]]];

  function retrieval() {
    const el = $("#field"), form = $("#askForm"), input = $("#ask"), answer = $("#answer"), hits = $("#hits"), space = $("#space"), tip = node("p", { className: "tip", ariaHidden: "true" }); let job = 0, box = null, mid = { x: 0, y: 0, r: 0 }, picks = [], at = -9, asked = false; el.append(tip);
    const tags = CLUSTERS.map(([name]) => { const t = node("span", { className: "field__tag", textContent: name }); t.setAttribute("aria-hidden", "true"); el.append(t); return t; });
    const bits = PASSAGES.map(([from], i) => { const k = CLUSTERS.findIndex(([, list]) => list.includes(from)); return World.marble({ i, k, n: PASSAGES.slice(0, i).filter(([f]) => CLUSTERS[k][1].includes(f)).length, r: 7, g: 0, drag: 2.6, c: C.white, power: 0.3, seed: Math.random() * 9, bounce: 0.3, hx: 0, hy: 0, force(m, h) { m.vx += ((m.tx ?? m.hx) - m.x) * 26 * h - m.vx * 5 * h; m.vy += ((m.ty ?? m.hy) - m.y) * 26 * h - m.vy * 5 * h; } }); });

    async function run(question) {
      const best = search(question), mine = ++job, sure = best[0].s > 0.12; asked = true; picks = sure ? best.filter((b) => b.s > 0.02) : []; at = view.t; dot.qv += 5; sound.plink(6, 0.4, 0.5);
      hits.replaceChildren(...(sure ? best.filter((b) => b.s > 0.01) : []).map(({ i, s }, n) => { const bar = node("i"); bar.style.width = `${Math.max(4, Math.min(1, s) * 100)}%`; const li = node("li", {}, node("p", {}, node("b", { textContent: PASSAGES[i][0] }), ` ${PASSAGES[i][1]}`), node("span", { className: "fill" }, bar), node("em", { textContent: s.toFixed(2) })); li.style.setProperty("--n", n); return li; }));
      const text = sure ? PASSAGES[best[0].i][1] : "Nothing in my résumé answers that. Ask me directly, the form is at the end of this page.", say = node("span", { className: "type" }), cite = sure ? node("cite", { textContent: `Source: ${PASSAGES[best[0].i][0]}, similarity ${best[0].s.toFixed(2)}` }) : null;
      if (calm.matches) { answer.replaceChildren(node("span", { textContent: text }), ...(cite ? [cite] : [])); Play.dirty(); return; }
      answer.replaceChildren(node("span", { className: "sr", textContent: text }), say); say.setAttribute("aria-hidden", "true"); await soon(700);
      for (let n = 2; n <= text.length + 2; n += 3) { if (mine !== job) return; say.textContent = text.slice(0, n); await soon(14); }
      say.classList.remove("type"); if (cite) answer.append(cite);
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); const q = input.value.trim() || input.placeholder; input.value = q; run(q); });
    ["Which databases does he know?", "What did he build with LangChain?", "Is he open to freelance?"].forEach((q) => { const b = node("button", { type: "button", textContent: q }); b.addEventListener("click", () => { input.value = q; run(q); }); $("#askChips").append(b); });

    // Every dot is one line of the résumé: point at it to read it
    const point = (e) => { if (!box) return; const x = e.pageX, y = e.pageY; let hit = null, d = 22; for (const b of bits) { const q = Math.hypot(b.x - x, b.y - y) - b.r; if (q < d) { d = q; hit = b; } } if (!hit || e.target.closest("form, .card")) return tip.classList.remove("is-on"); tip.replaceChildren(node("b", { textContent: PASSAGES[hit.i][0] }), ` ${PASSAGES[hit.i][1]}`); const wide = Math.min(300, box.w - 24); tip.style.width = `${wide}px`; tip.style.left = `${clamp(hit.x - box.x - wide / 2, 0, box.w - wide)}px`; tip.style.top = `${hit.y - box.y + 22}px`; tip.classList.add("is-on"); };
    el.addEventListener("pointermove", point); el.addEventListener("pointerdown", point); el.addEventListener("pointerleave", () => tip.classList.remove("is-on"));

    if (live()) stops.push({ y: () => (box ? mid.y : null), goal: () => ({ key: "field", x: mid.x, y: mid.y, hover: true, r: dot.R * (asked && view.t - at < 2.4 ? 1.35 : 1.1) }) });
    return {
      el, first: () => { if (!asked) { input.value = input.placeholder; run(input.placeholder); } },
      layout() {
        box = rect(el); const s = rect(space), wide = box.w > 1000; mid = { x: s.cx, y: s.cy, r: Math.min(s.h * 0.31, wide ? 128 : 92) };
        CLUSTERS.forEach(([, list], k) => {
          const row = k >> 1, left = k % 2 === 0, cx = wide ? box.x + (left ? 0 : box.w) + (left ? 1 : -1) * (row % 2 ? 230 : 110) : box.x + box.w * (left ? 0.15 : 0.85), cy = wide ? box.y + box.h * (0.13 + row * 0.235) : s.y + s.h * (0.1 + row * 0.25), mine = bits.filter((b) => b.k === k), gap = wide ? 15 : 10.5;
          mine.forEach((b) => { const a = b.n * 2.39996 + k, q = gap * Math.sqrt(b.n + 0.4) * 1.12; b.hx = cx + Math.cos(a) * q; b.hy = cy + Math.sin(a) * q; b.r0 = wide ? 7 : 5.5; if (!b.set) { b.set = true; b.x = b.hx; b.y = b.hy; } });
          tags[k].style.transform = `translate(-50%, 0) translate(${(cx - box.x).toFixed(1)}px, ${(cy - box.y + gap * Math.sqrt(mine.length) * 1.15 + 10).toFixed(1)}px)`;
        });
      },
      step(dt) {
        const on = picks.length && view.t - at > 0.12, spin = view.t * 0.25;
        for (const b of bits) {
          const n = picks.findIndex((p) => p.i === b.i), s = n >= 0 && on ? picks[n].s : 0, a = -Math.PI / 2 + (n / Math.max(1, picks.length)) * Math.PI * 2 + spin, float = calm.matches ? 0 : Math.sin(view.t * 0.9 + b.seed * 3) * 4;
          b.tx = s ? mid.x + Math.cos(a) * mid.r * (1.12 - s * 0.35) : b.hx + float; b.ty = s ? mid.y + Math.sin(a) * mid.r * (1.12 - s * 0.35) : b.hy + (calm.matches ? 0 : Math.cos(view.t * 0.7 + b.seed) * 4);
          const r = s ? b.r0 * (1.5 + s * 1.6) : b.r0; b.r += (r - b.r) * Math.min(1, dt * 6); b.power += ((s ? 1.1 + s * 1.6 : asked ? 0.1 : 0.32) - b.power) * Math.min(1, dt * 5); b.c = s ? C.sun : C.white; b.alpha = mix(b.alpha ?? 0.8, s ? 1 : asked ? 0.45 : 0.8, Math.min(1, dt * 5)); b.found = !!s;
        }
      },
      draw() { for (const b of bits) if (b.found) line(mid.x, mid.y, b.x, b.y, 2.5, 0, 4, C.sun, 0, 0.5); for (const b of bits) marble(b, b.power, b.alpha); },
    };
  }

  /* ---------- tenants and roles ---------- */

  const BOOKS = [
    [["A-2041", "Payroll batch", "₹4,80,000"], ["A-2040", "Vendor payout", "₹62,500"], ["A-2039", "Card settlement", "₹1,17,340"]],
    [["B-0917", "Loan disbursal", "₹2,50,000"], ["B-0916", "EMI collected", "₹18,200"], ["B-0915", "Refund", "₹3,499"]],
    [["C-5530", "UPI collection", "₹9,750"], ["C-5529", "Wallet top-up", "₹2,000"], ["C-5528", "Merchant payout", "₹86,120"]],
  ];
  const ROLES = ["Viewer", "Operator", "Admin"], TENANT = [C.mint, C.pink, C.blue];
  function bank() {
    let tenant = 0, role = 0; const verdict = $("#verdict"), root = $("#jars"), letter = (i) => "ABC"[i];
    const jars = [0, 1, 2].map((i) => { const glass = node("div", { className: "jar__glass" }), rows = node("ul", { className: "rows" }), el = node("div", { className: "jar" }, glass, node("h3", { textContent: `Tenant ${letter(i)}` }), rows); el.style.setProperty("--on", TENANT[i].hex); root.append(el); return { i, el, glass, rows, c: TENANT[i], show: 1, gone: -9, shut: 0, glow: 0, red: 0, walls: [], bits: [], box: null }; });
    const seg = (host, list, name, on, colour) => { const box = node("div"); list.forEach((text, i) => { const input = node("input", { type: "radio", name, value: String(i), checked: i === 0 }), l = node("label", {}, input, node("span", { textContent: text })); if (colour) l.style.setProperty("--on", colour[i].hex); input.addEventListener("change", () => on(i)); box.append(l); }); host.append(box); };
    const show = (ok, code, text) => { verdict.classList.toggle("is-no", !ok); verdict.replaceChildren(node("b", { textContent: code }), " ", node("span", { textContent: text })); };
    const mouth = (j, dy) => ({ x: j.box.cx, y: j.box.y + dy }), hop = (j, up) => j.bits.forEach((b) => { b.vy -= any(0.6, 1) * up; b.vx += any(-60, 60); });
    const read = () => { const j = jars[tenant]; show(true, "200", `Three rows, all of them tenant ${letter(tenant)}’s.`); if (j.box) send([{ to: () => mouth(j, -30), hover: true }, { to: () => mouth(j, j.box.h * 0.3), hover: true, lift: 20, on() { j.glow = 1; hop(j, 420); sound.plink(5, 0.5); } }]); };
    const pay = () => {
      const j = jars[tenant];
      if (role) { show(true, "202", `Accepted for tenant ${letter(tenant)}. A Celery task takes it from here.`); if (j.box) send([{ to: () => mouth(j, -40), hover: true, on() { j.glow = 1; if (j.bits.length > 32) World.forget(j.bits.shift()); j.bits.push(bit(j, j.box.cx + any(-8, 8), j.box.y + 10)); sound.plink(8, 0.5); } }]); }
      else { show(false, "403", "A viewer can look, not pay. The token’s role says so."); if (j.box) { j.shut = 1.9; send([{ to: () => mouth(j, -dot.R - 10), on() { j.red = 1; hop(j, 160); sound.thud(0.6); } }, { to: () => ({ x: j.box.right + 30, y: j.box.y - 70 }), hover: true, lift: 90 }]); } }
    };
    const peek = (other) => { const j = jars[other]; show(false, "404", `Not found, even for ${role === 2 ? "an admin" : `a${role ? "n" : ""} ${ROLES[role].toLowerCase()}`}. The token belongs to tenant ${letter(tenant)}, so tenant ${letter(other)} does not exist here.`); j.gone = view.t; if (j.box) send([{ to: () => mouth(j, j.box.h * 0.62), hover: true, lift: 60, on() { sound.thud(0.4); } }, { to: () => mouth(j, j.box.h * 0.62 - 30), hover: true, lift: 8 }]); };
    function draw() {
      jars.forEach((j) => { const mine = j.i === tenant; j.el.classList.toggle("is-on", mine); j.rows.replaceChildren(...(mine ? BOOKS[j.i].map((r, n) => { const li = node("li", {}, node("span", { textContent: r[0] }), node("b", { textContent: r[1] }), node("em", { textContent: r[2] })); li.style.setProperty("--n", n); return li; }) : [node("li", { className: "none", textContent: "Not visible to this token" })])); });
      const other = (tenant + 1) % 3; $("#bankTry").replaceChildren(...[["Read ledger", read], ["Send payment", pay], [`Open tenant ${letter(other)}’s ledger`, () => peek(other)]].map(([text, act]) => { const b = node("button", { type: "button", className: "btn btn--small btn--ghost", textContent: text }); b.addEventListener("click", () => { act(); Play.dirty(); }); return b; }));
    }
    const signed = () => show(true, "200", `Signed in to tenant ${letter(tenant)} as ${ROLES[role].toLowerCase()}.`);
    seg($("#tenantPick"), ["A", "B", "C"], "tenant", (i) => { tenant = i; draw(); signed(); hop(jars[i], 300); Play.dirty(); }, TENANT); seg($("#rolePick"), ROLES, "role", (i) => { role = i; draw(); signed(); Play.dirty(); }); draw(); signed();

    // Between errands the dot sits on the rim of your own jar and looks in
    if (live()) stops.push({ y: () => (jars[0].box ? jars[0].box.y - 10 : null), goal: () => { const b = jars[tenant].box; return { key: `jar${tenant}`, x: b.x + 4.5, y: b.y - dot.R, look: [0.75, 0.7] }; } });
    const bit = (j, x, y) => World.marble({ x, y, r: j.size * any(0.72, 1.12), c: j.c, bounce: 0.4, drag: 0.3, jar: j });
    return {
      el: root,
      layout(fresh) {
        for (const j of jars) {
          const o = j.box; j.box = rect(j.glass); const b = j.box, t = 9, k = Math.min(44, b.w * 0.24); j.size = clamp(b.w * 0.07, 8, 32); j.walls.forEach(World.drop); const L = b.x + t / 2, R = b.right - t / 2, B = b.bottom - t / 2, q = k * 0.3;
          j.walls = [wall(L, b.y, L, B - k, t), wall(R, b.y, R, B - k, t), wall(L + k, B, R - k, B, t), wall(L, B - k, L + q, B - q, t), wall(L + q, B - q, L + k, B, t), wall(R, B - k, R - q, B - q, t), wall(R - q, B - q, R - k, B, t)]; j.lid = wall(b.x, b.y - 5, b.right, b.y - 5, t, { off: true }); j.walls.push(j.lid); j.r = k;
          if (!o || fresh) { j.bits.forEach(World.forget); j.bits = Array.from({ length: 24 }, (_, n) => bit(j, b.x + b.w * (0.2 + (n % 5) * 0.15) + any(-6, 6), b.bottom - 20 - Math.floor(n / 5) * j.size * 2.2 - j.size)); } else j.bits.forEach((m) => { m.x += b.x - o.x; m.y += b.y - o.y; });
        }
      },
      step(dt) {
        for (const j of jars) { const lost = view.t - j.gone < 2.2; j.show += ((lost ? 0 : 1) - j.show) * Math.min(1, dt * (lost ? 14 : 4)); j.shut = Math.max(0, j.shut - dt); j.lid.off = !(j.i !== tenant || j.shut > 0) || lost; j.glow = Math.max(0, j.glow - dt * 0.9); j.red = Math.max(0, j.red - dt * 1.1); j.lit = mix(j.lit ?? 0, j.i === tenant ? 1 : 0, Math.min(1, dt * 7));
          for (const m of j.bits) if (m.y > j.box.bottom + 60 || m.x < j.box.x - 60 || m.x > j.box.right + 60) Object.assign(m, { x: j.box.cx, y: j.box.y + 40, vx: 0, vy: 0 }); }
      },
      draw() {
        for (const j of jars) { const b = j.box; for (const m of j.bits) marble(m, (0.05 + j.lit * 0.75 + j.glow * 2.4) * j.show, (0.26 + j.lit * 0.74) * j.show);
          shape(b.cx, b.cy, b.w / 2, b.h / 2, j.r, 0, 0, 5, j.c, 0, (0.55 + j.lit * 0.45) * j.show); if (!j.lid.off) { const c = j.red > 0 ? C.red : C.bone; line(b.x + 2, b.y - 5, b.right - 2, b.y - 5, 8, j.red > 0 ? 1 : 0, j.red > 0 ? 4 : 3, c, j.red * 3, j.show); } }
      },
    };
  }

  /* ---------- attendance ----------
     People are grey until the scanner knows them. The answer comes at once,
     the check that lights them up comes a little later. */

  const PEOPLE = [C.sun, C.mint, C.pink, C.blue, paint("#ff8a4c"), paint("#c9a2ff", "#a86bff")], GREY = paint("#6b6b75");
  function gate() {
    const el = $("#lane"), log = $("#gateLog"); let box = null, people = [], due = 0, id = 2041, rush = false, scan = 0, ground = 0, floor = null, top = null;
    const note = (p) => { const face = node("i"); face.style.background = p.c.hex; const state = node("em", { textContent: "202 Accepted" }), li = node("li", {}, face, node("b", { textContent: `E-${p.id}` }), node("span", { textContent: "face matched" }), state); log.prepend(li); while (log.children.length > 5) log.lastChild.remove(); p.tell = () => { state.textContent = "Verified"; li.classList.add("is-ok"); }; };
    const add = (x) => { const r = clamp(view.w * 0.0195, 17, 27) * any(0.86, 1.14); people.push({ x, y: 0, r, c: PEOPLE[(Math.random() * PEOPLE.length) | 0], id: id++, state: 0, step: Math.random() * 9, pace: any(0.92, 1.08), jump: 0, jv: 0, blink: any(0, 4), wait: any(1.2, 2.8), tint: 0, body: World.ball({ r, bounce: 0.6 }) }); };
    function walk(dt) {
      const speed = rush ? 330 : 135, scanAt = box ? box.cx : 0; if ((due -= dt) <= 0) { due = (rush ? 0.42 : 1.15) * any(0.8, 1.25); add(-50); }
      for (let i = 0; i < people.length; i++) {
        const p = people[i], ahead = people[i - 1], was = p.x; p.x += speed * p.pace * dt; if (ahead) p.x = Math.min(p.x, ahead.x - (ahead.r + p.r) * 1.12); p.step += dt * (rush ? 13 : 8); p.jv += 2400 * dt; p.jump = Math.min(0, p.jump + p.jv * dt); if (p.jump === 0) p.jv = 0; p.y = ground - p.r - Math.abs(Math.sin(p.step)) * p.r * 0.55 + p.jump;
        if (!p.state && was < scanAt && p.x >= scanAt) { p.state = 1; scan = 1; note(p); if (near(box, 0)) sound.plink(3 + (p.id % 5), 0.25, 0.5); }
        if (p.state === 1 && (p.wait -= dt * (rush ? 1.8 : 1)) <= 0) { p.state = 2; p.jv = -420; p.jump = -1; p.tell && p.tell(); }
        p.tint += ((p.state ? 1 : 0) - p.tint) * Math.min(1, dt * 9); Object.assign(p.body, { x: p.x, y: p.y, vx: speed * p.pace, vy: 0 });
      }
      people = people.filter((p) => p.x < view.w + 70 || (World.drop(p.body), false)); scan = Math.max(0, scan - dt * 1.5);
    }
    $("#rush").addEventListener("change", (e) => { rush = e.target.checked; due = 0; Play.dirty(4); });
    addEventListener("pointerdown", (e) => { for (const p of people) if (Math.hypot(e.pageX - p.x, e.pageY - p.y) < p.r + 16) { p.jv = -760; p.jump = -1; sound.plink(7, 0.4, p.x / view.w); } });
    if (live()) stops.push({ y: () => (box ? box.y + 40 : null), goal: () => ({ key: "gate", x: box.cx, y: top.y - top.hh - dot.R, body: top }) });
    return {
      el, get live() { return near(box, 300); },
      layout() { box = rect(el); box.cx = view.w / 2; ground = box.bottom - 16; [floor, top].forEach((b) => b && World.drop(b)); floor = World.box({ x: view.w / 2, y: ground + 7, hw: view.w / 2 + 80, hh: 7, r: 3, bounce: 0.4 }); top = World.box({ x: box.cx, y: box.y + dot.R * 2 + 34, hw: 74, hh: 13, r: 13, give: 0.4 }); if (!people.length) { for (let i = 0; i < 260; i++) walk(0.05); } },
      step: walk,
      draw() {
        const post = 58, y0 = top.y + top.oy; for (const s of [-1, 1]) line(box.cx + s * post, y0, box.cx + s * post, ground, 7, 0, 3, C.bone, 0, 0.9);
        if (scan > 0) line(box.cx, y0 + 18, box.cx, ground - 6, 5, 1, 4, C.mint, scan * 5, scan); else line(box.cx, y0 + 18, box.cx, ground - 6, 2, 0, 4, C.bone, 0, 0.16);
        shape(top.x, y0, top.hw, top.hh, top.r, 0, 1, 2, C.smoke, 0); shape(floor.x, floor.y, floor.hw, floor.hh, 3, 0, 1, 2, C.card, 0);
        for (const p of people) {
          const c = { skin: GREY.skin.map((g, i) => mix(g * 0.75, p.c.skin[i], p.tint)), glow: p.c.glow }, squash = 1 + Math.abs(Math.sin(p.step)) * 0.1 - 0.06; shape(p.x, p.y + p.r * (1 - squash), p.r / squash, p.r * squash, p.r * Math.min(squash, 1 / squash), 0, 1, 1, c, p.state === 2 ? 1.3 : p.state ? 0.35 : 0);
          const shut = (view.t + p.blink) % 3.7 < 0.12, ey = p.y - p.r * 0.14; for (const s of [0.06, 0.52]) shape(p.x + p.r * s, ey, p.r * 0.11, shut ? 1 : p.r * 0.17, p.r * 0.11, 0, 0, 4, C.dark, 0); const q = p.r, mx = p.x + q * 0.29, my = p.y + q * 0.3, t = q * 0.1; if (p.state === 2) { line(mx - q * 0.26, my - q * 0.04, mx - q * 0.1, my + q * 0.12, t, 0, 4, C.dark, 0); line(mx - q * 0.1, my + q * 0.12, mx + q * 0.1, my + q * 0.12, t, 0, 4, C.dark, 0); line(mx + q * 0.1, my + q * 0.12, mx + q * 0.26, my - q * 0.04, t, 0, 4, C.dark, 0); } else if (p.state) line(mx - q * 0.15, my, mx + q * 0.15, my, t, 0, 4, C.dark, 0);
        }
      },
    };
  }

  /* ---------- the drill ----------
     Requests are red marbles. The hopper is the queue: it fills, it overflows,
     and without it everything that cannot be served at once falls through. */

  const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  function drill() {
    const el = $("#plant"), say = $("#opsSay"), out = { wait: $("#oWait"), age: $("#oAge"), done: $("#oDone"), lost: $("#oLost") }, rate = $("#oRate"), host = $("#pods"), flags = { queue: true, scale: false }, tally = { done: 0, lost: 0 };
    const pods = Array.from({ length: 8 }, (_, i) => ({ i, on: i < 5, job: null, boot: 0, heat: 0, box: null })), ease = (x) => x * x * (3 - 2 * x); let reqs = [], clock = 0, due = 0.4, scaleAt = 0, quiet = 0, seen = 0, tick = 0, box = null, hopper = null, walls = [], guards = [], room = 60, open = 0, size = 9, dark = 0;
    const waiting = () => reqs.filter((q) => q.state === "in"), up = () => pods.filter((p) => p.on).length, longest = () => reqs.reduce((m, q) => (q.state === "in" ? Math.max(m, clock - q.born) : m), 0);
    const now = () => performance.now() / 1000, tell = (text, hold = 0) => { if (say.textContent !== text) say.textContent = text; quiet = now() + hold; }, touched = () => { say.setAttribute("aria-live", "polite"); Play.dirty(3); };
    const free = (q) => { q.state = "in"; q.m.fixed = false; q.m.px = q.m.x; q.m.py = q.m.y; }, lose = (q) => { q.state = "lost"; q.m.fixed = false; q.lostAt = clock; tally.lost++; };
    const go = (q, state, to, T, on) => { Object.assign(q, { state, t: 0, T, from: [q.m.x, q.m.y], to, goal: null, then: on }); q.m.fixed = true; };
    function arrive() {
      const m = World.marble({ x: hopper.cx + any(-hopper.w * 0.16, hopper.w * 0.16), y: box.y - 40, vx: any(-50, 50), vy: 200, r: size * any(0.92, 1.08), c: C.red, bounce: 0.16, drag: 0.4 }), q = { m, state: "in", born: clock }; reqs.push(q);
      if (!flags.queue) { const p = pods.find((x) => x.on && !x.job && !x.boot); if (p) take(p, q); }
    }
    function take(p, q) { p.job = q; go(q, "go", () => [p.box.cx, p.box.y - size - 9], 0.36, () => { q.state = "work"; q.left = any(0.55, 0.95); sound.plink(p.i + 1, 0.16, p.box.cx / view.w); }); }
    function set(p, on) {
      if (p.on === on) return; p.on = on; p.boot = on ? 0.9 : 0; if (on || !p.job) return; const q = p.job; p.job = null;
      if (flags.queue) { q.born -= 60; go(q, "back", () => [hopper.cx + any(-20, 20), hopper.y - 20], 0.5, () => { q.born += 60; q.first = true; free(q); }); } else lose(q);
    }
    function step(dt) {
      if (!box) return; clock += dt; const perSecond = +rate.value; for (due -= dt; due <= 0; due += -Math.log(1 - Math.random()) / perSecond) if (reqs.length < 170) arrive(); else tally.lost++;
      const line_ = waiting(); if (flags.scale && clock > scaleAt) { const n = up(); if (line_.length > 7 && n < 8) { set(pods.find((p) => !p.on), true); scaleAt = clock + 1; } else if (line_.length < 2 && n > Math.max(2, Math.ceil(perSecond / 0.95) + 1)) { const idle = pods.filter((p) => p.on && !p.job).pop(); if (idle) set(idle, false); scaleAt = clock + 1.8; } }
      for (const p of pods) {
        p.heat += ((p.job ? 1 : 0) - p.heat) * Math.min(1, dt * 7); if (p.boot > 0) { p.boot = Math.max(0, p.boot - dt); continue; } if (!p.on) continue;
        if (!p.job && flags.queue) { let q = null; for (const x of line_) if (x.state === "in" && clock - x.born > 0.5 && (!q || (x.first ? 0 : x.born) < (q.first ? 0 : q.born))) q = x; if (q) { q.first = false; take(p, q); } }
        else if (p.job && p.job.state === "work" && (p.job.left -= dt) <= 0) { const q = p.job; p.job = null; tally.done++; q.m.c = C.mint; go(q, "done", () => [q.from[0] ?? q.m.x, p.box.y - 170], 0.7, () => { q.gone = true; }); q.from = [q.m.x, q.m.y]; }
      }
      for (const q of reqs) {
        if (q.T && q.t < q.T) { q.t += dt; const k = Math.min(1, q.t / q.T), e = ease(k), to = q.goal || (q.goal = q.to()); q.m.x = mix(q.from[0], q.state === "done" ? q.from[0] : to[0], e); q.m.y = mix(q.from[1], to[1], e) - (q.state === "done" ? 0 : Math.sin(e * Math.PI) * 34); q.m.vx = q.m.vy = 0; if (k >= 1) { q.T = 0; q.goal = null; const f = q.then; q.then = null; f && f(); } }
        else if (q.state === "in" && q.m.y > hopper.bottom + 46) lose(q); else if (q.state === "lost" && (clock - q.lostAt > 2.6 || q.m.y > box.bottom + 500)) q.gone = true;
      }
      reqs = reqs.filter((q) => { if (q.gone) World.forget(q.m); return !q.gone; }); walls.forEach((w) => { w.off = !flags.queue; }); guards.forEach((w) => { w.off = !flags.queue || line_.length > room; }); open += ((flags.queue ? 0 : 1) - open) * Math.min(1, dt * 9); dark += ((up() ? 0 : 1) - dark) * Math.min(1, dt * (up() ? 3 : 16));
      if (++tick % 6 === 0) { paintDom(); comment(); }
    }
    function flip(i) { touched(); const p = pods[i], busy = !!p.job; set(p, !p.on); sound.thud(p.on ? 0.3 : 0.7); tell(p.on ? `Server ${i + 1} is booting.` : !busy ? `Server ${i + 1} is off.` : flags.queue ? `Server ${i + 1} died with a request in hand, so that request went back to the front of the queue.` : `Server ${i + 1} died with a request in hand. With no queue, that request is gone.`, 2.6); paintDom(); }
    const buttons = pods.map((p) => { const b = node("button", { type: "button" }, node("b", {}, node("span", { className: "sr", textContent: "Server " }), String(p.i + 1)), " ", node("span")); b.addEventListener("click", () => flip(p.i)); host.append(b); return b; });
    const setRate = () => { $("#oRateOut").textContent = `${plural(+rate.value, "request")} a second`; rate.style.setProperty("--p", `${((rate.value - rate.min) / (rate.max - rate.min)) * 100}%`); }; rate.addEventListener("input", () => { touched(); setRate(); }); setRate();
    $("#oQueue").addEventListener("change", (e) => { touched(); flags.queue = e.target.checked; tell(e.target.checked ? "The queue is back. Nothing gets turned away now." : "No queue. If every server is busy, the next request is dropped.", 2.4); });
    $("#oScale").addEventListener("change", (e) => { touched(); flags.scale = e.target.checked; tell(e.target.checked ? "Autoscaling is on. Servers will come and go with the queue." : "Autoscaling is off. It’s up to you now.", 2.4); });
    $("#oKill").addEventListener("click", () => { touched(); pods.forEach((p) => set(p, false)); sound.thud(1); tell(flags.queue ? "Every server is down. The queue keeps the requests until someone turns them back on." : "Every server is down, and with no queue to wait in, every request is lost.", 4); paintDom(); });
    function comment() {
      if (now() < quiet) return; const n = up(), w = waiting().length, slow = +rate.value > n * 1.02;
      if (tally.lost > seen) { seen = tally.lost; return tell(flags.queue ? "The queue itself is full, and it spills. That is the moment to add servers." : "Dropped. There was no free server and no queue to wait in.", 1.4); }
      if (!n) return tell(w ? "Nobody is serving. Requests wait in line, and none are lost yet." : "Every server is off.");
      if (w > 8 && slow) return tell(`Requests arrive faster than ${COUNT[n].toLowerCase()} ${n === 1 ? "server" : "servers"} can take them. The queue holds the rest.`);
      if (w > 8) return tell("Catching up. The queue is draining, oldest request first."); tell(`${COUNT[n]} ${n === 1 ? "server is" : "servers are"} up and keeping pace.`);
    }
    function paintDom() {
      const w = waiting().length; out.wait.textContent = w; out.age.textContent = `${longest().toFixed(1)} s`; out.done.textContent = tally.done; out.lost.textContent = tally.lost; out.lost.parentElement.classList.toggle("is-bad", tally.lost > 0); out.wait.parentElement.classList.toggle("is-bad", w > room * 0.6);
      buttons.forEach((b, i) => { const p = pods[i]; b.setAttribute("aria-pressed", p.on); b.lastChild.textContent = p.boot ? "booting" : p.on ? (p.job ? "busy" : "ready") : "off"; });
    }
    paintDom(); const shelf = () => pods[(view.w < 760 ? 4 : 8) - 1].box; if (live()) stops.push({ y: () => { const b = shelf(); return b && b.y - 10; }, goal: () => { const b = shelf(); return { key: "pod", x: b.cx, y: b.y - dot.R - 7, look: [-0.5, -0.55] }; } });
    return {
      el, flip, step, get out() { return !up(); }, get dark() { return dark; }, get reqs() { return reqs.length; },
      layout() {
        const o = box; box = rect(el); size = clamp(box.w * 0.0087, 7.5, 11.5); pods.forEach((p, i) => { p.box = rect(buttons[i]); }); const w = Math.min(box.w * 0.86, 370), low = pods[0].box.y - box.y, top = clamp(low * 0.18, 40, 100), h = clamp(low * 0.38, 104, 168);
        hopper = { cx: box.cx, y: box.y + top, w, h, bottom: box.y + top + h, mouth: Math.max(46, w * 0.13) }; walls.forEach(World.drop); const { cx, y, bottom, mouth } = hopper, L = cx - w / 2, R = cx + w / 2, m = mouth / 2, t = 9;
        walls = [wall(L, y, L, y + h * 0.3, t), wall(R, y, R, y + h * 0.3, t), wall(L, y + h * 0.3, cx - m, bottom, t), wall(R, y + h * 0.3, cx + m, bottom, t), wall(cx - m, bottom, cx + m, bottom, t)]; guards.forEach(World.drop); guards = [wall(L, y - 700, L, y, t, { bounce: 0.1 }), wall(R, y - 700, R, y, t, { bounce: 0.1 })]; room = Math.floor(((w * h * 0.3 + ((w + mouth) / 2) * h * 0.7) * 0.8) / (Math.PI * size * size)); if (o) for (const q of reqs) { q.m.x += box.x - o.x; q.m.y += box.y - o.y; q.goal = null; }
      },
      draw() {
        const a = 1 - open; for (const w of walls) shape(w.x, w.y, w.hw, w.hh, w.r, w.angle, 0, 3, C.bone, 0, a);
        for (const p of pods) { const b = p.box, wake = p.boot ? 0.5 + 0.5 * Math.sin(view.t * 24) : 1, c = p.boot ? C.sun : C.blue; shape(b.cx, b.cy, b.w / 2, b.h / 2, 18, 0, 1, 2, C.card, 0); if (p.on) line(b.cx - b.w * 0.2, b.y - 4, b.cx + b.w * 0.2, b.y - 4, 5, 1, 4, c, (1.6 + p.heat * 2) * wake); else line(b.cx - b.w * 0.2, b.y - 4, b.cx + b.w * 0.2, b.y - 4, 5, 0, 4, C.smoke, 0); }
        for (const q of reqs) { const k = q.state === "done" ? 1 - q.t / 0.7 : q.state === "lost" ? clamp(1 - (clock - q.lostAt - 1.8) / 0.8, 0, 1) : 1; q.m.size = q.state === "done" ? 0.5 + k * 0.5 : 1; marble(q.m, (q.state === "work" ? 1.8 : q.state === "done" ? 2.6 * k : q.state === "lost" ? 0.25 : 0.8), k); }
      },
    };
  }

  /* ---------- the pit of tools ---------- */

  const PLACES = { kellton: "Kellton", spacepe: "Spacepe", oodles: "Oodles", seo: "SEO Digital India", rag: "RAG Q&A", baas: "Banking platform", face: "Attendance" };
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
  const TONE = { blue: paint("#7098ff", "#3d68ff"), mint: C.mint, sun: C.sun };
  function pit() {
    const el = $("#pit"), used = $("#used"), press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", String(b === on))); let box = null, walls = [], picked = null, lit = null, slosh = 0, poured = 0;
    const lay = (title, note, rows, empty) => used.replaceChildren(node("h3", { textContent: `${title} ` }, node("span", { textContent: note })), rows.length ? node("ul", {}, ...rows.map(([a, b], n) => { const li = node("li", {}, node("b", { textContent: a }), " ", node("span", { textContent: b })); li.style.setProperty("--n", n); return li; })) : node("p", { textContent: empty }));
    const tools = $$(".tools li", el).map((li) => { const name = li.textContent.trim(), where = USED[name] || {}, b = node("button", { type: "button", textContent: name }); li.replaceChildren(b); const t = { name, where, uses: Object.keys(where).length, b, c: TONE[li.parentElement.dataset.tone], m: null, glow: 0.4, on: 1 }; b.addEventListener("click", (e) => { if (t.thrown) { t.thrown = false; e.preventDefault(); return; } pick(t); }); grab(t); return t; });
    function pick(t) { press(tools.map((x) => x.b), t.b); picked = t; const at = Object.keys(t.where); if (t.m && box) { t.m.vy -= 420; sound.plink(4 + t.uses, 0.5, t.m.x / view.w); } lay(t.name, at.length ? `used in ${plural(at.length, "place")}` : "", at.map((id) => [PLACES[id], t.where[id]]), "On my skill list, though none of the jobs or projects on this page names it."); Play.dirty(); }
    // Hold a ball and it follows the finger; let go and it keeps the speed
    function grab(t) {
      let id = null, sx = 0, sy = 0; const b = t.b;
      b.addEventListener("pointerdown", (e) => { if (!t.m || calm.matches || e.button) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; t.thrown = false; });
      b.addEventListener("pointermove", (e) => { if (e.pointerId !== id || !t.m) return; if (!t.m.held && Math.hypot(e.clientX - sx, e.clientY - sy) > 6) { t.m.held = true; t.thrown = true; b.setPointerCapture(id); } if (t.m.held) { t.to = [e.clientX, e.clientY]; } });
      const let_ = (e) => { if (e.pointerId !== id) return; id = null; if (t.m && t.m.held) { t.m.held = false; const v = Math.hypot(t.m.vx, t.m.vy), k = v > 2600 ? 2600 / v : 1; t.m.vx *= k; t.m.vy *= k; t.m.heavy = true; t.hot = view.t + 2.2; } t.to = null; if (e.type === "pointercancel") t.thrown = false; }; b.addEventListener("pointerup", let_); b.addEventListener("pointercancel", let_); b.addEventListener("dragstart", (e) => e.preventDefault());
    }
    const tabs = [["", "Everything"], ...Object.entries(PLACES)].map(([id, name]) => {
      const b = node("button", { type: "button", textContent: name }); b.addEventListener("click", () => {
        press(tabs, b); lit = id || null; tools.forEach((t) => { const off = !!id && !t.where[id]; t.b.classList.toggle("is-off", off); if (t.m && !off && id) { t.m.vy -= any(380, 620); t.m.vx += any(-90, 90); } }); if (!id) return pick(tools.find((t) => t.name === "FastAPI"));
        const here = tools.filter((t) => t.where[id]); press(tools.map((t) => t.b), null); picked = null; lay(name, plural(here.length, "tool"), here.map((t) => [t.name, t.where[id]])); sound.plink(7, 0.4); Play.dirty();
      }); return b;
    });
    $("#places").append(...tabs); press(tabs, tabs[0]); pick(tools.find((t) => t.name === "FastAPI"));
    stops.push({ y: () => (box ? box.y + box.h * 0.35 : null), goal: () => ({ key: "pit", x: box.cx, y: box.y + dot.R * 1.6, swim: true, floor: box.bottom, r: dot.R * 1.5 }) });
    if (!live()) return { el, tools, layout() {}, step() {}, draw() {} };   // without WebGL the tools stay a plain list
    el.classList.add("is-live");
    return {
      el, tools,
      layout(fresh) {
        const o = box; box = rect(el); walls.forEach(World.drop); const t = 60, { x, y, right, bottom } = box; walls = [World.box({ x: x - t / 2 + 5, y: (y + bottom) / 2 - 500, hw: t / 2, hh: box.h / 2 + 540, bounce: 0.4 }), World.box({ x: right + t / 2 - 5, y: (y + bottom) / 2 - 500, hw: t / 2, hh: box.h / 2 + 540, bounce: 0.4 }), World.box({ x: (x + right) / 2, y: bottom + t / 2 - 5, hw: box.w / 2 + t, hh: t / 2, bounce: 0.35 })]; walls.slice(0, 2).forEach((w) => { w.pass = (m) => !m.tool && m.y < box.y; });
        if (!o || fresh) {
          const room = (box.w * box.h * (view.w < 760 ? 0.6 : 0.54)) / tools.length, base = Math.sqrt(room / Math.PI) * 0.86, probe_ = document.createElement("canvas").getContext("2d"), rows = [[]], wide = box.w - 28; let used_ = 0, y0 = box.y + 12;
          tools.forEach((t) => { const lines = t.name.split(/(?<=,)\s|\s(?=REST)/); let r = base * (0.8 + t.uses * 0.11); const fit = (f) => { probe_.font = `700 ${f}px Parkinsans`; return Math.max(...lines.map((s) => probe_.measureText(s).width)) / 2; }; let f = clamp(r * 0.32, 13, 24); r = Math.max(r, fit(f) * 1.12 + 5); if (r > base * 1.75) { f = Math.max(12.5, f * 0.9); r = Math.max(base * 1.2, fit(f) * 1.1 + 4); } t.r = r; t.b.style.cssText = `width:${(r * 2).toFixed(1)}px;height:${(r * 2).toFixed(1)}px;font-size:${f.toFixed(1)}px`; });
          // Neat rows from the top down, so nothing starts inside something else. They fall once the pit is in view.
          tools.map((t, i) => [(i * 0.61803) % 1, t]).sort((a, b) => a[0] - b[0]).forEach(([, t]) => { if (used_ + t.r * 2 > wide) { rows.push([]); used_ = 0; } rows[rows.length - 1].push(t); used_ += t.r * 2; });
          rows.forEach((row, k) => { const spare = (wide - row.reduce((n, t) => n + t.r * 2, 0)) / row.length, tall = Math.max(...row.map((t) => t.r)); let x0 = box.x + 14 + spare / 2; for (const t of row) { if (t.m) World.forget(t.m); t.m = World.marble({ x: x0 + t.r, y: y0 + tall, r: t.r, bounce: 0.5, drag: 0.25, tool: t, c: t.c, fixed: !calm.matches, keep: () => near(box, 260) }); t.wait = (rows.length - 1 - k) * 0.13 + any(0, 0.11); x0 += t.r * 2 + spare; } y0 += tall * 2 + 4; }); poured = 0;
        } else tools.forEach((t) => { t.m.x += box.x - o.x; t.m.y += box.y - o.y; });
      },
      step(dt) {
        slosh = mix(slosh, clamp((view.push || 0) * 0.5, -900, 900), 0.3); if (!poured && near(box, view.vh * -0.28)) poured = view.t; if (poured && view.t - poured < 2) for (const t of tools) if (t.m.fixed && view.t - poured > t.wait) { t.m.fixed = false; t.m.vx = any(-90, 90); }
        for (const t of tools) { const m = t.m, off = lit && !t.where[lit]; if (m.heavy && view.t > t.hot) m.heavy = false; m.vy -= slosh * dt * 6 * (m.on ? 1 : 0.4); if (t.to) { const x = t.to[0] + scrollX, y = t.to[1] + view.y, k = Math.min(1, dt * 28), nx = clamp(m.x + (x - m.x) * k, box.x + m.r, box.right - m.r), ny = Math.min(m.y + (y - m.y) * k, box.bottom - m.r); m.vx = mix(m.vx, (nx - m.x) / dt, 0.4); m.vy = mix(m.vy, (ny - m.y) / dt, 0.4); m.x = nx; m.y = ny; }
          if (m.y > box.bottom + 80 || m.x < box.x - 80 || m.x > box.right + 80 || m.y < box.y - 2400) Object.assign(m, { x: box.cx + any(-100, 100), y: box.y - 100, vx: 0, vy: 0 }); t.glow += ((off ? 0 : picked === t ? 1.7 : lit ? 1 : 0.32) - t.glow) * Math.min(1, dt * 7); t.on += ((off ? 0 : 1) - t.on) * Math.min(1, dt * 8); }
      },
      draw() {
        shape(box.cx, box.cy, box.w / 2, box.h / 2, 26, 0, 0, 5, C.bone, 0, 0.8);
        for (const t of tools) { const m = t.m, c = { skin: t.c.skin.map((v, i) => mix(C.smoke.skin[i] * 0.8, v, t.on)), glow: t.c.glow }; shape(m.x, m.y, m.r, m.r, m.r, 0, 1, 1, c, t.glow); t.b.style.transform = `translate3d(${(m.x - box.x - m.r).toFixed(2)}px,${(m.y - box.y - m.r).toFixed(2)}px,0)`; }
      },
    };
  }

  // Only used with reduced motion: how many seconds to play forward before the next still picture
  return { retrieval, bank, gate, drill, pit, search, PASSAGES, USED, dirty() {} };
})();
