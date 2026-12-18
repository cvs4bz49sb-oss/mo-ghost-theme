/*
 * The contributor membership, in two places that share their markup:
 *   /contributor-membership/#<code>   a contributor redeems it (page-contributor-membership.hbs)
 *   /dashboard/                       their card, only once they have (partials/flip/dashboard-new.hbs)
 * On the dashboard a contributor who hasn't redeemed sees the offer and a Redeem button (no code: their account's
 * email is on our record), and once redeemed it names their membership "Contributor member" while the rate is on.
 * Giving a year at $75 happens on /give/?contributor (js/page/contributor-gift.js).
 * mo-membership decides everything: the code says which contributor, the member token which account.
 */
(function () {
  "use strict";

  const card = document.querySelector("[data-contributor-card]");
  const signedIn = Boolean(document.body.getAttribute("data-member-email"));
  const onPage = card && card.hasAttribute("data-contributor-page");
  if (!card || !window.MO_API_BASE || (!onPage && !signedIn)) return;

  const part = (name) => card.querySelector(`[data-contributor-${name}]`);
  // Read once: signing in through Portal replaces the hash.
  const code = onPage ? location.hash.slice(1) : "";
  const RETRY = "That didn't work. Try again in a minute.";
  const RATES = {
    join: "You get 25% off annual membership: $75 a year instead of $100.",
    apply: "You get 25% off annual membership every year. Press the button and it starts with your next renewal. Nothing is charged today.",
    monthly: "You pay monthly now, and the contributor rate is for annual membership. Switch to annual first, then come back here.",
    active: "Your contributor rate is on: 25% off annual membership, every year.",
    covered: "Your membership is already free. If that ends, come back here to join for $75 a year.",
    other: "We need to set up the contributor rate on your membership by hand. Write to member@mereorthodoxy.com and we'll do it.",
  };

  async function call(path, sent) {
    const init = sent && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent) };
    const send = signedIn && window.MOAuth ? window.MOAuth.fetch : fetch;
    const res = await send(`${window.MO_API_BASE}/api/contributor/${path}`, init);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || RETRY);
    return body;
  }

  function showRate(rate) {
    part("rate").textContent = RATES[rate];
    part("join").hidden = rate !== "join";
    part("own").hidden = rate !== "join";
    part("apply").hidden = rate !== "apply";
    const ledger = !onPage && document.querySelector("[data-contributor-ledger]");
    if (ledger && rate === "active") ledger.textContent = "Contributor member";
  }

  function show(me) {
    showRate(me.rate);
    if (me.join_link) {
      part("join").href = me.join_link;
      part("own-link").value = me.join_link;
    }
    part("link").value = me.gift_link;
    // Signed out on the redeem page, /give/ can't tell who they are.
    part("give").hidden = !me.give || !signedIn;
    const joined = !me.gifts ? "" : me.gifts === 1 ? "One person has joined through your link." : `${me.gifts} people have joined through your link.`;
    const given = !me.gifts_bought ? "" : me.gifts_bought === 1 ? "You have given one membership." : `You have given ${me.gifts_bought} memberships.`;
    part("gifts").textContent = [joined, given].filter(Boolean).join(" ");
    part("gifts").hidden = !part("gifts").textContent;
  }

  // A button that waits for its answer, and gives the reason in `where` if there isn't one.
  function press(name, where, act) {
    part(name).addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await act();
      } catch (err) {
        part(where).textContent = err instanceof TypeError ? RETRY : err.message;
        part(where).hidden = false;
      }
      button.disabled = false;
    });
  }

  press("apply", "rate", async () => showRate((await call("rate", code ? { code } : {})).rate));

  card.querySelectorAll("[data-contributor-copy]").forEach((button) => button.addEventListener("click", async () => {
    const field = part(button.getAttribute("data-contributor-copy"));
    field.select();
    await navigator.clipboard.writeText(field.value);
    button.textContent = "Copied";
    setTimeout(() => { button.textContent = "Copy"; }, 1500);
  }));

  if (!onPage) {
    const redeemed = (me) => {
      part("offer").hidden = true;
      part("redeemed").hidden = false;
      show(me);
    };
    // Their account's email is on our record, so no code: the offer waits here until they press Redeem.
    press("redeem", "message", async () => redeemed(await call("redeem", {})));
    call("me").then((me) => {
      if (!me.contributor) return;
      if (me.redeemed) redeemed(me);
      else part("offer").hidden = false;
      card.hidden = false;
    }).catch((err) => console.error("contributor card", err));
    return;
  }

  function showPage(me) {
    part("message").hidden = true;
    part("offer").hidden = me.redeemed;
    part("redeemed").hidden = !me.redeemed;
    part("name").textContent = me.name;
    if (me.redeemed) show(me);
  }
  press("redeem", "message", async () => showPage(await call("redeem", { code })));

  if (!code) part("message").textContent = "Open this page from the link in your email.";
  else call("invite", { code }).then(showPage).catch((err) => { part("message").textContent = err instanceof TypeError ? RETRY : err.message; });
})();
