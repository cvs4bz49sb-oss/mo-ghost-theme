/* Article page, 2027 design (flip): mark the first prose paragraph for the drop cap in css/flip/article.css.
   Skips short opening lines such as a book review's citations. Does nothing unless html.flip-2027 is on
   (STAFF-SWITCH.md rule 3). */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const body = document.querySelector('.article-content');
  if (!body) return;
  const first = [...body.children].find((el) => el.tagName === 'P' && !el.querySelector('br, .verse-line') && el.textContent.trim().length > 160 && /^[A-Za-z]/.test(el.textContent.trim()));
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

/* Byline initials: authors without a photo get a terra circle with their initials (first and last name,
   skipping suffixes). Without this script the CSS shows the first letter of the name. */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const skip = /^(jr|sr|ii|iii|iv)\.?$/i;
  document.querySelectorAll('[data-ah-ini]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/).filter((w) => !skip.test(w) && /[A-Za-z]/.test(w));
    if (!words.length) return;
    const ini = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
    el.textContent = ini;
    el.classList.add('is-set');
  });
})();
