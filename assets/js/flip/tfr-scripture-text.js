/* TFR Scripture, 2027 design: the commentary note set as a clean modern page (Ian, Dec 5: "super clean, modernized, paragraph split.
   Make sure it opens up to the right spot every time"). Loaded defer inside {{#> flip/new}} by custom-scripture-dev.hbs, after
   faith-modernize.js and faith-port-read-paragraphs.js.

   commentary-pane.js still finds and draws the note. This file only reshapes what it drew, for display:
     clean()  the printed edition's furniture out of the words (column numbers, footnote marks, empty brackets, double hyphens);
     split    long paragraphs broken at sentence ends with the Reader's own splitter (FRParaSplit, fr_para_split);
     modern   English set in today's spelling with the Reader's engine (FaithModernize, fx_modernize, gate tfr-modernize);
     land     after a choice (a commentator, a verse, a language, a cp= address), the page or the phone's sheet brought to the note.
   clean() and its helpers are pure and run in node: scripts/check-cp-text-clean.mjs holds fixtures from real notes. */
(function (root) {
  'use strict';

  const words = (s) => new Set(s.split(' '));
  // a number after one of these is a reference, not a footnote mark ("book 1", "Psalm 23", "chapters 26")
  const REF = words('book books chapter chapters chap cap caput capite capitulo verse verses ver vers v vv col cols column columns p pp page pages '
    + 'lib libro liber libri tom tomus volume vol hom homily homilies homilia sermon sermons serm sermo tract tractate tractatus epistle epistles '
    + 'ep epist letter letters q quaest question questions art article articles sect section sections n no num number numbers part parts pars '
    + 'psalm psalms ps psal psalmus psalmi psalmo psalmum year years anno annis annos aged lect lecture lectures lectio dist distinction disp '
    + 'objection obj reply canon canons session line lines fol folio ode odes carm hymn hymns note notes paragraph class century centuries '
    + 'day days hour hours month months week weeks age chapt ch cc vers versus versum versu '
    + 'genesis exodus leviticus numbers deuteronomy joshua judges ruth samuel kings chronicles ezra nehemiah esther job proverbs ecclesiastes '
    + 'song songs canticles isaiah jeremiah lamentations ezekiel daniel hosea joel amos obadiah jonah micah nahum habakkuk zephaniah haggai '
    + 'zechariah malachi tobit judith wisdom sirach ecclesiasticus baruch maccabees matthew mark luke john acts romans corinthians galatians '
    + 'ephesians philippians colossians thessalonians timothy titus philemon hebrews james peter jude revelation apocalypse '
    + 'numeri deuteronomium josue judicum regum paralipomenon esdrae proverbiorum isaias isaiae jeremias jeremiae ezechiel ezechielis '
    + 'danielis osee matthaeum matthaei marci marcum lucae lucam joannis joannem ioannis actuum romanos corinthios galatas ephesios '
    + 'philippenses colossenses thessalonicenses timotheum titum hebraeos jacobi petri judae apocalypsis exodi levitici iob job psalmorum '
    + 'gen exod lev deut josh judg sam kgs chron neh esth psa prov eccles eccl isa jer lam ezek eze dan hos mic hab zeph hag zech mal matt '
    + 'mk lk jn joh rom cor gal eph phil col thess tim tit heb jas pet rev apoc');
  // a number after one of these belongs to the phrase ("the 12 apostles", "in 1520", "et 3")
  const FUNC = words('the a an of in on at to by for from with and or nor but than about some all only over under after before his her its '
    + 'their our these those every each nearly almost within upon into unto till until since during between among around both is are was '
    + 'were be been has have had which that who what when where while as if then also even no not one et ac atque de ex e ab ad per cum '
    + 'sub super inter post ante contra apud pro sine quam vel aut sive ut circiter fere supra infra');
  // a number before one of these is a quantity ("80 years", "40 days")
  const UNIT = words('years year days day months month weeks week hours hour times men women persons people books chapters verses letters '
    + 'words cubits talents shekels thousand thousands hundred hundreds miles feet pounds souls generations kings sons daughters children '
    + 'apostles disciples tribes nations parts ways kinds sorts things reasons senses heavens elements loaves fishes anni annos annis dies '
    + 'diebus menses libri libros capita homines viri partes modis horarum horis dierum annorum mensium');
  const ROMAN = /^[IVXLCDM]+$/;
  const SUP = /\s?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g;
  const TITLE = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

  // the verse line a note opens with, set as its own small heading: "(Chap. I.--Ver. 1.)", "VER. 1.--", "Vers. 1.", "CHAP. I. Verse 1."
  const HEADS = [
    /^\(\s*(chap|cap|caput)\.?\s+([IVXLC]+)\.?\s*(?:--|[—–-])?\s*(verse|vers|ver|v)\.?\s*(\d+)\.?\s*\)\s*/i,
    /^(chap|cap)\.\s+([IVXLC]+)\.\s+(verse|vers|ver)\.?\s+(\d+)\.\s*(?:--|[—–])?\s*/i,
    /^()()(verse|vers|ver)\.?\s+(\d+)\.\s*(?:--|[—–])\s*/i,
    /^()()(verse|vers\.|ver\.)\s+(\d+)\.\s+(?=\S)/i,
  ];
  const LABEL = { verse: 'Verse', caput: 'Cap.' };
  const label = (w) => LABEL[w.toLowerCase()] || `${TITLE(w.replace(/\.$/, ''))}.`;
  function head(text) {
    for (const rx of HEADS) {
      const m = rx.exec(text);
      if (m) return { head: `${m[1] ? `${label(m[1])} ${m[2]}, ` : ''}${label(m[3])} ${m[4]}`, rest: text.slice(m[0].length) };
    }
    return { head: '', rest: text };
  }

  // a bare footnote mark after a word: "Tertullian 16 argues", "PREFACE 1 .", "beginning 306 17 of", never "book 1" or "the 12". A
  // paragraph dense with such numbers is a table (Piscator's years from Adam), and keeps them all.
  const MARK = /(^|[\s(“"«])([A-Za-zÀ-ÖØ-öø-ÿ’']{2,})(\s+)(\d{1,4}(?:\s+\d{1,3})?)(?=(\s+\S+)|[,.;:!?)\]»”]|$)/g;
  function isMark(all, word, at, s) {
    const after = s.slice(at + all.length);
    const w = word.toLowerCase().replace(/[’']s$/, '');
    if (REF.has(w) || FUNC.has(w) || ROMAN.test(word)) return false;
    // a reference or a range: "16, 17", "3:16", "301-302", "44. 24", "Heresy 59.", "Iofuë 24,", "2 Machab.", "100 Gen.21."
    if (/^(?:\s*[,.:]\s*\d|\s*[-–]\s*\d|[.,:;)]|\s+&|\s+[A-Z][a-zæ]{0,8}\.)/.test(after)) return false;
    const next = ((/^\s+([A-Za-zÀ-ÿ]+)/.exec(after) || [])[1] || '').toLowerCase();
    return !UNIT.has(next) && !REF.has(next);
  }
  function marks(text) {
    let n = 0;
    text.replace(MARK, (all, pre, word, sp, num, next, at, s) => { if (isMark(all, word, at, s)) n += 1; return all; });
    if (n > 3 && n * 150 > text.length) return text;
    return text.replace(MARK, (all, pre, word, sp, num, next, at, s) => (isMark(all, word, at, s) ? `${pre}${word}` : all));
  }

  // printed marks in parentheses after a word, "sunt (53).", "sermone (b) conscriptum", "good order (i) and"; never in a paragraph
  // that counts its own points "(1) ... (2)", "(a) ... (b)" or "(i) ... (ii)"
  function parenMarks(text) {
    const list = (a, b) => text.includes(a) && text.includes(b);
    const digits = !list('(1)', '(2)'), letters = !list('(a)', '(b)') && !list('(i)', '(ii)');
    return text.replace(/([\p{L}\p{M}])\s+\((\d{1,3}|[a-z])\)(?=[\s,.;:!?»”·)]|$)/gu, (all, ch, k) => ((/\d/.test(k) ? digits : letters) ? ch : all));
  }

  function clean(text) {
    let s = String(text || '').replace(/\s+/g, ' ').trim();
    // leading column numbers: "305 (Chap.", "704 Eustathius", "2 301-302. I who"; a section number with its period ("1.", "203.") stays
    s = s.replace(/^\d{1,2}\s+\d{3,4}(?:-\d{3,4})?\.\s+/, '').replace(/^\d{3}-\d{3}\.\s+/, '').replace(/^\d{3}\s+(?:\([a-z\d]{1,3}\)\s+)?(?=[(A-Z«“"])/, '');
    // the Weimar edition's page marks in Luther: "51b D]", "[Bl. 6b ]"
    s = s.replace(/^\d{1,3}[ab]\s+[A-D]\],?\s*/, '').replace(/\s*\[Bl\.\s*\d+[ab]?\s*\]/g, '');
    const h = head(s);
    s = h.rest;
    s = s.replace(SUP, '')
      .replace(/(^|[^\d\s])\s*\[\d{1,8}\]/g, '$1')
      .replace(/\s*〈\s*in non-Latin alphabet\s*〉/g, '')
      .replace(/\s*\(\s*\)|\s*\[\s*\]/g, '')
      .replace(/\[\s*(Al\.)\s*([^\]]*?)\s*\]/g, '[$1 $2]')
      .replace(/\*(\S(?:[^*]{0,78}\S)?)\*/g, '$1')
      .replace(/\s\*(?=\s)/g, '')
      .replace(/^¶\s*/, '');
    s = parenMarks(marks(s));
    s = s.replace(/(?:\s*\.){4,}|(?:\s\.){3}/g, ' …')
      .replace(/(\d)\s*(?:--|—)\s*(\d)/g, '$1–$2')
      .replace(/\s*(?:--|—)\s*/g, ' – ')
      .replace(/(?:\s*–){2,}/g, ' –')
      .replace(/«\s*/g, '“').replace(/\s*»/g, '”')
      .replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')
      .replace(/\s+([,.;:!?])(?=[\s”’"')\]]|$)/g, '$1')
      .replace(/,\s*,/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim();
    // Poole and the critics mark each new entry with a pilcrow: each is its own paragraph
    return { head: h.head, paras: s.split(/\s*¶\s*/).filter(Boolean) };
  }

  // a line that is a heading: short, and set in capitals or named as a chapter, question, homily ...
  const HEAD_WORD = /^(?:chapter|chap\.|caput|cap\.|question|quaestio|article|articulus|section|sect\.|homily|homilia|sermon|sermo|tractate|tractatus|lecture|lectio|book|liber|preface|praefatio|prologue|prologus|interr\.|psalm|psalmus|argument|argumentum|analysis)\b/i;
  function isHeading(text) {
    const s = String(text || '').trim(), letters = s.replace(/[^\p{L}]/gu, '');
    if (!s || s.length > 160 || letters.length < 4) return false;
    return letters === letters.toUpperCase() || (HEAD_WORD.test(s) && s.length <= 120);
  }

  // English, as against Latin or Greek: the Modernizer never touches the other two
  const EN = /\b(?:the|and|of|to|that|is|which|he|it|this|was|for|not|be|his|with|as|by|they|are|from)\b/gi;
  const LA = /\b(?:et|est|ad|quod|non|qui|quae|enim|autem|sed|cum|ut|de|quia|hoc|esse|sunt|ab|ex|per|eius|ejus|nec|vel)\b/gi;
  function isEnglish(text) {
    const s = String(text || '');
    if ((s.match(/[Ͱ-Ͽἀ-῿]/g) || []).length > s.length * 0.2) return false;
    const en = (s.match(EN) || []).length, la = (s.match(LA) || []).length;
    return en >= 2 && en > la * 1.5;
  }

  root.FXCommentaryText = { clean, isHeading, isEnglish };
  const doc = root.document;
  if (!doc || !doc.documentElement.classList.contains('flip-2027')) return;
  const layout = doc.querySelector('[data-sd-layout]');
  if (!layout) return;

  const read = (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } };
  const store = (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* not remembered */ } };
  const FM = root.FaithModernize, SPLIT = root.FRParaSplit, GATE = root.MOFeatureGate;
  const SKIP = '.fx-cp-al, .fx-cp-vh, abbr';
  const motion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  // the address as the page was opened: the pane writes its own cp= into the address once it has chosen
  const askedCp = /[?&]cp=/.test(location.search) || /[?&]cp=/.test((performance.getEntriesByType('navigation')[0] || {}).name || '');
  let modern = !!FM && read('fx_modernize') !== '0' && !!GATE && GATE.allowed('tfr-modernize');
  let lexicon = null;
  const loadLexicon = () => { lexicon = lexicon || FM.loadData(); return lexicon; };

  // one paragraph's words, cleaned, as nodes: the verse line as a small heading, an editor's other reading ("[Al. head]") set small
  function fill(p, h, text) {
    p.textContent = '';
    if (h) {
      const v = doc.createElement('span');
      v.className = 'fx-cp-vh';
      v.textContent = `${h} `;
      p.append(v);
    }
    text.split(/(\[Al\. [^\]]*\])/).forEach((bit, i) => {
      if (!bit) return;
      if (i % 2) { const a = doc.createElement('span'); a.className = 'fx-cp-al'; a.textContent = bit; p.append(a); } else p.append(bit);
    });
  }

  // a paragraph cut in two at each pilcrow, its markup kept (a Range, as the Reader's splitter cuts)
  function splitAt(p) {
    const out = [p];
    for (let cur = p; ;) {
      const w = doc.createTreeWalker(cur, NodeFilter.SHOW_TEXT);
      let n = w.nextNode(), i = -1;
      while (n && (i = n.nodeValue.indexOf('¶')) < 0) n = w.nextNode();
      if (!n) return out;
      const r = doc.createRange();
      r.setStart(n, i + 1);
      r.setEnd(cur, cur.childNodes.length);
      const q = cur.cloneNode(false);
      q.removeAttribute('id');
      q.append(r.extractContents());
      n.nodeValue = n.nodeValue.slice(0, i).trimEnd();
      if (q.firstChild && q.firstChild.nodeType === 3) q.firstChild.nodeValue = q.firstChild.nodeValue.trimStart();
      cur.after(q);
      out.push(q);
      cur = q;
    }
  }

  function tidy(p) {
    p.dataset.fxClean = '1';
    if (isEnglish(p.textContent)) p.dataset.fxEn = '1';
    // a paragraph with markup of its own (a critic's siglum in <abbr>) is cleaned a text node at a time
    if (p.children.length) {
      for (const n of [...p.childNodes]) {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
        const [, lead, , tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.nodeValue);
        const c = clean(n.nodeValue);
        n.nodeValue = `${lead ? ' ' : ''}${[c.head, c.paras.join(' ¶ ')].filter(Boolean).join(' ')}${tail ? ' ' : ''}`;
      }
      return splitAt(p);
    }
    const { head: h, paras } = clean(p.textContent);
    if (!paras.length && !h) return [p];
    fill(p, h, paras.join(' ¶ '));
    if (!h && paras.length === 1 && isHeading(paras[0])) p.classList.add('fx-cp-h');
    return splitAt(p);
  }

  function mount(pane) {
    const body = pane.querySelector(':scope > .cp-body'), lang = pane.querySelector('.cp-lang');
    if (!body || !lang || pane.querySelector('.fx-cp-tools')) return;
    const tools = doc.createElement('div');
    tools.className = 'fx-cp-tools';
    tools.innerHTML = '<div class="fx-cp-mod" role="group" aria-label="Spelling" hidden>'
      + '<button type="button" data-mod="0">Original</button><button type="button" data-mod="1">Modernized</button></div>';
    lang.before(tools);
    tools.prepend(lang);
    const mod = tools.querySelector('.fx-cp-mod');
    const paintMod = () => mod.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mod === '1') === modern)));

    const paras = () => body.querySelectorAll('p[data-fx-en]');
    function modernize() {
      if (!FM) return;
      if (!modern) { paras().forEach((p) => FM.restoreElement(p)); return; }
      loadLexicon().then(() => { if (modern) paras().forEach((p) => FM.modernizeElement(p, SKIP)); });
    }

    // the choice that wants its note in sight (a commentator, a verse, a language, the address), for the next note drawn
    let want = askedCp ? performance.now() : 0, landedAt = 0;
    function land() {
      if ((pane.dataset.tab && pane.dataset.tab !== 'c') || !pane.getClientRects().length) return;
      const anchor = body.querySelector('#cp-hit') || body.querySelector(':scope > p:not(.cp-empty), :scope > .cp-crit') || body;
      const top = (el) => el.getBoundingClientRect().top;
      if (pane.classList.contains('sd-sheet')) {
        // the phone's sheet scrolls itself: the note's own top (its language and spelling) under the sheet's pinned row
        const row = pane.querySelector(':scope > .cp-tabs'), under = row ? row.getBoundingClientRect().bottom : top(pane);
        const lead = tools.getClientRects().length && tools.offsetHeight ? tools : body;
        const room = Math.min(innerHeight, pane.getBoundingClientRect().bottom) - under;
        const el = top(anchor) - top(lead) > room * 0.45 ? anchor : lead;
        pane.scrollTo({ top: Math.max(0, pane.scrollTop + top(el) - under - 8), behavior: motion() });
        return;
      }
      // a wide screen: the verse heading at the top, the commentator and the note under it; the note itself if that leaves it low
      // under the site header and the rail as they stand once the page has moved up (the header comes back on the way up)
      const cover = [...doc.querySelectorAll('.site-header, .tfr-rail')].filter((el) => /fixed|sticky/.test(getComputedStyle(el).position));
      const pad = Math.max(parseFloat(getComputedStyle(doc.documentElement).scrollPaddingTop) || 0, cover.reduce((a, el) => a + el.offsetHeight, 0));
      const ref = pane.querySelector('.cp-top') || body;
      const el = top(anchor) - top(ref) > (innerHeight - pad) * 0.5 ? anchor : ref;
      scrollTo({ top: Math.max(0, scrollY + top(el) - pad - 16), behavior: motion() });
    }

    function render() {
      const said = body.textContent.trim();
      if (!said || body.classList.contains('cp-loading') || /^(?:Looking for|Opening)/.test(said)) return;
      const fresh = [...body.querySelectorAll('p:not([data-fx-clean])')].filter((p) => !p.closest('details.cp-app') && !p.matches('.cp-empty, .cp-sig, .cp-index'));
      const split = !!SPLIT && read('fr_para_split') !== '0';
      fresh.forEach((p) => tidy(p).forEach((q) => { if (split && !q.classList.contains('fx-cp-h')) SPLIT.splitOne(q); }));
      mod.hidden = !FM || !paras().length;
      if (fresh.length) modernize();
      // after the pane's own bring() (queued in the same frame), so this placing is the one that stands. The pane draws the note again
      // when the page around it changes (a late banner or essay list) and puts the verse back in the middle as it does, so for a few
      // seconds after a landing, the reader not yet moving, the note is landed again.
      const now = performance.now();
      if (want && now - want < 15000) { want = 0; landedAt = now; requestAnimationFrame(land); } else if (landedAt && now - landedAt < 10000) requestAnimationFrame(land);
    }

    mod.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const on = b.dataset.mod === '1';
      if (on === modern) return;
      if (on && GATE && GATE.open('tfr-modernize', b)) return;
      modern = on;
      store('fx_modernize', on ? '1' : '0');
      paintMod();
      modernize();
    });
    doc.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('.cp-key, .cp-lang button, .bible-verse[data-v], .cp-list a, .cp-list [data-slug]')) want = performance.now();
    }, true);
    doc.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.bible-verse[data-v]')) want = performance.now();
    }, true);
    addEventListener('popstate', () => { want = performance.now(); });
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, () => { landedAt = 0; }, { passive: true, capture: true }));
    new MutationObserver(render).observe(body, { childList: true });
    if (modern) loadLexicon();
    paintMod();
    render();
  }

  const found = () => { const p = layout.querySelector('.cp-pane'); if (p) mount(p); };
  new MutationObserver(found).observe(layout, { childList: true });
  found();
})(window);
