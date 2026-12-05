/*
 * Daily Liturgy pages, staff preview of the Jan 1 2027 design.
 *
 * Under Staff preview the five staff are sent both designs and the html class
 * (flip-2027, set in <head> by flip/boot.js) shows one. The live scripts on
 * these pages find their hooks with querySelector, which takes the first copy
 * in the page, and the new markup reuses the live hooks (data-dlr-*,
 * data-site-form, canvas[data-engrave]). So before those scripts run, remove
 * the copy that is not showing. Only elements marked data-flip-prune go.
 *
 * Synchronous on purpose, unlike the other flip scripts: it sits after both
 * copies and before the page's own synchronous scripts. Loaded only inside
 * flip/new; under On the old copy is never sent, so it finds nothing to do.
 */
(function () {
  "use strict";
  const drop = document.documentElement.classList.contains("flip-2027") ? "flip-old" : "flip-new";
  document.querySelectorAll(`[data-flip-prune].${drop}`).forEach((el) => el.remove());
})();
