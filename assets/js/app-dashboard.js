/*
 * /dashboard/ on phones and tablets: the .app-only header in
 * partials/dashboard-body.hbs. Everything here reads data the site already
 * has, from the files the desktop dashboard and the Liturgy reader use.
 *
 *   greeting      same hours as dashboard.js
 *   week, Collect window.MOLiturgical (liturgical-calendar.js, site
 *                 bundle) and assets/data/collects.json, loaded on first open
 *   devotional    the day's title as the Daily Liturgy reader shows it, from
 *                 day-titles.json (scripts/build-liturgy-day-titles.mjs),
 *                 the same map the Liturgy tab's header reads
 *   continue      the newest Faith Received work in fr_recent, which
 *                 faith-reader.js writes on every page turn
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
  if (devotional && window.matchMedia("(max-width: 840px)").matches) {
    devotionalTitle()
      .then((title) => { if (title) devotional.textContent = title; })
      .catch((err) => { console.error("devotional title failed", err && err.message); });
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

  // Same choice of day as the reader: today's entry, or the latest before
  // it (the calendar skips Sundays).
  function ymd(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function devotionalTitle() {
    const path = "/assets/data/daily-liturgy/day-titles.json";
    return fetch(window.moDataUrl ? window.moDataUrl(path) : path)
      .then((r) => {
        if (!r.ok) throw new Error(`day-titles.json ${r.status}`);
        return r.json();
      })
      .then((days) => {
        const day = new Date();
        for (let i = 0; i < 14; i++) {
          const entry = days[ymd(day)];
          if (entry && entry.title) return entry.title;
          day.setDate(day.getDate() - 1);
        }
        return null;
      });
  }
})();

/*
 * The header's photo fade is measured once, closed, and kept in pixels
 * (--app-fade-h), so opening the Collect lengthens the solid ground under it
 * instead of stretching the fade and leaving a hard edge where the photo ends.
 */
(function () {
  const hero = document.querySelector(".app-dash-hero");
  if (!hero) return;
  const open = () => hero.querySelector("details[open]");
  function measure() {
    if (open() || !hero.offsetHeight) return;
    hero.style.setProperty("--app-fade-h", `${hero.offsetHeight}px`);
  }
  measure();
  window.addEventListener("load", measure);
  window.addEventListener("resize", measure);
})();
