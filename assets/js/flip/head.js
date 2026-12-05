/* The 2027 flip: nothing may sit above the site menu (Ian, Dec 5).
   Publishes the menu's bottom edge as --flip-head so sticky flip elements
   stop below it. The menu is fixed and can slide away on scroll, so the
   value follows it. Loaded only inside {{#> flip/new}}. */
(function () {
  const root = document.documentElement;
  const head = document.querySelector('.site-header');
  if (!head) return;
  let queued = false;
  function measure() {
    queued = false;
    const bottom = Math.max(0, Math.round(head.getBoundingClientRect().bottom));
    root.style.setProperty('--flip-head', `${bottom}px`);
  }
  function queue() {
    if (!queued) { queued = true; requestAnimationFrame(measure); }
  }
  measure();
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  // The menu slides in and out on scroll: measure again when the slide ends.
  head.addEventListener('transitionend', queue);
  if ('ResizeObserver' in window) new ResizeObserver(queue).observe(head);
})();
