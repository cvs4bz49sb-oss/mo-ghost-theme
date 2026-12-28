/* The reader's four working tools: copy the text, copy a link to it, keep
 * the work, keep the passage.
 *
 * One popover rather than four more buttons, because the toolbar is
 * already full and these are actions rather than reading settings.
 *
 * The stores are ours, not the port's. The port ships its own bookmark
 * helper (FRReaderBookmarks) over a localStorage notebook, and nothing
 * in the theme ever bound a button to it. Ours are the same records the
 * rest of the site reads: MOFaithBookmarks is the mo-kit bookmark that
 * All Works draws its row stars from, so a work kept here is kept there,
 * and MOFaithNotebook is what /the-faith-received/desk/ writes from.
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const pop = $("rdToolsPop");
  const btn = $("rdTools");
  if (!pop || !btn) return;

  const say = $("rdToolsSay");
  const BM = window.MOFaithBookmarks;
  const NB = window.MOFaithNotebook;

  // The ported reader folds the collection into the slug; our stores key
  // on the pair, and the pair has to be the one All Works uses or a work
  // kept here is a second record rather than the same one.
  //
  // "aq" is Augustine, whose corpus id is the long name.
  const PREFIX = { eebo: "eebo", pld: "pld", pg: "pg", po: "po", aq: "augustine" };

  const SLUG = (window.frIS||function(x){return x;})(new URLSearchParams(location.search).get("w")) || "";
  const CUT = SLUG.indexOf("-");
  const HEAD = CUT > 0 ? SLUG.slice(0, CUT) : "";

  // Two collections carry no prefix: the Latin Library, whose slugs are
  // author-title, and English Editions. Guessing between them by shape is
  // not possible, and guessing wrong is exactly the bug this exists to
  // close, so the English Editions catalogue is asked. It is 31KB and 69
  // works, it is only ever fetched for an unprefixed slug, and the answer
  // is kept for the life of the page.
  let englishEditions = null;
  function englishEditionSlugs() {
    if (englishEditions) return englishEditions;
    const base = window.__FR_BLOB_BASE__;
    if (!base) return (englishEditions = Promise.resolve(new Set()));
    englishEditions = fetch(`${String(base).replace(/\/$/, "")}/v1/mo/index.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => new Set(((d && d.works) || []).map((w) => String(w.slug))))
      .catch(() => new Set());
    return englishEditions;
  }

  // Resolves the collection. A prefixed slug answers with no fetch at all.
  function where() {
    if (PREFIX[HEAD]) {
      return Promise.resolve({ corpus: PREFIX[HEAD], work: SLUG.slice(CUT + 1), slug: SLUG });
    }
    // Unprefixed: the work id is the whole slug either way, so only the
    // collection is in question.
    return englishEditionSlugs()
      .then((set) => ({ corpus: set.has(SLUG) ? "mo" : "tfr", work: SLUG, slug: SLUG }));
  }

  // What the reader is showing, straight off the chrome it already fills
  // in, so this cannot drift from what the reader believes.
  function work() {
    const t = ($("h1") || {}).textContent || "";
    const a = ($("reader-author") || {}).textContent || "";
    const v = ($("reader-volume") || {}).textContent || "";
    const box = (($("pgJump") || {}).value || "").trim();
    // the councils' page box holds the printed column (FRColumns): here, the page it stands on, as the reader files its pages
    const C = window.FRColumns, page = C && C.on() && box ? String(C.page(box) ?? box) : box;
    return { title: t.trim(), author: a.trim(), volume: v.trim(), page };
  }

  // Migne's volumes are cited by column (corpus owner 2026-09-25: a reader was handed "PL 158, p. 489" and took PL 158
  // for another work). The reader's header now names the series ("Patrologia Latina (PL) 158"); the Patrologia
  // Orientalis and everything else stay by page.
  const unitOf = (volume) => (/\((?:PL|PG)\)|^\s*P[LG]\s*\d/i.test(String(volume || "")) ? "col." : "p.");

  // Where a passage is: the column or page it is on ("col. 615"), or the
  // run it crosses ("cols. 615–617"). A quotation that begins on one column
  // and ends on the next is cited by both, as a footnote would be. The
  // corpus owner (2026-09-28) copied a passage running from col. 615 to
  // col. 617 and was handed "col. 617" — the page box's number, not the
  // words'.
  function locator(volume, first, last) {
    if (!first) return "";
    // a page of the councils holds two columns: from the first page's first column to the last page's last
    const C = window.FRColumns;
    if (C && C.on()) {
      const from = C.columns(first), to = C.columns(last || first);
      return from.length && to.length && from[0] !== to[to.length - 1] ? `cols. ${from[0]}–${to[to.length - 1]}` : C.label(first);
    }
    const unit = unitOf(volume);
    if (!last || String(last) === String(first)) return `${unit} ${first}`;
    return `${unit === "col." ? "cols." : "pp."} ${first}–${last}`;
  }
  // The selection bar (faith-port-read-passage-link.js, loaded after this
  // file) cites the same way.
  window.MOFaithCite = { unitOf, locator };

  // The citation of a passage running from `first` to `last` (folio page
  // numbers; the page in view when nothing is given).
  //
  // The site's own formatter is the port's window.__frCite, which the
  // ported read-tools.js exposes once its citation profile has loaded:
  // the corpus owner's note form (2026-09-28: "Philip Melanchthon, Loci
  // Theologici (1559), CR 21:601, English trans. accessed through The
  // Faith Received, <link>"). It cites one page, so a run of columns is
  // written into its locator ("PL 113:615" → "PL 113:615–617"), and it
  // carries the link itself. Until the port pin brings it here, the line
  // below stands: author, title, volume, column(s).
  function citation(first, last, url, lane) {
    const w = work();
    const page = String(first || w.page || "");
    const end = String(last || page);
    if (page && typeof window.__frCite === "function") {
      try {
        // the port's __frCite runs a page note on to its last page ("digital ed.
        // pp. 257–58"); an older pin ignores the fourth argument and the column
        // range below still applies
        const note = window.__frCite(page, url || "", lane === "orig" ? "orig" : "en", end);
        if (note && end === page) return note;
        if (note && window.FRColumns && window.FRColumns.on()) return note.replace(window.FRColumns.label(page), locator(w.volume, page, end));
        if (note) return note.replace(/(\d):0*(\d+[A-Da-d]?)(?=,)/, (m, v, n) => (n === page ? `${v}:${page}–${end}` : m));
      } catch (e) { /* the older line stands */ }
    }
    return [w.author, w.title, w.volume, locator(w.volume, page, end)].filter(Boolean).join(", ");
  }

  // A link to the passage: the page it starts on, and its first paragraph
  // when one is known. Without a page, the page in view.
  function deepLink(page, rowId) {
    const p = page || work().page, C = window.FRColumns;
    const u = new URL("/the-faith-received/read/", location.origin);
    u.searchParams.set("w", SLUG);
    if (p) u.searchParams.set("p", C ? C.own(p) : p);
    if (rowId) u.hash = C ? C.row(rowId) : rowId;
    return u.href;
  }

  // The clipboard text: the passage, a blank line, its citation, and the
  // link — unless the citation (the note form) already carries the link.
  function withCitation(text, p) {
    const url = deepLink(p.first, p.rowId);
    const cite = citation(p.first, p.last, url, p.lane);
    return `${text}\n\n${cite}${cite.indexOf(url) >= 0 ? "" : `\n${url}`}`;
  }

  /* ---- The passage ------------------------------------------------- */

  // The lanes a copy reads: the reader's lane buttons set only-en or
  // only-la on #app; with neither, both languages are showing.
  function laneShown() {
    const c = ($("app") || {}).className || "";
    return /\bonly-en\b/.test(c) ? "en" : (/\bonly-la\b/.test(c) ? "orig" : "both");
  }
  const pageOf = (row) => { const f = row.closest(".folio"); return (f && f.dataset.page) || ""; };
  // A row's own controls — the Latin reveal, the pencil, the fold toggle,
  // the rail — are not the text, though a plain read of the row would
  // take them ("LATIN" between two paragraphs).
  // A page mark inside a row (.pganchor, "p. 258") is not the text either.
  const CONTROLS = "button, .fr-sec-toggle, .la-rev, .trpencil, .rowx, .hanchor, .pganchor";
  // BRACE DIAGRAMS (Baxter's Methodus, 2026-09-29): the corpus owner copied a
  // diagram across pp. 257-258 and got one run of words, "2. Intellect: 3. Will:
  // II. Sensitive animal nature …"; beside a paragraph, a diagram was not copied
  // at all, since only paragraphs were read. A diagram's members stay lines, two
  // spaces a level, the shallowest at the margin; everything else in its row keeps
  // its own line.
  function diagramText(root) {
    const out = [];
    let cur = "";
    const put = (d) => { const t = cur.replace(/\s+/g, " ").trim(); cur = ""; if (t) out.push({ d, t }); };
    const walk = (n, d) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { cur += c.nodeValue; continue; }
        if (c.nodeType !== 1) continue;
        if (c.classList.contains("rlabel")) { put(null); walk(c, d); put(d); continue; }
        if (c.classList.contains("rkids")) { put(null); walk(c, d + 1); continue; }
        const block = /^(P|DIV|H[1-6]|LI|BLOCKQUOTE|SECTION|TABLE|TR)$/.test(c.tagName);
        if (block) put(null);
        walk(c, d);
        if (block) put(null);
      }
    };
    walk(root, 0);
    put(null);
    const depths = out.filter((x) => x.d != null).map((x) => x.d);
    const lo = depths.length ? Math.min(...depths) : 0;
    return out.map((x) => (x.d == null ? x.t : "  ".repeat(x.d - lo) + x.t)).join("\n");
  }
  // The text of a node, each paragraph on its own line.
  function textOf(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll(CONTROLS).forEach((x) => x.remove());
    if (clone.querySelector(".rlabel")) return diagramText(clone);
    const blocks = Array.from(clone.querySelectorAll("p, h1, h2, h3, h4, li"));
    const leaves = blocks.filter((e) => !blocks.some((o) => o !== e && e.contains(o)));
    return (leaves.length ? leaves : [clone])
      .map((e) => (e.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  }
  // One row as copied text: the lane(s) on show; a column mark as "[col. N]".
  function rowText(row, lane) {
    if (row.classList.contains("rcolm")) {
      const m = (row.textContent || "").replace(/\s+/g, " ").trim();
      return m ? `[${m}]` : "";
    }
    const cells = lane === "both" ? [".la", ".en"] : [lane === "en" ? ".en" : ".la"];
    const parts = cells.map((s) => row.querySelector(`:scope > ${s}`)).filter(Boolean).map(textOf).filter(Boolean);
    return parts.length ? parts.join("\n") : textOf(row);
  }
  // The page a point of the text is on: the last page mark before it in its row
  // (a fallback row holds several pages: Baxter's #b255-0 runs pp. 255-258), else
  // the row's folio. A copy begun on p. 257 is cited from p. 257.
  function pageAt(node, row) {
    let page = pageOf(row);
    row.querySelectorAll(".pganchor[data-page]").forEach((a) => {
      if (a === node || (a.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) page = a.dataset.page;
    });
    return page;
  }
  // A row the folds have hidden (faith-reader-folds.js) is still the work.
  const folded = (row) => row.classList.contains("fr-sec-hid");
  const hidden = (row) => getComputedStyle(row).display === "none";

  // The passage a copy is of: {text, first, last, rowId, lane}, or null.
  //
  // The reader's selection if there is one, otherwise the whole of what is
  // on screen. Lane buttons decide which languages are showing, so the
  // lanes on show are what is read.
  //
  // FOLDED TEXT IS INCLUDED. A section the reader has folded shut is
  // still the work; a quotation must be continuous. The corpus owner
  // (2026-09-28) selected across three folded chapters of Walafrid Strabo
  // and the copy kept their headings and dropped their bodies — "CHAPTER
  // VIII CHAPTER IX CHAPTER X" — because a selection's own text skips what
  // is not rendered. So the rows the selection crosses are read here, the
  // first and last only as far as the selection reaches, the rows between
  // whole, folded or not. Rows hidden for any other reason (an echoed
  // head, a note bank) stay out.
  function passage() {
    const reading = $("reading");
    if (!reading) return null;
    const lane = laneShown();
    const rows = Array.from(reading.querySelectorAll(".row"));
    const picked = [];
    const sel = window.getSelection();
    const range = sel && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0) : null;
    if (range && reading.contains(range.commonAncestorContainer)) {
      rows.forEach((row) => {
        if (!range.intersectsNode(row)) return;
        if (!folded(row) && hidden(row)) return;
        const rr = document.createRange();
        rr.selectNodeContents(row);
        const clipStart = range.compareBoundaryPoints(Range.START_TO_START, rr) > 0;
        const clipEnd = range.compareBoundaryPoints(Range.END_TO_END, rr) < 0;
        let text;
        if (clipStart || clipEnd) {
          if (clipStart) rr.setStart(range.startContainer, range.startOffset);
          if (clipEnd) rr.setEnd(range.endContainer, range.endOffset);
          const box = document.createElement("div");
          box.appendChild(rr.cloneContents());
          text = textOf(box);
        } else {
          text = rowText(row, lane);
        }
        if (text) picked.push({ row, text });
      });
    }
    if (!picked.length) {
      // The reader scrolls inside #scroll, not the window, so the window's
      // height is the wrong ruler for what is on screen. This is the same
      // rect the port's own position capture measures against.
      const scroll = $("scroll");
      const box = scroll ? scroll.getBoundingClientRect() : null;
      const top = box ? box.top : 0;
      const bottom = box && box.height ? box.bottom : window.innerHeight;
      // A folded section whose heading is on screen comes whole: the
      // heading alone would be the same orphan the owner saw.
      let carry = false;
      rows.forEach((row) => {
        if (folded(row)) {
          if (carry) { const t = rowText(row, lane); if (t) picked.push({ row, text: t }); }
          return;
        }
        carry = false;
        if (hidden(row)) return;
        const b = row.getBoundingClientRect();
        if (b.bottom < top || b.top > bottom) return;
        const t = rowText(row, lane);
        if (t) picked.push({ row, text: t });
        carry = row.classList.contains("is-collapsed");
      });
    }
    if (!picked.length) {
      // A geometry test that finds nothing must not be the reason a reader
      // cannot copy. Fall back to the column itself.
      const t = textOf(reading);
      const w = work();
      return t ? { text: t, first: w.page, last: w.page, rowId: "", lane } : null;
    }
    const w = work();
    const firstRow = picked[0].row, lastRow = picked[picked.length - 1].row;
    const selected = range && reading.contains(range.commonAncestorContainer);
    return {
      text: picked.map((p) => p.text).join("\n\n"),
      first: (selected ? pageAt(range.startContainer, firstRow) : pageOf(firstRow)) || w.page,
      last: (selected ? pageAt(range.endContainer, lastRow) : pageOf(lastRow)) || w.page,
      rowId: picked[0].row.id || "",
      lane,
    };
  }
  // For the theme's checks (scripts/) and a console: what a copy would carry.
  window.MOFaithReadTools = { passage, citation, deepLink, withCitation, rowText };

  function note(msg, bad) {
    if (!say) return;
    say.textContent = msg;
    say.classList.toggle("is-bad", !!bad);
  }

  function copyRaw(text) {
    if (!navigator.clipboard) return Promise.reject(new Error("no clipboard"));
    return navigator.clipboard.writeText(text);
  }

  async function toClipboard(text, ok) {
    try {
      await navigator.clipboard.writeText(text);
      note(ok);
    } catch (e) {
      // Clipboard access is refused outright in some browsers when the
      // click is not trusted, so say what happened rather than nothing.
      note("Your browser would not let the page copy. Select the text and copy it.", true);
    }
  }

  /* ---- The four ---------------------------------------------------- */

  $("rdCopyText").addEventListener("click", () => {
    const p = passage();
    if (!p) { note("Wait for the text to appear.", true); return; }
    // The citation travels with the words. A quotation pasted into a
    // footnote without its source is the thing this library exists to
    // stop happening.
    toClipboard(withCitation(p.text, p), "Text and citation copied.");
  });

  $("rdCopyLink").addEventListener("click", () => {
    toClipboard(deepLink(), "Link to this page copied.");
  });

  const keep = $("rdKeep");
  function drawKeep(on) {
    keep.setAttribute("aria-pressed", on ? "true" : "false");
    // Only the label. Writing textContent here would take the
    // description span with it, and the row would lose its second line
    // the first time anyone kept anything.
    const label = keep.querySelector(".rdt-l");
    // "Bookmark", with a bookmark icon beside it (Ian, 2026-09-23).
    if (label) label.textContent = on ? "Bookmarked" : "Bookmark";
  }
  if (!BM || !BM.available || !BM.available()) {
    // Not disabled: a disabled button swallows the click, and the click
    // is what raises the subscribe pop-up (data-feature-gate on the
    // button; feature-gate.js). A signed-in reader never lands here.
    keep.title = "Sign in to bookmark a work";
  } else {
    // Disabled until the collection is known, because the id is what the
    // button acts on and an id built from a guess is the whole bug.
    keep.disabled = true;
    where().then((at) => {
      const id = BM.idFor(at.corpus, at.work);
      const paint = () => drawKeep(BM.has(id) === true);
      BM.ready().then(paint).catch(() => {});
      if (BM.subscribe) BM.subscribe(paint);
      keep.disabled = false;
      keep.addEventListener("click", () => {
        keep.disabled = true;
        Promise.resolve(BM.toggle(id))
          .then((on) => { drawKeep(on === true); note(on ? "Kept. It is in your bookmarks." : "Removed from your bookmarks."); })
          .catch(() => note("That could not be saved. Try again.", true))
          .finally(() => { keep.disabled = false; });
      });
    });
  }

  $("rdNote").addEventListener("click", () => {
    if (!NB) { note("The notebook could not load. Reload and try again.", true); return; }
    const p = passage();
    if (!p) { note("Wait for the text to appear.", true); return; }
    const w = work();
    const url = deepLink(p.first, p.rowId);
    const cite = citation(p.first, p.last, url, p.lane);
    where().then((at) => {
      NB.add(NB.newEntry({
        kind: "selection",
        corpus: at.corpus,
        work: at.work,
        title: w.title,
        author: w.author,
        cite,
        anchor: locator(w.volume, p.first, p.last),
        url,
        text: p.text,
      }));
      note("Saved to your notebook.");
    }).catch(() => note("That could not be saved to the notebook.", true));
  });


  /* ---- Paragraph anchors -------------------------------------------
   *
   * The toolbar's Copy acts on the passage in view, which is the right
   * unit for reading and the wrong one for citing. Every block the
   * engine renders already carries a stable id — reader-core stamps
   * rw.id = "b" + page + "-" + n on each .row — so a paragraph is
   * addressable; nothing in the interface admitted it.
   *
   * A rail follows the pointer down the column and acts on the block it
   * is beside: ¶ copies a link that lands on that paragraph, ⧉ copies
   * the paragraph with its citation under it.
   */
  // Resolved per event, never held. See the delegation note below.
  const readingNow = () => $("reading");
  // No matchMedia gate here. Asking "(hover: hover)" once, at load, made
  // whether the feature exists at all depend on what the browser reported
  // in that instant, and a wrong answer then was permanent and silent.
  // Whether the rail SHOWS is a CSS question, answered in the skin by a
  // media query that re-evaluates itself; pointer events on a touch-only
  // device simply never arrive.
  {
    const rail = document.createElement("div");
    rail.className = "fr-para-rail";
    rail.hidden = true;
    rail.innerHTML =
      '<button type="button" data-a="link" title="Copy a link to this paragraph"' +
      ' aria-label="Copy a link to this paragraph">' +
      // A link icon, not a pilcrow (Ian, 2026-09-23).
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"' +
      ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/>' +
      '<path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg></button>' +
      '<button type="button" data-a="copy" title="Copy this paragraph, with its citation"' +
      ' aria-label="Copy this paragraph, with its citation">\u29c9</button>';
    // NOT appended here. The engine renders each work by replacing the
    // contents of #reading, so a rail attached at load is thrown away the
    // moment a work arrives — and again on every page turn. It is
    // re-attached on demand instead, which survives every re-render
    // without having to know when one happened.
    // DELEGATED FROM THE DOCUMENT, with #reading looked up per event.
    // The engine does not refill the reading column when a work arrives,
    // it REPLACES the <main id="reading"> element. A listener bound to
    // the one present at load is left on a detached node, still
    // listening, never firing — which is why re-attaching the rail three
    // times changed nothing. Nothing this feature owns may outlive a
    // re-render.
    let host = null;
    document.addEventListener("pointerover", (e) => {
      const reading = readingNow();
      if (!reading || !e.target.closest) return;
      const row = e.target.closest(".row[id]");
      if (!row || !reading.contains(row)) {
        if (!e.target.closest("#reading")) { rail.hidden = true; host = null; }
        return;
      }
      if (rail.parentElement !== reading) reading.appendChild(rail);
      host = row;
      const box = reading.getBoundingClientRect();
      rail.style.top = `${row.getBoundingClientRect().top - box.top}px`;
      // Beside the text, not at the column's far edge (Ian, 2026-09-23:
      // "Move these icons closer into the text so it's right next to the
      // text"). The row spans the column; the words start where its first
      // visible lane starts, so the rail sits a hair to the left of that.
      const lane = [...row.children].find((c) => c !== rail && c.getClientRects().length
        && (c.textContent || "").trim()) || row;
      const left = lane.getBoundingClientRect().left - box.left - 30;
      rail.style.left = `${Math.max(0, Math.round(left))}px`;
      rail.hidden = false;
    });

    // The rail reports on its own face. The Tools popover's status line
    // is shut when the rail is in use, so saying it there says nothing.
    function flash(b, mark) {
      // innerHTML, not textContent: the link button's face is an icon.
      const was = b.innerHTML;
      b.textContent = mark;
      setTimeout(() => { b.innerHTML = was; }, 1100);
    }

    rail.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !host) return;
      e.preventDefault();
      const p = { first: pageOf(host), last: pageOf(host), rowId: host.id, lane: laneShown() };
      const body = b.getAttribute("data-a") === "link"
        ? deepLink(p.first, host.id)
        : withCitation(rowText(host, p.lane), p);
      copyRaw(body).then(() => flash(b, "\u2713"), () => flash(b, "\u2715"));
    });
  }

  /* ---- The thumb bar's two dead buttons ----------------------------
   *
   * reader-core wires the phone toolbar's Search and Research buttons to
   * window.__frOpenSearch and window.__frOpenNotebook, and each call site
   * is guarded, so when the global is missing the button silently does
   * nothing at all. Both were missing here:
   *
   *   __frOpenNotebook is defined only in index.in05.js, the library
   *   landing bundle, which the reader does not load.
   *   __frOpenSearch is defined nowhere in the port, on any page.
   *
   * So two of the five buttons on the phone toolbar had never worked.
   * Defining the globals is the whole fix: the engine's call sites are
   * already there and already correct, and his file stays untouched.
   */
  /* Ask, on a touch screen.
   *
   * reader-core binds every thumb-bar button like this:
   *
   *   b.addEventListener("touchend", e => {
   *     e.preventDefault(); b.onclick && b.onclick(); }, {passive:false});
   *
   * preventDefault on touchend SUPPRESSES THE SYNTHETIC CLICK. Every
   * other button survives that, because each has a real onclick doing
   * the work. Ask's onclick is `if (window.__openAsk) __openAsk("")`,
   * and __openAsk is defined nowhere in the port — so on a phone the tap
   * fired the no-op, the click never happened, and the document-level
   * delegate in ask-workspace.js that actually opens Ask never ran.
   *
   * With a mouse there is no touchend, the click survives, the delegate
   * fires and Ask opens. That is the whole reason this read as working
   * in testing and dead on Ian's phone.
   *
   * The delegate opens on anything matching [data-m="ask"], so the fix
   * is to give it a click it will accept.
   */
  if (!window.__openAsk) {
    window.__openAsk = function () {
      let proxy = document.getElementById("moAskProxy");
      if (!proxy) {
        proxy = document.createElement("button");
        proxy.id = "moAskProxy";
        proxy.type = "button";
        proxy.setAttribute("data-m", "ask");
        proxy.setAttribute("aria-hidden", "true");
        proxy.tabIndex = -1;
        // Not `hidden` and not display:none: it has to stay a real node
        // in the tree for closest() to match it from the event target.
        proxy.style.cssText =
          "position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;";
        document.body.appendChild(proxy);
      }
      proxy.click();
    };
  }

  // __frOpenSearch is NOT defined here any more. It opens the find bar
  // now — assets/js/page/faith-port-read-find.js — which is what a
  // magnifying glass on a reader means. This used to open the contents
  // panel and focus its heading filter, which searched the table of
  // contents rather than the text.

  // NO __frOpenNotebook. The Research panel it opened has been removed:
  // it was library-landing markup carried into this template without the
  // wiring, every one of its thirty-five controls was dead, it shipped
  // with `inert` set — so a real tap could not even reach its close
  // button — and one control navigated to /read/? and discarded the work
  // being read. Defining this global made an inert panel reachable,
  // which was worse than leaving the button doing nothing. The thumb
  // bar's Research button is hidden in the skin to match.

  /* ---- The popover ------------------------------------------------- */

  /* ONE MENU AT A TIME.
   *
   * Tools and Aa are two popovers hanging off the same corner of the same
   * toolbar, and each one's dismissal is a document-level click handler:
   * reader-core watches for a click outside #aaPop, this file closes Tools
   * on any click at all. Both openers call stopPropagation, so neither
   * handler ever sees the other's button — press Aa with Tools open and
   * you get two menus stacked on top of each other, which is most of what
   * "a lot of jumpiness when you open things" looks like on the toolbar.
   *
   * Each opener closes the other here rather than in reader-core.js:
   * #aaPop has a public state (the `on` class plus aria-expanded on
   * #aaBtn) and this file already owns Tools. The listeners are added
   * after reader-core has assigned its own onclick properties, so they
   * run second and read the state that handler just set.
   */
  const aaPop = $("aaPop"), aaBtn = $("aaBtn");
  function closeAa() {
    if (!aaPop) return;
    aaPop.classList.remove("on");
    delete aaPop.dataset.locJump;
    if (aaBtn) aaBtn.setAttribute("aria-expanded", "false");
  }
  function open(on) {
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    pop.classList.toggle("is-open", on);
    if (on) closeAa();
    if (!on) note("");
  }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    open(btn.getAttribute("aria-expanded") !== "true");
  });
  // Anything that leaves #aaPop open shuts Tools: the Aa button itself, and
  // the location button, which opens the same panel on its page field.
  if (aaBtn) aaBtn.addEventListener("click", () => { if (aaPop && aaPop.classList.contains("on")) open(false); });
  if ($("reader-location")) $("reader-location").addEventListener("click", () => { if (aaPop && aaPop.classList.contains("on")) open(false); });
  pop.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => open(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") {
      open(false);
      btn.focus();
    }
  });
})();
