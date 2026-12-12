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
  /* Save place (Tools, app-reader.js) keeps one paragraph per work, by its
     #b<page>-<n> anchor. An address that names no page or paragraph opens
     there: the anchor goes into the address here, before reader-core.js
     reads it, so the engine lands on it the way it lands on a citation. */
  try {
    var arr = window.__frmArrival;
    if (arr && !arr.p && !arr.hash && window.matchMedia("(max-width: 840px)").matches) {
      var qs = new URLSearchParams(window.location.search);
      var is = window.frIS || function (x) { return x; };
      var key = !qs.has("hl") && !qs.has("section") && (is(qs.get("ws")) || is(qs.get("w")) || "");
      var spot = key && (JSON.parse(window.localStorage.getItem("fr_saved_place") || "{}") || {})[key];
      if (spot && /^b[^#\s]{1,40}-\d{1,4}$/.test(spot.ref)) {
        history.replaceState(history.state, "", "#" + encodeURIComponent(spot.ref));
        arr.saved = spot;
      }
    }
  } catch (e) {
    /* Storage blocked or unreadable: the work opens as it otherwise would. */
  }
  try {
    if (!window.matchMedia("(max-width: 840px)").matches) return;
    if (!window.localStorage.getItem("fr_rdsz_m")) window.localStorage.setItem("fr_rdsz_m", "16");
  } catch (e) {
    /* Storage blocked: the reader keeps its own default. */
  }
})();
