/*
 * Lifetime checkout — click handler for the "Become a Lifetime Member"
 * button on /membership/ (and the homepage, via partials/membership-body).
 *
 * Ghost Portal doesn't support one-time payments, so lifetime goes
 * through the mo-membership worker instead. POST to
 * /api/create-lifetime-checkout → redirect to the Stripe Checkout URL
 * it returns. Stripe itself collects email, name, and shipping address
 * (for the print journal), so no local form is needed.
 *
 * If the visitor is already a signed-in Ghost member, we prefill
 * Stripe's email from data-member-email; otherwise Stripe prompts.
 */
(() => {
  const buttons = document.querySelectorAll('[data-lifetime-checkout]');
  if (!buttons.length) return;

  const apiBase = (window.MO_API_BASE || '').replace(/\/$/, '');
  if (!apiBase) {
    console.warn('lifetime-checkout: window.MO_API_BASE not set');
    return;
  }

  buttons.forEach((btn) => {
    const errorEl = document.querySelector('[data-lifetime-error]');

    // The button is disabled on click and re-enabled only in the catch,
    // because the success path navigates away to Stripe. Back-navigation
    // restores this page from bfcache with the DOM intact, so the button
    // came back permanently disabled and spinning, with no way to retry
    // short of a manual reload. That matters more now that /manage/
    // offers this as the only lifetime path and Stripe's cancel_url
    // sends people to /membership/, which makes Back the likely return.
    window.addEventListener('pageshow', (e) => {
      if (!e.persisted) return;
      btn.disabled = false;
      btn.classList.remove('is-loading');
    });

    btn.addEventListener('click', async () => {
      if (errorEl) errorEl.textContent = '';
      btn.disabled = true;
      btn.classList.add('is-loading');

      const payload = {};
      // Which page the click came from. Only /migrate/ sets this, and
      // the worker only honours the exact value "migrate" — it makes the
      // purchase count as a migration (HubSpot mo_migrated_at + the
      // migrated:complete label) so the buyer's legacy Membership still
      // gets cancelled and refunded.
      if (btn.dataset.lifetimeSource) payload.source = btn.dataset.lifetimeSource;
      // A slide-in's button links here with ?slide-in=<id> (slide-in.js),
      // and passing it on lets the worker credit the purchase to that
      // slide-in. The worker checks its shape and drops anything else.
      const slideIn = new URLSearchParams(window.location.search).get('slide-in');
      if (slideIn) payload.slide_in = slideIn;
      // Year-end tracker source from /year-end/'s link (eoy-page.js); the
      // worker keeps only the four known values.
      const eoy = new URLSearchParams(window.location.search).get('eoy');
      if (eoy) payload.eoy = eoy;
      // Ad or social post tag kept for the visit (page/ad-tag.js); the
      // worker keeps only listed pairs.
      try {
        const tag = JSON.parse(sessionStorage.getItem('mo_ad_tag') || 'null');
        if (tag && tag.c && tag.a) { payload.ad_campaign = tag.c; payload.ad_content = tag.a; }
      } catch (_) { /* storage blocked: the sale goes uncredited */ }
      const isSignedIn = !!btn.dataset.memberEmail;
      // For anonymous visitors, prefill name if we have it; Stripe
      // collects email at checkout. For signed-in members we send a
      // JWT and let the worker derive identity from payload.sub
      // instead of trusting body fields — see audit C5.
      if (!isSignedIn && btn.dataset.memberName) {
        payload.name = btn.dataset.memberName;
      }

      try {
        // For signed-in members, MOAuth.fetch attaches the JWT in its
        // closure. Anonymous visitors get a plain fetch — Stripe
        // collects their email at checkout.
        const fetcher = isSignedIn ? window.MOAuth.fetch : window.fetch.bind(window);
        const res = await fetcher(`${apiBase}/api/create-lifetime-checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || !body.url) {
          throw new Error(body.error || 'Unable to start checkout.');
        }
        // Validate the worker-supplied URL is on a known Stripe host
        // before navigating, to defang a tampered worker response.
        window.MOSafeRedirect.go(body.url);
      } catch (err) {
        // See gift.js: a blocked request rejects as a bare TypeError, and
        // "Failed to fetch" in a checkout error slot loses the sale.
        const netMsg = window.MONet && window.MONet.describe(err, 'checkout');
        if (errorEl) errorEl.textContent = netMsg || err.message || 'Something went wrong.';
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    });
  });
})();
