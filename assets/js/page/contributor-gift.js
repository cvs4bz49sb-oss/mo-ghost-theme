/*
 * /give/?contributor: a contributor gives a year at their rate, $75 (2026-12-18).
 * Contract: MOCA website/moos/CONTRIBUTORS.md.
 *
 * Ghost refuses Offers on gifts, so the rate is a hidden tier, "Contributor Gift
 * Membership", kept archived. Only mo-membership opens it, for a signed-in
 * contributor who has redeemed (POST /api/contributor/gift). For them (GET
 * /api/contributor/me says give) this shows $75, leaves one year as the only
 * length, and marks the form so gift-checkout-v2.js sends it to mo-membership.
 * Anyone else sees /give/ as it is.
 */
(function () {
  "use strict";
  if (!new URLSearchParams(location.search).has("contributor")) return;
  const form = document.querySelector("[data-gift-checkout]");
  if (!form || !window.MO_API_BASE || !window.MOAuth) return;
  const errorEl = form.querySelector("[data-gift-error]");
  const submit = form.querySelector('button[type="submit"]');

  if (!document.body.getAttribute("data-member-email")) {
    errorEl.textContent = "To give a membership at your contributor rate, sign in first.";
    return;
  }

  // Held until we know which price applies, so nobody pays the wrong one.
  submit.disabled = true;
  window.MOAuth.fetch(`${window.MO_API_BASE}/api/contributor/me`)
    .then((res) => (res.ok ? res.json() : {}))
    .then((me) => {
      if (!me.contributor || !me.redeemed || !me.give) return;
      form.setAttribute("data-contributor-gift", "");
      document.querySelectorAll('[data-full="$100"]').forEach((el) => {
        el.setAttribute("data-full", "$75");
        el.textContent = "$75";
      });
      document.querySelectorAll("[data-sale-only]").forEach((el) => { el.hidden = true; });
      const six = form.querySelector('input[name="duration"][value="6"]');
      if (six) six.closest("label").hidden = true;
      const year = form.querySelector('input[name="duration"][value="12"]');
      if (year) year.checked = true;
      document.querySelectorAll("[data-contributor-gift-note]").forEach((el) => { el.hidden = false; });
    })
    .catch((err) => console.error("contributor gift", err))
    .finally(() => { submit.disabled = false; });
})();
