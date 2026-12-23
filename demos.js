/* demos.js
   The five things a visitor can play with: retrieval over the résumé, tenants
   and roles, the gate log, the server drill, and the racks. Each one works as
   plain HTML and also tells the building (Floors.stage) what to show. */
const Demos = (() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
  const { stage, Ops, UNITS } = Floors;
  const now = () => performance.now() / 1000;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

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
    ["Contact", "I am open to freelance work and collaborations. The quickest way to reach or hire me is email, or the reception desk on the ground floor."],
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

  function retrieval() {
    const form = $("#askForm"), field = $("#ask"), answer = $("#answer"), hits = $("#hits"); let job = 0;
    async function run(question) {
      const best = search(question), mine = ++job, sure = best[0].s > 0.12;
      stage.lab.picks = best.filter((b) => b.s > 0.02).map((b) => b.i); stage.lab.at = now();
      hits.replaceChildren(...(sure ? best.filter((b) => b.s > 0.01) : []).map(({ i, s }, n) => { const bar = node("i"); bar.style.width = `${Math.max(4, Math.min(1, s) * 100)}%`; const li = node("li", {}, node("span", { className: "fill" }, bar), node("p", { textContent: `${PASSAGES[i][0]}: ${PASSAGES[i][1]}`, title: PASSAGES[i][1] }), node("b", { textContent: s.toFixed(2) })); li.style.setProperty("--n", n); return li; }));
      const text = sure ? PASSAGES[best[0].i][1] : "Nothing in my résumé answers that. Ask me directly at reception, on the ground floor.", say = node("span", { className: "type" }), cite = sure ? node("cite", { textContent: `Source: ${PASSAGES[best[0].i][0]}, similarity ${best[0].s.toFixed(2)}` }) : null;
      if (calm.matches) { answer.replaceChildren(node("span", { textContent: text }), ...(cite ? [cite] : [])); return; }
      const ghost = node("span", { textContent: text, ariaHidden: "true" }); ghost.style.visibility = "hidden"; answer.replaceChildren(node("span", { className: "sr", textContent: text }), say);
      say.setAttribute("aria-hidden", "true"); await new Promise((r) => setTimeout(r, 420));
      for (let n = 2; n <= text.length + 2; n += 3) { if (mine !== job) return; say.textContent = text.slice(0, n); await new Promise((r) => setTimeout(r, 14)); }
      say.classList.remove("type"); if (cite) answer.append(cite);
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); const q = field.value.trim() || field.placeholder; field.value = q; run(q); });
    ["Which databases does he know?", "What did he build with LangChain?", "Is he open to freelance?"].forEach((q) => { const b = node("button", { type: "button", textContent: q }); b.addEventListener("click", () => { field.value = q; run(q); }); $("#askChips").append(b); });
    return { first: () => { if (!job) { field.value = field.placeholder; run(field.placeholder); } } };
  }

  /* ---------- tenants and roles ---------- */

  const BOOKS = [
    [["A-2041", "Payroll batch", "₹4,80,000"], ["A-2040", "Vendor payout", "₹62,500"], ["A-2039", "Card settlement", "₹1,17,340"]],
    [["B-0917", "Loan disbursal", "₹2,50,000"], ["B-0916", "EMI collected", "₹18,200"], ["B-0915", "Refund", "₹3,499"]],
    [["C-5530", "UPI collection", "₹9,750"], ["C-5529", "Wallet top-up", "₹2,000"], ["C-5528", "Merchant payout", "₹86,120"]],
  ];
  const ROLES = ["Viewer", "Operator", "Admin"];
  function bank() {
    let tenant = 0, role = 0; const verdict = $("#verdict"), letter = (i) => "ABC"[i];
    const seg = (root, list, name, on, colour) => { const box = node("div"); list.forEach((text, i) => { const input = node("input", { type: "radio", name, value: String(i), checked: i === 0 }), l = node("label", {}, input, node("span", { textContent: text })); if (colour) { l.style.setProperty("--on", colour[i]); l.style.setProperty("--off", "#071032"); } input.addEventListener("change", () => on(i)); box.append(l); }); root.append(box); };
    const show = (ok, code, text) => { verdict.classList.toggle("is-no", !ok); verdict.replaceChildren(node("b", { textContent: code }), " ", node("span", { textContent: text })); stage.tenants.verdict = ok ? 1 : -1; stage.tenants.at = now(); };
    function draw() {
      $("#ledger").replaceChildren(...BOOKS[tenant].map((r, n) => { const tr = node("tr", {}, ...r.map((c) => node("td", { textContent: c }))); tr.style.setProperty("--n", n); return tr; }));
      stage.tenants.active = tenant; const other = (tenant + 1) % 3;
      $("#bankTry").replaceChildren(...[
        ["Read ledger", () => show(true, "200", `Three rows, all of them tenant ${letter(tenant)}’s.`)],
        ["Send payment", () => (role ? show(true, "202", `Accepted for tenant ${letter(tenant)}. A Celery task takes it from here.`) : show(false, "403", "A viewer can look, not pay. The token’s role says so."))],
        [`Open tenant ${letter(other)}’s ledger`, () => show(false, "404", `Not found, even for ${role === 2 ? "an admin" : `a${role ? "n" : ""} ${ROLES[role].toLowerCase()}`}. The token belongs to tenant ${letter(tenant)}, so tenant ${letter(other)} does not exist here.`)],
      ].map(([text, act]) => { const b = node("button", { type: "button", className: "btn btn--small btn--ghost", textContent: text }); b.addEventListener("click", act); return b; }));
    }
    seg($("#tenantPick"), ["A", "B", "C"], "tenant", (i) => { tenant = i; draw(); show(true, "200", `Signed in to tenant ${letter(i)} as ${ROLES[role].toLowerCase()}.`); }, ["#3fd3bd", "#ff9a70", "#a594ff"]);
    seg($("#rolePick"), ROLES, "role", (i) => { role = i; draw(); show(true, "200", `Signed in to tenant ${letter(tenant)} as ${ROLES[i].toLowerCase()}.`); });
    draw(); show(true, "200", "Signed in to tenant A as viewer.");
    return { pick(i) { const r = $$("#tenantPick input")[i]; if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event("change")); } } };
  }

  /* ---------- the gate log ---------- */

  function gate() {
    const log = $("#gateLog");
    stage.gates.onScan = (p) => {
      const L = Building.kit.LOOKS[p.look], face = node("i"); face.style.setProperty("--skin", L.skin); face.style.setProperty("--shirt", L.top);
      const state = node("em", { textContent: "202 Accepted" }), li = node("li", {}, face, node("b", { textContent: `E-${p.id}` }), node("span", { textContent: "face matched" }), state);
      log.prepend(li); while (log.children.length > 6) log.lastChild.remove();
      setTimeout(() => { state.textContent = "Verified"; li.classList.add("is-ok"); }, 1500 + Math.random() * 1600);
    };
    for (let i = 0; i < 360; i++) Floors.gates.step(0.05);     // the morning so far
    $("#rush").addEventListener("change", (e) => { stage.gates.speed = e.target.checked ? 2.6 : 1; });
  }

  /* ---------- the server drill ---------- */

  const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  function drill() {
    const say = $("#opsSay"), out = { wait: $("#oWait"), age: $("#oAge"), done: $("#oDone"), lost: $("#oLost") }, rate = $("#oRate"), pods = $("#pods"); let quiet = 0, lastLost = 0, tick = 0;
    const tell = (text, hold = 0) => { if (say.textContent !== text) say.textContent = text; quiet = now() + hold; };
    const touched = () => say.setAttribute("aria-live", "polite");
    const buttons = Ops.pods.map((p) => { const b = node("button", { type: "button", ariaLabel: `Server ${p.i + 1}` }); b.setAttribute("aria-label", `Server ${p.i + 1}`); b.addEventListener("click", () => flip(p.i)); pods.append(b); return b; });
    function flip(i) { touched(); const p = Ops.pods[i], busy = !!p.job; Ops.set(p, !p.on); tell(p.on ? `Server ${i + 1} is booting.` : !busy ? `Server ${i + 1} is off.` : Ops.flags.queue ? `Server ${i + 1} died with a request in hand, so that request went back to the front of the queue.` : `Server ${i + 1} died with a request in hand. With no queue, that request is gone.`, 2.6); paint(); }
    const setRate = () => { Ops.rate = +rate.value; $("#oRateOut").textContent = `${plural(Ops.rate, "request")} a second`; rate.style.setProperty("--p", `${((rate.value - rate.min) / (rate.max - rate.min)) * 100}%`); };
    rate.addEventListener("input", () => { touched(); setRate(); }); setRate();
    $("#oQueue").addEventListener("change", (e) => { touched(); Ops.flags.queue = e.target.checked; tell(e.target.checked ? "The queue is back. Nothing gets turned away now." : "No queue. If every server is busy, the next request is dropped.", 2.4); });
    $("#oScale").addEventListener("change", (e) => { touched(); Ops.flags.scale = e.target.checked; tell(e.target.checked ? "Autoscaling is on. Servers will come and go with the queue." : "Autoscaling is off. It’s up to you now.", 2.4); });
    $("#oKill").addEventListener("click", () => { touched(); Ops.pods.forEach((p) => Ops.set(p, false)); tell(Ops.flags.queue ? "Every server is down. The queue keeps every request until someone turns them back on." : "Every server is down, and with no queue to wait in, every request is lost.", 4); paint(); });
    function comment() {
      if (now() < quiet) return; const n = Ops.up(), w = Ops.waiting, slow = Ops.rate > n * 1.02;
      if (Ops.tally.lost > lastLost) { lastLost = Ops.tally.lost; return tell(Ops.flags.queue ? "The queue itself is full. That is the moment to add servers." : "Dropped. There was no free server and no queue to wait in.", 1.4); }
      if (!n) return tell(w ? "Nobody is serving. Requests wait in line, and none are lost." : "Every server is off.");
      if (w > 8 && slow) return tell(`Requests arrive faster than ${COUNT[n].toLowerCase()} ${n === 1 ? "server" : "servers"} can take them. The queue holds the rest.`);
      if (w > 8) return tell("Catching up. The queue is draining, oldest request first.");
      tell(`${COUNT[n]} ${n === 1 ? "server is" : "servers are"} up and keeping pace.`);
    }
    function paint() {
      out.wait.textContent = Ops.waiting; out.age.textContent = `${Ops.longest().toFixed(1)} s`; out.done.textContent = Ops.tally.done; out.lost.textContent = Ops.tally.lost + Ops.tally.dead;
      out.lost.parentElement.classList.toggle("is-bad", Ops.tally.lost + Ops.tally.dead > 0); out.wait.parentElement.classList.toggle("is-bad", Ops.waiting > 25);
      buttons.forEach((b, i) => { const p = Ops.pods[i]; b.setAttribute("aria-pressed", p.on); b.classList.toggle("is-busy", !!p.job); });
    }
    return { flip, step(dt) { Ops.step(dt); if (++tick % 6 === 0) { paint(); comment(); } } };
  }

  /* ---------- the racks ---------- */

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
  function racks() {
    const used = $("#used"), press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));
    const lay = (title, note, rows, empty) => used.replaceChildren(node("h4", { textContent: `${title} ` }, node("span", { textContent: note })), rows.length ? node("ul", {}, ...rows.map(([a, b], n) => { const li = node("li", {}, node("b", { textContent: a }), " ", node("span", { textContent: b })); li.style.setProperty("--n", n); return li; })) : node("p", { textContent: empty }));
    const tools = $$(".tools li").map((li) => {
      const name = li.textContent.trim(), where = USED[name] || {}, unit = UNITS.findIndex((u) => u.name === name), b = node("button", { type: "button", textContent: name });
      b.style.setProperty("--k", Math.min(2, Object.keys(where).length)); li.replaceChildren(b); const t = { name, where, unit, b }; b.addEventListener("click", () => pick(t)); return t;
    });
    function pick(t) {
      press(tools.map((x) => x.b), t.b); stage.rack.picked = t.unit; const at = Object.keys(t.where);
      lay(t.name, at.length ? `used in ${plural(at.length, "place")}` : "", at.map((id) => [PLACES[id], t.where[id]]), "On my skill list, though none of the jobs or projects on this page names it.");
    }
    const tabs = [["", "Everything"], ...Object.entries(PLACES)].map(([id, name]) => {
      const b = node("button", { type: "button", textContent: name });
      b.addEventListener("click", () => {
        press(tabs, b); tools.forEach((t) => t.b.classList.toggle("is-off", !!id && !t.where[id])); if (!id) { stage.rack.lit = new Set(); return pick(tools.find((t) => t.name === "FastAPI")); }
        const here = tools.filter((t) => t.where[id]); press(tools.map((t) => t.b), null); stage.rack.picked = -1; stage.rack.lit = new Set(here.map((t) => t.unit)); lay(name, plural(here.length, "tool"), here.map((t) => [t.name, t.where[id]]));
      });
      return b;
    });
    $("#places").append(...tabs); press(tabs, tabs[0]); pick(tools.find((t) => t.name === "FastAPI"));
    return { pickUnit(i) { const t = tools.find((x) => x.unit === i); if (t) pick(t); } };
  }

  return { start: () => ({ retrieval: retrieval(), bank: bank(), gate: gate(), drill: drill(), racks: racks() }), search, PASSAGES, USED, node, $, $$ };
})();
