/*
 * Essay page on phones and tablets (post.hbs, 840px and below): small
 * changes that make what other scripts draw match the app mockup
 * (website/previews/pwa-install-mockup.html). Presentation only. Every
 * control keeps its own handler in article-audio.js, post-gate.js and
 * feature-gate.js. Styles: assets/css/app-essay.css. The audio bar is
 * app-player.js.
 */
(function () {
  "use strict";

  const mq = window.matchMedia("(max-width: 840px)");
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
    if (node.matches(".feature-gate-modal")) tuneModal(node);
    if (node.matches(".post-gate-card")) tuneFields(node);
    node.querySelectorAll(".post-gate-card").forEach(tuneFields);
  }

  function start() {
    document.querySelectorAll(".post-gate-card").forEach(scan);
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
