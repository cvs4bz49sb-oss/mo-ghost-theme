/*
 * Load the whole book: every page of a long work, for continuous reading.
 *
 * A work of 400 pages or more is drawn a stretch at a time. Fifty pages come
 * first; the rest are empty boxes (.fph) until the reader scrolls near them
 * (reader-core.js, WINDOWED RENDERING). A program that reads the page aloud
 * does not always scroll as it goes, and to it the book simply stopped at
 * page 50.
 *
 * A button before the text and another after it draw the rest. They are
 * unseen until the keyboard reaches them, like "Skip to the text", and exist
 * only on a work drawn that way. Pages go in some at a time, from the one
 * being read to the end, then the ones before it, and the line being read is
 * held where it stands. For everyone else nothing changes: a phone still
 * never holds three thousand pages it was not asked for.
 *
 * The slices are few and large on purpose. Drawing a page takes about 3ms;
 * the cost is the page's other scripts, which look the whole text over after
 * every addition.
 */
(function () {
  "use strict";

  const reading = document.getElementById("reading");
  const scroller = document.getElementById("scroll");
  if (!reading || !scroller || !window.MutationObserver) return;

  const SLICE_MS = 80;
  const REST_MS = 150;
  const buttons = [];
  let status = null;
  let filling = false;

  const waiting = () => reading.querySelector(":scope > .fph");

  // The page at the top of the window, drawn or not.
  function pageInView() {
    const {top} = scroller.getBoundingClientRect();
    return [...reading.children].find((n) => n.matches(".folio, .fph") && n.getBoundingClientRect().bottom > top) || null;
  }

  // Forward from the page being read, then the pages before it.
  function order() {
    const at = pageInView();
    const after = [];
    const before = [];
    let passed = !at;
    for (const n of reading.children) {
      if (n === at) passed = true;
      if (n.matches(".fph")) (passed ? after : before).push(Number(n.dataset.i));
    }
    return after.concat(before);
  }

  function say(text) { if (status) status.textContent = text; }

  function fill() {
    if (filling || !waiting() || typeof window.__hydrateFolio !== "function") return;
    filling = true;
    const list = order();
    const total = list.length;
    let done = 0;
    let told = 0;
    buttons.forEach((b) => b.setAttribute("aria-disabled", "true"));
    say("Loading the whole book.");

    (function slice() {
      const held = pageInView();
      const stood = held ? held.getBoundingClientRect().top : 0;
      const until = performance.now() + SLICE_MS;
      while (done < total && performance.now() < until) window.__hydrateFolio(list[done++]);
      if (held && held.isConnected) {
        const moved = held.getBoundingClientRect().top - stood;
        if (moved) scroller.scrollTop += moved;
      }
      if (done < total) {
        const quarter = Math.floor((done / total) * 4);
        if (quarter > told) { told = quarter; say(`${quarter * 25}% of the book is loaded.`); }
        window.setTimeout(slice, REST_MS);
        return;
      }
      filling = false;
      // The reader drew the work afresh meanwhile: start on the new pages.
      if (waiting() && total) { fill(); return; }
      say("The whole book is loaded.");
      // Not from under a reader who is still on one.
      buttons.forEach((b) => {
        if (b !== document.activeElement) b.hidden = true;
        else b.addEventListener("blur", () => { b.hidden = true; }, { once: true });
      });
    }());
  }

  function build() {
    const make = (where) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "skiplink";
      b.textContent = "Load the whole book";
      b.addEventListener("click", fill);
      reading.insertAdjacentElement(where, b);
      buttons.push(b);
    };
    make("beforebegin");
    make("afterend");
    status = document.createElement("p");
    // Heard, not seen; fixed, so that reading it never scrolls the book.
    status.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%)";
    status.setAttribute("role", "status");
    reading.insertAdjacentElement("afterend", status);
  }

  // reader-core.js sets this once the first pages of the work are drawn.
  const seen = new MutationObserver(() => {
    if (!window.__readerBuilt) return;
    seen.disconnect();
    if (waiting()) build();
  });
  seen.observe(reading, { childList: true });
}());
