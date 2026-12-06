/*
 * The Journal (/journal/), 2027 design (partials/flip/journal.hbs). From the approved mockup's script.
 * Every band fills the window under the menu and, from 900px, the bands stack as you scroll, like "What we make"
 * on About. --head is the menu's height, which sizes the bands; --bh is each band's own height, so a band taller
 * than the window sticks by its foot (journal.css).
 */
(function () {
  const page = document.querySelector(".jx");
  if (!page || !document.documentElement.classList.contains("flip-2027")) return;
  const head = document.querySelector(".site-header");
  const bands = page.querySelectorAll(":scope > section, :scope > .jx-dip");
  function measure() {
    if (head) page.style.setProperty("--head", `${head.offsetHeight}px`);
    bands.forEach((b) => b.style.setProperty("--bh", `${b.offsetHeight}px`));
  }
  measure();
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();
