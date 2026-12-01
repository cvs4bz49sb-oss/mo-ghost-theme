/*
 * The audio bar on phones and tablets: the mockup's icons, and the title
 * and time shown when the bar is tucked away. Marks each .mo-player as
 * .app-pb, which app-player.css styles (840px and below; the .app-only
 * icons hide on desktop). Used by the essay player (article-audio.js) and
 * the Daily Liturgy mini player (dl-follow.js). Presentation only: every
 * control keeps its own handler.
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  function svg(cls, markup, filled) {
    const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}">${markup}</svg>`, "image/svg+xml");
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute("viewBox", "0 0 24 24");
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("focusable", "false");
    el.setAttribute("class", `app-only ${cls}`);
    if (filled) {
      el.setAttribute("fill", "currentColor");
    } else {
      el.setAttribute("fill", "none");
      el.setAttribute("stroke", "currentColor");
      el.setAttribute("stroke-width", "1.5");
      el.setAttribute("stroke-linecap", "round");
      el.setAttribute("stroke-linejoin", "round");
    }
    return el;
  }

  const ICONS = {
    rew: '<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/><text x="12" y="15.2" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Georgia,serif">15</text>',
    ffw: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/><text x="12" y="15.2" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Georgia,serif">15</text>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    pause: '<rect x="7" y="5.5" width="3.5" height="13" rx=".5"/><rect x="13.5" y="5.5" width="3.5" height="13" rx=".5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
  };

  function tunePlayer(bar) {
    if (bar.hasAttribute("data-app-tuned")) return;
    bar.setAttribute("data-app-tuned", "");
    bar.classList.add("app-pb");
    const skips = bar.querySelectorAll(".mo-player-skip");
    if (skips[0]) skips[0].appendChild(svg("app-pb-ico", ICONS.rew));
    if (skips[1]) skips[1].appendChild(svg("app-pb-ico", ICONS.ffw));
    const play = bar.querySelector(".mo-player-play");
    if (play) {
      play.appendChild(svg("app-pb-ico app-pb-ico--play", ICONS.play, true));
      play.appendChild(svg("app-pb-ico app-pb-ico--pause", ICONS.pause, true));
    }
    const close = bar.querySelector(".mo-player-close");
    if (close) close.appendChild(svg("app-pb-ico", ICONS.close));

    const title = bar.querySelector(".mo-player-title");
    // The time the tucked line shows: elapsed, unless the bar marks another
    // (the Daily Liturgy bar counts down).
    const cur = bar.querySelector("[data-pb-mini-time]") || bar.querySelector(".mo-player-time:not(.mo-player-time--dur)");
    const mini = document.createElement("div");
    mini.className = "app-pb-mini";
    mini.setAttribute("aria-hidden", "true");
    const miniT = document.createElement("span");
    miniT.className = "app-pb-mini-t";
    const miniCur = document.createElement("span");
    miniCur.className = "app-pb-mini-cur";
    mini.append(miniT, miniCur);
    const inner = bar.querySelector(".mo-player-inner");
    bar.insertBefore(mini, inner);
    // The Daily Liturgy bar changes episode, so both lines follow their source.
    const follow = (src, dst) => {
      if (!src) return;
      const sync = () => { dst.textContent = src.textContent; };
      sync();
      new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
    };
    follow(title, miniT);
    follow(cur, miniCur);
  }

  function start() {
    document.querySelectorAll(".mo-player").forEach(tunePlayer);
    new MutationObserver((records) => {
      records.forEach((r) => r.addedNodes.forEach((n) => {
        if (n.nodeType === 1 && n.matches(".mo-player")) tunePlayer(n);
      }));
    }).observe(document.body, { childList: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
