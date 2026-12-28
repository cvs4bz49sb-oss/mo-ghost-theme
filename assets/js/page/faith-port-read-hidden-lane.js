/*
 * The language that is switched off stays out of the accessibility tree.
 *
 * "English only" hides the source text with display:none. Pages off the
 * screen are content-visibility:auto (read.in01.css, .folio), and a browser
 * does not work out styles inside a skipped page, so there the rule has not
 * been applied: assistive technology was handed the Latin or Greek of every
 * page but the ones in view. An attribute needs no styles, so the hidden
 * cell says aria-hidden="true" as well. (The hidden attribute is no help:
 * it works through display:none too. web.dev/articles/content-visibility.)
 *
 * Which cells are hidden is asked of the stylesheet, cell by cell, and not
 * restated here: a paragraph that exists only in Latin stays on show in
 * English only, and so does one whose Latin the reader has opened.
 *
 * On a language change every mark comes off at once, before the new ones go
 * on, so text that has just been shown is never left marked. The marks go on
 * in short slices, in reading order, to keep a
 * long book from holding up the page.
 *
 * Loaded before reader-core.js, so it sees the first page drawn.
 */
(function () {
  "use strict";

  const app = document.getElementById("app");
  const reading = document.getElementById("reading");
  if (!app || !reading || !window.MutationObserver) return;

  const CELLS = ".la, .en, .stk-la, .stk-en, .hla, .hen";
  const MARK = "data-fr-lane-off";
  // A class change here can show or hide a cell inside it.
  const HOLDERS = ".row, .sp, .stkwrap, .toc, .csub";
  // The classes on #app that choose the languages. Others on it open and
  // close panels, and must not set off a pass over the whole book.
  const MODES = ["only-en", "only-la", "en-only", "source-only", "source-en"];
  const SLICE_MS = 10;

  let queue = new Set();
  let timer = 0;

  const modeOf = () => MODES.filter((c) => app.classList.contains(c)).join(" ");
  let mode = modeOf();

  function unmark(cell) {
    if (!cell.hasAttribute(MARK)) return;
    cell.removeAttribute(MARK);
    cell.removeAttribute("aria-hidden");
  }

  function check(cell) {
    if (!cell.isConnected) return;
    if (window.getComputedStyle(cell).display !== "none") { unmark(cell); return; }
    // An aria-hidden somebody else set is theirs to take off.
    if (cell.hasAttribute("aria-hidden")) return;
    cell.setAttribute(MARK, "");
    cell.setAttribute("aria-hidden", "true");
  }

  function run() {
    timer = 0;
    const until = performance.now() + SLICE_MS;
    for (const cell of queue) {
      queue.delete(cell);
      check(cell);
      if (performance.now() > until) break;
    }
    if (queue.size) timer = window.setTimeout(run, 0);
  }

  function add(root) {
    if (root.matches(CELLS)) queue.add(root);
    root.querySelectorAll(CELLS).forEach((cell) => queue.add(cell));
  }

  function start() { if (queue.size && !timer) run(); }

  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes") {
        if (!r.target.matches(HOLDERS) && !r.target.matches(CELLS)) continue;
        // Unmarked now, checked in turn: a paragraph just opened is read at once.
        unmark(r.target);
        r.target.querySelectorAll(`[${MARK}]`).forEach(unmark);
        add(r.target);
      } else {
        r.addedNodes.forEach((n) => { if (n.nodeType === 1) add(n); });
      }
    }
    start();
  }).observe(reading, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

  new MutationObserver(() => {
    const now = modeOf();
    if (now === mode) return;
    mode = now;
    reading.querySelectorAll(`[${MARK}]`).forEach(unmark);
    queue = new Set();
    add(reading);
    start();
  }).observe(app, { attributes: true, attributeFilter: ["class"] });

  add(reading);
  start();
}());
