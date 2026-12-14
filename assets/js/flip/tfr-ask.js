/*
 * Ask, 2027 layout (FLIP-PREP 3.9; Ian, Dec 5): the plate above, the workspace
 * in the page beside a right-hand column, and Take it further after an answer.
 *
 * The engine (port/ask-workspace.js) builds its workspace once, as
 * section#fra-workspace on <body>. It finds its nodes with
 * panel.querySelector and handles clicks by delegation on that section, so
 * everything stays INSIDE the section and is MOVED, never copied:
 *   - the section into [data-fx-ask-ws], in the page (tfr-ask.css takes it
 *     out of its fixed, full-window layout and lays it out as a grid);
 *   - the plate in as its first child and the right-hand column as its last;
 *   - the composer (.fra-composer, with its mode, scope and Send) into the
 *     plate while no conversation is open, and back to its own place once one
 *     is.
 * An h2, "Start with a question", stands in for the engine's welcome h1, which
 * is hidden, so the page shows one h1 (the plate's).
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-ask-workspace.hbs.
 * Does nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  const html = document.documentElement;
  if (!html.classList.contains("flip-2027")) return;
  const slot = document.querySelector("[data-fx-ask-ws]");
  const plate = document.querySelector(".fx-ask-plate");
  const composeSlot = document.querySelector("[data-fx-ask-compose]");
  const side = document.querySelector(".fx-ask-side");
  if (!slot || !plate || !composeSlot || !side) return;

  let ws = null;
  let composer = null;
  let home = null;

  function adopt() {
    ws = document.getElementById("fra-workspace");
    if (!ws) return false;
    if (ws.parentElement !== slot) {
      slot.appendChild(ws);
      // The engine opened as a dialog over the page and marked the rest of <body> inert, <main> included, which now
      // holds the panel, so nothing could be clicked. Ask it to lay itself out again: ask-workspace.js treats a panel
      // outside <body> as part of the page and lifts the inert marks it set.
      window.dispatchEvent(new Event("fr-ask-relayout"));
    }
    if (plate.parentElement !== ws) ws.insertBefore(plate, ws.firstChild);
    if (side.parentElement !== ws) ws.appendChild(side);
    html.classList.add("fx-ask-in-page");
    composer = ws.querySelector(".fra-composer");
    if (composer && !home) home = { parent: composer.parentElement, next: composer.nextSibling };
    // The engine writes its own welcome h1 (renderSuggestions sets its text,
    // so it must stay in the DOM). tfr-ask.css hides it; this h2 shows.
    const h1 = ws.querySelector(".fra-welcome h1");
    if (h1 && !ws.querySelector(".fx-ask-start")) {
      const h2 = document.createElement("h2");
      h2.className = "fx-ask-start";
      h2.textContent = "Start with a question";
      h1.before(h2);
    }
    sync();
    // Watch only the engine's own state (the welcome, the thread, the usage
    // line): the plate and the right-hand column are inside the section too,
    // and this script's own changes there must not wake it again.
    const mo = new MutationObserver(sync);
    const welcome = ws.querySelector("#fra-welcome");
    const thread = ws.querySelector("#fra-thread");
    const usage = ws.querySelector("#fra-usage");
    if (welcome) mo.observe(welcome, { attributes: true, attributeFilter: ["hidden"] });
    if (thread) mo.observe(thread, { childList: true, subtree: true });
    if (usage) mo.observe(usage, { childList: true, subtree: true, characterData: true, attributes: true });
    return true;
  }

  // One state: a conversation is open (the welcome is hidden) or it is not.
  let busy = false;
  function sync() {
    if (busy || !ws) return;
    busy = true;
    const welcome = ws.querySelector("#fra-welcome");
    const active = !!welcome && welcome.hidden;
    html.classList.toggle("fx-ask-active", active);
    if (composer && home) {
      if (!active && composer.parentElement !== composeSlot) composeSlot.appendChild(composer);
      if (active && composer.parentElement !== home.parent) {
        home.parent.insertBefore(composer, home.next && home.next.parentElement === home.parent ? home.next : null);
      }
    }
    const again = document.querySelector("[data-fx-ask-again]");
    if (again) again.hidden = !active;
    paintUsage();
    paintMore(active);
    busy = false;
  }

  function paintUsage() {
    const src = ws.querySelector("#fra-usage-text");
    const out = side.querySelector("[data-fx-ask-usage]");
    if (!out) return;
    const t = src ? src.textContent.trim() : "";
    out.textContent = t;
    out.hidden = !t;
  }

  // Take it further: built from the last answered turn's own sources.
  function list(el, items) {
    el.replaceChildren(...items.map((it) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = it.href;
      a.textContent = it.label;
      li.appendChild(a);
      if (it.note) {
        const n = document.createElement("span");
        n.textContent = it.note;
        li.appendChild(n);
      }
      return li;
    }));
  }
  function paintMore(active) {
    const box = side.querySelector("[data-fx-ask-more]");
    const empty = side.querySelector(".fx-ask-empty");
    if (!box || !empty) return;
    const turns = ws.querySelectorAll("#fra-thread .fra-turn");
    const turn = turns.length ? turns[turns.length - 1] : null;
    const sources = turn ? Array.from(turn.querySelectorAll("a.fra-source")) : [];
    empty.hidden = active;
    box.hidden = !active || !turn;
    if (box.hidden) return;

    const q = turn.querySelector(".fra-question");
    const search = box.querySelector("[data-fx-ask-search]");
    if (search) {
      const u = new URL("/the-faith-received/search/", window.location.origin);
      u.searchParams.set("m", "full");
      if (q) u.searchParams.set("q", q.textContent.trim().slice(0, 300));
      search.href = u.pathname + u.search;
    }

    const works = [];
    const seenWork = new Set();
    const authors = [];
    const seenAuthor = new Set();
    sources.forEach((a) => {
      const name = a.querySelector(".fra-source-name");
      const who = a.querySelector(".fra-source-author");
      const title = name ? name.textContent.trim() : "";
      const author = who ? who.textContent.trim() : "";
      if (title && !seenWork.has(title) && works.length < 5) {
        seenWork.add(title);
        works.push({ href: a.getAttribute("href"), label: title, note: author });
      }
      if (author && !seenAuthor.has(author) && authors.length < 6) {
        seenAuthor.add(author);
        authors.push({ href: `/the-faith-received/author/?a=${encodeURIComponent(author)}`, label: author });
      }
    });
    const w = box.querySelector("[data-fx-ask-works]");
    const au = box.querySelector("[data-fx-ask-authors]");
    list(box.querySelector("[data-fx-ask-works-list]"), works);
    list(box.querySelector("[data-fx-ask-authors-list]"), authors);
    w.hidden = !works.length;
    au.hidden = !authors.length;
  }

  // New question: the engine's own New conversation.
  const fresh = document.querySelector("[data-fx-ask-new]");
  if (fresh) {
    fresh.addEventListener("click", () => {
      const b = document.getElementById("fra-new");
      if (b) b.click();
    });
  }

  // Get your key: the engine's own Connect an AI agent.
  const connect = side.querySelector("[data-fx-ask-connect]");
  if (connect) {
    connect.addEventListener("click", () => {
      const b = document.getElementById("fra-connect");
      if (b) b.click();
    });
  }

  if (!adopt()) {
    const mo = new MutationObserver(() => { if (adopt()) mo.disconnect(); });
    mo.observe(document.body, { childList: true });
  }
})();
