/*
 * /membership/ on phones (partials/app-join.hbs). The plan cards in the dark
 * header choose Member or Lifetime; the header button and the bottom bar run
 * the page's existing checkout for that plan by clicking its own control in
 * the desktop pricing card, which is hidden on phones but still in the page:
 *   Member, Annual  -> #member-cta, Ghost Portal signup (membership-toggle.js
 *                      sets the post-checkout flag on it)
 *   Member, Monthly -> Portal's signup for the Membership tier's monthly price
 *                      (the Monthly button's data-app-join-portal hash route)
 *   Lifetime -> [data-lifetime-checkout], lifetime-checkout.js, which asks the
 *               mo-membership worker for a Stripe Checkout URL
 * Lifetime's loading state and error live on that hidden card, so they are
 * mirrored onto the header button and the header's error line.
 */
(() => {
  const root = document.querySelector("[data-app-join]");
  if (!root) return;

  const plans = Array.from(root.querySelectorAll("[data-app-join-plan]"));
  const gos = Array.from(root.querySelectorAll("[data-app-join-go]"));
  const labels = root.querySelectorAll("[data-app-join-label]");
  const errorEl = root.querySelector("[data-app-join-error]");
  const bar = root.querySelector("[data-app-join-bar]");
  const barName = root.querySelector("[data-app-join-bar-name]");
  const barPrice = root.querySelector("[data-app-join-bar-price]");

  const intervals = Array.from(root.querySelectorAll("[data-app-join-interval]"));
  const memberPrice = root.querySelector('[data-app-join-plan="member"] .jp-p');
  const memberDay = root.querySelector('[data-app-join-plan="member"] .jp-s');

  const PLANS = {
    member: { cta: "Become a member", name: "Member" },
    lifetime: { cta: "Become a Lifetime Member", name: "Lifetime", price: "$995 once" },
  };
  let plan = "member";
  let interval = "annual";

  function barPriceText() {
    if (plan !== "member" || !memberPrice || !memberDay) return PLANS[plan].price || "";
    return `${memberPrice.textContent} \u00b7 ${memberDay.textContent}`;
  }

  function select(next, focus) {
    if (!PLANS[next]) return;
    plan = next;
    plans.forEach((opt) => {
      const on = opt.dataset.appJoinPlan === plan;
      opt.setAttribute("aria-checked", on ? "true" : "false");
      opt.tabIndex = on ? 0 : -1;
      if (on && focus) opt.focus();
    });
    labels.forEach((el) => { el.textContent = PLANS[plan].cta; });
    if (barName) barName.textContent = PLANS[plan].name;
    if (barPrice) barPrice.textContent = barPriceText();
    if (errorEl) errorEl.textContent = "";
  }

  // Annual | Monthly changes the Member card's price, and keeps the desktop
  // pricing toggle (membership-toggle.js, hidden here) on the same interval.
  function chooseInterval(next, focus) {
    interval = next;
    intervals.forEach((opt) => {
      const on = opt.dataset.appJoinInterval === interval;
      opt.setAttribute("aria-checked", on ? "true" : "false");
      opt.tabIndex = on ? 0 : -1;
      if (on && focus) opt.focus();
    });
    [memberPrice, memberDay].forEach((el) => {
      if (el && el.dataset[interval]) el.textContent = el.dataset[interval];
    });
    const desk = document.querySelector(`.toggle-option[data-interval="${interval}"]`);
    if (desk && !desk.classList.contains("is-active")) desk.click();
    // A billing interval is a Member choice.
    select("member", false);
  }

  intervals.forEach((opt, i) => {
    opt.addEventListener("click", () => chooseInterval(opt.dataset.appJoinInterval, false));
    opt.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      chooseInterval(intervals[(i + step + intervals.length) % intervals.length].dataset.appJoinInterval, true);
    });
  });

  plans.forEach((opt, i) => {
    opt.addEventListener("click", () => select(opt.dataset.appJoinPlan, false));
    // Arrow keys move the choice, as in any radio group.
    opt.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = plans[(i + step + plans.length) % plans.length];
      select(next.dataset.appJoinPlan, true);
    });
  });

  function checkoutControl() {
    return plan === "lifetime"
      ? document.querySelector("[data-lifetime-checkout]")
      : document.getElementById("member-cta");
  }

  // Monthly: Portal opens on its hash route for the tier's monthly price.
  // The post-checkout flag is the one #member-cta sets (membership-toggle.js).
  function openMonthly() {
    const monthly = intervals.find((opt) => opt.dataset.appJoinInterval === "monthly");
    const route = monthly && monthly.dataset.appJoinPortal;
    if (!route) return false;
    try { sessionStorage.setItem("mo_checkout_pending", Date.now().toString()); } catch (_) { /* storage blocked */ }
    // Portal opens on hashchange, so clear an earlier visit first (without a jump).
    if (window.location.hash === route) history.replaceState(null, "", window.location.pathname + window.location.search);
    window.location.hash = route;
    return true;
  }

  gos.forEach((go) => {
    go.addEventListener("click", (e) => {
      if (plan === "member" && interval === "monthly" && openMonthly()) {
        e.preventDefault();
        return;
      }
      const control = checkoutControl();
      // No pricing card in the page: let the link open Portal signup itself.
      if (!control) return;
      e.preventDefault();
      if (control.disabled) return;
      control.click();
    });
  });

  const lifetimeBtn = document.querySelector("[data-lifetime-checkout]");
  if (lifetimeBtn) {
    new MutationObserver(() => {
      const busy = lifetimeBtn.disabled || lifetimeBtn.classList.contains("is-loading");
      gos.forEach((go) => {
        if (busy) {
          go.setAttribute("aria-disabled", "true");
          go.setAttribute("aria-busy", "true");
        } else {
          go.removeAttribute("aria-disabled");
          go.removeAttribute("aria-busy");
        }
      });
    }).observe(lifetimeBtn, { attributes: true, attributeFilter: ["disabled", "class"] });
  }
  const lifetimeError = document.querySelector("[data-lifetime-error]");
  if (lifetimeError && errorEl) {
    new MutationObserver(() => {
      errorEl.textContent = lifetimeError.textContent;
      // Started from the bottom bar, the header is out of view: bring the
      // message to the reader.
      const r = errorEl.getBoundingClientRect();
      if (errorEl.textContent && (r.top < 0 || r.bottom > window.innerHeight)) {
        errorEl.scrollIntoView({ block: "center" });
      }
    }).observe(lifetimeError, { childList: true, characterData: true, subtree: true });
  }

  // The bottom bar: fixed on the tab bar, so it never moves with scrolling.
  // It slides in once the header's button has scrolled away and out again
  // when the end of the Join section comes up. Two IntersectionObservers set
  // one class; app-join.css animates transform and opacity only.
  const heroCta = root.querySelector(".join-hero .jh-cta");
  const body = root.querySelector(".join-body");
  if (bar) {
    bar.hidden = false;
    if (!("IntersectionObserver" in window) || !heroCta || !body) {
      bar.classList.add("is-shown");
    } else {
      const end = document.createElement("div");
      end.setAttribute("aria-hidden", "true");
      body.appendChild(end);
      let past = false;
      let atEnd = false;
      const set = () => bar.classList.toggle("is-shown", past && !atEnd);
      new IntersectionObserver(([entry]) => {
        past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        set();
      }).observe(heroCta);
      // The bottom margin covers the bar and the tab bar, so the bar leaves
      // before it would sit over the last row.
      new IntersectionObserver(([entry]) => {
        atEnd = entry.isIntersecting || entry.boundingClientRect.top < 0;
        set();
      }, { rootMargin: "0px 0px -140px 0px" }).observe(end);
    }
  }
})();
