/*
 * The 2027 reader toolbar (FLIP-PREP 3.7; Ian, Dec 4): Contents, title,
 * Language, Search, Bookmark, Tools. Text settings, the Modernizer (always offered) and
 * Split paragraphs live in Tools. Tools opens on four big doors (Research, About this work,
 * Save spot, Report a problem; Ian, Dec 10 2026). On a phone the same dialog sits in
 * app-reader.js's bottom sheet (window.FXTools).
 *
 * NOTHING HERE READS OR WRITES THE READING STATE ITSELF. Every control is a
 * proxy that presses the engine's own control (data-fx-click), sets the
 * engine's own input (data-fx-range), or cycles the drawer's own Language
 * button, so the handlers, the stores (fr_lanes2, fr_theme, the KIT
 * bookmark), the pressed states and the feature gates (data-feature-gate on
 * the original: feature-gate.js listens in the capture phase, so a
 * programmatic click on a gated original still opens the modal) are the live
 * ones. The originals stay in the DOM where the engine and the drawer put
 * them; tfr-reader.css takes them out of sight.
 *
 * Markup: partials/flip/tfr-reader-tools.hbs. Loaded deferred inside
 * {{#> flip/new}} on custom-faith-port-read.hbs; does nothing unless
 * <html> carries flip-2027.
 */
