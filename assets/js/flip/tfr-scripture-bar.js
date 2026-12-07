/* TFR Scripture, 2027 design: one toolbar (Ian, Dec 7: "reimagine the toolbar above it with them in it"; "the 66/33 layout
   should be the default on open"). Loaded defer inside {{#> flip/new}} by custom-scripture-dev.hbs.

   The passage bar keeps its first row (divisions, Book, Chapter, Translation, arrows, Commentaries). Its second row
   ([data-fx-scr-row2], flip markup) holds the three desks ([data-pd-doors], filled by tfr-passage-desk.js) and the view
   controls, moved here from the view bar under the text. scripture-view.js bound them before this runs; moving an element
   keeps its listeners. Under this design the 60/40 choice is a 66/33 split (tfr-passage-desk.css), and it is the layout on a
   first visit: with no saved choice, it is chosen once, the way a reader would choose it. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const host = document.querySelector('[data-fx-scr-view]');
  const view = document.querySelector('[data-sd-viewbar] .sd-viewbar-row');
  if (!host || !view) return;
  const group = view.querySelector('[data-sd-layout-group]'), theme = view.querySelector('[data-sd-theme-toggle]');
  if (group) host.appendChild(group);
  if (theme) host.appendChild(theme);
  const wide = document.querySelector('[data-sd-layout-opt="60-40"]');
  if (wide) {
    wide.setAttribute('aria-label', '66/33, text two thirds, panel one third');
    wide.title = '66/33: text two thirds, panel one third';
    let saved = null;
    try { saved = localStorage.getItem('fr_sd_layout'); } catch (_) { saved = 'unavailable'; }
    if (!saved) wide.click();
  }
})();
