/*
 * Shared submit handler for /contact/ and /submissions/.
 *
 *   <form data-site-form="contact" data-worker-url="…">
 *   <form data-site-form="submissions" data-worker-url="…">
 *
 * Contact posts JSON; Submissions posts FormData so file inputs
 * survive. Both talk to the mo-forms worker. Status is shown in
 * [data-form-status] inside the same form.
 *
 * Bot protection (Codex audit 2026-05-11 follow-up): every form has
 * a [data-turnstile-wrap] slot that we render a Cloudflare Turnstile
 * widget into. The form submit is gated on the Turnstile callback
 * having fired with a valid token. Token is sent as the
 * `turnstile_token` field; mo-forms worker verifies via
 * https://challenges.cloudflare.com/turnstile/v0/siteverify.
 */
(function () {
  // ---------------------------------------------------------------------
  // Turnstile bootstrap
  // ---------------------------------------------------------------------

  // Site key from default.hbs <meta>. Public — visible in rendered
  // widget anyway. Hardcoded as meta tag because Ghost @custom is at
  // the 20-setting cap.
  const TURNSTILE_SITE_KEY = (function () {
    const m = document.querySelector('meta[name="turnstile-site-key"]');
    return m ? (m.getAttribute("content") || "").trim() : "";
  })();

  // Map of form-element → captured token. Populated by the Turnstile
  // callback; cleared after each submit so an expired token can't be
  // reused.
  const tokenByForm = new WeakMap();

  function renderTurnstileIn(form) {
    if (!TURNSTILE_SITE_KEY) return;
    const wrap = form.querySelector("[data-turnstile-wrap]");
    if (!wrap || wrap.dataset.turnstileRendered === "1") return;
    // The widget needs the Turnstile JS (loaded async in default.hbs).
    // If it hasn't arrived yet, retry shortly.
    if (!window.turnstile) {
      setTimeout(() => renderTurnstileIn(form), 200);
      return;
    }
    wrap.dataset.turnstileRendered = "1";
    window.turnstile.render(wrap, {
      sitekey: TURNSTILE_SITE_KEY,
      callback(token) { tokenByForm.set(form, token); },
      "error-callback"() { tokenByForm.delete(form); },
      "expired-callback"() { tokenByForm.delete(form); },
      theme: "light",
    });
  }

  // Render the widget once the DOM has the forms and the Turnstile
  // script has loaded.
  function bootstrapTurnstile() {
    document.querySelectorAll("[data-site-form]").forEach(renderTurnstileIn);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrapTurnstile);
  } else {
    bootstrapTurnstile();
  }

  // A form drawn after load (the writers meetings RSVP, which appears
  // only when the schedule has a meeting ahead) asks for its bot check
  // here. Submit is delegated below, so it needs nothing else.
  window.MOSiteForms = { mount: renderTurnstileIn };

  // ---------------------------------------------------------------------
  // File-input UX + form submit
  // ---------------------------------------------------------------------

  // Show the selected filename next to the upload button. Event
  // delegation so forms injected dynamically still pick this up.
  document.addEventListener("change", (e) => {
    const input = e.target;
    if (!input || !input.matches || !input.matches('[data-upload] input[type="file"]')) return;
    const host = input.closest("[data-upload]");
    if (!host) return;
    const nameEl = host.querySelector("[data-upload-name]");
    if (!nameEl) return;
    const f = input.files && input.files[0];
    nameEl.textContent = f ? f.name : "No file chosen";
    host.classList.toggle("has-file", !!f);
  });

  document.addEventListener("submit", (e) => {
    const form = e.target && e.target.closest && e.target.closest("[data-site-form]");
    if (!form) return;
    e.preventDefault();
    handleSubmit(form);
  });

  // First-party ad attribution for the Daily Liturgy signup. A
  // ?utm_campaign= on the landing URL wins over the form's own
  // data-campaign. Shape-checked here; the worker enforces an allowlist
  // and ignores anything else, so a bad value never blocks a signup.
  function campaignFor(form) {
    const shape = /^[a-z0-9][a-z0-9-]{0,39}$/;
    let c = "";
    try {
      c = String(new URLSearchParams(window.location.search).get("utm_campaign") || "").trim().toLowerCase();
    } catch (_) { /* ignore */ }
    if (!shape.test(c)) c = String(form.getAttribute("data-campaign") || "").trim().toLowerCase();
    return shape.test(c) ? c : "";
  }

  function handleSubmit(form) {
    const kind = form.getAttribute("data-site-form");
    const worker = (form.getAttribute("data-worker-url") || "").trim().replace(/\/$/, "");
    const status = form.querySelector("[data-form-status]");
    const submitBtn = form.querySelector(".site-form-submit, button[type=submit]");

    if (!worker) {
      setStatus(status, "The form isn't configured yet. Email us instead.", true);
      return;
    }

    // Native required/email validation first.
    if (!form.checkValidity()) {
      if (!showFieldErrors(form)) form.reportValidity();
      return;
    }

    // Require a Turnstile token \u2014 the widget callback populates this.
    // If the visitor hasn't completed the challenge yet, surface a
    // friendly message rather than POSTing without proof and getting
    // a 403 from the worker.
    const turnstileToken = tokenByForm.get(form) || "";
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setStatus(status, "Please complete the bot check above, then resubmit.", true);
      return;
    }

    setStatus(status, "Sending\u2026");
    if (submitBtn) { submitBtn.disabled = true; }

    let url, init;
    // Null-safe field read: a form variant that omits a field would
    // otherwise throw on `.value` (checkValidity only catches empty
    // present fields, not absent ones), leaving submit stuck disabled.
    const val = (sel) => { const el = form.querySelector(sel); return el ? el.value : ""; };
    if (kind === "contact") {
      url = `${worker}/contact`;
      const typeEl = form.querySelector("[name=type]");
      const body = {
        firstName: val("[name=firstName]"),
        lastName: val("[name=lastName]"),
        email: val("[name=email]"),
        type: typeEl ? typeEl.value : "other",
        message: val("[name=message]"),
        turnstile_token: turnstileToken,
      };
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else if (kind === "newsletter") {
      // Daily Liturgy signup → mo-kit /newsletter-subscribe. JSON body;
      // worker subscribes to Kit (double opt-in form) + ensures a Ghost
      // free member. Only an email (and optional name) is collected.
      url = `${worker}/newsletter-subscribe`;
      const body = {
        email: val("[name=email]"),
        firstName: val("[name=firstName]"),
        lastName: val("[name=lastName]"),
        turnstile_token: turnstileToken,
      };
      const campaign = campaignFor(form);
      if (campaign) body.campaign = campaign;
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else if (kind === "sponsorship") {
      url = `${worker}/sponsorship`;
      const checked = Array.from(form.querySelectorAll('[name="interests"]:checked'))
        .map((cb) => cb.value);
      if (!checked.length) {
        setStatus(status, "Please select at least one placement.", true);
        if (submitBtn) submitBtn.disabled = false;
        return;
      }
      const body = {
        firstName: val("[name=firstName]"),
        lastName: val("[name=lastName]"),
        email: val("[name=email]"),
        organization: val("[name=organization]"),
        interests: checked,
        startDate: val("[name=startDate]"),
        months: val("[name=months]"),
        message: val("[name=message]"),
        turnstile_token: turnstileToken,
      };
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else if (kind === "writers-meetings") {
      // New Writers Meetings RSVP → mo-forms /writers-meetings. Emails
      // Nadya and copies the row into a Google Form's linked sheet.
      // `meetings` is a RADIO group of date keys (one meeting per
      // registration, matching the single-select question on the Google
      // Form). Still sent as an array so the worker contract is unchanged;
      // the worker filters to its own known set and takes the first, so an
      // unexpected value is dropped there rather than trusted here.
      url = `${worker}/writers-meetings`;
      const meetings = Array.from(form.querySelectorAll('[name="meetings"]:checked'))
        .map((cb) => cb.value);
      if (!meetings.length) {
        setStatus(status, "Please choose a meeting.", true);
        if (submitBtn) submitBtn.disabled = false;
        return;
      }
      const body = {
        firstName: val("[name=firstName]"),
        lastName: val("[name=lastName]"),
        email: val("[name=email]"),
        meetings,
        note: val("[name=note]"),
        turnstile_token: turnstileToken,
      };
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else if (kind === "gathering") {
      // In-person gathering interest (custom-gathering.hbs) → mo-forms
      // /gatherings/interest. Not an RSVP: how likely they are to come and
      // how many they are bringing. The worker accepts only a gathering key
      // that is open in D1, so data-gathering is checked there, not here.
      url = `${worker}/gatherings/interest`;
      const likelyEl = form.querySelector('[name="likely"]:checked');
      if (!likelyEl) {
        setStatus(status, "Say how likely you are to come.", true);
        if (submitBtn) submitBtn.disabled = false;
        return;
      }
      const body = {
        gathering: form.getAttribute("data-gathering") || "",
        firstName: val("[name=firstName]"),
        lastName: val("[name=lastName]"),
        email: val("[name=email]"),
        likely: likelyEl.value,
        guests: parseInt(val("[name=guests]"), 10) || 0,
        roles: Array.from(form.querySelectorAll('[name="roles"]:checked')).map((cb) => cb.value),
        turnstile_token: turnstileToken,
      };
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else if (kind === "creator") {
      // Creator application (custom-creator-apply.hbs) → mo-forms
      // /creators/apply. `website` is the honeypot the page hides; the
      // worker answers ok to a post that fills it and stores nothing.
      url = `${worker}/creators/apply`;
      const body = { turnstile_token: turnstileToken };
      ["first_name", "last_name", "email", "creator_name", "platform", "url", "audience", "note", "website"]
        .forEach((name) => { body[name] = val(`[name=${name}]`); });
      init = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      };
    } else {
      url = `${worker}/submissions`;
      const fd = new FormData(form);
      // Normalize the checkboxes to the values the worker expects.
      const attEl = form.querySelector("[name=aiAttested]");
      fd.set("aiAttested", attEl && attEl.checked ? "true" : "false");
      const origEl = form.querySelector("[name=originalAttested]");
      fd.set("originalAttested", origEl && origEl.checked ? "true" : "false");
      fd.set("turnstile_token", turnstileToken);
      init = { method: "POST", body: fd };
    }

    fetch(url, init)
      .then((r) => {
        return r.json().then(
          (j) => { return { ok: r.ok, body: j }; },
          () => { return { ok: r.ok, body: {} }; }
        );
      })
      .then((res) => {
        if (res.ok && res.body && res.body.ok) {
          if (window.MOForms) window.MOForms.done(form);
          // A new Daily Liturgy subscriber goes straight to the welcome
          // survey, carrying the key mo-kit minted in place of the Ghost
          // sign-in they do not have. Fragment, not query: it stays out of
          // server logs and Referer headers. Not when confirmation is
          // pending, or they would never see "check your inbox".
          const key = kind === "newsletter" && res.body.surveyKey;
          if (key && !res.body.pending && /^[A-Za-z0-9_.-]{20,600}$/.test(key)) {
            // A fixed same-site path, and the key is checked above: MOSafeRedirect only admits Stripe hosts
            // eslint-disable-next-line no-restricted-syntax -- same-origin /welcome/, not a worker-supplied URL
            window.location.assign(`/welcome/#k=${key}`);
            return;
          }
          renderSuccess(form, kind, res.body);
        } else {
          const msg = (res.body && res.body.error) || "Something went wrong. Try again.";
          setStatus(status, msg, true);
          if (submitBtn) submitBtn.disabled = false;
          resetTurnstile(form);
        }
      })
      .catch((err) => {
        // "Couldn't reach the server" was true and useless: it named no
        // cause the sender could act on, and the usual cause here is a
        // blocker catching the mo-forms workers.dev host, which the
        // sender can fix in about two clicks. MONet returns "" for a
        // non-network failure (a bug in the .then handlers above lands
        // in this same catch), so that keeps the old wording.
        const netMsg = window.MONet && window.MONet.describe(err, "this form");
        setStatus(status, netMsg || "Couldn't reach the server. Try again.", true);
        if (submitBtn) submitBtn.disabled = false;
        resetTurnstile(form);
      });
  }

  // Turnstile tokens are single-use server-side. On any failed submit,
  // discard the cached token and ask the widget for a fresh one so the
  // visitor can retry without seeing "bot check expired" on the next
  // attempt.
  function resetTurnstile(form) {
    tokenByForm.delete(form);
    const wrap = form.querySelector("[data-turnstile-wrap]");
    if (wrap && window.turnstile) {
      try { window.turnstile.reset(wrap); } catch (_) { /* ignore */ }
    }
  }

  // A field with data-error="<id>" shows that line while it is invalid,
  // in place of the browser's bubble. The line is tied to the field only
  // while shown: aria-describedby would read a hidden line too.
  function markField(field) {
    const line = document.getElementById(field.getAttribute("data-error"));
    const bad = !field.validity.valid;
    line.hidden = !bad;
    if (bad) {
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", line.id);
    } else {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
    return bad;
  }

  function showFieldErrors(form) {
    const bad = Array.from(form.querySelectorAll("[data-error]")).filter(markField);
    if (bad.length) bad[0].focus();
    return bad.length > 0;
  }

  // Clears a field's error as soon as the visitor has fixed it.
  document.addEventListener("input", (e) => {
    const field = e.target;
    if (field && field.matches && field.matches("[data-site-form] [data-error][aria-invalid]")) markField(field);
  });

  function renderSuccess(form, kind, resBody) {
    // A form can carry its own thank-you beside it, so its words stay in
    // the template with the rest of the page.
    const own = form.parentNode.querySelector("[data-form-success]");
    if (own) {
      form.remove();
      own.hidden = false;
      own.focus();
      return;
    }
    const success = document.createElement("div");
    success.className = "site-form-success";
    success.setAttribute("role", "status");
    const titles = {
      contact: "Thanks — message sent.",
      sponsorship: "Thanks — inquiry received.",
      "writers-meetings": "You're on the list.",
      gathering: "Thanks. You're counted.",
    };
    const bodies = {
      contact: "We'll be in touch soon.",
      sponsorship: "We'll follow up with rates and availability shortly.",
      "writers-meetings": "We'll send the Zoom link and the essay before the first meeting you picked.",
      gathering: "We'll email you the details once the plans are set.",
    };
    const eyebrows = { "writers-meetings": "Registered" };
    let eyebrow = eyebrows[kind] || "Sent";
    let title = titles[kind] || "Thanks — submission received.";
    let body = bodies[kind] || "We'll read your essay and be in touch within two weeks.";
    if (kind === "newsletter") {
      // Double opt-in returns pending:true — tell them to confirm. The
      // single-opt-in fallback (no Kit form configured) returns pending:false.
      if (resBody && resBody.pending) {
        eyebrow = "Almost there";
        title = "Check your inbox.";
        body = "We sent a confirmation link. Click it and the daily devotional starts arriving each morning.";
      } else {
        eyebrow = "You're in";
        title = "Welcome.";
        body = "The daily devotional will arrive in your inbox each morning.";
      }
    }
    success.innerHTML =
      `<p class="eyebrow">${eyebrow}</p>` +
      `<h3><em>${title}</em></h3>` +
      `<p>${body}</p>`;
    // Make the success block programmatically focusable and move focus to
    // it so keyboard / screen-reader users aren't dropped to <body> when
    // the form they were in is removed from the DOM.
    success.setAttribute("tabindex", "-1");
    form.parentNode.replaceChild(success, form);
    try { success.focus(); } catch (_) { /* ignore */ }
  }

  function setStatus(el, msg, isError) {
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("is-error", !!isError);
  }
})();
