/* TFR Scripture, 2027 design: one commentator picker in the verse rail (Ian, Dec 5: "there has to be a better, cleaner, more intuitive
   way of structuring the scripture side bar"). Loaded defer inside {{#> flip/new}} by custom-scripture-dev.hbs.

   commentary-pane.js still reads, picks and writes the address (cp=). Its key buttons (.cp-keys .cp-key, hidden in this design by
   css/flip/tfr-scripture.css) stay the source: this file lists them by their author's year (data-year, data-cen, data-work) and
   presses the one chosen. Prev and next step through them in that order. The picker lists them by era, a whole-Bible set once, and
   its foot opens the pane's own list of every commentary on the chapter. The note's source line is drawn again under the note. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const layout = document.querySelector('[data-sd-layout]');
  if (!layout) return;
  const narrow = matchMedia('(max-width: 899px)');
  const ERAS = [[6, 'Early church'], [15, 'Middle Ages'], [16, 'Reformation'], [Infinity, 'After the Reformation']];
  const FILTER_FROM = 11;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const cenLabel = (n) => (n && window.MOScriptureDev && window.MOScriptureDev.centuryLabel ? window.MOScriptureDev.centuryLabel(n) : '');
  const CHEV = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

  // the pane's keys, one row a commentator (a set shown on the book's row and the whole Bible's is one row, the set's)
  function readRows(pane) {
    const rows = [];
    for (const el of pane.querySelectorAll('.cp-keys .cp-key[data-slug]')) {
      const name = el.textContent.trim();
      const same = rows.find((r) => r.slug === el.dataset.slug || r.name === name);
      if (same) { if (el.dataset.set && !same.whole) Object.assign(same, { el, whole: true, work: el.dataset.work || same.work }); continue; }
      const year = Number(el.dataset.year) || 9999;
      const cen = Number(el.dataset.cen) || (year < 9999 ? Math.ceil(year / 100) : 0);
      rows.push({ el, slug: el.dataset.slug, name, work: el.dataset.work || '', year, cen, whole: !!el.dataset.set });
    }
    // by century, then year: a birth year alone put Jerome (5th c.) before Chrysostom (4th c.)
    return rows.sort((a, b) => (a.cen || 99) - (b.cen || 99) || a.year - b.year);
  }
  const eraOf = (r) => ERAS.find(([last]) => (r.cen || 99) <= last)[1];
  const isCur = (r) => r.el.getAttribute('aria-pressed') === 'true';

  function mount(pane) {
    const wrap = pane.querySelector('.cp-pickwrap'), who = pane.querySelector('.cp-who'), what = pane.querySelector('.cp-what');
    const body = pane.querySelector(':scope > .cp-body'), where = pane.querySelector(':scope > .cp-where');
    if (!wrap || !who || !what || !body || !where || pane.querySelector('.fx-cm')) return;

    const box = document.createElement('div');
    box.className = 'fx-cm';
    box.innerHTML = `
      <div class="fx-cm-bar">
        <button type="button" class="fx-cm-step" data-step="-1">${CHEV('M15 5l-7 7 7 7')}</button>
        <button type="button" class="fx-cm-pick" aria-haspopup="listbox" aria-expanded="false" aria-controls="fxCmPop">
          <span class="fx-cm-who"></span><span class="fx-cm-what"></span>${CHEV('M6 9l6 6 6-6').replace('<svg', '<svg class="fx-cm-caret"')}
        </button>
        <button type="button" class="fx-cm-step" data-step="1">${CHEV('M9 5l7 7-7 7')}</button>
      </div>
      <div class="fx-cm-pop" id="fxCmPop" hidden>
        <div class="fx-cm-find" hidden><label class="fx-sr" for="fxCmFind">Find a commentator</label><input id="fxCmFind" type="search" role="combobox" aria-expanded="true" aria-controls="fxCmList" aria-autocomplete="list" placeholder="Find a commentator" autocomplete="off" spellcheck="false"></div>
        <div class="fx-cm-list" id="fxCmList" role="listbox" aria-label="Commentators"></div>
        <p class="fx-cm-none" hidden>No commentator matches.</p>
        <button type="button" class="fx-cm-all"></button>
      </div>`;
    const bar = box.querySelector('.fx-cm-bar'), pick = box.querySelector('.fx-cm-pick'), pop = box.querySelector('.fx-cm-pop');
    const [prev, next] = box.querySelectorAll('.fx-cm-step');
    const nameEl = box.querySelector('.fx-cm-who'), workEl = box.querySelector('.fx-cm-what');
    const findBox = box.querySelector('.fx-cm-find'), find = box.querySelector('input'), list = box.querySelector('.fx-cm-list');
    const none = box.querySelector('.fx-cm-none'), all = box.querySelector('.fx-cm-all');
    wrap.prepend(box);
    // the source line ("Its note on Genesis 1:1, col. 937 · Open in the reader") under the note; the pane's own line keeps its place,
    // unseen and taking no room, as the point the pane scrolls to when it brings a note into sight
    const src = document.createElement('p');
    src.className = 'fx-cm-src';
    src.setAttribute('aria-live', 'polite');
    body.after(src);
    where.classList.add('fx-cm-where');

    let rows = [], active = -1, stopWas = '';
    // on a phone the bar rides in the sheet's pinned row of views, where the sheet's own ‹ › row was (app-scripture.js)
    const place = () => {
      const tabs = pane.querySelector(':scope > .cp-tabs');
      if (narrow.matches && pane.classList.contains('sd-sheet') && tabs) { if (bar.parentNode !== tabs) tabs.append(bar); } else if (bar.parentNode !== box) box.prepend(bar);
    };

    function paint() {
      rows = readRows(pane);
      const i = rows.findIndex(isCur);
      const name = who.textContent.trim(), work = what.textContent.trim();
      nameEl.textContent = name;
      workEl.textContent = work;
      pick.setAttribute('aria-label', `${[name, work].filter(Boolean).join('. ')}. Choose a commentator`);
      pick.disabled = !rows.length;
      const step = (b, to, word) => {
        b.disabled = !to;
        const label = to ? `${word} commentator, ${to.name}` : `${word} commentator`;
        b.setAttribute('aria-label', label);
        b.title = label;
      };
      step(prev, i > 0 ? rows[i - 1] : i < 0 ? rows[rows.length - 1] : null, 'Previous');
      step(next, i >= 0 ? rows[i + 1] : rows[0], 'Next');
      const ref = (pane.querySelector('.cp-ref') || {}).textContent || '';
      all.textContent = `Every commentary on ${ref.replace(/:\d+$/, '')}`;
      all.hidden = !ref;
      list.setAttribute('aria-label', ref ? `Commentators on ${ref}` : 'Commentators');
      if (src.innerHTML !== where.innerHTML) src.innerHTML = where.innerHTML;
      if (!pop.hidden) draw();
      place();
    }

    // the list, by era, filtered by what is typed in the find box
    function draw() {
      const q = fold(find.value.trim());
      const shown = rows.filter((r) => !q || fold(`${r.name} ${r.work}`).includes(q));
      let html = '', era = '', g = 0;
      shown.forEach((r) => {
        const e = eraOf(r);
        if (e !== era) { if (era) html += '</div>'; era = e; g += 1; html += `<div role="group" aria-labelledby="fxCmG${g}"><p class="fx-cm-era" id="fxCmG${g}" role="presentation">${esc(e)}</p>`; }
        const i = rows.indexOf(r);
        html += `<div class="fx-cm-opt" role="option" id="fxCmO${i}" data-i="${i}" aria-selected="${isCur(r)}">`
          + `<span class="fx-cm-name">${esc(r.name)}</span><span class="fx-cm-cen">${esc(cenLabel(r.cen))}</span>`
          + `<span class="fx-cm-work">${r.whole ? 'Whole Bible · ' : ''}${esc(r.work)}</span></div>`;
      });
      list.innerHTML = era ? `${html}</div>` : '';
      none.hidden = shown.length > 0;
      const keep = shown.find((r) => rows.indexOf(r) === active) || shown.find(isCur) || shown[0];
      setActive(keep ? rows.indexOf(keep) : -1);
    }
    const focusHost = () => (findBox.hidden ? list : find);
    function setActive(i) {
      active = i;
      list.querySelectorAll('.fx-cm-opt.is-active').forEach((o) => o.classList.remove('is-active'));
      const o = i >= 0 && list.querySelector(`#fxCmO${i}`);
      if (!o) { focusHost().removeAttribute('aria-activedescendant'); return; }
      o.classList.add('is-active');
      focusHost().setAttribute('aria-activedescendant', o.id);
      // the popover's list scrolls on its own; scrollIntoView would move the page under it too. The phone's sheet is the scroller there.
      if (list.scrollHeight <= list.clientHeight) { o.scrollIntoView({ block: 'nearest' }); return; }
      const top = o.offsetTop - list.offsetTop;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (top + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + o.offsetHeight - list.clientHeight;
    }
    function move(d) {
      const opts = [...list.querySelectorAll('.fx-cm-opt')];
      if (!opts.length) return;
      const at = opts.findIndex((o) => Number(o.dataset.i) === active);
      const to = d === 'first' ? 0 : d === 'last' ? opts.length - 1 : Math.max(0, Math.min(opts.length - 1, at + d));
      setActive(Number(opts[to].dataset.i));
    }

    // the sheet is the list while it is open on a phone: raised to its full stop, put back after (the grip steps half, full, peek)
    const sheetTo = (stop) => {
      const grip = pane.querySelector(':scope > .cp-grip');
      for (let n = 0; grip && n < 3 && pane.dataset.sheet && pane.dataset.sheet !== stop; n += 1) grip.click();
    };
    function open() {
      if (!rows.length || !pop.hidden) return;
      findBox.hidden = rows.length < FILTER_FROM;
      list.tabIndex = findBox.hidden ? 0 : -1;
      find.value = '';
      active = -1;
      pop.hidden = false;
      pick.setAttribute('aria-expanded', 'true');
      if (narrow.matches && pane.classList.contains('sd-sheet')) { stopWas = pane.dataset.sheet || ''; sheetTo('full'); pane.scrollTo({ top: 0 }); }
      draw();
      focusHost().focus({ preventScroll: true });
      document.addEventListener('pointerdown', outside, true);
    }
    function close(refocus) {
      if (pop.hidden) return;
      pop.hidden = true;
      pick.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (stopWas) { sheetTo(stopWas); stopWas = ''; }
      if (refocus) pick.focus();
    }
    const outside = (e) => { if (!box.contains(e.target) && !bar.contains(e.target)) close(false); };
    function choose(i) {
      const r = rows[i];
      close(true);
      if (r && !isCur(r)) r.el.click();
    }

    pick.addEventListener('click', () => (pop.hidden ? open() : close(true)));
    pick.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('.fx-cm-step');
      if (!b || b.disabled) return;
      const i = rows.findIndex(isCur), d = Number(b.dataset.step);
      const to = rows[i < 0 ? (d > 0 ? 0 : rows.length - 1) : i + d];
      if (to) to.el.click();
    });
    const keys = (e) => {
      const go = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key];
      if (go) { e.preventDefault(); move(go); return; }
      if (e.key === 'Home' || e.key === 'End') { if (e.currentTarget === find) return; e.preventDefault(); move(e.key === 'Home' ? 'first' : 'last'); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(active); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
      if (e.key === 'Tab') close(false);
    };
    find.addEventListener('keydown', keys);
    list.addEventListener('keydown', keys);
    find.addEventListener('input', draw);
    // a press on a row keeps the focus where it is, so the click that follows chooses
    list.addEventListener('mousedown', (e) => { if (e.target.closest('.fx-cm-opt')) e.preventDefault(); });
    list.addEventListener('click', (e) => { const o = e.target.closest('.fx-cm-opt'); if (o) choose(Number(o.dataset.i)); });
    list.addEventListener('mousemove', (e) => { const o = e.target.closest('.fx-cm-opt'); if (o && Number(o.dataset.i) !== active) setActive(Number(o.dataset.i)); });
    all.addEventListener('click', () => { close(false); const c = pane.querySelector('.cp-pick'); if (c) c.click(); });

    let queued = false;
    const ours = (n) => box.contains(n) || bar.contains(n) || src.contains(n);
    new MutationObserver((ms) => {
      if (queued || ms.every((m) => ours(m.target))) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; paint(); });
    })
      .observe(pane, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
    narrow.addEventListener('change', place);
    paint();
  }

  const found = () => { const p = layout.querySelector('.cp-pane'); if (p) mount(p); };
  new MutationObserver(found).observe(layout, { childList: true });
  found();
})();
