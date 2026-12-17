/* Daily Liturgy reader: ways from a reading to The Faith Received (Ian, Dec 17).
   A verse number opens a small card with that verse's Verse Desk; under each open reading a line leads to its
   Chapter Desk. Desks open in a new tab, so the liturgy keeps its place and its audio. The words themselves stay
   as they are: a tap on them moves the audio (dl-follow.js). Options > Study off takes both away.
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
  let openAt = null;

  function close(refocus) {
    if (!openAt) return;
    const was = openAt;
    openAt = null;
    card.hidden = true;
    was.setAttribute("aria-expanded", "false");
    if (refocus) was.focus({ preventScroll: true });
  }

  // Under the number, or over it where the player bar or the window's edge is in the way.
  function place(sup) {
    const at = sup.getBoundingClientRect(), host = page.getBoundingClientRect();
    const reading = sup.closest(".dlr-scripture").getBoundingClientRect();
    const bar = document.querySelector(".dlr-mini:not([hidden])");
    const barTop = bar ? bar.getBoundingClientRect().top : window.innerHeight;
    const floor = Math.min(window.innerHeight, barTop > 0 ? barTop : window.innerHeight);
    const below = at.bottom + 10 + card.offsetHeight <= floor;
    const left = Math.max(reading.left + 6, Math.min(at.left - 12, reading.right - 6 - card.offsetWidth));
    card.style.left = `${left - host.left}px`;
    card.style.top = `${(below ? at.bottom + 10 : at.top - 10 - card.offsetHeight) - host.top}px`;
  }

  function open(sup) {
    close();
    const { book, chapter, code } = readingOf(sup);
    const name = document.createElement("span");
    name.textContent = label(book, chapter, sup.dataset.dlVerse);
    const link = deskLink("Open Verse Desk", book, chapter, sup.dataset.dlVerse, code);
    card.replaceChildren(name, link);
    card.setAttribute("aria-label", name.textContent);
    card.hidden = false;
    openAt = sup;
    sup.setAttribute("aria-expanded", "true");
    place(sup);
    link.focus({ preventScroll: true });
  }

  function readingOf(sup) {
    const d = sup.closest("[data-dl-book]").dataset;
    return { book: Number(d.dlBook), chapter: Number(d.dlChapter), code: d.dlCode };
  }

  // Ahead of the page's own handlers: the tap that puts the card away does nothing else, so it cannot move the audio.
  document.addEventListener("click", (e) => {
    const sup = on && e.target.closest(NUMBER);
    if (sup) {
      e.preventDefault();
      e.stopPropagation();
      if (sup === openAt) close(); else open(sup);
      return;
    }
    if (!openAt) return;
    if (card.contains(e.target)) {
      if (e.target.closest("a")) setTimeout(close, 0);
      return;
    }
    close();
    if (e.target.closest(".dlr-body") && !e.target.closest("a, button, input, select, summary, label")) e.stopPropagation();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { close(true); return; }
    const sup = on && (e.key === "Enter" || e.key === " ") && e.target.closest(NUMBER);
    if (sup) { e.preventDefault(); open(sup); }
  });
  window.addEventListener("resize", () => close());

  // ── A reading ─────────────────────────────────────────────────
  // `boxes` are the reading's .bolls-scripture elements and `spans` the passage each one holds.
  function attach(text, boxes, spans, code) {
    if (openAt && !openAt.isConnected) close();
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
