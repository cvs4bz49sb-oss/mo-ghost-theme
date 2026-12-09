/* Article page, 2027 design (flip): mark the first prose paragraph for the drop cap in css/flip/article.css.
   Skips short opening lines such as a book review's citations. Does nothing unless html.flip-2027 is on
   (STAFF-SWITCH.md rule 3). */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const body = document.querySelector('.article-content');
  if (!body) return;
  const first = [...body.children].find((el) => el.tagName === 'P' && el.textContent.trim().length > 160 && /^[A-Za-z]/.test(el.textContent.trim()));
  if (first) first.classList.add('ah-first');
})();

/* Staff Old/New switch: tuck it while scrolling down, show it on scroll up and near the top. */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const toggle = document.querySelector('[data-flip-toggle]');
  if (!toggle) return;
  let last = window.scrollY;
  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      if (y < 160 || y < last - 6) toggle.classList.remove('is-tucked');
      else if (y > last + 6) toggle.classList.add('is-tucked');
      last = y;
      queued = false;
    });
  }, { passive: true });
})();
