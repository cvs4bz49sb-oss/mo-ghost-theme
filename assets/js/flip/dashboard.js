/* The member dashboard, 2027 design (partials/flip/dashboard-new.hbs).
   Loaded defer inside {{#> flip/new}}; does nothing unless html.flip-2027.

   Today's scripts still fill every hook this page shares with the live one
   (greeting, banners, the editors' question, This week, the admin link,
   New on Mere Orthodoxy, Refer a friend, Site theme, the address editor,
   the journal status, notifications). This file does what the new design
   adds or lays out differently:

     masthead      the date, the church-year week and its Collect
                   (window.MOLiturgical, assets/data/collects.json), the
                   Daily Office by the hour, Continue in The Faith Received
                   (fr_recent, which the reader writes)
     state         which member this is, from Ghost's uncached
                   /members/api/member/ and the labels mo-kit /member-profile
                   returns (cached by member-profile.js in sessionStorage)
     ledger        Your membership: renewal, price, card, where the Journal
                   ships, gifts, all read here so none of it is in the HTML
     organization  the shelf, from window.MOOrgFeed (org-feed.js)
     library       Bookmarks, Commonplace Book, Reading history and The Faith
                   Received inline, from mo-kit, with remove
     lifetime      the two memberships a lifetime member can give
     extras        the newest replay, episode dates, the theme swatch label,
                   the Join price toggle

   Member data stays in the page: nothing here logs it, puts it in a URL or
   writes it anywhere but the session cache member-profile.js already keeps. */
