/*
 * Tagged links: the paid ads and the social posts (mo-workers
 * _shared/ad-campaign.js). Keeps a link's utm_campaign and utm_content for
 * the visit, so a reader who lands on one page and buys on another is still
 * credited (Ian, 2026-12-18). Loaded on every page.
 *   - Landing with a tag stores it in sessionStorage under mo_ad_tag (the
 *     key gift-checkout-v2.js reads) and counts one "land" at mo-admin
 *     POST /ads/track. Both files mark the tag landed, so a landing on
 *     /give/ is counted once.
 *   - A click on a Portal link puts the tag back on this page's URL, because
 *     Portal uses the page it opened on as the checkout's cancel_url, which
 *     is where mo-membership reads the tag.
 * mo-admin and mo-membership count only listed campaigns, so a tag that is
 * not on the list costs nothing.
 */
(function () {
  const KEY = "mo_ad_tag";
  const SLUG = /^[a-z0-9-]{1,40}$/;

  function fromUrl() {
    const q = new URLSearchParams(window.location.search);
    const c = String(q.get("utm_campaign") || "").toLowerCase();
    const a = String(q.get("utm_content") || "").toLowerCase();
    return SLUG.test(c) && SLUG.test(a) ? { c, a } : null;
  }
  function kept() {
    try {
      const k = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
      return k && SLUG.test(k.c) && SLUG.test(k.a) ? k : null;
    } catch (_) { return null; }
  }
  function sendLand(tag) {
    const base = ((document.body && document.body.getAttribute("data-admin-worker-url")) || "").replace(/\/+$/, "");
    if (!base) return;
    const body = JSON.stringify({ e: "land", c: tag.c, a: tag.a });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(`${base}/ads/track`, new Blob([body], { type: "text/plain;charset=UTF-8" }))) return;
    } catch (_) { /* fall through to fetch */ }
    try {
      fetch(`${base}/ads/track`, { method: "POST", body, keepalive: true, mode: "cors", credentials: "omit", headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(() => {});
    } catch (_) { /* telemetry only */ }
  }

  const here = fromUrl();
  if (here) {
    const k = kept();
    if (!(k && k.c === here.c && k.a === here.a && k.landed)) {
      try { window.sessionStorage.setItem(KEY, JSON.stringify({ c: here.c, a: here.a, landed: true })); } catch (_) { /* storage blocked: count anyway */ }
      sendLand(here);
    }
  }

  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target.closest('a[href*="#/portal/"], [data-portal]') : null;
    if (!t || fromUrl()) return;
    const k = kept();
    if (!k) return;
    try {
      const q = new URLSearchParams(window.location.search);
      q.set("utm_campaign", k.c);
      q.set("utm_content", k.a);
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q.toString()}${window.location.hash}`);
    } catch (_) { /* the sale just goes uncredited */ }
  }, true);
})();
