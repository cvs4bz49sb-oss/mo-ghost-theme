/* TFR Search, 2027 design (FLIP-PREP 3.23). Loaded defer inside {{#> flip/new}} on custom-faith-port-search.hbs.

   The engine (assets/js/port/search.in03.js) is untouched and shared with the old design. Two things here:
   1. The explainer under the field is gone in the new design, so each mode's placeholder carries it instead. The
      engine rewrites the placeholder on every mode change; this swaps its words for the new ones as it does.
   2. The rail and the Research index send Power Search to /search/#power, which no script read, so the page opened on
      Find a work. Here #power opens Search the texts, By idea (the engine's own "meaning" mode). */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('flip-2027')) return;
  var q = document.getElementById('q');
  if (!q) return;

  var PH = {
    'Title, author, or chapter heading': ['A title, an author or a chapter heading', 'Title, author or chapter heading'],
    'A word, or a phrase in quotes': ['A word in any of its forms, or a “phrase in quotes”', 'A word, or a “phrase in quotes”'],
    'Describe the idea you want to find': ['Describe an idea, such as how faith unites us to Christ', 'Describe the idea you want to find'],
    'Enter a Bible reference, such as Romans 8': ['A chapter, verse or range, such as Romans 8:1–4', 'Romans 8, or Romans 8:1–4']
  };
  var phone = window.matchMedia('(max-width: 560px)');
  var source = q.getAttribute('placeholder') || '';

  function paint() {
    var words = PH[source];
    if (!words) return;
    var next = words[phone.matches ? 1 : 0];
    if (q.getAttribute('placeholder') !== next) q.setAttribute('placeholder', next);
  }

  new MutationObserver(function () {
    var now = q.getAttribute('placeholder') || '';
    var ours = Object.keys(PH).some(function (k) { return PH[k].indexOf(now) !== -1; });
    if (PH[now] || !ours) source = now;
    paint();
  }).observe(q, { attributes: true, attributeFilter: ['placeholder'] });
  if (phone.addEventListener) phone.addEventListener('change', paint);
  paint();

  if (location.hash === '#power') {
    var idea = document.querySelector('#passageMethod [data-passage="meaning"]');
    if (idea) idea.click();
  }
})();
