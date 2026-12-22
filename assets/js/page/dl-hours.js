/*
 * The Daily Liturgy reader's light follows the reader's own clock (Ian, 2026-12-19): morning from 5 AM, midday from
 * noon, evening from 5 PM, night from 9 PM. Midday is the reader exactly as designed; the others sit a few steps from
 * it. Each look is fully in at its hour and blends in over the hour before, so an open page drifts with the clock.
 * app-liturgy.js puts part() in the hero's second line in place of the season, which the title already names.
 * Options can hold one look instead (localStorage "mo-dlr-hours"); the second line still names the real hour.
 * css/dl-hours.css draws the glow and the hero tint from the --dlh-* values set here.
 */
(function () {
  "use strict";

  const LOOK = {
    light: {
      night:   { ground: [242, 236, 229], text: [28, 25, 23], text2: [74, 69, 64], accent: [150, 105, 76], rule: [214, 196, 168], hero: [20, 16, 13], glow: [214, 150, 90, 0.14], glowX: 50, wash: [255, 170, 90, 0.10], dim: 0.10, play: [150, 105, 76], glass: 0.70 },
      morning: { ground: [245, 244, 241], text: [28, 25, 23], text2: [74, 69, 64], accent: [150, 105, 76], rule: [217, 202, 178], hero: [30, 30, 33], glow: [255, 232, 196, 0.42], glowX: 8, wash: [196, 214, 236, 0.30], dim: 0, play: [160, 116, 86], glass: 0.82 },
      midday:  { ground: [246, 243, 242], text: [28, 25, 23], text2: [74, 69, 64], accent: [150, 105, 76], rule: [217, 198, 167], hero: [28, 25, 23], glow: [255, 255, 255, 0], glowX: 50, wash: [255, 255, 255, 0], dim: 0, play: [150, 105, 76], glass: 0.78 },
      evening: { ground: [247, 241, 234], text: [28, 25, 23], text2: [74, 69, 64], accent: [150, 101, 70], rule: [217, 193, 160], hero: [34, 24, 18], glow: [232, 168, 108, 0.20], glowX: 92, wash: [255, 160, 80, 0.22], dim: 0.02, play: [158, 102, 66], glass: 0.74 },
    },
    dark: {
      night:   { ground: [21, 17, 14], text: [232, 221, 208], text2: [154, 142, 130], accent: [184, 134, 106], rule: [58, 50, 44], hero: [16, 13, 11], glow: [214, 150, 90, 0.10], glowX: 50, wash: [255, 170, 90, 0.12], dim: 0.16, play: [176, 124, 92], glass: 0.07 },
      morning: { ground: [27, 25, 24], text: [232, 224, 214], text2: [156, 147, 138], accent: [184, 138, 112], rule: [62, 56, 52], hero: [26, 26, 28], glow: [214, 222, 236, 0.07], glowX: 8, wash: [196, 214, 236, 0.26], dim: 0, play: [176, 130, 102], glass: 0.08 },
      midday:  { ground: [26, 23, 20], text: [232, 221, 208], text2: [154, 142, 130], accent: [184, 134, 106], rule: [61, 53, 48], hero: [28, 25, 23], glow: [255, 255, 255, 0], glowX: 50, wash: [255, 255, 255, 0], dim: 0, play: [150, 105, 76], glass: 0.075 },
      evening: { ground: [28, 22, 18], text: [234, 220, 204], text2: [158, 142, 126], accent: [192, 134, 98], rule: [64, 52, 44], hero: [30, 21, 16], glow: [232, 168, 108, 0.08], glowX: 92, wash: [255, 160, 80, 0.22], dim: 0.06, play: [176, 116, 80], glass: 0.07 },
    },
  };
  const STARTS = [[300, "morning"], [720, "midday"], [1020, "evening"], [1260, "night"]];
  const NAMES = { morning: "Morning", midday: "Midday", evening: "Evening", night: "Night" };
  const BLEND = 60;

  function minuteNow() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  }
  function indexAt(min) {
    let i = STARTS.length - 1;
    for (let j = 0; j < STARTS.length; j++) if (min >= STARTS[j][0]) i = j;
    return i;
  }
  function lookAt(min, theme) {
    const i = indexAt(min), next = STARTS[(i + 1) % STARTS.length];
    const a = LOOK[theme][STARTS[i][1]], b = LOOK[theme][next[1]];
    const until = (next[0] - min + 1440) % 1440;
    if (until >= BLEND) return a;
    const t0 = 1 - until / BLEND, t = t0 * t0 * (3 - 2 * t0), out = {};
    for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, n) => v + (b[k][n] - v) * t) : a[k] + (b[k] - a[k]) * t;
    return out;
  }
  const rgb = (c) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;
  const rgba = (c) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])} / ${c[3].toFixed(3)})`;
  const themeNow = () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

  // The body shows beside the 680px column on wide screens. Tint it only where it already matches the midday ground,
  // so a page whose body is meant to differ keeps it.
  let bodyMatches = null;

  function paint(root, min, theme) {
    root = root || document;
    min = min == null ? minuteNow() : min;
    theme = theme || themeNow();
    const o = lookAt(min, theme);
    const page = root.querySelector(".dlr-page");
    const hero = root.querySelector(".dlm-hero");
    if (page) {
      const s = page.style, y = Math.max(0, (hero ? hero.offsetHeight : 0) - 110);
      s.setProperty("--dlr-ground", rgb(o.ground));
      s.setProperty("--dlr-text", rgb(o.text));
      s.setProperty("--dlr-text-secondary", rgb(o.text2));
      s.setProperty("--dlr-accent", rgb(o.accent));
      s.setProperty("--dlr-rule", rgb(o.rule));
      s.setProperty("--dlh-glass", theme === "dark"
        ? `linear-gradient(180deg, rgb(232 221 208 / ${o.glass.toFixed(3)}), rgb(232 221 208 / ${(o.glass * 0.4).toFixed(3)}))`
        : `linear-gradient(180deg, rgb(255 255 255 / ${o.glass.toFixed(3)}), rgb(255 255 255 / ${(o.glass * 0.5385).toFixed(3)}))`);
      page.classList.add("dlh");
      if (root === document && bodyMatches === null) {
        const bg = getComputedStyle(document.body).backgroundColor.replace(/\s/g, "");
        bodyMatches = bg === "rgb(246,243,242)" || bg === "rgb(26,23,20)";
      }
      // On wide screens the column is 680px, so a glow drawn on it would stop at its edges. Where the body matches,
      // the body carries the ground and the glow and the column lets it show through.
      const onBody = root === document && bodyMatches;
      const glow = (top) => `radial-gradient(120% 520px at ${o.glowX.toFixed(1)}% ${top}px, ${rgba(o.glow)}, transparent 70%)`;
      s.setProperty("--dlh-ambient", onBody ? "none" : glow(y));
      page.classList.toggle("dlh-clear", onBody);
      if (onBody) {
        const b = document.body.style;
        b.backgroundColor = rgb(o.ground);
        b.backgroundImage = glow(Math.round(page.getBoundingClientRect().top + window.scrollY + y));
        b.backgroundRepeat = "no-repeat";
      }
    }
    if (hero) {
      const s = hero.style;
      s.setProperty("--app-rgb", o.hero.map(Math.round).join(" "));
      s.setProperty("--dlh-wash", `linear-gradient(180deg, ${rgba(o.wash)}, transparent 75%)`);
      s.setProperty("--dlh-dim", `linear-gradient(rgb(0 0 0 / ${o.dim.toFixed(3)}), rgb(0 0 0 / ${o.dim.toFixed(3)}))`);
      s.setProperty("--dlh-play", rgb(o.play));
      hero.classList.add("dlh");
    }
  }

  function part(min) {
    return NAMES[STARTS[indexAt(min == null ? minuteNow() : min)][1]];
  }

  window.MODlHours = { paint, part };
  if (document.documentElement.hasAttribute("data-dlh-manual")) return;

  // Options: Auto / Morning / Midday / Evening / Night. The signed-out page has no row, so it always follows the clock.
  const KEY = "mo-dlr-hours";
  let held = null;
  function hold(name) {
    const start = STARTS.find((s) => s[1] === name);
    held = start ? start[0] : null;
    document.querySelectorAll("[data-dlr-hours]").forEach((b) => {
      const on = b.getAttribute("data-dlr-hours") === (start ? name : "auto");
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  function wireRow() {
    const row = document.querySelector("[data-dlr-hours-row]");
    if (!row) return;
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* storage blocked: follow the clock */ }
    hold(saved);
    row.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dlr-hours]");
      if (!b) return;
      const name = b.getAttribute("data-dlr-hours");
      hold(name);
      try { localStorage.setItem(KEY, name); } catch (err) { /* storage blocked: applies to this page only */ }
      paint(document, held);
    });
  }

  let shown = part();
  function tick() {
    if (document.hidden) return;
    paint(document, held);
    const now = part();
    if (now !== shown) {
      shown = now;
      document.dispatchEvent(new CustomEvent("mo:dl-hours"));
    }
  }
  function start() {
    wireRow();
    tick();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.addEventListener("load", tick);
  setInterval(tick, 60000);
  window.addEventListener("resize", tick);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  new MutationObserver(tick).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
