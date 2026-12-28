/* COMMENTARY AND RECEPTION BESIDE THE TEXT (2026-10-18; owner: "make reading the bible and looking at these landmark commentaries as
   seamless as logos"; 10-19: "this should be THE go to resource for reception history for every scripture … just fix it").
   On the Scripture page by default (?pane=0 turns it off for the tab).

   The chapter's own text on the left; beside it one rail, half the width, with three views of the verse being read, in this order
   (order 10-19, owner: Commentary, Citations, Reception, opening on the Commentary; "design wise, it should be like the citation": every view is set like the Citations view: a small
   label over a large heading, thin-ruled rows, italic work titles over a muted author and century line, no box that scrolls):
     Commentary  one chosen commentary, following the reader: the verse at the reading line (or the verse clicked) brings it to
                 ITS note on that verse, read from its page, the note marked (commentary-anchor.js: never the place where the
                 commentary merely prints the verse); else its next note, or its closest earlier one, said plainly.
     Citations   every use of the verse (the site's own verse panel), filterable by kind.
     Reception   the verse's reception history from the pages: how many works cite it and from when, the century strip, the
                 commentaries with a note on it (each opens in the Commentary view), then each era's witnesses, oldest first.

   Creeds, confessions and catechisms (Mere Orthodoxy's page only; 10-19, owner: "On Commentary, we need to add Creeds, Confessions,
   and Catechisms whenever a verse is proof texted"): above the commentary, the articles that print the verse as a proof text, each
   with the words it stands behind and a link into the document at that page. The data is built from the documents' own text
   (scripts/build-confession-proofs.mjs), one file per book, fetched when the Commentary shows a verse of it. A chapter cited as a
   whole ("Gen. 1") is listed apart and said to be that.

   Where the places come from (nothing here guesses):
     - own notes: the chapter file's exegesis rows (v1/bible/all/<book>/<ch>.json.gz, "Its note on this verse");
     - chapter openings: the commentary map (v1/devotion.json.gz, `an`: chapter → page);
     - collections not on the map as verse notes (the Critici Sacri, 1698): v1/bible/commentary-overlay.json;
     - the reception history: v1/reception/scripture/<book>/<ch>.json (runs/reception_1015), every page that cites the verse, and
       the verse notes it knows, for every verse of the chapter (10-22);
     - (10-22, owner: "make sure the pane pinpoints the right place, whole bible and book commentaries") the volume of a set that
       holds the verse; for a set on the whole Bible the map knows only by where the book begins (`sp`), the chapter's own heading
       read in its pages ("PSAL. LI.") and the verse's note under it by its heading word ("Vers. 1."); a work on another book that
       cites the chapter opens where it cites it, said to be that. */
