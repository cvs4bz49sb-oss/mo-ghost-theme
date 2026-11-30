/*
 * /dashboard/ on phones and tablets: the .app-only header in
 * partials/dashboard-body.hbs and the join header in
 * partials/app-dashboard-join.hbs. Everything here reads data the
 * dashboard already has; nothing new is fetched except the Collect,
 * from the same file the desktop week chip uses.
 *
 *   greeting      same hours as dashboard.js
 *   week, Collect window.MOLiturgical (liturgical-calendar.js, site
 *                 bundle) and assets/data/collects.json, loaded on first open
 *   devotional    copies the Daily Liturgy title dashboard-whats-new.js
 *                 writes into the "New on Mere Orthodoxy" row
 *   continue      the newest Faith Received work in fr_recent, which
 *                 faith-reader.js writes on every page turn
 *   plan choice   relabels the join button
 *
 * The Site Theme select in the rail is liturgical-calendar.js's own
 * control; it recolors .app-hero through the body.lc-<season> class.
 */
(function () {
  "use strict";

  const greeting = document.querySelector("[data-app-greeting]");
  if (greeting) {
    const hour = new Date().getHours();
    if (hour >= 12 && hour < 17) greeting.textContent = "Good afternoon";
    else if (hour >= 17 || hour < 5) greeting.textContent = "Good evening";
  }

  const week = document.querySelector("[data-app-week]");
  const L = window.MOLiturgical;
  const label = week && L ? L.computeWeekLabel(new Date()) : "";
  if (label) {
    week.querySelector("[data-app-week-label]").textContent = label;
    week.hidden = false;
    const body = week.querySelector("[data-app-collect]");
    let loaded = false;
    let loading = false;
    week.addEventListener("toggle", () => {
      if (!week.open || loaded || loading) return;
      loading = true;
      body.textContent = "Loading the Collect.";
      const url = window.moAssetUrl ? window.moAssetUrl("/assets/data/collects.json") : "/assets/data/collects.json";
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`collects.json ${r.status}`);
          return r.json();
        })
        .then((collects) => {
          loaded = true;
          body.textContent = collects[label] || "The Collect for this week is not in our set yet.";
        })
        .catch((err) => {
          console.error("collect fetch failed", err && err.message);
          body.textContent = "Could not load the Collect. Close this and open it again to retry.";
        })
        .finally(() => { loading = false; });
    });
  }

  const devotional = document.querySelector("[data-app-devotional]");
  const source = document.querySelector('[data-dash-new-slot="daily-liturgy"] [data-dash-new-title]');
  if (devotional && source) {
    // The feed can land before this deferred script runs, so compare with
    // the server default in partials/dashboard-new.hbs, not the text now.
    const placeholder = "Today’s Devotional";
    const copy = () => {
      const t = source.textContent.trim();
      if (t && t !== placeholder) devotional.textContent = t;
    };
    new MutationObserver(copy).observe(source, { childList: true, characterData: true, subtree: true });
    copy();
  }

  const cont = document.querySelector("[data-app-continue]");
  if (cont) {
    let recent = [];
    try {
      recent = JSON.parse(localStorage.getItem("fr_recent") || "[]");
    } catch (err) {
      console.warn("fr_recent unreadable", err && err.message);
    }
    const last = Array.isArray(recent)
      ? recent.find((r) => r && r.title && typeof r.url === "string" && r.url.indexOf("/the-faith-received/") === 0)
      : null;
    if (last) {
      cont.href = last.url;
      cont.querySelector("[data-app-continue-k]").textContent = "Continue reading";
      cont.querySelector("[data-app-continue-t]").textContent = last.title;
    }
  }

  const cta = document.querySelector("[data-app-plan-cta]");
  if (cta) {
    document.querySelectorAll('input[name="app-dash-plan"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        if (radio.checked) cta.textContent = radio.getAttribute("data-app-plan-label");
      });
    });
  }
})();
