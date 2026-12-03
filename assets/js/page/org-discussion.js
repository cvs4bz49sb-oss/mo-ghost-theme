/*
 * One pushed piece's private discussion, at /dashboard/institution/?discussion=<id>.
 *
 * The thread checks for new messages every few seconds while the tab is
 * visible. The piece opens beside the chat (on phones, in place of it); a
 * reader selects a passage and quotes it into a message. Everything here is
 * private to the organization, or to one circle and the org's admins: the
 * worker answers 404 to anyone else.
 *
 * Message text is only ever set with textContent. The piece's own page is
 * fetched same-origin and its article body passed through DOMPurify (boot
 * bundle) before it is shown.
 */
(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const discussionId = Number.parseInt(params.get("discussion") || "", 10);
  const root = document.querySelector("[data-org-thread]");
  if (!root || !Number.isInteger(discussionId) || discussionId <= 0) return;

  const apiMeta = document.querySelector('meta[name="mo-api-base"]');
  const apiBase = ((apiMeta && apiMeta.getAttribute("content")) || "").replace(/\/$/, "");

  const POLL_MS = 4000;
  const QUOTE_MAX = 600;
  // Buzzsprout podcast ids for the episode player (as in the podcast-feed worker's SHOWS).
  const BUZZSPROUT = { "mere-fidelity": 2612792, "christians-reading-classics": 2612793, "daily-liturgy": 2624965 };
  const TINTS = ["#e8d8c4", "#d9e2d6", "#ddd9e8", "#efd9d1"];
  const ICON = {
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5c3-1 5.5-.6 8 1 2.5-1.6 5-2 8-1v14c-3-1-5.5-.6-8 1-2.5-1.6-5-2-8-1z"/><path d="M12 6v14"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 18v-5.5C4 8.4 6.2 6 10 5.5v2.4c-2 .5-3 1.8-3 3.6h3V18zm10 0v-5.5c0-4.1 2.2-6.5 6-7v2.4c-2 .5-3 1.8-3 3.6h3V18z"/></svg>',
  };

  const state = {
    d: null, messages: [], lastId: 0, readThrough: 0, following: false, here: 0,
    reading: false, readerLoad: null, quote: "", confirmDelete: null, sending: false,
  };

  const phone = () => window.matchMedia("(max-width: 840px)").matches;
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function api(path, body) {
    const init = { credentials: "omit" };
    if (body) Object.assign(init, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return window.MOAuth.fetch(`${apiBase}${path}`, init).then((r) => r.json().catch(() => ({})).then((data) => {
      if (!r.ok) {
        const err = new Error(data.error || `Request failed (${r.status})`);
        err.status = r.status;
        throw err;
      }
      return data;
    }));
  }

  // SQLite CURRENT_TIMESTAMP is UTC with a space.
  function when(value) {
    const m = String(value || "").match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
    const d = new Date(m ? `${m[1]}T${m[2]}Z` : value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  function dayLabel(d) {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 864e5);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }
  const timeLabel = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const initials = (name) => String(name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const tint = (name) => TINTS[[...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];

  let toastTimer = null;
  const toastEl = el("div", "org-toast");
  toastEl.setAttribute("role", "status");
  toastEl.hidden = true;
  document.body.appendChild(toastEl);
  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3400);
  }

  // ---- Layout -----------------------------------------------------------

  function open() {
    document.querySelectorAll(".dashboard-page > .dashboard-hero, .dashboard-page > .dashboard-body").forEach((s) => { s.hidden = true; });
    root.hidden = false;
    // no-app-tabbar is the app shell's own switch (boot/app-shell.js): it hides
    // the tab bar and zeroes its reserved height, which a page stylesheet
    // cannot reliably override because screen.min.css loads after it.
    document.documentElement.classList.add("org-thread-open", "no-app-tabbar");
    document.documentElement.classList.remove("show-app-install");
    window.scrollTo(0, 0);
    const fit = () => document.documentElement.style.setProperty("--org-thread-top", `${Math.max(0, root.getBoundingClientRect().top)}px`);
    fit();
    // Re-measure when anything above it changes height (a banner closing).
    window.addEventListener("resize", fit);
    new ResizeObserver(fit).observe(document.body);
  }

  function missing(message) {
    root.textContent = "";
    const box = el("div", "org-thread-missing");
    box.appendChild(el("p", "dashboard-empty", message));
    const back = el("a", "org-thread-btn", "Back to your organization");
    back.href = "/dashboard/institution/";
    box.appendChild(back);
    root.appendChild(box);
  }

  const KINDS = { article: "Essay", podcast: "Podcast", tfr: "The Faith Received" };

  function pieceUrl(piece) {
    return piece.content_type === "tfr"
      ? `/the-faith-received/read/?${new URLSearchParams({w: String(piece.content_id || "").replace(/^tfr:/, ""), ...(piece.locator ? { p: piece.locator } : {})})}`
      : piece.content_type === "podcast"
      ? `/podcasts/${piece.show_slug || "mere-fidelity"}/#ep-${String(piece.content_id || "").replace("podcast:", "")}`
      : `/${encodeURIComponent(piece.slug || "")}/`;
  }

  function audienceLine(d) {
    return d.circle
      ? `Only the ${d.audience} ${d.audience === 1 ? "person" : "people"} in ${d.circle.name} and your administrators can see this.`
      : `Only ${d.org_name} members can see this.`;
  }

  function build() {
    const {d} = state;
    const isPodcast = d.piece.content_type === "podcast";
    root.textContent = "";

    const head = el("header", "org-thread-head");
    const wrap = el("div", "org-thread-wrap");
    const back = el("a", "org-thread-back");
    back.href = "/dashboard/institution/";
    back.innerHTML = '<span aria-hidden="true">&larr;</span> ';
    back.appendChild(document.createTextNode(d.org_name));
    wrap.appendChild(back);

    const row = el("div", "org-thread-row");
    const plate = el("button", "org-thread-plate");
    plate.type = "button";
    plate.dataset.read = "";
    plate.setAttribute("aria-label", d.piece.content_type === "tfr"
      ? `Open ${d.piece.title || "this work"} in The Faith Received`
      : `${isPodcast ? "Listen to" : "Read"} ${d.piece.title || "this piece"} here`);
    if (d.piece.feature_image && window.MOSafeHref.isSafe(d.piece.feature_image)) {
      plate.style.backgroundImage = `url(${JSON.stringify(d.piece.feature_image)})`;
    } else {
      plate.textContent = "¶";
    }
    row.appendChild(plate);

    const meta = el("div");
    meta.style.minWidth = "0";
    const kind = el("p", "org-thread-kind", KINDS[d.piece.content_type] || "Essay");
    if (d.circle) kind.appendChild(el("span", null, ` · ${d.circle.name}`));
    meta.appendChild(kind);
    const title = el("h1", "org-thread-title");
    const titleBtn = el("button", null, d.piece.title || "Untitled");
    titleBtn.type = "button";
    titleBtn.dataset.read = "";
    title.appendChild(titleBtn);
    meta.appendChild(title);
    const sub = el("p", "org-thread-sub");
    sub.dataset.sub = "";
    meta.appendChild(sub);
    row.appendChild(meta);

    const actions = el("div", "org-thread-actions");
    const readBtn = el("button", "org-thread-btn");
    readBtn.type = "button";
    readBtn.dataset.read = "";
    readBtn.dataset.readLabel = "";
    actions.appendChild(readBtn);
    const join = el("button", "org-thread-btn");
    join.type = "button";
    join.dataset.join = "";
    actions.appendChild(join);
    row.appendChild(actions);
    wrap.appendChild(row);

    const note = el("p", "org-thread-note");
    const lock = el("span");
    lock.innerHTML = ICON.lock;
    lock.appendChild(document.createTextNode(audienceLine(d)));
    note.appendChild(lock);
    const bell = el("span", "org-hide-sm");
    bell.dataset.bell = "";
    note.appendChild(bell);
    wrap.appendChild(note);
    head.appendChild(wrap);
    root.appendChild(head);

    const body = el("div", "org-thread-body");
    body.dataset.body = "";
    const reader = el("article", "org-reader");
    reader.dataset.reader = "";
    reader.hidden = true;
    body.appendChild(reader);

    const chat = el("section", "org-chat");
    chat.setAttribute("aria-label", "Discussion");
    const scroll = el("div", "org-chat-scroll");
    scroll.dataset.scroll = "";
    const list = el("div", "org-chat-in");
    list.dataset.list = "";
    scroll.appendChild(list);
    chat.appendChild(scroll);
    // Announces new messages; the list itself is rebuilt on every change.
    const live = el("p", "visually-hidden");
    live.dataset.live = "";
    live.setAttribute("aria-live", "polite");
    chat.appendChild(live);

    const form = el("form", "org-composer");
    form.dataset.composer = "";
    const formIn = el("div", "org-composer-in");
    const chip = el("div", "org-chip");
    chip.dataset.chip = "";
    chip.hidden = true;
    chip.appendChild(el("p"));
    const unquote = el("button", null, "×");
    unquote.type = "button";
    unquote.setAttribute("aria-label", "Remove quote");
    unquote.dataset.unquote = "";
    chip.appendChild(unquote);
    formIn.appendChild(chip);
    const sendRow = el("div", "org-send-row");
    const label = el("label", "visually-hidden", "Message");
    label.htmlFor = "org-say";
    sendRow.appendChild(label);
    const say = el("textarea");
    say.id = "org-say";
    say.rows = 1;
    say.maxLength = 4000;
    say.placeholder = `Message ${d.circle ? d.circle.name : d.org_name}`;
    sendRow.appendChild(say);
    const send = el("button", "org-send");
    send.type = "submit";
    send.disabled = true;
    send.setAttribute("aria-label", "Send");
    send.innerHTML = ICON.send;
    sendRow.appendChild(send);
    formIn.appendChild(sendRow);
    const error = el("p", "org-composer-error");
    error.dataset.error = "";
    error.setAttribute("role", "alert");
    formIn.appendChild(error);
    form.appendChild(formIn);
    chat.appendChild(form);
    body.appendChild(chat);
    root.appendChild(body);

    bind();
    paintHead();
    paintMessages(true);
  }

  const q = (sel) => root.querySelector(sel);

  function paintHead() {
    const {d} = state;
    const isPodcast = d.piece.content_type === "podcast";
    const sub = q("[data-sub]");
    sub.textContent = `${d.piece.byline ? `${d.piece.byline} · ` : ""}${d.shared_by ? `Shared by ${d.shared_by}, ` : "Shared "}`;
    const pushed = when(d.piece.pushed_at);
    sub.appendChild(document.createTextNode(pushed ? pushed.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""));
    if (state.here > 1) {
      sub.appendChild(document.createTextNode(" · "));
      sub.appendChild(el("span", "org-thread-live", `${state.here} here now`));
    }
    const readBtn = q("[data-read-label]");
    readBtn.innerHTML = ICON.book;
    if (d.piece.content_type === "tfr") readBtn.setAttribute("aria-label", "Open in the library (opens in a new tab)");
    readBtn.appendChild(document.createTextNode(d.piece.content_type === "tfr" ? "Open in the library"
      : state.reading ? "Close" : isPodcast ? "Listen here" : "Read it here"));
    const join = q("[data-join]");
    join.textContent = state.following ? "Leave discussion" : "Join discussion";
    join.classList.toggle("org-thread-btn--primary", !state.following);
    const bell = q("[data-bell]");
    bell.innerHTML = ICON.bell;
    bell.appendChild(document.createTextNode(state.following
      ? "You get a notification when someone posts."
      : "Join to get a notification when someone posts."));
    q("[data-body]").classList.toggle("is-reading", state.reading);
    q("[data-reader]").hidden = !state.reading;
  }

  // ---- Messages -----------------------------------------------------------

  function allMessages() {
    const c = state.d.comment;
    const first = c ? [{ id: 0, name: c.name, admin: true, mine: c.mine, body: c.body, quote: null, at: c.at, pushed: true }] : [];
    return first.concat(state.messages);
  }

  function messageNode(m, grouped) {
    const node = el("div", `org-msg${m.mine ? " is-mine" : ""}${grouped ? " is-grouped" : ""}`);
    node.dataset.id = String(m.id);
    const av = el("span", "org-av", initials(m.name));
    av.setAttribute("aria-hidden", "true");
    av.style.setProperty("--org-av", tint(m.name));
    node.appendChild(av);
    const main = el("div");
    main.style.minWidth = "0";
    const who = el("p", "org-who");
    if (!m.mine) {
      who.appendChild(el("strong", null, m.name));
      if (m.admin) who.appendChild(el("span", "org-role", "Admin"));
    }
    if (m.pushed) who.appendChild(el("span", null, "Pushed this"));
    const at = when(m.at);
    if (at) {
      const t = el("time", null, timeLabel(at));
      t.dateTime = at.toISOString();
      who.appendChild(t);
    }
    main.appendChild(who);
    const bubble = el("div", "org-bubble");
    if (m.quote) {
      const quote = el("button", "org-quote", m.quote);
      quote.type = "button";
      quote.dataset.quote = m.quote;
      quote.appendChild(el("small", null, { podcast: "From the episode", tfr: "From the work" }[state.d.piece.content_type] || "From the essay"));
      bubble.appendChild(quote);
    }
    if (m.body) bubble.appendChild(el("p", null, m.body));
    const open = m.can_delete && state.confirmDelete && state.confirmDelete.id === m.id;
    if (m.can_delete) {
      bubble.classList.add("can-delete");
      bubble.dataset.toggleActions = String(m.id);
      bubble.tabIndex = 0;
      bubble.setAttribute("role", "button");
      bubble.setAttribute("aria-expanded", String(!!open));
      bubble.setAttribute("aria-label", "Message options");
    }
    main.appendChild(bubble);
    if (open) {
      // The confirm sits where Delete was not, so a double tap cannot delete.
      const actions = el("div", "org-msg-actions");
      if (state.confirmDelete.sure) {
        const cancel = el("button", "is-quiet", "Cancel");
        cancel.type = "button";
        cancel.dataset.cancelDelete = "";
        actions.appendChild(cancel);
        const yes = el("button", null, "Delete for everyone");
        yes.type = "button";
        yes.dataset.delete = String(m.id);
        actions.appendChild(yes);
      } else {
        const del = el("button", null, "Delete");
        del.type = "button";
        del.dataset.delete = String(m.id);
        actions.appendChild(del);
      }
      main.appendChild(actions);
    }
    node.appendChild(main);
    return node;
  }

  function paintMessages(toBottom) {
    const scroll = q("[data-scroll]");
    const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 80;
    const list = q("[data-list]");
    list.textContent = "";
    const messages = allMessages();
    if (!messages.length) list.appendChild(el("p", "org-empty", "No messages yet. Start the discussion."));
    let lastDay = "", lastWho = null, newShown = false;
    messages.forEach((m) => {
      const at = when(m.at);
      const day = at ? dayLabel(at) : "";
      if (day && day !== lastDay) { list.appendChild(el("p", "org-day", day)); lastDay = day; lastWho = null; }
      if (!newShown && state.readThrough && m.id > state.readThrough && !m.mine) {
        list.appendChild(el("p", "org-new-line", "New"));
        newShown = true;
        lastWho = null;
      }
      list.appendChild(messageNode(m, m.name === lastWho && !m.pushed));
      lastWho = m.pushed ? null : m.name;
    });
    if (toBottom || nearBottom) scroll.scrollTop = scroll.scrollHeight;
  }

  function apply(data) {
    if (data.messages.length) {
      state.messages = state.messages.concat(data.messages);
      state.lastId = Math.max(state.lastId, ...data.messages.map((m) => m.id));
    }
    if (data.removed && data.removed.length) {
      const gone = new Set(data.removed);
      state.messages = state.messages.filter((m) => !gone.has(m.id));
    }
    state.here = data.here;
    state.following = data.following;
  }

  let pollTimer = null;
  function poll() {
    clearTimeout(pollTimer);
    if (document.visibilityState !== "visible") return;
    pollTimer = setTimeout(() => {
      api(`/api/institution/discussion?id=${discussionId}&after=${state.lastId}`)
        .then((data) => {
          const changed = data.messages.length || (data.removed && data.removed.length);
          const theirs = data.messages.filter((m) => !m.mine);
          if (theirs.length) q("[data-live]").textContent = theirs.length === 1 ? `New message from ${theirs[0].name}` : `${theirs.length} new messages`;
          apply(data);
          paintHead();
          if (changed) paintMessages(false);
          poll();
        })
        .catch((err) => {
          if (err.status === 404) { stop(); missing("This discussion was taken down."); return; }
          console.warn("discussion poll", err.message);
          poll();
        });
    }, POLL_MS);
  }
  function stop() { clearTimeout(pollTimer); pollTimer = null; }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state.d) poll(); });

  // ---- Composer, join, delete ----------------------------------------------

  function paintChip() {
    const chip = q("[data-chip]");
    chip.hidden = !state.quote;
    chip.querySelector("p").textContent = state.quote;
    updateSend();
  }
  function updateSend() {
    q(".org-send").disabled = state.sending || (!q("#org-say").value.trim() && !state.quote);
  }

  function bind() {
    const say = q("#org-say");
    const error = q("[data-error]");
    say.addEventListener("input", () => {
      say.style.height = "auto";
      say.style.height = `${Math.min(say.scrollHeight, 160)}px`;
      updateSend();
    });
    say.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !phone()) {
        e.preventDefault();
        q("[data-composer]").requestSubmit();
      }
    });
    q("[data-composer]").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = say.value.trim();
      if ((!text && !state.quote) || state.sending) return;
      state.sending = true;
      updateSend();
      error.textContent = "";
      const wasFollowing = state.following;
      api("/api/institution/discussion/post", { discussion_id: discussionId, body: text, quote: state.quote })
        .then((data) => {
          if (!state.messages.some((m) => m.id === data.message.id)) {
            state.messages.push(data.message);
            state.lastId = Math.max(state.lastId, data.message.id);
          }
          state.quote = "";
          say.value = "";
          say.style.height = "";
          state.following = true;
          paintHead();
          paintMessages(true);
          paintChip();
          if (!wasFollowing) toast("You joined this discussion. You'll get a notification when someone posts.");
        })
        .catch((err) => {
          error.textContent = (window.MONet && window.MONet.describeShort(err, "send your message")) || err.message;
        })
        .finally(() => { state.sending = false; updateSend(); });
    });

    root.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-unquote]")) { state.quote = ""; paintChip(); say.focus(); return; }
      if (t.closest("[data-read]")) {
        // A work from The Faith Received is read in the library, at the page it was pushed from.
        if (state.d.piece.content_type === "tfr") { window.open(pieceUrl(state.d.piece), "_blank", "noopener"); return; }
        toggleReader();
        return;
      }
      const quote = t.closest("[data-quote]");
      // A work from The Faith Received has no reader here; its quotes stay in the thread.
      if (quote) { if (state.d.piece.content_type !== "tfr") showInReader(quote.dataset.quote); return; }
      if (t.closest("[data-join]")) { toggleJoin(t.closest("[data-join]")); return; }
      const del = t.closest("[data-delete]");
      if (del) { remove(Number(del.dataset.delete)); return; }
      if (t.closest("[data-cancel-delete]")) { state.confirmDelete = null; paintMessages(false); return; }
      const bubble = t.closest("[data-toggle-actions]");
      if (bubble) {
        const id = Number(bubble.dataset.toggleActions);
        state.confirmDelete = state.confirmDelete && state.confirmDelete.id === id ? null : { id, sure: false };
        paintMessages(false);
        const first = q(`[data-delete="${id}"]`);
        if (first) first.focus();
      }
    });
    root.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-toggle-actions]")) {
        e.preventDefault();
        e.target.click();
      }
    });
  }

  function toggleJoin(btn) {
    const hadFocus = document.activeElement === btn;
    btn.disabled = true;
    const next = !state.following;
    api("/api/institution/discussion/follow", { discussion_id: discussionId, following: next })
      .then(() => {
        state.following = next;
        paintHead();
        toast(next ? "Joined. You'll get a notification when someone posts." : "You left this discussion. You can still read and post.");
      })
      .catch((err) => toast((window.MONet && window.MONet.describeShort(err, "update this discussion")) || err.message))
      .finally(() => {
        const join = q("[data-join]");
        join.disabled = false;
        if (hadFocus) join.focus();
      });
  }

  function remove(id) {
    if (!state.confirmDelete || state.confirmDelete.id !== id) return;
    if (!state.confirmDelete.sure) {
      state.confirmDelete.sure = true;
      paintMessages(false);
      const cancel = q("[data-cancel-delete]");
      if (cancel) cancel.focus();
      return;
    }
    api("/api/institution/discussion/delete", { message_id: id })
      .then(() => {
        state.messages = state.messages.filter((m) => m.id !== id);
        state.confirmDelete = null;
        paintMessages(false);
      })
      .catch((err) => toast((window.MONet && window.MONet.describeShort(err, "delete the message")) || err.message));
  }

  // ---- Reader and quoting ---------------------------------------------------

  function toggleReader() {
    state.reading = !state.reading;
    paintHead();
    if (state.reading) loadReader();
  }

  function readerShell() {
    const reader = q("[data-reader]");
    reader.textContent = "";
    const bar = el("div", "org-reader-bar");
    const backBtn = el("button", null, "← Back to discussion");
    backBtn.type = "button";
    backBtn.dataset.read = "";
    bar.appendChild(backBtn);
    const full = el("a", null, "Open the full page");
    window.MOSafeHref.set(full, pieceUrl(state.d.piece), "/dashboard/institution/");
    bar.appendChild(full);
    reader.appendChild(bar);
    const inner = el("div", "org-reader-in");
    inner.dataset.readerIn = "";
    inner.appendChild(el("p", "org-thread-kind", KINDS[state.d.piece.content_type] || "Essay"));
    inner.appendChild(el("h2", null, state.d.piece.title || ""));
    reader.appendChild(inner);
    return inner;
  }

  function loadReader() {
    state.readerLoad ||= fillReader();
    return state.readerLoad;
  }

  function fillReader() {
    const inner = readerShell();
    const {piece} = state.d;
    if (piece.content_type === "podcast") {
      const show = BUZZSPROUT[piece.show_slug];
      const episode = String(piece.content_id || "").replace("podcast:", "");
      if (show && /^\d+$/.test(episode)) {
        const frame = el("iframe", "org-reader-player");
        frame.src = `https://www.buzzsprout.com/${show}/${episode}?client_source=small_player&iframe=true`;
        frame.title = piece.title || "Episode player";
        frame.loading = "lazy";
        inner.appendChild(frame);
      } else {
        inner.appendChild(el("p", "org-reader-status", "This episode plays on its show page."));
      }
      return Promise.resolve();
    }
    const status = el("p", "org-reader-status", "Loading the essay...");
    inner.appendChild(status);
    return fetch(pieceUrl(piece), { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok) throw new Error(`essay ${r.status}`);
        return r.text();
      })
      .then((html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const article = doc.querySelector(".article-content");
        if (!article || !window.DOMPurify) throw new Error("no article body");
        article.querySelectorAll("script, style, .inline-support, [data-hm-section='inline-cta'], form").forEach((n) => n.remove());
        const text = el("div", "org-reader-text");
        // DOMPurify (boot bundle) strips scripts, handlers and javascript: URLs.
        text.innerHTML = window.DOMPurify.sanitize(article.innerHTML);
        text.querySelectorAll("a[href]").forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });
        status.remove();
        inner.appendChild(el("p", "org-reader-tip", "Select any passage to quote it in the discussion."));
        inner.appendChild(text);
      })
      .catch((err) => {
        console.warn("discussion reader", err.message);
        status.textContent = "The essay could not be shown here. ";
        const full = el("a", null, "Open the full page");
        window.MOSafeHref.set(full, pieceUrl(piece), "/dashboard/institution/");
        status.appendChild(full);
      });
  }

  // Finds a quote in the essay (whitespace-insensitive, across inline tags)
  // and highlights it.
  function showInReader(quote) {
    if (!state.reading) { state.reading = true; paintHead(); }
    loadReader().then(() => {
      const text = q(".org-reader-text");
      if (!text) return;
      const nodes = [];
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) nodes.push(walker.currentNode);
      let flat = "";
      const map = [];
      let space = true;
      nodes.forEach((node) => {
        for (let i = 0; i < node.data.length; i++) {
          if (/\s/.test(node.data[i])) {
            if (space) continue;
            flat += " ";
            space = true;
          } else {
            flat += node.data[i];
            space = false;
          }
          map.push([node, i]);
        }
      });
      const needle = quote.replace(/\s+/g, " ").trim();
      const at = flat.indexOf(needle);
      if (at < 0) return;
      const range = document.createRange();
      const [startNode, startOffset] = map[at];
      const [endNode, endOffset] = map[at + needle.length - 1];
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset + 1);
      if (window.CSS && CSS.highlights && window.Highlight) {
        CSS.highlights.set("org-quote", new Highlight(range));
      }
      const reader = q("[data-reader]");
      const box = range.getBoundingClientRect();
      const {top} = reader.getBoundingClientRect();
      reader.scrollTop += box.top - top - reader.clientHeight / 3;
    });
  }

  const pop = el("button", "org-quote-pop");
  pop.type = "button";
  pop.hidden = true;
  pop.innerHTML = ICON.quote;
  pop.appendChild(document.createTextNode("Quote in discussion"));
  document.body.appendChild(pop);

  function selectionInReader() {
    const text = q(".org-reader-text");
    const sel = window.getSelection();
    if (!text || !sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!text.contains(range.commonAncestorContainer)) return null;
    const picked = sel.toString().replace(/\s+/g, " ").trim();
    return picked.length > 2 ? { text: picked, rect: range.getBoundingClientRect() } : null;
  }
  // iOS clears the selection on the tap that hits the button, so the button
  // keeps the text it was shown for.
  let picked = "";
  let pressing = false;
  function placePop() {
    const s = state.reading ? selectionInReader() : null;
    if (!s) {
      if (!pressing) pop.hidden = true;
      return;
    }
    picked = s.text;
    pop.hidden = false;
    if (phone()) {
      pop.classList.add("is-docked");
      pop.style.left = "";
      pop.style.top = "";
      return;
    }
    pop.classList.remove("is-docked");
    const w = pop.offsetWidth;
    pop.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, s.rect.left + s.rect.width / 2 - w / 2))}px`;
    pop.style.top = `${Math.max(12, s.rect.top - 50)}px`;
  }
  let selTimer = null;
  document.addEventListener("selectionchange", () => { clearTimeout(selTimer); selTimer = setTimeout(placePop, 120); });
  document.addEventListener("scroll", () => { if (!pop.hidden) placePop(); }, true);
  pop.addEventListener("mousedown", (e) => e.preventDefault());
  // Hold the button in place from touch to click while iOS clears the selection.
  pop.addEventListener("pointerdown", () => { pressing = true; });
  pop.addEventListener("pointercancel", () => { pressing = false; placePop(); });
  pop.addEventListener("click", () => {
    const s = selectionInReader();
    const text = s ? s.text : picked;
    pressing = false;
    if (!text) return;
    picked = "";
    state.quote = text.length > QUOTE_MAX ? `${text.slice(0, QUOTE_MAX - 3)}...` : text;
    window.getSelection().removeAllRanges();
    pop.hidden = true;
    if (phone()) { state.reading = false; paintHead(); }
    paintChip();
    q("#org-say").focus();
  });

  // ---- Start ------------------------------------------------------------------

  if (!apiBase || !window.MOAuth || !window.MOSafeHref) {
    open();
    missing("Discussions are not available right now. Try reloading.");
    return;
  }
  open();
  const loading = el("p", "org-thread-missing org-reader-status", "Loading the discussion...");
  root.appendChild(loading);
  api(`/api/institution/discussion?id=${discussionId}&after=0`)
    .then((data) => {
      state.d = data.discussion;
      state.readThrough = data.read_through || 0;
      apply(data);
      document.title = `${state.d.piece.title || "Discussion"} | ${state.d.org_name}`;
      build();
      poll();
      // The visit marked everything read; repaint the tab bar dot.
      if (window.MOOrgFeed) window.MOOrgFeed.load().catch((err) => console.warn("organization feed", err.message));
    })
    .catch((err) => {
      missing(err.status === 404
        ? "This discussion is not available. Either it was taken down or it belongs to a circle you are not in."
        : (window.MONet && window.MONet.describe(err, "load the discussion")) || "The discussion could not be loaded. Try reloading.");
    });
})();
