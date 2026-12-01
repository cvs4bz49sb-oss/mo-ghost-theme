/*
 * The Faith Received reader on phones and tablets: the starting text size.
 * Also notes the address as it arrived (see below).
 * The approved app mockup reads at 16px. reader-core.js starts phones at 17px
 * unless the reader has chosen a size (fr_rdsz_m), so a reader who has never
 * chosen one starts at 16 here. A size anyone picks with A- or A+ is kept.
 * Loaded before reader-core.js (custom-faith-port-read.hbs).
 */
(function () {
  /* The address as it arrived, before the engine rewrites it to its own
     #b<page> anchor: app-reader.js needs to know whether the reader asked
     for a page or the engine chose their saved place. */
  try {
    window.__frmArrival = {
      p: new URLSearchParams(window.location.search).get("p") || "",
      hash: window.location.hash || "",
    };
  } catch (e) {
    window.__frmArrival = null;
  }
  try {
    if (!window.matchMedia("(max-width: 840px)").matches) return;
    if (!window.localStorage.getItem("fr_rdsz_m")) window.localStorage.setItem("fr_rdsz_m", "16");
  } catch (e) {
    /* Storage blocked: the reader keeps its own default. */
  }
})();
