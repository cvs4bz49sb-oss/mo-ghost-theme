/*
 * Inline subscribe flow.
 *
 * Any element with [data-inline-signup] becomes a self-contained
 * Subscribe form. Click on [data-signup-submit] within it posts
 * directly to Ghost's /members/api/send-magic-link/ endpoint, then
 * swaps the form for an inline success message. No Portal modal
 * flash, no redirect — the magic link the subscriber receives carries
 * a `redirect` param back to the current page so they land where they
 * left off once they confirm.
 *
 * Expected markup:
 *   <div data-inline-signup>
 *     <input data-signup-first>
 *     <input data-signup-last>
 *     <input data-signup-email required>
 *     {{> "digest-toggle" id="…"}}  <!-- Mere O Digest forms only -->
 *     <button data-signup-submit>Subscribe</button>
 *     <p data-signup-status></p>    <!-- optional -->
 *   </div>
 *
 * Event delegation so dynamically-injected forms (e.g. the post gate
 * card) work without init.
 *
 * REGISTRATION MODE (/forum/)
 * A form that also carries
 *
 *   data-register-endpoint="…"  the mo-forms worker base URL
 *   <div data-turnstile-wrap>   slot for the bot check
 *   data-zoom-webinar="WN_…"    OPTIONAL, set by events.js off the post
 *   data-zoom-url="…"           OPTIONAL, the public Zoom registration page
 *
 * posts the person to mo-forms /forum-register before doing the same
 * Ghost subscribe as every other form. That call always records them in
 * D1; if the event post carries a Zoom link it also books the webinar
 * seat and comes back with a join link.
 *
 * Order matters: the button says Register, so being recorded is what
 * must succeed, and a Ghost failure afterwards is logged rather than
 * shown. If the registration call fails the form surfaces the error,
 * plus a link to Zoom's own page when there is one, so an outage never
 * leaves someone with no way to sign up.
 */
