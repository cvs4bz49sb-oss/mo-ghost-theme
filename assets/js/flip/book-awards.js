/* The Book Awards page (custom-book-awards.hbs), 2027 design: fits "Awards"
   and each category word to the column, reveals the covers, lowers the
   crown onto the Book of the Year and lets the cherub drift as the reader
   scrolls. Motion stops under prefers-reduced-motion. */
(() => {
  const page = document.querySelector(".ba");
  if (!page || !document.documentElement.classList.contains("flip-2027")) return;
  page.classList.add("ba-js");

  const fit = () => {
    page.querySelectorAll("[data-fit]").forEach((el) => {
      const box = el.closest(".ba-w2, .ba-word");
      el.style.fontSize = "100px";
      el.style.fontSize = `${(100 * box.clientWidth / el.getBoundingClientRect().width) * 0.995}px`;
    });
    const awards = page.querySelector(".ba-w2 [data-fit]");
    if (awards) page.querySelector(".ba-hero h1").style.fontSize = awards.style.fontSize;
    page.classList.add("ba-fitted");
  };
  // Fit once IM Fell has loaded; measuring the fallback face would size the words wrong.
  Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]).then(fit);
  let lastWidth = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    fit();
  });

  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("ba-in");
    io.unobserve(e.target);
  }), { rootMargin: "0px 0px -8% 0px" });
  page.querySelectorAll(".ba-rv").forEach((el) => io.observe(el));

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const items = [];
  const stage = page.querySelector(".ba-stage");
  if (stage) items.push({
    el: stage.querySelector(".ba-crown"),
    target: () => clamp((innerHeight - stage.getBoundingClientRect().top) / (innerHeight * 0.75)),
    draw: (p) => `translate3d(0,${-(1 - p) * 70}%,0) rotate(${-(1 - p) * 9}deg)`,
  });
  page.querySelectorAll("[data-drift]").forEach((el) => items.push({
    el,
    target() {
      const r = el.parentElement.getBoundingClientRect();
      return clamp((innerHeight - r.top) / (innerHeight + r.height * 0.3));
    },
    draw: (p) => `translate3d(${-(1 - p) * 40}%,${(1 - p) * 30}%,0) rotate(${(1 - p) * -10}deg)`,
  }));
  items.forEach((it) => {
    it.p = still ? 1 : it.target();
    it.el.style.transform = it.draw(it.p);
  });
  if (still || !items.length) return;

  // One rAF loop eases each piece toward its scroll position and stops when all have arrived.
  let running = false;
  const tick = () => {
    let moving = false;
    items.forEach((it) => {
      const t = it.target();
      const d = t - it.p;
      if (Math.abs(d) > 0.0008) { it.p += d * 0.12; moving = true; } else it.p = t;
      it.el.style.transform = it.draw(it.p);
    });
    running = moving;
    if (moving) requestAnimationFrame(tick);
  };
  addEventListener("scroll", () => {
    if (running) return;
    running = true;
    requestAnimationFrame(tick);
  }, { passive: true });
})();
