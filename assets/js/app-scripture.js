/*
 * The Scripture reader on phones and tablets (custom-scripture-dev.hbs; Ian, 2026-11-30: "really bad" on mobile, it opened on the
 * commentary instead of the text). Under 900px commentary-pane.js draws its pane as a sheet over the text and opened it at half the
 * screen on every load. app-scripture.css keeps it shut until html.sd-sheet-open; this file sets and clears that class:
 *
 * - open: a verse the reader taps (or picks with Enter), the bar's Commentaries, a commentary read from a row;
 * - shut: the sheet's Close, the same verse tapped again, Escape, Back, a new chapter, a drag down from the peek.
 *
 * A verse shut goes through the page's own way out (sd:close-verse, scripture-dev.js), which clears the verse, the address and the
 * highlight and leaves the text where it is. It also puts the way on at the end of each chapter (the bar's arrows, named).
 * Desktop is untouched: nothing here acts at 900px and up.
 */
(function () {
  "use strict";
  const root = document.documentElement;
  const text = document.querySelector("[data-sd-text]");
  const layout = document.querySelector("[data-sd-layout]");
  const M = window.MOScriptureDev;
  if (!text || !layout || !M) return;
  const narrow = window.matchMedia("(max-width: 899px)");
  const isOpen = () => root.classList.contains("sd-sheet-open");
  const pane = () => document.querySelector(".cp-pane");
  const chosenVerse = () => text.querySelector(".bible-verse.is-active[data-v]");

  /* While the sheet is shut the pane stops following the text: it kept drawing a commentary for the verse at the reading line as the
   * reader scrolled (a fetch for each), and wrote that verse into the address, so Back and a reload opened a verse nobody chose. The
   * pane already holds still while a mouse rests on it (commentary-pane.js, pointerenter and pointerleave on the pane, S.overPane);
   * shut, it is told the pointer is there, and opened, that it has left, which also moves it to the reading line if no verse is picked. */
  const still = (p, on) => p.dispatchEvent(new PointerEvent(on ? "pointerenter" : "pointerleave", { pointerType: "mouse" }));
  new MutationObserver(() => {
    const p = pane();
    if (!p || p.dataset.sdWatched) return;
    p.dataset.sdWatched = "1";
    // a finger lifted from the sheet (the drag that shut it) is a pointerleave too, which lets the pane go: held again once it has passed
    p.addEventListener("pointerleave", (e) => {
      if (e.isTrusted && p.dataset.sdHeld) setTimeout(() => { if (p.dataset.sdHeld) still(p, true); }, 0);
    });
    if (narrow.matches && !isOpen()) { p.dataset.sdHeld = "1"; still(p, true); }
    if (narrow.matches) dress(p);
  }).observe(layout, { childList: true });

  // The pane opens at its middle stop: the verse above it, the note below. Its own grip steps half, full, peek.
  function toHalf(p) {
    const grip = p.querySelector(":scope > .cp-grip");
    for (let i = 0; grip && i < 3 && p.dataset.sheet && p.dataset.sheet !== "half"; i += 1) grip.click();
  }
  function open(opts) {
    const p = pane();
    if (!p || !narrow.matches) return;
    dress(p);
    if (!(opts && opts.keepStop)) toHalf(p);
    root.classList.add("sd-sheet-open");
    if (p.dataset.sdHeld) { delete p.dataset.sdHeld; still(p, false); }
    if (opts && opts.verse) inSight(p, opts.verse);
  }
  // A verse stays in sight above the sheet: measured against where the sheet comes to rest (its stop's own measure,
  // commentary-pane.css .cp-stop), not where it is while it slides
  function inSight(p, span) {
    const stop = p.querySelector(`:scope > .cp-stop[data-stop="${p.dataset.sheet}"]`);
    const sheetTop = window.innerHeight - (stop ? stop.offsetHeight : window.innerHeight / 2);
    const r = span.getBoundingClientRect();
    if (r.top < 0 || r.bottom > sheetTop - 8) span.scrollIntoView({ block: "start" });
  }
  function shut() {
    if (!isOpen()) return;
    root.classList.remove("sd-sheet-open");
    const p = pane();
    if (p && narrow.matches && !p.dataset.sdHeld) { p.dataset.sdHeld = "1"; still(p, true); }
    if (p && p.contains(document.activeElement)) {
      const back = chosenVerse() || document.querySelector("[data-sd-comm-toggle]");
      if (back) back.focus({ preventScroll: true });
    }
  }
  // Close: the verse goes the page's way (its panel, highlight and address with it); with none chosen the sheet just goes
  function close() {
    if (chosenVerse()) window.dispatchEvent(new Event("sd:close-verse"));
    shut();
  }

  /* THE SHEET'S OWN PARTS (Ian, 2026-11-30: "this whole TFR scripture drawer could be built so much better"). The pane is marked
   * .sd-sheet and given what a phone's reading sheet needs (app-scripture.css places and dresses all of it): a head with the verse and
   * its words and Close; one row for the commentary being read, ‹ › stepping through the pane's key commentaries and ▾ opening its
   * list (Change); "Open in the reader" after the note; a place in the sheet for the verse's Citations panel; the Verse Desk as a link
   * at the foot. Each copies or presses the pane's own control, so the pane stays the one that reads, picks and writes the address. */
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function dress(p) {
    if (p.classList.contains("sd-sheet")) return;
    p.classList.add("sd-sheet");
    const grip = p.querySelector(":scope > .cp-grip");
    const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };
    const head = el("header", "sd-sh-head", `<p class="sd-sh-ref"></p><p class="sd-sh-words"></p><button type="button" class="sd-sh-close" aria-label="Close the commentary">${X}</button>`);
    const sel = el("div", "sd-sh-sel", '<button type="button" class="sd-sh-step" data-step="-1" aria-label="Previous commentary"><span aria-hidden="true">‹</span></button>' +
      '<button type="button" class="sd-sh-pick" aria-haspopup="true" aria-expanded="false" aria-controls="cpList"><span class="sd-sh-who"></span><span class="sd-sh-what"></span><span class="sd-sh-caret" aria-hidden="true">▾</span></button>' +
      '<button type="button" class="sd-sh-step" data-step="1" aria-label="Next commentary"><span aria-hidden="true">›</span></button>');
    const read = el("p", "sd-sh-read", '<a href="">Open in the reader</a>');
    const cites = el("div", "sd-sh-cites");
    const desk = el("p", "sd-sh-desk", '<a href=""></a>');
    if (grip) grip.after(head); else p.prepend(head);
    const body = p.querySelector(":scope > .cp-body");
    // in the views' row, so it stays pinned with them and the pane brings a note into view under it (commentary-pane.js sheetTo)
    const tabs = p.querySelector(":scope > .cp-tabs");
    if (tabs) tabs.append(sel); else head.after(sel);
    if (body) body.after(read);
    p.querySelector(":scope > .cp-foot").before(cites);
    p.querySelector(":scope > .cp-foot").after(desk);

    head.querySelector(".sd-sh-close").addEventListener("click", close);
    sel.querySelector(".sd-sh-pick").addEventListener("click", () => { const b = p.querySelector(".cp-pick"); if (b) b.click(); });
    sel.addEventListener("click", (e) => {
      const b = e.target.closest(".sd-sh-step");
      if (!b) return;
      const keys = keyList(p), i = keys.findIndex((k) => k.getAttribute("aria-pressed") === "true");
      const to = keys[i < 0 ? (b.dataset.step === "1" ? 0 : keys.length - 1) : i + Number(b.dataset.step)];
      if (to) to.click();
    });
    // Citations: the verse's panel comes into the sheet before the pane brings it into view, so the page under it does not move
    p.addEventListener("click", (e) => {
      const t = e.target.closest(".cp-tabs [data-tab='s']");
      if (!t) return;
      const y = window.scrollY;
      placeCites(p, true);
      setTimeout(() => { placeCites(p); if (Math.abs(window.scrollY - y) > 2) window.scrollTo({ top: y, behavior: "instant" }); }, 0);
    }, true);
    new MutationObserver(() => paintSheet(p)).observe(p, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-pressed", "aria-expanded", "href", "aria-label", "data-tab"] });
    new MutationObserver(() => placeCites(p)).observe(text, { subtree: true, childList: true });
    paintSheet(p);

    // A drag down puts the sheet away: from the peek, or a long one from higher (the pane's own drag stops at the peek).
    if (grip) {
      let from = null;
      grip.addEventListener("pointerdown", (e) => { from = { stop: p.dataset.sheet, y: e.clientY }; }, true);
      const end = (e) => {
        const f = from; from = null;
        const dy = f ? e.clientY - f.y : 0;
        if (f && ((f.stop === "peek" && dy > 40) || (f.stop === "half" && dy > 160))) close();
      };
      grip.addEventListener("pointerup", end, true);
      grip.addEventListener("pointercancel", () => { from = null; }, true);
    }
  }
  // the pane's key commentaries in its order, each once (a set can stand in two rows)
  function keyList(p) {
    const seen = new Set();
    return [...p.querySelectorAll(".cp-keys .cp-key[data-slug]")].filter((k) => !seen.has(k.dataset.slug) && seen.add(k.dataset.slug));
  }
  const setText = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const setAttr = (e, a, v) => { if (!e) return; if (v == null) { if (e.hasAttribute(a)) e.removeAttribute(a); } else if (e.getAttribute(a) !== v) e.setAttribute(a, v); };
  function paintSheet(p) {
    // the head: "Genesis 1:1" and the verse's words
    const ref = (p.querySelector(".cp-ref") || {}).textContent || "";
    setText(p.querySelector(".sd-sh-ref"), ref);
    const v = (/:(\d+)$/.exec(ref) || [])[1];
    const span = v && text.querySelector(`.bible-verse[data-v="${v}"]`);
    setText(p.querySelector(".sd-sh-words"), span ? span.textContent.replace(/^\s*\d+\s*/, "").replace(/\s+/g, " ").trim() : "");
    // the commentary being read: its short name where it is a key ("Augustine"), else its author, then the work
    const keys = keyList(p), i = keys.findIndex((k) => k.getAttribute("aria-pressed") === "true");
    const who = i >= 0 ? keys[i].textContent.trim() : ((p.querySelector(".cp-who") || {}).textContent || "").split(" · ")[0];
    const what = ((p.querySelector(".cp-what") || {}).textContent || "").trim();
    setText(p.querySelector(".sd-sh-who"), who);
    setText(p.querySelector(".sd-sh-what"), what && who ? `· ${what}` : what);
    const pick = p.querySelector(".cp-pick");
    setAttr(p.querySelector(".sd-sh-pick"), "aria-expanded", pick ? pick.getAttribute("aria-expanded") : "false");
    setAttr(p.querySelector(".sd-sh-pick"), "aria-label", `${who ? `${who}, ` : ""}${what}. Choose another commentary`);
    const [prevK, nextK] = p.querySelectorAll(".sd-sh-step");
    // the views share the width: three or four, as the chapter has hymns or not
    const tabs = p.querySelector(":scope > .cp-tabs");
    if (tabs) { const n = String(tabs.querySelectorAll(":scope > button[data-tab]:not([hidden])").length); if (tabs.style.getPropertyValue("--sd-views") !== n) tabs.style.setProperty("--sd-views", n); }
    setAttr(prevK, "disabled", keys.length && i !== 0 ? null : "");
    setAttr(nextK, "disabled", keys.length && i !== keys.length - 1 ? null : "");
    // "Open in the reader", after the note
    const go = p.querySelector(".cp-where .cp-go a"), read = p.querySelector(".sd-sh-read");
    setAttr(read, "hidden", go ? null : "");
    if (go) setAttr(read.firstElementChild, "href", go.getAttribute("href"));
    // the Verse Desk, at the foot
    const d = p.querySelector(".cp-tabs .cp-desk"), desk = p.querySelector(".sd-sh-desk");
    setAttr(desk, "hidden", d ? null : "");
    if (d) { setAttr(desk.firstElementChild, "href", d.getAttribute("href")); setText(desk.firstElementChild, d.getAttribute("aria-label") || "Open the Verse Desk"); }
  }
  // the verse's Citations panel (scripture-dev.js sets it in the text, after the verse, on a phone) lives in the sheet on Citations
  function placeCites(p, now) {
    const panel = document.querySelector(".sd-panel"), host = p.querySelector(".sd-sh-cites");
    if (!panel || !host || !narrow.matches || panel.parentNode === host) return;
    if (now || p.dataset.tab === "s") host.appendChild(panel);
  }

  // A verse picked by the reader opens the sheet; the page's own opening of the address's verse on load, or on Back, does not.
  let picked = null;
  // held for this event only: the page answers a pick at once, as the event goes through (scripture-dev.js openVerse)
  const pick = (span) => { picked = span.dataset.v; setTimeout(() => { picked = null; }, 0); };
  text.addEventListener("click", (e) => {
    const span = e.target.closest(".bible-verse[data-v]");
    if (!span || e.target.closest(".sd-panel")) return;
    // the verse the address opened (marked, the sheet shut): a tap opens the sheet on it, where the page's own click would unmark it
    if (narrow.matches && !isOpen() && span.classList.contains("is-active")) {
      e.stopPropagation();
      open({ verse: span });
      return;
    }
    pick(span);
  }, true);
  text.addEventListener("keydown", (e) => {
    const span = (e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest(".bible-verse[data-v]");
    if (span) pick(span);
  }, true);
  // Back puts the sheet away, as Back does a sheet in an app. The entry gone back to can name a verse the pane followed the text to
  // (commentary-pane.js writes it as the reader scrolls), which the page then opens: that verse is let go too.
  window.addEventListener("popstate", () => {
    if (!isOpen()) return;
    setTimeout(close, 0);
  });
  window.addEventListener("sd:verse", (e) => {
    const v = e.detail && e.detail.v;
    const was = picked;
    picked = null;
    if (!v) { shut(); return; }
    if (!was) return;
    // the pane hears the same click after the page does: open once it has moved to the verse
    setTimeout(() => open({ verse: text.querySelector(`.bible-verse[data-v="${v}"]`) }), 0);
  });

  // Leaving Citations (the verse's panel set in the text) for another view takes that panel out of the text, and the chosen verse
  // went with the page's scroll, out of sight above it: it is brought back above the sheet.
  layout.addEventListener("click", (e) => {
    const tab = e.target.closest && e.target.closest(".cp-pane .cp-tabs [data-tab]");
    const span = tab && tab.dataset.tab !== "s" && chosenVerse();
    if (span && isOpen()) setTimeout(() => inSight(pane(), span), 0);
  });

  // The bar's Commentaries opens the pane's own list, which raises the sheet to the full screen; pressed again with no verse chosen,
  // it puts the sheet away with the list.
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-sd-comm-toggle][data-cp-list]");
    if (!b || !narrow.matches) return;
    if (b.getAttribute("aria-expanded") === "true") {
      open({ keepStop: true });
      const list = pane() && pane().querySelector(".cp-list:not([hidden])");
      if (list) list.focus({ preventScroll: true });
    } else if (!chosenVerse()) shut();
  });
  // A commentary read from a row elsewhere on the page (the Citations panel, a preview): the pane takes it if it can.
  document.addEventListener("cp:open", (e) => {
    if (e.detail && e.detail.check) return;
    setTimeout(() => { if (e.defaultPrevented) open(); }, 0);
  });
  // Escape shuts a sheet opened with no verse (with one, the page's own Escape closes the verse, which shuts it).
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen() && !chosenVerse() && !(e.target.closest && e.target.closest('[role="dialog"]'))) shut();
  });
  // Turned to a wide screen the pane is a column beside the text again; the class has no rules there.
  narrow.addEventListener("change", () => {
    const p = pane();
    if (narrow.matches && p) dress(p);
    if (narrow.matches) { if (p && !isOpen() && !p.dataset.sdHeld) { p.dataset.sdHeld = "1"; still(p, true); } return; }
    root.classList.remove("sd-sheet-open");
    if (p && p.dataset.sdHeld) { delete p.dataset.sdHeld; still(p, false); }
  });

  // ── The way on at the end of the chapter: the bar's arrows, named for where they go ──
  const prev = document.querySelector("[data-sd-prev]");
  const next = document.querySelector("[data-sd-next]");
  if (!prev || !next) return;
  const nav = document.createElement("nav");
  nav.className = "container sd-endnav";
  nav.setAttribute("aria-label", "Chapters");
  nav.innerHTML = '<button type="button" data-dir="-1"></button><button type="button" data-dir="1"></button>';
  layout.after(nav);
  const [bPrev, bNext] = nav.querySelectorAll("button");
  // the chapter one step along the book's own chain (scripture-dev.js step), from the address the page keeps current
  function along(here, d) {
    const chain = M.chainOf(here.book), at = chain.indexOf(here.book);
    let b = here.book, c = here.c + d;
    if (c < 1) { b = chain[at - 1]; if (!b) return null; c = b.chapters; }
    else if (c > b.chapters) { b = chain[at + 1]; if (!b) return null; c = 1; }
    return M.refLabel(b, c);
  }
  function paint() {
    const here = M.parseRef(new URLSearchParams(location.search).get("ref") || "");
    const ready = !!text.querySelector(".bible-verse");
    nav.hidden = !here || !ready;
    if (nav.hidden) return;
    const p = along(here, -1), n = along(here, 1);
    bPrev.hidden = !p || prev.disabled;
    bNext.hidden = !n || next.disabled;
    // written only when it changes: the pane redraws itself on every change to the page (commentary-pane.js, its MutationObserver)
    const hp = p ? `<span aria-hidden="true">\u2190</span> ${p}` : "", hn = n ? `${n} <span aria-hidden="true">\u2192</span>` : "";
    if (bPrev.innerHTML !== hp) bPrev.innerHTML = hp;
    if (bNext.innerHTML !== hn) bNext.innerHTML = hn;
  }
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-dir]");
    if (!b) return;
    (b.dataset.dir === "1" ? next : prev).click();
    // the new chapter starts at its heading, under the site's header
    text.scrollIntoView({ block: "start" });
  });
  new MutationObserver(paint).observe(text, { childList: true });
  paint();
})();
