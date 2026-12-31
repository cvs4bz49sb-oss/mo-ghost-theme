// /instagram/ (custom-instagram.hbs): show each post once its time has
// passed, newest first, and lift the newest live post into the featured
// card. The grid markup is written by mo-admin (mo-workers admin/lib/instagram-links.js).
(function () {
  const grid = document.querySelector("[data-ig-feed]");
  const featured = document.querySelector("[data-ig-featured]");
  if (!grid || !featured) return;

  const now = Date.now();
  const items = Array.from(grid.querySelectorAll(".ig-item"));
  items.sort((a, b) => Date.parse(b.dataset.at) - Date.parse(a.dataset.at));

  const live = [];
  items.forEach((item) => {
    const at = Date.parse(item.dataset.at);
    const isLive = !isNaN(at) && at <= now;
    item.hidden = !isLive;
    grid.appendChild(item);
    if (isLive) live.push(item);
  });

  const empty = document.querySelector("[data-ig-empty]");
  if (!live.length) {
    if (empty) empty.hidden = false;
    return;
  }

  const latest = live[0];
  const img = latest.querySelector("img");
  const set = (sel, fn) => {
    const el = featured.querySelector(sel);
    if (el) fn(el);
  };
  set("[data-ig-f-link]", (el) => {
    window.MOSafeHref.set(el, latest.href, "#");
    el.setAttribute("aria-label", latest.dataset.title || "");
  });
  set("[data-ig-f-img]", (el) => {
    el.src = img ? window.MOSafeHref.sanitize(img.dataset.full || img.src) : "";
    el.alt = img ? img.alt : "";
  });
  set("[data-ig-f-kind]", (el) => { el.textContent = latest.dataset.kind || ""; });
  set("[data-ig-f-title]", (el) => { el.textContent = latest.dataset.title || ""; });
  set("[data-ig-f-cta]", (el) => {
    window.MOSafeHref.set(el, latest.href, "#");
    el.textContent = latest.dataset.cta || "Open";
  });
  latest.hidden = true;
  featured.hidden = false;

  const label = document.querySelector("[data-ig-grid-label]");
  if (label && live.length === 1) label.hidden = true;

  // Three rows sit above the membership button; the rest follow it, ten rows at a
  // time behind "Show more".
  const ABOVE = 3 * 3;
  const STEP = 10 * 3;
  const rest = live.slice(1 + ABOVE);
  const restWrap = document.querySelector("[data-ig-rest]");
  const restGrid = document.querySelector("[data-ig-rest-grid]");
  const more = document.querySelector("[data-ig-more]");
  if (!rest.length || !restWrap || !restGrid || !more) return;

  let shown = 0;
  const reveal = () => {
    const next = rest.slice(shown, shown + STEP);
    next.forEach((item) => { item.hidden = false; });
    shown += next.length;
    more.hidden = shown >= rest.length;
    return next[0];
  };
  rest.forEach((item) => {
    item.hidden = true;
    restGrid.appendChild(item);
  });
  reveal();
  restWrap.hidden = false;
  more.addEventListener("click", () => {
    const first = reveal();
    if (first) first.focus();
  });
})();