(function () {
  const MAGIC_URL = "/members/api/send-magic-link/";
  const REGISTER_PATH = "/forum-register";
  const CAPACITY_PATH = "/forum-capacity";

  /*
   * Query params that carry a bearer-ish secret and must never be
   * recorded. `mo_gift` is a signed gift-link token; the rest are
   * single-use credentials that show up on the pages this script
   * runs on. Ghost stores urlHistory on the member record and echoes
   * `redirect` into the plaintext magic-link email, so anything left
   * here outlives the page view.
   */
  const TOKEN_PARAMS = ["mo_gift", "gift", "token", "session_id", "uuid", "key"];

  function scrubTokens(href) {
    try {
      const u = new URL(href, window.location.origin);
      for (const name of TOKEN_PARAMS) u.searchParams.delete(name);
      return u;
    } catch (_) {
      return null;
    }
  }

  // Mirrors what Portal records: where the visitor is, where they came
  // from, and any campaign tagging on the URL. Ghost reads UTM parameters
  // off the path, so the query string is kept intact.
  function signupHistory() {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = document.referrer || "";
      let refHost = "";
      try { refHost = ref ? new URL(ref).hostname.replace(/^www\./, "") : ""; } catch (_) { refHost = ""; }
      const sameSite = refHost && refHost === window.location.hostname.replace(/^www\./, "");
      const entry = {
        // Scrubbed: UTM tagging has to survive for attribution, secrets
        // must not. See TOKEN_PARAMS above.
        path: (function () {
          const u = scrubTokens(window.location.href);
          return u ? u.pathname + u.search : window.location.pathname;
        })(),
        time: Date.now()
      };
      // utm_source wins over the referring host: a campaign says what it is,
      // a referrer only says where the click happened to come from.
      const source = params.get("utm_source") || params.get("ref") || params.get("source")
        || (sameSite ? "" : refHost);
      if (source) entry.referrerSource = source;
      const medium = params.get("utm_medium");
      if (medium) entry.referrerMedium = medium;
      if (ref && !sameSite) entry.referrerUrl = ref;
      return [entry];
    } catch (_) {
      // Attribution is a nice-to-have; never let it stop a signup.
      return [];
    }
  }

  // Someone who came from Instagram may read an essay first and sign up there,
  // so the visit is remembered for as long as the tab is open. The /instagram/
  // page counts by itself: it is only the link in the Instagram bio.
  const INSTAGRAM_KEY = "mo-from-instagram";
  function arrivedFromInstagram() {
    try {
      const {location} = window;
      if (/^\/instagram\/?$/.test(location.pathname)) return true;
      if ((new URLSearchParams(location.search).get("utm_source") || "").toLowerCase() === "instagram") return true;
      return /(^|\.)instagram\.com$/.test(new URL(document.referrer).hostname);
    } catch (_) { return false; }
  }
  const instagramArrival = arrivedFromInstagram();
  if (instagramArrival) {
    try { window.sessionStorage.setItem(INSTAGRAM_KEY, "1"); } catch (_) { /* storage blocked: this page only */ }
  }
  function fromInstagram() {
    if (instagramArrival) return true;
    try { return window.sessionStorage.getItem(INSTAGRAM_KEY) === "1"; } catch (_) { return false; }
  }

  const INTEGRITY_URL = "/members/api/integrity-token/";

  document.addEventListener("click", (e) => {
    const submit = e.target && e.target.closest && e.target.closest("[data-signup-submit]");
    if (!submit) return;
    const root = submit.closest("[data-inline-signup]");
    if (!root) return;
    e.preventDefault();
    handleSubmit(root, submit);
  });

  // Enter-in-email triggers submit too.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const {target} = e;
    if (!target || !target.matches) return;
    if (!target.matches("[data-inline-signup] [data-signup-email]")) return;
    const root = target.closest("[data-inline-signup]");
    const submit = root && root.querySelector("[data-signup-submit]");
    if (submit) {
      e.preventDefault();
      handleSubmit(root, submit);
    }
  });

  function handleSubmit(root, submit) {
    // Enter in the email field also reaches this handler while the button
    // is disabled. One request stays in flight until it succeeds or retries.
    if (submit.disabled) return;
    const emailInput = root.querySelector("[data-signup-email]");
    if (!emailInput) return;
    const email = (emailInput.value || "").trim();
    if (!email || !/.+@.+\..+/.test(email)
      || (typeof emailInput.checkValidity === "function" && !emailInput.checkValidity())) {
      setStatus(root, "Enter a valid email address.", true);
      return;
    }
    const first = getValue(root, "[data-signup-first]");
    const last = getValue(root, "[data-signup-last]");
    const name = [first, last].filter(Boolean).join(" ");
    const endpoint = (root.getAttribute("data-register-endpoint") || "").trim();

    // Account creation and event registration require both name fields.
    // Other newsletter forms keep their existing optional-name behavior.
    const accountSignup = root.hasAttribute("data-account-signup");
    if ((endpoint || accountSignup) && (!first || !last)) {
      setStatus(root, "Enter your first and last name.", true);
      return;
    }

    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = endpoint ? "Registering\u2026"
      : accountSignup ? "Creating account\u2026" : "Subscribing\u2026";
    setStatus(root, "");

    if (!endpoint) {
      ghostSignup(root, email, name)
        .then(() => {
          if (window.MOForms) window.MOForms.done(root);
          renderSuccess(root, email);
        })
        .catch((err) => { restore(root, submit, originalText, err); });
      return;
    }

    registerForum(root, endpoint, { first, last, email })
      .then((result) => {
        if (window.MOForms) window.MOForms.done(root);
        const success = renderRegisteredSuccess(root, email, result);
        // Two emails land within seconds of each other, so the second
        // one gets explained rather than looking like spam. It is
        // announced only once Ghost has actually accepted, because
        // this call is deliberately not allowed to fail the
        // registration and we shouldn't promise mail that never comes.
        ghostSignup(root, email, name)
          .then(() => { addSubscribeNote(success); })
          .catch((err) => {
            console.warn("inline-signup: Ghost subscribe failed after registration", err && err.message);
          });
      })
      .catch((err) => {
        // The last seat went while this form sat open. Not a failure
        // to retry, so it gets the closed notice rather than an error
        // and a "Register on Zoom instead" link into a webinar that is
        // just as full.
        if (err && err.forumFull && showForumFull(root, true)) return;
        restore(root, submit, originalText, err);
        showRecovery(root);
      });
  }

  function restore(root, submit, originalText, err) {
    submit.disabled = false;
    submit.textContent = originalText;
    // Turnstile tokens are single-use, so a retry without a reset would
    // fail the bot check no matter what the visitor does.
    resetTurnstile(root);
    // Every failure in this file funnels through here, including the
    // forum registration POST to the mo-forms workers.dev host. A
    // blocker stopping that arrives as a bare TypeError, and printing
    // "Failed to fetch" under a signup form reads as a broken site.
    // MONet returns "" for anything that is not a network failure, so a
    // worker's own error text (`err.message`) still wins where there is
    // one.
    const netMsg = window.MONet && window.MONet.describe(err, "this form");
    setStatus(root, netMsg || (err && err.message) || "Something went wrong. Try again.", true);
  }

  function signupRedirect(root) {
    // A feature gate may name the tool that opened it. Never let a form
    // turn the emailed login link into a redirect to another site.
    const requested = root.getAttribute("data-signup-redirect");
    if (requested) {
      const target = scrubTokens(requested);
      if (target && target.origin === window.location.origin
        && (target.protocol === "https:" || target.protocol === "http:")) return target.href;
    }
    return (scrubTokens(window.location.href) || window.location).href;
  }

  function ghostSignup(root, email, name) {
    const labels = buildContextLabels(root);

    // Ghost 5.x requires an integrity token fetched from a dedicated
    // endpoint (anti-abuse). The token is single-use and short-lived,
    // so it has to be fetched per-submit, not cached.
    return fetch(INTEGRITY_URL, { credentials: "same-origin" })
      .then((r) => {
        // Reject (don't fall through with an empty token) so the
        // magic-link POST below is skipped — sending it without a
        // valid integrity token would have Ghost reject the signup
        // with a confusing error. Surface a real error instead.
        if (!r.ok) throw new Error("Couldn't verify request. Try again.");
        return r.text();
      })
      .then((integrityToken) => {
        return fetch(MAGIC_URL, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email,
            emailType: "signup",
            name,
            labels,
            requestSrc: "portal",
            redirect: withOptin(root, signupRedirect(root)),
            // Ghost derives member attribution from urlHistory — it is how
            // Portal populates referrer_source and the utm_* columns. We were
            // not sending it, so 456 of the last 600 signups recorded their
            // source as "Integration: Workers" and every subscription event
            // came through with no attribution at all. Without this there is
            // no way to tell which email or page brought someone in.
            urlHistory: signupHistory(),
            integrityToken,
          }),
          credentials: "same-origin",
        });
      })
      .then((res) => {
        if (res.ok) return null;
        return res.json().then(
          (j) => {
            const msg = j && j.errors && j.errors[0] && j.errors[0].message;
            throw new Error(msg || "Something went wrong. Try again.");
          },
          () => { throw new Error("Something went wrong. Try again."); }
        );
      });
  }

  // -------------------------------------------------------------------
  // Forum registration (see the header comment)
  // -------------------------------------------------------------------

  function registerForum(root, endpoint, person) {
    const base = endpoint.replace(/\/$/, "");
    // Optional: absent until Ian pastes the Zoom link on the event
    // post. Without it the worker records the person and nothing else,
    // which is a complete registration as far as they are concerned.
    const webinar = (root.getAttribute("data-zoom-webinar") || "").trim();
    return awaitTurnstile(root).then((token) => {
      if (TURNSTILE_KEY && !token) {
        // Two messages, and the distinction matters. If the script
        // never loaded (extension, corporate proxy) there is no widget
        // on the page, so telling someone to complete one reads as
        // nonsense and leaves them stuck.
        // Otherwise the check is rendered but hasn't produced a token
        // after the wait above. That is either a passive check still
        // running or a visible challenge nobody has touched, and since
        // the widget is interaction-only there is no reliable way to
        // tell those apart from here. The wording covers both without
        // claiming there is something on screen to click.
        // Both branches leave a recovery link behind them (showRecovery
        // runs on every rejection), so the copy points at it rather
        // than naming a destination that may not apply.
        throw new Error(root.hasAttribute("data-turnstile-failed")
          ? "The bot check didn't load. Use the link below and we'll get you registered."
          : "The bot check hasn't finished. Wait a moment, then register again.");
      }
      return fetch(base + REGISTER_PATH, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          firstName: person.first,
          lastName: person.last,
          email: person.email,
          // Which forum they signed up for. Recorded alongside them so
          // a list pulled months later still says what it was for.
          eventTitle: textOf("[data-events-title]"),
          eventSlug: root.getAttribute("data-event-slug") || "",
          webinar,
          turnstile_token: token,
        }),
      });
    }).then((res) => {
      return res.json().catch(() => null).then((data) => {
        if (!res.ok || !data || data.ok !== true) {
          // Flagged rather than thrown as plain text: the caller
          // renders a different state for a full room, and matching on
          // the message would break the first time the copy changes.
          if (data && data.full === true) {
            const full = new Error(data.error || "This forum is full.");
            full.forumFull = true;
            throw full;
          }
          throw new Error((data && data.error) || "We couldn't save your registration. Try again in a minute, or use the link below.");
        }
        return { zoom: data.zoom === true, joinUrl: safeZoomUrl(data.joinUrl) };
      });
    });
  }

  function textOf(selector) {
    const el = document.querySelector(selector);
    return el ? (el.textContent || "").trim() : "";
  }

  /**
   * Give an in-flight bot check a moment to finish before treating a
   * missing token as an error. The widget runs interaction-only, so for
   * most visitors it resolves invisibly a second or so after load, and
   * anyone who types fast enough to beat it would otherwise be told to
   * complete a challenge they cannot see.
   */
  function awaitTurnstile(root, waited) {
    const token = turnstileToken(root);
    if (!TURNSTILE_KEY || token) return Promise.resolve(token);
    if (root.hasAttribute("data-turnstile-failed")) return Promise.resolve("");
    const elapsed = waited || 0;
    if (elapsed >= 2000) return Promise.resolve("");
    return new Promise((resolve) => setTimeout(resolve, 250))
      .then(() => awaitTurnstile(root, elapsed + 250));
  }

  // The join link comes back through our worker from Zoom, and it goes
  // straight into an href. Anything that isn't an https zoom.us URL is
  // dropped rather than rendered.
  function safeZoomUrl(value) {
    try {
      const url = new URL(String(value || ""));
      if (url.protocol !== "https:") return "";
      const host = url.hostname.toLowerCase();
      if (host !== "zoom.us" && !host.endsWith(".zoom.us")) return "";
      return url.href;
    } catch (_) {
      return "";
    }
  }

  // Built with createElement rather than innerHTML. The only dynamic
  // value is the visitor's own email, but this is the one success
  // renderer that also embeds a URL from an external service, and a
  // string-built version of it will fail every future audit's
  // innerHTML grep on principle.
  function renderRegisteredSuccess(root, email, result) {
    const joinUrl = result && result.joinUrl;
    const viaZoom = !!(result && result.zoom);
    const success = document.createElement("div");
    success.className = "inline-signup-success";
    success.setAttribute("role", "status");

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "You're registered";

    // h2, not the h4 the post-gate card uses: on /forum/ this replaces
    // the section's own <h2>, so an h4 would skip from the page h1
    // straight to h4 and shrink the heading that now carries the
    // section alone.
    const heading = document.createElement("h2");
    heading.className = "inline-signup-success-title";
    const em = document.createElement("em");
    // "Your seat is saved" is only true when something is actually
    // holding one. In the record-only state there is a row in our
    // table and a promise to keep, so the heading makes a promise
    // instead of reporting a reservation that doesn't exist.
    em.textContent = viaZoom ? "Your seat is saved." : "We'll see you there.";
    heading.appendChild(em);

    // Three states, and the copy has to be true in each. Zoom holding
    // a seat and having emailed the link is the finished version; Zoom
    // holding a seat with no link back is the manual-approval case; and
    // with Zoom not yet connected, all we can honestly say is that we
    // have them and the link is coming.
    const line = document.createElement("p");
    line.appendChild(document.createTextNode(viaZoom
      ? "Zoom sent your join link to "
      : "The Zoom link goes to "));
    const strong = document.createElement("strong");
    strong.textContent = email;
    line.appendChild(strong);
    line.appendChild(document.createTextNode(
      viaZoom
        ? (joinUrl
          ? ": keep that email; it's how you get in on the day."
          : ": watch for it; that link is how you get in on the day.")
        : " before the forum starts. Watch for it; that link is how you get in on the day."));

    success.appendChild(eyebrow);
    success.appendChild(heading);
    success.appendChild(line);

    if (joinUrl) {
      const a = document.createElement("a");
      // Outline, not the filled primary pill: on a forum that is days
      // out, opening the link now only lands you in a "waiting for the
      // host" screen. The email is the instruction that matters, so it
      // keeps the visual weight.
      a.className = "btn btn-outline inline-signup-join";
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Save your Zoom link";
      // Host-pinned by safeZoomUrl already; MOSafeHref adds the
      // scheme check every href in this theme goes through.
      window.MOSafeHref.set(a, joinUrl, "#");
      success.appendChild(a);
    }

    // The widget lives inside the block we are about to remove, so tell
    // Turnstile before orphaning its iframe and timers.
    const widgetId = widgetByRoot.get(root);
    if (widgetId && window.turnstile && window.turnstile.remove) {
      try { window.turnstile.remove(widgetId); } catch (_) { /* already gone */ }
    }

    swapInSuccess(root, success);
    return success;
  }

  function addSubscribeNote(success) {
    if (!success || !success.parentNode) return;
    const note = document.createElement("p");
    note.className = "inline-signup-note";
    note.textContent = "We also sent a separate note to confirm your free subscription. Your seat is saved either way.";
    // After the button, not before it: this lands about a second after
    // the card takes focus, and inserting above the button would slide
    // it out from under a cursor already on the way to it.
    success.appendChild(note);
  }

  /**
   * Replace the form (or the larger container it names) with a success
   * card, and move focus into it.
   *
   * Focus is the part that is easy to miss: replaceChild removes the
   * button the visitor just activated, so focus falls to <body> and a
   * screen-reader or keyboard user is silently dropped at the top of
   * the document with no idea the registration worked.
   */
  function swapInSuccess(root, success) {
    const replaceSelector = root.getAttribute("data-replace-on-success");
    const target = replaceSelector ? root.closest(replaceSelector) || root : root;
    target.parentNode.replaceChild(success, target);
    success.setAttribute("tabindex", "-1");
    try { success.focus(); } catch (_) { /* pre-focus() browsers */ }
  }

  // Whatever our own registration path failed at, the visitor gets a
  // way through. Zoom's own registration page when the event has one,
  // and /contact/ when it doesn't, which is every event before the Zoom
  // link goes on the post. Never nothing: a failed form with no
  // alternative and nobody to ask is how a registration is lost for
  // good.
  function showRecovery(root) {
    if (root.querySelector("[data-zoom-fallback]")) return;
    const zoomUrl = safeZoomUrl(root.getAttribute("data-zoom-url"));
    const p = document.createElement("p");
    p.className = "digest-fallback";
    p.setAttribute("data-zoom-fallback", "");
    const a = document.createElement("a");
    if (zoomUrl) {
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Register on Zoom instead";
      window.MOSafeHref.set(a, zoomUrl, "#");
    } else {
      a.textContent = "Email us and we'll add you";
      a.href = "/contact/";
    }
    p.appendChild(a);
    const status = root.querySelector("[data-signup-status]");
    if (status) status.insertAdjacentElement("afterend", p);
    else root.appendChild(p);
  }

  // -------------------------------------------------------------------
  // Turnstile (zoom mode only)
  // -------------------------------------------------------------------

  const TURNSTILE_KEY = (function () {
    const m = document.querySelector('meta[name="turnstile-site-key"]');
    return m ? (m.getAttribute("content") || "").trim() : "";
  })();

  const tokenByRoot = new WeakMap();
  const widgetByRoot = new WeakMap();

  /**
   * Render the bot check into a form's [data-turnstile-wrap] slot.
   * Called by events.js once it knows the event has a webinar, so no
   * other inline-signup form on the site grows a widget.
   */
  function ensureTurnstile(root, attempt) {
    if (!TURNSTILE_KEY || !root) return;
    const wrap = root.querySelector("[data-turnstile-wrap]");
    if (!wrap || wrap.dataset.turnstileRendered === "1") return;
    if (!window.turnstile) {
      // Turnstile's script is async. Retry for ~10s, then give up
      // rather than leaving a timer running for the life of the page.
      // Record the giving-up so the submit path can say what actually
      // went wrong instead of pointing at a widget that never arrived.
      const next = (attempt || 0) + 1;
      if (next > 50) { root.setAttribute("data-turnstile-failed", ""); return; }
      setTimeout(() => ensureTurnstile(root, next), 200);
      return;
    }
    wrap.dataset.turnstileRendered = "1";
    wrap.hidden = false;
    // Two retry chains can be in flight (events.js and the sweep at the
    // bottom of this file). If one gave up while the other went on to
    // succeed, a stale flag would misreport a pending token as a
    // widget that never loaded.
    root.removeAttribute("data-turnstile-failed");
    const id = window.turnstile.render(wrap, {
      sitekey: TURNSTILE_KEY,
      callback(token) { tokenByRoot.set(root, token); },
      "error-callback"() { tokenByRoot.delete(root); },
      "expired-callback"() { tokenByRoot.delete(root); },
      // Default appearance, deliberately, even though a visible widget
      // is the uglier answer on an editorial page.
      // `appearance: "interaction-only"` would hide it from the
      // visitors who pass passively, and Cloudflare's docs say "most
      // visitors will never see the widget" without stating outright
      // that a token is still issued when nobody interacts. Turnstile
      // refuses to complete in an automated browser by design, so that
      // could not be verified here, and being wrong would block every
      // registration with "the bot check hasn't finished" rather than
      // failing visibly. The other four forms on this worker have run
      // the default config in production for months.
      // Worth revisiting once someone can confirm interaction-only in
      // a normal browser.
      theme: "light",
    });
    widgetByRoot.set(root, id);
  }

  function turnstileToken(root) {
    return tokenByRoot.get(root) || "";
  }

  function resetTurnstile(root) {
    const id = widgetByRoot.get(root);
    if (!id || !window.turnstile) return;
    tokenByRoot.delete(root);
    try { window.turnstile.reset(id); } catch (_) { /* widget already gone */ }
  }

  window.MOInlineSignup = window.MOInlineSignup || {};
  window.MOInlineSignup.ensureTurnstile = ensureTurnstile;

  // This file ships in site.min.js, which loads AFTER {{{body}}} —
  // events.js runs inside the body and therefore earlier, so its call
  // to MOInlineSignup.ensureTurnstile lands before this global exists.
  // Pick up anything it already marked. Both paths are idempotent via
  // wrap.dataset.turnstileRendered, so whichever runs second is a
  // no-op. The arrow wrapper matters: passing ensureTurnstile straight
  // to forEach would feed it the index as `attempt`.
  //
  // Keyed off the endpoint, not the webinar: the bot check gates every
  // registration now, including the record-only ones taken before Zoom
  // is connected.
  document.querySelectorAll("[data-inline-signup][data-register-endpoint]")
    .forEach((el) => { gateRegistration(el); });

  // -------------------------------------------------------------------
  // Capacity gate (/forum/ only)
  // -------------------------------------------------------------------

  /**
   * Decide whether a registration form is shown at all, then render
   * the bot check into it if it is.
   *
   * A form inside [data-events-register] is /forum/'s, and /forum/
   * ships it hidden: an event that has hit the worker's seat limit
   * gets the closed notice instead. Everything else keeps the old
   * behaviour, where offsetParent skips a form in a section events.js
   * left hidden (the no-upcoming-events state); Turnstile does not
   * render happily into display:none, and an unreachable form has
   * nothing to protect.
   *
   * This runs from site.min.js, which loads after {{{body}}} and
   * therefore after events.js has written data-event-slug onto the
   * form. That ordering is why the slug can be read synchronously
   * here; see the note above this sweep.
   */
  function gateRegistration(root) {
    const block = root.closest("[data-events-register]");
    if (!block) {
      if (root.offsetParent) ensureTurnstile(root);
      return;
    }

    const slug = (root.getAttribute("data-event-slug") || "").trim();
    const endpoint = (root.getAttribute("data-register-endpoint") || "").trim();
    // No slug means events.js put no event on the page, so the section
    // this sits inside is hidden anyway. Nothing to show, and no event
    // to ask about.
    if (!slug) return;
    // No endpoint configured: nothing can answer, so show the form.
    // Submitting it will fail loudly, which beats a page that quietly
    // stops taking registrations.
    if (!endpoint) { openRegistration(block, root); return; }

    fetch(endpoint.replace(/\/$/, "") + CAPACITY_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventSlug: slug }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.ok === true && data.full === true && showForumFull(root, false)) return;
        openRegistration(block, root);
      })
      // Fail OPEN, always. A worker outage, a CORS refusal or a rate
      // limit must never be the reason a forum with seats left stopped
      // taking anyone. The hard cap is on the worker, so the cost of
      // opening a form we shouldn't have is one clear refusal at
      // submit; the cost of closing one we shouldn't have is silence.
      .catch(() => { openRegistration(block, root); });
  }

  function openRegistration(block, root) {
    block.hidden = false;
    // After the unhide, never before: Turnstile will not render into a
    // hidden subtree, and this is the only path that reveals the form.
    ensureTurnstile(root);
  }

  /**
   * Swap in the closed notice the template carries.
   *
   * Returns false when the page has no such notice, which is any
   * registration form outside /forum/. The caller falls back to its
   * ordinary path then, because a visitor left with neither a form nor
   * an explanation is the one outcome worse than either.
   *
   * moveFocus is for the submit-time case: the button the visitor just
   * pressed is about to be removed, and without this focus falls to
   * <body> and a keyboard or screen-reader user is dropped at the top
   * of the document with no idea why. On page load nobody has focus
   * here yet, so moving it would be a hijack.
   */
  function showForumFull(root, moveFocus) {
    const full = document.querySelector("[data-events-full]");
    if (!full) return false;
    full.hidden = false;
    const block = root && root.closest("[data-events-register]");
    if (block) {
      // Tell Turnstile before orphaning its iframe and timers.
      const widgetId = widgetByRoot.get(root);
      if (widgetId && window.turnstile && window.turnstile.remove) {
        try { window.turnstile.remove(widgetId); } catch (_) { /* already gone */ }
      }
      block.remove();
    }
    if (moveFocus) {
      full.setAttribute("tabindex", "-1");
      try { full.focus(); } catch (_) { /* pre-focus() browsers */ }
    }
    return true;
  }

  function renderSuccess(root, email) {
    const success = document.createElement("div");
    success.className = "inline-signup-success";
    success.setAttribute("role", "status");
    // A form whose link lands somewhere else (data-signup-redirect) says
    // where in data-signup-confirmation; the header menu's Daily Liturgy
    // form opens the reader, not the page it was filled in on.
    const confirmation = root.getAttribute("data-signup-confirmation")
      || (root.hasAttribute("data-account-signup")
        ? "Open it to confirm your email and sign in to your free account."
        : "Open it to finish subscribing and you’ll land right back on this page.");
    success.innerHTML = `<p class="eyebrow">Check your inbox</p><h4>Almost there.</h4><p>We sent a link to <strong>${escapeHtml(email)}</strong>. ${escapeHtml(confirmation)}${dailyPending(newsletterOf(root)) ? ` ${DAILY_PENDING}` : ""}</p>`;
    // The form may declare a larger container to swap out (e.g. the
    // whole post-gate card with its pitch copy above the form) so the
    // success state fully replaces the surrounding messaging instead
    // of appearing below it.
    swapInSuccess(root, success);
  }

  function setStatus(root, msg, isError) {
    const status = root.querySelector("[data-signup-status]");
    if (!status) return;
    status.textContent = msg;
    status.classList.toggle("is-error", !!isError);
  }

  function getValue(root, selector) {
    const el = root.querySelector(selector);
    return el ? (el.value || "").trim() : "";
  }

  // Build the context labels that Ghost will attach to the new member.
  // Our mo-kit worker mirrors Ghost labels onto Kit tags, so these
  // labels are the single source of truth for signup provenance.
  //
  // TOPIC_TAGS must stay in sync with the TOPIC_TAGS var on the
  // mo-kit worker; anything outside this set would still become a
  // Ghost label but the worker won't turn it into a meaningful tag.
  const TOPIC_TAGS = [
    "church", "culture", "family", "formation",
    "technology", "theology", "book-reviews"
  ];
  // The newsletter this form signs someone up for: the Mere O Digest toggle's
  // choice (partials/digest-toggle.hbs), else the form's own data-newsletter.
  function newsletterOf(root) {
    const picked = root.querySelector("[data-signup-newsletter]:checked");
    return picked ? picked.value : root.getAttribute("data-newsletter");
  }

  // Until the first daily goes out, someone who picked it hears when it starts.
  function dailyPending(newsletter) {
    return newsletter === "mere-o-daily" && window.MODigest?.dailyStarted() === false;
  }
  const DAILY_PENDING = "The daily starts January 1 and the weekly comes until then.";

  function buildContextLabels(root) {
    const out = [];
    // Form location, e.g. "home", "article-inline", "footer".
    const source = root.getAttribute("data-source");
    if (source) out.push(`source:${source}`);
    // Beside the form's own label, not instead of it.
    if (source !== "instagram" && fromInstagram()) out.push("source:instagram");
    // Explicit newsletter opt-in for this form, e.g. "weekly-digest" →
    // "Newsletter:weekly-digest" label. A Mere O Digest form sends the one
    // its toggle is on, daily or weekly, never both (newsletterOf).
    // This makes the digest an explicit opt-in that's independent of
    // the Daily Liturgy signup: mo-kit reads this label so a member who took
    // Daily Liturgy (held out of the digest by default) can still be on the
    // digest too, and neither signup auto-subscribes to the other.
    const newsletter = newsletterOf(root);
    if (newsletter) out.push(`Newsletter:${newsletter}`);
    // Article topic(s): read the article's visible topic links if
    // present. Any tag outside TOPIC_TAGS is skipped to keep Ghost
    // labels/Kit tags bounded.
    const tagLinks = document.querySelectorAll(".article-topic [data-tag-slug], .article-topic-tag[data-tag-slug]");
    const added = Object.create(null);
    for (let i = 0; i < tagLinks.length; i++) {
      const slug = tagLinks[i].getAttribute("data-tag-slug") || "";
      if (TOPIC_TAGS.indexOf(slug) === -1) continue;
      if (added[slug]) continue;
      added[slug] = true;
      out.push(`topic:${slug}`);
    }
    // UTM campaign.
    try {
      const params = new URLSearchParams(window.location.search);
      const utm = params.get("utm_campaign");
      if (utm) out.push(`utm:${utm}`);
    } catch (_) {}
    // Event registration: form declares `data-event-name-from="sel"`
    // pointing at an element (populated client-side by events.js)
    // whose textContent is the event title. Emits "event: Title" as
    // a Ghost label; mo-kit mirrors to Kit tag with the same name.
    const eventSel = root.getAttribute("data-event-name-from");
    if (eventSel) {
      const nameEl = document.querySelector(eventSel);
      const eventName = nameEl ? (nameEl.textContent || "").trim() : "";
      if (eventName) out.push(`event: ${eventName}`);
    }
    return out;
  }

  // -------------------------------------------------------------------
  // Existing subscribers
  //
  // Ghost applies `labels` only when it creates a member. Someone who is
  // already a member (a Daily Liturgy reader signing up for the Digest,
  // or a Digest reader signing up for the Daily Liturgy) gets a sign-in
  // link and nothing else, so the newsletter they asked for never starts.
  //
  // So a newsletter form marks its magic-link redirect with
  // mo_optin=<newsletter>.<nonce>. When the link lands them signed in,
  // the page asks mo-kit /preferences whether that newsletter is on and
  // turns it on if not. That is the same write the email preferences
  // page makes, so Ghost labels and Kit tags stay in step.
  //
  // The nonce is kept in this browser at submit. A landing whose nonce
  // matches is the person who just filled in the form, so it is applied
  // at once. Any other landing (the link opened on another device, or a
  // crafted URL) asks first with a Yes / No thanks bar, so a link alone
  // can never subscribe a signed-in reader to anything.
  // -------------------------------------------------------------------

  const OPTIN_PARAM = "mo_optin";
  const OPTIN_KEY = "mo-optin";
  const OPTIN_TTL = 3 * 24 * 60 * 60 * 1000;
  // The Digest comes daily or weekly, never both (Ian, 2026-12-30), so choosing
  // one on a form turns off the `other`. `swap` is the question when it is on.
  const OPTINS = {
    "weekly-digest": {
      pref: "digest",
      other: "daily",
      ask: "Get the Mere O Digest by email each week?",
      swap: "Get the Mere O Digest each week instead of each weekday?",
      done: "You’re signed up. The Mere O Digest arrives each week.",
    },
    "mere-o-daily": {
      pref: "daily",
      other: "digest",
      ask: "Get the Mere O Digest by email each weekday?",
      swap: "Get the Mere O Digest each weekday instead of each week?",
      done: "You’re signed up. The Mere O Digest arrives each weekday.",
    },
    "daily-liturgy": {
      pref: "liturgy",
      ask: "Get the Daily Liturgy by email each morning?",
      done: "You're signed up. The Daily Liturgy arrives each morning.",
    },
  };

  function optinNonce() {
    try {
      const bytes = new Uint8Array(9);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    } catch (_) {
      return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

  function withOptin(root, href) {
    const newsletter = newsletterOf(root);
    if (!newsletter || !OPTINS[newsletter]) return href;
    try {
      const u = new URL(href);
      const nonce = optinNonce();
      u.searchParams.set(OPTIN_PARAM, `${newsletter}.${nonce}`);
      try {
        window.localStorage.setItem(OPTIN_KEY, JSON.stringify({ newsletter, nonce, at: Date.now() }));
      } catch (_) { /* private mode: the landing will ask instead */ }
      return u.href;
    } catch (_) {
      return href;
    }
  }

  function readStoredOptin() {
    try {
      const v = JSON.parse(window.localStorage.getItem(OPTIN_KEY) || "null");
      return v && typeof v === "object" ? v : null;
    } catch (_) {
      return null;
    }
  }

  function clearStoredOptin() {
    try { window.localStorage.removeItem(OPTIN_KEY); } catch (_) { /* noop */ }
  }

  function optinBar(text, buttons) {
    const old = document.querySelector(".mo-optin-bar");
    if (old) old.remove();
    const bar = document.createElement("div");
    bar.className = "mo-optin-bar";
    bar.setAttribute("role", "status");
    const p = document.createElement("p");
    p.textContent = text;
    bar.appendChild(p);
    for (const b of buttons || []) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = b.label;
      if (b.primary) btn.className = "is-primary";
      btn.addEventListener("click", () => b.onClick(bar));
      bar.appendChild(btn);
    }
    if (!buttons || !buttons.length) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "mo-optin-close";
      close.setAttribute("aria-label", "Close");
      close.textContent = "×";
      close.addEventListener("click", () => bar.remove());
      bar.appendChild(close);
    }
    document.body.appendChild(bar);
    return bar;
  }

  function optinFailed() {
    const bar = optinBar("We couldn't sign you up just now. You can turn it on in your ", []);
    const a = document.createElement("a");
    a.href = "/email-preferences/";
    a.textContent = "email preferences";
    const p = bar.querySelector("p");
    p.appendChild(a);
    p.appendChild(document.createTextNode("."));
  }

  function claimOptin() {
    let url;
    try { url = new URL(window.location.href); } catch (_) { return; }
    const raw = url.searchParams.get(OPTIN_PARAM);
    if (!raw) return;
    // Off the address bar first, whatever happens next, so a reload, a
    // bookmark or a shared link never carries it.
    url.searchParams.delete(OPTIN_PARAM);
    try {
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch (_) { /* noop */ }

    const dot = raw.indexOf(".");
    const newsletter = dot > 0 ? raw.slice(0, dot) : raw;
    const nonce = dot > 0 ? raw.slice(dot + 1) : "";
    const optin = OPTINS[newsletter];
    if (!optin) return;
    const {body} = document;
    // Signed out (the link expired, or was opened somewhere else without
    // signing in): nothing to claim.
    if (!body || !body.getAttribute("data-member-email")) return;
    const base = (body.getAttribute("data-kit-worker-url") || "").replace(/\/$/, "");
    if (!base || !window.MOAuth || typeof window.MOAuth.fetch !== "function") return;

    const stored = readStoredOptin();
    const sameDevice = !!(stored && nonce && stored.nonce === nonce
      && stored.newsletter === newsletter && Date.now() - (stored.at || 0) < OPTIN_TTL);
    if (sameDevice) clearStoredOptin();

    const turnOn = () => window.MOAuth.fetch(`${base}/preferences`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ [optin.pref]: true, ...(optin.other && { [optin.other]: false }) }),
    }).then((res) => {
      if (!res.ok) throw new Error(`preferences ${res.status}`);
      optinBar(dailyPending(newsletter) ? "You’re signed up. The daily starts January 1." : optin.done, []);
    });

    window.MOAuth.fetch(`${base}/preferences`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`preferences ${res.status}`))))
      .then((data) => {
        // A mo-kit that does not know this newsletter yet cannot turn it on.
        if (!data || !data.preferences || typeof data.preferences[optin.pref] !== "boolean") return null;
        // A brand-new member already carries the label from signup. One who
        // chose the daily also has the weekly until the daily starts.
        const swap = !!optin.other && data.preferences[optin.other] === true;
        if (data.preferences[optin.pref] && (!swap || dailyPending(newsletter))) return null;
        if (sameDevice) return turnOn();
        optinBar(swap ? optin.swap : optin.ask, [
          { label: "Yes", primary: true, onClick(bar) { bar.remove(); turnOn().catch(optinFailed); } },
          { label: "No thanks", onClick: (bar) => bar.remove() },
        ]);
        return null;
      })
      .catch(optinFailed);
  }

  // ebook-landing.js posts to its own worker but asks the same question.
  window.MOSignup = { newsletterOf, withOptin };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", claimOptin);
  } else {
    claimOptin();
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
