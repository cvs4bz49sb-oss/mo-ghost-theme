/*
 * /listen/ (custom-listen.hbs): each show's three latest episodes, from the
 * same podcast feed worker podcast-feed.js reads (body[data-podcast-feed-url]).
 * A row is a play button. Tapping it puts the Buzzsprout player in its place,
 * so the episode plays on the page. If the worker is unset or fails, each
 * section keeps its link to the show page.
 */
(function () {
  const FEED_URL = document.body.getAttribute("data-podcast-feed-url") || "";
  const sections = document.querySelectorAll("[data-listen-show]");
  if (!FEED_URL || !sections.length) return;

  const PER_SHOW = 3;
  const PLAYER = /^https:\/\/www\.buzzsprout\.com\/\d+\/\d+\?/;
  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';

  function clock(seconds) {
    const s = Math.round(Number(seconds) || 0);
    if (!s) return "";
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  function span(cls, text) {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = text;
    return el;
  }

  function row(ep) {
    const date = new Date(ep.ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const meta = [date, clock(ep.duration)].filter(Boolean).join(" · ");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "listen-ep";
    btn.setAttribute("aria-label", `Play ${ep.title}`);
    const icon = document.createElement("span");
    icon.className = "listen-play";
    icon.innerHTML = PLAY_SVG;
    const text = document.createElement("span");
    text.className = "listen-ep-text";
    text.append(span("listen-ep-t", ep.title), span("listen-ep-m", meta));
    btn.append(icon, text);
    btn.addEventListener("click", () => {
      const live = document.createElement("div");
      live.className = "listen-ep is-live";
      const frame = document.createElement("iframe");
      frame.className = "listen-player";
      frame.src = ep.embedUrl;
      frame.title = ep.title;
      frame.setAttribute("scrolling", "no");
      live.append(frame);
      btn.replaceWith(live);
    });
    return btn;
  }

  fetch(FEED_URL + (FEED_URL.indexOf("?") > -1 ? "&" : "?") + "limit=" + PER_SHOW, { cache: "default" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      const now = Date.now();
      sections.forEach((section) => {
        const payload = data[section.getAttribute("data-listen-show")];
        if (!payload || !Array.isArray(payload.episodes)) return;
        const eps = payload.episodes
          .map((ep) => ({
            title: (ep && ep.title) || "",
            ts: Date.parse((ep && ep.pubDate) || ""),
            duration: ep && ep.duration,
            embedUrl: (ep && ep.embedUrl) || "",
          }))
          // A future pubDate is a scheduled episode Buzzsprout has not released.
          .filter((ep) => ep.title && PLAYER.test(ep.embedUrl) && !Number.isNaN(ep.ts) && ep.ts <= now)
          .sort((a, b) => b.ts - a.ts)
          .slice(0, PER_SHOW);
        if (!eps.length) return;
        const list = section.querySelector("[data-listen-eps]");
        list.replaceChildren(...eps.map(row));
      });
    })
    .catch(() => { /* the show-page links stay */ });
})();
