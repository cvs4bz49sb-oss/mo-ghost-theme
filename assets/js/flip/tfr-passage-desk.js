/* TFR Chapter Desk and Book Desk, 2027 design (Ian, Dec 6: "Build both now"). Loaded defer inside {{#> flip/new}} by
   custom-scripture-dev-desk.hbs and custom-scripture-dev.hbs.

   On the desk route, /the-faith-received/scripture/desk/?ref=romans.9 opens the Chapter Desk and ?ref=romans the Book Desk.
   A verse (?ref=romans.9.13) stays the live Verse Desk. Today the live desk answers a chapter or a book with its chooser; this
   file hides that and draws the desk into [data-pd] instead. On the Verse Desk and the Scripture page it adds the links that
   lead here ([data-pd-doors]).

   Data: v1/index/passage-desk/ch/<lib>/<c>.json and bk/<lib>.json on the library worker, precomputed from the SQL tables the
   MCP recipes read (scripture_uses WHERE counted, the edition rule). Builder: MOCA website/tools/passage-desk/build.py.
   Commentaries come live from mo-tfr-verse (/v1/verse/commentaries) through MOScriptureDev.fetchCommentaries. */
(function () {
  'use strict';
  const H = document.documentElement;
  if (!H.classList.contains('flip-2027')) return;
  const S = window.MOScriptureDev;
  if (!S) return;
  const { esc, fmt } = S;
  const libMeta = document.querySelector('meta[name="tfr-library-base"]');
  const DATA = `${((libMeta && libMeta.content) || 'https://mo-tfr-library.mo-podcast-feed.workers.dev').replace(/\/$/, '')}/v1/index/passage-desk`;
  const BY_LIB = new Map(S.BOOKS.map((b) => [b.lib, b]));
  const KINDS = ['quotation', 'explicit', 'allusion', 'exegesis'];
  const KIND_NAME = { quotation: 'Quotes', explicit: 'Cites', allusion: 'Alludes', exegesis: 'Expounds' };
  const shelf = (v) => (window.MOFaithLabel ? window.MOFaithLabel.shelf(v) : v) || '';
  const cen = (n) => (n > 0 ? S.centuryLabel(n) : '');
  const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);
  const authorURL = (name) => `/the-faith-received/author/?a=${encodeURIComponent(name)}`;
  const readerURL = (w, p) => `/the-faith-received/read/?w=${encodeURIComponent(w)}${p ? `#b${encodeURIComponent(p)}-0` : ''}`;
  const chapterDesk = (book, c) => S.deskHref(book, c, 0);
  const bookDesk = (book) => `/the-faith-received/scripture/desk/?ref=${encodeURIComponent(book.slug)}`;
  const askURL = (q) => `/the-faith-received/ask/?ask=${encodeURIComponent(q)}`;
  const getJSON = (url) => fetch(url, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));

  function readRef() {
    const qs = new URLSearchParams(location.search);
    const raw = (qs.get('ref') || '').trim() || [qs.get('b'), qs.get('c'), qs.get('v')].filter(Boolean).join('.');
    const r = S.parseRef(raw);
    if (r) return r;
    const book = raw && !/\d$/.test(raw) ? S.bookFrom(raw.replace(/[.\s]+$/, '')) : null;
    return book ? { book, c: 0, v: 0 } : null;
  }

  /* ── The three desks, one switcher (Ian, Dec 7: "All three desks need to be easily accessible on mobile") ─────────────
     On the Scripture page, the Verse Desk and both new desks: Verse Desk, Chapter Desk, Book Desk as one row of boxes, the
     desk on screen marked. Where no verse is chosen, Verse Desk goes to the desk's own verse picker (#pd-jump) or verse 1. */
  function switcher(book, c, v, here, targets = {}) {
    const items = [
      ['verse', 'Verse Desk', targets.verse || S.deskHref(book, c || 1, v || 1), v ? S.refLabel(book, c, v) : ''],
      ['chapter', 'Chapter Desk', targets.chapter || chapterDesk(book, c || 1), c ? S.refLabel(book, c) : ''],
      ['book', 'Book Desk', bookDesk(book), book.name],
    ];
    return items.map(([k, name, href, sub]) => `<a class="pd-sw" href="${esc(href)}"${k === here ? ' aria-current="page"' : ''}><span>${name}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</a>`).join('');
  }
  function doors(el, ref) {
    if (!ref) { el.hidden = true; return; }
    el.innerHTML = switcher(ref.book, ref.c, ref.v, ref.v && desk ? 'verse' : '');
    el.setAttribute('aria-label', 'Desks');
    el.hidden = false;
  }

  const desk = document.querySelector('[data-sd-desk]');
  const host = document.querySelector('[data-pd]');
  const ref = readRef();

  if (!desk) {
    // The Scripture page: one line of links under the view bar, kept on the chapter the page is showing.
    const el = document.querySelector('[data-pd-doors]');
    if (!el) return;
    // the verse the page has chosen (its panel open) counts too, before the address names it
    let last = '';
    const sync = () => {
      const r = readRef();
      const on = document.querySelector('.bible-verse.is-active[data-v]');
      if (r && on) r.v = Number(on.dataset.v) || r.v;
      const key = r ? `${r.book.slug}.${r.c}.${r.v}` : '';
      if (key !== last) { last = key; doors(el, r); }
    };
    sync();
    const text = document.querySelector('[data-sd-text]');
    if (text) new MutationObserver(sync).observe(text, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('popstate', sync);
    return;
  }
  if (!host || !ref) return;
  if (ref.v) {
    // The Verse Desk: the same links, in their own line under the plate.
    const el = document.querySelector('[data-pd-doors]');
    if (el) doors(el, ref);
    return;
  }

  /* ── The Chapter Desk and the Book Desk ─────────────────────────────────────────────────────────────────────────────── */
  const { book, c } = ref;
  const isBook = !c;
  const label = isBook ? book.name : S.refLabel(book, c);
  const deskName = isBook ? 'Book Desk' : 'Chapter Desk';
  desk.hidden = true;
  host.hidden = false;
  document.title = `${label} | ${deskName} | The Faith Received | Mere Orthodoxy`;
  const plate = document.querySelector('.fx-scr-plate');
  if (plate) {
    const h1 = plate.querySelector('h1'), crumb = plate.querySelector('.fx-crumb'), lede = plate.querySelector('.fx-lede');
    if (h1) h1.textContent = deskName;
    if (crumb) crumb.innerHTML = `<a href="/the-faith-received/">The Faith Received</a> <span aria-hidden="true">&middot;</span> <a href="/the-faith-received/scripture/">Scripture</a> <span aria-hidden="true">&middot;</span> ${isBook ? '' : `<a href="${esc(bookDesk(book))}">${esc(book.name)}</a> <span aria-hidden="true">&middot;</span> `}${deskName}`;
    if (lede) lede.textContent = isBook
      ? 'Everything the library holds on one book of the Bible.'
      : 'Everything the library holds on one chapter of the Bible.';
  }
  host.innerHTML = `<div class="pd-wrap"><p class="pd-status" role="status">Loading the ${esc(deskName)}&hellip;</p></div>`;

  const dataURL = isBook ? `${DATA}/bk/${book.lib}.json` : `${DATA}/ch/${book.lib}/${c}.json`;
  Promise.all([getJSON(dataURL), isBook ? null : getJSON(`${DATA}/bk/${book.lib}.json`).catch(() => null)])
    .then(([d, bk]) => draw(d, bk))
    .catch(() => {
      host.innerHTML = `<div class="pd-wrap"><p class="pd-status">The ${esc(deskName)} for ${esc(label)} could not load. <a class="t-link" href="${esc(S.readerHref(book, c || 1, 0))}">Read ${esc(isBook ? `${book.name} 1` : label)} with its citations</a> instead.</p></div>`;
    });

  /* A tooltip for every chart mark that carries data-tip. One element, kept under the site menu. */
  function tips(root) {
    const tip = document.createElement('div');
    tip.className = 'pd-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    root.appendChild(tip);
    const show = (el) => {
      tip.textContent = el.dataset.tip;
      tip.hidden = false;
      const r = el.getBoundingClientRect(), box = root.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = `${Math.max(0, Math.min(box.width - w, r.left - box.left + r.width / 2 - w / 2))}px`;
      tip.style.top = `${r.top - box.top - tip.offsetHeight - 8}px`;
    };
    const hide = () => { tip.hidden = true; };
    root.addEventListener('pointerover', (e) => { const el = e.target.closest('[data-tip]'); if (el) show(el); });
    root.addEventListener('pointerout', (e) => { if (e.target.closest('[data-tip]')) hide(); });
    root.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); if (el) show(el); });
    root.addEventListener('focusout', hide);
  }

  // A column chart of links: one bar a verse or a chapter, its height the uses, an axis of every fifth (or tenth) label.
  function columns(rows, { href, tip }) {
    const max = Math.max(1, ...rows.map((r) => r.n));
    const step = rows.length > 60 ? 10 : 5;
    return `<div class="pd-cols${rows.length > 60 ? ' pd-cols--dense' : ''}">
      <p class="pd-axis-max t-meta"><span class="t-num">${fmt(max)}</span> uses</p>
      <div class="pd-cols-plot">${rows.map((r) => `<a class="pd-col" href="${esc(href(r))}" data-tip="${esc(tip(r))}" aria-label="${esc(tip(r))}"><i style="height:${Math.max(r.n ? 1.5 : 0, (r.n * 100) / max).toFixed(2)}%"></i></a>`).join('')}</div>
      <div class="pd-cols-axis" aria-hidden="true">${rows.map((r, i) => `<span>${i === 0 || (r.k % step === 0) ? r.k : ''}</span>`).join('')}</div>
    </div>`;
  }

  // A picker beside each chart: on a phone a verse bar is a few pixels wide, so the chart is not the only way in.
  function jump(rows, labelFor, refFor, what, button) {
    return `<form class="pd-jump" id="pd-jump" action="/the-faith-received/scripture/desk/" method="get">
      <label class="t-label" for="pd-jump-sel">${what}</label>
      <div class="pd-jump-row"><select class="t-select" id="pd-jump-sel" name="ref">${rows.map((r) => `<option value="${esc(refFor(r))}">${esc(labelFor(r))} · ${fmt(r.n)} uses</option>`).join('')}</select><button type="submit" class="t-btn t-btn--solid">${button}</button></div>
    </form>`;
  }

  function kindLegend(kinds) {
    const total = KINDS.reduce((a, k) => a + (kinds[k] || 0), 0);
    return `<ul class="pd-legend">${KINDS.map((k) => `<li><i class="pd-k pd-k--${k}" aria-hidden="true"></i>${KIND_NAME[k]} <span class="t-num">${fmt(kinds[k] || 0)}</span> <span class="t-meta">${pct(kinds[k] || 0, total)}%</span></li>`).join('')}</ul>`;
  }

  function traditionTable(trad) {
    const max = Math.max(1, ...trad.map((t) => t[1]));
    return `<div class="t-tblw"><table class="t-tbl pd-trad">
      <thead><tr><th scope="col">Tradition</th><th scope="col"><span class="t-sr">How it was used</span></th><th scope="col" class="t-n">Uses</th><th scope="col" class="t-n">Authors</th></tr></thead>
      <tbody>${trad.map(([sh, n, a, ...k]) => `<tr><th scope="row">${esc(shelf(sh))}</th>
        <td class="pd-bar-cell"><span class="pd-stack" style="width:${((n * 100) / max).toFixed(2)}%">${KINDS.map((kind, i) => (k[i] ? `<i class="pd-k pd-k--${kind}" style="flex:${k[i]} 1 0" data-tip="${esc(`${shelf(sh)}: ${KIND_NAME[kind].toLowerCase()} ${fmt(k[i])} times (${pct(k[i], n)}%)`)}" tabindex="0"></i>` : '')).join('')}</span></td>
        <td class="t-n">${fmt(n)}</td><td class="t-n">${fmt(a)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // Century by century. Shown by default as uses per 10,000 uses of Scripture in that century, so a passage is not simply
  // read as most used in the 16th and 17th centuries, when the library holds the most pages. Raw uses one press away.
  function centuries(rows, mode) {
    const val = (r) => (mode === 'raw' ? r[1] : r[3] || 0);
    const max = Math.max(1, ...rows.map(val));
    return `<div class="pd-cen" data-mode="${mode}">${rows.map((r) => {
      const thin = r[1] < 10;
      const rate = r[3] == null ? '' : `, ${r[3].toLocaleString('en-US', { maximumFractionDigits: 1 })} in every 10,000 uses of Scripture that century`;
      const t = `${cen(r[0])}: ${fmt(r[1])} uses by ${fmt(r[2])} authors${rate}${thin ? '. Few uses, so the rate is unsteady' : ''}`;
      return `<div class="pd-cen-col${thin ? ' is-thin' : ''}" data-tip="${esc(t)}" tabindex="0" aria-label="${esc(t)}"><span class="pd-cen-bar"><i style="height:${((val(r) * 100) / max).toFixed(2)}%"></i></span><span class="pd-cen-l">${r[0]}</span></div>`;
    }).join('')}</div>`;
  }

  function authorIndex(rows, refOf) {
    return `<ol class="t-ix pd-ix">${rows.map(([a, sh, ce, n, , r], i) => `<li${i >= 12 ? ' hidden data-more' : ''}><div class="t-e"><span><a class="pd-name" href="${esc(authorURL(a))}">${esc(a)}</a> <span class="t-meta">${esc([shelf(sh), cen(ce)].filter(Boolean).join(', '))}${r ? ` · most often ${esc(refOf(r))}` : ''}</span></span><span class="t-n">${fmt(n)}</span></div></li>`).join('')}</ol>${rows.length > 12 ? `<button type="button" class="t-more pd-more" data-pd-more>Show all ${rows.length}</button>` : ''}`;
  }

  function argued(d) {
    const loci = d.loci || [];
    if (!loci.length) return '';
    const samples = d.samples || [];
    const top = loci.slice(0, 4).map(([locus, n, , , np, na]) => {
      const said = samples.filter((s) => s[0] === locus && s[6]);
      return `<li><h4 class="t-h">${esc(locus)} <span class="t-meta">${fmt(n)} statements on ${fmt(np)} pages, by ${fmt(na)} authors</span></h4>
        ${said.length ? `<ul class="pd-said">${said.map(([, , a, tr, w, p, txt]) => `<li><p>${esc(txt)}</p><p class="t-meta"><a class="t-link" href="${esc(readerURL(w, p))}">${esc(a)}${tr ? `, ${esc(shelf(tr))}` : ''}, page ${esc(p)}</a></p></li>`).join('')}</ul>` : ''}</li>`;
    }).join('');
    const rest = loci.slice(4);
    const opp = d.opp || [];
    return `<section class="pd-sec" id="pd-argue" aria-labelledby="pd-argue-h"><h3 class="t-h1" id="pd-argue-h">What it was used to argue</h3>
      <p class="t-meta pd-sub">From ${fmt(d.claimPages)} pages with page analysis. ${fmt(d.argued)} of them (${pct(d.argued, d.claimPages)}%) name an opponent.</p>
      <ol class="pd-loci">${top}</ol>
      ${rest.length ? `<h4 class="t-h pd-h4">Other topics</h4><ol class="t-ix pd-ix">${rest.map(([l, n, , , np]) => `<li><div class="t-e"><span>${esc(l)} <span class="t-meta">${fmt(np)} pages</span></span><span class="t-n">${fmt(n)}</span></div></li>`).join('')}</ol>` : ''}
      ${opp.length ? `<h4 class="t-h pd-h4">Opponents named on these pages</h4><ol class="t-ix pd-ix">${opp.map(([o, n, np]) => `<li><div class="t-e"><span>${esc(o)} <span class="t-meta">${fmt(np)} pages</span></span><span class="t-n">${fmt(n)}</span></div></li>`).join('')}</ol>` : ''}
    </section>`;
  }

  function commentaries(d) {
    const items = ((d && d.items) || []).slice().sort((x, y) => (y.imp || 0) - (x.imp || 0) || (x.cen || 99) - (y.cen || 99));
    if (!items.length) return '<p class="t-meta">The library has no commentary indexed for this passage yet.</p>';
    const at = (e) => {
      // the reader opens a commentary at the chapter's printed heading (as MOScriptureDev's atChapter does; not for the Psalms)
      const href = S.sourceHref(e.href, e.w);
      if (isBook || !href || e.anchored !== 'chapter' || book.lib === 'psalms') return href;
      const i = href.indexOf('#');
      return `${(i < 0 ? href : href.slice(0, i))}&at=ch%3A${c}${i < 0 ? '' : href.slice(i)}`;
    };
    const where = (e) => {
      if (!isBook) return e.anchored === 'chapter' ? `Opens at ${esc(label)}` : 'Opens at the book';
      return e.c1 && e.c2 && (e.c1 > 1 || e.c2 < book.chapters) ? `Chapters ${e.c1}&ndash;${e.c2}` : 'Whole book';
    };
    return `<ul class="t-works pd-works">${items.map((e, i) => `<li class="t-work"${i >= 12 ? ' hidden data-more' : ''}><div><a class="t-wt" href="${esc(at(e))}">${esc(e.t)}</a><span class="t-wo">${esc(e.a || '')}</span></div>
      <span class="t-wc">${esc([e.trad ? shelf(e.trad) : '', cen(e.cen)].filter(Boolean).join(', '))}</span>
      <span class="t-wc">${where(e)}</span></li>`).join('')}</ul>
      ${items.length > 12 ? `<button type="button" class="t-more pd-more" data-pd-more>Show all ${fmt(items.length)}</button>` : ''}`;
  }

  function ordinal(n) {
    const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return `${fmt(n)}${s}`;
  }

  function head(d, bk) {
    const prev = !isBook && c > 1 ? c - 1 : 0, next = !isBook && c < book.chapters ? c + 1 : 0;
    const facts = [`${fmt(d.n)} uses by ${fmt(d.a)} authors in ${fmt(d.w)} works`];
    if (!isBook && d.rank) facts.push(`${ordinal(d.rank[0])} most used of the ${fmt(d.rank[1])} chapters in the library`);
    if (!isBook && bk && bk.n) facts.push(`${pct(d.n, bk.n)}% of all uses of ${esc(book.name)}`);
    if (isBook) facts.push(`${book.chapters} ${book.chapters === 1 ? 'chapter' : 'chapters'}`);
    const q = isBook ? `How have the church's teachers read the book of ${book.name}? Cite the commentaries.` : `How have the church's teachers read ${label}? Cite the commentaries.`;
    return `<nav class="pd-switch" aria-label="Desks">${switcher(book, c, 0, isBook ? 'book' : 'chapter', isBook ? { verse: '#pd-verses', chapter: '#pd-jump' } : { verse: '#pd-jump' })}</nav>
      <header class="pd-head">
      <h2 class="t-d3">${esc(label)}</h2>
      <p class="pd-facts">${facts.map((f) => `<span>${f}</span>`).join('')}</p>
      <p class="pd-tools">
        <a class="t-tool" href="${esc(S.readerHref(book, c || 1, 0))}">Read ${esc(isBook ? `${book.name} 1` : label)}</a>
        <a class="t-tool" href="${esc(askURL(q))}">Ask about ${esc(label)}</a>
        ${prev ? `<a class="t-tool" href="${esc(chapterDesk(book, prev))}" aria-label="Previous chapter, ${esc(S.refLabel(book, prev))}">&larr; ${esc(S.refLabel(book, prev))}</a>` : ''}
        ${next ? `<a class="t-tool" href="${esc(chapterDesk(book, next))}" aria-label="Next chapter, ${esc(S.refLabel(book, next))}">${esc(S.refLabel(book, next))} &rarr;</a>` : ''}
      </p></header>`;
  }

  function section(id, title, body, sub) {
    return `<section class="pd-sec" id="pd-${id}" aria-labelledby="pd-${id}-h"><h3 class="t-h1" id="pd-${id}-h">${title}</h3>${sub ? `<p class="t-meta pd-sub">${sub}</p>` : ''}${body}</section>`;
  }

  function draw(d, bk) {
    const vref = (cc, v) => `${S.refLabel(book, cc)}:${v}`;
    const parts = [head(d, bk)];
    const nav = [];
    const add = (id, title, body, sub) => { if (!body) return; nav.push([id, title]); parts.push(section(id, title, body, sub)); };

    if (isBook) {
      const rows = (d.chapters || []).map(([k, n, a]) => ({ k, n, a }));
      add('chapters', 'Chapter by chapter', columns(rows, { href: (r) => chapterDesk(book, r.k), tip: (r) => `${S.refLabel(book, r.k)}: ${fmt(r.n)} uses by ${fmt(r.a)} authors` })
        + jump(rows, (r) => S.refLabel(book, r.k), (r) => `${book.slug}.${r.k}`, 'Chapter', 'Open Chapter Desk'),
        'Each bar opens that chapter&rsquo;s Chapter Desk.');
      add('verses', 'Most used verses', `<ol class="t-ix pd-ix pd-cols2">${(d.verses || []).map(([cc, v, n, a]) => `<li><a class="t-e" href="${esc(S.deskHref(book, cc, v))}"><span>${esc(vref(cc, v))} <span class="t-meta">${fmt(a)} authors</span></span><span class="t-n">${fmt(n)}</span></a></li>`).join('')}</ol>`);
      const order = (sh) => (d.trad || []).findIndex((t) => t[0] === sh);
      const sig = Object.entries(d.sig || {}).sort((x, y) => order(x[0]) - order(y[0]));
      add('traditions-verses', 'Each tradition&rsquo;s most used verses', `<dl class="pd-sig">${sig.map(([sh, vs]) => `<div><dt>${esc(shelf(sh))}</dt><dd>${vs.map(([cc, v, n]) => `<span><a class="t-link" href="${esc(S.deskHref(book, cc, v))}">${esc(vref(cc, v))}</a> <span class="t-meta t-num">${fmt(n)}</span></span>`).join('')}</dd></div>`).join('')}</dl>`);
    } else {
      const rows = (d.verses || []).map(([k, n, a]) => ({ k, n, a }));
      add('verses', 'Verse by verse', columns(rows, { href: (r) => S.deskHref(book, c, r.k), tip: (r) => `${vref(c, r.k)}: ${fmt(r.n)} uses by ${fmt(r.a)} authors` })
        + jump(rows, (r) => vref(c, r.k), (r) => `${book.slug}.${c}.${r.k}`, 'Verse', 'Open Verse Desk'),
        `Each bar opens that verse&rsquo;s Verse Desk.${d.whole ? ` ${fmt(d.whole)} more uses cite the chapter as a whole.` : ''}`);
    }

    parts.push('<div data-pd-comm></div>');
    nav.push(['commentaries', 'Commentaries']);

    if (!isBook && (d.pages || []).length) {
      add('pages', 'Pages that work through the chapter', `<ol class="pd-pages">${d.pages.map(([w, p, a, t, nv, , g]) => `<li><p class="pd-pt"><a class="t-link t-link--strong" href="${esc(readerURL(w, p))}">${esc(t)}</a>, page ${esc(p)}</p><p class="t-meta">${esc(a)} · ${fmt(nv)} of its ${fmt((d.verses || []).length)} verses on this page</p>${g ? `<p class="pd-gist">${esc(g)}</p>` : ''}</li>`).join('')}</ol>`);
    }

    add('traditions', 'How each tradition used it', kindLegend(d.kinds || {}) + traditionTable(d.trad || []));
    add('centuries', 'Century by century', `<div class="t-seg pd-seg" role="group" aria-label="Measure"><button type="button" aria-pressed="true" data-pd-cen="rate">Per 10,000 uses</button><button type="button" aria-pressed="false" data-pd-cen="raw">Uses</button></div><div data-pd-cen-host>${centuries(d.cen || [], 'rate')}</div>`,
      'Per 10,000 uses of Scripture in each century. The library holds far more books from some centuries than from others.');
    add('authors', 'Who used it most', authorIndex(d.authors || [], (r) => (isBook ? S.refLabel(book, r) : vref(c, r))));
    if (isBook && (d.works || []).length) {
      add('works', 'Works that use it most', `<ul class="t-works pd-works">${d.works.map(([w, t, a, n, np, fp]) => `<li class="t-work"><div><a class="t-wt" href="${esc(readerURL(w, fp))}">${esc(t)}</a><span class="t-wo">${esc(a)}</span></div><span class="t-wc">${fmt(n)} uses</span><span class="t-wc">${fmt(np)} pages</span></li>`).join('')}</ul>`);
    }
    let arg = argued(d);
    if (arg) {
      if (isBook) {
        const fought = (d.chapters || []).filter((r) => r[4] >= 30).map((r) => [r[0], r[3], r[4]]).sort((x, y) => y[1] / y[2] - x[1] / x[2]).slice(0, 8);
        if (fought.length > 1) arg = arg.replace(/<\/section>\s*$/, `<h4 class="t-h pd-h4">Where the arguments were</h4><ol class="t-ix pd-ix">${fought.map(([k, ag, np]) => `<li><a class="t-e" href="${esc(chapterDesk(book, k))}"><span>${esc(S.refLabel(book, k))} <span class="t-meta">${fmt(ag)} of ${fmt(np)} pages name an opponent</span></span><span class="t-n">${pct(ag, np)}%</span></a></li>`).join('')}</ol></section>`);
      }
      nav.push(['argue', 'What it was used to argue']);
      parts.push(arg);
    }

    const comp = d.comp || [];
    if (comp.length) {
      const items = isBook
        ? comp.map(([b2, s]) => { const bb = BY_LIB.get(b2); return bb ? `<li><a class="t-e" href="${esc(bookDesk(bb))}"><span>${esc(bb.name)}</span><span class="t-n">${fmt(s)} pages</span></a></li>` : ''; })
        : comp.map(([b2, c2, s]) => { const bb = BY_LIB.get(b2); return bb ? `<li><a class="t-e" href="${esc(chapterDesk(bb, c2))}"><span>${esc(S.refLabel(bb, c2))}</span><span class="t-n">${fmt(s)} pages</span></a></li>` : ''; });
      add('with', isBook ? 'Books read with it' : 'Chapters read with it', `<ol class="t-ix pd-ix pd-cols2">${items.join('')}</ol>`,
        'Cited on the same pages more often than their size alone would predict. The count is the pages they share.');
    }

    parts.push(`<p class="t-meta pd-method">Counts are uses of Scripture recorded on the library&rsquo;s pages. A second copy or edition of a work is counted once. Indexes, tables and catenas (pages that cite more than 40 chapters) count as uses. They are left out of the ${isBook ? 'books read with it' : 'chapters read with it'}${isBook ? '' : ' and the pages that work through the chapter'}. They are also left out of the topics and opponents.</p>`);

    host.innerHTML = `<div class="pd-wrap"><nav class="pd-nav" aria-label="${esc(deskName)} sections"><ul>${nav.map(([id, t]) => `<li><a href="#pd-${id}">${t}</a></li>`).join('')}</ul></nav>${parts.join('')}</div>`;
    const wrap = host.firstElementChild;
    tips(wrap);

    wrap.addEventListener('click', (e) => {
      const more = e.target.closest('[data-pd-more]');
      if (more) { more.previousElementSibling.querySelectorAll('[data-more]').forEach((el) => { el.hidden = false; }); more.remove(); return; }
      const m = e.target.closest('[data-pd-cen]');
      if (m) {
        wrap.querySelectorAll('[data-pd-cen]').forEach((b) => b.setAttribute('aria-pressed', String(b === m)));
        wrap.querySelector('[data-pd-cen-host]').innerHTML = centuries(d.cen || [], m.dataset.pdCen);
      }
    });

    const commHost = wrap.querySelector('[data-pd-comm]');
    S.fetchCommentaries(book, isBook ? undefined : c, S.emptyFilters())
      .then((cd) => { commHost.outerHTML = section('commentaries', `Commentaries on ${esc(label)}`, commentaries(cd)); })
      .catch(() => { commHost.outerHTML = section('commentaries', `Commentaries on ${esc(label)}`, `<p class="t-meta">The commentaries could not load. <a class="t-link" href="${esc(S.readerHref(book, c || 1, 0))}">Open them beside the text</a>.</p>`); });
  }
})();
