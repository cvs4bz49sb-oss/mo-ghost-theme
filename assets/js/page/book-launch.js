/*
 * Book launch pages: /church-matters/ and /the-literate-soul/
 * (custom-church-matters.hbs, custom-the-literate-soul.hbs).
 *
 *  1. Countdown: [data-countdown="YYYY-MM-DD"] shows whole days to the
 *     on-sale date (Central midnight); on the day it reads "Out now".
 *  2. Nav toggle: the page runs full screen with the site header hidden
 *     (book-launch.css). The floating Mere O circle shows and hides it;
 *     Esc hides it.
 *  3. Flourish (The Literate Soul): plays once when it scrolls into view.
 *  4. Sign-up: [data-book-signup] forms post first name, last name and
 *     email to mo-ebook-access /grant with the book's slug. The worker
 *     creates or finds the Ghost member, adds the labels book:<slug> and
 *     source:book-<slug> (existing members too, which Ghost's own signup
 *     skips), and sends the sign-in email. mo-kit mirrors the labels to
 *     Kit tags.
 */
(function () {
  "use strict";
  const GRANT_URL = "https://mo-ebook-access.mo-podcast-feed.workers.dev/grant";

  // 1. Countdown
  document.querySelectorAll("[data-countdown]").forEach(function (el) {
    const target = new Date(el.getAttribute("data-countdown") + "T00:00:00-06:00");
    const days = Math.ceil((target - new Date()) / 86400000);
    if (isNaN(days)) return;
    if (days >= 1) {
      el.textContent = String(days);
    } else {
      const row = el.parentElement;
      const label = row && row.querySelector("dt");
      if (label) label.textContent = "Status";
      el.textContent = "Out now";
    }
  });

  // 2. Nav toggle
  const fab = document.querySelector("[data-nav-fab]");
  const header = document.querySelector(".site-header");
  const tabbar = document.querySelector(".app-tabbar");
  if (fab && header) {
    if (!header.id) header.id = "site-header";
    const root = document.documentElement;
    const set = function (open) {
      root.classList.toggle("site-nav-open", open);
      fab.setAttribute("aria-expanded", open ? "true" : "false");
      fab.setAttribute("aria-label", open ? "Hide site navigation" : "Show site navigation");
      header.inert = !open;
      if (tabbar) tabbar.inert = !open;
      // An open phone menu holds the header in place (app-chrome.css), so close it with the header.
      if (!open) {
        const nav = document.getElementById("mobile-nav");
        const close = nav && !nav.hidden && nav.querySelector(".mobile-nav-close");
        if (close) close.click();
      }
    };
    set(false);
    fab.addEventListener("click", function () { set(!root.classList.contains("site-nav-open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && root.classList.contains("site-nav-open")) { set(false); fab.focus(); }
    });
  }

  // 3. Flourish
  const flourishes = document.querySelectorAll(".ls-flourish");
  if (flourishes.length && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js-fl");
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-in"); io.unobserve(entry.target); }
      });
    }, { threshold: 0.35 });
    flourishes.forEach(function (el) { io.observe(el); });
  }

  // 4. Sign-up
  document.querySelectorAll("form[data-book-signup]").forEach(function (form) {
    const status = form.querySelector('[role="status"]');
    const button = form.querySelector('button[type="submit"]');
    const say = function (msg) { if (status) status.textContent = msg; };
    const value = function (sel) { const el = form.querySelector(sel); return el ? el.value.trim() : ""; };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const name = (value('[name="first_name"]') + " " + value('[name="last_name"]')).trim();
      const body = {
        email: value('[name="email"]'),
        name: name,
        book: form.getAttribute("data-book"),
        redirect: window.location.origin + window.location.pathname,
      };
      button.disabled = true;
      say("Sending…");
      fetch(GRANT_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })
        .then(function (res) {
          if (res.ok) {
            form.reset();
            say("Thanks. Check your inbox for an email from Mere Orthodoxy.");
            return;
          }
          if (res.status === 429) { say("Too many tries. Wait a few minutes and try again."); return; }
          return res.json().catch(function () { return {}; }).then(function (data) {
            say((data && data.error) || "Something went wrong. Try again.");
          });
        })
        .catch(function (err) {
          const net = window.MONet && window.MONet.describe(err, "this form");
          say(net || "Something went wrong. Try again.");
        })
        .finally(function () { button.disabled = false; });
    });
  });
})();
