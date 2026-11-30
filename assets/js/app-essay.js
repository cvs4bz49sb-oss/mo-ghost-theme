/*
 * Essay page on phones and tablets (post.hbs, 840px and below): small
 * changes that make what other scripts draw match the app mockup
 * (website/previews/pwa-install-mockup.html). Presentation only. Every
 * control keeps its own handler in article-audio.js, post-gate.js and
 * feature-gate.js. Styles: assets/css/app-essay.css.
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(max-width: 840px)");
  const NS = "http://www.w3.org/2000/svg";

  function svg(cls, markup, filled) {
    const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}">${markup}</svg>`, "image/svg+xml");
    const el = document.importNode(doc.documentElement, true);
    el.setAttribute("viewBox", "0 0 24 24");
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("focusable", "false");
    el.setAttribute("class", "app-only " + cls);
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

  /* Audio player: the mockup's icons, and the title and time shown when
     the bar is tucked away. The .app-only icons hide on desktop. */
  function tunePlayer(bar) {
    if (bar.hasAttribute("data-app-tuned")) return;
    bar.setAttribute("data-app-tuned", "");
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
    const cur = bar.querySelector(".mo-player-time:not(.mo-player-time--dur)");
    const mini = document.createElement("div");
    mini.className = "app-pb-mini";
    mini.setAttribute("aria-hidden", "true");
    const miniT = document.createElement("span");
    miniT.className = "app-pb-mini-t";
    miniT.textContent = title ? title.textContent : "";
    const miniCur = document.createElement("span");
    miniCur.className = "app-pb-mini-cur";
    mini.append(miniT, miniCur);
    const inner = bar.querySelector(".mo-player-inner");
    bar.insertBefore(mini, inner);
    if (cur) {
      const sync = () => { miniCur.textContent = cur.textContent; };
      sync();
      new MutationObserver(sync).observe(cur, { childList: true, characterData: true, subtree: true });
    }
  }

  /* Gate card (post-gate.js): placeholders in place of the visible labels. */
  const PLACEHOLDERS = { first: "First Name", last: "Last Name", email: "Email" };
  function tuneFields(root) {
    root.querySelectorAll("[data-signup-first], [data-signup-last], [data-signup-email]").forEach((input) => {
      const key = input.hasAttribute("data-signup-first") ? "first" : input.hasAttribute("data-signup-last") ? "last" : "email";
      if (!input.hasAttribute("data-app-ph")) input.setAttribute("data-app-ph", input.getAttribute("placeholder") || "");
      input.setAttribute("placeholder", mq.matches ? PLACEHOLDERS[key] : input.getAttribute("data-app-ph"));
    });
  }

  /* Members Only and Free Subscriber popups (feature-gate.js). */
  function tuneModal(modal) {
    if (!mq.matches || modal.hasAttribute("data-app-tuned")) return;
    modal.setAttribute("data-app-tuned", "");
    const cta = modal.querySelector(".feature-gate-modal-cta");
    if (cta) cta.textContent = "Become a member";

    const signin = modal.querySelector(".feature-gate-modal-signin");
    const link = signin && signin.querySelector("a");
    if (link) {
      link.textContent = signin.textContent.trim();
      Array.from(signin.childNodes).forEach((n) => { if (n !== link) signin.removeChild(n); });
    }

    const actions = modal.querySelector(".feature-gate-modal-actions");
    if (actions && !signin && document.body.getAttribute("data-member-status") === "free") {
      const note = document.createElement("p");
      note.className = "app-modal-note";
      note.textContent = "You’re signed in as a free subscriber.";
      actions.appendChild(note);
    }

    const body = modal.querySelector(".feature-gate-modal-body");
    if (body) body.textContent = body.textContent.replace(/'/g, "\u2019");

    const form = modal.querySelector(".feature-gate-modal-form");
    if (form) {
      tuneFields(form);
      const submit = form.querySelector("[data-signup-submit]");
      const notNow = document.createElement("button");
      notNow.type = "button";
      notNow.className = "app-modal-not-now";
      notNow.setAttribute("data-fg-dismiss", "");
      notNow.textContent = "Not now";
      if (submit) submit.insertAdjacentElement("afterend", notNow);
    }
  }

  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(".mo-player")) tunePlayer(node);
    if (node.matches(".feature-gate-modal")) tuneModal(node);
    if (node.matches(".post-gate-card")) tuneFields(node);
    node.querySelectorAll(".post-gate-card").forEach(tuneFields);
  }

  function start() {
    document.querySelectorAll(".mo-player, .post-gate-card").forEach(scan);
    const watch = (root) => new MutationObserver((records) => {
      records.forEach((r) => r.addedNodes.forEach(scan));
    }).observe(root, { childList: true });
    watch(document.body);
    const content = document.querySelector("[data-post-gate]");
    if (content) watch(content);
    mq.addEventListener("change", () => document.querySelectorAll(".post-gate-card").forEach(tuneFields));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