(function () {
  'use strict';
  const method = (html) => (window.TFRMethod ? window.TFRMethod.html(html) : html);
  // On unless ?pane=0 (in the address as the page was opened: Mere Orthodoxy's reader rewrites its address before this runs, so the
  // navigation entry is read too), which keeps it off for this tab; ?pane=1 turns it back on.
  const opened = ((performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}).name || '';
  const asked = (rx) => rx.test(location.search) || rx.test(opened);
  let on = true;
  try {
    if (asked(/[?&]pane=0\b/)) sessionStorage.setItem('fr_cp_off', '1');
    if (asked(/[?&]pane=1\b/)) sessionStorage.removeItem('fr_cp_off');
    if (sessionStorage.getItem('fr_cp_off') === '1') on = false;
  } catch (_) { on = !asked(/[?&]pane=0\b/); }
  if (window.FR_COMMENTARY_PANE === false) on = false;
  // (2026-11-08) with the pane off, the file still builds its page reader for The Faith Received's other pages (FRCommentaryText below):
  // it returns where the pane itself begins
  /* ONE PANE, TWO SITES (2026-10-18, owner: "yes to all and send to ian"). The same file runs on The Faith Received's Scripture page
     (/bible, hash addresses #b/<book>/<ch>) and on Mere Orthodoxy's (/the-faith-received/scripture/?ref=<book>.<ch>.<v>, the theme's
     window.MOScriptureDev); each site differs only in where its verses, layout and data are. */
  const SITE = (() => {
    const mo = window.MOScriptureDev || document.querySelector('[data-sd-reader]');
    if (mo) {
      const lm = document.querySelector('meta[name="tfr-library-base"]');
      const S = () => window.MOScriptureDev || {};
      return {
        name: 'mo',
        base: ((lm && lm.content) || 'https://mo-tfr-library.mo-podcast-feed.workers.dev').replace(/\/$/, ''),
        where() {
          const q = new URLSearchParams(location.search).get('ref');
          const r = (q && S().parseRef && S().parseRef(q)) || (S().legacyRef && S().legacyRef(location));
          return r && r.book ? { book: r.book.lib, ch: String(r.c), v: r.v || 0, name: r.book.name, bk: r.book } : null;
        },
        read(slug, p, at) { const q = at ? `&at=${encodeURIComponent(at)}` : ''; return S().sourceHref ? S().sourceHref(`/read?w=${slug}${q}#b${p}-0`, slug, p) : `/the-faith-received/read/?w=${encodeURIComponent(slug)}${q}#b${p}-0`; },
        layout: '.sd-layout', side: '.sd-side', verses: '.bible-verse[data-v]', cover: '.site-header, .tfr-rail',
        vnum: (el) => +el.dataset.v, clicked(t) { const b = t.closest('.bible-verse[data-v]'); return b ? +b.dataset.v : 0; },
        verseEl: (v) => document.querySelector(`.bible-verse[data-v="${v}"]`),
        pick: (v) => document.querySelector(`.bible-verse[data-v="${v}"]`),
        heatEl: (v) => document.querySelector(`.bible-verse[data-v="${v}"]`),
        // (2026-11-08) the verse the page itself has chosen (its verse panel open), not the one the address names: the pane writes that too
        selected() { const el = document.querySelector('.bible-verse.is-active[data-v]'); return el ? Number(el.dataset.v) : 0; },
        /* (2026-11-08, owner: "run the reccomendations") the address of a verse and the commentary read beside it,
         * ?ref=<book>.<ch>.<v>&cp=<slug>, the rest of the query kept (&t=KJV) */
        address(w, v, slug) {
          const u = new URL(location.href), M = S(), bk = w.bk || {};
          u.searchParams.set('ref', M.refKey && w.bk ? M.refKey(w.bk, Number(w.ch), v) : `${bk.slug || w.book}.${w.ch}${v ? `.${v}` : ''}`);
          if (slug) u.searchParams.set('cp', slug); else u.searchParams.delete('cp');
          return `${u.pathname}${u.search}${u.hash}`;
        },
        // (2026-11-08) every commentary on the book, the Commentaries page's own list of them (custom-faith-commentaries.hbs)
        allOn: (w) => `/the-faith-received/commentaries/?book=${encodeURIComponent(w.book)}`,
        // the page's bar button for the chapter's commentaries ("Commentaries (107)"), which opens the pane's own list (one list)
        listButton: '[data-sd-comm-toggle]',
        // Back and Forward keep the page: the pane puts back its own verse and commentary (scripture-dev.js leaves a chapter it has drawn)
        rebuildsOnBack: false,
      };
    }
    return {
      name: 'tfr',
      // (2026-11-08) the build's own Blob base where the page states one (build_dist.py's config block), as the site's other scripts read it
      base: String(window.__FR_BLOB_BASE__ || 'https://0ss8v4l06kodnhp0.public.blob.vercel-storage.com').replace(/\/+$/, ''),
      where() {
        // (2026-11-08) the verse is read from the hash's own query, wherever it stands in it: the page writes ?v=4&t=KJV, the pane adds cp=
        const m = /#b\/([a-z0-9-]+)\/(\d+)(?:\?([^#]*))?/.exec(location.hash);
        const h = document.querySelector('.scripture-chapter-title, main h1');
        const name = ((h && h.textContent) || '').replace(/\s+\d+\s*$/, '').trim();
        // (2026-11-08) the page names a book as the library's catalogue does ("I Corinthians", "Revelation of John"), and the pane shows
        // that; the library's notes are matched by the name Mere Orthodoxy gives it ("1 Corinthians", "Revelation"), as there: by the
        // page's name a gist citing "John 1:8" would read as a note on Revelation of John 1:8, and "1 Cor. 11" as another book's chapter
        const match = name.replace(/^(I{1,3})\s+/, (x, r) => `${r.length} `).replace(/^Revelation of John$/, 'Revelation');
        return m ? { book: m[1], ch: m[2], v: Number(new URLSearchParams(m[3] || '').get('v') || 0) || 0, name, match } : null;
      },
      read: (slug, p, at) => `/read?w=${encodeURIComponent(slug)}${at ? `&at=${encodeURIComponent(at)}` : ''}#b${p}-0`,
      layout: '.scripture-reader-layout', side: '.scripture-verse-summary', verses: '.scripture-verse-wrap[id^="v"]',
      // (2026-11-08) its header, sticky over the top of the page (64px on a wide screen): a note brought into view comes out under it
      cover: 'header.site',
      vnum: (el) => +el.id.slice(1), clicked(t) { const b = t.closest('[data-select-verse]'); return b ? +b.dataset.selectVerse : 0; },
      verseEl: (v) => document.getElementById(`v${v}`),
      pick: (v) => document.querySelector(`[data-select-verse="${v}"]`),
      heatEl: (v) => document.getElementById(`v${v}`),
      selected() { const el = document.querySelector('[data-select-verse][aria-pressed="true"]'); return el ? Number(el.dataset.selectVerse) : 0; },
      /* (2026-11-08, owner: "run the reccomendations") #b/<book>/<ch>?v=<v>&cp=<slug>: the verse first (as the page writes it), the hash's
       * other keys kept (t, view, group) */
      address(w, v, slug) {
        const [path, q = ''] = location.hash.replace(/^#/, '').split('?'), old = new URLSearchParams(q), p = new URLSearchParams();
        if (v) p.set('v', String(v));
        for (const [k, x] of old) if (k !== 'v' && k !== 'cp') p.append(k, x);
        if (slug) p.set('cp', slug);
        const qs = p.toString();
        return `${location.pathname}${location.search}#${path}${qs ? `?${qs}` : ''}`;
      },
      // The Faith Received has no page of every commentary on a book: the list ends with its own rows
      allOn: () => '',
      listButton: '',
      // its router draws the whole page again on Back and Forward (research_shell.html route()): the pane is built anew and reads the address
      rebuildsOnBack: true,
    };
  })();
  const BASE = SITE.base;
  const cache = new Map();
  /* IMPORTANCE, NOT A FIXED LIST (2026-10-19, owner: "rerank by importance and relevance like augustine obv, reformers … make sure in
   * scripture reader its easy to get to the key works … not just whole bible like the glossa or poole and sacred critics and lapide
   * but also for chapter comms like Augustine on John or the Psalms"). The list above ranked whole-Bible annotators (and Wesley, Clarke,
   * Benson, Coke) over every Father: Augustine's Tractates on John came 157th of 208. v1/scripture/rank.json gives every commentary on
   * the map its weight from curated knowledge of the tradition (owner 10-19: "we dont do citation based rerank"): the key commentators'
   * tier, else its author's, and whether it belongs to a set on the whole Bible; for the books readers open most, the key commentaries
   * on the book themselves (`books`). A chapter's commentaries are ranked in two groups, on the book (Augustine on John, Chrysostom's
   * homilies) and on the whole Bible (the Glossa, Lapide, Poole): by that standing, a commentary before a sermon or a volume of
   * collected works, one that covers the book before one on a single chapter, and a note on the chapter's verses first. */
  const RANK = { works: {}, authors: {}, books: {} };
  let rankReady = null;
  const loadRank = () => rankReady || (rankReady = json(`${BASE}/v1/scripture/rank.json`)
    .then((d) => { Object.assign(RANK.works, (d && d.works) || {}); Object.assign(RANK.authors, (d && d.authors) || {}); Object.assign(RANK.books, (d && d.books) || {}); })
    .catch(() => { rankReady = null; }));
  /* THE WHOLE-BIBLE SETS (10-23, owner: "make the whole bible commentaries match and open where they need and each whole bible is grouped
   * by tradition"; "works that are multi vol are grouped, so like grotius is a whole bible, wesley, baxters paraphrase, calov, cajetan").
   * v1/scripture/sets.json (runs/scripture_sets_1023/build_sets.py): each set (Lapide, Migne, Poole's Synopsis, the Critici Sacri, Calov,
   * Piscator, Grotius …) with its label, tradition, year and every volume; the strip shows one button a set, by tradition. */
  const SETS = { list: [], of: {}, trads: [] };
  let setsReady = null;
  const loadSets = () => setsReady || (setsReady = json(`${BASE}/v1/scripture/sets.json`)
    .then((d) => { SETS.list = (d && d.sets) || []; SETS.of = (d && d.of) || {}; SETS.trads = (d && d.trads) || []; })
    .catch(() => { setsReady = null; }));
  const setIdOf = (slug) => SETS.of[slug] || '';
  const impOf = (slug, a) => { const r = RANK.works[slug]; return r ? r[0] : (RANK.authors[a] || 0); };
  const KIND_W = { commentary: 1, sermons: 0.8, collected: 0.7 };
  function weigh(c) {
    // a series of sermons or tractates through the book (Augustine's 124 Tractates on John) is read as its commentary
    const kind = c.k === 'sermons' && c.cov >= 5 ? 1 : (KIND_W[c.k] || (c.overlay ? 1 : 0.65));
    const cov = c.cov >= 5 ? 1 : c.cov >= 2 ? 0.92 : 0.86;
    c.wb = (RANK.works[c.slug] || [])[1] === 1 || !!c.overlay || !!setIdOf(c.slug) ? 1 : 0;
    // verse notes on the chapter only break near-ties: importance leads (Augustine's Expositions before Calvin on Psalm 51)
    // (10-22) counted on the chapter file's own notes, as before the reception history's notes were read for every verse
    c.score = impOf(c.slug, c.a) * kind * cov + ((c.own != null ? c.own : Object.keys(c.notes).length) ? 0.5 : 0);
    return c;
  }
  // the name a key button carries: "Augustine", "Chrysostom", "Glossa", "Critici Sacri"
  const SHORT = { 'Augustine of Hippo': 'Augustine', 'John Chrysostom': 'Chrysostom', 'Walafrid Strabo': 'Glossa', 'Walahfrid Strabo': 'Glossa',
    'Westminster Assembly': 'Westminster Annotations', 'Gregory I': 'Gregory the Great', 'Theophylact, Archbishop of Bulgaria': 'Theophylact',
    'The critics, collected by John Pearson and others': 'Critici Sacri', 'Cornelius a Lapide': 'Lapide', 'collected by Thomas Aquinas': 'Catena Aurea',
    'collected by Thomas Aquinas The catena': 'Catena Aurea',
    'Denys the Carthusian': 'Denys', 'Willem van Est': 'Estius', 'Nicholas of Lyra': 'Lyra', 'Matthew Poole': 'Poole',
    // Fathers whose given name alone names another man on the same strip (10-25: "John" on Galatians 2 was John of Damascus)
    'John of Damascus': 'Damascene', 'Gregory of Nyssa': 'Nyssen', 'Gregory of Nazianzus': 'Nazianzen',
    // (10-28 key audit) names the rule below shortens wrongly
    'Rabanus Maurus': 'Rabanus', 'Hrabanus Maurus': 'Rabanus', 'Pope Gregory I': 'Gregory the Great', "Jacques Lefèvre d'Étaples": 'Lefèvre',
    'Theodore of Mopsuestia': 'Theodore of Mopsuestia', 'Abbot William': 'William of St Thierry' };
  // a given name several medieval writers share is kept with its place ("William of St Thierry", "Richard of St Victor", "Martin of León")
  const SHARED = /^(William|Richard|Hugh|Martin|Matthew|Peter|Robert|Henry|Nicholas|Stephen|Walter|Gilbert|Alan|Adam|Geoffrey|Odo|Bruno)\s+of\s+(.+)$/;
  /* A TITLE IS NO NAME (2026-11-08, owner: "iterate until scripture can be used as a daily driver for what were doing"; the scorecard: the
   * Oecumenius key on Acts 2 read "Bishop"). The library spells a bishop, a patriarch, a pope, an abbot or a saint several ways: "Œcumenius
   * Bishop of Trikka" and "Oecumenius, Bishop of Trikka" were cut at "of" and left "Bishop", "Theophanes, Archbishop of Nicaea" left
   * "Archbishop", "Saint Nicephorus, Patriarch of Constantinople" left "Patriarch". The title is dropped and the name kept: "Oecumenius",
   * "Theophanes", "Nicephorus", "Siricius" (Pope Siricius), "Pirmin" (Abbot Pirmin). Only a title before the name, after a comma, or before
   * "of" or "in" a place: William Burt Pope is "Pope". */
  const TITLES = '(?:Arch)?bishop|Patriarch|Pope|Abbot|Abbess|Cardinal|Saint|St\\.?|Metropolitan|Blessed';
  const TITLE_LEAD = new RegExp(`^(?:${TITLES})\\s+(?:of|in)\\s`, 'i'), TITLE_COMMA = new RegExp(`,\\s*(?:${TITLES})\\b.*$`, 'i');
  const TITLE_PLACE = new RegExp(`\\s+(?:${TITLES})\\s+(?:of|in)\\s.*$`, 'i'), TITLE_FIRST = new RegExp(`^(?:${TITLES})\\s+(?=\\S)`, 'i');
  const untitled = (a) => String(a || '').trim().replace(TITLE_COMMA, '').replace(TITLE_PLACE, '').replace(TITLE_FIRST, '').trim();
  const short = (a) => {
    if (SHORT[a]) return SHORT[a];
    // "The catena, collected by Thomas Aquinas" in the chapter files
    if (/catena/i.test(a) && /aquinas/i.test(a)) return 'Catena Aurea';
    // the Greek catalogue's "Archbishop of Bulgaria Theophylact", "Bishop of Trikka Oecumenius": the name comes last
    if (TITLE_LEAD.test(a || '')) return String(a).trim().split(/\s+/).pop();
    // (2026-11-08, as above) a title elsewhere is dropped, and the name is read as any other
    const un = untitled(a); if (un && un !== String(a || '').trim()) return short(un);
    // a doubtful author is the pseudo-writer ("Uncertain author (Jerome of Stridon?)" → "Pseudo-Jerome"); a birth date is no name
    const unc = /^Uncertain author\s*\((.+?)\??\)\s*$/i.exec(String(a || '').trim()); if (unc) return `Pseudo-${short(unc[1].replace(/\?$/, ''))}`;
    const a0 = String(a || '').replace(/\s*\((?:c\.\s*)?\d{3,4}\s*[–-]?\s*(?:\d{3,4})?\)?\s*$/, '').trim(); if (a0 !== String(a || '').trim() && a0) return short(a0);
    const sh = SHARED.exec(a0); if (sh) return `${sh[1]} of ${sh[2].replace(/^Saint[-\s]+/i, 'St ')}`;
    const b = String(a || '').replace(/^Uncertain author\s*\(?/i, '').replace(/\)$/, '').replace(/\s+(?:of|the)\s+.*$/i, '').trim();
    const p = b.split(/\s+/);
    return /^[IVXL]+$/.test(p[p.length - 1]) ? b : p[p.length - 1];
  };
  // Poole's sigla ("Be." Beza, "Pi." Piscator …), from each volume's own Catalogus Auctorum, carried in the overlay
  const SIGLA = {};
  const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function siglaOf(slug) {
    const sg = SIGLA[slug]; if (!sg) return null;
    const keys = Object.keys(sg).filter((k) => k.length >= 3).sort((a, b) => b.length - a.length);
    if (!keys.length) return null;
    return { sg, rx: new RegExp(`(^|[\\s;,(\\]])(${keys.map(reEsc).join('|')})(?=[\\s;,.)\\]]|$)`, 'g') };
  }
  const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} } };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // JSON, gzipped or not: Blob serves the .json.gz bytes, Mere Orthodoxy's library worker serves them already opened
  function json(u) {
    if (cache.has(u)) return cache.get(u);
    const p = fetch(u, { credentials: 'omit' }).then(async (r) => {
      if (!r.ok) throw new Error(u);
      const buf = new Uint8Array(await r.arrayBuffer());
      const text = buf[0] === 0x1f && buf[1] === 0x8b
        ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
        : new TextDecoder().decode(buf);
      return JSON.parse(text);
    });
    // a failed fetch is tried again, not remembered
    p.catch(() => { if (cache.get(u) === p) cache.delete(u); });
    cache.set(u, p); return p;
  }
  const gz = json;
  const where = () => SITE.where();
  // the book as a reference names it: "Psalm 51:3", not "Psalms 51:3"
  const refName = (w) => (w && w.book === 'psalms' ? 'Psalm' : ((w && w.name) || String((w && w.book) || '').replace(/-/g, ' ')));
  // a page or a column: only Migne's volumes are numbered by the column (as the rest of the site says it)
  // (10-31) a reader page id in an EEBO book (100000*k+n, the k-th repeat of the printed number n) is labelled with the number
  const pgOf = (slug, p) => `${/^(?:pld-|pg-|mansi-sacrorum-conciliorum-collectio-(?!(?:27|28|29|30|31|32)$))/.test(String(slug || '')) ? 'col.' : 'p.'} ${/^eebo-/.test(String(slug || '')) && Number(p) >= 100000 ? Number(p) % 100000 : p}`;

  // ── the commentaries on this chapter ──────────────────────────────────────────────────────────────────────────────────────
  // The loaders (a work's pages, TEI, Migne columns, EEBO books) and the list of works a chapter has are in commentary-pages.js, so
  // scripts/check-commentary-pages.mjs can open every one of them against the live library.
  const PG = window.FRCommentaryPages.createPages({ base: BASE, mo: SITE.name === 'mo', json,
    text(u) { return fetch(u, { credentials: 'omit' }).then((r) => { if (!r.ok) throw new Error(u); return r.text(); }); } });
  // the verse rail (scripture-verse-rail.js) may load after this file; its sets (workKey) are needed to read a chapter's works, so it
  // is waited for, a few seconds at most
  const railReady = () => new Promise((res) => { const t0 = Date.now(); (function wait() { if (window.FRVerseRail || Date.now() - t0 > 4000) res(); else setTimeout(wait, 50); }()); });
  // the set a work belongs to (one author, one title or slug stem: the list folds its volumes under one entry)
  const setOf = (c) => { const VR = window.FRVerseRail; return VR && VR.workKey ? VR.workKey(c) : c.slug; };
  const X_SHELF = { Reformed: 'rf', 'Continental Reformed': 'rf', 'Roman Catholic': 'rc', Lutheran: 'lu', Medieval: 'md', 'English Divines': 'ed' };
  /* AN ANCHOR IN ITS ORDER (10-28): the notes may move a chapter's opening only when the map's page for it is out of order with the
   * chapters either side (Poole's Psalm 51 once sat at p. 612, between pp. 458 and 460). A page in order is the chapter's own: notes
   * elsewhere are cross-references from the chapters round it or a preface's summary (Cajetan on Matthew 12 opens at p. 71, "CHAPTER
   * XII", while his notes on its verses at pp. 62-67 sit in chapters 10 and 11; Calov's John 3 opens at p. 720, his notes on it at pp.
   * 703-708 discuss John 1). A page that falls back to a low number is a pagination starting over (Mede's Clavis), not a slip. A work
   * with no pages on the map for the chapter's neighbours is left to the notes, as before. */
  function anchorInOrder(c, ch) {
    const at = (k) => { const v = c.an && c.an[String(k)]; return v == null || v === '' ? null : Number(v); };
    const n = Number(ch), here = at(n), prev = at(n - 1), next = at(n + 1);
    if (here == null) return false;
    if (prev != null && next != null) return prev <= next ? prev <= here && here <= next : true;
    if (prev != null) return here >= prev;
    if (next != null) return here <= next;
    return false;
  }
  async function commentaries(book, ch) {
    // the map, the overlay and the reception file are the loader's own fetches (one cache): read again here, not fetched again
    const [{ works, meta, sigla, nv }, dev, ov, rec] = await Promise.all([PG.listWorks(book, ch),
      json(`${BASE}/v1/devotion.json.gz`).catch(() => null), json(`${BASE}/v1/bible/commentary-overlay.json`).catch(() => null),
      json(`${BASE}/v1/reception/scripture/${book}/${ch}.json`).catch(() => null), loadRank(), loadSets(), railReady()]);
    Object.assign(S.meta, meta); Object.assign(SIGLA, sigla);
    // ONE NAME A WORK (10-21): a work takes its author as the map prints it (the map's entry is the last word in `meta`), one spelling
    // to a work; the chapter file's rows spell some differently ("Walahfrid" and "Walafrid" Strabo), which made one Glossa two
    // authors and two "Glossa" buttons
    for (const c of works) { const m = meta[c.slug]; if (m && m.a) c.a = m.a; }
    const by = new Map(works.map((c) => [c.slug, c])), onMap = new Set();
    // (10-22) a set on the whole Bible whose map knows where the book begins in the volume and the chapters it holds, but not the
    // chapter's page (the Westminster Annotations on the Psalms), was left out of the chapter's list: it is offered at the book's first
    // page, said to be only that. An entry with no chapters of its own (Calov's Old Testament filed under Hebrews) is not.
    // (10-31) each work's chapters on the book as the map gives them, for the keys (curated: a volume whose chapters lie elsewhere is none)
    S.mapRange = {};
    for (const e of ((dev && dev.books && dev.books[book]) || [])) (S.mapRange[e.w] = S.mapRange[e.w] || []).push([Number(e.c1) || 0, Number(e.c2 || e.c1) || 0]);
    for (const e of ((dev && dev.books && dev.books[book]) || [])) {
      onMap.add(e.w);
      // (10-22, owner: "make sure this is in english") the map names the piece in English (st, stc), the name as printed beside it
      // (stl, stcl), shown on hover
      const tl = (e.stc && e.stc[ch] ? e.stcl && e.stcl[ch] : e.stl) || '';
      if (tl && by.has(e.w) && Number(ch) >= (e.c1 || 1) && Number(ch) <= (e.c2 || 999)) by.get(e.w).tl = tl;
      if (!(e.c1 > 0) || Number(ch) < e.c1 || Number(ch) > e.c2 || (e.an && e.an[ch] != null) || e.sp == null || (RANK.works[e.w] || [])[1] !== 1) continue;
      let c = by.get(e.w);
      if (!c) {
        const piece = (e.stc && e.stc[ch]) || e.st;
        c = { slug: e.w, a: e.a || '', t: piece || e.t || e.w, notes: {}, rows: {}, open: null, sh: e.sh === 'x' ? (X_SHELF[e.tr] || 'x') : e.sh, k: e.k,
          cov: Object.keys(e.an || {}).length || ((Number(e.c2) || 0) - (Number(e.c1) || 0) + 1) };
        if (piece) c.vol = e.t;
        by.set(e.w, c);
      }
      if (c.open == null && c.bookAt == null) c.bookAt = e.sp;
    }
    /* ONE VOLUME FOR THE CHAPTER (10-22). Where two volumes of one set in the overlay claim the chapter and the contents in some of
     * their labels name the book, the others are left out: Denys's Tom. XII ("Luke 10-24 and John") holds John 1, and his Tom. XIV ("the
     * Catholic Epistles, Acts and the Apocalypse") files the First Epistle of John under the Gospel's chapters. A volume the map or the
     * library's own note on a verse places in the chapter stays. The book is named by its own words ("john", "psalms"). */
    const named = new RegExp(`\\b${reEsc(book.replace(/-/g, ' '))}\\b`, 'i'), sets = new Map();
    for (const [slug, w] of Object.entries((ov && ov.works) || {})) {
      const c = by.get(slug); if (!c || !(w.books && w.books[book] && w.books[book][ch])) continue;
      const k = setOf(c); if (!sets.has(k)) sets.set(k, []);
      sets.get(k).push({ c, label: String(w.vol || '').replace(/^[^:]*:\s*/, '') });
    }
    const indexed = (c) => Object.values(c.rows || {}).some((rs) => rs.some((r) => r.how === 'exegesis' && /note on this verse/i.test(r.g || '')));
    for (const os of sets.values()) {
      const yes = os.filter((o) => o.label && named.test(o.label));
      if (os.length > 1 && yes.length && yes.length < os.length) for (const o of os) if (!yes.includes(o) && !onMap.has(o.c.slug) && !indexed(o.c)) by.delete(o.c.slug);
    }
    /* THE VERSE NOTES THE RECEPTION HISTORY KNOWS (10-22), for every verse: before, they were read for the verse the chapter opened on
     * only, so a verse opened at its note or not by the order it was read in. They are kept apart from the chapter file's (c.recNotes)
     * and used for their own verse only, where the resolver finds no note of its own (resolve): as neighbours they made it open
     * Chrysostom on Matthew 5:3 at his note on 5:13 instead of the homily's opening. */
    for (const [v, x] of Object.entries((rec && rec.verses) || {})) {
      for (const [slug, p] of Object.entries(x.notes || {})) { const c = by.get(slug); if (c && !(v in c.notes)) (c.recNotes || (c.recNotes = {}))[v] = p; }
    }
    /* A NOTE OUT OF ITS CHAPTER'S PAGES is a mis-keyed row (Augustine on John 6:42 at col. 1901, Tractate 104 on John 17), and is dropped,
     * as The Faith Received's pane drops it (10-18). (10-22) Unless most of the chapter's notes lie out of them, together: then the map's
     * page is the one out of place, and the notes are kept, the chapter taken to open where they begin. Poole's Annotations: the map puts
     * Psalm 51 at p. 612, which is Isaiah 50, and his notes on the psalm are at pp. 459-460; the resolver reads only the chapter's
     * section from the map's page, so it never reached them. */
    for (const c of by.values()) {
      const lo = Number(c.open), hi = Number(c.close);
      if (lo > 0 && hi > lo) {
        const out = Object.entries(c.notes).filter(([, p]) => { const n = Number(p); return n && (n < lo - 2 || n > hi + 2); });
        if (out.length >= 3 && out.length > Object.keys(c.notes).length - out.length && !anchorInOrder(c, ch)) {
          // the run of them, out from the middle one while the pages run on: where it begins the chapter opens, where it ends it closes
          const ps = out.map(([, p]) => Number(p)).sort((a, b) => a - b), mid = Math.floor(ps.length / 2);
          let i = mid, j = mid;
          while (i > 0 && ps[i] - ps[i - 1] <= 6) i -= 1;
          while (j < ps.length - 1 && ps[j + 1] - ps[j] <= 6) j += 1;
          c.open = ps[i]; c.close = ps[j] + 1; c.mapOff = true;
        } else for (const [v] of out) delete c.notes[v];
      }
      // the reception history's notes out of the chapter's pages are dropped as the chapter file's are
      const lo2 = Number(c.open), hi2 = Number(c.close);
      if (c.recNotes && lo2 > 0 && hi2 > lo2) for (const [v, p] of Object.entries(c.recNotes)) { const n = Number(p); if (n && (n < lo2 - 2 || n > hi2 + 2)) delete c.recNotes[v]; }
      weigh(c);
      // (10-22) a volume of sermons the map files under the chapter for a sermon or two is listed with the homilies and sermons on the
      // passage; a series through the book (Augustine's Tractates on John, Chrysostom's homilies) is read as its commentary (weigh)
      if (c.k === 'sermons' && !(c.cov >= 5) && c.wb === 0) c.kd = 'sermons';
    }
    // the chapter's verse count, for the featured strip's rule (10-25): a curated key with no note in the chapter is featured only when
    // it touches a good part of it (c.touch, counted by the loader: Aquinas on Romans 3 has rows on most verses, none marked a note;
    // Augustine's Exposition of Propositions two quotations)
    S.nv = nv || 0;
    return [...by.values()].sort((x, y) => x.wb - y.wb || y.score - x.score || x.a.localeCompare(y.a));
  }

  // ── a commentary page ─────────────────────────────────────────────────────────────────────────────────────────────────────
  // page() belongs to the loader built above; stride() and paragraphs() are the module's own helpers (not on the loader: reading them
  // from PG left both undefined, so every commentary page threw in show() and the catch below reported "could not be loaded")
  const { page } = PG;
  const { stride, paragraphs, CANON } = window.FRCommentaryPages;
  /* THE PLACE OF A CHAPTER IN A BOOK WITH REPEATING PAGE NUMBERS (10-25): the map's anchors for the work on this book, taken in
   * chapter order, each at the first occurrence of its printed number at or after the one before (greedy, monotonic); the cursor
   * for chapter ch is the occurrence its anchor resolved to, kept in PG.eeboCur[slug] for every page read of that work until
   * another chapter is opened. */
  /* THE READER'S PAGE IDS IN A BOOK WITH REPEATING PAGE NUMBERS (10-25): the reader (reader-core.js, loadEeboCanon) keeps the bare
   * printed number for the first page so numbered and gives the k-th repeat (k from 1) the id 100000*k+n, counting the occurrences
   * as eeboPageMap does (two marks of one number in a row are one page). readerPage says the id of the occurrence page() reads for
   * a printed number under the chapter's place (PG.eeboCur), so a link opens the page the pane shows; any other work keeps its
   * number. The citations list (cfHref) keeps the mined page as it was mined. */
  const eeboReaderId = (n, k) => (k ? 100000 * k + Number(n) : Number(n));
  function readerPage(slug, n) {
    const d = (S.eeboData || {})[slug], at = PG.eeboCur[slug];
    if (!d || !d.repeats || at == null) return n;
    const is = d.all.get(String(n)) || [], i = is.find((x) => x >= at);
    return i == null ? n : eeboReaderId(n, is.indexOf(i));
  }
  // (10-31) at: the heading the view starts at, which the reader lands on inside the page (its ?at= arrival) rather than the page's top
  const readHref = (slug, p, at) => SITE.read(slug, readerPage(slug, p), at);
  async function eeboCursor(c, ch) {
    if (!c || !window.FRCommentaryPages.EEBO.test(c.slug)) return null;
    const d = await PG.eebo(c.slug).catch(() => null);
    if (!d || !d.repeats) { delete PG.eeboCur[c.slug]; return null; }
    S.eeboData = S.eeboData || {}; S.eeboData[c.slug] = d;
    // the chain starts at the entry's start mark (spm: the printed mark, counted in document order, where its first chapter opens),
    // else at the top of the book; a chapter whose number has no page at or after the one before leaves the place where it was
    let cur = c.spm != null && d.markIdx && d.markIdx[Number(c.spm) - 1] != null ? d.markIdx[Number(c.spm) - 1] : 0;
    for (const k of Object.keys(c.an || {}).map(Number).filter((x) => x > 0 && x <= Number(ch)).sort((a, b) => a - b)) {
      // (10-31) a chapter the map places at a reader page id (ar: the k-th printing of its number, 100000*k+n) is placed at that
      // printing, and the chain goes on from it
      const rid = c.ar && c.ar[k] != null ? Number(c.ar[k]) : null;
      if (rid != null) { const at = (d.all.get(String(rid % 100000)) || [])[Math.floor(rid / 100000)]; if (at != null) { cur = at; continue; } }
      const is = d.all.get(String(c.an[k])) || []; const i = is.find((x) => x >= cur);
      if (i != null) cur = i;
    }
    PG.eeboCur[c.slug] = cur;
    return cur;
  }
  /* A LABEL IS NO NOTE (2026-11-08, daily-driver QA: Cajetan's Esther 7:1, chosen first once the first commentary had to have the verse,
   * marked "VERS. 1." and showed "Verf.2.", "Verf.3." under it: the scan's margin labels gathered at the foot of p. 400, his text on
   * 7:1 above them). A verse's label standing alone, with another label or nothing after it, is marked as no note; the page is said to
   * hold the comment (13 of 2,012 marked landings of the cb7ff1e64 run, Cajetan's and Lapide's "Vers. 5." over "Vers. 6.") */
  const LABEL = /^\W*(?:V|Ver|Vers|Verse|VERS|VERSE|Verf|Vs)\.?\s*[\dIVXL]{1,7}(?:\s*[-,]\s*\d{1,3})?\.?\W*$/i;
  const labelRun = (all, k) => LABEL.test(all[k] || '') && (k + 1 >= all.length || LABEL.test(all[k + 1] || ''));
  // a verse's note opens its paragraph: "12. PROPTEREA…", "Vers. 12.", "V. 12", "Verse 12."
  const noteRx = (v) => new RegExp(`^(?:ver(?:s(?:e|us)?)?\\.?\\s*|v\\.\\s*)?\\(?${v}\\b\\s*[.:,)\\]]`, 'i');

  // ── the reception history of the verse ────────────────────────────────────────────────────────────────────────────────────
  const recOf = (book, ch) => json(`${BASE}/v1/reception/scripture/${book}/${ch}.json`).catch(() => null);
  const ERA = { fathers: ['The Fathers', 'to 600'], 'early-medieval': ['Early Middle Ages', '600–1100'],
    scholastic: ['High and late Middle Ages', '1100–1500'], reformation: ['Reformation', '1500–1600'],
    '17th': ['Seventeenth century', '1600–1700'], '18th': ['Eighteenth century', '1700–1800'], modern: ['Since 1800', ''] };
  const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`;
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const VERB = { quotation: 'quotes it', explicit: 'cites it', allusion: 'alludes to it', exegesis: 'expounds it' };
  const rankOf = (slug, a) => -impOf(slug, a);
  // a page's one-line gist, as the reception file carries it (cut at about 170 characters): ended where it ends, else marked as cut
  const gist = (g) => { const t = String(g || '').trim(); if (/[.!?)\]"'”’]$/.test(t)) return t; const u = t.length > 200 ? t.slice(0, 200) : t; return `${u.replace(/[\s,;:]+\S*$/, '')}…`; };
  const centuryOf = (slug) => { const n = S.cen[slug], f = (window.MOScriptureDev || {}).centuryLabel; return n && f ? f(n) : ''; };
  const dot = ' · ';

  /* ── THE PAGE'S TEXT, FOR A PREVIEW ELSEWHERE ON THE PAGE (2026-10-21, owner on the Whole-Bible commentaries' Preview: "this is bad
   * design too") ── The Scripture page's Preview shows a page with the page window (page-window.js), which reads a work's own folder. A
   * Father in Migne or the Patrologia Orientalis and an EEBO book have none, and the Preview fell back to the whole reader in a frame: its
   * header, menu, sign-in and type controls inside the list. FRCommentaryText.fill reads them as this pane reads them and sets them in
   * the page window's own markup (.pw, work-hub.css): the page asked for and the next, English or the source text or both, a page
   * earlier or later. Returns false when it has nothing, so the caller can say so.
   * (2026-11-08) ported from The Faith Received's own copy of this file, which its Scripture page now replaces with this one. That page's
   * Preview buttons read it even with the pane off, and its atlas, maps, decks, questions, controversies, set index and topic pages load
   * this file with the pane off (window.FR_COMMENTARY_PANE = false) for it alone. It is given on The Faith Received only: the verse rail
   * (scripture-verse-rail.js) previews a page through it where it is present, and Mere Orthodoxy's rows keep their link to the reader. */
  const LANE_KEY = 'fr_pw_lane';
  async function fillText(box, o) {
    const slug = String((o && o.slug) || ''), n0 = Number(o && o.page);
    if (!slug || !Number.isFinite(n0)) return false;
    const k = stride(slug);
    let first = null;
    try { first = await page(slug, n0); } catch (_) { return false; }
    if (!first || !first.p) return false;
    const at = Number(first.p.n) || n0, srcName = first.src || 'Latin';
    const got = new Map([[at, first.p]]);
    // (10-31) opened at a reader page id: the pages after it are read in the same printing
    const after = first.oi != null ? first.oi : undefined;
    const at2 = (x) => (got.has(x) ? Promise.resolve(got.get(x)) : page(slug, x, x >= at ? after : undefined).then((g) => { const p = g && g.p; got.set(x, p); return p; }).catch(() => null));
    const hasBoth = !!(first.p.en && first.p.la);
    let lane = store.get(LANE_KEY, 'en');
    if (!['en', 'src', 'both'].includes(lane) || !hasBoth) lane = first.p.en ? 'en' : 'src';
    let lo = at, hi = at + k, drawing = 0;
    box.classList.add('pw');
    box.innerHTML = `<div class="pw-bar">${hasBoth ? `<div class="pw-lanes" role="group" aria-label="Text"><button type="button" data-lane="en">English</button><button type="button" data-lane="src">${esc(srcName)}</button><button type="button" data-lane="both">Both</button></div>` : ''}`
      + '<span class="pw-span" role="status"></span><span class="pw-more"><button type="button" data-more="-1">Earlier page</button><button type="button" data-more="1">Later page</button></span></div><div class="pw-pages"></div>';
    const pagesEl = box.querySelector('.pw-pages'), spanEl = box.querySelector('.pw-span');
    const col = (p, l) => {
      const ps = paragraphs(l === 'en' ? p.en : p.la);
      const body = ps.map((s) => (/^#{1,6}\s+/.test(s) ? `<h5>${esc(s.replace(/^#{1,6}\s+/, ''))}</h5>` : `<p>${esc(s)}</p>`)).join('');
      return `<div class="pw-col" lang="${l === 'en' ? 'en' : 'la'}">${body || `<p class="pw-none">No ${l === 'en' ? 'English' : esc(srcName)} on this page.</p>`}</div>`;
    };
    async function draw(scroll) {
      const token = ++drawing, rows = [];
      box.querySelectorAll('[data-lane]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lane === lane)));
      for (let x = lo; x <= hi; x += k) { const p = await at2(x); if (p && (p.en || p.la)) rows.push(p); }
      if (token !== drawing) return;
      const canon = CANON.test(slug), lab = (p) => (canon ? `cols. ${p.n}–${Number(p.n) + 1}` : pgOf(slug, p.n));
      const one = rows[0], last = rows[rows.length - 1];
      spanEl.textContent = !rows.length ? '' : rows.length === 1 ? lab(one) : canon ? `cols. ${one.n}–${Number(last.n) + 1}` : `pp. ${one.n}–${last.n}`;
      pagesEl.innerHTML = rows.map((p) => {
        const cited = Number(p.n) === at, body = lane === 'both' ? `<div class="pw-two">${col(p, 'en')}${col(p, 'src')}</div>` : col(p, lane);
        return `<section class="pw-page${cited ? ' pw-cited' : ''}" data-n="${esc(p.n)}"><h4>${esc(lab(p))}</h4>${body}</section>`;
      }).join('');
      if (scroll === 'first') pagesEl.scrollTop = 0;
      else if (scroll === 'last' && pagesEl.lastElementChild) pagesEl.scrollTop = pagesEl.lastElementChild.offsetTop - pagesEl.offsetTop;
    }
    box.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lane]');
      if (l) { lane = l.dataset.lane; store.set(LANE_KEY, lane); draw(); return; }
      const mo = e.target.closest('[data-more]');
      if (mo) { if (mo.dataset.more === '-1') { lo = Math.max(1, lo - k); draw('first'); } else { hi += k; draw('last'); } }
    });
    await draw();
    return true;
  }
  if (SITE.name === 'tfr') window.FRCommentaryText = { fill: fillText, page, paragraphs, stride, label: pgOf };
  if (!on) return;
  document.documentElement.classList.add(`cp-site-${SITE.name}`);

  // ── the pane ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // The rail opens on the Commentary (10-19, owner, after trying Citations first), in every case: a verse selected, a deep link, the
  // phone sheet. The order of the tabs is Commentary, Citations, Reception. The last view is not remembered (the old fr_cp_tab key
  // is cleared). Below 900px the verse panel is under the verse in the text, so there Citations shrinks the sheet to its tabs.
  const wide = matchMedia('(min-width: 900px)');
  const firstTab = () => 'c';
  try { localStorage.removeItem('fr_cp_tab'); } catch (_) {}
  /* (2026-11-08) pin: a verse or a commentary the reader picked holds the pane until the next pick; hold: the pane's own move of the
   * page (a note brought into sight, an address naming a verse) holds it until the reader scrolls; placed: the verse is the reader's
   * or the text's, not the chapter's first by default, and goes in the address; before: the address as a verse click began; back: an
   * entry gone back to; quiet: a click of the pane's own on a verse; sheet: the phone's sheet's stop (sheetWas: before the list raised it) */
  const S = { list: [], cur: null, verse: null, follow: store.get('fr_cp_follow', '1') === '1', lang: store.get('fr_cp_lang', 'en'),
    shown: null, token: 0, meta: {}, cen: {}, rec: null, pin: false, hold: false, placed: false, before: '', back: false, quiet: false,
    beforeState: null, sheet: 'half', sheetWas: '', creedsOpen: false, wantList: false, tellObs: null,
    tab: firstTab(), dirOpen: new Set(), dirVerse: 0, years: new Map(), heads: new Map(), hymns: [], preach: null, vols: new Map() };
  const A = window.FRCommentaryAnchor;
  let pane, layout, observer;

  // the key row's edges: faded where it runs on past the screen (is-runs, is-scrolled, is-end), never cut at its start
  const keyEdges = (el) => {
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle('is-runs', max > 2);
    el.classList.toggle('is-scrolled', el.scrollLeft > 2);
    el.classList.toggle('is-end', max > 2 && el.scrollLeft >= max - 2);
  };
  // the chosen key in view in its row, when the row runs past the screen
  const keyInView = () => {
    const el = pane && pane.querySelector('.cp-keys'), on = el && el.querySelector('.cp-key[aria-pressed="true"]');
    if (!el || wide.matches) return;
    if (on) {
      const a = el.getBoundingClientRect(), b = on.getBoundingClientRect();
      if (b.left < a.left + 8 || b.right > a.right - 24) el.scrollLeft += b.left - a.left - 24;
    }
    keyEdges(el);
  };
  // a control the site floats at the left edge (its text-to-speech pill): where it lies over the sheet, the sheet's words start to its right
  function clearEdge() {
    if (!pane || wide.matches || SITE.name !== 'mo') return;
    const r = pane.getBoundingClientRect();
    let right = 0;
    for (let y = Math.max(0, r.top + 4); y < Math.min(innerHeight, r.bottom); y += 20) {
      for (const x of [4, 14, 26]) {
        for (const el of document.elementsFromPoint(x, y)) {
          if (el === pane || pane.contains(el)) continue;
          let f = el;
          while (f && f !== document.body && getComputedStyle(f).position !== 'fixed') f = f.parentElement;
          if (!f || f === document.body || f.contains(pane) || f.closest('.fr-survey, header, .site-header')) continue;
          const q = f.getBoundingClientRect();
          if (q.left < 24 && q.width < 140) right = Math.max(right, q.right);
        }
      }
    }
    // 14px past it: the tint a note's words sit on reaches 10px into the margin (.cp-hit), and it stays clear too
    pane.style.setProperty('--cp-clear-left', right ? `${Math.ceil(right + 14)}px` : '0px');
  }
  /* THE SHEET AT ITS STOPS (2026-11-08, owner: "run the reccomendations"). Under 900px the sheet is one height, the screen under the
   * site's header, moved between three stops by transform (commentary-pane.css), so neither a drag nor its settle lays the page out again
   * (it animated its height before, a layout property): a peek (the grip, the views, the line saying where the note is and the note's first
   * lines), about half the screen, where it opens, and nearly all of it. The grip drags it, a quick flick going on to the next stop its
   * way; a tap, Enter or Space goes half, full, peek and round again; the arrow keys raise and lower it; the keyboard's focus moved into
   * the part below the screen raises it. With reduced motion it moves without sliding (the CSS has no transition then). */
  const STOPS = ['peek', 'half', 'full'];
  const NEXT_STOP = { half: 'full', full: 'peek', peek: 'half' };
  // the grip's name says what a tap does next
  const GRIP_SAY = { half: 'Raise the panel to the full screen', full: 'Lower the panel to a peek', peek: 'Raise the panel to half the screen' };
  // a stop's height on the screen in pixels, as the CSS gives it: each stop has a hidden measure in the pane (.cp-stop)
  const stopPx = (s) => { const el = pane && pane.querySelector(`:scope > .cp-stop[data-stop="${s}"]`); return el ? el.offsetHeight : 0; };
  function sheetStop(stop) {
    if (!pane || !STOPS.includes(stop)) return;
    S.sheet = stop;
    pane.dataset.sheet = stop;
    // the full sheet stops under the site's header: Mere Orthodoxy's page states its height (--sd-top); The Faith Received's sticky
    // header is measured
    if (SITE.name === 'tfr' && onSheet()) { const t = `${Math.round(coverTop())}px`; if (pane.style.getPropertyValue('--cp-top') !== t) pane.style.setProperty('--cp-top', t); }
    // the page's own controls floating over the sheet (the Ask button) keep above it (commentary-pane.css)
    for (const s of STOPS) document.body.classList.toggle(`cp-sheet-${s}`, s === stop);
    const g = pane.querySelector('.cp-grip'); if (g) g.setAttribute('aria-label', GRIP_SAY[stop]);
    if (SITE.name === 'mo') setTimeout(clearEdge, 260);
  }
  function wireSheet(grip) {
    let drag = null, dragged = false;
    const shownNow = () => Math.max(0, innerHeight - pane.getBoundingClientRect().top);
    grip.addEventListener('pointerdown', (e) => {
      if (wide.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
      dragged = false;
      drag = { y0: e.clientY, base: stopPx(S.sheet), from: shownNow(), last: e.clientY, t: performance.now(), v: 0, moved: false };
      if (grip.setPointerCapture) grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = e.clientY - drag.y0;
      if (!drag.moved && Math.abs(dy) < 6) return;
      if (!drag.moved) { drag.moved = true; pane.classList.add('cp-dragging'); }
      const now = performance.now();
      drag.v = (e.clientY - drag.last) / Math.max(1, now - drag.t); drag.last = e.clientY; drag.t = now;
      // the sheet's edge stays under the finger, between the peek and the full sheet: only its transform moves
      const want = Math.min(stopPx('full'), Math.max(stopPx('peek'), drag.from - dy));
      pane.style.setProperty('--cp-drag', `${Math.round(drag.base - want)}px`);
    });
    const end = () => {
      const d = drag; drag = null;
      if (!d || !d.moved) return;
      // the click a mouse's drag ends with is not a tap; a finger's drag ends with none, and the next Enter is a tap
      dragged = true;
      setTimeout(() => { dragged = false; }, 0);
      const shown = shownNow(), px = Object.fromEntries(STOPS.map((s) => [s, stopPx(s)]));
      let to = STOPS.slice().sort((a, b) => Math.abs(px[a] - shown) - Math.abs(px[b] - shown))[0];
      // a quick flick goes on to the next stop its way
      if (d.v < -0.45) to = STOPS.find((s) => px[s] > shown + 8) || 'full';
      else if (d.v > 0.45) to = STOPS.slice().reverse().find((s) => px[s] < shown - 8) || 'peek';
      pane.classList.remove('cp-dragging');
      pane.style.removeProperty('--cp-drag');
      sheetStop(to);
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('click', () => { if (dragged) { dragged = false; return; } sheetStop(NEXT_STOP[S.sheet] || 'full'); });
    grip.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const i = STOPS.indexOf(S.sheet);
      sheetStop(STOPS[Math.max(0, Math.min(STOPS.length - 1, i + (e.key === 'ArrowUp' ? 1 : -1)))]);
    });
    // (the sheet's scroll-padding keeps a focused control in its part on the screen; the peek is raised to half, which has room to read)
    pane.addEventListener('focusin', (e) => {
      if (wide.matches || S.sheet !== 'peek' || !e.target.matches || !e.target.matches(':focus-visible')) return;
      if (e.target.getBoundingClientRect().bottom > innerHeight - 4) sheetStop('half');
    });
    sheetStop('half');
  }
  function build() {
    layout = document.querySelector(SITE.layout);
    if (!layout || layout.querySelector('.cp-pane')) return !!layout;
    document.body.classList.add('cp-on');
    pane = document.createElement('aside');
    pane.className = 'cp-pane'; pane.setAttribute('aria-label', 'Commentary beside the text');
    pane.innerHTML = `
      <header class="cp-top"><p class="cp-eyebrow">Commentary</p><h2 class="cp-ref"></h2>${SITE.name === 'mo' ? '<button type="button" class="sd-close cp-close" aria-label="Close verse panel" hidden>Close</button>' : ''}</header>
      <div class="cp-head">
        <div class="cp-pickwrap">
          <div class="cp-cur"><div class="cp-cur-id"><span class="cp-what"></span><span class="cp-who">Commentary</span></div>
            <button type="button" class="cp-pick" aria-expanded="false" aria-controls="cpList">Change</button></div>
          <div class="cp-keys" role="group" aria-label="Key commentaries on this chapter"></div>
          <div class="cp-list" id="cpList" role="region" aria-label="Every commentary on this chapter" hidden></div>
        </div>
        <div class="cp-lang" role="group" aria-label="Language of the commentary">
          <button type="button" data-lang="en" aria-pressed="true">English</button><button type="button" data-lang="la" aria-pressed="false">Latin</button>
        </div>
      </div>
      <p class="cp-where" aria-live="polite"></p>
      <div class="cp-body"></div>
      <div class="cp-rec" aria-live="polite"></div>
      <div class="cp-foot">
        <label class="cp-follow"><input type="checkbox"> Follow the text</label>
        <span class="cp-held" hidden><span class="cp-held-at"></span> <button type="button" class="cp-resume" aria-label="Resume following the text">Resume</button></span>
        <span class="cp-pages"><button type="button" data-step="-1">Previous page</button><button type="button" data-step="1">Next page</button></span>
      </div>
      <p class="cp-tell" hidden><button type="button" class="cp-tell-btn">Tell us what you think</button></p>
      <i class="cp-stop" data-stop="peek" aria-hidden="true"></i><i class="cp-stop" data-stop="half" aria-hidden="true"></i><i class="cp-stop" data-stop="full" aria-hidden="true"></i>`;
    /* COMMENTARY BEFORE CREEDS (2026-11-08, owner: "run the reccomendations"; the creeds stood above the commentary, 21 articles on John
     * 1:1, and on a laptop the commentator's note began below the fold). The creeds, confessions and catechisms that cite the verse are one
     * counted row under the commentary, "Creeds, confessions and catechisms (21)", that opens in place to what the section showed before:
     * the first articles and "Show all 21" for the rest, by church. Open or shut is kept for the reader (fr_cp_creeds). */
    if (SITE.name === 'mo') {
      pane.querySelector('.cp-body').insertAdjacentHTML('afterend', `
      <section class="cp-creeds" aria-labelledby="cpCreedsH" hidden>
        <h3 class="cp-cr-h" id="cpCreedsH"><button type="button" class="cp-cr-row" aria-expanded="false" aria-controls="cpCreedsIn"><span class="cp-cr-name">Creeds, confessions and catechisms</span> <span class="cp-cr-n"></span></button></h3>
        <div class="cp-cr-in" id="cpCreedsIn" hidden>
          <p class="cp-cr-sum cp-sr" aria-live="polite"></p>
          <div class="cp-cr-body"></div>
          <button type="button" class="cp-cr-all" aria-expanded="false" hidden>Show all</button>
        </div>
      </section>`);
    }
    layout.appendChild(pane);
    // the pane needs room: widen the column the reader sits in while it is open (the text keeps its measure)
    for (let a = layout; a && a !== document.body; a = a.parentElement) {
      const mw = parseFloat(getComputedStyle(a).maxWidth);
      if (mw && mw < 1300) { a.dataset.cpMw = a.style.maxWidth || ''; a.style.maxWidth = 'min(1380px, 100%)'; }
    }
    const tabs = document.createElement('div');
    tabs.className = 'cp-tabs'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Beside the text');
    tabs.innerHTML = SITE.name === 'mo'
      ? '<button type="button" data-tab="c">Commentary</button><button type="button" data-tab="s">Citations</button><button type="button" data-tab="r">Reception</button><button type="button" data-tab="h" hidden>Hymns</button>'
      : '<button type="button" data-tab="c">Commentary</button><button type="button" data-tab="r">Reception</button><button type="button" data-tab="s">Citations</button><button type="button" data-tab="h" hidden>Hymns</button>';
    // The Verse Desk, at the end of the tab row on Mere Orthodoxy's page (Ian, 2026-10-20: a button always there for opening it). The
    // row is sticky, so it stays in reach as the page scrolls; head() points it at the verse the rail is on.
    if (SITE.name === 'mo') tabs.insertAdjacentHTML('beforeend', '<a class="btn cp-desk" href="/the-faith-received/scripture/desk/">Verse Desk</a>');
    pane.prepend(tabs);
    /* THE PHONE'S SHEET (2026-10-23, owner: "This is a mess do a design pass on mobile for this for MereO"). Under 900px the pane is a
     * sheet over the text (commentary-pane.css) with a grip at its top (wireSheet, below); the key commentaries are one row that scrolls
     * sideways, its edges fading where it runs on; and a control the site floats at the left edge of the screen (its text-to-speech
     * pill) is kept clear of the sheet's words. The grip is drawn only on a phone. (2026-11-08) The Faith Received's sheet, the same pane
     * under 900px, has the grip and its stops too. */
    pane.insertAdjacentHTML('afterbegin', '<button type="button" class="cp-grip"><span aria-hidden="true"></span></button>');
    wireSheet(pane.querySelector('.cp-grip'));
    if (SITE.name === 'mo') {
      const keysEl = pane.querySelector('.cp-keys'), tabsEl = pane.querySelector(':scope > .cp-tabs');
      keysEl.addEventListener('scroll', () => keyEdges(keysEl), { passive: true });
      // the views' row fades at its edges the same way where it runs past the screen
      tabsEl.addEventListener('scroll', () => keyEdges(tabsEl), { passive: true });
      requestAnimationFrame(() => keyEdges(tabsEl));
      addEventListener('resize', () => { keyEdges(keysEl); keyEdges(tabsEl); clearEdge(); }, { passive: true });
      setTimeout(clearEdge, 1500); setTimeout(clearEdge, 5000);
    }
    layout.addEventListener('click', (e) => {
      const b = e.target.closest('.cp-tabs [data-tab]'); if (b) return setTab(b.dataset.tab);
      const vb = e.target.closest('.cp-rec [data-cp-verse]'); if (vb) { e.preventDefault(); return select(+vb.dataset.cpVerse); }
      const ob = e.target.closest('.cp-rec [data-cp-open]'); if (ob) { e.preventDefault(); return openNote(ob.dataset.cpOpen, +ob.dataset.cpP); }
      const more = e.target.closest('.cp-rec .cp-more');
      if (more) { more.parentElement.querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; }); more.remove(); return; }
      const crMore = e.target.closest('.cp-creeds .cp-more');
      if (crMore) { const ul = crMore.previousElementSibling; if (ul) ul.querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; }); crMore.remove(); return; }
      if (e.target.closest('.cp-creeds .cp-cr-row')) { S.creedsOpen = !S.creedsOpen; store.set('fr_cp_creeds', S.creedsOpen ? '1' : '0'); creedsRow(); return; }
      if (e.target.closest('.cp-creeds .cp-cr-all')) { CF.open = !CF.open; creeds(); return; }
      if (e.target.closest('.cp-creeds .cp-cr-retry')) { creeds(); return; }
      if (e.target.closest('.cp-resume')) { resume(); return; }
      if (e.target.closest('.cp-tell-btn')) { tell(); return; }
      const ex = e.target.closest('.cp-expand');
      if (ex) { const f = ex.parentElement.querySelector(`.cp-fold[data-cp-fold="${ex.dataset.cpExpand}"]`); if (f) f.hidden = false; ex.remove(); }
    });
    pane.querySelector('.cp-follow input').checked = S.follow;
    // (2026-11-08) Follow turned on (or off and on again) lets go of the verse a pick held and goes to the verse being read
    pane.querySelector('.cp-follow input').onchange = (e) => { S.follow = e.target.checked; store.set('fr_cp_follow', S.follow ? '1' : '0'); if (S.follow) resume(); else paintHeld(); };
    pane.querySelectorAll('.cp-lang button').forEach((b) => { b.onclick = () => { S.lang = b.dataset.lang; store.set('fr_cp_lang', S.lang); paint(); }; });
    const pick = pane.querySelector('.cp-pick'), list = pane.querySelector('.cp-list');
    // Change opens every commentary on the chapter in place (the directory, scripture-verse-rail.js), drawn as it opens
    pick.onclick = () => setDir(list.hidden);
    const closeList = () => setDir(false);
    // a key chosen from the keyboard keeps the focus on that key (the strip is drawn again for the commentary chosen)
    pane.querySelector('.cp-keys').onclick = (e) => {
      const more = e.target.closest('.cp-keys-more');
      if (more) { S.restOpen = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(S.restOpen)); const r = pane.querySelector('.cp-keys-rest'); if (r) r.hidden = !S.restOpen; return; }
      const b = e.target.closest('[data-slug]'); if (!b) return;
      const { slug } = b.dataset, kept = document.activeElement === b;
      closeList(); pickWork(slug);
      const nb = kept && [...pane.querySelectorAll('.cp-key')].find((x) => x.dataset.slug === slug); if (nb) nb.focus();
    };
    // (10-31) the pointer resting on the pane holds the commentary where it is while the page scrolls under it
    pane.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') S.overPane = true; });
    pane.addEventListener('pointerleave', () => { S.overPane = false; if (watch.settle) { clearTimeout(watch.t); watch.t = setTimeout(watch.settle, 150); } });
    // Close (Scripture page only): the same way out as the Citations panel's, which the reader's script carries out
    const closeBtn = pane.querySelector('.cp-close');
    if (closeBtn) closeBtn.onclick = () => window.dispatchEvent(new Event('sd:close-verse'));
    // Escape shuts the open list of commentaries first (after its find box is cleared); the reader's own Escape then closes the verse
    pane.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { closeList(); pick.focus(); e.stopPropagation(); } });
    pane.querySelectorAll('.cp-pages button').forEach((b) => { b.onclick = () => step(+b.dataset.step); });
    // (2026-11-08) a phone turned to a wide screen leaves the sheet where it was dropped: no drag is left on it; a screen narrowed to a
    // phone's measures the sheet's top again (sheetStop)
    wide.addEventListener('change', () => { pane.classList.remove('cp-dragging'); pane.style.removeProperty('--cp-drag'); if (!wide.matches) sheetStop(S.sheet); setTab(S.tab, true); });
    /* ONE LIST (2026-11-08, owner: "run the reccomendations"): the page's own bar button ("Commentaries (107)", scripture-dev.js) opens
     * this pane's list of the chapter's commentaries, the one Change opens, and says how many it holds; the page's second list is left
     * to a page without the pane */
    const lb = SITE.listButton && document.querySelector(SITE.listButton);
    if (lb) { lb.dataset.cpList = '1'; lb.dataset.cpWas = lb.getAttribute('aria-controls') || ''; lb.setAttribute('aria-controls', 'cpList'); lb.setAttribute('aria-expanded', 'false'); }
    S.creedsOpen = store.get('fr_cp_creeds', '0') === '1';
    setTab(S.tab, true);
    return true;
  }

  // the rail's views; Citations is the site's own verse panel, shown in the rail's place; Hymns (10-22) is drawn where Reception is
  // (.cp-rec), so the pane's styles for that view serve it, and only where the chapter has hymns
  function setTab(t, quiet) {
    if (t === 'h' && !S.hymns.length) t = 'c';
    S.tab = t;
    pane.dataset.tab = t === 'h' ? 'r' : t;
    pane.dataset.view = t;
    // On a wide screen Citations is the page's sidebar, shown in the rail's place. On a phone the sidebar is not in the page: the
    // verse panel opens under the verse in the text, so there the sheet shrinks to its tabs and the panel is brought into view.
    const phone = SITE.name === 'mo' && !wide.matches;
    document.body.classList.toggle('cp-src', t === 's' && !phone);
    document.body.classList.toggle('cp-peek', t === 's' && phone);
    if (t === 's' && phone && !quiet) {
      let panel = document.querySelector('.sd-panel');
      // (2026-11-08) the verse opened for its citations is the one the pane is on, not a new pick: the address is only rewritten
      if (!panel) { const b = SITE.pick(S.verse || 1); if (b) { S.quiet = true; b.click(); S.quiet = false; } panel = document.querySelector('.sd-panel'); }
      if (panel) panel.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    layout.querySelectorAll('.cp-tabs [data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tab === t)));
    head();
    if (t === 'r') paintRec();
    if (t === 'h') paintHymns();
    if (t === 's' && SITE.name === 'tfr') {
      const side = layout.querySelector(SITE.side), b = SITE.pick(S.verse || 1);
      if (side && side.hidden && b) { S.quiet = true; b.click(); S.quiet = false; }
    }
  }
  // the label and the large heading over each view, as the Citations view sets its own: "COMMENTARY / Genesis 1:1"
  function head() {
    if (!pane) return;
    const w = where(); if (!w) return;
    const name = refName(w);
    pane.querySelector('.cp-eyebrow').textContent = S.tab === 'r' ? 'Reception history' : S.tab === 'h' ? 'Hymns' : (S.verse ? 'Commentary on this verse' : 'Commentary');
    // (2026-11-08) Close while the page has a verse chosen: the address can name the verse the text was followed to, with none chosen
    const cb = pane.querySelector('.cp-close'); if (cb) cb.hidden = !SITE.selected();
    pane.querySelector('.cp-ref').textContent = S.verse ? `${name} ${w.ch}:${S.verse}` : `${name} ${w.ch}`;
    desk();
    paintHeld();
  }
  /* FOLLOW THE TEXT, BUT PINNED AFTER A CHOICE (2026-11-08, owner: "run the reccomendations"). The pane follows the verse at the reading
   * line; once the reader picks a verse (in the text, or the Reception's verses) or a commentary (a key, a row of the list, a row elsewhere
   * on the page), it stays there until the next pick, however the page is scrolled: before, the first turn of the wheel handed it back, and
   * a commentary picked to be read was gone at the next verse. Beside Follow the text the foot says so ("Pinned to 1:5.") with the way back
   * to following (Resume); Follow turned on again, a verse shut and a new chapter let go too. */
  function paintHeld() {
    const el = pane && pane.querySelector('.cp-held'); if (!el) return;
    const w = where(), on = !!(S.follow && S.pin && S.verse && w);
    el.hidden = !on;
    if (on) el.querySelector('.cp-held-at').textContent = `Pinned to ${w.ch}:${S.verse}.`;
  }
  function resume() {
    S.pin = false; S.hold = false;
    paintHeld();
    if (S.follow && watch.settle) watch.settle(true);
  }
  // every copy of the Verse Desk button (the rail's and the one cloned into the Citations panel) opens the verse the rail is on
  function desk() {
    const w = where(), M = window.MOScriptureDev;
    if (!w || !w.bk || !M || !M.deskHref) return;
    const v = S.verse || w.v || 1, sel = document.querySelector('[data-sd-translation]');
    const t = (sel && sel.value) || new URLSearchParams(location.search).get('t') || '';
    const href = M.deskHref(w.bk, w.ch, v, t), label = `Open the Verse Desk for ${refName(w)} ${w.ch}:${v}`;
    document.querySelectorAll('.cp-tabs .cp-desk').forEach((a) => { a.href = href; a.setAttribute('aria-label', label); });
  }
  // a verse chosen from the rail: as if clicked in the text (the site's panel follows), brought to the reading line
  function select(v) {
    const b = SITE.pick(v), el = SITE.verseEl(v);
    S.pin = true;
    if (el) el.scrollIntoView({ block: SITE.name === 'mo' && !wide.matches ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (b) b.click(); else pickVerse(v);
  }
  // a commentary's note on the verse, from the Reception view: that commentary, at that note, in the Commentary view
  function openNote(slug, p) {
    let c = S.list.find((x) => x.slug === slug);
    if (!c) {
      const m = S.meta[slug] || {};
      c = { slug, a: m.a || '', t: m.t || slug, notes: {}, rows: {}, open: null }; S.list.push(c);
    }
    if (!(S.verse in c.notes)) c.notes[S.verse] = p;
    S.pin = true; S.hold = false; S.placed = true;
    setTab('c'); choose(slug);
    remember(true);
  }
  // a verse the reader picks (in the text, from the keyboard, or the Reception's verses): the pane goes to it and stays (2026-11-08)
  function pickVerse(v) {
    S.pin = true; S.hold = false; S.placed = true;
    show(v, true);
    remember(!S.quiet);
  }
  /* THE ADDRESS AND BACK (2026-11-08, owner: "run the reccomendations"). The verse and the commentary read beside it are in the address
   * (Mere Orthodoxy ?ref=<book>.<ch>.<v>&cp=<slug>, The Faith Received #b/<book>/<ch>?v=<v>&cp=<slug>; SITE.address), so a link opens them
   * and Back goes to the last ones. A pick of the reader's own adds a history entry (push); following the text, the commentary the pane
   * opens by itself and a set's other volume for the verse only replace the entry. A verse picked in the text has had the address
   * rewritten by the page's own script as the click went through (its verse, without the commentary): the address it had before
   * (S.before, read as the click began, with its entry's state) is put back first, so Back finds it. The entry's state carries the
   * commentary too ({cp}): The Faith Received's router draws a chapter it has in hand, rewriting the address without cp=, before the
   * pane hears the Back, and the event's state is still the entry's. Never in the way of the reading: an error here is logged. */
  function remember(push) {
    const { before, beforeState } = S;
    S.before = ''; S.beforeState = null;
    try {
      const w = where(); if (!w || !S.cur || !pane) return;
      const { slug } = S.cur, next = SITE.address(w, S.placed ? S.verse : 0, slug), now = () => `${location.pathname}${location.search}${location.hash}`;
      if (push && before && before !== now()) history.replaceState(beforeState, '', before);
      const st = history.state && typeof history.state === 'object' ? history.state : {};
      if (next === now()) { if (st.cp !== slug) history.replaceState({ ...st, cp: slug }, '', next); return; }
      history[push ? 'pushState' : 'replaceState']({ ...st, cp: slug }, '', next);
    } catch (err) { console.error('Scripture pane: the address could not be written', err); }
  }

  /* SERMONS AND HYMNS ON THE PASSAGE (10-22, owner: "make sure we collect everything rank it properly ... and also make sure this is in
   * english"; "have hymns be online in option too"). v1/scripture/preach/<book>.json (The Faith Received's
   * runs/scripture_keys_1019/preach_1022/build_preach.py, from its sermons page's indexes): the sermons, homilies and hymns whose own
   * heading or opening names a passage of the chapter, each at its page, the heading in English with the printed one beside it. A psalm
   * from a Vulgate source is filed under its Hebrew number and never matched to a verse. The sermons join the list (a work of its own,
   * kd "sermons", unless the work is already there); the hymns are a view of their own, offered only where the chapter has any. */
  const preachOf = (book) => json(`${BASE}/v1/scripture/preach/${book}.json`).catch(() => null);
  const preachRow = (r) => ({ slug: r[0], p: r[1], t: r[2], tl: r[3] || '', a: r[4] || '', tr: r[5] || '', year: r[6] || null, v1: r[7] || null,
    v2: r[8] || null, theme: r[9] || '', ref: r[10] || '', first: r[11] || '', vul: r[12] === 'v', fl: r[13] || null });
  // a sermon on the verse: its heading names the verse (never one in the Vulgate's count of a psalm)
  const serOn = (x, v) => !!(v && x.v1 && !x.vul && x.v1 <= v && v <= (x.v2 || x.v1));
  const SER_SHELF = { 'Greek Fathers': 'gf', 'Latin Fathers': 'pl', 'Eastern Fathers': 'po', 'Humanism & Law': 'hl', 'Humanism and Law': 'hl' };
  function addSermons(list, rows, pr) {
    const by = new Map(list.map((c) => [c.slug, c])), works = (pr && pr.works) || {}, of = new Map();
    for (const r of rows) { const x = preachRow(r); if (!of.has(x.slug)) of.set(x.slug, []); of.get(x.slug).push(x); }
    for (const [slug, xs] of of) {
      let c = by.get(slug);
      // a work found citing the chapter whose own heading names it is a sermon on it
      if (c && c.wb === 2) { c.wb = 0; c.kd = 'sermons'; }
      if (!c) {
        const [t, vol] = String(works[slug] || '').split(' · '), m = S.meta[slug] || {};
        if (vol && /^(?:P[LGO]\s*\d+|(?:Vol|Tom|Tomus|Pars|Part)\.?\s+[0-9IVXLC])/i.test(vol)) S.vols.set(slug, vol);
        c = { slug, a: m.a || xs[0].a, t: t || m.t || slug, notes: {}, rows: {}, open: null, sh: X_SHELF[xs[0].tr] || SER_SHELF[xs[0].tr] || famShelf(slug) || 'x',
          wb: 0, score: 0, kd: 'sermons', born: xs[0].fl || xs[0].year || null };
        list.push(c); by.set(slug, c);
      }
      c.ser = xs;
    }
  }
  // the hymns on the chapter, those on the verse first (scripture-verse-rail.js)
  function paintHymns() {
    const box = pane && pane.querySelector('.cp-rec'), w = where(), VR = window.FRVerseRail; if (!box || !w) return;
    if (!VR || !VR.hymns) { box.innerHTML = '<p class="cp-empty">The hymns could not be drawn.</p>'; return; }
    // (2026-11-08, from The Faith Received's own copy of this file) there, the way to every hymn on the book on its Sermons and Hymns page
    // (its address names the book as its index does: /sermons#hymns/book/Psalms)
    const hb = SITE.name === 'tfr' && S.preach && S.preach.hb;
    box.innerHTML = VR.hymns(S.hymns, { name: refName(w), ch: w.ch, verse: S.verse || 1, read: SITE.read, pg: pgOf,
      all: hb ? `/sermons#hymns/book/${encodeURIComponent(hb)}` : '', allLabel: hb ? `Every hymn on ${hb} in Sermons and Hymns` : '' });
    box.scrollTop = 0;
  }

  function paintRec() {
    const box = pane && pane.querySelector('.cp-rec'), w = where(); if (!box || !w) return;
    const {rec} = S, n = S.verse || 1, rv = rec && rec.verses && rec.verses[String(n)];
    const name = refName(w);
    const all = Object.entries((rec && rec.verses) || {}).map(([k, x]) => [+k, x.works || 0]);
    const most = all.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 6);
    const mostHTML = most.length ? `<nav class="cp-rec-most" aria-label="Most cited verses of ${esc(name)} ${esc(w.ch)}"><span>Most cited</span>${most.map(([k, x]) =>
      `<button type="button" data-cp-verse="${k}"${k === n ? ' aria-current="true"' : ''}>${esc(w.ch)}:${k}<small>${fmt(x)}</small></button>`).join('')}</nav>` : '';
    if (!rec) { box.innerHTML = '<p class="cp-empty">The reception history of this chapter is not yet available.</p>'; return; }
    if (!rv) { box.innerHTML = `${mostHTML}<header class="vr-rec-head"><h3>${esc(name)} ${esc(w.ch)}:${n}</h3><p class="vr-count">No page in the library cites this verse yet.</p></header>`; return; }
    /* RECEPTION, ORGANIZED (10-21, scripture-verse-rail.js): one line of counts, the century strip, the commentaries on the verse
     * (each author once, keys first, then by tradition), each period's witnesses by standing with the gist behind the row and the
     * rest of the period one click away in Citations; one methodology line for the view. */
    const VR = window.FRVerseRail, keys = [...curated(w.book), ...keySetsOn()], keySet = new Set(keys.map((c) => c.slug));
    const ns = Object.entries(rv.notes || {}).map(([slug, p]) => {
      const c = S.list.find((x) => x.slug === slug) || S.meta[slug] || {};
      return { slug, p, a: c.a || '', t: c.t || slug, sh: c.sh || '' };
    });
    const cfg = { name, ch: w.ch, v: n, read: SITE.read, rankOf, tradOf, keySet, keyOrder: keys.map((c) => c.slug), era: ERA, show: 6 };
    box.innerHTML = VR.reception.head(rv, ns, cfg) + VR.reception.strip(rv.strip || []) + VR.reception.notes(ns, cfg) + VR.reception.eras(rv.eras || [], cfg)
      + mostHTML + VR.reception.foot('Each page that cites the verse is dated by its author\'s life. The gists are machine-written from the pages.'); // MereO delta (2026-11-18): two sentences, not a tail and a semicolon
    VR.wire(box, { era(id) { setTab('s'); window.dispatchEvent(new CustomEvent('fr-verse-citations', { detail: { era: id, verse: n } })); } });
    box.scrollTop = 0;
  }
  // ── creeds, confessions and catechisms that cite the verse ────────────────────────────────────────────────────────────────
  // Built by scripts/build-confession-proofs.mjs from the documents' own text, one file per chapter (confession-proofs/<book>/<ch>.json).
  // v: the articles that print a verse ({ "1": [[article, words], ...] }), c: the articles that cite the chapter as a whole, a: the
  // article table [document, label, page, title, paragraph], x: the words each stands behind ("clause<TAB>what follows the citation";
  // a leading \u0001 says the words are an opening with its citations taken out, which the reader cannot mark). index.json lists the
  // documents and which chapters have a file, so a chapter with none is never asked for.
  const CF = { dir: '/assets/data/faith-received/confession-proofs/', chapters: new Map(), index: null, token: 0, open: false };
  // the churches in the order the history reads them (the creeds and confessions page sets them the same way)
  const CF_RANK = ['The Whole Church', 'Early church', 'Ecumenical', 'Orthodox', 'Eastern Orthodox', 'Oriental Orthodox', 'Roman Catholic', 'Waldensian',
    'Bohemian Brethren', 'Protestant', 'Lutheran', 'Reformed', 'Continental Reformed', 'Anglican', 'Presbyterian', 'Congregational',
    'Baptist', 'Anabaptist', 'Remonstrant', 'Arminian', 'Methodist'];
  const cfUrl = (f) => {
    const path = `${CF.dir}${f}`;
    return window.moDataUrl ? window.moDataUrl(path) : window.moAssetUrl ? window.moAssetUrl(path) : path;
  };
  // moDataUrl keys a file by the theme version and the HOUR, so a file whose shape changed within the hour (index.json went from
  // {books} to {chapters} between two deploys) is served from the edge in its old shape until the hour turns: every creeds box
  // said "could not be loaded". A file that is not the shape this code reads is asked for once more under a key of its own.
  const cfLoad = (f, shaped) => json(cfUrl(f)).then((d) => (shaped(d) ? d : json(`${CF.dir}${f}?cb=${Date.now()}`)))
    .then((d) => { if (!shaped(d)) throw new Error(`${f}: not the expected shape`); return d; });
  const cfIndex = () => CF.index || (CF.index = cfLoad('index.json', (d) => d && d.chapters && d.docs).catch((e) => { CF.index = null; throw e; }));
  const cfChapter = (book, ch) => {
    const k = `${book}/${ch}`;
    if (!CF.chapters.has(k)) CF.chapters.set(k, cfLoad(`${k}.json`, (d) => d && d.a && (d.v || d.c)).catch((e) => { CF.chapters.delete(k); throw e; }));
    return CF.chapters.get(k);
  };
  const cfRank = (c) => { const i = CF_RANK.indexOf(c); return i < 0 ? CF_RANK.length : i; };
  // the history's order: the church, then the year
  const cfOrder = (docs, d) => (p, q) => { const a = docs[d.a[p[0]][0]], b = docs[d.a[q[0]][0]]; return cfRank(a.c) - cfRank(b.c) || a.y - b.y; };
  // the words a link asks the reader to mark: the clause itself (the reader marks a whole phrase of 24 characters or more)
  const cfPhrase = (x) => {
    if (String(x).startsWith('\u0001')) return '';
    const t = String(x).split('\t')[0].replace(/^…\s*/, '').trim();
    return t.length >= 24 ? t.slice(0, 110).replace(/\s+\S*$/, '') : '';
  };
  // the reader numbers a page's paragraphs b<page>-<n>: the link goes to the paragraph that cites the verse
  const cfHref = (slug, r, x) => {
    const base = SITE.read(slug, r[2]), hl = cfPhrase(x), i = base.indexOf('#');
    return `${base.slice(0, i < 0 ? base.length : i)}${hl ? `&hl=${encodeURIComponent(hl)}` : ''}#b${encodeURIComponent(r[2])}-${r[4] || 0}`;
  };
  const cfWords = (x) => {
    const raw = String(x), [clause, tail] = (raw.startsWith('\u0001') ? raw.slice(1) : raw).split('\t');
    return clause ? `${/^[a-z]/.test(clause) ? '… ' : ''}${clause}${tail ? ` ${tail}` : ''}` : '';
  };
  function cfRow(d, docs, r, x, hid) {
    const doc = docs[r[0]], t = r[3] && r[3] !== doc.t ? r[3] : '', words = cfWords(d.x[x]);
    const meta = [doc.c, doc.y ? String(doc.y) : '', doc.u, t].filter(Boolean).map(esc).join(dot);
    return `<li class="cp-row-li cp-wit"${hid ? ' hidden' : ''}><a class="cp-row-t" href="${esc(cfHref(doc.s, r, d.x[x]))}">${esc(doc.t)} <span class="cp-cr-at">${esc(r[1])}</span></a>`
      + `<span class="cp-row-m">${meta}</span>${words ? `<span class="cp-w-g cp-cr-q">“${esc(words)}”</span>` : ''}</li>`;
  }
  // a list of rows, the first `show` open and the rest behind their own button (it opens only the list it follows)
  function cfList(d, docs, rows, show) {
    const li = rows.map(([a, x], i) => cfRow(d, docs, d.a[a], x, i >= show)).join('');
    return `<ul class="cp-rows">${li}</ul>${rows.length > show ? `<button type="button" class="cp-more">Show ${fmt(rows.length - show)} more</button>` : ''}`;
  }
  const cfGroup = (title, n, html, cls) => `<section class="cp-era ${cls || ''}"><h4 class="cp-era-h">${title} <small>${fmt(n)} ${n === 1 ? 'article' : 'articles'}</small></h4>${html}</section>`;
  async function creeds() {
    const box = pane && pane.querySelector('.cp-creeds'), w = where(); if (!box || !w) return;
    const tok = ++CF.token, v = S.verse || 1;
    // the last verse's list is not left in view while this one loads
    box.hidden = true;
    let docsIdx, d = null, failed = false;
    try {
      docsIdx = await cfIndex();
      if ((docsIdx.chapters[w.book] || []).includes(Number(w.ch))) d = await cfChapter(w.book, w.ch);
    } catch (err) { failed = true; console.error('Scripture pane: the creeds and confessions did not load', err); }
    if (tok !== CF.token) return;
    const body = box.querySelector('.cp-cr-body'), count = box.querySelector('.cp-cr-n');
    if (failed) {
      // a failure is said under the row, open, whatever the reader last left it at
      box.hidden = false; box.classList.remove('is-open', 'is-empty');
      count.textContent = '';
      box.querySelector('.cp-cr-all').hidden = true;
      body.innerHTML = '<p class="cp-cr-note">The creeds and confessions that cite this verse could not be loaded. <button type="button" class="cp-cr-retry">Try again</button></p>';
      creedsRow(true);
      return;
    }
    const rows = d && d.v ? (d.v[String(v)] || []).slice().sort(cfOrder(docsIdx.docs, d)) : [];
    const have = new Set(rows.map((r) => `${d.a[r[0]][0]}|${d.a[r[0]][1]}|${d.a[r[0]][2]}`));
    const whole = d && d.c ? d.c.filter((r) => !have.has(`${d.a[r[0]][0]}|${d.a[r[0]][1]}|${d.a[r[0]][2]}`)).sort(cfOrder(docsIdx.docs, d)) : [];
    if (!rows.length && !whole.length) { box.hidden = true; return; }
    const {docs} = docsIdx, name = refName(w);
    const main = rows.filter((r) => !docs[d.a[r[0]][0]].p), papal = rows.filter((r) => docs[d.a[r[0]][0]].p);
    const n = rows.length;
    box.hidden = false;
    // the row's count is the articles that print the verse ("(21)"); none on the verse, its chapter's are inside ("Show 4 citing the chapter")
    count.textContent = `(${fmt(n)})`;
    creedsRow();
    const open = CF.open && (n > 3 || whole.length || papal.length);
    box.classList.toggle('is-open', !!open);
    box.classList.toggle('is-empty', !n && !open);
    const btn = box.querySelector('.cp-cr-all');
    btn.hidden = !(n > 3 || whole.length);
    btn.textContent = open ? 'Show fewer' : n > 3 ? `Show all ${fmt(n)}` : n ? 'Show more' : `Show ${fmt(whole.length)} citing the chapter`;
    btn.setAttribute('aria-expanded', String(!!open));
    box.querySelector('.cp-cr-sum').textContent = n
      ? `${fmt(n)} ${n === 1 ? 'article cites' : 'articles cite'} ${name} ${w.ch}:${v}.`
      : `None names ${name} ${w.ch}:${v}.`;
    let html = '';
    if (!open) {
      // closed: the first three entries; on the phone's sheet two, so the commentary's note is still in the first screen
      const peek = wide.matches ? 3 : 2;
      html = main.length ? cfList(d, docs, main.slice(0, peek), peek).replace(/<button[\s\S]*$/, '') : '';
      if (!main.length && papal.length) html = cfList(d, docs, papal.slice(0, peek), peek).replace(/<button[\s\S]*$/, '');
      if (!n) html = `<p class="cp-cr-note">None names ${esc(name)} ${esc(w.ch)}:${esc(v)}.</p>`;
    } else {
      if (main.length > 6) {
        const groups = new Map();
        for (const r of main) { const c = docs[d.a[r[0]][0]].c || 'Other'; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(r); }
        html = [...groups].sort((a, b) => cfRank(a[0]) - cfRank(b[0]) || a[0].localeCompare(b[0]))
          .map(([c, rs]) => cfGroup(esc(c), rs.length, cfList(d, docs, rs, 3))).join('');
      } else if (main.length) {
        html = cfList(d, docs, main, 6);
      }
      if (whole.length) {
        html += cfGroup(`Citing ${esc(name)} ${esc(w.ch)} as a whole`, whole.length,
          `<p class="cp-era-more">They print the chapter reference without naming a verse.</p>${cfList(d, docs, whole, 3)}`, 'cp-cr-whole');
      }
      if (papal.length) html += cfGroup('Papal and other teaching documents', papal.length, cfList(d, docs, papal, 0), 'cp-cr-papal');
      if (!n) html = `<p class="cp-cr-note">None names ${esc(name)} ${esc(w.ch)}:${esc(v)}.</p>${html}`;
    }
    body.innerHTML = html;
  }
  // the creeds' row open or shut as the reader left it (2026-11-08, above); open: a failure to load is shown whatever it was left at
  function creedsRow(open) {
    const box = pane && pane.querySelector('.cp-creeds'); if (!box) return;
    const on = open === true || !!S.creedsOpen;
    box.querySelector('.cp-cr-row').setAttribute('aria-expanded', String(on));
    box.querySelector('.cp-cr-in').hidden = !on;
  }
  /* THE FEEDBACK FORM FROM THE PANE (2026-11-08, owner: "run the reccomendations"): Mere Orthodoxy's "Tell Us What You Think" tab
   * (faith-survey.js, on every page of the site) floated over the bottom corner of the pane's words. On this page it is put away
   * (commentary-pane.css) and the pane's foot opens the same form through the tab's own button, never a copy of it. The line shows only
   * while the form is on the page (a reader who sent it or turned it off has none), and the focus comes back to it when the form shuts. */
  const surveyTab = () => document.querySelector('.fr-survey [data-fr-open]');
  function paintTell() {
    const p = pane && pane.querySelector('.cp-tell'); if (!p) return;
    p.hidden = SITE.name !== 'mo' || !surveyTab();
  }
  function tell() {
    const t = surveyTab(); if (!t) { paintTell(); return; }
    const root = t.closest('.fr-survey'), btn = pane.querySelector('.cp-tell-btn');
    t.click();
    if (!root || !window.MutationObserver) return;
    // the form puts the focus in itself as it opens, while it is still hidden at the start of its slide, and the focus stays here: once
    // it is in, its first control has it
    setTimeout(() => {
      if (!root.classList.contains('is-open') || document.activeElement !== btn) return;
      const f = root.querySelector('.fr-survey-panel input, .fr-survey-panel textarea, .fr-survey-panel button'); if (f) f.focus();
    }, 320);
    if (S.tellObs) S.tellObs.disconnect();
    S.tellObs = new MutationObserver(() => {
      if (root.classList.contains('is-open') && root.isConnected) return;
      S.tellObs.disconnect(); S.tellObs = null;
      const a = document.activeElement;
      if (btn && btn.isConnected && (!a || a === document.body || root.contains(a))) btn.focus({ preventScroll: true });
    });
    S.tellObs.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // each verse number carries how much reception it has (a quiet mark in the text: four steps of the chapter's own range)
  function heat() {
    const vs = (S.rec && S.rec.verses) || {}, max = Math.max(1, ...Object.values(vs).map((x) => x.works || 0));
    for (const [k, x] of Object.entries(vs)) {
      const el = SITE.heatEl(+k); if (!el) continue;
      const r = Math.sqrt((x.works || 0) / max);
      el.dataset.cpHeat = r > 0.75 ? '4' : r > 0.5 ? '3' : r > 0.28 ? '2' : x.works ? '1' : '0';
    }
  }

  // "Weimar Edition: Writings, Volume 40.2" → "WA 40.2" beside the piece's name; a volume title with no number ("Works") says nothing
  const volShort = (t) => (/\d/.test(t || '') ? String(t).replace(/^Weimar Edition: Writings, Volume\s*/i, 'WA ').replace(/^Weimar Edition: (.+?), Volume\s*/i, 'WA $1 ') : '');
  /* THE CATALOGUE'S VOLUME AND FULL TITLE (The Faith Received; ported 2026-11-08 from its own copy of this file). Where the Scripture page
   * has already read the library's catalogue (window.FRScripture.catalogue, never fetched for this), a work is named with its volume
   * ("PL 114", "Vol. 15") and its full title: the map cuts some titles short ("Commentary on Matthew, Homilies 1-44 (Commentarius in
   * Sanctum Matthæum, homiliae"). Mere Orthodoxy's page has no such catalogue, and nothing there changes. */
  const CAT = { vols: new Map(), titles: new Map(), asked: false };
  const volLabel = (v) => {
    const m = /^(?:P[LGO]\s*\d+|(?:Vol|Tom|Tomus|Pars|Part|Band)\.?\s+[0-9IVXLCivxlc]+(?:\.\d+)?(?:,?\s+(?:pars|part)\s+[a-z0-9]+)?)/i.exec(String(v || '').trim());
    return m ? m[0] : '';
  };
  const catVol = (slug) => volLabel(CAT.vols.get(slug));
  function fullTitles() {
    for (const c of S.list) {
      const full = CAT.titles.get(c.slug), t = String(c.t || '').replace(/…$/, '').trim();
      if (!c.vol && full && t && full.length > t.length && full.startsWith(t)) c.t = full;
    }
  }
  function readCatalogue() {
    const F = window.FRScripture;
    if (CAT.asked || SITE.name !== 'tfr' || !F || !F.catalogue) return;
    CAT.asked = true;
    F.catalogue().then((ws) => {
      for (const w of ws || []) { if (!w || !w.slug) continue; if (w.volume) CAT.vols.set(w.slug, w.volume); if (w.title) CAT.titles.set(w.slug, w.title); }
      fullTitles();
      if (pane && S.cur) nameCur();
      if (pane && listOpen()) renderDir();
    }).catch(() => { CAT.asked = false; });
  }
  /* THE KEY COMMENTARIES ON THE BOOK, CURATED (owner 10-19: "musculus' psalm commentary should show up when i go through a psalm these
   * are things that are important"). rank.json `books` lists them for the books readers open most, most needed first, each author with
   * his works in the order to open them and his year; on the chapter, each author's first work that has the chapter's page (Luther on
   * Psalm 51: his lectures of 1532, not the Summaries). Other books: the tier rule in fillList. */
  function saysOn(c) {
    if (!c || c.wb === 2) return false;
    const span = c && c.open != null && c.close != null && Number(c.close) >= Number(c.open) ? (Number(c.close) - Number(c.open) + 1) / Math.max(1, S.nv || 1) : null;
    return !!(c && (Object.keys(c.notes).length || c.collected || (c.touch || 0) >= Math.max(3, Math.ceil((S.nv || 0) / 4)) || (c.open != null && (span == null || span >= 0.08))));
  }
  /* THE GLOSS AMONG THE KEYS (10-28, owner: "how come gloss doesn't show up on the commentaries at the top?"): a whole-Bible set the
   * registry marks as a key (sets.json `key`: the year it stands at among the keys; the Glossa Ordinaria, c. 1100) is a key on every
   * chapter where its volume says something, in the book's row and among the Reception's keys; it keeps its button with the sets too */
  function keySetsOn() {
    const out = [];
    // (10-28 key audit) the span test aside: Migne's abridged Gloss gives many chapters a column or less, and its page there is its gloss
    for (const { s, c } of setsOn(S.list, S.verse || 1)) if (s.key && c && c.wb !== 2 && (c.open != null || Object.keys(c.notes).length || c.collected)) { if (!c.born) c.born = s.key; out.push(c); }
    return out;
  }
  // whether the map's chapters for a work on the book take in this chapter (null where the map gives it none, or one without a start)
  const mapCovers = (x) => {
    const ch = Number((where() || {}).ch), r = (S.mapRange || {})[x.slug] || [];
    return !r.length || r.some(([a]) => !(a > 0)) ? null : r.some(([a, b]) => ch >= a && ch <= b);
  };
  // a work found treating this chapter on one page whose own chapters on the book lie elsewhere on the map: Owen's third volume (Hebrews
  // 6-10) on Hebrews 12, whose page there (p. 247) is on Christ's intercession and cites 12:1, 2, 5 and 15 (owner 2026-11-07 QA)
  const treatsElsewhere = (x) => !!x.treats && mapCovers(x) === false;
  function curated(book) {
    const out = [];
    // (10-31, owner: "where is the whole owens hebrews comm, open up to where he deals wirth heb 12") a volume that only treats this
    // chapter on a page, its own chapters on the book lying elsewhere on the map (Owen's third volume, Hebrews 6-10, on Hebrews 12), is
    // no key here; it stays in the list of every commentary
    const elsewhere = treatsElsewhere;
    for (const [, slugs, born] of (RANK.books[book] || [])) {
      const have = slugs.map((s) => S.list.find((c) => c.slug === s)).filter(Boolean).filter((x) => !elsewhere(x));
      // (10-28 key audit) a volume of its own (a page or notes on the chapter) before a page that only cites it (wb 2): Luther on Psalm 51
      // opens his 1532 lectures (WA 40.2), not a citation in the Operationes (WA 5); a citing page alone never makes a key stand (saysOn)
      const own = have.filter((x) => x.wb !== 2), placed = own.filter((x) => !x.hit);
      const c = placed.find((x) => x.open != null) || placed.find((x) => Object.keys(x.notes).length) || own.find((x) => x.open != null)
        || own.find((x) => Object.keys(x.notes).length) || own[0] || have[0];
      // (10-25, owner: "change if there's no commentator, like Augustine on Romans") a key stands on the chapter only when it has a
      // note in it, or touches a good part of it (a verse in four, three at least), or the map gives the chapter room in the work:
      // a page per twelve verses or more (Calov's one page on Psalm 13 stays; Augustine's Exposition of Propositions, under a column
      // for Romans 3's thirty-one verses, does not). A chapter with no page after it (the book's last, a sermon on the pericope) is
      // taken at the map's word.
      if (c && saysOn(c)) { c.born = born; out.push(c); }
    }
    return out;
  }
  const cenOf = (c) => (RANK.works[c.slug] || [])[2] || 99;
  // the traditions in the order the list gives them (owner 10-20: "organize by tradition"; Musculus under Reformed (continental)); the
  // shelf is the Patrologia's (Peter Lombard and Haymo on the Latin Fathers' shelf): a Latin writer from the 8th century on is listed
  // with the Medieval, a Greek from the 9th with the Byzantine
  const TRADS = [['gf', 'Greek Fathers'], ['pl', 'Latin Fathers'], ['po', 'Eastern Fathers'], ['by', 'Byzantine'], ['md', 'Medieval'],
    ['lu', 'Lutheran'], ['rf', 'Continental Reformed'], ['rc', 'Roman Catholic'], ['ed', 'English writers'], ['hl', 'Humanism and Law']];
  // The shelves also hold later editors and scholars (Daniel Heinsius on the Greek shelf, the Bollandists on the Latin), who are neither
  // Byzantine nor Medieval: Byzantine and Medieval end with the 15th century and a later writer is under "Other" ('x'). The century is
  // the list's own (S.cen), else the rank map's. In step with tradOf in scripture-dev-core.js.
  // a Father in Migne or the Patrologia Orientalis is on the shelf of his Patrologia, where the map leaves him unshelved ("x"):
  // Chrysostom, Cyril, Origen and Athanasius were filed under Other (10-21)
  const famShelf = (slug) => { const m = /^(pld|pg|po)-/.exec(slug || ''); return m ? { pld: 'pl', pg: 'gf', po: 'po' }[m[1]] : ''; };
  const tradOf = (c) => {
    let sh = c.sh || '';
    if (!sh || sh === 'x') sh = famShelf(c.slug) || sh;
    const cen = S.cen[c.slug] || (RANK.works[c.slug] || [])[2] || 0;
    if (sh === 'pl') return cen >= 16 ? 'x' : cen >= 8 ? 'md' : sh;
    if (sh === 'gf') return cen >= 16 ? 'x' : cen >= 9 ? 'by' : sh;
    return sh;
  };
  // A work whose title names one book belongs to that book's list, not the whole Bible's (Baxter's and Hammond's Psalms). In step with
  // titleBook in scripture-dev-core.js.
  const BOOK_RX = /\b(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Canticles?|Song of (?:Songs|Solomon)|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation|Apocalypse)\b/gi;
  const WHOLE_WORDS = /\b(?:all|whole|entire|every)\b|\bBible\b|\bTestaments?\b|\bGospels\b|\bScriptures?\b|\bPentateuch\b|\bEpistles\b|\bbooks\b/i;
  const namesOneBook = (t) => {
    const found = new Set();
    String(t || '').replace(BOOK_RX, (m) => { found.add(m.toLowerCase().replace(/^psalm$/, 'psalms').replace(/^(?:canticle|song).*$/, 'song')); return m; });
    return found.size === 1 && !WHOLE_WORDS.test(t || '');
  };
  // "Uncertain author (Bede?)" is a guess: filed under Other works. "Uncertain author" is anonymous, and not one author.
  const guessed = (c) => /^Uncertain author\s*\(/i.test(c.a || '');
  const anonymous = (c) => /^Uncertain author/i.test(c.a || '');
  const authorName = (c) => (anonymous(c) ? 'Uncertain author' : (c.a || ''));
  /* CITED IN COMMENTARIES ON OTHER BOOKS (owner 10-20: "where we have the commentary make a reference to a different text show up as a
   * hit"). v1/scripture/hits/<book>/<c>.json: the commentaries filed under other books (and the whole-Bible sets) that cite this
   * chapter, each at the page where it cites it most. */
  const hitsOf = (book, ch) => json(`${BASE}/v1/scripture/hits/${book}/${ch}.json`).then((d) => (d && d.hits) || []).catch(() => []);
  /* THE YEAR OF A NAME (10-22): v1/enrich/author_dates.json {authors: {name: {y, born, died, circa, fl, dates, basis, aliases}}}, 2,799
   * names as the surfaces spell them (y: the birth year, else the first attested, else the death). Read once, the first time a name has
   * no year of its own (the curated key's, the reception history's), and the lists drawn again when it comes; until then, and if it never
   * comes, the century stands. */
  let DATES = null, datesAsked = false;
  function dateYear(a) {
    if (!a) return 0;
    if (DATES) { const x = DATES.get(a); return x && Number(x.y) > 0 ? Number(x.y) : 0; }
    if (!datesAsked) {
      datesAsked = true;
      json(`${BASE}/v1/enrich/author_dates.json`).then((d) => {
        const m = new Map();
        for (const [n, x] of Object.entries((d && d.authors) || {})) { m.set(n, x); for (const al of x.aliases || []) if (!m.has(al)) m.set(al, x); }
        DATES = m;
        if (pane && S.list.length) fillList();
      }).catch(() => { DATES = new Map(); });
    }
    return 0;
  }
  // in the order their authors came: the curated key's year (Luther 1483, Bucer 1491, Musculus 1497, Calvin 1509), else his year in the
  // dates of names (10-22), else the century
  const when = (c) => c.born || dateYear(c.a) || cenOf(c) * 100 - 50;
  const aKey = (a) => { const VR = window.FRVerseRail; return VR && VR.authorKey ? VR.authorKey(a) : String(a || '').toLowerCase(); };
  // in the order their authors came, for the directory: the curated key's year, else the year the reception history gives the author
  // (his floruit), else his year in the dates of names (10-22), else the century
  // (10-31, owner: "the order is messed up") the dates of names before the reception history's year, which is a floruit or a work's date
  const whenDir = (c) => { const cen = S.cen[c.slug] || cenOf(c); return c.born || dateYear(c.a) || S.years.get(aKey(c.a)) || (cen < 99 ? cen * 100 - 50 : 9999); };
  function readYears(rec) {
    S.years = new Map();
    for (const x of Object.values((rec && rec.verses) || {})) for (const e of x.eras || []) for (const r of e.top || []) {
      const k = aKey(r.a); if (k && r.y && !S.years.has(k)) S.years.set(k, +r.y);
    }
  }
  // the verse the directory speaks of: the one in view when it was drawn, so a row's "Note on 1:2" and its Preview agree while the
  // reading line moves on beneath the list
  const listOpen = () => !!(pane && !pane.querySelector('.cp-list').hidden);
  const dirVerse = () => (listOpen() && S.dirVerse) || S.verse || 0;
  // a row's page is where its Read opens, as near as the library's index tells it before the pages are read (placeNow)
  // (10-22) keyOrder: the book's curated keys (rank.json `books`), every volume of each, in their order: the directory's first group;
  // volOf: a sermon volume's Patrologia number ("PL 131"), from the sermons index
  // (10-31) a row that opens a work at its chapter's page lands on the chapter's printed heading inside it (the reader's ?at=ch:<c>)
  const dirRead = (slug, p) => {
    const w = where() || {}, c = S.list.find((x) => x.slug === slug);
    const own = !!(c && c.open != null && Number(p) === Number(c.open) && !c.treats && c.wb !== 2 && w.ch);
    // (10-31) the chapter's opening in a book whose pagination restarts is the reader's id for that printing (map `ar`), not the first
    // page printed with the number
    const rp = own && c.ar && c.ar[w.ch] != null ? c.ar[w.ch] : p;
    return own && w.book !== 'psalms' ? SITE.read(slug, rp, `ch:${w.ch}`) : SITE.read(slug, rp);
  };
  const dirCfg = (w) => ({ cur: S.cur && S.cur.slug, verse: dirVerse(), ch: w.ch, bookName: refName(w), tradOf, when: whenDir, rankOf, volShort,
    read: dirRead, pg: pgOf, open: S.dirOpen, place: (c, v) => chapterFirst(c, placeNow(c, v), v), volOf: (slug) => S.vols.get(slug) || catVol(slug),
    keyOrder: (RANK.books[w.book] || []).flatMap(([, slugs]) => slugs || []),
    // (owner 2026-11-07, as above) the find box knows the names the keys carry ("Glossa", "Critici Sacri", "Poole, Synopsis") and the
    // sets' own titles ("The Ordinary Gloss (Glossa Ordinaria)")
    alias(c) { const s = SETS.list.find((x) => x.id === setIdOf(c.slug)); return [short(c.a), s && s.label, s && s.title].filter(Boolean).join(' '); },
    // whether the map's chapters for the work on the book take in this one (null: the map has none for it)
    covers: mapCovers });
  // a key button is pressed while its work is read, in whichever of its volumes
  const isCur = (c) => !!(S.cur && (S.cur.slug === c.slug || setOf(S.cur) === setOf(c) || (setIdOf(c.slug) && setIdOf(S.cur.slug) === setIdOf(c.slug))));
  function markKeys() {
    pane.querySelectorAll('.cp-key').forEach((b) => { const c = S.list.find((x) => x.slug === b.dataset.slug); b.setAttribute('aria-pressed', String(!!c && isCur(c))); });
    keyInView();
  }
  // the registry's sets with a volume in the chapter's list: { s, c } a set, c its volume for the verse (sermons are never a set's key)
  function setsOn(list, v) {
    const by = new Map();
    // a volume that only cites the chapter in its commentary on another book (wb 2) is not the set's commentary on it
    for (const c of list) { const id = setIdOf(c.slug); if (!id || c.kd === 'sermons' || c.wb === 2) continue; if (!by.has(id)) by.set(id, []); by.get(id).push(c); }
    const pick = (cs) => cs.find((c) => c.notes && c.notes[v] != null) || cs.find((c) => c.open != null) || cs.find((c) => Object.keys(c.notes || {}).length) || cs.find((c) => c.bookAt != null) || cs[0];
    const order = new Map(SETS.trads.map(([k], i) => [k, i]));
    return SETS.list.filter((s) => by.has(s.id)).map((s) => ({ s, c: pick(by.get(s.id)) }))
      .sort((x, y) => (order.get(x.s.trad) ?? 99) - (order.get(y.s.trad) ?? 99) || x.s.year - y.s.year);
  }
  function fillList() {
    const w = where() || {};
    const keys = curated(w.book);
    // a commentary's note on the verse known to the reception history (its exegesis rows) counts as a note here too
    const rn = ((S.rec && S.rec.verses && S.rec.verses[String(S.verse || 0)]) || {}).notes || {};
    for (const c of S.list) if (rn[c.slug] != null && S.verse && !(S.verse in c.notes)) c.notes[S.verse] = rn[c.slug];
    // the strip is for commentaries: a volume of sermons is never a key button
    const onBook = S.list.filter((c) => c.wb === 0 && c.kd !== 'sermons'), whole = S.list.filter((c) => c.wb === 1 && c.kd !== 'sermons');
    const firstsOf = (xs) => { const seen = new Set(), out = []; for (const c of xs.slice().sort((x, y) => y.score - x.score)) { const k = aKey(c.a) || c.slug; if (!seen.has(k)) { seen.add(k); out.push(c); } } return out; };
    // the key works, one click away: the book's curated keys (at most eight, the most needed), in the order they wrote; else the
    // curated key commentators (tier 1, then 2), at most five; a rule; the first two sets on the whole Bible. A chapter with neither
    // shows its first four. One button an author and one name once (10-21): the Glossa's two volumes were "Glossa, Glossa".
    const tierOf = (c) => (RANK.works[c.slug] || [])[4] || 0;
    const firsts = firstsOf(onBook);
    // (10-25, owner: "have the featured commentaries list more") sixteen, not ten: every curated key that speaks on the chapter,
    // then the chapter's other commentaries with notes on it by their standing, all in the order their authors came
    const CAP = 16;
    const book = (keys.length ? keys.slice(0, CAP) : firsts.filter((c) => tierOf(c)).sort((x, y) => tierOf(x) - tierOf(y) || y.score - x.score).slice(0, 5))
      .sort((x, y) => when(x) - when(y) || y.score - x.score);
    const seenA = new Set(), seenL = new Set();
    const keep = (c) => { const k = aKey(c.a) || c.slug, l = short(c.a); if (seenA.has(k) || seenL.has(l)) return false; seenA.add(k); seenL.add(l); return true; };
    const head = (book.length ? book : firsts.slice(0, 4)).filter(keep), tail = SETS.list.length ? [] : firstsOf(whole).filter(keep).slice(0, 6);
    for (const c of keySetsOn()) if (keep(c)) head.push(c);
    for (const c of firsts) { if (head.length >= CAP) break; if (c.kd === 'sermons' || !Object.keys(c.notes).length) continue; if (keep(c)) head.push(c); }
    head.sort((x, y) => when(x) - when(y) || y.score - x.score);
    // THE WHOLE-BIBLE SETS ON THIS CHAPTER (10-23): every set the registry knows that has a volume here, one button a set (its volumes
    // folded: the one that holds the chapter, else the one with notes on it, else where the book begins), by tradition in their order,
    // each in its author's order; a book's key commentator may stand in both rows (owner: "its ok to have things appear twice")
    const sets = setsOn(S.list, S.verse || 1);
    // (10-22, owner: "quickly go to landmark whole bible and book commentaries organized on the bar") two rows, each named once:
    // the landmark commentaries on this book, then the landmark sets on the whole Bible in their curated order
    // the 2027 design's commentator picker (js/flip/tfr-scripture.js) lists these keys by their author's year, century and work
    const keyData = (c, work) => { const cen = S.cen[c.slug] || cenOf(c); return `data-year="${Math.round(whenDir(c))}" data-cen="${cen < 99 ? cen : ''}" data-work="${esc(work)}"`; };
    const btn = (c) => {
      const work = `${c.t}${volShort(c.vol) ? ` (${volShort(c.vol)})` : ''}`;
      return `<button type="button" class="cp-key" data-slug="${esc(c.slug)}" ${keyData(c, work)} aria-pressed="${isCur(c)}" title="${esc(`${work}, ${c.a}`)}">${esc(short(c.a))}</button>`;
    };
    const row = (label, xs) => xs.length ? `<div class="cp-keys-row" role="group" aria-label="${esc(label)}"><span class="cp-keys-lab" aria-hidden="true">${esc(label)}</span>${xs.map(btn).join('')}</div>` : '';
    const setVol = (c) => volShort(c.vol) || catVol(c.slug);
    const setBtn = ({ s, c }) => `<button type="button" class="cp-key" data-slug="${esc(c.slug)}" data-set="${esc(s.id)}" ${keyData(c, s.title)} aria-pressed="${isCur(c)}" title="${esc(`${s.title}, ${s.author}${setVol(c) ? ` (${setVol(c)})` : ''}`)}">${esc(s.label)}</button>`;
    /* THE LANDMARK SETS IN SIGHT (10-31, owner on Hebrews 12: "in the scrolling of whole bible and chapter i cant see poole synopsis,
     * and the sacred critics, the order is messed up"): no key row scrolls sideways, so nothing stands past the edge. "Whole Bible"
     * holds the sets the curated standing puts first (rank.json, 94 and over: the Glossa, Lapide, the English Annotations, the Critici
     * Sacri, Poole's Synopsis and his Annotations), in the order they were printed (sets.json `year`, the work's date), and "N more
     * sets" opens the rest, by tradition, in the same order. A chapter with eight sets or fewer shows them all in the row. */
    const LAND = 94;
    const setImp = (id) => { let m = 0; for (const [slug, sid] of Object.entries(SETS.of)) if (sid === id) m = Math.max(m, (RANK.works[slug] || [])[0] || 0); return m; };
    const byYear = (x, y) => x.s.year - y.s.year || setImp(y.s.id) - setImp(x.s.id);
    const land = (sets.length <= 8 ? sets : sets.filter((x) => setImp(x.s.id) >= LAND)).slice().sort(byYear);
    const rest = sets.filter((x) => !land.includes(x));
    const restOpen = !!S.restOpen || rest.some(({ c }) => isCur(c));
    const tradRow = ([k, name]) => { const xs = rest.filter((x) => x.s.trad === k).sort(byYear); return xs.length ? `<div class="cp-keys-row cp-keys-trad" role="group" aria-label="${esc(name)}"><span class="cp-keys-sub">${esc(name)}</span><span class="cp-keys-chips">${xs.map(setBtn).join('')}</span></div>` : ''; };
    const more = rest.length ? `<button type="button" class="cp-keys-more" aria-expanded="${restOpen}" aria-controls="cp-keys-rest">${rest.length} more ${rest.length === 1 ? 'set' : 'sets'}</button>` : '';
    const wholeRow = sets.length ? `<div class="cp-keys-row cp-keys-land" role="group" aria-label="Whole-Bible commentaries"><span class="cp-keys-lab" aria-hidden="true">Whole Bible</span>${land.map(setBtn).join('')}${more}</div>` : '';
    const restRows = rest.length ? `<div class="cp-keys-rest" id="cp-keys-rest"${restOpen ? '' : ' hidden'}>${SETS.trads.map(tradRow).join('')}</div>` : '';
    pane.querySelector('.cp-keys').innerHTML = head.length + tail.length + sets.length < 2 ? '' : row(`On ${refName(w) === 'Psalm' ? 'the Psalms' : refName(w)}`, head) + row('Whole Bible', tail) + wholeRow + restRows;
    keyInView();
    if (listOpen()) renderDir();
  }
  /* THE DIRECTORY (10-21, owner: "need to be able to click into all chapter and whole bible commentaries seamlessly, and every should
   * be collapsed by tradition author expandable and previewable"; scripture-verse-rail.js): every commentary on the chapter and every
   * whole-Bible set, by tradition, then author, then work, each group shut with its count; a work reads beside the text from its row,
   * opens in the reader from its page, and previews in place. Which groups are open is kept for the chapter. */
  function renderDir() {
    const list = pane.querySelector('.cp-list'), VR = window.FRVerseRail, w = where() || {};
    if (!VR || !VR.directory) { list.innerHTML = '<p class="cp-empty">The list could not be drawn.</p>'; return; }
    S.dirVerse = S.verse || 1;
    // (2026-11-08) at its foot, the way to every commentary on the book, where the site has such a page (Mere Orthodoxy's Commentaries)
    const all = w.book && SITE.allOn(w);
    const foot = all ? `<p class="cp-list-foot"><a href="${esc(all)}">Every commentary on ${esc(refName(w) === 'Psalm' ? 'the Psalms' : refName(w))}</a></p>` : '';
    list.innerHTML = VR.directory(S.list, dirCfg(w)) + foot;
    VR.wireDirectory(list, {
      fold(id, open) { if (open) S.dirOpen.add(id); else S.dirOpen.delete(id); },
      preview,
      read(slug) { setDir(false); pickWork(slug); },
    });
  }
  /* THE KEY COMMENTARIES OPEN (owner 2026-11-07, as above): the first time the list is opened on a chapter its key commentaries are open,
   * and an author of several key or whole-Bible works has them shown (Owen's two volumes, Poole's Synopsis and Annotations), so the work
   * wanted is one click away once its group is open; what the reader shuts stays shut */
  function seedDir(w) {
    if (S.dirSeeded) return;
    S.dirSeeded = true;
    const VR = window.FRVerseRail, m = VR && VR.directoryModel ? VR.directoryModel(S.list, dirCfg(w)) : null;
    for (const g of (m ? m.groups : []).filter((x) => x.key === 'keys' || x.key === 'whole')) {
      if (g.key === 'keys') S.dirOpen.add('g:keys');
      for (const au of g.authors) if (au.works.length > 1) S.dirOpen.add(`a:${au.key}`);
    }
  }
  function setDir(open) {
    if (!pane) return;
    const list = pane.querySelector('.cp-list'), pick = pane.querySelector('.cp-pick');
    list.hidden = !open;
    pick.setAttribute('aria-expanded', String(!!open)); pick.textContent = open ? 'Hide list' : 'Change';
    // the page's bar button opens this list too (one list): it says whether it is open
    const lb = SITE.listButton && document.querySelector(SITE.listButton);
    if (lb && lb.dataset.cpList) lb.setAttribute('aria-expanded', String(!!open));
    // (2026-11-08) on the phone's sheet the list has the full screen while it is open; shut, the sheet goes back to where it was
    if (open && onSheet() && S.sheet !== 'full') { S.sheetWas = S.sheet; sheetStop('full'); }
    if (!open && S.sheetWas) { const was = S.sheetWas; S.sheetWas = ''; if (onSheet()) sheetStop(was); }
    if (open) { seedDir(where() || {}); renderDir(); requestAnimationFrame(listInView); }
  }
  // the bar button's count is the list's: the commentaries on the chapter and the sets on the whole Bible, as the list folds them
  // (the homilies and the works on other passages that cite it are counted in their own groups)
  function countList() {
    const lb = SITE.listButton && document.querySelector(SITE.listButton), n = lb && lb.dataset.cpList && lb.querySelector('[data-sd-comm-count]');
    const VR = window.FRVerseRail; if (!n || !VR || !VR.directoryModel) return;
    const m = VR.directoryModel(S.list, dirCfg(where() || {}));
    n.textContent = m && m.works ? `(${fmt(m.works)})` : '';
  }

  function nameCur() {
    // (2026-11-08) The Faith Received names the author as its verse rail does ("Theophylact, Archbishop of Bulgaria", "Bede (uncertain)"),
    // as its own copy of this file did
    const VR = window.FRVerseRail, who = (c) => (SITE.name === 'tfr' && VR && VR.properName ? VR.properName(c.a) : authorName(c));
    pane.querySelector('.cp-who').textContent = S.cur ? [who(S.cur), centuryOf(S.cur.slug)].filter(Boolean).join(dot) || 'Commentary' : 'No commentary';
    // a key set's volume named by the set too (10-28): "The Ordinary Gloss (Glossa Ordinaria): Epistle to the Romans"
    const ks = S.cur && SETS.list.find((x) => x.key && x.id === setIdOf(S.cur.slug));
    const vol = S.cur ? volShort(S.cur.vol) || catVol(S.cur.slug) : '';
    pane.querySelector('.cp-what').textContent = S.cur ? `${ks && !String(S.cur.t).includes(ks.label) ? `${ks.title}: ` : ''}${S.cur.t}${vol ? ` (${vol})` : ''}` : '';
    pane.querySelector('.cp-what').title = S.cur && S.cur.tl ? `As printed: ${S.cur.tl}` : '';
  }
  // Only the reader's own choice is remembered (fr_cp_pick): the old key held whatever opened first, Lapide for nearly everyone.
  // (2026-11-08) a work asked for by name that the chapter's list does not hold is never read as its first one: nothing changes, and
  // the caller is told (false), so a row elsewhere on the page keeps its own way to read it
  function choose(slug, mine) {
    const c = slug ? S.list.find((x) => x.slug === slug) : S.list[0];
    if (slug && !c) return false;
    S.cur = c || null;
    if (S.cur && mine) store.set('fr_cp_pick', S.cur.a);
    nameCur();
    fillList();
    S.shown = null;
    if (!S.cur) { paint(); return true; }
    show(S.verse || 1, true);
    return true;
  }
  /* ONE CLICK TO READ (owner 2026-11-07: "i keep having to preview to find a commentary and then open it too many clicks, on mobile its a
   * mess too"). A work the reader picks (a key, a row of the list, a row elsewhere on the page) is read and its note brought into view
   * once it is drawn (S.bring, the token of the show() the pick started; bring() below). The note is never brought in for the pane's own
   * moves (the opening commentary, the reading line followed). */
  // (2026-11-08) a pick holds the pane there and adds a history entry (remember); quiet: the commentary an address asks for as the page opens
  const pickWork = (slug, quiet) => {
    if (!choose(slug, true)) return false;
    S.bring = S.token;
    if (!quiet) { S.pin = true; S.hold = false; S.placed = true; remember(true); }
    return true;
  };
  // the fixed header and the rail stuck under it, over the top of the page
  const coverTop = () => {
    let b = 0;
    for (const el of document.querySelectorAll(SITE.cover)) {
      const r = el.getBoundingClientRect();
      if (r.height && r.top <= b + 1 && r.bottom > b && /fixed|sticky/.test(getComputedStyle(el).position)) b = r.bottom;
    }
    return b;
  };
  // where a scroll should leave a thing's top: under the whole chrome (header-behaviors.js keeps the header and the rail's height as the
  // page's scroll-padding), since the header comes back when the page moves up; else under what covers the top now
  const chrome = () => { const s = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop); return s > 0 ? s : coverTop(); };
  const motion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  // the phone's sheet scrolls itself: el's top to just under its pinned grip and views
  function sheetTo(el, slack) {
    const p = pane.getBoundingClientRect(), tabs = pane.querySelector(':scope > .cp-tabs');
    const under = tabs ? Math.max(0, tabs.getBoundingClientRect().bottom - p.top) : 0;
    const y = Math.max(0, pane.scrollTop + el.getBoundingClientRect().top - p.top - under - 6);
    if (Math.abs(y - pane.scrollTop) > (slack || 8)) pane.scrollTo({ top: y, behavior: motion() });
  }
  // (2026-11-08) on both sites: under 900px The Faith Received's pane is the same sheet (commentary-pane.css), and a key chosen there
  // has to bring its note into the sheet, not scroll the text behind it (its own copy of this file scrolled the sheet's text box)
  const onSheet = () => !wide.matches;
  /* THE NOTE IN SIGHT (owner 2026-11-07, as above): on a wide screen the page moves only when the note starts off the screen: its line of
   * where it is comes to the top, or, where the screen holds both, the verse comes to the top with the note's first lines under it (the
   * text and its note side by side); a scroll the pane makes is not the reader's, and the text moves with it, so the rail is held to its
   * verse (S.hold, which the reader's own scrolling lets go; a pick's S.pin stays). On the phone the sheet scrolls to the note. */
  function bring() {
    if (!pane || S.tab !== 'c') return;
    const at = pane.querySelector('.cp-where'), note = pane.querySelector('#cp-hit') || pane.querySelector('.cp-body');
    if (!at || !note || !at.getClientRects().length) return;
    if (onSheet()) { sheetTo(at); return; }
    const r = note.getBoundingClientRect();
    if (r.top >= coverTop() && r.top <= innerHeight - 120) return;
    const top = chrome() + 12, atTop = scrollY + at.getBoundingClientRect().top - top, ve = SITE.verseEl(S.verse);
    const verseTop = ve && ve.getClientRects().length ? scrollY + ve.getBoundingClientRect().top - top : -Infinity;
    const y = atTop > scrollY && verseTop < atTop && verseTop >= scrollY + r.top - (innerHeight - 240) ? verseTop : atTop;
    S.hold = true;
    scrollTo({ top: Math.max(0, y), behavior: motion() });
  }
  // the list opened by Change, in sight when it opens below the fold (owner 2026-11-07, as above): on the phone's sheet under its views
  // (2026-11-08) the sheet's part on the screen is measured, not its whole height: its stops move it partly below the screen
  function listInView() {
    const list = pane && pane.querySelector('.cp-list'); if (!list || list.hidden) return;
    if (onSheet()) { const p = pane.getBoundingClientRect(), shown = Math.min(p.bottom, innerHeight) - p.top; if (list.getBoundingClientRect().top > p.top + shown * 0.55) sheetTo(list); return; }
    const r = list.getBoundingClientRect();
    if (r.top <= innerHeight * 0.6) return;
    S.hold = true;
    scrollTo({ top: Math.max(0, scrollY + r.top - Math.max(chrome() + 12, innerHeight * 0.3)), behavior: motion() });
  }

  // ── where a commentary opens on a verse ───────────────────────────────────────────────────────────────────────────────────
  // In this order, and each says in the status line which it is:
  //   note     the library indexed the commentary's own note on the verse (or a collection holds it), or its page text carries one
  //            (a "Vers. 12." paragraph, never the run of numbered lines that reprints the chapter);
  //   page     the library files a page as discussing the verse, between the notes on the verses on either side, but the heading
  //            was not found: that page, said to be a page;
  //   later    the commentary's next note after the verse (within four verses);
  //   nearest  its closest note before (within twelve);   later again, within twelve;
  //   chapter  where the commentary opens the chapter, said to be only that.
  // Lapide on Genesis 1:1 used to open at vol. 1 p. 75, "the chapter's opening" by the devotion map: the first page of an essay on
  // the days of creation printed in his volume, which begins with the text of verses 24 to 28, with "no verse notes found".
  const paraKey = (slug, n) => `para:${slug}:${n}`;
  // a page's paragraphs in both lanes: the English if it has one, and the Latin
  function parasOf(slug, n) {
    const k = paraKey(slug, n);
    if (!cache.has(k)) {
      // a page that is not there is remembered as empty; a page that failed to load is not (it is asked for again)
      cache.set(k, page(slug, n).then((g) => (g && g.p ? [paragraphs(g.p.en), paragraphs(g.p.la)] : [[], []])).catch((err) => { console.error('Scripture pane: a page could not be read', err); cache.delete(k); return [[], []]; }));
    }
    return cache.get(k);
  }
  // the verse's words as the page prints them: the resolver reads them, and the anchor checks a note's quoted words against them (2026-11-08)
  const verseText = (v) => { const el = SITE.verseEl(v); return el ? el.textContent : ''; };
  const resolver = A ? A.createResolver(parasOf, { verseText }) : null;
  // the work's own first (collected) or indexed target, with no page to read
  const quickTarget = (v) => quickTargetOf(S.cur, v);
  // the place of a set whose map knows only where the book begins (10-22): the chapter's heading where it has been found, else the
  // book's first page
  const bookPlace = (c) => { const w = where() || {}, h = S.heads.get(`${c.slug}|${w.book}|${w.ch}`); return h ? { p: h, how: 'head' } : { p: c.bookAt, how: 'book' }; };
  /* A SERMON ON THE PASSAGE (10-22): the work's sermon whose heading names the verse (the narrowest); for a work filed with the sermons,
   * else its sermon nearest before the verse, else its first on the chapter, said to be that. A commentary keeps its own note on the
   * verse first (Chrysostom's homilies on Matthew open at his note, not at the homily's first column). Never read for verse heads. */
  function sermonAt(c, v) {
    const xs = c.ser || []; if (!xs.length) return null;
    if (c.kd !== 'sermons' && (c.notes[v] != null || (c.recNotes && c.recNotes[v] != null) || (c.collected && c.collected[v]))) return null;
    const span = (x) => (x.v2 || x.v1) - x.v1;
    const on = xs.filter((x) => serOn(x, v)).sort((a, b) => span(a) - span(b) || a.p - b.p)[0];
    if (on) return { p: on.p, how: 'sermon', v, x: on };
    if (c.kd !== 'sermons' || c.notes[v] != null) return null;
    const before = xs.filter((x) => x.v1 && !x.vul && x.v1 < v).sort((a, b) => b.v1 - a.v1 || a.p - b.p)[0];
    const x = before || xs.slice().sort((a, b) => (a.v1 || 0) - (b.v1 || 0) || a.p - b.p)[0];
    return { p: x.p, how: 'sermon-ch', x };
  }
  // the sermon's heading on its page: its first words as printed or in English, else its division word, in either language, with its
  // number ("HOMILIA I.", "Homily I.", "SERMO CXI")
  const foldHead = (s) => String(s || '').replace(/^#{1,6}\s+/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const DIV = 'sermo|sermon|homilia|homily|homilie|tractatus|tractate|concio|contio|oratio|oration|discourse|lectio|lecture|predigt|ode|hymnus|hymn';
  function headingAt(all, x) {
    const keys = [x && x.tl, x && x.t].map((s) => foldHead(s).slice(0, 16)).filter((k) => k.length >= 6);
    const i = keys.length ? all.findIndex((s) => { const f = foldHead(s); return keys.some((k) => f.startsWith(k)); }) : -1;
    if (i >= 0) return i;
    const m = new RegExp(`^\\W*(?:${DIV})\\.?\\s+([IVXLCDM]+|\\d+)\\b`, 'i').exec(String((x && (x.tl || x.t)) || ''));
    if (!m) return -1;
    const rx = new RegExp(`^(?:#{1,6}\\s+)?\\W*(?:${DIV})\\.?\\s+${m[1]}\\b`, 'i');
    return all.findIndex((s) => rx.test(s));
  }
  const clip = (s, n) => { const t = String(s || '').replace(/[.\s]+$/, ''); return t.length > n ? `${t.slice(0, n).replace(/[\s,;:]+\S*$/, '')}…` : t; };
  const sermonSay = (t, v, ch, name) => (t.how === 'sermon' ? clip(t.x.t, 120)
    : `${clip(t.x.t, 110)}, on ${t.x.vul ? `${t.x.ref}, the Vulgate's count` : t.x.ref || `${name} ${ch}`} (no sermon on ${ch}:${v} recorded)`);
  function quickTargetOf(c, v) {
    if (!c) return null;
    const sp = sermonAt(c, v); if (sp) return sp;
    if (c.collected) {
      if (c.collected[v]) return { p: c.collected[v][0][1], how: 'collected', v, items: c.collected[v] };
      const next = Object.keys(c.collected).map(Number).filter((x) => x > v).sort((a, b) => a - b)[0];
      const prev = Object.keys(c.collected).map(Number).filter((x) => x < v).sort((a, b) => b - a)[0];
      const x = next != null ? next : prev;
      if (x != null) return { p: c.collected[x][0][1], how: 'collected', v: x, items: c.collected[x], nearest: true };
    }
    // (10-22) a work on another book that cites the chapter: its note on the verse where the library indexes one, else the page where
    // it cites the chapter, said to be that. Never read for verse heads: the resolver read that other book's pages from there and
    // took its "Vers. 1." for a note on this chapter's verse.
    if (c.wb === 2) return c.notes[v] != null ? { p: c.notes[v], how: 'note', v, indexed: true } : c.open != null ? { p: c.open, how: 'cites' } : null;
    // (10-22) a work on this book with no page for the chapter, at the page that treats it: its note on the verse where the library
    // indexes one, else that page, said to be that (never the resolver: the page is not where the chapter begins); (2026-11-08) one
    // whose own chapters lie elsewhere on the map is said to cite the chapter there, as the list says it
    if (c.treats) return c.notes[v] != null ? { p: c.notes[v], how: 'note', v, indexed: true } : c.open != null ? { p: c.open, how: treatsElsewhere(c) ? 'cites' : 'treats' } : null;
    // a set whose map knows only where the book begins, with no note in the chapter: never the resolver either (it would read the
    // book's first chapters for this one's verse heads)
    if (c.open == null && c.bookAt != null && !Object.keys(c.notes).length) return bookPlace(c);
    // without the resolver, the library's index
    if (!resolver && c.notes[v] != null) return { p: c.notes[v], how: 'note', v, indexed: true };
    return null;
  }
  /* BETWEEN TWO NOTES ON ONE PAGE (owner 2026-11-08, "fix this": Chrysostom on Romans 3:23 opened at col. 437, the start of Homily 7,
   * with his notes on 3:22 and 3:24 both at col. 443). Where a work has no note of its own on the verse, and its notes (its own, or the
   * reception history's) on the nearest verse before and the nearest after, each within two verses, lie on one page or on facing pages,
   * its comment on the verse is there: {p, how: 'between', a, b}. One neighbour alone is no evidence (Chrysostom on Matthew 5:3 is not
   * at his note on 5:13, 10-22). */
  function between(c, v) {
    const at = (x) => { const p = c.notes[x] != null ? c.notes[x] : c.recNotes && c.recNotes[x]; return p != null && Number(p) > 0 ? Number(p) : null; };
    let a = null, b = null;
    for (let d = 1; d <= 2 && a == null; d += 1) if (v - d >= 1 && at(v - d) != null) a = v - d;
    for (let d = 1; d <= 2 && b == null; d += 1) if (at(v + d) != null) b = v + d;
    if (a == null || b == null) return null;
    const pa = at(a), pb = at(b);
    return pb >= pa && pb - pa <= (stride(c.slug) || 1) ? { p: pa, how: 'between', v, a, b } : null;
  }
  /* A WORK THE MAP DOES NOT PLACE IN THE CHAPTER (2026-11-08, daily-driver QA: two key chips, Stock on Malachi 3:1 and Lightfoot on Mark
   * 10:45, drew "This commentary has nothing on the verse to show." with no status line; round3's harness read the empty line as still
   * loading and waited out its two minutes). Neither has a page for the chapter: Stock's entry on the map anchors chapters 1 and 4 only,
   * and Lightfoot's says Mark 1-2 though its anchors run to chapter 16 (Mark 10 at p. 302), so the loader skips it. The resolver then
   * looks twelve verses either way among the chapter file's notes only: Stock's there are on 3:16 and 3:18 (the reception history's, from
   * 3:12 at p. 239, serve only their own verse), Lightfoot's one is on 10:25, while the library's own row puts his comment on 10:35-45
   * at p. 304. Such a work opens where the library places it in the chapter, said to be that and no more: its row on the verse itself
   * (a page that cites it, nothing marked), else its nearest note before, else its first note after (marked as that note, as "later" and
   * "nearest" are). A work with neither stays empty. */
  function farPlace(c, v) {
    const at = (x) => { const p = c.notes[x] != null ? c.notes[x] : c.recNotes && c.recNotes[x]; return p != null && Number(p) > 0 ? Number(p) : null; };
    const own = ((c.rows || {})[v] || []).map((r) => Number(r.p)).filter((p) => p > 0).sort((a, b) => a - b)[0];
    if (own != null) return { p: own, how: 'cites-v', v };
    const vs = [...new Set([...Object.keys(c.notes || {}), ...Object.keys(c.recNotes || {})].map(Number))].filter((x) => x > 0 && at(x) != null);
    const before = vs.filter((x) => x < v).sort((a, b) => b - a)[0], after = vs.filter((x) => x > v).sort((a, b) => a - b)[0];
    if (before != null) return { p: at(before), how: 'nearest', v: before, indexed: true };
    if (after != null) return { p: at(after), how: 'later', v: after, indexed: true };
    return null;
  }
  // the place on the verse from the library's index and the work's pages near the chapter's, never a search of the whole book (headPage)
  async function resolveNear(c, v, w) {
    let t = resolver ? await resolver.resolve(c, v, { name: w.match || w.name, ch: w.ch }) : (c.open != null ? { p: c.open, how: 'chapter' } : null);
    // the reception history's own note on this verse, where the resolver found no note of its own (10-22)
    if ((!t || (t.how !== 'note' && t.how !== 'range')) && c.recNotes && c.recNotes[v] != null) t = { p: Number(c.recNotes[v]), how: 'note', v, indexed: true };
    if (!t || (t.how !== 'note' && t.how !== 'range')) { const bt = between(c, v); if (bt) t = bt; }
    // (2026-11-08, as at farPlace) no page for the chapter and nothing near the verse: where the library places the work in the chapter
    if (!t && c.open == null && c.bookAt == null) t = farPlace(c, v);
    return t;
  }
  async function resolve(c, v, w) {
    const t = await resolveNear(c, v, w);
    if (t || c.bookAt == null) return t;
    await headPage(c, w.book, w.ch);
    return bookPlace(c);
  }
  /* THE VOLUME THAT HOLDS THE VERSE (10-22, owner: "make sure the pane pinpoints the right place, whole bible and book commentaries"). A
   * commentary in several volumes is one work in the list (its volumes folded under one entry), but the pane kept to the volume first
   * chosen for every verse: Calvin's Harmony of the Law, chosen at vol. 3, opened Exodus 20:1 at that volume's first page while vol. 1
   * holds his note on the verse. For each verse the pane takes the volume with its note on the verse, else the one whose last note
   * before it is nearest; where no volume has either, the reader's own choice stands. */
  function holds(c, v) {
    if ((c.collected && c.collected[v]) || c.notes[v] != null || (c.recNotes && c.recNotes[v] != null) || (c.ser || []).some((x) => serOn(x, v))) return [2, 0];
    const before = Object.keys(c.notes).map(Number).filter((x) => x < v);
    return before.length ? [1, v - Math.max(...before)] : [0, 0];
  }
  function volumeFor(c, v) {
    if (!c || c.wb === 2 || !v) return c;
    const k = setOf(c);
    let best = c, [bt, bd] = holds(c, v);
    for (const x of S.list) {
      if (x === best || x.wb === 2 || setOf(x) !== k) continue;
      const [t, d] = holds(x, v);
      if (t > bt || (t === 1 && bt === 1 && d < bd)) { best = x; bt = t; bd = d; }
    }
    return best;
  }
  // the page a directory row links to, from the library's index in the resolver's order (its note on the verse, its next within four
  // verses, its closest earlier within twelve, the chapter's page); the pane, reading the pages, may refine it
  function placeNow(c, v) {
    const q = quickTargetOf(c, v); if (q) return q;
    if (c.notes[v] != null) return { p: c.notes[v], how: 'note', v };
    const ks = Object.keys(c.notes).map(Number).filter((x) => x > 0);
    const next = ks.filter((x) => x > v && x - v <= 4).sort((a, b) => a - b)[0], prev = ks.filter((x) => x < v && v - x <= 12).sort((a, b) => b - a)[0];
    if (next != null) return { p: c.notes[next], how: 'later', v: next };
    if (prev != null) return { p: c.notes[prev], how: 'nearest', v: prev };
    return c.open != null ? { p: c.open, how: 'chapter' } : c.bookAt != null ? bookPlace(c) : null;
  }
  /* THE CHAPTER'S OWN HEADING (10-22): "PSAL. LI.", "CHAP. XI.", "CAPUT V.", "Psalm 51", a line to itself, as the old printers set them
   * (IIII for four). It finds where a chapter begins in a set whose map knows only the book (the Westminster Annotations: Psalm 51 under
   * "PSAL. LI." at p. 212), read on from the book's first page; it stops where a new book begins (the chapter numbers start again) and
   * after 400 pages. On that page the verse's own note is then looked for, under the heading, by its heading word ("Vers. 1."). */
  const romans = (n) => { const r = ROMAN(n), old = r.replace(/IV/g, 'IIII').replace(/IX/g, 'VIIII'); return old === r ? [r] : [r, old]; };
  const HEAD_WORD = (book) => (book === 'psalms' ? 'psal(?:m(?:e|us|i)?)?' : '(?:chap(?:ter|itre)?|cap(?:ut|itulum)?|kap(?:itel)?)');
  const headRx = (ch, book) => new RegExp(`^(?:#{1,6}\\s+)?${HEAD_WORD(book)}\\.?\\s+(?:${[String(Number(ch)), ...romans(ch)].join('|')})\\.?\\s*$`, 'i');
  const anyHead = (book) => new RegExp(`^(?:#{1,6}\\s+)?${HEAD_WORD(book)}\\.?\\s+([IVXLC]+|\\d+)\\.?\\s*$`, 'i');
  const headNum = (s, book) => {
    const m = anyHead(book).exec(s); if (!m) return 0;
    if (/^\d+$/.test(m[1])) return Number(m[1]);
    const val = { I: 1, V: 5, X: 10, L: 50, C: 100 }, u = m[1].toUpperCase();
    let n = 0; for (let i = 0; i < u.length; i += 1) n += val[u[i]] < (val[u[i + 1]] || 0) ? -val[u[i]] : val[u[i]];
    return n;
  };
  function headPage(c, book, ch) {
    const k = `${c.slug}|${book}|${ch}`;
    if (S.heads.has(k)) return Promise.resolve(S.heads.get(k));
    const rx = headRx(ch, book);
    return (async () => {
      let last = 0;
      for (let n = Number(c.bookAt), end = Number(c.bookAt) + 400; n <= end; n += stride(c.slug)) {
        const g = await page(c.slug, n).catch(() => null);
        if (!g || (g.last && n > g.last)) break;
        for (const s of paragraphs(g.p && (g.p.en || g.p.la))) {
          if (rx.test(s)) { S.heads.set(k, n); return n; }
          const h = headNum(s, book);
          if (h) { if (h + 1 < last) { S.heads.set(k, null); return null; } last = Math.max(last, h); }
        }
      }
      S.heads.set(k, null);
      return null;
    })();
  }
  /* A HEADING INSIDE ONE RUN OF TEXT (10-31, owner on Hebrews 12: "i click hebrews 12, and cocejius goes to the middle"): some works'
   * pages are one paragraph each (Cocceius on Hebrews, p. 576: "... all his works decreed. CHAP. XII. VERSE I. THEREFORE WE ALSO ...").
   * Where no line of the pages is the chapter's heading, the first place where the run prints it, in capitals after a sentence's end
   * ("CHAP. XII.", "CAPUT XII.", "PSAL. LI."), is cut out as the heading; a reference in the prose ("from chap. 11.") is left alone. */
  const INLINE_WORD = (book) => (book === 'psalms' ? 'PSAL(?:M(?:US|I)?)?' : '(?:CHAP(?:TER)?|CAP(?:UT|ITULUM)?|KAP(?:ITEL)?)');
  // (2026-11-08) the verse's place printed in the run of a paragraph ("… ceremonies only. 2, 16 Knowing that a man …", the Weimar
  // edition): the paragraph is cut there, so the note starts at its own words and what ends the note before stays with it
  function cutAtMark(all, at, ch, v) {
    const marks = (s) => (A && A.cvMarks ? A.cvMarks(s, ch) : []);
    for (let i = 0; i < all.length; i += 1) {
      const m = marks(all[i]).find((x) => x.v === Number(v) && x.at > 0); if (!m) continue;
      const a = all[i].slice(0, m.at).trim(), b = all[i].slice(m.at).trim();
      if (!a || !b) return;
      all.splice(i, 1, a, b); at.splice(i, 1, at[i], at[i]);
      return;
    }
  }
  function cutInlineHead(all, at, ch, book) {
    const hx = headRx(ch, book);
    if (all.some((s) => hx.test(s))) return;
    const rx = new RegExp(`(^|[.!?;:\\]»”"')]\\s+)(${INLINE_WORD(book)}\\.?\\s+(?:${[String(Number(ch)), ...romans(ch)].join('|')})\\.)(?=\\s|$)`);
    for (let i = 0; i < all.length; i += 1) {
      const m = rx.exec(all[i]); if (!m) continue;
      const k = m.index + m[1].length, before = all[i].slice(0, k).trim(), after = all[i].slice(k + m[2].length).trim();
      const parts = [before, `### ${m[2]}`, after].filter(Boolean);
      all.splice(i, 1, ...parts); at.splice(i, 1, ...parts.map(() => at[i]));
      return;
    }
  }
  // the chapter's own run of paragraphs on the pages shown: from its heading, where it stands on them, to the next chapter's heading
  function chapterRun(all, w) {
    const hx = headRx(w.ch, w.book), head = all.findIndex((s) => hx.test(s)), lo = head + 1;
    let hi = all.length;
    for (let i = lo; i < all.length; i += 1) if (headNum(all[i], w.book)) { hi = i; break; }
    return { lo, hi };
  }
  // under the chapter's heading on the pages shown, the verse's note by its heading word, before the next chapter's heading: {head, hit}
  const strongRx = (v) => new RegExp(`^(?:ver(?:s(?:e|us)?)?\\.?\\s*|v\\.\\s*)\\(?${v}\\b\\s*[.:,)\\]]`, 'i');
  function underHead(all, w, v) {
    const hx = headRx(w.ch, w.book), head = all.findIndex((s) => hx.test(s));
    if (head < 0) return { head, hit: -1 };
    const sx = strongRx(v);
    for (let i = head + 1; i < all.length; i += 1) { if (headNum(all[i], w.book)) break; if (sx.test(all[i])) return { head, hit: i }; }
    return { head, hit: -1 };
  }

  /* A WORK'S PREVIEW IN THE DIRECTORY (10-21): its note on the verse the list speaks of (found as the Commentary view finds it), else
   * where its chapter opens; the note and the paragraphs that carry it on, about 900 characters, in the language the pane is set to;
   * then the two ways on, beside the text or in the reader. A collection (the Critici Sacri) gives its first critics on the verse. */
  const ROMAN = (n) => { let x = +n, s = ''; for (const [k, r] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (x >= k) { s += r; x -= k; } return s; };
  async function preview(slug) {
    // (10-22) the preview is of the volume and the page the row's Read opens: the volume of the set that holds the verse, the
    // chapter's heading where the map knows only the book
    const w = where(), v = dirVerse() || 1, c = volumeFor(S.list.find((x) => x.slug === slug), v);
    if (!c || !w) return '';
    slug = c.slug;
    await eeboCursor(c, w.ch);
    const name = refName(w);
    let t = quickTargetOf(c, v);
    if (t && t.how === 'book') { await headPage(c, w.book, w.ch); t = quickTargetOf(c, v); }
    if (!t) { try { t = await resolve(c, v, w); } catch (err) { t = null; } }
    if (!t && c.open != null) t = { p: c.open, how: 'chapter' };
    if (!t) return `<p class="vr-empty">Nothing in it is indexed on ${esc(name)} ${esc(w.ch)}.</p>`;
    const acts = (p) => `<p class="vr-pv-acts"><button type="button" class="vr-pv-read" data-vr-read="${esc(slug)}">Read beside the text</button><a href="${esc(readHref(slug, p))}">Open in the reader</a></p>`;
    const cut = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
    if (t.how === 'collected') {
      const items = t.items.slice(0, 3), ns = [...new Set(items.map((x) => +x[1]))];
      const got = await Promise.all(ns.map((n) => page(slug, n).catch(() => null)));
      const byPage = Object.fromEntries(ns.map((n, i) => [n, got[i] && got[i].p]));
      const crit = new Set(t.items.map((x) => x[0])).size;
      const notes = items.map(([who, pn, k, pv]) => {
        const p = byPage[pn]; if (!p) return '';
        const rx = noteRx(pv || t.v), lane = S.lang === 'la' || !p.en ? 'la' : 'en';
        const pick = (ln) => paragraphs(p[ln]).filter((x) => rx.test(x))[k] || paragraphs(p[ln]).filter((x) => rx.test(x))[0];
        const note = (pick(lane) || pick(lane === 'en' ? 'la' : 'en') || '').replace(/^#{1,6}\s+/, '');
        return note ? `<p><b>${esc(who)}</b> ${esc(cut(note, 320))}</p>` : '';
      }).join('');
      return `<p class="vr-pv-where">${t.nearest ? `No critic on ${esc(w.ch)}:${v}. ` : ''}${crit} ${crit === 1 ? 'critic' : 'critics'} on ${esc(name)} ${esc(w.ch)}:${esc(t.v)}, ${esc(pgOf(slug, t.p))}</p>`
        + `<div class="vr-pv-text">${notes || '<p class="vr-empty">The notes could not be found on their page.</p>'}</div>${acts(t.items[0][1])}`;
    }
    // (2026-11-08, as at paint) a Migne column the volume does not mark: the page after it read on from the column read, which the line
    // and the link name
    const canon = CANON.test(slug);
    const [a, b0] = await Promise.all([page(slug, Number(t.p)).catch(() => null), canon ? null : page(slug, Number(t.p) + stride(slug)).catch(() => null)]);
    const b = canon ? await page(slug, Number(a && a.p ? a.p.n : t.p) + stride(slug)).catch(() => null) : b0;
    const pages = [a && a.p, b && b.p].filter(Boolean);
    if (!pages.length) return `<p class="vr-empty">This page could not be opened here.</p>${acts(t.p)}`;
    const p0 = canon && pages[0].n != null ? pages[0].n : t.p;
    const hasEn = pages.some((p) => p.en), lane = S.lang === 'la' || !hasEn ? 'la' : 'en';
    const all = [], onPage = [];
    pages.forEach((p) => paragraphs(p[lane] || p.la || p.en).forEach((s) => { all.push(s); onPage.push(p.n); }));
    const printed = (c.pv && c.pv[t.v]) || t.v;
    let from = 0, hit = -1, found = false;
    if (t.how === 'note' || t.how === 'later' || t.how === 'nearest' || t.how === 'page') {
      // only the chapter's own run of paragraphs, as the Commentary view reads it (10-22)
      const run = chapterRun(all, w), part = all.slice(run.lo, run.hi);
      let k = A ? A.findNote(part, printed, !!t.indexed, w.ch, null, [verseText(t.v), verseText(v)]) : -1;
      // (2026-11-08) never a heading the anchor refused as quoting another verse ("VERS. 6.-- « Because of truth »", Lombard on Psalm 45:6)
      if (k < 0 && !(A && k === A.REFUSED)) k = part.findIndex((s) => noteRx(printed).test(s));
      hit = k >= 0 ? run.lo + k : -1;
      if (hit >= 0 && labelRun(all, hit)) hit = -1;
      if (hit >= 0) from = hit;
    } else if (t.how === 'chapter') {
      // where the chapter's own heading stands on the page ("CHAPTER I.", "CAP. 1"), else the page's first words
      const rx = new RegExp(`^(?:#{1,6}\\s+)?(?:chapter|chap\\.|caput|cap\\.|psalm|psalmus)\\s+(?:${+w.ch}|${ROMAN(w.ch)})\\b`, 'i');
      const h = all.findIndex((s) => rx.test(s)); if (h >= 0) from = h;
    } else if (t.how === 'head' || t.how === 'book') {
      const u = underHead(all, w, (c.pv && c.pv[v]) || v);
      if (u.hit >= 0) { hit = u.hit; from = hit; found = true; } else if (u.head >= 0) from = u.head;
    } else if (t.how === 'sermon' || t.how === 'sermon-ch') {
      const k = headingAt(all, t.x); if (k >= 0) from = k;
    }
    const to = hit >= 0 && A ? A.noteEnd(all, hit, found ? v : printed, 6, w.ch) : all.length;
    const out = []; let len = 0;
    for (let i = from; i < Math.max(to, from + 1) && i < all.length && len < 900; i += 1) {
      const s = all[i], head = /^#{1,6}\s+/.test(s), txt = head ? s.replace(/^#{1,6}\s+/, '') : s;
      out.push(`<p${head ? ' class="vr-pv-h"' : i === hit ? ' class="vr-pv-hit"' : ''}>${esc(cut(txt, Math.max(160, 900 - len)))}</p>`);
      len += txt.length;
    }
    const at = pgOf(slug, found ? onPage[hit] : p0);
    const say = found ? `Its note on ${name} ${w.ch}:${v}, ${at}`
      : t.how === 'note' ? (hit >= 0 ? `Its note on ${name} ${w.ch}:${t.v}, ${at}` : `Its comment on ${name} ${w.ch}:${t.v} is on ${at}`)
      : t.how === 'page' ? `Its comment on ${name} ${w.ch}:${t.v} is on ${at}`
      : t.how === 'later' ? `No separate note on ${w.ch}:${v}. Its next note is on ${w.ch}:${t.v}, ${at}`
      : t.how === 'nearest' ? `No separate note on ${w.ch}:${v}. Its closest earlier note is on ${w.ch}:${t.v}, ${at}`
      : t.how === 'cites' ? `It cites ${name} ${w.ch} on ${at} in its commentary on another passage` // MereO delta (2026-11-18): no comma before the tail
      : t.how === 'cites-v' ? `No note on ${name} ${w.ch}:${v} was found. It cites the verse on ${at}`
      : t.how === 'treats' ? `Treats this chapter on ${at}`
      : t.how === 'head' ? `No note on ${w.ch}:${v} was found. ${name} ${w.ch} begins on ${at}, by its heading`
      : t.how === 'book' ? `This work has no marked start for ${name} ${w.ch}. ${w.book === 'psalms' ? 'The Psalms begin' : `${name} begins`} on ${at}`
      : t.how === 'sermon' || t.how === 'sermon-ch' ? `${sermonSay(t, v, w.ch, name)}, ${at}`
      : `${name} ${w.ch} opens on ${at}`;
    return `<p class="vr-pv-where">${esc(say)}</p><div class="vr-pv-text" lang="${lane === 'en' ? 'en' : 'la'}">${out.join('') || '<p class="vr-empty">A blank page.</p>'}</div>${acts(p0)}`;
  }

  /* THE CHAPTER'S START BEFORE AN INNER PAGE (10-31, owner on Hebrews 12: "i click hebrews 12, and cocejius goes to the middle"):
   * Cocceius prints Hebrews 12:1-3 together under "CHAP. XII. VERSE I. ... VERSE III." (p. 576) and expounds them over the pages after,
   * labelling few verses; with no note of its own for the verse the pane opened the library's page for 12:1 (p. 579) or his next
   * labelled note (12:10, p. 587, for 12:2), the middle of the chapter. A place that is not the verse's own note opens where the
   * chapter does (the map's page, at its printed heading) when it lies within four pages after the chapter's opening; a next note
   * three verses or more ahead gives way to the nearest earlier note, else to the chapter's opening.
   * (2026-11-08) Never the earlier note whose section the anchor found holding the verse (t.owned): Calvin's comment on Hebrews 12:7 runs
   * on over 12:8, two pages after his chapter's opening, and the reader was sent to the opening's text of 12:1-3. */
  function chapterFirst(c, t, v) {
    if (!t || !c || c.open == null || !['page', 'later', 'nearest'].includes(t.how) || t.owned) return t;
    if (t.how === 'later' && Number(t.v) - Number(v) >= 3) {
      const before = Object.keys(c.notes || {}).map(Number).filter((x) => x > 0 && x < v).sort((a, b) => b - a);
      t = before.length ? { p: c.notes[before[0]], how: 'nearest', v: before[0], indexed: true } : { p: c.open, how: 'chapter' };
    }
    const d = Number(t.p) - Number(c.open);
    return t.how !== 'chapter' && d >= 0 && d <= 4 ? { p: c.open, how: 'chapter' } : t;
  }
  async function show(v, force) {
    S.verse = +v;
    head();
    if (SITE.name === 'mo') creeds();
    if (S.tab === 'r') paintRec();
    if (S.tab === 'h') paintHymns();
    // a verse chosen in the text while the list is open: the list says what each work holds for that verse
    if (force && listOpen()) renderDir();
    const w = where(); if (!S.cur || !w) return;
    // the volume of the set that holds the verse (10-22)
    const vol = volumeFor(S.cur, S.verse);
    if (vol !== S.cur) { S.cur = vol; nameCur(); markKeys(); }
    const tok = ++S.token, {cur} = S;
    const bodyEl = pane.querySelector('.cp-body'), whereEl = pane.querySelector('.cp-where');
    let t = quickTarget(S.verse);
    // a set whose map knows only where the book begins: the chapter's heading, looked for once (a large book is read once)
    if (t && t.how === 'book') {
      bodyEl.classList.add('cp-loading');
      whereEl.textContent = `Looking for ${refName(w)} ${w.ch} in ${cur.a || cur.t}…`;
      await headPage(cur, w.book, w.ch);
      if (tok !== S.token) return;
      t = quickTarget(S.verse);
    }
    clearTimeout(S.openT);
    if (!t) {
      // (10-31) said only when the search takes a while: following the reader no longer flashes it at every verse
      const looking = () => {
        if (tok !== S.token) return;
        bodyEl.classList.add('cp-loading');
        whereEl.textContent = `Looking for its note on ${refName(w)} ${w.ch}:${S.verse}…`;
        if (!bodyEl.textContent.trim()) bodyEl.innerHTML = '<p class="cp-empty">Looking for the note…</p>';
      };
      if (!bodyEl.textContent.trim()) looking(); else S.openT = setTimeout(looking, 350);
      try { t = await resolve(cur, S.verse, w); } catch (err) { t = null; console.error('Scripture pane: finding the note failed', err); }
      if (tok !== S.token) return;
      if (!t && cur.open != null) t = { p: cur.open, how: 'chapter' };
    }
    t = chapterFirst(cur, t, S.verse);
    clearTimeout(S.openT);
    // a work the reader picked: its note in sight once drawn (pickWork); (2026-11-08) on the phone's sheet, where the keys stand above
    // the note, a new verse's or work's note is where the sheet opens, the keys and the name a short way above it (not while its list is open)
    const drawn = () => {
      paint();
      const k = `${S.listKey}|${cur.slug}|${S.verse}`, picked = !!S.bring && S.bring === tok;
      if (picked) S.bring = 0;
      if (picked || (onSheet() && S.landed !== k && !listOpen())) { S.landed = k; requestAnimationFrame(bring); }
    };
    if (!t) { bodyEl.classList.remove('cp-loading'); S.shown = null; drawn(); return; }
    // the same place keeps the pages already read (they were dropped here, and the view said "This page could not be loaded")
    const prev = S.shown;
    const same = !!prev && prev.slug === cur.slug && +prev.p === +t.p && prev.t.how === t.how && prev.t.v === t.v && !!prev.pages;
    S.shown = { slug: cur.slug, p: +t.p, t, book: w.book, ch: w.ch };
    if (same) Object.assign(S.shown, { pages: prev.pages, byPage: prev.byPage, last: prev.last, src: prev.src });
    if (same && !force) return paint(true);
    // a large volume takes a few seconds to open: say what is coming rather than show an empty page; (10-31) with text already in the
    // pane, only when the page has not come within a third of a second
    const opening = () => {
      if (tok !== S.token) return;
      bodyEl.classList.add('cp-loading');
      // the verse only where the place is a note on it
      whereEl.textContent = `Opening ${cur.a || cur.t} on ${refName(w)} ${w.ch}${t.v ? `:${t.v}` : ''}, ${pgOf(cur.slug, t.p)}…`;
      // (10-22) EEBO is the module's (commentary-pages.js exports it there), not the loader's: PG.EEBO was undefined and threw here
      if (!bodyEl.textContent.trim()) bodyEl.innerHTML = `<p class="cp-empty">${window.FRCommentaryPages.EEBO.test(cur.slug) ? 'Opening the book (a large file, loaded once)…' : 'Opening the page…'}</p>`;
    };
    if (!bodyEl.textContent.trim()) opening(); else S.openT = setTimeout(opening, 350);
    // an EEBO book with repeating page numbers: the chapter's place first, so the pages read are the right part's. (2026-11-08: setting it
    // before the note is looked for gained 11 of 293 EEBO landings in the survey but lost Trapp on Exodus 20, whose chain of chapter places
    // is wrong; the page cache and the search's memory do not know the place either. Left as it was until the chains are checked.)
    await eeboCursor(cur, w.ch);
    if (tok !== S.token) return;
    try {
      if (t.how === 'collected') {
        const ns = [...new Set(t.items.map((x) => +x[1]))];
        const got = await Promise.all(ns.map((n) => page(cur.slug, n).catch(() => null)));
        if (tok !== S.token) return;
        S.shown.byPage = Object.fromEntries(ns.map((n, i) => [n, got[i] && got[i].p]));
        S.shown.pages = got.filter(Boolean).map((g) => g.p);
        S.shown.src = (got.find(Boolean) || {}).src || '';
      } else {
        // (2026-11-08, as at paint) a Migne column the volume does not mark is read at the next mark, so the page after it is read on from
        // that mark: read two columns on from the column asked for, it repeated the column read (Titus 3:6, Jerome's "(Vers. 8.)" twice)
        const canon = CANON.test(cur.slug);
        const [a, b0] = await Promise.all([page(cur.slug, Number(t.p)), canon ? null : page(cur.slug, Number(t.p) + stride(cur.slug)).catch(() => null)]);
        const b = canon ? await page(cur.slug, Number(a && a.p ? a.p.n : t.p) + stride(cur.slug)).catch(() => null) : b0;
        if (tok !== S.token) return;
        S.shown.pages = [a.p, b && b.p].filter(Boolean); S.shown.last = a.last; S.shown.src = a.src || '';
      }
    } catch (err) { console.error('Scripture pane: the commentary page did not load', err); if (tok === S.token) { S.shown.pages = []; } }
    // the page has come: no late "Opening ..." over the text just drawn
    clearTimeout(S.openT);
    drawn();
  }

  function step(d) {
    if (!S.shown) return;
    const k = stride(S.cur.slug), p = Math.max(1, S.shown.p + d * k);
    S.follow = false; pane.querySelector('.cp-follow input').checked = false; store.set('fr_cp_follow', '0'); paintHeld();
    S.shown = { ...S.shown, p, t: { p, how: 'browse' } };
    Promise.all([page(S.cur.slug, p), page(S.cur.slug, p + k).catch(() => null)]).then(([a, b]) => {
      S.shown.pages = [a.p, b && b.p].filter(Boolean); paint();
    });
  }

  // (2026-11-08) the name the work's key carries, ahead of where its note stands: seen on the phone's sheet only, which opens at the note
  // with the keys and the name above it ("Calvin · Its note on Hebrews 12:1, p. 183")
  const whoSay = () => {
    const c = S.cur; if (!c) return '';
    const s = (SETS.list || []).find((x) => x.id === setIdOf(c.slug)), name = (s && s.label) || short(c.a);
    return name ? `<span class="cp-where-who">${esc(name)} · </span>` : '';
  };
  // (2026-11-08, ported from The Faith Received's own copy of this file) there, the language button names the source text: "Greek" for
  // Chrysostom in Migne, not "Latin"
  const srcLabel = (src) => {
    if (SITE.name !== 'tfr') return;
    const b = pane.querySelector('.cp-lang [data-lang="la"]'); if (b) b.textContent = src || 'Latin';
  };
  function paint() {
    // (2026-11-08) nothing is drawn while the first commentary is looked for (firstOnVerse): a redraw of the page then (init(), the same
    // chapter) drew "No commentary on this chapter yet." over the search, Genesis 12:3
    if (S.seeking && !S.cur) return;
    const sh = S.shown, body = pane.querySelector('.cp-body'), whereEl = pane.querySelector('.cp-where');
    body.classList.remove('cp-loading');
    pane.querySelectorAll('.cp-lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === S.lang)));
    // (2026-11-08, as at farPlace) the empty state has a status line of its own, naming the work, as every other landing has: "No page of
    // Stock is known for Malachi 3:1"
    if (!sh) {
      body.innerHTML = S.cur ? '<p class="cp-empty">This commentary has no note on this verse.</p>' : '<p class="cp-empty">No commentary on this chapter yet.</p>';
      const w0 = where() || {}, set0 = S.cur && (SETS.list || []).find((x) => x.id === setIdOf(S.cur.slug)), name0 = S.cur ? (set0 && set0.label) || short(S.cur.a) || S.cur.t : '';
      whereEl.innerHTML = S.cur ? `<span>No page of ${esc(name0)} is known for ${esc(refName(w0))} ${esc(w0.ch)}:${esc(S.verse || 1)}</span>` : '';
      return;
    }
    const bookName = refName(where() || { book: sh.book }), wr = { ...(where() || {}), book: sh.book, ch: sh.ch };
    const {t} = sh, ref = (n) => `${bookName} ${sh.ch}:${n}`;
    let say = t.how === 'note' ? `Its note on ${ref(t.v)}`
      // (2026-11-08) a lecture, homily or tractate on a run of verses holding this one; a place between its notes on the verses either side
      : t.how === 'range' ? `Its comment on ${bookName} ${sh.ch}:${t.a}${t.b === Infinity || t.b == null ? 'ff.' : t.b > t.a ? `\u2013${t.b}` : ''}`
      : t.how === 'between' ? `Its comment on ${ref(S.verse)} falls between its notes on ${sh.ch}:${t.a} and ${sh.ch}:${t.b}`
      : t.how === 'page' ? `Its comment on ${ref(t.v)} is on this page`
      : t.how === 'later' ? `No separate note on ${sh.ch}:${S.verse}. Its next note is on ${ref(t.v)}`
      : t.how === 'nearest' ? `No separate note on ${sh.ch}:${S.verse}. Its closest earlier note is on ${ref(t.v)}`
      : t.how === 'chapter' ? `No note on ${ref(S.verse)} was found. This is where it opens ${bookName} ${sh.ch}`
      // (10-22) a work on another book, at the page where it cites the chapter; a set whose map knows only where the book begins
      : t.how === 'cites' ? `It cites ${bookName} ${sh.ch} on this page in its commentary on another passage` // MereO delta (2026-11-18): no comma before the tail
      // (2026-11-08, as at farPlace) a page the library finds citing the verse, in a work the map does not place in the chapter
      : t.how === 'cites-v' ? `No note on ${ref(S.verse)} was found. It cites the verse on this page`
      : t.how === 'treats' ? 'Treats this chapter on this page'
      : t.how === 'head' ? `No note on ${ref(S.verse)} was found. This is where ${bookName} ${sh.ch} begins, by its heading`
      : t.how === 'book' ? `This work has no marked start for ${bookName} ${sh.ch}. This is where ${sh.book === 'psalms' ? 'the Psalms begin' : `${bookName} begins`}`
      : t.how === 'sermon' || t.how === 'sermon-ch' ? sermonSay(t, S.verse, sh.ch, bookName) : 'Reading on';
    // where the text stands, said as a sentence: "Its note on Matthew 1:2, col. 65 · Open in the reader" (10-21); a note found on the
    // page under the chapter's heading is said to be that, at its own page (10-22)
    const setWhere = (p, found, at) => {
      const pg = `<span class="cp-pg">${esc(pgOf(sh.slug, p))}</span>`;
      whereEl.innerHTML = `${whoSay()}<span>${found ? `Its note on ${esc(ref(S.verse))}, ${pg}` : `${esc(say)}, ${pg}`}</span> <span class="cp-go"><span aria-hidden="true">· </span><a href="${esc(readHref(sh.slug, p, at))}">Open in the reader</a></span>`;
    };
    /* THE COLUMN READ, NOT THE ONE ASKED FOR (2026-11-08, daily-driver QA: "Open in the reader" missed on 4 of 20 Migne landings). The
     * library names some notes by a column the volume's marks do not carry: Jerome on Titus 3:6 at col. 591, where the volume marks 590
     * and 592; on Amos 7:14 at col. 1075, where it marks the even columns only. The loader reads such a column at the next mark (592,
     * 1076), where the note's heading stands, and the reader's pages are those marks: the link went to #b591, which the reader does not
     * have, and it opened at the volume's start. The status line and its link name the column read. */
    const pages = sh.pages || [];
    const shownAt = CANON.test(sh.slug) && pages[0] && pages[0].n != null ? pages[0].n : sh.p;
    setWhere(shownAt, false);
    if (!pages.length) { body.innerHTML = '<p class="cp-empty">This page could not be loaded.</p>'; return; }
    if (t.how === 'collected') return paintCollected(sh, t, bookName, body, whereEl);
    const hasEn = pages.some((p) => p.en), lane = S.lang === 'la' || !hasEn ? 'la' : 'en';
    pane.querySelector('.cp-lang').hidden = !(hasEn && pages.some((p) => p.la));
    srcLabel(sh.src);
    const printed = (S.cur && S.cur.pv && S.cur.pv[t.v]) || t.v;
    // the pages as one run of paragraphs, so a note that crosses the page break is one note
    const all = [], pageOf = [];
    pages.forEach((p, i) => { paragraphs(p[lane] || p.la || p.en).forEach((s) => { all.push(s); pageOf.push(i); }); });
    if (!['collected', 'browse', 'cites', 'cites-v', 'treats', 'sermon', 'sermon-ch'].includes(t.how)) { cutInlineHead(all, pageOf, wr.ch, wr.book); cutAtMark(all, pageOf, wr.ch, printed); }
    const headAt = (k) => setWhere(pages[pageOf[k]].n, false, all[k].replace(/^#{1,6}\s+/, ''));
    let h = -1, top = 0, found = false;
    if (t.how === 'note' || t.how === 'later' || t.how === 'nearest' || t.how === 'page') {
      // (10-22) only the chapter's own run of paragraphs is read: Poole's note on Psalm 52:2 was marked as his note on 51:2
      const run = chapterRun(all, wr), part = all.slice(run.lo, run.hi);
      // (2026-11-08) with the words of the verse whose note is looked for (t.v: the next or the closest note's own verse where it is that),
      // and of the verse chosen, a heading that quotes another verse is not taken for its note
      const k = A ? A.findNote(part, printed, !!t.indexed, wr.ch, null, [verseText(t.v), verseText(S.verse)]) : -1;
      h = k >= 0 ? run.lo + k : -1;
      // a page the library indexed as holding the note keeps the older reading if the stricter one finds none, but never puts back a
      // heading the anchor refused
      if (h < 0 && t.indexed && !(A && k === A.REFUSED)) { const j = part.findIndex((s) => noteRx(printed).test(s)); h = j >= 0 ? run.lo + j : -1; }
      if (h >= 0 && labelRun(all, h)) h = -1;
    } else if (t.how === 'range') {
      // the view starts at the heading that names the verses (Augustine's "TRACTATE I. … Chap. I, V. 1-5."); its sections are not verses.
      // The verse's own words where the lecture prints them under its chapter and number ("1:1 In the beginning was the Word", Aquinas)
      // are its note, marked
      const k = A ? all.findIndex((s) => { const r = A.rangeOf(s, wr.ch); return !!r && r.a <= printed && printed <= r.b; }) : -1;
      const lx = new RegExp(`^(?:#{1,6}\\s+)?${Number(wr.ch)}\\s*[:,]\\s*${printed}(?!\\d)`);
      const j = all.findIndex((s, i) => i > k && lx.test(s));
      if (j >= 0) { h = j; found = true; setWhere(pages[pageOf[j]].n, true); } else if (k > 0) { top = k; headAt(k); }
    } else if (t.how === 'head' || t.how === 'book') {
      // under the chapter's heading, the verse's own note by its heading word ("Vers. 1."), else the heading itself (10-22)
      const u = underHead(all, wr, (S.cur && S.cur.pv && S.cur.pv[S.verse]) || S.verse);
      if (u.hit >= 0) { h = u.hit; found = true; setWhere(pages[pageOf[h]].n, true); } else if (u.head > 0) { top = u.head; headAt(top); }
    } else if (t.how === 'chapter') {
      // (10-31) the chapter's page: the view starts at its printed heading where that stands below the page's top (Cocceius on
      // Hebrews 12, p. 576, under the last sections of chapter XI), and the link lands on it
      const hd = all.findIndex((s) => headRx(wr.ch, wr.book).test(s));
      if (hd > 0) { top = hd; headAt(hd); }
    } else if (t.how === 'sermon' || t.how === 'sermon-ch') {
      // a sermon starts at its own heading, what came before it on the page folded away
      const k = headingAt(all, t.x); if (k > 0) top = k;
    }
    // (2026-11-08, survey: 820 of 2,674 landings said "Its note on" with nothing marked) a page the library files as holding the note,
    // read without finding where the note begins, is said to hold the comment, no more
    if (h < 0 && t.how === 'note') { say = `Its comment on ${ref(t.v)} is on this page`; setWhere(shownAt, false); }
    const from = h > 0 ? h : top;
    // the editors' textual notes of a scholarly edition (variant readings, line numbers) are set apart, and do not count toward what is shown
    const app = A ? A.apparatusIndexes(all) : new Set();
    const shown = (n, a = 0) => { let seen = 0, j = a; for (; j < all.length && seen < n; j += 1) if (!app.has(j)) seen += 1; while (j < all.length && app.has(j)) j += 1; return j; };
    const to = h >= 0 ? (A ? A.noteEnd(all, h, found ? S.verse : printed, 14, wr.ch) : Math.min(all.length, h + 8)) : (t.how === 'browse' ? all.length : shown(14, from));
    const sig = siglaOf(sh.slug);
    const withSigla = (txt) => {
      if (!sig) return { html: esc(txt), who: [] };
      const who = [];
      const html = esc(txt).replace(sig.rx, (m0, pre, k) => { const n = sig.sg[k]; if (n && !who.includes(n)) who.push(n); return `${pre}<abbr title="${esc(n)}">${k}</abbr>`; });
      return { html, who };
    };
    const one = (s, i) => {
      // set small and plain, with no critics' sigla marked up: these are the editors' lines, not the commentary
      if (app.has(i)) {
        const pb = i && pageOf[i] !== pageOf[i - 1] ? `<div class="cp-break"><span>${pgOf(sh.slug, pages[pageOf[i]].n)}</span></div>` : '';
        return `${pb}<p>${esc(s)}</p>`;
      }
      // the page's own heads ("### CAPUT V.") are set as heads, not printed with their marks
      const head1 = /^#{1,6}\s+/.test(s);
      const x = withSigla(head1 ? s.replace(/^#{1,6}\s+/, '') : s);
      const brk = i && pageOf[i] !== pageOf[i - 1] ? `<div class="cp-break"><span>${pgOf(sh.slug, pages[pageOf[i]].n)}</span></div>` : '';
      if (head1) return `${brk}<p class="cp-h">${x.html}</p>`;
      const mark = i === h;
      return `${brk}<p${mark ? ' class="cp-hit" id="cp-hit"' : i > h && h >= 0 && i < to ? ' class="cp-hit-on"' : ''}>${x.html}</p>${mark && x.who.length ? `<p class="cp-sig">Critics cited: ${esc(x.who.join(', '))}</p>` : ''}`;
    };
    // each unbroken run of apparatus is one closed disclosure, never the commentary's own text
    const run = (a, b) => {
      let out = '', buf = '';
      const flush = () => { if (buf) { out += `<details class="cp-app"><summary>Editors\u2019 textual notes (variants of the early printings)</summary>${buf}</details>`; buf = ''; } };
      for (let i = a; i < b; i += 1) { if (app.has(i)) buf += one(all[i], i); else { flush(); out += one(all[i], i); } }
      flush();
      return out;
    };
    body.innerHTML = (from > 0 ? `<button type="button" class="cp-expand" data-cp-expand="before">Earlier on these pages</button><div class="cp-fold" data-cp-fold="before" hidden>${run(0, from)}</div>` : '')
      + (run(from, to) || '<p class="cp-empty">A blank page.</p>')
      + (to < all.length ? `<div class="cp-fold" data-cp-fold="after" hidden>${run(to, all.length)}</div><button type="button" class="cp-expand" data-cp-expand="after">Keep reading</button>` : '');
    document.querySelectorAll('.cp-focus').forEach((e) => e.classList.remove('cp-focus'));
    const vEl = SITE.verseEl(S.verse); if (vEl) vEl.classList.add('cp-focus');
  }

  // a collection (the Critici Sacri): every critic's note on the verse, in the order the volume prints them
  function paintCollected(sh, t, bookName, body, whereEl) {
    const n = t.items.length, crit = new Set(t.items.map((x) => x[0])).size;
    whereEl.innerHTML = `${whoSay()}<span>${t.nearest ? `No critic on ${sh.ch}:${S.verse}. ` : ''}${crit} ${crit === 1 ? 'critic' : 'critics'} on ${esc(bookName)} ${sh.ch}:${t.v}, ${esc(pgOf(sh.slug, t.items[0][1]))}</span>`
      + ` <span class="cp-go"><span aria-hidden="true">· </span><a href="${esc(readHref(sh.slug, t.items[0][1]))}">Open in the reader</a></span>`;
    const anyEn = Object.values(sh.byPage || {}).some((p) => p && p.en), lane = S.lang === 'la' || !anyEn ? 'la' : 'en';
    pane.querySelector('.cp-lang').hidden = !anyEn;
    srcLabel(sh.src);
    const rxV = noteRx(t.v);
    const firstOf = new Map(); t.items.forEach(([who], i) => { if (!firstOf.has(who)) firstOf.set(who, i); });
    const idx = `<p class="cp-index">${[...firstOf].map(([who, i]) => `<a href="#cp-c${i}" data-cp-jump="${i}">${esc(who)}</a>`).join(', ')}</p>`;
    body.innerHTML = idx + t.items.map(([who, pn, k, pv], i) => {
      // a critic's own number for the verse, where his numbering counts the psalm's title
      const rx = pv ? noteRx(pv) : rxV;
      const p = (sh.byPage || {})[pn]; if (!p) return '';
      const pick = (ln) => paragraphs(p[ln]).filter((x) => rx.test(x))[k] || paragraphs(p[ln]).filter((x) => rx.test(x))[0];
      let note = (pick(lane) || pick(lane === 'en' ? 'la' : 'en') || '').replace(/^#{1,6}\s+/, '');
      if (note.length > 1100) note = `${note.slice(0, 1100).replace(/\s+\S*$/, '')} …`;
      return `<section class="cp-crit" id="cp-c${i}"><h4><span>${esc(who)}</span><a href="${esc(readHref(sh.slug, pn))}">${esc(pgOf(sh.slug, pn))}</a></h4>`
        + `<p>${note ? esc(note) : '<span class="cp-empty">The note could not be found on its page.</span>'}</p></section>`;
    }).join('');
    body.querySelectorAll('[data-cp-jump]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); const s = body.querySelector(`#cp-c${a.dataset.cpJump}`); if (s) s.scrollIntoView({ block: 'start' }); }; });
    document.querySelectorAll('.cp-focus').forEach((e) => e.classList.remove('cp-focus'));
    const vEl = SITE.verseEl(S.verse); if (vEl) vEl.classList.add('cp-focus');
  }

  // ── following the reader ──────────────────────────────────────────────────────────────────────────────────────────────────
  /* FOLLOWING WITHOUT FLICKER (10-31, owner on this page at Hebrews 12: "when i scroll ... this causes too much refreshing making it
   * impossible to read"): twenty small turns of the wheel through the chapter drew the commentary fourteen times, each time saying
   * "Looking for its note" and "Opening" first. The pane now moves once, when the scrolling has stopped (SETTLE ms with no scroll,
   * wheel or touch), to the verse then at the reading line; never while the pointer rests on the pane, where its reader is reading. */
  const SETTLE = 600;
  ['scroll', 'wheel', 'touchmove'].forEach((t) => addEventListener(t, () => { S.lastMove = performance.now(); }, { passive: true, capture: true }));
  function watch() {
    if (observer) observer.disconnect();
    const seen = new Map();
    // (2026-11-08) now: Resume, which moves the pane at once, the pointer on the pane or not; a move of the text's own replaces the
    // address's verse (remember), never adding a history entry
    const settle = (now) => {
      clearTimeout(watch.t);
      const wait = now === true ? 0 : SETTLE - (performance.now() - (S.lastMove || 0));
      if (wait > 0) { watch.t = setTimeout(settle, wait + 30); return; }
      if (!S.follow || S.pin || S.hold || (S.overPane && now !== true)) return;
      const vis = [...seen].filter(([, on]) => on).map(([el]) => el).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      const v = vis.length ? SITE.vnum(vis[0]) : null;
      if (v && v !== S.verse) { S.placed = true; show(v); remember(false); }
    };
    watch.settle = settle;
    observer = new IntersectionObserver((es) => {
      for (const e of es) seen.set(e.target, e.isIntersecting);
      if (!S.follow || S.pin || S.hold) return;
      clearTimeout(watch.t); watch.t = setTimeout(settle, 120);
    }, { rootMargin: '-22% 0px -68% 0px' });
    document.querySelectorAll(SITE.verses).forEach((el) => observer.observe(el));
  }
  // a verse picked in the text: the address before the page's own script rewrites it as the click goes through (remember), kept for this
  // click only
  const beforePick = (e) => {
    if (!pane || !SITE.clicked(e.target)) return;
    S.before = `${location.pathname}${location.search}${location.hash}`; S.beforeState = history.state;
    setTimeout(() => { S.before = ''; S.beforeState = null; }, 0);
  };
  document.addEventListener('click', beforePick, true);
  document.addEventListener('click', (e) => {
    const v = SITE.clicked(e.target); if (!v || !pane) return;
    pickVerse(v);
  });
  /* (2026-11-08) a verse picked from the keyboard: Mere Orthodoxy's verses are spans the page opens on Enter or Space (scripture-dev.js,
   * which marks the key as handled) with no click, and the pane never heard of it; The Faith Received's are buttons, whose Enter is a click */
  const keyVerse = (e) => ((e.key === 'Enter' || e.key === ' ') && e.target.closest && !e.target.closest('button, a, input, select, textarea, [contenteditable]') ? SITE.clicked(e.target) : 0);
  document.addEventListener('keydown', (e) => { if (keyVerse(e)) beforePick(e); }, true);
  document.addEventListener('keydown', (e) => { const v = keyVerse(e); if (v && pane && e.defaultPrevented) pickVerse(v); });
  // the reader's own scrolling (not the page's scrolling to a chosen verse) hands the rail back to the reading line; (2026-11-08) a
  // pick's hold stays (S.pin) until the next pick
  const unpin = (e) => { if (e.type !== 'keydown' || ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) S.hold = false; };
  ['wheel', 'touchmove', 'keydown'].forEach((t) => addEventListener(t, (e) => { if (!pane || !pane.contains(e.target)) unpin(e); }, { passive: true }));

  // the reader redraws its side panel on every verse: give it the switch back to the commentary each time
  function ensureTabs() {
    const side = layout && layout.querySelector(SITE.side), tabs = pane && pane.querySelector('.cp-tabs');
    if (!side || !tabs || side.querySelector('.cp-tabs')) return;
    side.prepend(tabs.cloneNode(true));
    layout.querySelectorAll('.cp-tabs [data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tab === S.tab)));
    desk();
  }

  // the reader's script says when a verse is chosen or closed: Close shows only while one is, and a closed verse hands the rail
  // back to the reading line
  document.addEventListener('change', (e) => { if (e.target.matches && e.target.matches('[data-sd-translation]')) desk(); });
  window.addEventListener('sd:verse', (e) => { if (!pane) return; if (!(e.detail && e.detail.v)) { S.pin = false; S.hold = false; } head(); });
  /* A ROW ELSEWHERE ON THE PAGE READS ITS WORK HERE (owner 2026-11-07: "i keep having to preview to find a commentary and then open it
   * too many clicks"): the Citations panel's commentaries and the bar's Commentaries list ask by an event, cp:open {slug, verse}, sent
   * cancelable. A work in the chapter's list is read on the Commentary view at that verse, as an address's cp= is, and the event is
   * cancelled so the row knows; one that is not (a work that only cites the verse) is left to the row's own way to read it. {check: true}
   * asks without reading (the preview's "Read beside the text" is offered only where it works). */
  document.addEventListener('cp:open', (e) => {
    // (a list still the last chapter's, while a new one loads, is not asked)
    const w = where() || {}, d = e.detail || {}, c = pane && d.slug && S.listKey === `${w.book}/${w.ch}` && S.list.find((x) => x.slug === d.slug);
    if (!c) return;
    e.preventDefault();
    if (d.check) return;
    S.pin = true;
    if (Number(d.verse) > 0) S.verse = Number(d.verse);
    setTab('c'); setDir(false);
    pickWork(c.slug);
  });
  /* ONE LIST (2026-11-08, owner: "run the reccomendations"): the page's bar button (scripture-dev.js) asks by an event, cp:list, sent
   * cancelable, and the pane opens its own list on the Commentary view and brings it into sight (on a phone, the sheet at full); asked
   * again, it shuts it. A chapter's list still loading is opened once it comes. Unanswered (the pane off, or put away by a view of the
   * page's own: Mere Orthodoxy's "Scripture only"), the page opens its own. */
  function openList() {
    setTab('c');
    setDir(true);
    const l = pane.querySelector('.cp-list');
    l.setAttribute('tabindex', '-1');
    l.focus({ preventScroll: true });
  }
  document.addEventListener('cp:list', (e) => {
    if (!pane) return;
    const w = where() || {};
    if (listOpen()) { e.preventDefault(); setDir(false); return; }
    setTab('c', true);
    const lb = SITE.listButton && document.querySelector(SITE.listButton);
    if (!pane.getClientRects().length) { if (lb && lb.dataset.cpWas) lb.setAttribute('aria-controls', lb.dataset.cpWas); return; }
    if (lb) lb.setAttribute('aria-controls', 'cpList');
    e.preventDefault();
    if (S.listKey !== `${w.book}/${w.ch}`) { S.wantList = true; return; }
    openList();
  });

  let lastKey = '';
  // cp=<slug> in the address (the page's query on Mere Orthodoxy, the hash's on The Faith Received)
  // read as the page opens (the reader may rewrite its address first: the navigation entry is read too) and on every change of the hash,
  // before the page redraws its own address; used once, by the chapter it was asked on
  const cpOf = (u) => { try { const x = new URL(u, location.href); return x.searchParams.get('cp') || new URLSearchParams(x.hash.split('?')[1] || '').get('cp') || ''; } catch (_) { return ''; } };
  let askedCp = cpOf(location.href) || cpOf(opened);
  window.addEventListener('hashchange', () => { const x = cpOf(location.href); if (x) askedCp = x; }, true);
  const askedWork = () => { const x = askedCp; askedCp = ''; return x; };
  /* BACK AND FORWARD (2026-11-08, owner: "run the reccomendations"): the entry gone back (or forward) to names its verse and commentary,
   * read as the event comes, from the address or the entry's state (remember). Mere Orthodoxy's page keeps a chapter it
   * has drawn (scripture-dev.js opens or shuts the verse only), and the pane then puts back its own verse and commentary, held there as a
   * pick holds it; another chapter is drawn anew and init() opens the commentary asked for. The Faith Received's router draws the whole
   * page again, the pane with it, and init() reads the same. */
  function restore() {
    const w = where();
    if (!w || !pane || !S.list.length || S.listKey !== `${w.book}/${w.ch}`) return;
    const slug = askedWork(), c = slug && S.list.find((x) => x.slug === slug);
    S.back = false;
    S.pin = !!w.v; S.hold = false; S.placed = !!w.v;
    const v = w.v || 1;
    if (c && (!S.cur || S.cur.slug !== c.slug)) { S.verse = v; choose(c.slug); } else if (v !== S.verse) show(v, true); else head();
  }
  // (the page's own listener may have rewritten the address already: the entry's state, which the event keeps, names the commentary too)
  window.addEventListener('popstate', (e) => { askedCp = cpOf(location.href) || (e.state && typeof e.state === 'object' && e.state.cp) || ''; S.back = true; }, true);
  window.addEventListener('popstate', () => { if (!SITE.rebuildsOnBack) restore(); });
  // whether a summary names chapters of the Bible and none of them is this one: "Joshua 19–21", "Genesis 37:6ff." for Genesis 15 (true);
  // "Genesis 16 (with the vision of Gen 15)" (false); a summary that names no chapter says nothing (false)
  const BOOK_WORD = /^(?:Genesis|Gen|Exodus|Exod|Leviticus|Lev|Numbers|Num|Deuteronomy|Deut|Joshua|Josh|Judges|Judg|Ruth|Samuel|Sam|Kings|Kgs|Chronicles|Chron|Ezra|Nehemiah|Neh|Esther|Esth|Job|Psalms?|Ps|Proverbs|Prov|Ecclesiastes|Eccl|Song|Isaiah|Isa|Jeremiah|Jer|Lamentations|Lam|Ezekiel|Ezek|Daniel|Dan|Hosea|Hos|Joel|Amos|Obadiah|Jonah|Micah|Mic|Nahum|Habakkuk|Hab|Zephaniah|Zeph|Haggai|Hag|Zechariah|Zech|Malachi|Mal|Matthew|Matt|Mark|Luke|John|Acts|Romans|Rom|Corinthians|Cor|Galatians|Gal|Ephesians|Eph|Philippians|Phil|Colossians|Col|Thessalonians|Thess|Timothy|Tim|Titus|Philemon|Hebrews|Heb|James|Jas|Peter|Pet|Jude|Revelation|Rev)$/;
  function namesOnlyOthers(g, w) {
    const norm = (x) => String(x || '').toLowerCase().replace(/s$/, ''), name = norm(refName(w.match ? { ...w, name: w.match } : w)), ch = Number(w.ch);
    // this chapter's verse named in a list ("on Gen 14:18-20 and 15:6")
    if (new RegExp(`(?:^|[^\\d:.])${ch}\\s*:\\s*\\d`).test(String(g || ''))) return false;
    let any = false;
    for (const m of String(g || '').matchAll(/\b((?:[1-3]\s)?)([A-Z][a-z]{1,13})\.?\s+(\d{1,3})(\s*[:.]\s*\d{1,3}(?:ff)?)?(?:\s*[-\u2013]\s*(\d{1,3}))?/g)) {
      if (!BOOK_WORD.test(m[2])) continue;
      any = true;
      // a range after a verse ("15:1–6") is of verses; after a chapter ("Joshua 19–21") of chapters
      const word = norm(`${m[1]}${m[2]}`), same = name === word || name.startsWith(word) || (m[1] && name.endsWith(norm(m[2])) && name.startsWith(m[1].trim()));
      const last = m[4] ? Number(m[3]) : Number(m[5] || m[3]);
      if (same && Number(m[3]) <= ch && ch <= last) return false;
    }
    return any;
  }
  /* THE FIRST COMMENTARY: THE MOST IMPORTANT THAT HAS THE VERSE (2026-11-08, owner: "iterate until scripture can be used as a daily driver
   * for what were doing"; the daily-driver scorecard: the commentary that opened first was in the wrong place on 33 of 150 verses on Mere
   * Orthodoxy, 17 of them a first-ranked work with no note on the verse at all, Augustine's Questions on the Heptateuch on Genesis 22:8,
   * Theodoret's Questions on 2 Kings 3:14, Didymus on Jude 1:1, while another key on the same strip had the verse's note). The book's key
   * commentaries in their rank order, the first whose place on the verse is its own: its note, a lecture or homily headed by a run of
   * verses holding it, a place between its notes on the verses either side, a page the library files as discussing it, or its critics on
   * it; with none, the first by rank, as before. Each is looked for as show() looks for it (the volume that holds the verse, the library's
   * index, then its pages, the chapter's opening before an inner page), a few at a time in their order, and the search stops at the first.
   * A key whose note on the verse the library indexes is looked at alone, as it nearly always has it, so the usual verse reads no more than
   * before; what is read stays read for the pane and the keys. The reader's own pick (fr_cp_pick) and an address's cp= come first. */
  const ON_VERSE = new Set(['note', 'range', 'between', 'page']);
  async function onVerse(c, v, w) {
    const vol = volumeFor(c, v);
    let t = quickTargetOf(vol, v);
    if (!t) { try { t = await resolveNear(vol, v, w); } catch (_) { t = null; } }
    t = chapterFirst(vol, t, v);
    return !!t && (ON_VERSE.has(t.how) || (t.how === 'collected' && !t.nearest));
  }
  async function firstOnVerse(keys, v, w, still) {
    const xs = keys.slice(0, 9), runs = [];
    const start = (i) => { if (i < xs.length && !runs[i]) runs[i] = onVerse(xs[i], v, w).catch(() => false); };
    for (let i = 0; i < xs.length; i += 1) {
      start(i);
      if (volumeFor(xs[i], v).notes[v] == null) { start(i + 1); start(i + 2); }
      if (await runs[i]) return still() ? xs[i] : null;
      if (!still()) return null;
    }
    return null;
  }
  // while it is looked for, nothing that would change: the keys with none pressed, no work named, the line saying what is looked for
  function seeking(w) {
    // (a page of the chapter before, still on its way, is not drawn over it)
    S.token += 1; S.shown = null; clearTimeout(S.openT);
    const what = pane.querySelector('.cp-what');
    pane.querySelector('.cp-who').textContent = 'Commentary'; what.textContent = ''; what.title = '';
    fillList();
    const bodyEl = pane.querySelector('.cp-body');
    bodyEl.classList.add('cp-loading');
    bodyEl.innerHTML = '<p class="cp-empty">Looking for the note…</p>';
    pane.querySelector('.cp-where').textContent = `Looking for a commentary with a note on ${refName(w)} ${w.ch}:${S.verse}…`;
  }
  async function init() {
    const w = where(); if (!w) return;
    const fresh = !document.querySelector('.cp-pane');
    if (!build()) return;
    ensureTabs();
    readCatalogue();
    paintTell();
    const key = `${w.book}/${w.ch}`;
    if (key === lastKey && !fresh) {
      // the same chapter drawn again (another translation): follow the new verse elements
      const v1 = document.querySelector(SITE.verses);
      if (v1 && v1 !== S.firstEl) { S.firstEl = v1; watch(); paint(); heat(); }
      return;
    }
    lastKey = key;
    // (a search for the chapter before, still on its way, is let go: firstOnVerse)
    const tok = (S.initTok = (S.initTok || 0) + 1);
    S.seeking = false;
    // a new chapter: the rail follows the reading line again, its list shut (its key commentaries open the first time it opens: seedDir)
    S.rec = null; S.pin = false; S.hold = false; S.placed = !!w.v; S.dirOpen = new Set(); S.dirSeeded = false;
    setDir(false);
    const [list, rec, hits, pr] = await Promise.all([commentaries(w.book, w.ch), recOf(w.book, w.ch), hitsOf(w.book, w.ch), preachOf(w.book)]);
    // the hits join the list as works the pane can open at their page (wb 2: a list of their own, never a key). (10-22) A work the map
    // files under this book with no page for the chapter is a hit flagged own: where its page is the chapter's own (treats) it is listed
    // as a commentary that treats the chapter there, on the book or the whole Bible as its standing says; the rest with the citations
    const have = new Set(list.map((c) => c.slug));
    for (const x of hits) {
      if (have.has(x.w)) continue;
      // (2026-11-08, survey) a page flagged as treating the chapter whose summary names other chapters, or another book, and never this
      // one, only cites it there: Augustine's Questions on the Heptateuch at col. 785 ("A patristic exegesis of Joshua 19–21 …") was the
      // first commentary on Genesis 15:6, said to "treat this chapter"
      const treats = !!(x.own && x.treats) && !namesOnlyOthers(x.g, w);
      list.push({ slug: x.w, a: x.a || '', t: x.t || x.w, notes: {}, open: x.p, rows: {}, hit: { v: x.v || [], n: x.n, g: x.g, how: x.how || '' }, sh: x.sh,
        wb: treats ? ((RANK.works[x.w] || [])[1] === 1 ? 1 : 0) : 2, treats, score: 0 });
      S.cen[x.w] = x.cen || 0;
    }
    // a work citing the chapter opens at its note on a verse where the reception history knows one, as the commentaries do (10-22)
    const citing = new Map(list.filter((y) => y.wb === 2 || y.treats).map((y) => [y.slug, y]));
    for (const [v, x] of Object.entries((rec && rec.verses) || {})) {
      for (const [slug, p] of Object.entries(x.notes || {})) { const c = citing.get(slug); if (c && !(v in c.notes)) c.notes[v] = p; }
    }
    // the sermons and homilies whose headings name the chapter join the list; its hymns are the Hymns view, offered only where it has any
    const pc = (pr && pr.chapters && pr.chapters[String(w.ch)]) || {};
    addSermons(list, pc.s || [], pr);
    S.preach = pr; S.hymns = (pc.h || []).map(preachRow);
    layout.querySelectorAll('.cp-tabs [data-tab="h"]').forEach((b) => { b.hidden = !S.hymns.length; });
    if (S.tab === 'h' && !S.hymns.length) setTab('c', true);
    S.list = list; S.rec = rec; S.listKey = key;
    fullTitles();
    readYears(rec);
    heat();
    countList();
    // the century of each commentary, from the same list the Citations view reads, so the two name a work alike
    const mo = window.MOScriptureDev;
    if (mo && mo.fetchCommentaries && w.bk) {
      mo.fetchCommentaries(w.bk, +w.ch, mo.emptyFilters()).then((d) => {
        const ofAuthor = new Map();
        for (const e of (d && d.items) || []) if (e.cen) { S.cen[e.w] = e.cen; if (e.a && !ofAuthor.has(e.a)) ofAuthor.set(e.a, e.cen); }
        // a person is one century in the whole list: his hits carry the century of his volumes among the commentaries
        for (const c of S.list) if (c.wb === 2 && ofAuthor.has(c.a)) S.cen[c.slug] = ofAuthor.get(c.a);
        // (2026-11-08) not while the first commentary is looked for: nothing is named until it is chosen (firstOnVerse)
        if (pane && S.list === list) { fillList(); if (S.cur) nameCur(); }
      }).catch(() => {});
    }
    // the reader's own last choice when this chapter has it (his key work on the book), else the book's first key commentary that has
    // the verse (2026-11-08: firstOnVerse), else the first-ranked commentary on the book
    const want = store.get('fr_cp_pick', ''), keys = curated(w.book);
    // (10-22) his commentary on the book or a set on the whole Bible, never a page of his on another book that only cites the chapter
    const mine = want && (keys.find((x) => x.a === want) || S.list.find((x) => x.a === want && x.wb !== 2));
    S.verse = w.v || 1;
    head();
    if (SITE.name === 'mo') creeds();
    // (10-22) the commentary the address asks for (cp=<slug>: the Verse Desk's "Read beside the text"), on the Commentary view, the verse in sight
    // (2026-11-08) and its note brought into view once drawn, as a pick on this page is (the Desk's rows are links to it)
    const asked = askedWork(), pick = asked && S.list.find((x) => x.slug === asked);
    /* AN ADDRESS THAT NAMES A VERSE KEEPS THE PANE ON IT (10-28; a reader's report: "The Revelation 12:7 link opens discussions of
     * Matthew 1:7", then of Revelation 12:1). The rail follows the verse at the top of the reading line, and on load that is the
     * chapter's first verse: the follower replaced the address's verse before the page reached it. A named verse now holds the rail
     * and is brought into view; the reader's own scrolling hands the rail back to the reading line (S.hold). (2026-11-08) An entry gone
     * back to holds it as the pick that made it did (S.pin). */
    const keep = (held) => { if (S.back) S.pin = !!w.v; else S.hold = held; S.back = false; };
    if (pick) {
      setTab('c', true);
      pickWork(pick.slug, true);
      keep(true);
      const el = w.v && SITE.verseEl(w.v); if (el) el.scrollIntoView({ block: SITE.name === 'mo' && !wide.matches ? 'start' : 'center', behavior: 'auto' });
    } else {
      keep(!!w.v);
      if (w.v) {
        const el = SITE.verseEl(w.v); if (el) el.scrollIntoView({ block: SITE.name === 'mo' && !wide.matches ? 'start' : 'center', behavior: 'auto' });
      }
      let c = mine || null;
      if (!c && keys.length > 1) {
        // (2026-11-08) the first key that has the verse; a newer chapter, or a pick of the reader's while it is looked for, wins
        S.cur = null; S.seeking = true; S.firstEl = document.querySelector(SITE.verses); seeking(w);
        c = await firstOnVerse(keys, S.verse, w, () => tok === S.initTok && !S.cur);
        if (tok !== S.initTok) return;
        S.seeking = false;
      }
      c = c || keys[0] || S.list[0];
      if (!S.cur) choose(c ? c.slug : null);
    }
    // the commentary opened goes in the address (the entry replaced, not added)
    remember(false);
    paintHeld();
    S.firstEl = document.querySelector(SITE.verses);
    watch();
    if (S.wantList) { S.wantList = false; openList(); }
  }
  const kick = () => { clearTimeout(kick.t); kick.t = setTimeout(init, 250); };
  window.addEventListener('hashchange', kick); window.addEventListener('popstate', kick);
  new MutationObserver((ms) => { if (ms.some((m) => !pane || !pane.contains(m.target))) kick(); })
    .observe(document.body, { childList: true, subtree: true });
  kick();
})();
