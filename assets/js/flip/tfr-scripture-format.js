/* TFR Scripture, 2027 design: the chapter set like a printed Bible (Ian, Dec 7: "make sure the formatting of the whole of
   scripture is the same as in actual bibles. Not just a huge wall of text"). Loaded defer inside {{#> flip/new}} by
   custom-scripture-dev.hbs.

   The text from bolls.life comes as one paragraph. This file reshapes the chapter on screen from verse-level structure taken
   from the Berean Standard Bible (public domain; ebible.org USFM, built by MOCA website/tools/bible-format/build.py into
   v1/index/bible-format/<lib>.json on the library worker): section headings, a psalm's title, paragraph openings, poetry
   lines with their indent and stanza breaks. A poetry verse in another translation breaks at the punctuation nearest each of
   the Berean's line breaks, and stays one line where no punctuation is near. The verse elements (.bible-verse[data-v]) are
   moved, never rebuilt, so every hook on them keeps working. A book with no structure (the deuterocanon) is left as it is. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const S = window.MOScriptureDev;
  const text = document.querySelector('[data-sd-text]');
  if (!S || !text) return;
  const libMeta = document.querySelector('meta[name="tfr-library-base"]');
  const BASE = `${((libMeta && libMeta.content) || 'https://mo-tfr-library.mo-podcast-feed.workers.dev').replace(/\/$/, '')}/v1/index/bible-format`;
  const books = new Map();
  const load = (lib) => {
    if (!books.has(lib)) books.set(lib, fetch(`${BASE}/${encodeURIComponent(lib)}.json`, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return books.get(lib);
  };
  const fold = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

  function current() {
    const r = S.parseRef(new URLSearchParams(location.search).get('ref') || '');
    const head = text.querySelector('.bible-chapter-heading');
    const n = head && Number((head.textContent.match(/\d+/) || [])[0]);
    return r && (!n || n === r.c) ? r : null;
  }

  // Where to break a verse's words into the Berean's lines: the punctuation nearest each line's start, in order.
  function splits(str, fracs) {
    const cands = [];
    const re = /[,;:.!?’”—)]+\s+/g;
    let m;
    while ((m = re.exec(str))) cands.push(m.index + m[0].length);
    const out = [];
    let prev = 0;
    for (const f of fracs) {
      const want = f * str.length;
      let best = -1;
      for (const c of cands) if (c > prev + 6 && c < str.length - 6 && Math.abs(c - want) <= Math.max(14, str.length * 0.18) && (best < 0 || Math.abs(c - want) < Math.abs(best - want))) best = c;
      out.push(best);
      if (best > 0) prev = best;
    }
    return out;
  }

  // Split one poetry verse into its lines. Only a verse that holds its number and plain text is split.
  function lines(el, spec) {
    const sup = el.querySelector(':scope > sup');
    const rest = [...el.childNodes].filter((n) => n !== sup);
    if (rest.some((n) => n.nodeType !== 3)) return false;
    const raw = rest.map((n) => n.textContent).join('');
    const lead = raw.match(/^[\s ]*/)[0];
    const str = raw.slice(lead.length).replace(/\s+$/, '');
    const at = splits(str, spec.slice(1).map((l) => l[0]));
    const segs = [];
    let from = 0, lvl = spec[0][1];
    at.forEach((cut, i) => { if (cut > 0) { segs.push([str.slice(from, cut).trimEnd(), lvl]); from = cut; lvl = spec[i + 1][1]; } else if (!segs.length && lvl === 0) lvl = spec[i + 1][1]; });
    segs.push([str.slice(from), lvl]);
    el.textContent = '';
    segs.forEach(([t, l], i) => {
      const s = document.createElement('span');
      s.className = `fx-ql fx-ql--${l}`;
      s.textContent = `${t} `;   // the number sits in the margin, so no space before the first line
      if (i === 0 && sup) s.prepend(sup);
      el.appendChild(s);
    });
    return true;
  }

  async function format() {
    const box = text.querySelector('.bolls-scripture:not(.fx-fmt)');
    const ref = current();
    if (!box || !ref) return;
    box.classList.add('fx-fmt');
    const data = await load(ref.book.lib);
    const ch = data && data.ch && data.ch[String(ref.c)];
    const verses = [...box.querySelectorAll('.bible-verse[data-v]')];
    if (!ch || !verses.length || !box.isConnected) return;
    const q = ch.q || {}, paras = new Set(ch.p || []), stanzas = new Set(ch.b || []), heads = ch.h || {};
    const out = [];
    let block = null, kind = '';
    const open = (k, cls) => { block = document.createElement(k === 'q' ? 'div' : 'p'); block.className = cls; kind = k; out.push(block); return block; };
    if (ch.d) {
      const first = verses[0] && fold(verses[0].textContent).slice(1, 16);
      if (!first || !first.startsWith(fold(ch.d).slice(0, 12))) {
        const d = document.createElement('p'); d.className = 'fx-bd'; d.textContent = ch.d; out.push(d);
      }
    }
    for (const el of verses) {
      const v = Number(el.dataset.v);
      for (const h of heads[v] || []) { const e = document.createElement('h3'); e.className = 'fx-bh'; e.textContent = h; out.push(e); block = null; kind = ''; }
      const spec = q[v];
      if (spec) {
        const prose = spec[0][1] === 0;
        if (prose) { if (kind !== 'p') open('p', 'fx-bp'); }
        else if (kind !== 'q' || stanzas.has(v)) open('q', `fx-bq${kind === 'q' ? ' fx-bq--stanza' : ''}`);
        const split = lines(el, spec);
        if (prose && split && spec.length > 1) {
          // the verse opens in the paragraph and its quotation runs on as poetry
          const lead = el.querySelector('.fx-ql--0');
          if (lead) { lead.classList.remove('fx-ql--0'); lead.classList.add('fx-ql--lead'); }
          block.appendChild(el);
          open('q', 'fx-bq');
          continue;
        }
        if (prose && !split) { block.appendChild(el); continue; }
        if (kind !== 'q') open('q', 'fx-bq');
        el.classList.add('fx-qv');
        block.appendChild(el);
        continue;
      }
      if (kind !== 'p' || paras.has(v)) open('p', 'fx-bp');
      block.appendChild(el);
    }
    box.replaceChildren(...out.filter((b) => b.childNodes.length));
    box.classList.add('fx-fmt-done');
  }

  new MutationObserver(() => { if (text.querySelector('.bolls-scripture:not(.fx-fmt)')) format(); }).observe(text, { childList: true, subtree: true });
  format();
})();
