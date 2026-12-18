/*
 * Folding phones (iPhone Duo first, then the Android ones of the same size).
 *
 * Names the shape of the screen on <html> before the first paint, so
 * css/duo.css can fit the menus to it and js/duo.js knows when there is room
 * for a second page:
 *   duo-wide   open, landscape      duo-cover  closed, portrait
 *   duo-tall   open, portrait       duo-slim   closed, landscape
 *   duo-fold   open and half folded (a book or a small laptop)
 *   duo-side   a tablet held sideways (1100 by 600 and up): a reference opens beside the page
 *
 * The sizes are tight on purpose. Safari on the Duo gives a page 951 by about
 * 600 open and 382 by about 600 closed; an iPhone Pro Max turned sideways is
 * shorter, and a mouse never matches. An iPad window can be any size, so an
 * Apple screen at least as wide as the smallest iPad's (744) is left alone.
 * Safari 27 keeps device-posture behind a flag, so duo-fold is Android only today.
 */
(function () {
  const root = document.documentElement;
  const SHAPES = {
    "duo-wide": ["(orientation: landscape) and (min-width: 800px) and (max-width: 1000px) and (min-height: 540px) and (max-height: 780px)"],
    "duo-tall": [
      "(min-width: 640px) and (max-width: 720px) and (min-height: 700px) and (max-height: 920px)",
      "(min-width: 640px) and (max-width: 720px) and (min-height: 700px) and (max-height: 960px) and (display-mode: standalone)",
    ],
    "duo-cover": ["(min-width: 376px) and (max-width: 400px) and (min-height: 540px) and (max-height: 640px)"],
    "duo-slim": ["(min-width: 560px) and (max-width: 620px) and (min-height: 340px) and (max-height: 420px)"],
    "duo-fold": ["(min-width: 640px) and (max-width: 1000px) and (min-height: 540px) and (device-posture: folded)"],
  };
  const ipad = /iPad|Macintosh/.test(navigator.userAgent) && Math.min(window.screen.width, window.screen.height) >= 740;
  // js/duo.js names the two frames it opens. frameElement is null when another site does the framing.
  if (window.frameElement && /^mo-duo-[ab]$/.test(window.name)) {
    root.classList.add("duo-pane", window.name.slice(3));
    // The left frame is this page again, already counted. Plausible and Ghost both skip a window with this set.
    if (window.name === "mo-duo-a") window.__nightmare = true;
    // A half of a sideways tablet is narrower than the tablet: it takes the tablet's shape, never one of its own size.
    if (window.parent.document.documentElement.classList.contains("duo-side")) { root.classList.add("duo-side"); return; }
  }
  // A tablet held sideways (most iPads and Android tablets, a large window on one) has room for a reference beside the page.
  // The widest phone turned sideways is 956px and an open Duo 951, so neither reaches it.
  const side = window.matchMedia("(pointer: coarse) and (orientation: landscape) and (min-width: 1100px) and (min-height: 600px)");
  const setSide = () => root.classList.toggle("duo-side", side.matches);
  setSide();
  side.addEventListener("change", () => { setSide(); window.dispatchEvent(new CustomEvent("mo:duo", { detail: "side" })); });
  if (ipad) return;
  Object.keys(SHAPES).forEach((name) => {
    const mq = window.matchMedia(SHAPES[name].map((q) => `(pointer: coarse) and ${q}`).join(", "));
    const set = () => root.classList.toggle(name, mq.matches);
    set();
    mq.addEventListener("change", () => { set(); window.dispatchEvent(new Event("mo:duo")); });
  });
})();
