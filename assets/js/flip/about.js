/*
 * About page, 2027 design (partials/flip/about.hbs). Ported from the approved
 * mockup's script (MOCA website/previews/mo-pages-2026-12/about/build.mjs).
 * - The namesake: "Mere Christianity" and "Orthodoxy" come together as the
 *   section scrolls, then a plank draws under the name. With reduced motion
 *   the finished state shows at once.
 * - The family bands stack on wide screens. A band taller than the window
 *   sticks by its foot: about.css reads its height from --ab-h.
 * - --ab-mast is the menu's height, which sizes the full-window bands.
 */
(function () {
  const root = document.documentElement;
  const page = document.querySelector(".ab");
  if (!page || !root.classList.contains("flip-2027")) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(max-width: 560px)");
  const head = document.querySelector(".site-header");
  const bands = page.querySelectorAll(".ab-fam");
  const track = page.querySelector(".ab-name-track");
  const titles = page.querySelector(".ab-titles");
  const row1 = page.querySelector(".ab-row1");
  const row2 = page.querySelector(".ab-row2");
  const orth = page.querySelector(".w-orth");

  function measure() {
    if (head) page.style.setProperty("--ab-mast", `${head.offsetHeight}px`);
    bands.forEach((b) => b.style.setProperty("--ab-h", `${b.offsetHeight}px`));
  }

  // Fit "Mere Christianity" to the width, then record how far the second
  // row travels and how wide the plank under "Mere Orthodoxy" runs.
  function fit() {
    titles.style.removeProperty("--fs");
    const avail = titles.parentElement.clientWidth;
    const w = row1.scrollWidth;
    if (w > avail) titles.style.setProperty("--fs", `${parseFloat(getComputedStyle(row1).fontSize) * avail / w * 0.98}px`);
    titles.style.setProperty("--rowd", `${row1.offsetTop - row2.offsetTop}px`);
    titles.style.setProperty("--mw", `${orth.offsetLeft + orth.offsetWidth}px`);
  }

  // Phones: the section stays one screen tall and the merge plays on a clock
  // once it is on screen, instead of running on scroll (Ian, Dec 10).
  let played = false;
  function set(p) {
    titles.style.setProperty("--p", Math.min(1, p / 0.8).toFixed(3));
    titles.style.setProperty("--q", Math.min(1, Math.max(0, (p - 0.8) / 0.2)).toFixed(3));
  }
  function play() {
    const start = performance.now() + 700;
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 3000));
      set(ease(t));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function onScroll() {
    if (reduce) return set(1);
    if (phone.matches) {
      if (played) return;
      set(0);
      if (track.getBoundingClientRect().top < window.innerHeight * 0.55) { played = true; play(); }
      return;
    }
    const r = track.getBoundingClientRect();
    const stage = track.firstElementChild.offsetHeight;
    set(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - stage) * 1.25)));
  }

  function all() { measure(); fit(); onScroll(); }

  all();
  window.addEventListener("resize", all);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("load", all);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(all);
})();
