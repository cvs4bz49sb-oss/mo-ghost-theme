/*
 * Disputed questions, 2027 design, phones only. On a phone the open question comes first and the list of questions
 * follows it (tfr-reading-tools.css), so choosing a question from the list brings the question into view.
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-atlas.hbs; does nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  const loci = document.getElementById("loci");
  const q = document.getElementById("q");
  if (!loci || !q) return;
  const phone = window.matchMedia("(max-width: 760px)");

  loci.addEventListener("click", (e) => {
    if (phone.matches && e.target.closest("[data-q]")) requestAnimationFrame(() => q.scrollIntoView({ block: "start" }));
  });
})();
