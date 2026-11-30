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
      // Started from the bottom bar, the header is out of view: bring the
      // message to the reader.
      const r = errorEl.getBoundingClientRect();
      if (errorEl.textContent && (r.top < 0 || r.bottom > window.innerHeight)) {
        errorEl.scrollIntoView({ block: "center" });
      }
    }).observe(lifetimeError, { childList: true, characterData: true, subtree: true });
  }

  // The bottom bar, as in the mockup: it appears once the dark header has
  // scrolled up to within 40px of the top of the page area (below the site
  // header while that shows). It is the join section's last child and rides on
  // the tab bar until the section's end comes up, then stays there. The
  // mockup does this with position: sticky, which the site's scrolling body
  // (html and body both overflow-x: hidden) does not allow, so the pinning is
  // done here with a transform.
  const hero = root.querySelector(".join-hero");
  const siteHeader = document.querySelector(".site-header");
  const tabbar = document.querySelector(".app-tabbar");
  if (bar && hero) {
    let queued = false;
    const update = () => {
      queued = false;
      const top = siteHeader ? Math.max(0, siteHeader.getBoundingClientRect().bottom) : 0;
      bar.hidden = hero.getBoundingClientRect().bottom >= top + 40;
      if (bar.hidden) return;
      const floor = tabbar && getComputedStyle(tabbar).display !== "none" ? tabbar.getBoundingClientRect().top : window.innerHeight;
      const lift = Math.min(0, floor - root.getBoundingClientRect().bottom);
      bar.style.transform = lift ? `translateY(${lift}px)` : "";
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }
})();
