/*
 * The 2027 Research panel (Ian, Dec 10 2026; mockup in MOCA website/previews/tfr-reader-panels-2026-12).
 *
 * Resources first, in a tab of its own: Books (translations, then studies, as covers), Essays and Podcasts, each a tab
 * with its count, and All resources beside them. Then Work: the work's links over its indexes (faith-port-read-guide.js
 * lays those out). Search, Passage, Saved and Ask stay as they are. A button beside Save opens the panel full screen.
 *
 * The engine (read-tools.js) owns the five tabs it knows and switches them with researchTab(); this file adds Resources
 * beside them and keeps the two in step: pressing an engine tab puts Resources away, pressing Resources puts the engine's
 * panels away. The list comes from window.MOResources.gather (mo-articles-placements.js), the same one the work page uses.
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-port-read.hbs; does nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  const html = document.documentElement;
  if (!html.classList.contains("flip-2027")) return;
  const nb = document.getElementById("notebook");
  const tabs = nb && nb.querySelector(".nb-tabs");
  const workTab = document.getElementById("nbWorkPanelTab");
  const workPanel = document.getElementById("nbWorkPanel");
  const slug = new URLSearchParams(window.location.search).get("w");
  if (!nb || !tabs || !workTab || !workPanel || !slug) return;

  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
  const EXPAND = svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>');
  const SHRINK = svg('<path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/>');
  const CLOSE = svg('<path d="M6 6l12 12M18 6 6 18"/>');

  // ── Full screen, beside Save ─────────────────────────────────────
  const tools = nb.querySelector(".nb-head-tools");
  const x = document.getElementById("nbClose");
  const full = document.createElement("button");
  full.type = "button";
  full.className = "nb-full";
  full.setAttribute("data-fx-full", "");
  full.setAttribute("aria-pressed", "false");
  full.setAttribute("aria-label", "Full screen");
  full.title = "Full screen";
  full.innerHTML = EXPAND + SHRINK;
  if (tools && x) tools.insertBefore(full, x);
  if (x) x.innerHTML = CLOSE;
  const setFull = (on) => {
    html.classList.toggle("fx-nb-full", on);
    full.setAttribute("aria-pressed", String(on));
    full.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    full.title = full.getAttribute("aria-label");
  };
  full.addEventListener("click", () => setFull(!html.classList.contains("fx-nb-full")));
  // Closing the panel leaves full screen with it.
  new MutationObserver(() => { if (!nb.classList.contains("open")) setFull(false); })
    .observe(nb, { attributes: true, attributeFilter: ["class"] });

  // ── Work: its links in the mockup's order (Work page, About this work, Ask about this work) ──
  function orderLinks() {
    const row = workPanel.querySelector(".nb-work-primary");
    if (!row) return;
    ["nbWorkDesk", "nbWorkAbout", "nbWorkAsk"].forEach((id) => { const el = document.getElementById(id); if (el && el.parentNode === row) row.appendChild(el); });
  }
  orderLinks();
  [800, 2500].forEach((ms) => window.setTimeout(orderLinks, ms));

  // ── Resources, a tab of its own ahead of Work ────────────────────
  const resTab = document.createElement("button");
  resTab.type = "button";
  resTab.id = "fxResTab";
  resTab.setAttribute("role", "tab");
  resTab.setAttribute("aria-controls", "fxResPanel");
  resTab.setAttribute("aria-selected", "false");
  resTab.tabIndex = -1;
  resTab.textContent = "Resources";
  resTab.hidden = true;
  const resPanel = document.createElement("section");
  resPanel.id = "fxResPanel";
  resPanel.className = "nb-panel fx-res";
  resPanel.setAttribute("role", "tabpanel");
  resPanel.setAttribute("aria-labelledby", "fxResTab");
  resPanel.hidden = true;
  tabs.insertBefore(resTab, workTab);
  workPanel.parentNode.insertBefore(resPanel, workPanel);

  const engineTabs = () => [...tabs.querySelectorAll('[role="tab"]')].filter((t) => t !== resTab);
  const enginePanels = () => engineTabs().map((t) => document.getElementById(t.getAttribute("aria-controls"))).filter(Boolean);
  let chosen = "resources"; // what the reader last picked: Resources, or one of the engine's tabs
  function showResources() {
    chosen = "resources";
    if (!resPanel.hidden && resTab.getAttribute("aria-selected") === "true" && engineTabs().every((t) => t.getAttribute("aria-selected") !== "true")) return;
    engineTabs().forEach((t) => { t.setAttribute("aria-selected", "false"); t.tabIndex = -1; });
    enginePanels().forEach((p) => { p.hidden = true; });
    const settings = nb.querySelector(".nb-settings");
    if (settings) settings.hidden = true;
    resTab.setAttribute("aria-selected", "true");
    resTab.tabIndex = 0;
    resPanel.hidden = false;
  }
  function hideResources() {
    // Only when it is showing: each attribute write is itself a change the tab observer below hears.
    if (resPanel.hidden && resTab.getAttribute("aria-selected") !== "true") return;
    resTab.setAttribute("aria-selected", "false");
    resTab.tabIndex = -1;
    resPanel.hidden = true;
  }
  resTab.addEventListener("click", showResources);
  tabs.addEventListener("click", (e) => {
    const t = e.target.closest('[role="tab"]');
    if (t && t !== resTab) chosen = t.id;
  });
  // Arrow keys walk all six tabs. The engine's own handler counts five, so this one answers first.
  tabs.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const all = [...tabs.querySelectorAll('[role="tab"]')].filter((t) => !t.hidden);
    const i = all.indexOf(document.activeElement);
    const n = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length;
    all[n].click();
    all[n].focus();
  }, true);
  /* Keeping step with the engine. openNotebook() picks its tab and then opens the panel; both changes reach the observers
     below in one batch, the tab observer first (observers are told in the order they were made). So a tab change while
     the panel is shut is the opening itself, settled by the class observer; a tab change while it is open is the engine
     moving somewhere on purpose (a passage, a search, Ask), and Resources steps aside. Engine work on open: Resources,
     unless the reader last chose Work. */
  let wasOpen = nb.classList.contains("open");
  new MutationObserver(() => {
    if (!wasOpen) return;
    if (engineTabs().some((t) => t.getAttribute("aria-selected") === "true")) hideResources();
  }).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
  new MutationObserver(() => {
    const open = nb.classList.contains("open");
    if (open && !wasOpen) {
      if (!resTab.hidden && chosen === "resources" && workTab.getAttribute("aria-selected") === "true") showResources();
      else hideResources();
    }
    wasOpen = open;
  }).observe(nb, { attributes: true, attributeFilter: ["class"] });

  // ── The lists ───────────────────────────────────────────────────
  const mon = (d) => {
    const t = new Date(`${String(d).slice(0, 10)}T12:00:00`);
    return Number.isNaN(t.getTime()) ? "" : t.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };
  const cover = (b) => `<li class="fx-bk"><a href="${esc(b.u)}" target="_blank" rel="noopener"><span class="fx-bk-c">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy"${b.cw && b.ch ? ` width="${b.cw}" height="${b.ch}"` : ""}>` : ""}</span><span class="fx-bk-t">${esc(b.t)}</span><span class="fx-bk-m">${esc([b.who, b.y].filter(Boolean).join(", "))}</span></a></li>`;
  const row = (e, who) => `<li class="fx-rw"><a href="${esc(e.u)}" target="_blank" rel="noopener"><b>${esc(e.t)}</b><span>${esc([who, mon(e.d)].filter(Boolean).join(", "))}</span></a></li>`;
  const count = (n) => ` <span>${Number(n).toLocaleString()}</span>`;

  function draw(g) {
    const items = (id) => ((g.kinds.find((k) => k.id === id) || {}).items || []);
    const books = items("editions");
    const all = items("articles");
    const essays = all.filter((e) => !e.pod), pods = all.filter((e) => e.pod);
    // Only a translation is a translation (Ian, 2026-12-14): an edition of an English work and an anthology of excerpts have their own groups.
    const of = (k, anth) => books.filter((b) => b.k === k && (b.sb === "anthology") === anth);
    const trans = of("t", false), eds = of("e", false), anths = of("t", true), studies = books.filter((b) => b.k === "s");
    const kinds = [["books", "Books", books.length], ["essays", "Essays", essays.length], ["pods", "Podcasts", pods.length]].filter((k) => k[2]);
    if (!kinds.length) return false;
    const grid = (h, list) => (list.length ? `<h4 class="fx-res-sub">${h}${count(list.length)}</h4><ul class="fx-bks">${list.map(cover).join("")}</ul>` : "");
    const panes = {
      books: grid("Translations", trans) + grid("Editions", eds) + grid("Anthologies", anths) + grid("Studies", studies),
      essays: `<ul class="fx-rws">${essays.map((e) => row(e, e.a)).join("")}</ul>`,
      pods: `<ul class="fx-rws">${pods.map((e) => row(e, e.pod)).join("")}</ul>`,
    };
    const tabRow = kinds.map(([k, label, n], i) =>
      `<button type="button" role="tab" id="fxRes-${k}" aria-controls="fxResP-${k}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}" data-rt="${k}">${label}${count(n)}</button>`).join("");
    const paneRow = kinds.map(([k], i) => `<div class="fx-res-pane" role="tabpanel" id="fxResP-${k}" aria-labelledby="fxRes-${k}"${i ? " hidden" : ""}>${panes[k]}</div>`).join("");
    resPanel.innerHTML = `<div class="fx-res-tabs" role="tablist" aria-label="Resources">${tabRow}<a class="fx-res-all" href="${esc(g.allHref || "/the-faith-received/resources/")}">All resources</a></div>${paneRow}`;
    return true;
  }
  resPanel.addEventListener("keydown", (e) => {
    const t = e.target.closest("[data-rt]");
    if (!t || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const all = [...resPanel.querySelectorAll("[data-rt]")];
    const i = all.indexOf(t);
    const n = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length;
    all[n].click();
    all[n].focus();
  });
  resPanel.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rt]");
    if (!t) return;
    resPanel.querySelectorAll("[data-rt]").forEach((b) => { const on = b === t; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    resPanel.querySelectorAll(".fx-res-pane").forEach((p) => { p.hidden = p.id !== t.getAttribute("aria-controls"); });
  });

  function load(tries) {
    const R = window.MOResources;
    if (!R || !R.gather) { if (tries > 0) window.setTimeout(() => load(tries - 1), 400); return; }
    R.gather(slug).then((g) => {
      if (!g || !draw(g)) return;
      resTab.hidden = false;
      // Arrived while the panel was already open on an untouched Work tab: Resources takes its place.
      if (nb.classList.contains("open") && chosen === "resources" && workTab.getAttribute("aria-selected") === "true") showResources();
    }).catch(() => { /* the panel stays as the engine drew it */ });
  }
  load(20);
})();