(() => {
  "use strict";

  const root = document.querySelector("[data-fd]");
  if (!root || !document.documentElement.classList.contains("flip-2027")) return;

  const { body } = document;
  const KIT = (body.getAttribute("data-kit-worker-url") || "").replace(/\/$/, "");
  const API = ((document.querySelector('meta[name="mo-api-base"]') || {}).content || "").replace(/\/$/, "");
  const EMAIL = body.getAttribute("data-member-email") || "";
  const STATUS = body.getAttribute("data-member-status") || "";
  const LIFETIME = !!body.getAttribute("data-member-lifetime");
  const DAY = 24 * 60 * 60 * 1000;

  const $ = (sel, el = root) => el.querySelector(sel);
  const $$ = (sel, el = root) => Array.from(el.querySelectorAll(sel));

  function make(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function okJson(r) {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }

  function authed(url, opts) {
    if (!window.MOAuth) return Promise.reject(new Error("MOAuth missing"));
    return window.MOAuth.fetch(url, { method: "GET", mode: "cors", credentials: "omit", ...opts });
  }

  function post(url, data) {
    return authed(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  const kit = (path) => (KIT ? authed(KIT + path).then(okJson) : Promise.reject(new Error("mo-kit not configured")));

  function link(a, url, fallback) {
    if (window.MOSafeHref) window.MOSafeHref.set(a, url, fallback);
    else a.setAttribute("href", fallback);
  }

  function safeImg(url) {
    return !!url && !!window.MOSafeHref && window.MOSafeHref.isSafe(url);
  }

  // SQLite CURRENT_TIMESTAMP is UTC with a space; everything else is ISO.
  function parseTime(value) {
    if (!value) return null;
    const m = String(value).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?!.*[Z+])/);
    const d = new Date(m ? `${m[1]}T${m[2]}Z` : value);
    return isNaN(d.getTime()) ? null : d;
  }

  function dayMonth(d) {
    const opts = { month: "long", day: "numeric" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    return d.toLocaleDateString("en-US", opts);
  }
  const longDate = (d) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const monthYear = (d) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  function stamp(value, verb) {
    const d = parseTime(value);
    if (!d) return "";
    if (d.toDateString() === new Date().toDateString()) return `${verb} today`;
    return `${verb} ${dayMonth(d)}`;
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const XPATH = "M4 4l8 8M12 4l-8 8";
  function removeButton(label) {
    const b = make("button", "fd-ro-x");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${XPATH}"/></svg>`;
    return b;
  }

  /* ── Masthead ──────────────────────────────────────────────── */

  function masthead() {
    const now = new Date();
    $$("[data-fd-today]").forEach((el) => {
      el.textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    });
    const office = $("[data-fd-office]");
    // dashboard-prayer.js opens Evening Prayer from 4 PM.
    if (office) office.textContent = now.getHours() >= 16 ? "Evening Prayer" : "Morning Prayer";

    const L = window.MOLiturgical;
    const btn = $("[data-fd-week]");
    const label = btn && L && L.computeWeekLabel ? L.computeWeekLabel(now) : "";
    if (label) {
      $("[data-fd-week-label]").textContent = /Week (of|after)/.test(label) && !/^The /.test(label) ? `The ${label}` : label;
      btn.hidden = false;
      const box = $("#fd-hd-collect");
      const text = $("[data-fd-collect]");
      let loaded = false;
      let loading = false;
      btn.addEventListener("click", () => {
        const opening = box.hidden;
        box.hidden = !opening;
        btn.setAttribute("aria-expanded", String(opening));
        if (!opening || loaded || loading) return;
        loading = true;
        text.textContent = "Loading the Collect.";
        const path = "/assets/data/collects.json";
        fetch(window.moAssetUrl ? window.moAssetUrl(path) : path)
          .then(okJson)
          .then((collects) => {
            loaded = true;
            text.textContent = collects[label] || "The Collect for this week is not in our set yet.";
          })
          .catch((err) => {
            console.error("collect fetch failed", err && err.message);
            text.textContent = "Could not load the Collect. Close this and open it again to retry.";
          })
          .finally(() => { loading = false; });
      });
    }

    const cont = $("[data-fd-continue]");
    if (cont) {
      let recent = [];
      try {
        recent = JSON.parse(localStorage.getItem("fr_recent") || "[]");
      } catch (err) {
        console.warn("fr_recent unreadable", err && err.message);
      }
      const last = Array.isArray(recent)
        ? recent.find((r) => r && r.title && typeof r.url === "string" && r.url.indexOf("/the-faith-received/") === 0)
        : null;
      if (last) {
        link(cont, last.url, "/the-faith-received/");
        $("[data-fd-continue-k]").textContent = "Continue in The Faith Received";
        $("[data-fd-continue-t]").textContent = last.author ? `${last.title} by ${last.author}` : last.title;
      }
    }
  }

  /* ── Who this member is ────────────────────────────────────── */

  const LIVE = ["active", "trialing", "past_due", "unpaid"];

  function ghostMember() {
    return fetch("/members/api/member/", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok && r.status !== 204 ? r.json() : null));
  }

  // The cache member-profile.js keeps (same key, same 30 minutes).
  function memberProfile() {
    const key = `mo-member-profile:${EMAIL}`;
    try {
      const hit = JSON.parse(sessionStorage.getItem(key) || "null");
      if (hit && Date.now() - hit.at < 30 * 60 * 1000) return Promise.resolve(hit.data);
    } catch (err) { /* storage blocked: ask the worker */ }
    return kit("/member-profile").then((data) => {
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (err) { /* storage blocked */ }
      return data;
    });
  }

  function currentSub(member) {
    const subs = (member && member.subscriptions) || [];
    return subs.find((s) => s.status === "active") || subs.find((s) => LIVE.indexOf(s.status) >= 0) || null;
  }

  function endedSub(member) {
    const subs = ((member && member.subscriptions) || []).filter((s) => s.status === "canceled" || s.status === "incomplete_expired");
    subs.sort((a, b) => (parseTime(b.current_period_end) || 0) - (parseTime(a.current_period_end) || 0));
    return subs[0] || null;
  }

  // Precedence from the live comp-reason rule (screen.css, "Dashboard:
  // comp reason"): institution, lifetime, gift, then the rest.
  function stateOf(member, labels) {
    const has = (name) => labels.indexOf(name) >= 0;
    const institution = labels.some((l) => l.indexOf("institution:") === 0) || has("source:institutional");
    const lifetime = LIFETIME || has("tier:lifetime") || has("source:lifetime") || has("tier:gift-lifetime");
    const status = (member && member.status) || STATUS;
    if (status === "free") return endedSub(member) ? "lapsed" : "free";
    if (institution && status === "comped") return "institution";
    if (lifetime) return "lifetime";
    if (status === "gift" || (status === "comped" && has("source:gift"))) return "gift";
    if (status === "comped") return "comped";
    const sub = currentSub(member);
    return sub && sub.plan && sub.plan.interval === "month" ? "monthly" : "annual";
  }

  // The live dashboard's complimentary-reason sentences.
  function compReason(labels) {
    const has = (name) => labels.indexOf(name) >= 0;
    if (labels.some((l) => l.indexOf("tier:student-") === 0) || has("source:student")) return "You have a student membership.";
    if (has("source:substack") || has("tier:substack")) return "You support Mere Orthodoxy through Substack.";
    if (has("source:patreon") || has("patreon-active")) return "You support Mere Orthodoxy through Patreon.";
    if (has("source:hubspot-migration")) return "Your membership moved over from our previous system, which still handles your billing.";
    return "Our staff set up your membership.";
  }

  function money(amount, currency) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: (currency || "USD").toUpperCase(),
        minimumFractionDigits: amount % 100 ? 2 : 0,
      }).format(amount / 100);
    } catch (err) {
      return `$${Math.round(amount / 100)}`;
    }
  }

  function setRow(name, value, scope) {
    $$(`[data-fd-row="${name}"]`, scope || root).forEach((row) => {
      if (!value) { row.hidden = true; return; }
      row.querySelector("dd").textContent = value;
      row.hidden = false;
    });
  }

  function setLine(sel, value) {
    $$(sel).forEach((el) => {
      el.textContent = value || "";
      el.hidden = !value;
    });
  }

  let state = root.getAttribute("data-state") || "annual";
  let stateKnown = false;
  const waiting = [];
  const afterState = (fn) => (stateKnown ? fn(state) : waiting.push(fn));

  function resolveState() {
    const ledger = $("[data-fd-ledger]");
    Promise.all([
      ghostMember().catch((err) => { console.warn("member read failed", err && err.message); return null; }),
      memberProfile().catch((err) => { console.warn("member profile failed", err && err.message); return null; }),
    ]).then(([member, profile]) => {
      const labels = (profile && Array.isArray(profile.labels)) ? profile.labels : [];
      state = stateOf(member, labels);
      root.setAttribute("data-state", state);
      fillLedger(member, profile, labels);
    }).finally(() => {
      if (ledger) ledger.removeAttribute("aria-busy");
      stateKnown = true;
      waiting.splice(0).forEach((fn) => fn(state));
    });
  }

  function fillLedger(member, profile, labels) {
    const since = profile && /^(\d{4})-(\d{2})-(\d{2})$/.exec(profile.since || "");
    setLine("[data-fd-since]", since ? `Member since ${monthYear(new Date(Number(since[1]), Number(since[2]) - 1, Number(since[3])))}` : "");

    const sub = currentSub(member);
    if (sub && (state === "annual" || state === "monthly")) {
      const end = parseTime(sub.current_period_end);
      const amount = sub.plan && typeof sub.plan.amount === "number" ? sub.plan.amount : null;
      let renews = "";
      if (amount === 0) renews = "Billed through our previous system";
      else if (end && sub.cancel_at_period_end) renews = `Ends ${longDate(end)}. It will not renew.`;
      else if (end) renews = amount ? `${longDate(end)} at ${money(amount, sub.plan.currency)}` : longDate(end);
      setRow("renews", renews);
      const last4 = sub.default_payment_card_last4;
      setRow("card", last4 && /^\d{4}$/.test(last4) ? `Card ending ${last4}` : "");
    }
    if (sub && (state === "gift" || state === "comped")) {
      const end = parseTime(sub.current_period_end);
      setRow("through", end ? longDate(end) : "");
    }
    if (state === "comped") setLine("[data-fd-why]", compReason(labels));

    if (state === "free") {
      const created = member && parseTime(member.created_at);
      setLine("[data-fd-subscribed]", created ? `Subscribed since ${monthYear(created)}` : "");
      kit("/preferences").then((data) => {
        const p = (data && data.preferences) || {};
        const digest = [p.daily && "daily", p.digest && "weekly"].filter(Boolean).join(" and ");
        const names = [digest && `The Mere O Digest (${digest})`, p.liturgy && "The Daily Liturgy", p.mailbag && "The Mailbag"].filter(Boolean);
        setRow("emails", names.length ? names.join(names.length === 2 ? " and " : ", ") : "None right now");
      }).catch((err) => console.warn("email preferences failed", err && err.message));
    }

    if (state === "lapsed") {
      const ended = endedSub(member);
      const end = ended && parseTime(ended.current_period_end);
      const start = ended && parseTime(ended.start_date);
      setRow("ended", end ? longDate(end) : "");
      $$("[data-fd-ended]").forEach((el) => { el.textContent = end ? ` on ${longDate(end)}` : ""; });
      const kind = ended && ended.plan && ended.plan.interval === "month" ? "Monthly" : "Annual";
      setLine("[data-fd-span]", start && end ? `${kind} member from ${start.getFullYear()} to ${end.getFullYear()}` : "");
    }
  }

  /* ── Where the Journal ships (the ledger line) ─────────────── */

  function shipsTo() {
    const form = $("[data-address-form]");
    const place = (a) => {
      if (!a || !a.city) return "";
      let where = [a.city, a.state].filter(Boolean).join(", ");
      if (a.country && a.country !== "US" && form) {
        const opt = Array.from(form.elements.namedItem("country").options).find((o) => o.value === a.country);
        if (opt) where += `, ${opt.textContent}`;
      }
      return where;
    };
    if (!API || STATUS === "free") return;
    authed(`${API}/api/member/address`).then(okJson)
      .then((data) => setRow("ships", data && data.found ? place(data.address) : "No address on file"))
      .catch((err) => console.warn("address read failed", err && err.message));
    // dashboard-address.js saves the form; once it says Saved, the ledger
    // takes the place from what was sent.
    const saved = $("[data-address-success]");
    if (form && saved && "MutationObserver" in window) {
      new MutationObserver(() => {
        if (saved.hidden) return;
        const v = (n) => (form.elements.namedItem(n) || {}).value || "";
        setRow("ships", place({ city: v("city"), state: v("state"), country: v("country") }));
      }).observe(saved, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  /* ── Saved ids (shared by the shelf's Save and The Faith Received tab) ── */

  let savedIdsP = null;
  function savedIds() {
    savedIdsP = savedIdsP || kit("/bookmarks?ids_only=1").then((d) => ({
      postIds: (d && d.postIds) || [],
      itemIds: (d && d.itemIds) || [],
    }));
    return savedIdsP;
  }

  function saveButton(title, postId) {
    const b = make("button", "fd-bm");
    b.type = "button";
    b.innerHTML = '<svg class="fd-bm-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10v17l-5-4-5 4z"/></svg><span class="fd-bm-l"><span class="fd-bm-off">Save</span><span class="fd-bm-on">Saved</span></span>';
    let on = false;
    let busy = false;
    const paint = () => {
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", on ? `Remove ${title} from your bookmarks` : `Save ${title} for later`);
    };
    paint();
    savedIds().then((ids) => { on = ids.postIds.indexOf(postId) >= 0; paint(); }).catch(() => {});
    b.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      on = !on;
      paint();
      post(KIT + (on ? "/bookmarks/add" : "/bookmarks/remove"), { postId })
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); })
        .catch((err) => { console.warn("bookmark failed", err && err.message); on = !on; paint(); })
        .finally(() => { busy = false; });
    });
    return b;
  }

  /* ── The organization's shelf ──────────────────────────────── */

  const SHOWN = 3;

  function orgItemUrl(item) {
    return item.content_type === "podcast"
      ? `/podcasts/${item.show_slug || "mere-fidelity"}/#ep-${String(item.content_id || "").replace("podcast:", "")}`
      : `/${item.slug || ""}`;
  }

  function orgItem(item, isNew) {
    const li = make("li", "fd-og-i");
    const url = orgItemUrl(item);
    const title = item.title || item.content_id || "";

    const plate = make("a", "fd-og-pl fd-ph");
    link(plate, url, "/dashboard/institution/");
    plate.tabIndex = -1;
    plate.setAttribute("aria-hidden", "true");
    if (safeImg(item.feature_image)) {
      const img = make("img");
      img.src = window.MOSafeHref.picture(item.feature_image);
      img.alt = "";
      img.loading = "lazy";
      plate.appendChild(img);
    } else {
      plate.classList.add("fd-nw-pl--empty");
      plate.textContent = "¶";
    }
    li.appendChild(plate);

    const tx = make("div", "fd-og-tx");
    const meta = make("p", "fd-og-m");
    if (isNew) meta.appendChild(make("span", "fd-og-new", "New"));
    const when = window.MOOrgFeed.parseTime(item.pushed_at);
    const d = item.discussion || {};
    const bits = [when ? `Shared ${dayMonth(when)}` : "", d.circle && d.circle.name ? `Sent to ${d.circle.name}` : ""].filter(Boolean);
    meta.appendChild(document.createTextNode(bits.join(" · ")));
    tx.appendChild(meta);

    const h3 = make("h3");
    const a = make("a", "", title);
    link(a, url, "/dashboard/institution/");
    h3.appendChild(a);
    tx.appendChild(h3);
    if (item.byline) tx.appendChild(make("p", "fd-og-by", item.byline));

    if (d.comment) {
      const note = make("blockquote", "fd-og-note");
      note.appendChild(make("p", "", d.comment));
      if (d.comment_by) note.appendChild(make("footer", "", `A note from ${d.comment_by}`));
      tx.appendChild(note);
    }

    const act = make("div", "fd-og-act");
    const read = make("a", "fd-btn fd-btn-solid", "Read");
    link(read, url, "/dashboard/institution/");
    act.appendChild(read);
    // Essays only: a pushed episode has no Ghost post id to save.
    if (KIT && item.content_type !== "podcast" && /^[a-f0-9]{24}$/i.test(item.content_id || "")) {
      act.appendChild(saveButton(title, item.content_id));
    }
    if (d.id != null) {
      const talk = make("a", "fd-lk");
      talk.href = `/dashboard/institution/?discussion=${encodeURIComponent(d.id)}`;
      let words = d.count ? plural(d.count, "comment", "comments") : "Start the discussion";
      if (d.following && d.unread > 0) words += `, ${d.unread} new`;
      talk.textContent = words;
      act.appendChild(talk);
    }
    tx.appendChild(act);
    li.appendChild(tx);
    return li;
  }

  let orgName = "";
  function orgShelf() {
    const template = $("[data-fd-org]");
    if (!template) return;
    const start = () => {
      if (!window.MOOrgFeed || !window.MOSafeHref) return;
      window.MOOrgFeed.load().then((institutions) => {
        let last = template;
        institutions.forEach((inst, i) => {
          const band = i === 0 ? template : template.cloneNode(true);
          if (i > 0) {
            const h = band.querySelector("h2");
            h.id = `fd-og-h-${i}`;
            band.setAttribute("aria-labelledby", h.id);
            last.after(band);
          }
          last = band;
          const name = inst.name || "your organization";
          if (!orgName) orgName = inst.name || "";
          band.querySelector("[data-fd-org-name]").textContent = name;
          const items = (inst.curated || []).slice().sort((a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at)));
          const list = band.querySelector("[data-fd-org-list]");
          list.textContent = "";
          items.slice(0, SHOWN).forEach((item, n) => list.appendChild(orgItem(item, n < inst.unseenCount)));
          const fresh = band.querySelector("[data-fd-org-new]");
          fresh.hidden = !inst.unseenCount;
          fresh.querySelector("b").textContent = `${inst.unseenCount} new`;
          band.querySelector("[data-fd-org-all]").textContent = `See all ${plural(items.length, "pick", "picks")} from ${name}`;
          band.hidden = false;
          watchSeen(list, inst);
        });
        if (orgName) $$("[data-fd-provided]").forEach((el) => { el.textContent = `Provided by ${orgName}`; });
      }).catch((err) => console.warn("organization shelf", err && err.message));
    };
    // org-feed.js is deferred after this file (partials/app-tabbar.hbs).
    if (window.MOOrgFeed) start();
    else document.addEventListener("DOMContentLoaded", start);
  }

  // A second with the newest pick half on screen counts as a view, as on the
  // live box. The first pick, not the list: three picks with thumbnails are
  // taller than a phone, so the whole list is never half in view.
  function watchSeen(list, inst) {
    const first = list.firstElementChild;
    if (!first || !("IntersectionObserver" in window)) return;
    let timer = null;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        timer = timer || setTimeout(() => {
          io.disconnect();
          window.MOOrgFeed.markSeen(inst, "dashboard_box");
        }, 1000);
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: 0.5 });
    io.observe(first);
  }

  /* ── Your library ──────────────────────────────────────────── */

  const counts = {};
  const LIMIT = { bookmarks: 5, commonplace: 4, history: 6, tfr: 4 };
  const EMPTY = {
    bookmarks: "No bookmarks yet. Tap the bookmark icon on any essay, episode or devotional to save it here.",
    commonplace: "No passages kept yet. Highlight any text in an essay and tap Save to start your Commonplace Book.",
    history: "Nothing read yet. Read an essay for a minute or to the end and it appears here.",
    tfr: "No works saved yet. Save a work from The Faith Received and it appears here.",
  };
  const FAILED = "This list could not be loaded just now. Reload the page to try again.";

  function setCount(kind, n) {
    counts[kind] = n;
    $$(`[data-fd-count="${kind}"]`).forEach((el) => { el.textContent = String(n); });
    const all = $(`[data-fd-all="${kind}"]`);
    if (all) all.hidden = !n;
    const empty = $(`[data-fd-empty="${kind}"]`);
    if (empty && !n) { empty.textContent = EMPTY[kind]; empty.hidden = false; }
    keptLine();
  }

  function failed(kind) {
    const empty = $(`[data-fd-empty="${kind}"]`);
    if (empty) { empty.textContent = FAILED; empty.hidden = false; }
  }

  function keptLine() {
    if (counts.bookmarks == null || counts.commonplace == null) return;
    setRow("kept", `${plural(counts.bookmarks, "bookmark", "bookmarks")} and ${plural(counts.commonplace, "passage", "passages")}`);
  }

  function removeWith(btn, li, kind, path, payload) {
    btn.disabled = true;
    post(KIT + path, payload)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        li.remove();
        setCount(kind, Math.max(0, (counts[kind] || 1) - 1));
      })
      .catch((err) => {
        console.warn(`${kind} remove failed`, err && err.message);
        btn.disabled = false;
      });
  }

  function entryMeta(entry) {
    if (entry.type === "podcast" || /^podcast:/.test(entry.itemId || "")) return ["Podcast", entry.label].filter(Boolean).join(" · ");
    if (entry.type === "devotional") return entry.label || "The Daily Liturgy";
    const author = entry.primary_author && entry.primary_author.name;
    const minutes = entry.reading_time ? `${entry.reading_time} min` : "";
    if (author || minutes) return [author, minutes].filter(Boolean).join(" · ");
    return (entry.primary_tag && entry.primary_tag.name) || "";
  }

  function essayRow(kind, entry) {
    const li = make("li");
    const title = entry.title || entry.slug || "";
    const a = make("a", "fd-ro-a");
    link(a, entry.url || `/${entry.slug || ""}/`, "/dashboard/");
    const square = entry.type === "podcast" || entry.type === "devotional" || /^(podcast|devotional):/.test(entry.itemId || "");
    const plate = make("span", square ? "fd-ro-pl fd-sq" : "fd-ro-pl fd-ph");
    const src = entry.feature_image || entry.image;
    if (safeImg(src)) {
      const img = make("img");
      img.src = window.MOSafeHref.picture(src);
      img.alt = "";
      img.loading = "lazy";
      plate.appendChild(img);
    }
    const tx = make("span", "fd-ro-tx");
    tx.append(make("span", "fd-ro-t", title), make("span", "fd-ro-m", entryMeta(entry)));
    a.append(plate, tx);
    const side = make("span", "fd-ro-side", kind === "history" ? stamp(entry.readAt, "Read") : stamp(entry.savedAt, "Saved"));
    const x = removeButton(`Remove ${title}`);
    x.addEventListener("click", () => {
      if (kind === "history") removeWith(x, li, kind, "/history/remove", { postId: entry.postId });
      else removeWith(x, li, kind, "/bookmarks/remove", entry.itemId ? { itemId: entry.itemId } : { postId: entry.postId });
    });
    li.append(a, side, x);
    return li;
  }

  function passageRow(entry) {
    const li = make("li", "fd-cp");
    const q = make("blockquote");
    q.appendChild(make("p", "", entry.text || ""));
    li.appendChild(q);
    if (entry.sourceTitle) {
      const src = make("p", "fd-cp-src", "From ");
      const a = make("a", "", entry.sourceTitle);
      link(a, entry.sourceUrl, "#");
      src.appendChild(a);
      if (entry.sourceAuthor) src.appendChild(document.createTextNode(` by ${entry.sourceAuthor}`));
      li.appendChild(src);
    }
    const side = make("p", "fd-cp-side");
    side.appendChild(make("span", "", stamp(entry.savedAt, "Kept")));
    if (window.MOQuoteCard && typeof window.MOQuoteCard.openDialog === "function") {
      const share = make("button", "fd-cp-act", "Share as image");
      share.type = "button";
      share.addEventListener("click", () => window.MOQuoteCard.openDialog({
        brand: "mo", quote: entry.text || "", author: entry.sourceAuthor || "", cite: entry.sourceTitle || "", url: entry.sourceUrl || "",
      }));
      side.appendChild(share);
    }
    // A kept passage is the reader's own words of choosing: ask once before
    // it goes, as the full Commonplace page does.
    const x = removeButton("Remove this passage");
    let confirming = null;
    x.addEventListener("click", () => {
      if (!confirming) {
        x.classList.add("is-confirming");
        x.textContent = "Remove?";
        x.setAttribute("aria-label", "Confirm: remove this passage");
        confirming = setTimeout(() => {
          confirming = null;
          x.classList.remove("is-confirming");
          x.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${XPATH}"/></svg>`;
          x.setAttribute("aria-label", "Remove this passage");
        }, 3000);
        return;
      }
      clearTimeout(confirming);
      removeWith(x, li, "commonplace", "/commonplace/remove", { id: entry.id });
    });
    side.appendChild(x);
    li.appendChild(side);
    return li;
  }

  function fillList(kind, list, rowOf) {
    const mount = $(`[data-fd-list="${kind}"]`);
    if (!mount) return;
    mount.textContent = "";
    list.slice(0, LIMIT[kind]).forEach((entry) => mount.appendChild(rowOf(entry)));
    setCount(kind, list.length);
  }

  let tfrIds = null;
  let tfrDrawn = false;

  function library() {
    if (!KIT || !window.MOAuth) return;
    kit("/bookmarks").then((d) => fillList("bookmarks", (d && d.bookmarks) || [], (e) => essayRow("bookmarks", e)))
      .catch((err) => { console.warn("bookmarks failed", err && err.message); failed("bookmarks"); });
    kit("/commonplace").then((d) => fillList("commonplace", (d && d.entries) || [], passageRow))
      .catch((err) => { console.warn("commonplace failed", err && err.message); failed("commonplace"); });
    kit("/history?limit=500").then((d) => fillList("history", (d && d.history) || [], (e) => essayRow("history", e)))
      .catch((err) => { console.warn("history failed", err && err.message); failed("history"); });
    savedIds().then((ids) => {
      tfrIds = ids.postIds.filter((id) => /^tfr:/.test(id));
      setCount("tfr", tfrIds.length);
      const tab = $('[data-fd-tab="tfr"]');
      if (tab && tab.getAttribute("aria-selected") === "true") drawTfr();
    }).catch((err) => { console.warn("saved works failed", err && err.message); failed("tfr"); });

    let kept = [];
    try { kept = JSON.parse(localStorage.getItem("fr_notebook") || "[]"); } catch (err) { kept = []; }
    if (Array.isArray(kept) && kept.length) {
      $("[data-fd-notebook-n]").textContent = plural(kept.length, "passage", "passages");
      $("[data-fd-notebook]").hidden = false;
    }
  }

  // The work titles live in the library's catalogues, which only
  // faith-corpora.js reads. It is 70 KB, so it loads the first time the tab
  // opens, and only the catalogues the newest four works need are fetched.
  function corpora() {
    if (window.MOCorpora) return Promise.resolve(window.MOCorpora);
    const src = root.getAttribute("data-corpora-src") || "";
    if (!/^\/assets\/js\/faith-corpora\.js(\?|$)/.test(src)) return Promise.reject(new Error("no catalogue script"));
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => (window.MOCorpora ? resolve(window.MOCorpora) : reject(new Error("MOCorpora missing")));
      s.onerror = () => reject(new Error("faith-corpora.js failed"));
      document.head.appendChild(s);
    });
  }

  function drawTfr() {
    if (tfrDrawn || !tfrIds) return;
    tfrDrawn = true;
    const wants = tfrIds.slice(0, LIMIT.tfr).map((id) => {
      const parts = id.split(":");
      return { id, corpus: parts[1] || "tfr", work: parts.slice(2).join(":") };
    }).filter((w) => w.work);
    if (!wants.length) return;
    // Same fallbacks as the full page (page/faith-bookmarks.js): a "tfr" id
    // the Latin Library lacks is a confession or one of our own editions.
    const look = (MO) => {
      const ids = [...new Set(wants.map((w) => w.corpus))];
      if (ids.indexOf("tfr") >= 0) ids.push("confessions", "mo");
      return Promise.all(ids.map((c) => MO.load(c).then((works) => [c, works]).catch(() => [c, []])))
        .then((pairs) => new Map(pairs.map(([c, works]) => [c, new Map((works || []).map((w) => [String(w.id), w]))])));
    };
    corpora().then(look).catch((err) => { console.warn("catalogues failed", err && err.message); return new Map(); }).then((cats) => {
      const mount = $('[data-fd-list="tfr"]');
      mount.textContent = "";
      wants.forEach((w) => {
        const tries = w.corpus === "tfr" ? ["tfr", "confessions", "mo"] : [w.corpus];
        let hit = null;
        tries.some((c) => { hit = (cats.get(c) || new Map()).get(w.work) || null; return !!hit; });
        const li = make("li");
        const a = make("a");
        const c = w.corpus !== "tfr" ? `c=${encodeURIComponent(w.corpus)}&` : "";
        link(a, hit && hit.url ? hit.url : `/the-faith-received/reader/?${c}w=${encodeURIComponent(w.work)}`, "/dashboard/faith-received/");
        const title = (hit && hit.title) || w.work;
        a.append(make("span", "fd-tf-t", title), make("span", "fd-tf-a", (hit && hit.author) || ""));
        const x = removeButton(`Remove ${title}`);
        x.addEventListener("click", () => removeWith(x, li, "tfr", "/bookmarks/remove", { postId: w.id }));
        li.append(a, make("span", "fd-ro-side"), x);
        mount.appendChild(li);
      });
    });
  }

  function tabs() {
    const list = $$("[data-fd-tab]");
    const select = (tab, focus) => {
      list.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
      if (tab.getAttribute("data-fd-tab") === "tfr") drawTfr();
    };
    list.forEach((t, i) => {
      t.addEventListener("click", () => select(t, false));
      t.addEventListener("keydown", (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
        if (to == null) return;
        e.preventDefault();
        select(list[(to + list.length) % list.length], true);
      });
    });
  }

  /* ── Lifetime members: two memberships to give ─────────────── */

  function lifetimeGift() {
    const box = $("[data-fd-gift]");
    if (!box || !API || !window.MOAuth) return;
    const form = $("[data-fd-gift-form]", box);
    const left = $("[data-fd-gift-left]", box);
    const list = $("[data-fd-gift-list]", box);
    const err = $("[data-fd-gift-error]", box);
    const done = $("[data-fd-gift-done]", box);
    let used = 0;

    const row = (g) => {
      const li = make("li");
      const ended = g.status === "expired";
      li.append(make("b", "", g.recipient_name || g.recipient_email || ""), make("span", ended ? "" : "fd-ok", ended ? "Ended" : "Active"));
      const sent = parseTime(g.granted_at);
      li.appendChild(make("span", "", sent ? `Sent ${dayMonth(sent)}` : "Sent today"));
      return li;
    };
    const show = (remaining) => {
      left.textContent = String(remaining);
      form.hidden = remaining <= 0;
      setRow("gifts", `${remaining} of ${remaining + used} left`);
    };

    authed(`${API}/api/lifetime-gift/status`).then(okJson).then((data) => {
      // The worker decides who may give (tier:lifetime); never the page.
      if (!data || !data.eligible) return;
      const gifts = data.gifts || [];
      used = gifts.length;
      gifts.forEach((g) => list.appendChild(row(g)));
      $("[data-fd-gift-address]", box).hidden = data.asks_address !== true;
      show(data.credits_remaining || 0);
      box.hidden = false;
    }).catch((e) => console.warn("lifetime gifts failed", e && e.message));

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      err.hidden = true;
      done.hidden = true;
      const email = (form.elements.namedItem("recipient_email").value || "").trim();
      const name = (form.elements.namedItem("recipient_name").value || "").trim();
      if (!email) return;
      const btn = form.querySelector("button");
      btn.disabled = true;
      post(`${API}/api/lifetime-gift`, { recipient_email: email, recipient_name: name })
        .then((r) => r.json().catch(() => ({})).then((b) => ({ ok: r.ok, b })))
        .then(({ ok, b }) => {
          if (!ok) {
            err.textContent = (b && b.error) || "Something went wrong. Try again.";
            err.hidden = false;
            return;
          }
          if (window.MOForms) window.MOForms.done(form);
          form.reset();
          done.hidden = false;
          used += 1;
          list.prepend(row({ recipient_name: name, recipient_email: email, granted_at: null }));
          show(typeof b.credits_remaining === "number" ? b.credits_remaining : Math.max(0, Number(left.textContent) - 1));
        })
        .catch(() => { err.textContent = "Something went wrong. Try again."; err.hidden = false; })
        .finally(() => { btn.disabled = false; });
    });
  }

  /* ── Smaller pieces ────────────────────────────────────────── */

  // The newest #event post with a video, by the test dashboard-replays.js uses.
  function replay() {
    const tpl = $("template[data-fd-replays]");
    if (!tpl) return;
    const VIDEO = /(youtube\.com\/embed\/|youtu\.be\/|player\.vimeo\.com\/video\/)/;
    const hit = Array.from(tpl.content.querySelectorAll("article[data-slug]"))
      .find((a) => Array.from(a.querySelectorAll("iframe")).some((f) => VIDEO.test(f.getAttribute("src") || "")));
    if (!hit) return;
    const slug = hit.getAttribute("data-slug") || "";
    const when = parseTime(hit.getAttribute("data-published-at"));
    $("[data-fd-replay-t]").textContent = hit.getAttribute("data-title") || "";
    $("[data-fd-replay-d]").textContent = when ? `Recorded ${longDate(when)}` : "";
    $("[data-fd-replay]").hidden = false;
    const watch = $("[data-fd-replay-watch]");
    if (/^[\w-]+$/.test(slug)) watch.href = `/dashboard/replays/#${slug}`;
    watch.hidden = false;
  }

  // The date and length of each show's newest episode. The title, link and
  // Save button are dashboard-whats-new.js's, from the same feed.
  function episodeMeta() {
    const feed = body.getAttribute("data-podcast-feed-url") || "";
    if (!feed) return;
    fetch(`${feed}${feed.indexOf("?") > -1 ? "&" : "?"}limit=3`, { mode: "cors", credentials: "omit", cache: "default" })
      .then(okJson)
      .then((data) => {
        $$("[data-dash-new-slot]").forEach((li) => {
          const out = li.querySelector("[data-fd-ep-meta]");
          const show = data && data[li.getAttribute("data-dash-new-slot")];
          if (!out || !show || !Array.isArray(show.episodes)) return;
          const ep = show.episodes.find((x) => { const t = Date.parse(x.pubDate || ""); return isNaN(t) || t <= Date.now(); });
          if (!ep) return;
          const d = parseTime(ep.pubDate);
          const secs = parseInt(ep.duration, 10);
          out.textContent = [d ? dayMonth(d) : "", secs > 0 ? `${Math.round(secs / 60)} min` : ""].filter(Boolean).join(" · ");
        });
      })
      .catch((err) => console.warn("episode details failed", err && err.message));
  }

  // The swatch label beside Site theme. liturgical-calendar.js owns the select
  // and the season class; this only names what it chose.
  function themeLabel() {
    const sel = $("[data-liturgical-select]");
    const out = $("[data-fd-theme-label]");
    if (!sel || !out) return;
    const NAMES = { advent: "Advent", christmas: "Christmas", epiphany: "Epiphany", lent: "Lent", easter: "Easter", pentecost: "Pentecost", ordinary: "Ordinary Time" };
    const paint = () => {
      const v = sel.value;
      if (v === "auto" && window.MOLiturgical) out.textContent = `Currently: ${NAMES[window.MOLiturgical.computeSeason(new Date())] || "Ordinary Time"}`;
      else out.textContent = NAMES[v] || "Standard colors";
    };
    paint();
    sel.addEventListener("change", paint);
  }

  // This week: dashboard.js fills the days read; this marks today.
  function thisWeek() {
    const day = new Date().getDay();
    const days = $$("[data-reading-dots] li");
    if (day >= 1 && day <= 5 && days[day - 1]) days[day - 1].setAttribute("aria-current", "date");
  }

  function joinToggle() {
    const buttons = $$("[data-fd-bill]");
    buttons.forEach((b) => b.addEventListener("click", () => {
      const bill = b.getAttribute("data-fd-bill");
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $$(".fd-jo [data-annual]").forEach((el) => { el.textContent = el.getAttribute(`data-${bill}`); });
    }));
  }

  /* ── Boot ──────────────────────────────────────────────────── */

  masthead();
  tabs();
  thisWeek();
  themeLabel();
  joinToggle();
  replay();
  episodeMeta();
  orgShelf();
  resolveState();
  shipsTo();
  lifetimeGift();
  // Free subscribers have no library; a lapsed member keeps theirs to read.
  if (STATUS !== "free") library();
  else afterState((s) => { if (s === "lapsed") library(); });
})();
