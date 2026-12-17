/* Scripture set like a printed Bible: the shaping shared by TFR Scripture (flip/tfr-scripture-format.js) and the Daily
   Liturgy reader (daily-liturgy-reader.js), so a passage reads the same in both. Styles: css/flip/tfr-scripture-format.css.

   The text from bolls.life comes as one paragraph. MOBibleFormat.format(box, lib, chapter) reshapes a .bolls-scripture box
   from verse-level structure taken from the Berean Standard Bible (public domain; ebible.org USFM, built by MOCA
   website/tools/bible-format/build.py into v1/index/bible-format/<lib>.json on the library worker): section headings, a
   psalm's title, paragraph openings, poetry lines with their indent and stanza breaks. A poetry verse in another translation
   breaks at the punctuation nearest each of the Berean's line breaks, and stays one line where no punctuation is near. The
   verse elements (.bible-verse[data-v]) are moved, never rebuilt, so every hook on them keeps working. A book with no
   structure (the deuterocanon) is left as it is. */
(function () {
  'use strict';
  const libMeta = document.querySelector('meta[name="tfr-library-base"]');
  const BASE = `${((libMeta && libMeta.content) || 'https://mo-tfr-library.mo-podcast-feed.workers.dev').replace(/\/$/, '')}/v1/index/bible-format`;
  const books = new Map();
  const load = (lib) => {
    if (!books.has(lib)) books.set(lib, fetch(`${BASE}/${encodeURIComponent(lib)}.json`, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return books.get(lib);
  };
  const fold = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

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
    const lead = raw.match(/^\s*/)[0];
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
      s.textContent = `${t} `; // the number sits in the margin, so no space before the first line
      if (i === 0 && sup) s.prepend(sup);
      el.appendChild(s);
    });
    return true;
  }

  async function format(box, lib, chapter) {
    box.classList.add('fx-fmt');
    const data = await load(lib);
    const ch = data && data.ch && data.ch[String(chapter)];
    const verses = [...box.querySelectorAll('.bible-verse[data-v]')];
    if (!ch || !verses.length || !box.isConnected) return;
    const q = ch.q || {}, paras = new Set(ch.p || []), stanzas = new Set(ch.b || []), heads = ch.h || {};
    const out = [];
    let block = null, kind = '';
    const open = (k, cls) => { block = document.createElement(k === 'q' ? 'div' : 'p'); block.className = cls; kind = k; out.push(block); return block; };
    if (ch.d && Number(verses[0].dataset.v) === 1) {
      // CSB, NASB and KJV carry the title inside verse 1, worded their own way ("sons of Korah" is common to all).
      const opening = fold(verses[0].textContent).slice(0, fold(ch.d).length + 40);
      if (!opening.includes(fold(ch.d.trim().split(/\s+/).slice(-3).join(' ')))) {
        const d = document.createElement('p'); d.className = 'fx-bd'; d.textContent = ch.d; out.push(d);
      }
    }
    let lastV = 0, stanza = null;
    for (const el of verses) {
      const v = Number(el.dataset.v);
      if (v !== lastV) for (const h of heads[v] || []) { const e = document.createElement('h3'); e.className = 'fx-bh'; e.textContent = h; out.push(e); block = null; kind = ''; }
      const newStanza = v !== lastV && stanzas.has(v);
      lastV = v;
      // A translation that marks its own poetry (CSB) keeps its own lines: one element per line, several to a verse.
      const own = el.parentElement.closest('.line');
      if (own) {
        const st = own.closest('.stanza');
        if (kind !== 'q' || st !== stanza || newStanza) open('q', `fx-bq${kind === 'q' ? ' fx-bq--stanza' : ''}`);
        stanza = st;
        const s = document.createElement('span');
        s.className = `fx-ql fx-ql--${own.classList.contains('indent') ? 2 : 1}`;
        s.append(...el.childNodes, ' ');
        el.appendChild(s);
        el.classList.add('fx-qv');
        block.appendChild(el);
        continue;
      }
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

  // Wrap each verse of a passage in .bible-verse[data-v], the shape format() reads. TFR Scripture does its own
  // (scripture-dev-core.js markVerses), with the button roles its verse panel needs.
  function wrapVerses(box) {
    let v = 0;
    box.querySelectorAll('p, .line').forEach((b) => {
      let span = null;
      [...b.childNodes].forEach((n) => {
        const num = n.nodeName === 'SUP' && /^\s*\d+\s*$/.test(n.textContent);
        if (num) v = Number(n.textContent);
        if (v && (num || !span)) {
          span = document.createElement('span');
          span.className = 'bible-verse';
          span.dataset.v = v;
          b.insertBefore(span, n);
        }
        if (span) span.appendChild(n);
      });
    });
  }

  // Library slug of a book by its number, 1 to 66 (the library names its books as the ASV does: "i-samuel").
  const LIBS = ('genesis exodus leviticus numbers deuteronomy joshua judges ruth i-samuel ii-samuel i-kings ii-kings i-chronicles '
    + 'ii-chronicles ezra nehemiah esther job psalms proverbs ecclesiastes song-of-solomon isaiah jeremiah lamentations ezekiel daniel '
    + 'hosea joel amos obadiah jonah micah nahum habakkuk zephaniah haggai zechariah malachi matthew mark luke john acts romans '
    + 'i-corinthians ii-corinthians galatians ephesians philippians colossians i-thessalonians ii-thessalonians i-timothy ii-timothy '
    + 'titus philemon hebrews james i-peter ii-peter i-john ii-john iii-john jude revelation-of-john').split(' ');

  window.MOBibleFormat = { format, wrapVerses, libOf: (num) => LIBS[num - 1] };
})();
