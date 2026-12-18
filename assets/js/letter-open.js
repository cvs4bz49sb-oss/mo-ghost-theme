/*
 * The sealed envelope on /letter/ and the redeem page (css/letter.css). Opening it, or Skip, shows the letter.
 * window.MOLetterOpen(sealed, letter, onOpen): the two sections, and what to do once the letter shows.
 */
(function () {
  "use strict";
  window.MOLetterOpen = function (sealed, letter, onOpen) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer = null, done = false;
    function show() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sealed.hidden = true;
      letter.hidden = false;
      const first = letter.querySelector("h1, h2");
      if (first) { first.setAttribute("tabindex", "-1"); first.focus({ preventScroll: true }); }
      if (onOpen) onOpen();
    }
    sealed.querySelector("[data-lt-open]").addEventListener("click", () => {
      if (still) return show();
      sealed.querySelector("[data-lt-wrap]").classList.add("lt-opening");
      timer = setTimeout(show, 1350);
    });
    sealed.querySelector("[data-lt-skip]").addEventListener("click", show);
    return show;
  };
})();
