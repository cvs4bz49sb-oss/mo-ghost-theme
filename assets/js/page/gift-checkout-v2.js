/*
 * /give/ year-end gift checkout (custom-gift.hbs, 2026-11-13).
 *
 * Sends the same request Portal's gift picker sends to Ghost's members
 * API (apps/portal/src/utils/api.js, checkoutGift), with the hidden
 * "Gift Membership" tier from data-gift-tier. Ghost prices the gift from
 * that tier, opens Stripe Checkout, and handles delivery and redemption.
 *
 * Ghost's rules (services/gifts/gift-service.ts):
 *   - deliveryMethod "email" needs recipientEmail and buyerName; the note
 *     is at most 250 characters and deliveryDate is YYYY-MM-DD.
 *   - deliveryMethod "link" must send no recipient fields at all.
 *   - a signed-out buyer must send customerEmail.
 */
(function () {
  // The 20%-off gift sale ends at data-sale-ends, the same instant mo-gift's
  // scheduled job raises the Gift Membership tier to full price. From then
  // on every [data-full] element shows its full-price text and the
  // struck-through prices go, so no page quotes a price Ghost no longer
  // charges. Runs on /give/ and on the year-end page, form or not.
  const saleEl = document.querySelector("[data-sale-ends]");
  const saleEnds = saleEl ? Date.parse(saleEl.getAttribute("data-sale-ends") || "") : NaN;
  if (isFinite(saleEnds) && Date.now() >= saleEnds) {
    document.querySelectorAll("[data-full]").forEach((el) => { el.textContent = el.getAttribute("data-full"); });
    document.querySelectorAll("[data-sale-only]").forEach((el) => { el.hidden = true; });
  }

  const form = document.querySelector("[data-gift-checkout]");
  if (!form) return;

  const tierId = () => form.getAttribute("data-gift-tier");
  // Set by contributor-gift.js for a contributor who has redeemed: the checkout then comes from mo-membership, the only
  // place that can open the $75 contributor tier, and Ghost is never asked from here.
  const contributorGift = () => form.hasAttribute("data-contributor-gift");

  // Paid-ad tracking (2026-11-30). An ad links here with ?utm_campaign= and
  // ?utm_content=. The tag is kept for this tab, counted at mo-admin
  // POST /ads/track (land once per tab, start on submit), and carried into
  // Stripe in cancelUrl, which mo-membership's webhook reads. The workers'
  // _shared/ad-campaign.js lists the tags that count; any other is ignored
  // there, so this only checks the shape.
  const AD_KEY = "mo_ad_tag";
  const AD_SLUG = /^[a-z0-9-]{1,40}$/;
  function readAdTag() {
    const q = new URLSearchParams(window.location.search);
    const c = String(q.get("utm_campaign") || "").toLowerCase();
    const a = String(q.get("utm_content") || "").toLowerCase();
    if (AD_SLUG.test(c) && AD_SLUG.test(a)) return { c, a, fromUrl: true };
    try {
      const kept = JSON.parse(sessionStorage.getItem(AD_KEY) || "null");
      if (kept && AD_SLUG.test(kept.c) && AD_SLUG.test(kept.a)) return { c: kept.c, a: kept.a, fromUrl: false, landed: !!kept.landed };
    } catch (_) { /* storage blocked: the URL is all there is */ }
    return null;
  }
  function sendAd(e, tag) {
    const base = ((document.body && document.body.getAttribute("data-admin-worker-url")) || "").replace(/\/+$/, "");
    if (!base || !tag) return;
    const url = `${base}/ads/track`;
    const body = JSON.stringify({ e, c: tag.c, a: tag.a });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "text/plain;charset=UTF-8" }))) return;
    } catch (_) { /* fall through to fetch */ }
    try {
      fetch(url, { method: "POST", body, keepalive: true, mode: "cors", credentials: "omit", headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(() => {});
    } catch (_) { /* telemetry only */ }
  }
  const adTag = readAdTag();
  if (adTag && adTag.fromUrl) {
    let landed = false;
    try {
      const kept = JSON.parse(sessionStorage.getItem(AD_KEY) || "null");
      landed = !!(kept && kept.c === adTag.c && kept.a === adTag.a && kept.landed);
      sessionStorage.setItem(AD_KEY, JSON.stringify({ c: adTag.c, a: adTag.a, landed: true }));
    } catch (_) { /* counted every load when storage is blocked */ }
    if (!landed) sendAd("land", adTag);
  }

  const emailFields = form.querySelector("[data-gift-email-fields]");
  const buyerEmailField = form.querySelector("[data-gift-buyer-email]");
  const errorEl = form.querySelector("[data-gift-error]");
  const submit = form.querySelector('button[type="submit"]');
  const dateInput = form.querySelector("[data-gift-date]");
  const signedInEmail = document.body.getAttribute("data-member-email") || "";

  if (signedInEmail && buyerEmailField) buyerEmailField.hidden = true;

  function isoDate(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (dateInput) {
    const today = new Date();
    const last = new Date();
    last.setDate(today.getDate() + 365);
    dateInput.min = isoDate(today);
    dateInput.max = isoDate(last);
    dateInput.value = isoDate(today);
  }

  function method() {
    const checked = form.querySelector('input[name="deliveryMethod"]:checked');
    return checked ? checked.value : "email";
  }
  function syncMethod() {
    if (emailFields) emailFields.hidden = method() !== "email";
  }
  form.addEventListener("change", (e) => {
    if (e.target && e.target.name === "deliveryMethod") syncMethod();
  });
  syncMethod();

  function fail(message, field) {
    errorEl.textContent = "";
    errorEl.textContent = message;
    if (field) {
      const el = form.elements[field];
      if (el && el.setAttribute) {
        el.setAttribute("aria-invalid", "true");
        el.focus();
      }
    }
    submit.disabled = false;
    submit.textContent = "Continue to payment";
  }

  function value(name) {
    const el = form.elements[name];
    return el ? String(el.value || "").trim() : "";
  }

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // The button is disabled on submit and the success path leaves for
  // Stripe. Back restores this page from the back-forward cache with the
  // button still disabled and reading "Opening checkout…", so a buyer who
  // came back to change something could not continue. Same fix as
  // lifetime-checkout.js.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    submit.disabled = false;
    submit.textContent = "Continue to payment";
  });

  async function identity() {
    try {
      const r = await fetch("/members/api/session/", { credentials: "same-origin" });
      if (r.status !== 200) return null;
      const token = (await r.text()).trim();
      return token || null;
    } catch (e) {
      return null;
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute("aria-invalid"));

    // Year-end tracker: the source /year-end/ put on the link here
    // (eoy-page.js). Ghost keeps none of our metadata on a gift, so it rides
    // in cancelUrl, which Stripe echoes to mo-membership's webhook.
    const eoyRaw = String(new URLSearchParams(window.location.search).get("eoy") || "").toLowerCase();
    const eoySource = ["bar-a", "bar-b", "menu", "dash", "email", "page"].indexOf(eoyRaw) === -1 ? "" : eoyRaw;

    const delivery = method();
    const duration = Number(value("duration")) || 12;
    const buyerName = value("buyerName");
    const customerEmail = signedInEmail ? "" : value("customerEmail");

    const body = {
      identity: null,
      metadata: { requestSrc: contributorGift() ? "contributor-gift" : "year-end-gift" },
      type: "gift",
      tierId: tierId(),
      duration,
      deliveryMethod: delivery,
      cancelUrl: "",
    };
    const back = new URLSearchParams();
    if (contributorGift()) back.set("contributor", "");
    if (eoySource) back.set("eoy", eoySource);
    if (adTag) {
      back.set("utm_campaign", adTag.c);
      back.set("utm_content", adTag.a);
    }
    const backQuery = back.toString();
    body.cancelUrl = `${window.location.origin}/give/${backQuery ? `?${backQuery}` : ""}#gift-form`;

    const problems = [];
    if (delivery === "email") {
      const recipientEmail = value("recipientEmail");
      if (!EMAIL.test(recipientEmail)) problems.push(["recipientEmail", "their email address"]);
      if (!buyerName) problems.push(["buyerName", "your name"]);
      body.recipientEmail = recipientEmail;
      const recipientName = value("recipientName");
      const personalMessage = value("personalMessage");
      const deliveryDate = value("deliveryDate");
      if (recipientName) body.recipientName = recipientName;
      if (personalMessage) body.personalMessage = personalMessage.slice(0, 250);
      // Today's date is left out: Ghost then sends it now, and an evening
      // buyer's local "today" can already be tomorrow or yesterday in UTC.
      if (deliveryDate && dateInput && deliveryDate !== dateInput.min) body.deliveryDate = deliveryDate;
      body.buyerName = buyerName;
    } else if (buyerName) {
      body.buyerName = buyerName;
    }
    if (!signedInEmail && !EMAIL.test(customerEmail)) problems.push(["customerEmail", "your email address"]);

    if (problems.length) {
      problems.forEach(([name]) => {
        const el = form.elements[name];
        if (el && el.setAttribute) el.setAttribute("aria-invalid", "true");
      });
      const list = problems.map((p) => p[1]);
      const joined = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
      return fail(`Please add ${joined}.`, problems[0][0]);
    }
    // A buyer who types their own address as the recipient gets the gift
    // themselves and has to write in to move it (contact form, 2026-12-09).
    const buyerEmail = (signedInEmail || customerEmail).toLowerCase();
    if (delivery === "email" && buyerEmail && body.recipientEmail.toLowerCase() === buyerEmail) {
      return fail("That is your own email address. Enter the email of the person receiving the gift, or choose a link you can pass on yourself.", "recipientEmail");
    }
    if (customerEmail) body.customerEmail = customerEmail;

    submit.disabled = true;
    submit.textContent = "Opening checkout…";
    if (adTag && !adTag.started) { adTag.started = true; sendAd("start", adTag); }

    const contributor = contributorGift();
    if (!contributor) {
      body.identity = await identity();
      if (!body.identity && signedInEmail) body.customerEmail = signedInEmail;
    }

    try {
      const r = contributor
        ? await window.MOAuth.fetch(`${window.MO_API_BASE}/api/contributor/gift`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        : await fetch("/members/api/create-stripe-checkout-session/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(body),
        });
      let json = {};
      try { json = await r.json(); } catch (err) { json = {}; }
      if (!r.ok || !json.url) {
        return fail((contributor && json.error) || "We couldn't open the checkout. Please try again, or email ian@mereorthodoxy.com.");
      }
      if (window.MOForms) window.MOForms.done(form);
      window.MOSafeRedirect.go(json.url);
    } catch (err) {
      fail("We couldn't open the checkout. Please try again, or email ian@mereorthodoxy.com.");
    }
  });
})();
