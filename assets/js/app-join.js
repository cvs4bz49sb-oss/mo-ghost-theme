/*
 * /membership/ on phones (partials/app-join.hbs). The plan cards in the dark
 * header choose Member or Lifetime; the header button and the bottom bar run
 * the page's existing checkout for that plan by clicking its own control in
 * the desktop pricing card, which is hidden on phones but still in the page:
 *   Member   -> #member-cta, Ghost Portal signup (membership-toggle.js sets
 *               the post-checkout flag on it)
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
  const heroCta = root.querySelector("[data-app-join-hero-cta]");

  const PLANS = {
    member: { cta: "Become a member", name: "Member", price: "$100/yr · Just 27¢/day" },
    lifetime: { cta: "Become a Lifetime Member", name: "Lifetime", price: "$995 once" },
  };
  let plan = "member";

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
    if (barPrice) barPrice.textContent = PLANS[plan].price;
    if (errorEl) errorEl.textContent = "";
  }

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

  gos.forEach((go) => {
    go.addEventListener("click", (e) => {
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
    }).observe(lifetimeError, { childList: true, characterData: true, subtree: true });
  }

  // The bottom bar shows once the header button has scrolled up out of view,
  // and steps aside for the footer so it never covers the last links.
  if (bar && heroCta && "IntersectionObserver" in window) {
    let ctaAbove = false;
    let footerIn = false;
    const update = () => { bar.hidden = !ctaAbove || footerIn; };
    new IntersectionObserver(([entry]) => {
      ctaAbove = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      update();
    }).observe(heroCta);
    const footer = document.querySelector(".site-footer");
    if (footer) {
      new IntersectionObserver(([entry]) => {
        footerIn = entry.isIntersecting;
        update();
      }).observe(footer);
    }
  }
})();
