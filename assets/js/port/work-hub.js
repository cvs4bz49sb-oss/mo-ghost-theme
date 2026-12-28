/* One work, one set of sections (owner 2026-10-06: "there should be coherence on what's in the research rail and the
 * work desk"; "the work thing should have it all").
 *
 * The work page (author/#w/<slug>) shows every section of a work under one tab strip; the reader's Research rail shows
 * the same sections, in the same order and under the same names, as folds that end in a link to that tab. This file
 * holds what both share: the section list, the guide renderers fed by v1/enrich/works/<slug>.json (machine-written
 * library notes, every page reference checked against the work), and the links between the two places.
 *
 * Routes are configurable (FRWorkHub.config) so the Vercel research shell can use the same file with its own paths.
 */
(function (root) {
  "use strict";

  const SECTIONS = [
    { id: "overview", label: "Overview" },
    { id: "argument", label: "The argument" },
    { id: "sections", label: "Sections" },
    { id: "index", label: "Index" },
    { id: "terms", label: "Terms defined" },
    { id: "questions", label: "Questions asked" },
    { id: "quotes", label: "Quotations" },
    { id: "citedby", label: "Later readers" },
    { id: "scripture", label: "Scripture" },
    { id: "topics", label: "Topics" },
    { id: "positions", label: "Positions" },
    { id: "sources", label: "Sources cited" },
    { id: "names", label: "Names" },
    { id: "historical", label: "Historical subject index" },
  ];
  const GUIDE = ["overview", "argument", "sections", "index", "quotes"];
  const label = (id) => (SECTIONS.find((s) => s.id === id) || { label: id }).label;
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const cfg = {
    base: () => root.__FR_BLOB_BASE__ || "https://mo-tfr-library.mo-podcast-feed.workers.dev",
    deskHref: (slug, id) => `/the-faith-received/author/#w/${encodeURIComponent(slug)}${id && id !== "overview" ? "/" + id : ""}`,
    readerHref: (slug, page) => `/the-faith-received/read/?w=${encodeURIComponent(slug)}${page != null && page !== "" ? `#b${encodeURIComponent(page)}-0` : ""}`,
    setIndexHref: (id) => `/the-faith-received/set-index/?set=${encodeURIComponent(id)}`,
    bibleHref: (book, chapter) => `/the-faith-received/bible/#b/${encodeURIComponent(book)}${chapter ? `/${encodeURIComponent(chapter)}` : ""}`,
  };
  function config(over) { Object.assign(cfg, over || {}); }

  /* THE COUNCILS ARE CITED BY THE COLUMN (2026-12-26): Mansi's claims, notes and indexes name the printed column, his contents the page of
   * the scan (meta.cols, FRColumns in the reader). A contents page is handed on with a leading zero, which says so; the unit is named
   * by the work, as Migne's is. */
  const MANSI = /^mansi-sacrorum-conciliorum-collectio-(?!(?:27|28|29|30|31|32)$)/;
  const unitOf = (slug) => (/^(?:pld|pg)-/.test(String(slug || "")) || MANSI.test(String(slug || "")) ? "col." : "p.");
  const placeOf = (slug, p) => `${/^0/.test(String(p)) ? "p." : unitOf(slug)} ${String(p).replace(/^0+(?=\d)/, "")}`;
  let unit = "p.";      // of the work being drawn (render)
  const tableOf = (cols) => { const make = root.frColumnTable || (root.FRPageWindow && root.FRPageWindow.columnTable); return cols && make ? make(cols) : null; };

  const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const cache = new Map();
  // The guide and, when it has section notes, the work's own contents (the notes are keyed by contents entry).
  function guide(slug) {
    if (!cache.has(slug)) {
      cache.set(slug, (async () => {
        const base = cfg.base();
        const [g, all] = await Promise.all([getJSON(`${base}/v1/enrich/works/${encodeURIComponent(slug)}.json`), fullIndex(slug)]);
        let d = g;
        // EVERY WORK HAS ITS WHOLE INDEX (2026-10-20, owner: "why … 9k vs 16k?", then "i need everything to have all types of
        // indexes"): the guide files (9,075 works) carry a subject index; the whole index (v1/enrich/index, every work in the
        // catalogue) carries all five parts. A work without a guide, or a guide without an index, takes its subjects from there;
        // every work takes the other four parts from there.
        if (!(d && Array.isArray(d.index) && d.index.length) && all && Array.isArray(all.subjects) && all.subjects.length) d = Object.assign({}, d || {}, { index: all.subjects });
        if (all) d = Object.assign({}, d || {}, { full: all });
        if (!d) return null;
        const meta = (d.sections && Object.keys(d.sections).length) || MANSI.test(slug) ? await getJSON(`${base}/v1/works/${encodeURIComponent(slug)}/meta.json`) : null;
        return Object.assign({}, d, { structure: (meta && meta.structure) || null, cols: (meta && meta.cols) || null, unit: MANSI.test(slug) ? "col." : "p." });
      })());
    }
    return cache.get(slug);
  }

  // What each guide section holds, so a strip or a rail shows only the sections a work has.
  function counts(d) {
    if (!d) return {};
    const secs = sectionRows(d).length;
    return {
      overview: ((d.about && (d.about.blurb || d.about.summary)) || (d.start && d.start.length)) ? 1 : 0,
      argument: (d.argument && Array.isArray(d.argument.map) && d.argument.map.length) || 0,
      sections: secs,
      index: d.full ? Math.max(1, PARTS.reduce((n, [k]) => n + partList(d, k).length, 0)) : (Array.isArray(d.index) && d.index.length) || 0,
      quotes: (Array.isArray(d.quotes) && d.quotes.length) || 0,
    };
  }

  // A page reference: a button the host wires (the rail turns the page in place; the work page opens a preview).
  const page = (p, text) => `<button type="button" class="wh-page" data-page="${esc(p)}"${text != null && String(text) === String(p) ? ` aria-label="${unit === "col." ? "Column" : "Page"} ${esc(p)}"` : ""}>${esc(text || `${unit} ${p}`)}</button>`;
  const pagesOf = (refs, max) => {
    const ps = (refs || []).slice(0, max || 8);
    return ps.length ? `<span class="wh-pp">${unit === "col." ? (ps.length > 1 ? "cols." : "col.") : ps.length > 1 ? "pp." : "p."} ${ps.map((r) => page(r.p != null ? r.p : r, String(r.p != null ? r.p : r))).join(", ")}</span>` : "";
  };

  // A contents title without the printed Latin echo after " — " when that half is in capitals ("Objection XIII. —
  // OBIECTUM XIII."); a title whose second half is ordinary words keeps it.
  function cleanTitle(t) {
    const s = String(t || "").trim(), i = s.indexOf(" — ");
    if (i < 1) return s;
    const tail = s.slice(i + 3), letters = tail.replace(/[^A-Za-zÀ-ÿ]/g, "");
    return letters.length >= 3 && letters === letters.toUpperCase() ? s.slice(0, i).replace(/[.,;:]\s*$/, "") : s;
  }

  // The contents entry a page falls under ("p. 20 · Prefatory Address"), when the work's contents came with the guide.
  function where(d, p) {
    if (!Array.isArray(d.structure)) return "";
    const table = tableOf(d.cols), n = table ? table.page(p) : Number(String(p).replace(/^0+(?=\d)/, ""));
    let hit = null;
    for (const e of d.structure) {
      const q = e && Number(String(e.page).replace(/^0+(?=\d)/, ""));
      if (!Number.isFinite(q) || q > n) continue;
      if (!hit || q >= hit.q) hit = { q, t: e.title };
    }
    return hit && hit.t ? cleanTitle(hit.t) : "";
  }

  function overview(d, opt) {
    const a = d.about || {};
    const facts = [a.genre, a.date, a.place].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
    const start = (d.start || []).map((s, i) => {
      const at = where(d, s.page);
      return `<li><span class="wh-n">${i + 1}</span><div>${page(s.page, at ? `${unit} ${s.page} · ${at}` : `${unit} ${s.page}`)}<p>${esc(s.why)}</p></div></li>`;
    }).join("");
    const blurb = a.blurb || a.summary || "";
    const clamp = opt && opt.compact && blurb.length > 320;
    return `<div class="wh-ov"><div>${blurb ? `<p class="wh-blurb${clamp ? " wh-clamp" : ""}">${esc(blurb)}</p>${clamp ? '<button type="button" class="wh-more" aria-expanded="false">Read the whole summary</button>' : ""}` : ""}${facts ? `<p class="wh-facts">${facts}</p>` : ""}</div>
      ${start ? `<div><h3 class="wh-h">Where to start</h3><ol class="wh-start">${start}</ol></div>` : ""}</div>`;
  }

  function argument(d, opt) {
    const arg = d.argument || {};
    const list = (arg.map || []).slice(0, opt && opt.compact ? 4 : 99);
    const theses = list.map((t, i) => {
      const obj = (t.objections || []).map((o) => `<li><p><em>Objection.</em> ${esc(o.objection)}</p>${o.answer ? `<p><em>Answer.</em> ${esc(o.answer)}</p>` : ""}${pagesOf(o.refs)}</li>`).join("");
      return `<li><details${i === 0 && !(opt && opt.compact) ? " open" : ""}><summary><span class="wh-n">${i + 1}</span>${esc(t.thesis)}</summary>
        <div class="wh-body">${pagesOf(t.refs)}
        ${t.argued ? `<p><em>How it is argued.</em> ${esc(t.argued)}</p>${pagesOf(t.argued_refs)}` : ""}
        ${obj ? `<ul class="wh-objections">${obj}</ul>` : ""}
        ${t.distinctions ? `<p><em>Distinctions.</em> ${esc(t.distinctions)}</p>` : ""}</div></details></li>`;
    }).join("");
    return `${arg.summary ? `<p class="wh-blurb">${esc(arg.summary)}</p>` : ""}<ol class="wh-theses">${theses}</ol>`;
  }

  function sectionRows(d) {
    const out = [];
    // the contents table from meta.json, else the outline read from the work's TEI headings (merge_sections_tei.py, 2026-10-21)
    const struct = Array.isArray(d.structure) ? d.structure : (Array.isArray(d.outline) ? d.outline : null);
    if (!d.sections || !struct) return out;
    struct.forEach((e, i) => {
      const note = d.sections[String(i)];
      if (!note || !e || e.page == null) return;
      const depth = Number(e.depth) || 1;
      if (depth > 2) return;
      out.push({ page: d.cols ? `0${Number(e.page)}` : e.page, title: cleanTitle(e.title) || `p. ${e.page}`, depth, note });
    });
    return out;
  }
  function sections(d, opt) {
    const rows = sectionRows(d).slice(0, opt && opt.compact ? 40 : 400);
    // a long contents gets the index's find box (titles and notes)
    const find = rows.length > 20 ? `<label class="wh-filter">Find a section <input type="search" placeholder="A word in a title or a note" autocomplete="off"></label>` : "";
    return `${find}<ul class="wh-sections">${rows.map((r) => `<li class="wh-d${r.depth}" data-k="${esc(`${r.title} ${r.note}`.toLowerCase())}">${page(r.page, r.title)}<p>${esc(r.note)}</p></li>`).join("")}</ul>${find ? '<p class="wh-none" hidden>No section matches.</p>' : ""}`;
  }

  // The subject index: a filter box, the headings in a column grid, their pages behind each.
  function subjects(list) {
    const rows = (list || []).map((e) => {
      const head = e.sub ? `${e.heading}, ${e.sub}` : e.heading;
      return `<li data-k="${esc(String(head).toLowerCase())}"><span class="wh-ih">${esc(head)}</span><span class="wh-ipp">${(e.pages || []).slice(0, 12).map((p) => page(p, String(p))).join(" ")}</span></li>`;
    }).join("");
    return `<label class="wh-filter">Find a subject <input type="search" placeholder="A subject" autocomplete="off"></label><ul class="wh-index">${rows}</ul>
      <p class="wh-none" hidden>No subject matches.</p>`;
  }
  // THE INDEX IN FIVE PARTS (2026-10-20, owner: "i need everything to have all types of indexes"): subjects, the persons the work
  // names or cites, its Scripture in the order of the Bible, the terms it defines, the questions it asks. Every work shows all
  // five; a part the work has nothing for says so.
  const PARTS = [["subjects", "Subjects"], ["persons", "Persons"], ["scripture", "Scripture"], ["terms", "Terms"], ["questions", "Questions"]];
  const NONE = { subjects: "No subjects are indexed for this work yet.", persons: "This work names no person or author.", scripture: "This work cites no Scripture.",
    terms: "This work defines no terms.", questions: "This work poses no questions." };
  function partList(d, k) {
    if (k === "subjects") return (Array.isArray(d.index) && d.index.length ? d.index : (d.full && d.full.subjects)) || [];
    return (d.full && Array.isArray(d.full[k]) && d.full[k]) || [];
  }
  const pagesRow = (ps) => `<span class="wh-ipp">${(ps || []).slice(0, 12).map((p) => page(p, String(p))).join(" ")}${(ps || []).length > 12 ? ` <span class="wh-k">+${(ps.length - 12).toLocaleString()}</span>` : ""}</span>`;
  // A part is drawn the first time it is shown, its first rows only, and its find box searches the whole part (2026-10-20, rail
  // critique: the rail built some 5,100 page buttons for an Index nobody had opened).
  const IX = new Map();
  let ixSeq = 0;
  const STEP = 150;
  const IXNOTE = "Made by machine from each page of the work.";
  const FIND = {
    subjects: ["Find a subject", "A subject", "No subject matches."],
    persons: ["Find a person", "A name", "No person matches."],
    scripture: ["Find a passage", "A book, a chapter", "No passage matches."],
    terms: ["Find a term", "A term, in the work's language or English", "No term matches."],
    questions: ["Find a question", "A word in the question", "No question matches."],
  };
  const keyOf = (k, e) => String(k === "subjects" ? (e.sub ? `${e.heading}, ${e.sub}` : e.heading) : k === "persons" ? e.name : k === "scripture" ? e.ref : k === "terms" ? e.term : e.q).toLowerCase();
  const ROW = {
    subjects: (e) => `<span class="wh-ih">${esc(e.sub ? `${e.heading}, ${e.sub}` : e.heading)}</span>${pagesRow(e.pages)}`,
    persons: (e) => `<span class="wh-ih">${esc(e.name)}</span>${pagesRow(e.pages)}`,
    scripture: (e) => `<a class="wh-ih" href="${esc(cfg.bibleHref(e.b, e.c))}">${esc(e.ref)}</a>${pagesRow(e.pages)}`,
    terms: (e) => `<span class="wh-ih">${esc(e.term)}</span>${pagesRow(e.pages)}`,
    questions: (e) => `<span class="wh-ih">${esc(e.q)}</span><span class="wh-ipp">${page(e.page, `${unit} ${e.page}`)}</span>`,
  };
  const ixRows = (k, list) => list.map((e) => `<li>${ROW[k](e)}</li>`).join("");
  function partHTML(k, list) {
    if (!list.length) return `<p class="wh-nonek">${esc(NONE[k])}</p>`;
    const [find, hint, none] = FIND[k];
    return `<label class="wh-filter">${find} <input type="search" placeholder="${esc(hint)}" autocomplete="off"></label><ul class="wh-index">${ixRows(k, list.slice(0, STEP))}</ul><p class="wh-none" hidden>${none}</p>${list.length > STEP ? `<button type="button" class="wh-ixmore">Show all ${list.length.toLocaleString()}</button>` : ""}`;
  }
  function index(d, opt) {
    if (!d.full) return subjects(d.index);
    const lists = Object.fromEntries(PARTS.map(([k]) => [k, partList(d, k)]));
    lists.unit = unit;
    // ONE PART BY ITSELF (2026-10-21, owner: "Subject Index, Scripture Index, Topic Index (index explicit)"): the Research rail names
    // each index as a fold of its own; the tab strip and the note are the work page's
    if (opt && opt.part && lists[opt.part]) {
      const id = `ix${++ixSeq}`;
      IX.set(id, lists);
      return `<div class="wh-part wh-part-only" data-part="${opt.part}" data-ix="${id}">${partHTML(opt.part, lists[opt.part])}</div>`;
    }
    // the part shown first: the one asked for when it has entries (the reader's Contents opens on Scripture), else the first that has any
    const first = (opt && opt.first && lists[opt.first] && lists[opt.first].length) ? opt.first : (PARTS.find(([k]) => lists[k].length) || PARTS[0])[0];
    const id = `ix${++ixSeq}`;
    IX.set(id, lists);
    return `<div class="wh-parts" role="tablist" aria-label="Parts of the index">${PARTS.map(([k, l]) =>
      `<button type="button" role="tab" data-part="${k}" aria-selected="${k === first}">${l}<small>${lists[k].length.toLocaleString()}</small></button>`).join("")}</div>`
      + PARTS.map(([k]) => `<div class="wh-part" data-part="${k}" data-ix="${id}" role="tabpanel"${k === first ? "" : " hidden"}>${k === first ? partHTML(k, lists[k]) : ""}</div>`).join("")
      + methodHtml(IXNOTE, "wh-ixnote");
  }
  // A part drawn again from its list: the rows holding every word in its find box, the first STEP unless all were asked for.
  function ixDraw(part, all) {
    const lists = IX.get(part.dataset.ix), k = part.dataset.part, list = lists && lists[k];
    if (!list || !list.length) return;
    unit = lists.unit;
    const box = part.querySelector(".wh-filter input");
    const words = (box ? box.value : "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hit = words.length ? list.filter((e) => { const s = keyOf(k, e); return words.every((w) => s.includes(w)); }) : list;
    const cut = all ? hit : hit.slice(0, STEP);
    part.querySelector(".wh-index").innerHTML = ixRows(k, cut);
    part.querySelector(".wh-none").hidden = hit.length > 0;
    let more = part.querySelector(".wh-ixmore");
    if (cut.length < hit.length) {
      if (!more) { more = document.createElement("button"); more.type = "button"; more.className = "wh-ixmore"; part.appendChild(more); }
      more.hidden = false;
      more.textContent = `Show all ${hit.length.toLocaleString()}`;
    } else if (more) more.hidden = true;
  }

  function quotes(d) {
    return `<ul class="wh-quotes">${(d.quotes || []).map((q) => `<li><blockquote>${esc(q.text)}</blockquote>${page(q.page)}</li>`).join("")}</ul>`;
  }

  // THE BACK-OF-BOOK INDEX, WHOLE (2026-10-20, owner: "Subjects, persons, Scripture, terms and questions"): v1/enrich/index/<slug>.json
  // (runs/minimax_1019/indices/build_full.py). Subjects fill the Subject index above; persons and Scripture are the Names and Scripture
  // tabs the work page already has; the terms the work defines and the questions it asks are new, each with its pages.
  const full = new Map();
  function fullIndex(slug) {
    if (!full.has(slug)) full.set(slug, getJSON(`${cfg.base()}/v1/enrich/index/${encodeURIComponent(slug)}.json`));
    return full.get(slug);
  }
  function terms(d) {
    const rows = (d.terms || []).map((e) => `<li data-k="${esc(String(e.term).toLowerCase())}"><span class="wh-ih">${esc(e.term)}</span><span class="wh-ipp">${(e.pages || []).slice(0, 12).map((p) => page(p, String(p))).join(" ")}</span></li>`).join("");
    return `<label class="wh-filter">Find a term <input type="search" placeholder="A term, in the work's language or English" autocomplete="off"></label><ul class="wh-index">${rows}</ul><p class="wh-none" hidden>No term matches.</p>`;
  }
  function questions(d) {
    const rows = (d.questions || []).map((e) => `<li data-k="${esc(String(e.q).toLowerCase())}"><span class="wh-ih">${esc(e.q)}</span><span class="wh-ipp">${page(e.page, `${unit} ${e.page}`)}</span></li>`).join("");
    return `<label class="wh-filter">Find a question <input type="search" placeholder="A word in the question" autocomplete="off"></label><ul class="wh-index">${rows}</ul><p class="wh-none" hidden>No question matches.</p>`;
  }
  const RENDER = { overview, argument, sections, index, quotes, terms, questions };

  // THE SET'S OWN INDEX (2026-10-20, owner: "plus combined indexes across sets such as WA and Migne"): v1/enrich/sets/<id>/
  // (runs/minimax_1019/indices/setindex.py). The Weimar Edition and Migne are known by the slug, the other sets by sets/by.json.
  const FAMILY = [["pld-", "pl", "Patrologia Latina"], ["pg-", "pg", "Patrologia Graeca"], ["luther-wa-", "luther-wa", "Weimar Edition"]];
  let byP = null;
  function setOf(slug) {
    const f = FAMILY.find(([p]) => String(slug).startsWith(p));
    if (f) return Promise.resolve({ id: f[1], label: `Index of the whole ${f[2]}` });
    if (!byP) byP = getJSON(`${cfg.base()}/v1/enrich/sets/by.json`);
    return byP.then((b) => { const x = b && b[slug]; return x ? { id: x[0], label: `Index of all ${x[1]} volumes of the set` } : null; });
  }

  // LATER READERS (owner 2026-10-06, proposal 2; called "Read later by" until the 2026-10-20 rail critique): the library's page-to-page citation links turned round — for each page of
  // this work, the later pages that cite it (v1/enrich/citedby/<slug>.json, built by tools/enrich/citedby.py from the same
  // links as "Cited on this page"; sure links only). Citing works are named from the catalogue.
  const later = new Map();
  function citedBy(slug) {
    if (!later.has(slug)) later.set(slug, getJSON(`${cfg.base()}/v1/enrich/citedby/${encodeURIComponent(slug)}.json`).then((d) => (d && d.n ? d : null)));
    return later.get(slug);
  }
  let catalogue = null;
  function names() {
    return catalogue || (catalogue = getJSON(`${cfg.base()}/v1/works-index.json`).then((d) => {
      const m = {};
      ((d && d.works) || []).forEach((w) => { m[w.slug] = w; });
      return m;
    }));
  }
  const citerName = (cat, slug) => {
    const w = cat[slug] || {};
    return { author: w.author_en || w.author || "", title: w.title_en || w.title || slug };
  };
  const num = (p) => Number(String(p).replace(/^0+(?=\d)/, "")) || 0;
  // One citing page: who, which work, which page; on the work page a preview of that page opens under it.
  function citerRow(cat, r, opt) {
    const c = citerName(cat, r.w);
    const where = `${c.author ? `${esc(c.author)}, ` : ""}<em>${esc(c.title)}</em>, ${esc(placeOf(r.w, r.p))}`;
    return `<li><a href="${esc(cfg.readerHref(r.w, r.p))}"${opt && opt.newTab ? ' target="_blank" rel="noopener"' : ""}>${where}</a>${r.k > 1 ? ` <span class="wh-k">${r.k}×</span>` : ""}${r.loc ? `<span class="wh-loc">${esc(r.loc)}</span>` : ""}${opt && opt.preview ? ` <button type="button" class="wh-page wh-pv" data-w="${esc(r.w)}" data-page="${esc(r.p)}">Preview</button>` : ""}</li>`;
  }
  // The work's cited pages, most cited first: one row a page; its later citations open in place (drawn when opened).
  function mountLater(host, d, cat, opt) {
    const compact = opt && opt.compact, unit = (opt && opt.unit) || "p.";
    const groups = Object.entries(d.pages || {}).map(([p, rs]) => ({ p, rs, k: rs.map((r) => { const c = citerName(cat, r.w); return `${c.author} ${c.title}`; }).join(" | ").toLowerCase() }))
      .sort((a, b) => b.rs.length - a.rs.length || num(a.p) - num(b.p));
    const STEP = compact ? 6 : 30;
    let shown = STEP, q = "";
    host.innerHTML = `${compact ? "" : `<p class="wh-blurb">Pages of this work cited ${Number(d.n).toLocaleString()} times by ${Number(d.works).toLocaleString()} later works in the library. Open a page to see who cites it.</p>
        <label class="wh-filter wh-lfilter">Find a later writer <input type="search" placeholder="A name or a title" autocomplete="off"></label>`}
      <ol class="wh-later"></ol><p class="wh-none" hidden>No later writer matches.</p>
      <button type="button" class="wh-more wh-later-more" hidden></button>`;
    const list = host.querySelector(".wh-later"), none = host.querySelector(".wh-none"), more = host.querySelector(".wh-later-more");
    function draw() {
      const words = q.split(/\s+/).filter(Boolean);
      const hit = groups.filter((g) => words.every((w) => g.k.includes(w)));
      const cut = hit.slice(0, shown);
      list.innerHTML = cut.map((g) => `<li data-p="${esc(g.p)}"><details${q && cut.length <= 3 ? " open" : ""}><summary><span class="wh-lp">${unit} ${esc(g.p)}</span><span class="wh-lc">${g.rs.length.toLocaleString()} later ${g.rs.length === 1 ? "citation" : "citations"}</span></summary><div class="wh-lbody"></div></details></li>`).join("");
      none.hidden = hit.length > 0;
      more.hidden = cut.length >= hit.length;
      more.textContent = `Show more pages (${(hit.length - cut.length).toLocaleString()} more)`;
      list.querySelectorAll("details[open]").forEach(fill);
    }
    function fill(det) {
      const body = det.querySelector(".wh-lbody");
      if (body.dataset.done) return;
      body.dataset.done = "1";
      const g = groups.find((x) => x.p === det.parentElement.dataset.p);
      const words = q.split(/\s+/).filter(Boolean);
      const rs = words.length ? g.rs.filter((r) => { const c = citerName(cat, r.w); const k = `${c.author} ${c.title}`.toLowerCase(); return words.every((w) => k.includes(w)); }) : g.rs;
      body.innerHTML = `${compact ? "" : `<p class="wh-lopen"><button type="button" class="wh-page" data-page="${esc(g.p)}">Read ${unit} ${esc(g.p)} of this work</button></p>`}
        <ul class="wh-citers">${rs.slice(0, 200).map((r) => citerRow(cat, r, { preview: !compact, newTab: compact })).join("")}</ul>${rs.length > 200 ? `<p class="wh-none">and ${(rs.length - 200).toLocaleString()} more.</p>` : ""}`;
    }
    list.addEventListener("toggle", (e) => { if (e.target.open) fill(e.target); }, true);
    more.addEventListener("click", () => { shown += STEP * 3; draw(); });
    const box = host.querySelector(".wh-lfilter input");
    if (box) box.addEventListener("input", () => { q = box.value.trim().toLowerCase(); shown = STEP; draw(); });
    draw();
  }
  function render(id, d, opt) { unit = (d && d.unit) || "p."; return RENDER[id] ? RENDER[id](d, opt || {}) : ""; }

  // Filters and page buttons inside a rendered block; onPage(page) decides what a page reference does.
  function wire(host, onPage) {
    host.addEventListener("click", (e) => {
      const part = e.target.closest(".wh-parts [data-part]");
      if (part && host.contains(part)) {
        const box = part.closest(".wh-parts").parentElement;
        box.querySelectorAll(":scope > .wh-parts [data-part]").forEach((b) => b.setAttribute("aria-selected", String(b === part)));
        box.querySelectorAll(":scope > .wh-part").forEach((x) => {
          x.hidden = x.dataset.part !== part.dataset.part;
          const lists = !x.hidden && !x.childElementCount && IX.get(x.dataset.ix);
          if (lists) { unit = lists.unit; x.innerHTML = partHTML(x.dataset.part, lists[x.dataset.part] || []); }
        });
        return;
      }
      const all = e.target.closest(".wh-part .wh-ixmore");
      if (all && host.contains(all)) { ixDraw(all.closest(".wh-part"), true); return; }
      const more = e.target.closest(".wh-more");
      if (more && host.contains(more)) {
        const p = more.previousElementSibling, open = more.getAttribute("aria-expanded") !== "true";
        if (p) p.classList.toggle("wh-clamp", !open);
        more.setAttribute("aria-expanded", String(open));
        more.textContent = open ? "Show less" : "Read the whole summary";
        return;
      }
      const b = e.target.closest(".wh-page");
      if (!b || !host.contains(b)) return;
      e.preventDefault();
      onPage(b.dataset.page, b);
    });
    host.addEventListener("input", (e) => {
      const box = e.target.closest(".wh-filter input");
      if (!box || box.closest(".wh-lfilter")) return;   // "Later readers" filters its own list
      const ix = box.closest(".wh-part[data-ix]");
      if (ix) { ixDraw(ix, false); return; }
      const scope = box.closest(".wh-part, .wh-panel, .wh-fold, details") || host;
      const q = box.value.trim().toLowerCase();
      let shown = 0;
      scope.querySelectorAll(".wh-index li, .wh-sections li").forEach((li) => { const on = !q || li.dataset.k.includes(q); li.hidden = !on; if (on) shown++; });
      const none = scope.querySelector(".wh-none");
      if (none) none.hidden = shown > 0;
    });
  }

  const NOTE = "Library notes are machine-written from this work's own pages; every page reference was checked against the text.";
  // How a note was made sits in the closed Methodology dropdown (tfr-method.js, Ian 2026-10-20); a plain line where that script
  // is not loaded.
  const methodHtml = (text, cls) => (root.TFRMethod ? root.TFRMethod.html(`<p>${esc(text)}</p>`) : `<p class="wh-note${cls ? ` ${cls}` : ""}">${esc(text)}</p>`);
  const noteHtml = () => methodHtml(NOTE);

  // A page reference on the work page opens the page window right under its line (page-window.js); a second click
  // closes it. Without the page window it opens the reader at that page.
  function inlinePage(slug, page, btn) {
    const row = btn.closest("li, p, .wh-panel") || btn.parentElement;
    let box = row.querySelector(":scope > .wh-pw");
    if (box) { box.remove(); btn.setAttribute("aria-expanded", "false"); return; }
    if (!root.FRPageWindow) { location.assign(cfg.readerHref(slug, page)); return; }
    box = document.createElement("div");
    box.className = "wh-pw peekwrap on";
    box.innerHTML = `<div><div class="peekhead"><strong>${esc(placeOf(slug, page))}</strong><a href="${esc(cfg.readerHref(slug, page))}">Open in the reader ↗</a><button type="button" data-close-preview>Close</button></div><div class="peekbody"><p class="pw-wait" role="status">Loading the page…</p></div></div>`;
    row.appendChild(box);
    if (/^0/.test(String(page)) && root.FRPageWindow.say) root.FRPageWindow.say(slug, page).then((s) => { if (s) box.querySelector(".peekhead strong").textContent = s; });
    btn.setAttribute("aria-expanded", "true");
    box.querySelector("[data-close-preview]").onclick = () => { box.remove(); btn.setAttribute("aria-expanded", "false"); btn.focus(); };
    // a quotation's own words are marked on its page
    const hl = (btn.closest("li") && btn.closest("li").querySelector("blockquote") || {}).textContent || "";
    root.FRPageWindow.fill(box.querySelector(".peekbody"), { slug, page, hl }).then((ok) => {
      if (!ok) box.querySelector(".peekbody").innerHTML = `<p class="pw-wait"><a href="${esc(cfg.readerHref(slug, page))}">Open ${esc(placeOf(slug, page))} in the reader</a></p>`;
    });
  }

  // THE WORK DESK: the tab strip and its panels. The host page renders the panels it already has (Scripture, topics,
  // sources, the historical index); this adds the guide's panels, mounts positions and names on first view, and keeps
  // the address (#w/<slug>/<tab>) in step without re-running the page.
  let DESK = null;
  function desk(seg, body, o) {
    if (!seg || !body || !o || !o.slug) return;
    const slug = o.slug, order = SECTIONS.map((s) => s.id), present = {}, num = {}, mounted = new Set();
    Object.entries(o.has || {}).forEach(([k, v]) => { if (v) present[k] = true; });
    if (o.sources && o.author) present.positions = true;
    if (o.sources) present.names = true;
    const panel = (id) => {
      let el = body.querySelector(`.wh-panel[data-sec="${id}"]`);
      if (!el) {
        el = document.createElement("section"); el.className = "wh-panel"; el.dataset.sec = id; el.setAttribute("role", "tabpanel"); el.hidden = true;
        const after = order.slice(order.indexOf(id) + 1).map((x) => body.querySelector(`.wh-panel[data-sec="${x}"]`)).find(Boolean);
        body.insertBefore(el, after || null);
      }
      el.id = `wkp-${id}`;
      return el;
    };
    let active = null;
    // the set's index, linked from the work's own index panels
    const setP = setOf(slug);
    const addSet = (id) => setP.then((s) => {
      const el = s && body.querySelector(`.wh-panel[data-sec="${id}"]`);
      if (!el || el.querySelector(".wh-setlink")) return;
      const p = document.createElement("p"); p.className = "wh-setlink";
      p.innerHTML = `<a href="${esc(cfg.setIndexHref(s.id))}">${esc(s.label)}</a>`;
      const h = el.querySelector("h2.sect");
      if (h) h.after(p); else el.prepend(p);
    });
    function strip() {
      seg.innerHTML = order.filter((id) => present[id]).map((id) =>
        `<button type="button" role="tab" id="wkt-${id}" data-sec="${id}" aria-controls="wkp-${id}" aria-selected="${id === active}" tabindex="${id === active ? 0 : -1}"${id === active ? ' class="on"' : ""}>${esc(label(id))}${num[id] > 1 ? ` · ${Number(num[id]).toLocaleString()}` : ""}</button>`).join("");
    }
    // The selected tab, marked in place: re-drawing the strip on every switch would drop the focus a click gave the tab.
    function mark() {
      seg.querySelectorAll('[role="tab"]').forEach((b) => {
        const on = b.dataset.sec === active;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        b.classList.toggle("on", on);
      });
    }
    function show(id, write) {
      if (!present[id]) id = order.find((x) => present[x]);
      if (!id) { seg.hidden = true; return; }
      active = id;
      // positions and names are mounted the first time they are opened, BEFORE the panels are shown or hidden, so the
      // new panel is the one shown
      if (id === "citedby" && !mounted.has(id)) {
        mounted.add(id);
        const host = panel(id);
        host.innerHTML = `<h2 class="sect">${esc(label(id))}</h2><div class="wh-ref"><p class="pw-wait" role="status">Loading…</p></div>`;
        Promise.all([citedBy(slug), names()]).then(([d, cat]) => { if (d) mountLater(host.querySelector(".wh-ref"), d, cat || {}, { unit: MANSI.test(slug) ? "col." : "p." }); });
      }
      if ((id === "positions" || id === "names") && !mounted.has(id) && o.sources) {
        mounted.add(id);
        const host = panel(id);
        host.innerHTML = `<h2 class="sect">${esc(label(id))}</h2><div class="wh-ref"></div>`;
        o.sources.mount(host.querySelector(".wh-ref"), { slug, author: o.author, blob: o.blob, only: [id], open: true, desk: true });
      }
      body.querySelectorAll(".wh-panel").forEach((p) => { p.hidden = p.dataset.sec !== id; p.id = `wkp-${p.dataset.sec}`; p.setAttribute("aria-labelledby", `wkt-${p.dataset.sec}`); });
      if (seg.querySelectorAll('[role="tab"]').length === order.filter((x) => present[x]).length) mark(); else strip();
      if (write) history.replaceState(null, "", `${location.pathname}${location.search}#w/${encodeURIComponent(slug)}${id === order.find((x) => present[x]) ? "" : "/" + id}`);
    }
    // The strip sticks under whatever the site keeps at the top (Mere Orthodoxy's header shows and hides on scroll with the
    // Faith Received bar below it; the library's own site keeps header.site), measured as the reader scrolls.
    const bars = [...document.querySelectorAll("header.site-header, nav.tfr-rail, header.site")];
    let raf = 0;
    const stick = () => {
      raf = 0;
      let b = 0;
      for (const el of bars) {
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if ((cs.position === "fixed" || cs.position === "sticky") && r.bottom > 0 && r.top <= b + 1) b = Math.max(b, r.bottom);
      }
      seg.style.top = `${Math.round(b)}px`;
    };
    if (DESK && DESK.onScroll) removeEventListener("scroll", DESK.onScroll);
    const onScroll = bars.length ? () => { if (!raf) raf = requestAnimationFrame(stick); } : null;
    if (onScroll) { stick(); addEventListener("scroll", onScroll, { passive: true }); }
    seg.addEventListener("click", (e) => {
      const b = e.target.closest('[role="tab"][data-sec]');
      if (!b) return;
      show(b.dataset.sec, true);
      const on = seg.querySelector(`[data-sec="${b.dataset.sec}"]`);
      if (on) {
        // the chosen tab in view along the strip (a phone scrolls it sideways)
        const r = on.getBoundingClientRect(), sr = seg.getBoundingClientRect();
        if (r.left < sr.left || r.right > sr.right) seg.scrollLeft += r.left - sr.left - 16;
      }
      // a new section starts at its top when the strip is already stuck above a long one
      const top = body.getBoundingClientRect().top, under = seg.getBoundingClientRect().bottom;
      if (top < under) window.scrollBy(0, top - under - 8);
    });
    wire(body, (page, btn) => inlinePage(btn.dataset.w || slug, page, btn));
    DESK = { slug, show, seg, onScroll };
    // the terms and the questions are parts of the Index now: an address that asks for them opens the Index on that part
    const askedPart = ["terms", "questions"].includes(o.tab) ? o.tab : "";
    const want = askedPart ? "index" : (o.tab || "");
    show(present[want] ? want : order.find((x) => present[x]), false);
    citedBy(slug).then((d) => {
      if ((o.run && !o.run()) || !d || DESK.seg !== seg) return;
      present.citedby = true; num.citedby = d.n;
      panel("citedby");
      show(want === "citedby" ? "citedby" : active, false);
    });

    guide(slug).then((d) => {
      if ((o.run && !o.run()) || !d || DESK.seg !== seg) return;
      const c = counts(d);
      GUIDE.forEach((id) => {
        if (!c[id]) return;
        present[id] = true; num[id] = id === "overview" ? 0 : c[id];
        panel(id).innerHTML = `<h2 class="sect">${esc(label(id))}</h2>${render(id, d)}${id === "overview" ? noteHtml() : ""}`;
      });
      addSet("index");
      if (askedPart) { const b = panel("index").querySelector(`.wh-parts [data-part="${askedPart}"]`); if (b) b.click(); }
      body.parentElement?.querySelector(".wk-unmined")?.remove();
      // the guide leads unless the address asked for another tab
      show(want && present[want] ? want : order.find((x) => present[x]), false);
    });
  }
  function deskSwitch(slug, tab) {
    if (!DESK || DESK.slug !== slug || !document.body.contains(DESK.seg)) return false;
    // the terms and the questions are parts of the Index: open it on that part, as a fresh load does
    if (["terms", "questions"].includes(tab)) {
      DESK.show("index", false);
      const b = document.getElementById("wkp-index")?.querySelector(`.wh-parts [data-part="${tab}"]`); if (b) b.click();
      return true;
    }
    DESK.show(tab || SECTIONS[0].id, false);
    return true;
  }

  const parts = (d) => Object.fromEntries(PARTS.map(([k]) => [k, d ? partList(d, k) : []]));

  root.FRWorkHub = { SECTIONS, GUIDE, PARTS, partList, label, config, cfg, guide, counts, render, wire, esc, NOTE, noteHtml, desk, deskSwitch, inlinePage, citedBy, names, mountLater, citerRow, fullIndex, setOf, parts,
    deskHref: (slug, id) => cfg.deskHref(slug, id), readerHref: (slug, p) => cfg.readerHref(slug, p) };
})(typeof window === "undefined" ? globalThis : window);
