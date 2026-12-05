/* The Dictionary of Catholic Theology, 2027 design. Three small jobs on the port's own DOM (js/port/dtc.in02.js redraws
   the index and the count with innerHTML and textContent, so each is redone after the engine writes):
   1. The index shows the headword and its French form, not the article's size ("22k").
   2. "1916 of 1916 articles" says nothing; the count shows only while a search or a letter narrows the list.
   3. The plate steps aside while an entry is open or the index is expanded. */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const page = document.querySelector('.faith-port-dtc-page');
  const list = page && page.querySelector('#list');
  const count = page && page.querySelector('#count');
  const plate = document.querySelector('.dtc-plate');
  if (!list || !count || !plate) return;

  const dropSizes = () => {
    list.querySelectorAll('.hw > small').forEach((s) => {
      const t = s.textContent.replace(/(?:\s·\s)?\d+k$/, '');
      if (t !== s.textContent) s.textContent = t;
    });
  };
  new MutationObserver(dropSizes).observe(list, { childList: true });
  dropSizes();

  const quietCount = () => { count.hidden = /^(\d+) of \1 /.test(count.textContent); };
  new MutationObserver(quietCount).observe(count, { childList: true });
  quietCount();

  // The plate gives the window to an open entry and to the expanded index (a chosen letter). An entry deep link (#<id>)
  // opens after the index loads, so the plate hides at once rather than flash first.
  let gone = location.hash.length > 1;
  plate.hidden = gone;
  const update = () => {
    const now = document.body.classList.contains('reading') || page.classList.contains('dtc-wide-list');
    if (now === gone) return;
    gone = now;
    plate.hidden = now;
    if (now) toTop();
  };
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(update).observe(page, { attributes: true, attributeFilter: ['class'] });
  // Wide screens: the tool fills the window under the menu. The engine's scrollIntoView for a remembered paragraph also
  // scrolls the window, so it goes back to the top after each entry is drawn. Phones keep their own place
  // (faith-dtc-mobile-flow.js).
  function toTop() {
    if (window.matchMedia('(min-width: 821px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  new MutationObserver(() => { if (gone) toTop(); }).observe(page.querySelector('#art'), { childList: true });
})();
