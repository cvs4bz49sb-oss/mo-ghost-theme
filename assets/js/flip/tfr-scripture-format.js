/* TFR Scripture, 2027 design: the chapter set like a printed Bible (Ian, Dec 7: "make sure the formatting of the whole of
   scripture is the same as in actual bibles. Not just a huge wall of text"). Loaded defer inside {{#> flip/new}} by
   custom-scripture-dev.hbs, after lib/bible-format.js, which does the shaping. This file finds the chapter on screen. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const S = window.MOScriptureDev;
  const text = document.querySelector('[data-sd-text]');
  if (!S || !text) return;

  function current() {
    const r = S.parseRef(new URLSearchParams(location.search).get('ref') || '');
    const head = text.querySelector('.bible-chapter-heading');
    const n = head && Number((head.textContent.match(/\d+/) || [])[0]);
    return r && (!n || n === r.c) ? r : null;
  }

  function format() {
    const box = text.querySelector('.bolls-scripture:not(.fx-fmt)');
    const ref = current();
    if (box && ref) window.MOBibleFormat.format(box, ref.book.lib, ref.c);
  }

  new MutationObserver(() => { if (text.querySelector('.bolls-scripture:not(.fx-fmt)')) format(); }).observe(text, { childList: true, subtree: true });
  format();
})();
