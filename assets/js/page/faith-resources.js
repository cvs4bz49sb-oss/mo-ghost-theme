/*
 * /the-faith-received/resources/ (2026-10-20): the Resources page, browser side.
 *
 * One tablist: Articles and Podcasts. A tab is a button with data-k and a panel with the same data-k; this file moves between them
 * (click, arrows, Home, End, #<key>). Each panel is the same machine over its own data (createPanel):
 *   Articles  the Mere Orthodoxy essays that serve the library (MOArticles, assets/js/lib/mo-articles.js), filtered by kind
 *   Podcasts  the Passages, Mere Fidelity and Christians Reading Classics episodes that serve it (MOArticles.podcasts), filtered by show
 * Search runs as you type (120 ms), everything that matches is drawn, and the address keeps the state (replaceState, so Back leaves
 * the page): ?q= ?kind= ?sort= for Articles, ?pq= ?show= ?psort= for Podcasts, and #articles or #podcasts. Nothing else is stored.
 *
 * If the data does not load the page says so and offers a retry. Titles open the original in a new tab. All text from the data goes
 * through esc() before it is written.
 */
(function () {
  "use strict";

  const MA = window.MOArticles;
  const root = document.querySelector("[data-res-root]");
  if (!MA || !root) return;
  const $ = (id) => document.getElementById(id);

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Only an http(s) address becomes a link (as MOArticlesModule.safeUrl); a card with any other is not drawn.
  const safeUrl = (u) => { const s = String(u == null ? "" : u).trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : ""; };

  /* ── tabs ─────────────────────────────────────────────────────── */
  const tabs = () => Array.prototype.slice.call(root.querySelectorAll("[data-res-tabs] [role=tab]"));
  const panelFor = (tab) => $(tab.getAttribute("aria-controls"));
  function activate(key, focus) {
    const list = tabs();
    const on = list.find((t) => t.dataset.k === key) || list[0];
    if (!on) return;
    list.forEach((t) => {
      const sel = t === on;
      t.setAttribute("aria-selected", sel ? "true" : "false");
      t.tabIndex = sel ? 0 : -1;
      const p = panelFor(t);
      if (p) p.hidden = !sel;
    });
    if (focus) on.focus();
  }

  /* ── what a card says about the library ───────────────────────── */
  const SD = () => window.MOScriptureDev;
  const shortTitle = (s) => String(s || "").replace(/\s*\([^)]*\)\s*$/, "");
  function verseLabel(key) {
    const m = /^([a-z0-9-]+)\.(\d+)(?:\.(\d+)(?:-(\d+))?)?$/.exec(key);
    if (!m) return key;
    const sd = SD();
    const book = sd && sd.BOOK_BY_SLUG && sd.BOOK_BY_SLUG.get(m[1]);
    const name = book ? (book.slug === "psalms" ? "Psalm" : book.name) : m[1];
    return `${name} ${m[2]}${m[3] ? `:${m[3]}${m[4] ? `-${m[4]}` : ""}` : ""}`;
  }
  const TYPE_ORDER = ["doc", "work", "author", "topic", "verse"];
  // Up to three, one of each kind first so the line shows range, then whatever is left in order. Plain text: it goes in the card's title attribute.
  function serves(M, a) {
    const all = M.entities(a);
    const picked = [];
    for (const t of TYPE_ORDER) {
      const e = all.find((x) => x.type === t);
      if (e && picked.length < 3) picked.push(e);
    }
    for (const e of all) if (picked.length < 3 && !picked.includes(e)) picked.push(e);
    picked.sort((x, y) => TYPE_ORDER.indexOf(x.type) - TYPE_ORDER.indexOf(y.type));
    return picked.map((e) => (e.type === "verse" ? verseLabel(e.key) : e.type === "work" ? shortTitle(e.label) : e.label));
  }

  /* ── highlighting: fold as the search does, mark the original text ─ */
  function highlight(text, ts) {
    const src = String(text || "");
    if (!ts.length) return esc(src);
    let folded = "";
    const at = [];
    for (let i = 0; i < src.length; i++) {
      const f = src[i].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      for (let j = 0; j < f.length; j++) at.push(i);
      folded += f;
    }
    const last = ts[ts.length - 1];
    const spans = [];
    const re = /[a-z0-9]+/g;
    let m;
    while ((m = re.exec(folded))) {
      const w = m[0];
      if (ts.includes(w) || w.startsWith(last)) spans.push([at[m.index], at[m.index + w.length - 1] + 1]);
    }
    let out = "";
    let pos = 0;
    for (const [s, e] of spans) {
      if (s < pos) continue;
      out += `${esc(src.slice(pos, s))}<mark>${esc(src.slice(s, e))}</mark>`;
      pos = e;
    }
    return `${out}${esc(src.slice(pos))}`;
  }

  /* Shuffle (Ian, 2026-12-07: "shuffle every refresh"): with no search, the Books, Articles and Podcasts lists come in a new order on
     each page load. The order is drawn once per load, so changing a filter does not reshuffle what the reader is looking at. 2027 design. */
  const shuffleOn = () => document.documentElement.classList.contains("flip-2027");
  const ranks = new Map();
  const rank = (key) => { if (!ranks.has(key)) ranks.set(key, Math.random()); return ranks.get(key); };
  const plural = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
  const SIZES = "(min-width: 1180px) 270px, (min-width: 1000px) 22vw, (min-width: 800px) 30vw, (min-width: 520px) 46vw, 100vw";
  const monthYear = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", timeZone: "UTC" });
  const niceMonth = (d) => { const t = new Date(`${d}T00:00:00Z`); return Number.isNaN(t.getTime()) ? d : monthYear.format(t); };

  const KIND_LABEL = { doc: "Creeds and confessions", work: "Works and authors", retrieval: "Theological retrieval", topic: "Doctrine and Scripture" };
  // Why an item is on the page: the build writes it (y) from what the item matched and the scan's own reason; with no strong signal it gets
  // its kind in plain words, never a specific topic.
  const FALLBACK = { doc: "On creeds and confessions", work: "Engages works and authors in the library", retrieval: "On theological retrieval", topic: "Engages doctrine and Scripture" };
  const why = (a) => a.y || FALLBACK[a.k] || "";

  const PANELS = {
    articles: {
      key: "articles", prefix: "res", M: MA, noun: ["article", "articles"], loading: "Loading the articles…", failed: "The articles did not load.",
      params: { q: "q", f: "kind", s: "sort" },
      filters: () => MA.kinds().map((k) => [k.k, k.label]),
      has: (a, f) => MA.kindsOf(a).includes(f),
      groups: [["retrieval", "Theological retrieval"], ["doc", "Creeds and confessions"], ["work", "Works and authors"], ["topic", "Doctrine and Scripture"]],
      inGroup: (a, g) => MA.kindsOf(a).includes(g),
      label: (a) => MA.kindsOf(a).map((k) => KIND_LABEL[k]).filter(Boolean).join(", "),
      tile: (a) => KIND_LABEL[a.k] || "",
      meta: (a) => `${esc(a.a)} <span aria-hidden="true">&middot;</span> ${esc(niceMonth(a.d))}`,
      labelFirst: false,
    },
    podcasts: {
      key: "podcasts", prefix: "pod", M: MA.podcasts, noun: ["episode", "episodes"], loading: "Loading the episodes…", failed: "The episodes did not load.",
      params: { q: "pq", f: "show", s: "psort" },
      filters: () => [["passages", "Passages"], ["mere-fidelity", "Mere Fidelity"], ["christians-reading-classics", "Christians Reading Classics"]],
      has: (a, f) => a.s === f,
      groups: [["passages", "Passages"], ["mere-fidelity", "Mere Fidelity"], ["christians-reading-classics", "Christians Reading Classics"]],
      inGroup: (a, g) => a.s === g,
      label: (a) => a.a,
      tile: (a) => a.a,
      meta: (a) => esc(niceMonth(a.d)),
      labelFirst: true,
    },
  };

  function createPanel(cfg) {
    const { M } = cfg;
    const ids = (n) => $(`${cfg.prefix}${n}`);
    const $q = ids("Query"), $clear = ids("Clear"), $form = ids("Form"), $filters = ids("Filters"), $sort = ids("Sort");
    const $count = ids("Count"), $results = ids("Results"), $empty = ids("Empty"), $reset = ids("Reset");
    if (!M || !$q || !$clear || !$form || !$filters || !$sort || !$count || !$results || !$empty || !$reset) return null;
    const state = { q: "", f: "", sort: "match" };
    const filterKeys = cfg.filters().map((x) => x[0]);

    // One card, one link: the image (or a tinted tile), the label, the title, the date, why it is here. What it serves rides in the title attribute.
    function card(a, ts, q) {
      const href = safeUrl(a.u);
      if (!href) return "";
      const src3 = M.image(a, 300);
      const img = src3
        ? `<img class="fr-res-photo" src="${esc(src3)}" srcset="${esc(src3)} 300w, ${esc(M.image(a, 600))} 600w" sizes="${SIZES}" width="600" height="400" alt="${esc(a.ia || "")}" loading="lazy" decoding="async">`
        : `<span class="fr-res-ph" aria-hidden="true">${esc(cfg.tile(a))}</span>`;
      const s = serves(M, a);
      const also = q ? M.mentions(a, q) : [];
      const tip = s.length ? ` title="${esc(`Serves: ${s.join("; ")}`)}"` : "";
      const label = `<span class="fr-res-ckind${cfg.labelFirst ? " fr-res-ckind--first" : ""}">${esc(cfg.label(a))}</span>`;
      return [
        '<li class="fr-res-card">',
        `<a class="fr-res-cardlink" href="${esc(href)}" target="_blank" rel="noopener"${tip}>`,
        `<span class="fr-res-img">${img}</span>`,
        cfg.labelFirst ? label : "",
        `<span class="fr-res-ctitle">${highlight(a.t, ts)}</span>`,
        `<span class="fr-res-cmeta">${cfg.meta(a)}</span>`,
        `<span class="fr-res-cwhy">${esc(why(a))}</span>`,
        cfg.labelFirst ? "" : label,
        also.length ? `<span class="fr-res-cmore">Also mentions: ${esc(also.join(", "))}</span>` : "",
        '<span class="fr-res-sr"> (opens in a new tab)</span>',
        "</a></li>",
      ].join("");
    }

    function results() {
      const q = state.q.trim();
      let list = M.search(state.q);
      if (state.f) list = list.filter((a) => cfg.has(a, state.f));
      if (state.sort === "match" && !q && shuffleOn()) list = list.slice().sort((x, y) => rank(x.u || x.t) - rank(y.u || y.t));
      else if (state.sort === "new" || (state.sort === "match" && !q)) list = list.slice().sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0));
      else if (state.sort === "old") list = list.slice().sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
      return list;
    }

    // Everything that matches is drawn, in one pass: off-screen cards are skipped by the browser (content-visibility), images load lazily.
    function render() {
      const q = state.q.trim();
      const ts = M.terms(q);
      const list = results();
      const total = list.length;
      const grouped = !q && !state.f;
      let html = "";
      if (grouped) {
        for (const [g, label] of cfg.groups) {
          const part = list.filter((a) => cfg.inGroup(a, g));
          if (!part.length) continue;
          html += `<section class="fr-res-section" aria-labelledby="${cfg.prefix}-g-${g}"><h3 class="fr-res-h" id="${cfg.prefix}-g-${g}">${esc(label)} <span class="fr-res-n">${part.length.toLocaleString("en-US")}</span></h3><ul class="fr-res-grid">${part.map((a) => card(a, ts, q)).join("")}</ul></section>`;
        }
      } else {
        html = `<ul class="fr-res-grid">${list.map((a) => card(a, ts, q)).join("")}</ul>`;
      }
      $results.innerHTML = total ? html : "";
      $empty.hidden = total > 0;
      $count.textContent = plural(total, cfg.noun[0], cfg.noun[1]);
      $clear.hidden = !$q.value;
    }

    function paintControls() {
      $filters.innerHTML = [["", "All"]].concat(cfg.filters())
        .map(([k, label]) => `<button type="button" class="fr-res-opt" data-f="${esc(k)}" aria-pressed="${state.f === k ? "true" : "false"}">${esc(label)}</button>`).join("");
      Array.prototype.forEach.call($sort.querySelectorAll("[data-sort]"), (b) => b.setAttribute("aria-pressed", b.dataset.sort === state.sort ? "true" : "false"));
    }

    function update() {
      paintControls();
      render();
      writeUrl();
    }

    let timer = 0;
    $q.addEventListener("input", () => {
      $clear.hidden = !$q.value;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { state.q = $q.value; update(); }, 120);
    });
    $q.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $q.value) { e.preventDefault(); $q.value = ""; window.clearTimeout(timer); state.q = ""; update(); }
    });
    $form.addEventListener("submit", (e) => e.preventDefault());
    $clear.addEventListener("click", () => { $q.value = ""; window.clearTimeout(timer); state.q = ""; update(); $q.focus(); });
    $filters.addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]");
      if (!b) return;
      state.f = b.dataset.f;
      update();
      const again = $filters.querySelector(`[data-f="${state.f}"]`);
      if (again) again.focus();
    });
    $sort.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sort]");
      if (!b) return;
      state.sort = b.dataset.sort;
      update();
      const again = $sort.querySelector(`[data-sort="${state.sort}"]`);
      if (again) again.focus();
    });
    $reset.addEventListener("click", () => {
      $q.value = "";
      window.clearTimeout(timer);
      state.q = "";
      state.f = "";
      state.sort = "match";
      update();
      $q.focus();
    });

    function read(p) {
      state.q = (p.get(cfg.params.q) || "").slice(0, 200);
      state.f = filterKeys.includes(p.get(cfg.params.f)) ? p.get(cfg.params.f) : "";
      state.sort = ["new", "old"].includes(p.get(cfg.params.s)) ? p.get(cfg.params.s) : "match";
      $q.value = state.q;
    }
    function write(p) {
      if (state.q.trim()) p.set(cfg.params.q, state.q.trim());
      if (state.f) p.set(cfg.params.f, state.f);
      if (state.sort !== "match") p.set(cfg.params.s, state.sort);
    }
    function start() {
      $count.textContent = cfg.loading;
      M.load().then((data) => {
        if (!data) {
          $count.innerHTML = `${cfg.failed} <button type="button" class="fr-res-link" data-retry>Try again</button>`;
          const retry = $count.querySelector("[data-retry]");
          if (retry) retry.addEventListener("click", start);
          return;
        }
        paintControls();
        render();
        // The full text arrives after the page is usable; a search typed meanwhile is redrawn with it.
        M.loadIndex().then((idx) => { if (idx && state.q.trim()) render(); });
      });
    }
    return { read, write, start, paintControls, key: cfg.key, cardOf: (a) => card(a, [], "") };
  }

  /* ── Translations (2026-12-07, 2027 design only: the tab and panel are flip/new markup) ──────────────────────────────
     Published translations and modern editions of the library's works (editions.json). A card is the whole cover, the series and volume, the title,
     who wrote and who translated it, the works it translates (each a link into the reader, with how much of the work), and the book
     on Amazon. Grouped by series with no search; ?eq= and ?esort= keep the state. */
  // The books data (editions.json), fetched once for the Books tab, the Featured tab and the tab count. A failed fetch is tried again on the next call.
  let edP = null;
  // A fingerprint of editions.json, stamped by scripts/build-tfr-editions.mjs. Ghost's ?v= stopped changing on deploy (Ian, 2026-12-08:
  // the Books tab showed last night's 1,354 books), and the CDN and browsers key the file on ?v= alone.
  const ED_V = "03ff60bc824fc858";
  function loadEditions() {
    if (!edP) {
      const path = "/assets/data/faith-received/editions.json";
      edP = fetch(`${path}?v=${ED_V}`, { credentials: "omit" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (d && Array.isArray(d.books) && d.series ? d : null))
        .catch(() => null)
        .then((d) => { if (!d) edP = null; return d; });
    }
    return edP;
  }
  const flip = () => document.documentElement.classList.contains("flip-2027");

  // Amazon Associates links are paid links: rel="sponsored" (Google's rule for affiliate links).
  const AMAZON = /^https:\/\/www\.amazon\.com\//;
  const relOf = (href) => (AMAZON.test(href) ? "sponsored noopener" : "noopener");

  function createEditionsPanel() {
    // Staff who switch to the old design, or a cached staff page served to someone else, lose the tab and its panel (STAFF-SWITCH rule 3).
    if (!document.documentElement.classList.contains("flip-2027")) {
      ["res-tab-editions", "res-panel-editions"].forEach((id) => { const n = $(id); if (n) n.remove(); });
      return null;
    }
    const $q = $("edQuery"), $clear = $("edClear"), $form = $("edForm"), $sort = $("edSort");
    const $count = $("edCount"), $results = $("edResults"), $empty = $("edEmpty"), $reset = $("edReset");
    const $kind = $("edKind"), $sub = $("edSub"), $aud = $("edAud"), $format = $("edFormat"), $trad = $("edTrad"), $era = $("edEra"), $pub = $("edPub");
    const $sc = $("edSc"), $tp = $("edTp"), $ser = $("edSer"), $lib = $("edLib"), $toggle = $("edToggle"), $panel = $("edPanel"), $on = $("edOn"), $active = $("edActive"), $clearF = $("edClearF");
    if (!$q || !$clear || !$form || !$sort || !$count || !$results || !$empty || !$reset || !$kind || !$sub || !$aud || !$format || !$trad || !$era || !$pub
      || !$sc || !$tp || !$ser || !$lib || !$toggle || !$panel || !$on || !$active || !$clearF) return null;
    // Filters (Ian, 2026-12-07): kind, readers (Children & Families), tradition, era, publisher, series, single volume or set, and whether a
    // book is tied to a work in the library. All of them live in one panel behind the Filters button ("its own dropdown section").
    // Scripture and topic (Ian, 2026-12-07): a book's sc refs and tp topics, as on the library's Scripture and topic pages.
    // The address keeps each: ?ek= ?es= ?ea= ?esc= ?etp= ?ef= ?et= ?ee= ?ep= ?esr= ?el=.
    const FILTERS = { kind: "ek", sub: "es", aud: "ea", sc: "esc", tp: "etp", format: "ef", trad: "et", era: "ee", pub: "ep", ser: "esr", lib: "el" };
    const SELECTS = { kind: $kind, sub: $sub, aud: $aud, sc: $sc, tp: $tp, trad: $trad, era: $era, pub: $pub, ser: $ser, format: $format, lib: $lib };
    const blank = () => ({ q: "", sort: "shuffle", kind: "", sub: "", aud: "", sc: "", tp: "", format: "", trad: "", era: "", pub: "", ser: "", lib: "" });
    const AUD = [["family", "Children & Families"]];
    let state = blank();
    let data = null;
    // Biographies are their own kind in the filter (Ian, 2026-12-09: "Biography needs to be a filter too"); a ?es=biography link still works.
    // Anthologies of excerpts are not translations of the works they quote (Ian, 2026-12-14).
    const KIND = [["t", "Translations"], ["e", "Editions"], ["a", "Anthologies"], ["b", "Biographies"], ["s", "Contemporary"]];
    const FORMAT = [["single", "Single volumes"], ["set", "Sets"]];
    // A contemporary book's type (Ian, 2026-12-07: "break down translations from contemporary (even biography)").
    const SUB = [["biography", "Biographies"], ["study", "Studies"], ["retelling", "Retellings"]];
    const SUB_ONE = { biography: "Biography", study: "Study", retelling: "Retelling" };
    const ERA = [["patristic", "Patristic"], ["medieval", "Medieval"], ["reformation", "Reformation"], ["post-reformation", "Post-Reformation"], ["modern", "Modern"]];
    const ERA_RANK = Object.fromEntries(ERA.map(([k], i) => [k, i]));
    const fold = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const terms = (q) => fold(q).match(/[a-z0-9]+/g) || [];
    const names = (l) => (l.length > 2 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l.join(" and "));
    const howMuch = (c, r) => (c === "whole" ? "the whole work" : c === "part" ? r : c === "about" ? (r || "a study") : r ? `selections: ${r}` : "selections");
    const asset = (p) => (window.moAssetUrl ? window.moAssetUrl(`/assets/${p}`) : `/assets/${p}`);
    // A Patrologia Latina work (pld-) only honours a page anchor with every part loaded (pldpart=all); the reader adds it itself and loses the jump.
    const reader = (slug, p) => `/the-faith-received/read/?w=${encodeURIComponent(slug)}${p && slug.startsWith("pld-") ? "&pldpart=all" : ""}${p ? `#b${encodeURIComponent(p)}-0` : ""}`;
    const pubOf = (b) => b.pub || (data.series[b.s] || {}).p || "";
    // A publishing house and its imprints: "Baker Academic" and "Lexham Press" are both Baker; "B&H Kids" is B&H. A co-publication
    // ("B&H Español with Catechesis Books") belongs to the first house named.
    const HOUSES = [[/^(Baker|Brazos|Lexham|Revell|Bethany)/, "Baker Publishing Group"], [/^(IVP|InterVarsity)/, "InterVarsity Press"], [/^B&H/, "B&H Publishing Group"], [/^Harvest House/, "Harvest House"]];
    const houseOf = (p) => { const own = String(p).split(" with ")[0]; const h = HOUSES.find(([re]) => re.test(own)); return h ? h[1] : own; };
    const pubMatch = (b) => (state.pub.startsWith("h:") ? houseOf(pubOf(b)) === state.pub.slice(2) : pubOf(b) === state.pub);
    // A series is a publisher's named series; a shelf that only gathers one publisher's books (Crossway, Reformation Heritage Books) is not.
    // A book's Scripture and topics as words, so a search for "Hebrews" or "Baptism" finds the books on them.
    const tagWords = (b) => [...(b.sc || []).map((r) => ((data.bible || []).find((x) => x[0] === r.split(".")[0]) || [])[1]), ...(b.tp || []).map((t) => ((data.topics || []).find((x) => x[0] === t) || [])[1]), ...(b.au || [])].filter(Boolean).join(" ");
    const seriesOf = (b) => { const s = data.series[b.s]; return s && !s.bucket && (s.series || (s.t !== s.p && s.t !== houseOf(s.p))) ? s.t : ""; };
    const kindOf = (b) => (b.k === "s" && b.sb === "biography" ? "b" : b.sb === "anthology" ? "a" : b.k || "t");
    const eraRank = (b) => Math.min(...(b.er || []).map((e) => ERA_RANK[e]).filter((n) => n !== undefined), 99);

    function card(b, ts, h) {
      const href = safeUrl(b.u);
      const s = data.series[b.s];
      const vol = [s ? (s.num === false ? s.short : `${s.short} ${b.n}`) : "", b.set ? `Volume ${b.set[1]}${b.set[2] ? ` of ${b.set[2]}` : ""}` : "", b.fm === 1 ? "Children's" : b.k === "s" ? SUB_ONE[b.sb] || "" : b.sb === "anthology" ? "Anthology" : ""].filter(Boolean).join(" · ");
      const cover = b.c
        ? `<a class="fr-ed-cover" href="${esc(href)}" target="_blank" rel="${relOf(href)}" tabindex="-1" aria-hidden="true"><img src="${esc(asset(b.c))}" width="${Number(b.cw)}" height="${Number(b.ch)}" alt="" loading="lazy" decoding="async"></a>`
        : "";
      // A long author list (a homily anthology names nine Fathers) is cut to three and "N others" on the card; search still reads them all.
      const few = (l) => (l.length > 4 ? `${l.slice(0, 3).join(", ")} and ${l.length - 3} others` : names(l));
      const by = [few(b.by), b.tr.length ? `Translated by ${names(b.tr)}` : "", ...(b.cr || []).map(([v, n]) => `${v} ${names(n)}`), b.y ? String(b.y) : ""].filter(Boolean).join(" · ");
      // The note says how much of the work; it is left off when it only repeats the link's own words.
      // The library holds some early English works twice (two printings); a book linked to both shows the work once, the first copy.
      const seen = new Set();
      const works = b.w.filter(([, , r, l]) => !seen.has(`${l}|${r}`) && seen.add(`${l}|${r}`)).map(([slug, c, r, l, p]) => {
        const how = howMuch(c, r);
        const note = how && how.toLowerCase() !== l.toLowerCase() ? ` <span class="fr-ed-how">(${esc(how)})</span>` : "";
        return `<li><a href="${esc(reader(slug, p))}">${highlight(l, ts)}</a>${note}</li>`;
      });
      // A book that serves many works (a book of the Desert Fathers lists nine) made its whole row of cards tall and left gaps beside it
      // (Ian, 2026-12-07). Three show; the rest fold under "N more in the library", open when the search matched one of them.
      const FOLD = 3;
      const shownWorks = works.slice(0, FOLD).join("");
      const rest = works.slice(FOLD);
      const restOpen = rest.some((x) => x.includes("<mark"));
      const more = rest.length ? `<details class="fr-ed-more"${restOpen ? " open" : ""}><summary>${rest.length} more in the library</summary><ul class="fr-ed-works">${rest.join("")}</ul></details>` : "";
      return [
        `<li class="fr-ed-card${b.c ? "" : " fr-ed-card--nocover"}">`,
        cover,
        '<div class="fr-ed-txt">',
        vol ? `<p class="fr-ed-vol">${esc(vol)}</p>` : "",
        `<${h} class="fr-ed-t">${highlight(b.t, ts)}</${h}>`,
        b.st ? `<p class="fr-ed-st">${highlight(b.st, ts)}</p>` : "",
        `<p class="fr-ed-by">${highlight(by, ts)}</p>`,
        shownWorks ? `<ul class="fr-ed-works" aria-label="In the library">${shownWorks}</ul>${more}` : "",
        href ? `<a class="t-btn fr-ed-buy" href="${esc(href)}" target="_blank" rel="${relOf(href)}">${esc(AMAZON.test(href) ? "Buy on Amazon" : `Buy from ${pubOf(b)}`)}<span class="fr-res-sr">: ${esc(b.t)}, opens in a new tab</span></a>` : "",
        "</div></li>",
      ].join("");
    }

    const filtered = () => Object.keys(FILTERS).some((k) => state[k]);
    // Each book's search words, built on the first search.
    const WORDS = new WeakMap();
    function results() {
      const ts = terms(state.q);
      let list = data.books.filter((b) =>
        (!state.kind || kindOf(b) === state.kind)
        && (!state.sub || (kindOf(b) === "s" && b.sb === state.sub))
        && (!state.aud || (state.aud === "family" && b.fm === 1))
        && (!state.format || (state.format === "set") === Boolean(b.set))
        && (!state.trad || (b.td || []).includes(state.trad))
        && (!state.era || (b.er || []).includes(state.era))
        && (!state.pub || pubMatch(b))
        && (!state.ser || seriesOf(b) === state.ser)
        && (!state.sc || (b.sc || []).some((r) => r.split(".")[0] === state.sc))
        && (!state.tp || (b.tp || []).includes(state.tp))
        && (!state.lib || b.w.length > 0));
      if (ts.length) {
        const last = ts[ts.length - 1];
        list = list.filter((b) => {
          let words = WORDS.get(b);
          if (!words) WORDS.set(b, (words = fold([b.t, b.st, b.by.join(" "), b.tr.join(" "), (b.cr || []).map((c) => c[1].join(" ")).join(" "), b.w.map((x) => x[3]).join(" "), String(b.n), (data.series[b.s] || {}).short, pubOf(b), tagWords(b)].join(" ")).match(/[a-z0-9]+/g) || []));
          return ts.every((t) => (t === last ? words.some((w) => w.startsWith(t)) : words.includes(t)));
        });
      }
      // Shuffled is the default; a search keeps the shelf's own order, which reads better than chance among matches.
      if (state.sort === "shuffle" && !ts.length) list = list.slice().sort((x, y) => rank(x.id) - rank(y.id));
      else if (state.sort === "title") list = list.slice().sort((x, y) => x.t.localeCompare(y.t));
      else if (state.sort === "new") list = list.slice().sort((x, y) => y.y - x.y || x.n - y.n);
      else if (state.sort === "date") list = list.slice().sort((x, y) => eraRank(x) - eraRank(y) || (x.by[0] || "").localeCompare(y.by[0] || "") || x.n - y.n);
      return { list, ts };
    }

    // Drawn in batches (Ian, 2026-12-09: the page froze drawing all 2,900 cards at once). Every book is still shown, with no control to
    // press (the page shows everything, Oct 20): the first CHUNK cards at once, the rest a batch per frame. A new search or filter
    // drops the batches still waiting. Search, filters and counts run over every book.
    const CHUNK = 60;
    let pending = [];
    let frame = 0;
    function drain() {
      frame = 0;
      for (let n = 0; pending.length && n < CHUNK;) {
        const [where, html, size] = pending.shift();
        const el = where();
        if (el) el.insertAdjacentHTML("beforeend", html());
        n += size;
      }
      if (pending.length) frame = window.requestAnimationFrame(drain);
    }
    // wrap: each batch in its own list, which the browser lays out only when it nears the screen (one long grid was laid out again
    // for every batch added).
    const pages = (where, books, ts, h, wrap) => {
      for (let j = 0; j < books.length; j += CHUNK) {
        const slice = books.slice(j, j + CHUNK);
        const cards = () => slice.map((b) => card(b, ts, h)).join("");
        pending.push([where, wrap ? () => `<ul class="fr-ed-list fr-ed-batch">${cards()}</ul>` : cards, slice.length]);
      }
    };

    function render() {
      const { list, ts } = results();
      let html = "";
      pending = [];
      if (frame) window.cancelAnimationFrame(frame);
      if (!ts.length && !filtered() && state.sort === "series") {
        // The whole list (Ian, 2026-12-07): translations first, then editions, then contemporary books, each by series.
        // Shelves with one name (three Crossway shelves) are shown as one.
        const titles = [...new Set(Object.values(data.series).map((s) => s.t))];
        for (const [kk, kl] of KIND) {
          const ofKind = list.filter((b) => kindOf(b) === kk);
          if (!ofKind.length) continue;
          html += `<section class="fr-res-section" aria-labelledby="ed-k-${esc(kk)}"><h3 class="fr-res-h" id="ed-k-${esc(kk)}">${esc(kl)} <span class="fr-res-n">${ofKind.length.toLocaleString("en-US")}</span></h3><div id="ed-k-${esc(kk)}-s"></div></section>`;
          titles.forEach((t, i) => {
            const part = ofKind.filter((b) => (data.series[b.s] || {}).t === t);
            if (!part.length) return;
            const sid = `ed-g-${kk}-${i}`;
            pending.push([() => document.getElementById(`ed-k-${kk}-s`), () => `<section class="fr-ed-series" aria-labelledby="${sid}"><h4 class="fr-ed-sh" id="${sid}">${esc(t)} <span class="fr-res-n">${part.length.toLocaleString("en-US")}</span></h4><ul class="fr-ed-list" id="${sid}-l"></ul></section>`, 0]);
            pages(() => document.getElementById(`${sid}-l`), part, ts, "h5");
          });
        }
      } else {
        html = '<div class="fr-ed-flat" id="ed-flat"></div>';
        pages(() => document.getElementById("ed-flat"), list, ts, "h3", true);
      }
      $results.innerHTML = list.length ? html : "";
      $empty.hidden = list.length > 0;
      $count.textContent = plural(list.length, "book", "books");
      $clear.hidden = !$q.value;
      drain();
    }

    // The options are what the data holds: a tradition, era or publisher with no book is not offered.
    const option = (key, [k, label]) => `<option value="${esc(k)}"${state[key] === k ? " selected" : ""}>${esc(label)}</option>`;
    const select = (el, key, opts, any) => { el.innerHTML = [["", any]].concat(opts).map((o) => option(key, o)).join(""); };
    // Publishers by house: a house with several imprints offers the whole house first, then each imprint.
    function publishers(pubs) {
      const byHouse = new Map();
      for (const p of [...pubs].filter(Boolean).sort()) { const h = houseOf(p); if (!byHouse.has(h)) byHouse.set(h, []); byHouse.get(h).push(p); }
      $pub.innerHTML = option("pub", ["", "Any publisher"]) + [...byHouse.keys()].sort().map((h) => {
        const ims = byHouse.get(h);
        if (ims.length === 1 && ims[0] === h) return option("pub", [h, h]);
        return `<optgroup label="${esc(h)}">${option("pub", [`h:${h}`, `All of ${h}`])}${ims.map((p) => option("pub", [p, p])).join("")}</optgroup>`;
      }).join("");
    }
    const show = (el, on) => { el.closest("label").hidden = !on; };
    // With the panel shut, one plain line says what is filtered.
    function summary() {
      const on = Object.keys(FILTERS).filter((k) => state[k]);
      $on.textContent = on.length ? ` (${on.length})` : "";
      $clearF.hidden = !on.length;
      const picked = on.map((k) => { const el = SELECTS[k]; return el.selectedIndex > 0 ? el.options[el.selectedIndex].text : ""; }).filter(Boolean);
      $active.hidden = !picked.length || !$panel.hidden;
      $active.innerHTML = picked.length ? `Filtered by ${esc(picked.join(", "))}. <button type="button" class="fr-res-link" data-clearf>Clear filters</button>` : "";
    }
    function paintControls() {
      Array.prototype.forEach.call($sort.querySelectorAll("[data-sort]"), (b) => b.setAttribute("aria-pressed", b.dataset.sort === state.sort ? "true" : "false"));
      if (!data) return;
      const has = (fn) => new Set(data.books.flatMap(fn));
      const kinds = has((b) => [kindOf(b)]);
      // With no set in the data yet there is nothing to choose between, so the row is not drawn.
      const sets = data.books.some((b) => b.set);
      const eras = has((b) => b.er || []);
      const trads = has((b) => b.td || []);
      const pubs = has((b) => [pubOf(b)]);
      const sers = has((b) => [seriesOf(b)]);
      // A value from the address that names nothing in the data is dropped, so a stale link shows every book, not none.
      const family = data.books.some((b) => b.fm === 1);
      const houses = new Set([...pubs].map((p) => `h:${houseOf(p)}`));
      const linked = data.books.some((b) => b.w.length) && data.books.some((b) => !b.w.length);
      const bible = data.bible || [], topics = data.topics || [];
      const ok = { sc: new Set(bible.map((x) => x[0])), tp: new Set(topics.map((x) => x[0])), kind: kinds, sub: has((b) => (kindOf(b) === "s" ? [b.sb] : [])), aud: new Set(family ? ["family"] : []), format: new Set(sets ? ["single", "set"] : []), trad: trads, era: eras, pub: new Set([...pubs, ...houses]), ser: sers, lib: new Set(linked ? ["linked"] : []) };
      for (const key of Object.keys(ok)) if (state[key] && !ok[key].has(state[key])) state[key] = "";
      select($kind, "kind", KIND.filter(([k]) => kinds.has(k)), "Any kind");
      const subs = has((b) => (kindOf(b) === "s" ? [b.sb] : []));
      if (state.kind !== "s") state.sub = "";
      select($sub, "sub", SUB.filter(([k]) => subs.has(k)), "Any contemporary book");
      show($sub, state.kind === "s" && subs.size > 1);
      select($aud, "aud", family ? AUD : [], "All readers");
      show($aud, family);
      select($format, "format", sets ? FORMAT : [], "All volumes");
      show($format, sets);
      const TESTAMENT = { ot: "Old Testament", nt: "New Testament", ap: "Apocrypha" };
      $sc.innerHTML = option("sc", ["", "Any book of the Bible"]) + Object.entries(TESTAMENT).map(([t, label]) => {
        const bks = bible.filter((x) => x[2] === t);
        return bks.length ? `<optgroup label="${esc(label)}">${bks.map(([k, n]) => option("sc", [k, n])).join("")}</optgroup>` : "";
      }).join("");
      show($sc, bible.length > 0);
      const parts = [...new Set(topics.map((x) => x[2]))];
      $tp.innerHTML = option("tp", ["", "Any topic"]) + parts.map((p) => `<optgroup label="${esc(p)}">${topics.filter((x) => x[2] === p).map(([k, n]) => option("tp", [k, n])).join("")}</optgroup>`).join("");
      show($tp, topics.length > 0);
      select($trad, "trad", [...trads].sort().map((t) => [t, t]), "Any tradition");
      select($era, "era", ERA.filter(([k]) => eras.has(k)), "Any era");
      publishers(pubs);
      select($ser, "ser", [...sers].filter(Boolean).sort().map((t) => [t, t]), "Any series");
      select($lib, "lib", linked ? [["linked", "Tied to a work in the library"]] : [], "Any book");
      show($lib, linked);
      summary();
    }
    function update() { paintControls(); if (data) render(); writeUrl(); }

    let timer = 0;
    $q.addEventListener("input", () => {
      $clear.hidden = !$q.value;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { state.q = $q.value; update(); }, 120);
    });
    $q.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $q.value) { e.preventDefault(); $q.value = ""; window.clearTimeout(timer); state.q = ""; update(); }
    });
    $form.addEventListener("submit", (e) => e.preventDefault());
    const clearAll = () => { $q.value = ""; window.clearTimeout(timer); state.q = ""; };
    $clear.addEventListener("click", () => { clearAll(); update(); $q.focus(); });
    $reset.addEventListener("click", () => { clearAll(); state = blank(); update(); $q.focus(); });
    const pressed = (host, key) => host.addEventListener("click", (e) => {
      const b = e.target.closest(`[data-${key}]`);
      if (!b) return;
      state[key] = b.dataset[key];
      update();
      const again = host.querySelector(`[data-${key}="${window.CSS && CSS.escape ? CSS.escape(state[key]) : state[key]}"]`);
      if (again) again.focus();
    });
    pressed($sort, "sort");
    for (const [key, el] of Object.entries(SELECTS)) el.addEventListener("change", () => { state[key] = el.value; update(); });
    const openPanel = (open) => { $panel.hidden = !open; $toggle.setAttribute("aria-expanded", String(open)); summary(); };
    $toggle.addEventListener("click", () => { openPanel($panel.hidden); if (!$panel.hidden) $kind.focus(); });
    $panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); openPanel(false); $toggle.focus(); } });
    const clearFilters = () => { for (const k of Object.keys(FILTERS)) state[k] = ""; update(); };
    $clearF.addEventListener("click", () => { clearFilters(); $kind.focus(); });
    $active.addEventListener("click", (e) => { if (e.target.closest("[data-clearf]")) { clearFilters(); $toggle.focus(); } });

    function read(p) {
      state.q = (p.get("eq") || "").slice(0, 200);
      state.sort = ["series", "title", "new", "date"].includes(p.get("esort")) ? p.get("esort") : "shuffle";
      for (const [key, param] of Object.entries(FILTERS)) state[key] = (p.get(param) || "").slice(0, 120);
      if (state.sub === "biography") { state.kind = "b"; state.sub = ""; }
      $q.value = state.q;
    }
    function write(p) {
      if (state.q.trim()) p.set("eq", state.q.trim());
      if (state.sort !== "shuffle") p.set("esort", state.sort);
      for (const [key, param] of Object.entries(FILTERS)) if (state[key]) p.set(param, state[key]);
    }
    function start() {
      $count.textContent = "Loading the books…";
      loadEditions().then((d) => {
          if (!d) {
            $count.innerHTML = 'The books did not load. <button type="button" class="fr-res-link" data-retry>Try again</button>';
            const retry = $count.querySelector("[data-retry]");
            if (retry) retry.addEventListener("click", start);
            return;
          }
          data = d;
          tabCount("editions", d.books.length);
          paintControls();
          render();
        });
    }
    return { read, write, start, paintControls, key: "editions", cardOf(b, d) { if (!data) data = d; return card(b, [], "h4"); } };
  }

  /* ── Featured (Ian, 2026-12-07; 2027 design only) ──────────────────────────────────────────────────────────────────
     The tab a visitor lands on: hand-picked books, articles, podcast episodes and (later) videos, set in MOOS (Tools > TFR Resources) or, until then and
     whenever MOOS's list does not load, from featured.json, in that order,
     grouped by type in the order each type first appears. Each kind is drawn by its own tab's card, so a pick looks as it does there. */
  function createFeaturedPanel(by) {
    if (!flip()) {
      ["res-tab-featured", "res-panel-featured"].forEach((id) => { const n = $(id); if (n) n.remove(); });
      return null;
    }
    const $count = $("ftCount"), $results = $("ftResults");
    if (!$count || !$results) return null;
    const LABEL = { book: "Books", article: "Articles", podcast: "Podcasts", video: "Videos" };
    const videoCard = (v) => {
      const href = safeUrl(v.url);
      const img = safeUrl(v.img);
      if (!href) return "";
      return `<li class="fr-res-card"><a class="fr-res-cardlink" href="${esc(href)}" target="_blank" rel="noopener">`
        + `<span class="fr-res-img">${img ? `<img class="fr-res-photo" src="${esc(img)}" width="600" height="400" alt="" loading="lazy" decoding="async">` : '<span class="fr-res-ph" aria-hidden="true">Video</span>'}</span>`
        + `<span class="fr-res-ctitle">${esc(v.t)}</span><span class="fr-res-cmeta">${esc([v.a, v.d ? niceMonth(v.d) : ""].filter(Boolean).join(" · "))}</span>`
        + '<span class="fr-res-sr"> (opens in a new tab)</span></a></li>';
    };
    function start() {
      $count.textContent = "Loading…";
      const path = "/assets/data/faith-received/featured.json";
      const featured = MA.featured().then((items) => (items ? { items } : fetch(window.moDataUrl ? window.moDataUrl(path) : path, { credentials: "omit" }).then((r) => (r.ok ? r.json() : null)))).catch(() => null);
      Promise.all([featured, MA.load(), MA.podcasts ? MA.podcasts.load() : null, loadEditions()]).then(([f, a, p, ed]) => {
        if (!f || !Array.isArray(f.items)) {
          $count.innerHTML = 'Featured did not load. <button type="button" class="fr-res-link" data-retry>Try again</button>';
          const retry = $count.querySelector("[data-retry]");
          if (retry) retry.addEventListener("click", start);
          return;
        }
        const find = {
          book: (x) => (ed ? ed.books.find((b) => b.id === x.id) : null),
          article: (x) => (a ? MA.all().find((e) => e.id === x.id) : null),
          podcast: (x) => (p ? MA.podcasts.all().find((e) => e.id === x.id) : null),
          video: (x) => x,
        };
        const groups = new Map();
        for (const x of f.items) {
          const hit = Object.hasOwn(find, x.type) && find[x.type](x);
          if (!hit) continue;
          if (!groups.has(x.type)) groups.set(x.type, []);
          groups.get(x.type).push(hit);
        }
        let total = 0;
        const html = [...groups].map(([type, items]) => {
          total += items.length;
          const list = type === "book" ? `<ul class="fr-ed-list fr-ft-books">${items.map((b) => by.editions.cardOf(b, ed)).join("")}</ul>`
            : `<ul class="fr-res-grid">${items.map((x) => (type === "video" ? videoCard(x) : by[type === "article" ? "articles" : "podcasts"].cardOf(x))).join("")}</ul>`;
          return `<section class="fr-res-section" aria-labelledby="ft-g-${type}"><h3 class="fr-res-h" id="ft-g-${type}">${LABEL[type]}</h3>${list}</section>`;
        }).join("");
        $results.innerHTML = html;
        $count.textContent = plural(total, "pick", "picks");
        if (!ed || !a || (MA.podcasts && !p)) {
          $count.innerHTML = `${esc(plural(total, "pick", "picks"))}. Some picks did not load. <button type="button" class="fr-res-link" data-retry>Try again</button>`;
          const retry = $count.querySelector("[data-retry]");
          if (retry) retry.addEventListener("click", start);
        }
      });
    }
    return { read() {}, write() {}, start, paintControls() {} };
  }

  const panels = Object.values(PANELS).map(createPanel).concat([createEditionsPanel()]).filter(Boolean);
  const byKey = Object.fromEntries(panels.map((x) => [x.key, x]));
  const featuredPanel = byKey.articles && byKey.podcasts && byKey.editions ? createFeaturedPanel(byKey) : null;
  if (featuredPanel) panels.push(featuredPanel);
  else ["res-tab-featured", "res-panel-featured"].forEach((id) => { const n = $(id); if (n) n.remove(); });

  // Each tab but Featured carries how many it holds, set faint beside the label (Ian, 2026-12-07). 2027 design only.
  function tabCount(key, n) {
    const tab = root.querySelector(`[data-res-tabs] [data-k="${key}"]`);
    if (!tab || !Number.isFinite(n)) return;
    let el = tab.querySelector(".fr-res-tabn");
    if (!el) { el = document.createElement("span"); el.className = "fr-res-tabn"; tab.append(" ", el); }
    el.textContent = n.toLocaleString("en-US");
  }
  if (flip()) {
    MA.load().then((d) => { if (d) tabCount("articles", MA.all().length); });
    if (MA.podcasts) MA.podcasts.load().then((d) => { if (d) tabCount("podcasts", MA.podcasts.all().length); });
    loadEditions().then((d) => { if (d) tabCount("editions", d.books.length); });
  }

  function readUrl() {
    const p = new URLSearchParams(window.location.search);
    panels.forEach((x) => x.read(p));
    activate(window.location.hash.replace(/^#/, ""), false);
  }
  function writeUrl() {
    const p = new URLSearchParams();
    panels.forEach((x) => x.write(p));
    const active = tabs().find((t) => t.getAttribute("aria-selected") === "true");
    const qs = p.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}#${active ? active.dataset.k : "articles"}`;
    try { window.history.replaceState(null, "", url); } catch (e) { /* a sandboxed frame; the page still works */ }
  }

  root.querySelector("[data-res-tabs]").addEventListener("click", (e) => {
    const t = e.target.closest("[role=tab]");
    if (t) { activate(t.dataset.k, false); writeUrl(); }
  });
  root.querySelector("[data-res-tabs]").addEventListener("keydown", (e) => {
    const list = tabs();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowRight: (i + 1) % list.length, ArrowLeft: (i + list.length - 1) % list.length, Home: 0, End: list.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    activate(list[to].dataset.k, true);
    writeUrl();
  });
  window.addEventListener("hashchange", () => activate(window.location.hash.replace(/^#/, ""), false));

  readUrl();
  panels.forEach((x) => { x.paintControls(); x.start(); });
})();
