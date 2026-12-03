/*
 * Lifetime gift checkout (/give/lifetime/).
 *
 * Everything from one month to a year now runs on Ghost's native gift
 * subscriptions via Portal on /give/. This is the last caller of
 * /api/create-gift-checkout and it always sends tier "lifetime", which
 * the hidden input in custom-gift-lifetime.hbs supplies.
 */
(() => {
  const form = document.getElementById('gift-form');
  const submit = document.getElementById('gift-submit');
  const errorEl = document.getElementById('gift-error');
  if (!form || !submit) return;

  /*
   * Bound the "Deliver on" picker to today..today+1yr.
   *
   * Built from LOCAL date parts on purpose. A Handlebars literal would
   * be baked into Ghost's page cache and go stale overnight, and
   * toISOString() is UTC, which would refuse a same-day gift for a US
   * visitor any time after 6pm local.
   *
   * This is a usability guard, not a security control: the worker
   * takes this value over a public JSON POST and does a lexicographic
   * comparison on it, so the real validation is server-side in
   * mo-membership's lib/gift.js.
   */
  const localISO = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const deliverAt = form.querySelector('[data-gift-deliver-at]');
  if (deliverAt) {
    const today = new Date();
    const horizon = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
    deliverAt.min = localISO(today);
    deliverAt.max = localISO(horizon);
  }

  /*
   * Paid-ad tag (2026-12-03). The gift ads land on /give/, where
   * page/gift-checkout-v2.js keeps the tag in sessionStorage. A visitor who
   * goes on to the Lifetime card brings it here; it is sent with the
   * checkout so mo-membership can count the sale and tag the buyer. The
   * workers' _shared/ad-campaign.js lists the tags that count, so this only
   * checks the shape.
   */
  const AD_KEY = 'mo_ad_tag';
  const AD_SLUG = /^[a-z0-9-]{1,40}$/;
  const readAdTag = () => {
    const q = new URLSearchParams(window.location.search);
    const c = String(q.get('utm_campaign') || '').toLowerCase();
    const a = String(q.get('utm_content') || '').toLowerCase();
    if (AD_SLUG.test(c) && AD_SLUG.test(a)) return { c, a };
    try {
      const kept = JSON.parse(sessionStorage.getItem(AD_KEY) || 'null');
      if (kept && AD_SLUG.test(kept.c) && AD_SLUG.test(kept.a)) return { c: kept.c, a: kept.a };
    } catch (_) { /* storage blocked: no tag */ }
    return null;
  };
  // "start" for the ad funnel in MOOS, once a page, as on /give/.
  let adStarted = false;
  const sendAdStart = (tag) => {
    const base = ((document.body && document.body.getAttribute('data-admin-worker-url')) || '').replace(/\/+$/, '');
    if (!base || !tag || adStarted) return;
    adStarted = true;
    const url = `${base}/ads/track`;
    const body = JSON.stringify({ e: 'start', c: tag.c, a: tag.a });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return;
    } catch (_) { /* fall through to fetch */ }
    try {
      fetch(url, { method: 'POST', body, keepalive: true, mode: 'cors', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' } }).catch(() => {});
    } catch (_) { /* telemetry only */ }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.textContent = '';

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = Object.fromEntries(new FormData(form).entries());
    const adTag = readAdTag();
    if (adTag) {
      data.ad_campaign = adTag.c;
      data.ad_content = adTag.a;
      sendAdStart(adTag);
    }

    submit.classList.add('is-loading');
    submit.disabled = true;

    try {
      const response = await fetch(`${window.MO_API_BASE}/api/create-gift-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || 'Unable to start checkout.');
      }
      if (body.url) {
        // Validate the worker-supplied URL is on a known Stripe host
        // before navigating, to defang a tampered worker response.
        if (window.MOForms) window.MOForms.done(form);
        window.MOSafeRedirect.go(body.url);
        return;
      }
      errorEl.textContent = body.message || 'Checkout is not yet enabled. Stripe wiring is pending.';
    } catch (err) {
      // A request that never left the browser (an ad blocker catching
      // the workers.dev host) rejects as a bare TypeError whose message
      // is "Failed to fetch". Printed raw that reads as a broken site
      // and loses the sale. MONet returns "" for anything else, so a
      // real worker error still shows its own text.
      const netMsg = window.MONet && window.MONet.describe(err, 'checkout');
      errorEl.textContent = netMsg || err.message || 'Something went wrong. Please try again.';
    } finally {
      submit.classList.remove('is-loading');
      submit.disabled = false;
    }
  });
})();
