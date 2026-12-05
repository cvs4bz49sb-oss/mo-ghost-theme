/* The 2027 membership pages (partials/flip/membership/*). Loaded defer inside
   {{#> flip/new}}, after flip/prune.js has removed the copy that is not
   showing. Does nothing unless the new design shows.

   The checkouts themselves are the live scripts, unchanged, bound to the same
   hooks in the new markup. This file adds only what the new layout needs:
     /membership/  Monthly's Portal route and the phone join bar.
     /groups/      the seat minus and plus buttons. */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const root = document.querySelector('main.fmb');
  if (!root) return;

  /* /membership/, Monthly: Portal's signup for the Membership tier's monthly
     price, opened on its hash route exactly as the live phone page does
     (assets/js/app-join.js, openMonthly). membership-toggle.js swaps the prices
     (its offer ended July 1, 2026) but leaves the button on the plain signup.
     Capture phase, so the route wins over Portal's own click handler on
     [data-portal]; that also skips membership-toggle.js's listener, so the
     post-checkout flag is set here. Annual is untouched. */
  const MONTHLY_ROUTE = '#/portal/signup/69de3ce6faa6d3000856eba0/monthly';
  const monthly = () => !!root.querySelector('.toggle-option.is-active[data-interval="monthly"]');
  document.addEventListener('click', (e) => {
    const go = e.target && e.target.closest && e.target.closest('[data-fmb-portal]');
    if (!go || !root.contains(go) || !monthly() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    try { sessionStorage.setItem('mo_checkout_pending', Date.now().toString()); } catch (_) { /* storage blocked */ }
    if (window.location.hash === MONTHLY_ROUTE) history.replaceState(null, '', window.location.pathname + window.location.search);
    window.location.hash = MONTHLY_ROUTE;
  }, true);

  /* The join bar's price line follows the toggle. */
  const barPrice = root.querySelector('[data-fmb-monthly]');
  root.querySelectorAll('.toggle-option[data-interval]').forEach((t) => t.addEventListener('click', () => {
    if (barPrice) barPrice.textContent = barPrice.getAttribute(`data-fmb-${t.getAttribute('data-interval')}`);
  }));

  /* Phones: the join bar shows once the hero has scrolled away and while the
     plans are off screen. It is display:none above 840px. */
  const bar = root.querySelector('[data-fmb-jbar]');
  const hero = root.querySelector('.fmb-top');
  const plans = root.querySelector('#plans');
  if (bar && hero && plans && 'IntersectionObserver' in window) {
    const link = bar.querySelector('a');
    let heroIn = true;
    let plansIn = false;
    const sync = () => {
      const on = !heroIn && !plansIn;
      bar.classList.toggle('show', on);
      bar.setAttribute('aria-hidden', String(!on));
      if (link) link.tabIndex = on ? 0 : -1;
    };
    new IntersectionObserver(([en]) => { heroIn = en.isIntersecting; sync(); }).observe(hero);
    new IntersectionObserver(([en]) => { plansIn = en.isIntersecting; sync(); }).observe(plans);
  }

  /* /groups/: minus and plus step #group-seats within its min and max and fire
     input, so groups.js recomputes the total as it does for typing. */
  const seats = root.querySelector('#group-seats');
  if (seats) {
    const min = Number(seats.min) || 5;
    const max = Number(seats.max) || 10;
    root.querySelectorAll('[data-fmb-seat]').forEach((b) => b.addEventListener('click', () => {
      const n = (parseInt(seats.value, 10) || min) + Number(b.getAttribute('data-fmb-seat'));
      seats.value = String(Math.min(max, Math.max(min, n)));
      seats.dispatchEvent(new Event('input', { bubbles: true }));
    }));
  }
})();
