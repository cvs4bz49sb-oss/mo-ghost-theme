/* Daily Liturgy reader: ways from a reading to The Faith Received (Ian, Dec 17).
   A tap on a verse opens a small card with that verse's Verse Desk; under each open reading a line leads to its
   Chapter Desk. Desks open in a new tab, so the liturgy keeps its place and its audio. Elsewhere a tap on the words
   moves the audio (dl-follow.js); in a reading the card offers that as "Play from here". The number is the verse's
   button for a keyboard. Options > Study off takes it all away, and a tap moves the audio again.
   daily-liturgy-reader.js calls attach() each time it draws a reading. Styles: css/app-liturgy.css. */
(function () {
  "use strict";
  const page = document.querySelector("[data-dlr-page]");
  if (!page || !window.MOBibleFormat) return;

  const KEY = "mo-liturgy-study";
  const NUMBER = ".dlr-scripture-text .bible-verse sup[data-dl-verse]";
  let on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (_) { /* storage blocked: on */ }

  // "i-samuel" in the library is "1 Samuel" on the page and "1-samuel" in an address.
  function bookName(num) {
    if (num === 66) return "Revelation";
    return window.MOBibleFormat.libOf(num).split("-")
      .map((w) => ({ i: "1", ii: "2", iii: "3", of: "of" }[w] || w[0].toUpperCase() + w.slice(1)))
      .join(" ");
  }
  const label = (num, chapter, verse) => `${num === 19 ? "Psalm" : bookName(num)} ${chapter}${verse ? `:${verse}` : ""}`;

  function deskLink(text, num, chapter, verse, code) {
    const a = document.createElement("a");
    const ref = [bookName(num).toLowerCase().replace(/ /g, "-"), chapter, verse].filter(Boolean).join(".");
    a.href = `/the-faith-received/scripture/desk/?ref=${ref}${code && code !== "ESV" ? `&t=${code}` : ""}`;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = text;
    a.setAttribute("aria-label", `${text}${verse ? `, ${label(num, chapter, verse)}` : ""} (opens in a new tab)`);
    return a;
  }

  // ── The card ──────────────────────────────────────────────────
  const card = document.createElement("div");
  card.className = "dlr-verse-card";
  card.setAttribute("role", "group");
  card.hidden = true;
  page.appendChild(card);
  let openVerse = null; // { els, sup }: the verse's pieces (a line of poetry can be one each) and its number

  function verseAt(el) {
    const box = el.closest("[data-dl-book]");
    const verse = el.closest(".bible-verse[data-v]");
    if (!box || !verse) return null;
    const els = [...box.querySelectorAll(`.bible-verse[data-v="${verse.dataset.v}"]`)];
    const sup = els.map((x) => x.querySelector("sup[data-dl-verse]")).find(Boolean);
    return sup ? { els, sup } : null;
  }

  function close(refocus) {
    if (!openVerse) return;
    const { els, sup } = openVerse;
    openVerse = null;
    card.hidden = true;
    els.forEach((x) => x.classList.remove("is-studied"));
    sup.setAttribute("aria-expanded", "false");
    if (refocus) sup.focus({ preventScroll: true });
  }

  // Under the line tapped (`at`), or over it where the player bar or the window's edge is in the way.
  function place(at, sup) {
    const host = page.getBoundingClientRect();
    const reading = sup.closest(".dlr-scripture").getBoundingClientRect();
    const bar = document.querySelector(".dlr-mini:not([hidden])");
    const barTop = bar ? bar.getBoundingClientRect().top : 0;
    const floor = barTop > 0 ? Math.min(window.innerHeight, barTop) : window.innerHeight;
    const below = at.bottom + 10 + card.offsetHeight <= floor;
    const left = Math.max(reading.left + 6, Math.min(at.left - 12, reading.right - 6 - card.offsetWidth));
    card.style.left = `${left - host.left}px`;
    card.style.top = `${(below ? at.bottom + 10 : at.top - 10 - card.offsetHeight) - host.top}px`;
  }

  function open(verse, at, byKey) {
    const { els, sup } = verse;
    const { book, chapter, code } = readingOf(sup);
    const name = document.createElement("span");
    name.textContent = label(book, chapter, sup.dataset.dlVerse);
    const link = deskLink("Open Verse Desk", book, chapter, sup.dataset.dlVerse, code);
    card.replaceChildren(name, link);
    // Once the episode has played, its timed parts can be played from (dl-follow.js).
    const timed = sup.closest(".dlr-body.is-following-along [data-mo-follow]");
    if (timed) {
      const play = document.createElement("button");
      play.type = "button";
      play.textContent = "Play from here";
      play.addEventListener("click", () => {
        close();
        timed.dispatchEvent(new CustomEvent("dlr-play-from", { bubbles: true }));
      });
      card.appendChild(play);
    }
    card.setAttribute("aria-label", name.textContent);
    card.hidden = false;
    openVerse = verse;
    els.forEach((x) => x.classList.add("is-studied"));
    sup.setAttribute("aria-expanded", "true");
    place(at, sup);
    if (byKey) link.focus({ preventScroll: true });
  }

  function readingOf(sup) {
    const d = sup.closest("[data-dl-book]").dataset;
    return { book: Number(d.dlBook), chapter: Number(d.dlChapter), code: d.dlCode };
  }

  const selecting = () => {
    const sel = window.getSelection();
    return !!(sel && !sel.isCollapsed);
  };
  let wasSelecting = false;
  document.addEventListener("pointerdown", () => { wasSelecting = selecting(); }, true);

  // Ahead of the page's own handlers. A tap with the card open only puts it away. Selecting words never opens it.
  document.addEventListener("click", (e) => {
    if (openVerse) {
      if (card.contains(e.target)) {
        if (e.target.closest("a")) setTimeout(close, 0);
        return;
      }
      close();
      if (e.target.closest(".dlr-body") && !e.target.closest("a, button, input, select, summary, label")) e.stopPropagation();
      return;
    }
    const verse = on && e.target.closest(".dlr-scripture-text") && verseAt(e.target);
    if (!verse) return;
    e.stopPropagation();
    if (e.detail > 1 || wasSelecting || selecting()) return;
    // Clear of the verse's own words, unless it runs on far below the tap.
    const end = Math.max(...verse.els.map((x) => x.getBoundingClientRect().bottom));
    const bottom = end - e.clientY < 150 ? end - 4 : e.clientY + 8;
    open(verse, { left: e.clientX, top: e.clientY - 12, bottom }, e.detail === 0);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { close(true); return; }
    const sup = on && (e.key === "Enter" || e.key === " ") && e.target.closest(NUMBER);
    if (!sup) return;
    e.preventDefault();
    close();
    open(verseAt(sup), sup.getBoundingClientRect(), true);
  });
  // Phones fire resize as the address bar hides on scroll; only a change of width moves the text.
  let width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    close();
  });

  // The verse under a mouse is tinted whole, however many lines it runs to.
  let hovered = [];
  page.addEventListener("pointerover", (e) => {
    const verse = on && e.pointerType === "mouse" && e.target.closest(".dlr-scripture-text") && verseAt(e.target);
    const next = verse ? verse.els : [];
    if (next[0] === hovered[0]) return;
    hovered.forEach((x) => x.classList.remove("is-hovered"));
    next.forEach((x) => x.classList.add("is-hovered"));
    hovered = next;
  });

  // ── A reading ─────────────────────────────────────────────────
  // `boxes` are the reading's .bolls-scripture elements and `spans` the passage each one holds.
  function attach(text, boxes, spans, code) {
    if (openVerse && !openVerse.sup.isConnected) close();
    const reading = text.closest(".dlr-scripture");
    const old = reading.querySelector(".dlr-desk-links");
    if (old) old.remove();
    if (!spans) return;
    const links = document.createElement("div");
    links.className = "dlr-desk-links";
    const seen = new Set();
    boxes.forEach((box, i) => {
      const { book, chapter } = spans[i];
      Object.assign(box.dataset, { dlBook: book, dlChapter: chapter, dlCode: code });
      box.querySelectorAll(".bible-verse > sup:first-child").forEach((sup) => { sup.dataset.dlVerse = sup.textContent.trim(); });
      if (seen.has(chapter)) return;
      seen.add(chapter);
      links.appendChild(deskLink(`${label(book, chapter)} in the Chapter Desk`, book, chapter, 0, code));
    });
    reading.appendChild(links);
    paintNumbers(reading);
  }

  // ── The switch (Options) ──────────────────────────────────────
  function paintNumbers(root) {
    root.querySelectorAll("sup[data-dl-verse]").forEach((sup) => {
      if (!on) { ["role", "tabindex", "aria-label", "aria-expanded"].forEach((a) => sup.removeAttribute(a)); return; }
      const { book, chapter } = readingOf(sup);
      sup.setAttribute("role", "button");
      sup.setAttribute("tabindex", "0");
      sup.setAttribute("aria-label", `Study ${label(book, chapter, sup.dataset.dlVerse)}`);
      sup.setAttribute("aria-expanded", "false");
    });
  }
  const row = page.querySelector("[data-dlr-study-row]");
  function paint() {
    page.classList.toggle("is-study-off", !on);
    row.querySelectorAll("[data-dlr-study]").forEach((b) => {
      const mine = (b.getAttribute("data-dlr-study") === "on") === on;
      b.classList.toggle("is-active", mine);
      b.setAttribute("aria-pressed", String(mine));
    });
    paintNumbers(page);
  }
  row.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dlr-study]");
    if (!b) return;
    close();
    on = b.getAttribute("data-dlr-study") === "on";
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (_) { /* this page only */ }
    paint();
  });
  paint();

  window.MODailyStudy = { attach };
})();
