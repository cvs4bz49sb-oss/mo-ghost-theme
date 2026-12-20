/*
 * One Plausible "TFR Work Read" event per work opened in the reader, props {work, title, author, who}. Plausible drops
 * the query string, so the work in ?w= is otherwise lost. Waits for 'load' for the reason in article-plausible.js.
 */
(function () {
  "use strict";
  if (window.__moTfrWorkRead) return;
  window.__moTfrWorkRead = true;

  const status = (document.body.getAttribute("data-member-status") || "").toLowerCase();
  const who = status === "paid" || status === "comped" || status === "gift" ? "member" : status === "free" ? "subscriber" : "anonymous";
  const sent = new Set();
  let loaded = document.readyState === "complete";

  function data() {
    // reader-core.js keeps the open work in a top-level `let DATA`, reachable by name but not on window.
    try { return typeof DATA === "object" && DATA ? DATA : null; } catch (_) { return null; }
  }
  function check() {
    if (!loaded || typeof window.plausible !== "function") return;
    const work = (new URLSearchParams(location.search).get("w") || "").trim().slice(0, 120);
    const wt = document.getElementById("wt");
    const title = ((wt && wt.textContent) || "").trim();
    if (!work || !title || title === "…" || sent.has(work)) return;
    sent.add(work);
    const d = data();
    window.plausible("TFR Work Read", {
      props: { work, title: title.slice(0, 160), author: String((d && d.author) || "").slice(0, 80), who },
    });
  }

  window.addEventListener("load", () => { loaded = true; check(); });
  // #wt is usually still "…" at load: the work arrives async.
  const wt = document.getElementById("wt");
  if (wt) new MutationObserver(check).observe(wt, { childList: true, characterData: true, subtree: true });
})();