(function () {
  "use strict";

  const html = document.documentElement;
  if (!html.classList.contains("flip-2027")) return;
  const ph = document.querySelector("#app .ph.fr-reader-head");
  const ctr = ph && ph.querySelector(".ctr");
  const langMenu = document.getElementById("fxLang");
  const tools = document.getElementById("fxTools");
  if (!ph || !ctr || !langMenu || !tools) return;

  const NS = "http://www.w3.org/2000/svg";
  const $ = (sel) => (sel ? document.querySelector(sel) : null);
  const mobile = () => html.classList.contains("g-mobile");

  function icon(d) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    s.appendChild(p);
    return s;
  }
  const CHEV = "m7 10 5 5 5-5";
  function barButton(cls, label, iconPath, withChevron) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `fx-rbtn ${cls}`;
    if (iconPath) b.appendChild(icon(iconPath));
    if (label) {
      const t = document.createElement("span");
      t.textContent = label;
      b.appendChild(t);
    }
    if (withChevron) b.appendChild(icon(CHEV)).classList.add("fx-rchev");
    return b;
  }

  // ── The bar's new controls, after the engine's own Search ──────────
  const bLang = barButton("fx-rlang-btn", "Language", "M4 6h9M8.5 4v2M6 6c0 4 3 7 7 8M11 6c-1 4-4 7-7 8M14 20l4-9 4 9M15.5 17h5", true);
  bLang.setAttribute("aria-haspopup", "menu");
  bLang.setAttribute("aria-controls", "fxLang");
  bLang.setAttribute("aria-expanded", "false");
  const bMark = barButton("fx-rmark", "", "M6 3h12v18l-6-4-6 4z");
  bMark.setAttribute("aria-label", "Bookmark this place");
  bMark.setAttribute("aria-pressed", "false");
  bMark.title = "Bookmark this work and save this place in your notebook";
  const bTools = barButton("fx-rtools-btn", "Tools", "M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4", true);
  bTools.setAttribute("aria-haspopup", "dialog");
  bTools.setAttribute("aria-controls", "fxTools");
  bTools.setAttribute("aria-expanded", "false");
  const group = document.createElement("div");
  group.className = "fx-rgroup";
  group.setAttribute("data-hm-section", "toolbar-2027");
  group.append(bLang, bMark, bTools);
  ph.insertBefore(group, ctr.nextSibling);
  // The menus live in the bar's own layer: above the text, below the site
  // menu (Ian, Dec 5: nothing sits above the Mere O menu).
  ph.append(langMenu, tools);

  // The engine's Search button joins the group between Language and Bookmark.
  function adoptSearch() {
    const rs = document.getElementById("rsBtn");
    if (rs && !mobile() && rs.parentElement !== group) group.insertBefore(rs, bMark);
  }
  adoptSearch();

  // ── Language: English, Latin or Greek, Both ───────────────────────
  function laneState() {
    const L = window.LN;
    if (!L) return "both";
    if (L.en && !L.la) return "en";
    if (L.la && !L.en) return "la";
    return "both";
  }
  function srcName() {
    const par = document.getElementById("m-par");
    return (par && par.textContent.trim()) || "Latin";
  }
  function paintLang() {
    const cycle = $(".fr-td-lang");
    bLang.hidden = !cycle || cycle.hidden;
    const st = laneState();
    langMenu.querySelectorAll("[data-fx-lane]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.fxLane === st)));
    langMenu.querySelectorAll("[data-fx-src-name]").forEach((s) => { s.textContent = srcName(); });
    bLang.setAttribute("aria-label", `Language: ${st === "en" ? "English" : st === "la" ? srcName() : "Both"}`);
  }
  // The drawer's Language button cycles both, English, source. Pressing it
  // until the state matches keeps its lane logic, place-keeping and labels.
  function setLane(want) {
    const cycle = $(".fr-td-lang");
    for (let i = 0; i < 3 && cycle && laneState() !== want; i++) cycle.click();
    paintLang();
  }

  const isOpenOn = (el) => !!el && (el.getAttribute("aria-pressed") === "true" || el.classList.contains("on") || el.classList.contains("active"));

  // ── Menus: one open at a time, Esc and outside click close ──────────
  let open = null;
  function place(menu, btn) {
    if (mobile() && menu === tools) {
      menu.style.left = "";
      menu.style.top = "";
      return;
    }
    const r = btn.getBoundingClientRect();
    const w = menu.offsetWidth;
    const want = { top: Math.round(r.bottom + 6), left: Math.round(Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12))) };
    menu.style.top = `${want.top}px`;
    menu.style.left = `${want.left}px`;
    // Inside the bar the menu's containing block can be the bar itself (a
    // transform on it); correct by whatever offset that adds.
    const got = menu.getBoundingClientRect();
    menu.style.top = `${want.top - Math.round(got.top - want.top)}px`;
    menu.style.left = `${want.left - Math.round(got.left - want.left)}px`;
  }
  function close() {
    if (!open) return;
    open.menu.hidden = true;
    open.btn.setAttribute("aria-expanded", "false");
    html.classList.remove("fx-rsheet-open");
    const b = open.btn;
    open = null;
    return b;
  }
  function toggle(menu, btn) {
    const was = open && open.menu;
    const back = close();
    if (was === menu) { if (back) back.focus(); return; }
    paintAll();
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    if (mobile() && menu === tools) html.classList.add("fx-rsheet-open");
    place(menu, btn);
    open = { menu, btn };
    const first = menu.querySelector('[aria-checked="true"], [role="tab"][aria-selected="true"], button:not([hidden])');
    if (first) first.focus({ preventScroll: true });
  }
  bLang.addEventListener("click", () => toggle(langMenu, bLang));
  bTools.addEventListener("click", () => toggle(tools, bTools));
  langMenu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fx-lane]");
    if (!b) return;
    setLane(b.dataset.fxLane);
    const back = close();
    if (back) back.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) {
      const back = close();
      if (back) back.focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!open) return;
    if (open.menu.contains(e.target) || open.btn.contains(e.target)) return;
    close();
  }, true);
  window.addEventListener("resize", () => { if (open) place(open.menu, open.btn); });

  // ── Bookmark ─────────────────────────────────────────────────────
  // Ian, Dec 5: the bookmark is both the work bookmark (the All Works
  // pennant's store) and the notebook's "Save this place". Removing the
  // bookmark leaves saved places alone. A signed-out reader meets the
  // subscribe modal on the first press and nothing is saved.
  bMark.addEventListener("click", () => {
    const keep = document.getElementById("rdKeep");
    if (!keep) return;
    const was = isOpenOn(keep);
    keep.click();
    window.setTimeout(() => {
      if (!was && !document.querySelector(".feature-gate-modal.is-visible")) {
        const place = document.getElementById("nbSaveReadingPlace");
        if (place) place.click();
      }
      paintAll();
    }, 30);
  });

  // ── Tools: proxies ───────────────────────────────────────────────
  // On a phone the dialog sits in app-reader.js's sheet, which closes through its own control.
  const shutSheet = () => { if (mobile() && window.FRMSheet) window.FRMSheet.shut(); };

  const read = (k) => { try { return window.localStorage.getItem(k); } catch (e) { return "0"; } };
  const store = (k, v) => { try { window.localStorage.setItem(k, v); } catch (e) { /* not remembered */ } };
  const isOn = (el) => !!el && (el.getAttribute("aria-pressed") === "true" || el.classList.contains("on") || el.classList.contains("active"));
  const gone = (el) => !el || el.hidden || el.closest("[hidden]:not(.aapop):not(.fr-tools-drawer):not(#reader-volumes)") !== null;

  tools.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !tools.contains(b)) return;
    if (b.dataset.fxClick) {
      const target = $(b.dataset.fxClick);
      // Panels and dialogs the original opens want the dialog out of the way first, so the focus they take stays theirs.
      if (b.classList.contains("fx-ri") || b.classList.contains("fx-rbig")) { close(); shutSheet(); }
      if (target) target.click();
    } else if (b.dataset.fxToggle) {
      const target = $(b.dataset.fxToggle);
      if (b.dataset.fxToggle === "#m-modern") store(MODERN_KEY, b.dataset.v === "on" ? "1" : "0");
      if (target && isOn(target) !== (b.dataset.v === "on")) target.click();
    } else if (b.closest("[data-fx-theme]")) {
      const want = b.dataset.v;
      const th = document.getElementById("th");
      for (let i = 0; i < 3 && th && (html.dataset.theme || "light") !== want; i++) th.click();
    }
    window.setTimeout(paintAll, 60);
  });

  /* Save spot (Ian, Dec 10): the notebook's "Save this place", with the work's bookmark if it has none yet (the bar's
     Bookmark does both). A signed-out reader meets the subscribe modal and nothing is saved. */
  const spot = tools.querySelector("[data-fx-spot]");
  const spotLabel = spot.querySelector("span");
  let spotT = 0;
  spot.addEventListener("click", () => {
    const keep = document.getElementById("rdKeep");
    if (keep && !isOn(keep)) bMark.click();
    else { const at = document.getElementById("nbSaveReadingPlace"); if (at) at.click(); }
    window.setTimeout(() => {
      if (document.querySelector(".feature-gate-modal.is-visible")) { close(); shutSheet(); return; }
      spotLabel.textContent = "Spot saved";
      window.clearTimeout(spotT);
      spotT = window.setTimeout(() => { spotLabel.textContent = "Save spot"; }, 2200);
    }, 80);
  });

  const range = tools.querySelector("[data-fx-range]");
  range.addEventListener("input", () => {
    const orig = $(range.dataset.fxRange);
    if (!orig) return;
    orig.value = range.value;
    orig.dispatchEvent(new Event("input", { bubbles: true }));
    orig.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // Go to column: the engine's own jump form under Aa.
  const jump = tools.querySelector("[data-fx-jump]");
  jump.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = $(".reader-jump-form");
    const input = document.getElementById("reader-jump");
    const v = document.getElementById("fxJump").value.trim();
    if (!form || !input || !v) return;
    input.value = v;
    close();
    shutSheet();
    if (typeof form.requestSubmit === "function") form.requestSubmit();
  });

  function paintAll() {
    adoptSearch();
    paintLang();
    const keep = document.getElementById("rdKeep");
    bMark.hidden = !keep;
    bMark.setAttribute("aria-pressed", String(isOn(keep)));
    tools.querySelectorAll("[data-fx-click]").forEach((b) => {
      const target = $(b.dataset.fxClick);
      const row = b.closest("li") || b;
      if (b.classList.contains("fx-ri") || b.classList.contains("fx-rbig")) row.hidden = !target;
      if (b.dataset.fxOn !== undefined) b.setAttribute("aria-pressed", String(isOn($(b.dataset.fxOn))));
      if (b.hasAttribute("data-fx-label") && target) b.textContent = target.getAttribute("aria-label") || target.textContent.trim();
    });
    tools.querySelectorAll("[data-fx-show]").forEach((el) => {
      const row = el.closest("li") || el;
      if (row.hidden) return;
      row.hidden = gone($(el.dataset.fxShow));
    });
    // The Modernizer stays in Tools on every page that has one (Ian, Dec 5), not only where the engine
    // spots early modern spelling; it hides only when the page has no Modernizer at all.
    tools.querySelectorAll("[data-fx-has]").forEach((el) => { el.hidden = !$(el.dataset.fxHas); });
    tools.querySelectorAll("[data-fx-toggle]").forEach((b) => {
      b.setAttribute("aria-pressed", String(isOn($(b.dataset.fxToggle)) === (b.dataset.v === "on")));
    });
    const theme = html.dataset.theme || "light";
    tools.querySelectorAll("[data-fx-theme] button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === theme)));
    const orig = $(range.dataset.fxRange);
    if (orig) range.value = orig.value;
    const pj = document.getElementById("pgJump");
    const fj = document.getElementById("fxJump");
    if (pj && fj && document.activeElement !== fj) fj.value = pj.value;
    const label = document.getElementById("fxhGo");
    if (label && pj) label.textContent = /col/i.test((document.getElementById("reader-location") || {}).textContent || "") ? "Go to column" : "Go to page";
  }

  /* DEFAULTS (Ian, Dec 5): the Modernizer and the paragraph split start on; both stay in Tools, and a reader who
     turns one off keeps it off. The split remembers itself (fr_para_split, written only when someone toggles it);
     the Modernizer does not, so Tools records the reader's choice in fx_modernize. The Modernizer needs an account
     (feature gate tfr-modernize): it is pressed only when the gate allows it, so a signed-out reader never meets the
     account prompt on arrival. Presses go through the engines' own buttons, as every Tools control does. */
  const MODERN_KEY = "fx_modernize";
  const done = { paras: false, modern: false };
  function applyDefaults() {
    const paras = $(".fr-tb-paras");
    if (!done.paras && paras) {
      done.paras = true;
      if (read("fr_para_split") === null && !isOn(paras)) paras.click();
    }
    const modern = document.getElementById("m-modern");
    const gate = window.MOFeatureGate;
    if (!done.modern && modern && gate) {
      done.modern = true;
      if (read(MODERN_KEY) !== "0" && gate.allowed("tfr-modernize") && !isOn(modern)) modern.click();
    }
  }

  // The engine, the drawer and read-tools.js build and relabel their
  // controls over the first seconds; repaint as they settle.
  [400, 1500, 3500].forEach((ms) => window.setTimeout(() => { applyDefaults(); paintAll(); }, ms));
  const keep = document.getElementById("rdKeep");
  if (keep) new MutationObserver(paintAll).observe(keep, { attributes: true, attributeFilter: ["aria-pressed", "class"] });
  paintAll();
  window.FXTools = { el: tools, paint: paintAll };
})();
