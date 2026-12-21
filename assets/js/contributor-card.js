/*
 * The contributor membership, in two places:
 *   /contributor-membership/#<code>   a letter from Mere Orthodoxy; Redeem is in it (page-contributor-membership.hbs)
 *   /dashboard/                       their card, only once they have (partials/flip/dashboard-new.hbs)
 * On the dashboard a contributor who hasn't redeemed sees the offer and a Redeem button (no code: their account's
 * email is on our record), and once redeemed it names their membership "Contributor member" while the rate is on.
 * Their gift link is shared as a letter (/letter/#<slug>, js/page/letter.js); they write one to a person on
 * /write-a-letter/. Giving a year at $75 happens on /give/?contributor (js/page/contributor-gift.js).
 * mo-membership decides everything: the code says which contributor, the member token which account.
 */
(function () {
  "use strict";

  const card = document.querySelector("[data-contributor-card]");
  const signedIn = Boolean(document.body.getAttribute("data-member-email"));
  const onPage = card && card.hasAttribute("data-contributor-page");
  if (!card || !window.MO_API_BASE || (!onPage && !signedIn)) return;

  const part = (name) => card.querySelector(`[data-contributor-${name}]`);
  const hide = (name, hidden) => { const el = part(name); if (el) el.hidden = hidden; };
  // Read once: signing in through Portal replaces the hash.
  const code = onPage ? location.hash.slice(1) : "";
  const RETRY = "That didn't work. Try again in a minute.";
  const RATES = {
    join: "$75 a year, 25% off, for as long as you stay a member.",
    apply: "You get 25% off annual membership every year. Press the button and it starts with your next renewal. Nothing is charged today.",
    switch: "You pay monthly now. Switch to annual membership at $75 a year, 25% off. You pay today, less what's left of this month.",
    hubspot: "Move your membership to $75 a year, 25% off. Your year starts today. We'll end your old billing and refund the unused part of your last payment.",
    substack: "Move your membership here at $75 a year, 25% off. Your year starts today. Then end your Substack subscription so you aren't charged twice.",
    signin: "You already have a membership. Sign in with the address our email came to.",
    paid: "Paid. Your contributor rate is being set up.",
    active: "Your contributor rate is on: 25% off annual membership, every year.",
    covered: "Your membership is already free. If that ends, come back here to join for $75 a year.",
    other: "We need to set up the contributor rate on your membership by hand. Write to member@mereorthodoxy.com and we'll do it.",
  };

  const paidYear = new URLSearchParams(location.search).get("contributor") === "year";
  const YEAR = { switch: "Switch to $75 a year", hubspot: "Move to $75 a year", substack: "Move to $75 a year" };

  async function call(path, sent) {
    const init = sent && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent) };
    const send = signedIn && window.MOAuth ? window.MOAuth.fetch : fetch;
    const res = await send(`${window.MO_API_BASE}/api/contributor/${path}`, init);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || RETRY);
    return body;
  }

  function showRate(rate) {
    // Back from Stripe before the webhook has landed, the year is paid: say so rather than offer it again.
    if (paidYear && rate !== "active") rate = "paid";
    part("rate").textContent = RATES[rate] || RATES.other;
    part("join").hidden = rate !== "join";
    hide("own", rate !== "join");
    part("apply").hidden = rate !== "apply";
    const year = part("year");
    year.hidden = !YEAR[rate];
    year.dataset.rate = rate;
    if (YEAR[rate]) year.textContent = YEAR[rate];
    delete year.dataset.armed;
    const ledger = !onPage && document.querySelector("[data-contributor-ledger]");
    if (ledger && rate === "active") ledger.textContent = "Contributor member";
  }

  function show(me) {
    showRate(me.rate);
    if (me.join_link) {
      part("join").href = me.join_link;
      if (part("own-link")) part("own-link").value = me.join_link;
    }
    part("link").value = me.letter_link || me.gift_link;
    if (part("see")) part("see").href = me.letter_link;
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
  // Switching charges the card at once, so the first press only says so.
  part("year").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (button.textContent === YEAR.switch && !button.dataset.armed) {
      button.dataset.armed = "1";
      button.textContent = "Pay today and switch";
      return;
    }
    button.disabled = true;
    try {
      const answer = await call("year", code ? { code } : {});
      if (answer.url) return window.MOSafeRedirect.go(answer.url);
      showRate(answer.rate);
    } catch (err) {
      part("rate").textContent = err instanceof TypeError ? RETRY : err.message;
      delete button.dataset.armed;
      if (YEAR[button.dataset.rate]) button.textContent = YEAR[button.dataset.rate];
    }
    button.disabled = false;
  });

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

  // The redeem page: an envelope from Mere Orthodoxy, the letter with Redeem, then their page.
  const status = (text) => { part("status-text").textContent = text; };

  function essays(slug) {
    fetch(`${window.MO_API_BASE}/api/letter?from=${encodeURIComponent(slug)}`).then((res) => res.ok && res.json()).then((d) => {
      if (!d || !d.essays.length) return;
      part("essays").replaceChildren(...d.essays.map((e) => {
        const a = document.createElement("a");
        a.className = "lt-piece"; a.href = e.url;
        if (e.image) {
          const frame = document.createElement("div"); frame.className = "lt-frame";
          const img = document.createElement("img"); img.src = e.image; img.alt = ""; img.loading = "lazy";
          frame.append(img); a.append(frame);
        }
        const title = document.createElement("strong"); title.textContent = e.title; a.append(title);
        return a;
      }));
      part("essays-section").hidden = false;
    }).catch(() => {});
  }

  function showPage(me) {
    part("status").hidden = true;
    card.querySelector("[data-lt-sealed]").hidden = true;
    card.querySelector("[data-lt-letter]").hidden = true;
    part("redeemed").hidden = false;
    show(me);
    if (me.slug) essays(me.slug);
  }

  press("redeem", "message", async () => {
    showPage(await call("redeem", { code }));
    window.scrollTo(0, 0);
    const heading = part("redeemed").querySelector("h1");
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  });

  if (!code) status("Open this page from the link in your email.");
  else call("invite", { code }).then((me) => {
    if (me.redeemed) return showPage(me);
    part("name").textContent = me.name;
    part("dear").textContent = `Dear ${me.name.split(" ")[0]},`;
    part("status").hidden = true;
    card.querySelector("[data-lt-sealed]").hidden = false;
    window.MOLetterOpen(card.querySelector("[data-lt-sealed]"), card.querySelector("[data-lt-letter]"));
  }).catch((err) => status(err instanceof TypeError ? RETRY : err.message));
})();
