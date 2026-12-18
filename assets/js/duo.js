/*
 * Folding phones: what happens when the phone is open (css/duo.css, boot/duo-boot.js).
 *
 * Pages keep their own layout. On the open screen a tapped story, cited source or
 * transcript opens beside the page (landscape) or below it (portrait) instead of
 * replacing it. A tablet held sideways does the same for what a page
 * cites (a source, a Faith Received passage, a transcript); stories open whole. Half folded, two pages pair up on their own, and a phone standing
 * like a laptop gets the page on top and the player and contents on the bottom half.
 *
 * Landscape needs the page itself at half width, which one document cannot do, so
 * this page is loaded again in a frame on the left, at the same paragraph. In
 * portrait the width does not change and the page simply stays where it is.
 *
 * The same file runs inside the two frames, where it only passes taps and the
 * reader's place up to the page that opened them.
 */
(function () {
  "use strict";

  const root = document.documentElement;
  const has = (c) => root.classList.contains(c);
  const pane = has("duo-pane");
  const host = pane ? window.parent.moDuo : null;
  if (pane && !host) return;
  const SHAPES = ["duo-wide", "duo-tall", "duo-cover", "duo-slim", "duo-fold", "duo-side"];
  const open = () => has("duo-wide") || has("duo-tall") || has("duo-side");

  /* ---------- the reader's place: a paragraph, so it survives a change of width ---------- */
  const BLOCKS = "p, h1, h2, h3, h4, li, figure, blockquote, .dlr-line";
  const scroller = () => document.querySelector("#app > #scroll, #app #scroll") || document.scrollingElement;
  const blocks = () => (document.getElementById("reading") || document.querySelector("main") || document.body).querySelectorAll(BLOCKS);
  const textTop = () => {
    const s = scroller();
    if (s === document.scrollingElement) return parseFloat(getComputedStyle(document.body).paddingTop) || 0;
    return s.getBoundingClientRect().top + parseFloat(getComputedStyle(s).paddingTop);
  };
  function readPlace() {
    if (scroller().scrollTop < 40) return null;
    const y = textTop() + 8;
    const all = blocks();
    for (let i = 0; i < all.length; i++) {
      const r = all[i].getBoundingClientRect();
      if (r.height && r.bottom > y) return { i, part: Math.max(0, Math.min(1, (y - r.top) / r.height)) };
    }
    return null;
  }
  function goTo(place) {
    if (!place) return;
    const el = blocks()[place.i];
    let r = el && el.getBoundingClientRect();
    let { part } = place;
    if (!r || !r.height) {
      // A list drawn another way at this width: find the story that was tapped.
      const link = place.href && [...document.links].find((a) => a.href === place.href && a.getClientRects().length);
      if (!link) return;
      r = link.getBoundingClientRect();
      part = -0.4;
    }
    const by = r.top + r.height * part - textTop() - 8;
    if (Math.abs(by) > 2) scroller().scrollTop += by;
  }
  // Fonts and pictures keep moving the text for a moment after a fold, so hold the place until they settle or a finger lands.
  let holding = 0;
  function hold(place) {
    const until = performance.now() + 1600;
    const run = ++holding;
    (function step() {
      if (run !== holding) return;
      goTo(place);
      if (performance.now() < until) requestAnimationFrame(step); else holding = 0;
    })();
  }
  ["pointerdown", "wheel", "keydown"].forEach((t) => window.addEventListener(t, () => { holding = 0; }, { passive: true, capture: true }));

  let place = null;
  let width = window.innerWidth;
  let queued = 0;
  function watchPlace() {
    window.addEventListener("scroll", () => {
      if (queued || holding || width !== window.innerWidth) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        place = readPlace();
        if (pane && has("duo-a")) host.place(place);
      });
    }, { passive: true, capture: true });
    window.addEventListener("resize", () => {
      if (width === window.innerWidth) return;
      width = window.innerWidth;
      hold(place);
    });
  }

  /* ---------- links ---------- */
  // Stories on the lists, anything cited in an essay, and what the dashboard offers.
  const BESIDE = [
    "a.entry", "a.feature-entry", ".read-list a", "a.hh-lat", "a.hw-it", "a.ae-row", "a.hdl-btn", ".article-content a", ".fd a",
    "a[href*='/the-faith-received/read/']",
  ].join(",");
  // A tablet has room for a whole story, so only what a page cites opens beside it there.
  const CITED = [".article-content a", "[data-dlr-body] a", "a[href*='/the-faith-received/read/']"].join(",");
  // Account, payment and whole tools keep the whole screen: checkout leaves for Stripe or Anedot, which refuse a frame. Files do too.
  const WHOLE = new RegExp(`^/(?:${[
    "membership", "offer", "kirk-offer", "join", "give", "donate", "year-end", "store", "student", "groups", "group-manage",
    "institutions", "institution-manage", "manage", "migrate", "complete-membership", "success", "welcome", "sponsorship",
    "email-preferences", "admin", "ghost", "members", "content", "journal", "journal-archive", "ebook",
  ].join("|")})(?:/|$)|^/the-faith-received/(?!read/|today/)`);
  const opensBeside = (a, url) => {
    const here = window.location.pathname;
    return url.origin === window.location.origin && url.pathname !== here && !here.startsWith("/the-faith-received/read")
      && !WHOLE.test(url.pathname) && !url.hash.startsWith("#/portal") && a.matches(has("duo-side") ? CITED : BESIDE);
  };
  const EPISODE = /buzzsprout\.com\/(\d+)\/(?:episodes\/)?(\d+)/;
  function transcriptOf(src) {
    const m = EPISODE.exec(src || "");
    return m ? `https://www.buzzsprout.com/${m[1]}/${m[2]}/transcript.json` : "";
  }
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || !/^https?:$/.test(a.protocol)) return;
    const url = new URL(a.href);
    const samePage = url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search;
    const timed = transcriptOf(a.dataset.audio);
    if (pane) {
      if (samePage && url.hash) return;
      if (has("duo-a") && timed) { e.preventDefault(); host.transcript(timed, a.href); return; }
      if (has("duo-a") && opensBeside(a, url)) { e.preventDefault(); host.open(url.href); return; }
      if (a.target === "_blank") return;
      if (has("duo-b") && url.origin === window.location.origin && !WHOLE.test(url.pathname)) {
        // No history entry of its own, so Back always closes the second page.
        e.preventDefault();
        // eslint-disable-next-line no-restricted-syntax -- same origin, checked above
        window.location.replace(url.href);
        return;
      }
      a.target = "_top";
      return;
    }
    if (!open()) return;
    if (timed) { e.preventDefault(); openTranscript(timed, { href: a.href }); return; }
    if (a.target === "_blank") return;
    if (samePage || !opensBeside(a, url)) return;
    e.preventDefault();
    show(url.href, { from: a });
  });

  /* ---------- sound: players here never put their <audio> in the page, so play() is the one place to see them ---------- */
  const nativePlay = HTMLMediaElement.prototype.play;
  function watchSound(tell) {
    HTMLMediaElement.prototype.play = function play() {
      if (!this.muted) tell(this);
      return nativePlay.call(this);
    };
  }

  if (pane) {
    // However it got there, a checkout page in a half takes the whole screen.
    if (WHOLE.test(window.location.pathname) && has("duo-b")) { window.top.location.replace(window.location.href); return; }
    // Account buttons open the site's own dialog, which belongs to the page under the panes. Capture, to get there before Ghost does.
    window.addEventListener("click", (e) => {
      const el = e.target.closest("[data-portal], a[href*='#/portal']");
      if (!el) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const href = el.getAttribute("href") || "";
      host.portal(href.includes("#/portal") ? href.slice(href.indexOf("#")) : `#/portal/${el.dataset.portal}`);
    }, true);
    window.addEventListener("submit", (e) => { if (!e.defaultPrevented && has("duo-a")) e.target.target = "_top"; });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented) host.shut(); });
    watchPlace();
    watchSound((el) => host.playing(el));
    if (has("duo-b")) host.arrived();
    if (has("duo-a")) {
      place = host.place();
      hold(place);
      window.addEventListener("load", () => { if (!queued) hold(host.place()); host.ready(); }, { once: true });
    }
    return;
  }

  /* ---------- everything below runs only in the page itself ---------- */
  const make = (tag, cls, attrs) => Object.assign(document.createElement(tag), { className: cls || "" }, attrs);
  const ICON = {
    close: "M5 5l14 14M19 5 5 19",
    back: "M15 4 7 12l8 8",
    play: "M8 5v14l11-7z",
    pause: "M8 5v14M16 5v14",
    less: "M11 6 5 12l6 6M19 6l-6 6 6 6",
    more: "M5 6l6 6-6 6M13 6l6 6-6 6",
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", ICON[name]);
    svg.append(p);
    return svg;
  }
  const button = (cls, name, label, act) => {
    const b = make("button", cls, { type: "button" });
    b.setAttribute("aria-label", label);
    b.append(icon(name));
    b.addEventListener("click", act);
    return b;
  };
  const clock = (s) => { const t = Math.max(0, Math.floor(s || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

  /* ---------- the player: whatever is sounding, in this page or in a frame ---------- */
  let sound = null;
  const players = [];
  function player(cls) {
    const box = make("div", `duo-player ${cls || ""}`);
    const seek = make("input", "duo-seek", { type: "range", min: 0, max: 1000, value: 0 });
    seek.setAttribute("aria-label", "Position");
    seek.addEventListener("input", () => { if (sound && sound.duration) sound.currentTime = seek.value / 1000 * sound.duration; });
    const time = make("span", "duo-time");
    time.setAttribute("aria-hidden", "true");
    const skip = (n) => () => { if (sound) sound.currentTime = Math.max(0, sound.currentTime + n); };
    const toggle = button("duo-play", "play", "Play", () => {
      if (!sound) { startPage(); return; }
      if (sound.paused) sound.play(); else sound.pause();
    });
    const row = make("div", "duo-keys");
    row.append(button("duo-skip", "less", "Back 15 seconds", skip(-15)), toggle, button("duo-skip", "more", "Forward 15 seconds", skip(15)));
    box.append(row, seek, time);
    if (cls === "duo-player-bar") box.append(button("duo-end", "close", "Close player", () => { sound.pause(); clear(); }));
    players.push({ box, seek, time, toggle });
    return box;
  }
  function paintPlayers() {
    const on = !!sound && !sound.paused;
    players.forEach((p) => {
      if (p.on !== on) { p.on = on; p.toggle.replaceChildren(icon(on ? "pause" : "play")); p.toggle.setAttribute("aria-label", on ? "Pause" : "Play"); }
      const d = sound && sound.duration;
      p.seek.value = d ? sound.currentTime / d * 1000 : 0;
      p.seek.setAttribute("aria-valuetext", d ? `${clock(sound.currentTime)} of ${clock(d)}` : "");
      p.time.textContent = d ? `${clock(sound.currentTime)} / ${clock(d)}` : "";
    });
    // Its own page shows its own player; this one is for sound whose page is out of sight.
    const away = sound && (sound.ownerDocument === document ? has("duo-two") : !has("duo-two"));
    const out = !!away && (on || sound.currentTime > 0) && !sound.ended;
    root.classList.toggle("duo-sound", out);
    if (ui.a && ui.a.contentDocument) ui.a.contentDocument.documentElement.classList.toggle("duo-away", out);
    follow();
  }
  const heard = new WeakSet();
  function playing(el) {
    const timed = open() && onShow() && transcriptOf(el.src);
    // A show's episode brings its transcript, unless the reader has closed it or is reading something else.
    if (timed && timed !== closed && (!shown || !shown.url)) openTranscript(timed);
    if (sound === el) return;
    if (sound && sound.ownerDocument !== el.ownerDocument) sound.pause();
    sound = el;
    paintPlayers();
    if (heard.has(el)) return;
    heard.add(el);
    ["play", "pause", "timeupdate", "durationchange", "ended"].forEach((t) => el.addEventListener(t, () => { if (el === sound) paintPlayers(); }));
  }
  // The page's own button, for a player that has not started yet.
  const STARTERS = "[data-audio-trigger], [data-dlr-play], .mf-now button[data-src], .crc-player .crc-tog";
  function startPage() {
    const b = document.querySelector(STARTERS);
    if (b) b.click();
  }

  /* ---------- transcripts that follow the episode ---------- */
  const onShow = () => window.location.pathname.startsWith("/podcasts/");
  let lines = [];
  let touched = 0;
  function follow() {
    if (!lines.length || !sound || !EPISODE.test(sound.currentSrc) || !sound.currentSrc.includes(lines.episode)) return;
    let i = lines.findIndex((l) => l.t > sound.currentTime + 0.1) - 1;
    if (i === -2) i = lines.length - 1;
    if (i < 0 || i === lines.now) return;
    if (lines[lines.now]) lines[lines.now].el.removeAttribute("aria-current");
    lines.now = i;
    lines[i].el.setAttribute("aria-current", "true");
    if (Date.now() - touched > 4000) {
      const box = ui.lines;
      box.scrollTo({ top: lines[i].el.offsetTop - box.clientHeight * 0.3, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
  // A line plays its own episode, whatever the page was playing before.
  function playFrom(t) {
    const right = () => sound && (sound.src || sound.currentSrc).includes(lines.episode);
    if (!right()) {
      const b = document.querySelector(`[data-src*="/${lines.episode}"], [data-play="${lines.episode}"]`);
      if (b) b.click();
    }
    if (!right()) return;
    const go = () => { sound.currentTime = t; if (sound.paused) sound.play(); };
    if (sound.readyState) go(); else sound.addEventListener("loadedmetadata", go, { once: true });
  }
  // Buzzsprout sends a word at a time: gather them into sentences by speaker.
  function gather(segments) {
    const out = [];
    segments.forEach((s) => {
      const last = out[out.length - 1];
      if (last && last.by === s.speaker && !(last.words > 34 && /[.?!]["”’]?$/.test(last.text))) {
        last.text += ` ${s.body}`;
        last.words += 1;
      } else out.push({ t: s.startTime, by: s.speaker, who: /^speaker[ _]?\d*$/i.test(s.speaker || "") ? "" : s.speaker || "", text: s.body, words: 1 });
    });
    return out;
  }
  let asked = 0;
  async function openTranscript(url, { href, auto } = {}) {
    const episode = url.split("/")[4];
    if (lines.episode === episode && shown) return;
    const ask = ++asked;
    let data;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = gather((await res.json()).segments);
    } catch (err) {
      console.warn("Transcript:", url, err);
      // eslint-disable-next-line no-restricted-syntax -- the tapped link's own address, already checked to be http(s)
      if (href && ask === asked) window.location.assign(href);
      return;
    }
    if (ask !== asked) return; // something else was opened while this loaded
    show("", { auto });
    shown.timed = url;
    lines = data.map((d, i) => {
      const el = make("button", "duo-line", { type: "button" });
      if (d.who && (!i || data[i - 1].who !== d.who)) el.append(make("b", "", { textContent: d.who }));
      el.append(d.text);
      el.addEventListener("click", () => playFrom(d.t));
      return { t: d.t, el };
    });
    lines.episode = episode;
    ui.lines.replaceChildren(...lines.map((l) => l.el));
    ui.lines.scrollTop = 0;
    nameIt("Transcript");
    ui.name.removeAttribute("href");
    follow();
  }

  /* ---------- the second page ---------- */
  const ui = {};
  let shown = null; // { url, auto, here } of the second page; here is this page's own address
  let closed = ""; // the transcript the reader last closed
  let opener = null;

  function build() {
    ui.shell = make("div", "duo-shell");
    ui.first = make("div", "duo-first");
    ui.second = make("section", "duo-second", { tabIndex: -1 });
    const bar = make("div", "duo-bar");
    ui.name = make("a", "duo-name");
    ui.x = button("duo-x", "close", "Close", shut);
    bar.append(button("duo-back", "back", "Back", shut), ui.name, ui.x);
    ui.lines = make("div", "duo-lines");
    ["pointerdown", "wheel", "touchmove"].forEach((t) => ui.lines.addEventListener(t, () => { touched = Date.now(); }, { passive: true }));
    ui.second.append(bar, ui.lines);
    ui.shell.append(ui.first, player("duo-player-bar"), ui.second);
    document.body.append(ui.shell);
  }

  // A new frame each time: taking it away on close takes its history entries too, so Back is never spent on a hidden page.
  function frameB() {
    if (ui.b) return;
    ui.b = make("iframe", "duo-frame", { name: "mo-duo-b" });
    ui.b.addEventListener("load", arrived);
    ui.lines.before(ui.b);
  }
  function nameIt(text) {
    ui.name.textContent = text;
    ui.second.setAttribute("aria-label", text);
    if (ui.b) ui.b.title = text;
  }

  // Called by the second page when its text is ready, and again by its load event for a page without this script.
  let arrivedDoc = null;
  function arrived() {
    const doc = ui.b && ui.b.contentDocument;
    if (!shown || !shown.url || !doc || doc.URL === "about:blank" || doc === arrivedDoc) return;
    arrivedDoc = doc;
    nameIt(doc.title.split(/ \| | · Library/)[0]);
    forget();
    ui.name.href = doc.URL;
    ui.second.classList.add("is-in");
  }

  function show(url, { from, auto, again } = {}) {
    if (!ui.shell) build();
    const adds = !shown || shown.auto;
    asked += 1;
    if (from) { opener = from; place = Object.assign(readPlace() || { i: -1, part: 0 }, { href: from.href }); }
    // The address is kept with the entry, so a reload or a return from checkout opens the pair again.
    if (!auto) window.history[adds && !again ? "pushState" : "replaceState"]({ moDuo: url || 1 }, "");
    shown = { url, auto: !!auto, here: window.location.href };
    ui.second.classList.toggle("is-lines", !url);
    ui.second.classList.remove("is-in");
    ui.name.textContent = "";
    lines = [];
    if (url) {
      frameB();
      ui.b.contentWindow.location.replace(url);
    }
    layout();
    if (from && has("duo-tall") && !has("duo-two")) {
      const r = from.getBoundingClientRect();
      const half = window.innerHeight / 2;
      if (r.bottom > half - 16) window.scrollBy({ top: r.bottom - half * 0.8 });
    }
    if (!auto) ui.second.focus({ preventScroll: true });
  }

  function shut() {
    if (!shown) return;
    if (shown.auto) dismissed = true;
    close();
    if (window.history.state && window.history.state.moDuo) window.history.back();
  }
  // A jump to a heading also fires popstate; only a step back to this same address closes the second page.
  window.addEventListener("popstate", () => {
    const ours = window.history.state && window.history.state.moDuo;
    if (shown && !shown.auto && !ours && window.location.href === shown.here) close();
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && shown) shut(); });

  // A frame that has gone took its player with it.
  function forget() {
    if (sound && sound.ownerDocument !== document && ![ui.a, ui.b].some((f) => f && f.contentDocument === sound.ownerDocument)) { sound = null; paintPlayers(); }
  }
  // A player that is still sounding goes on after its page closes.
  function clear() {
    const keeps = (frame) => sound && !sound.paused && sound.ownerDocument === frame.contentDocument;
    ["a", "b"].forEach((k) => { if (ui[k] && !keeps(ui[k])) { ui[k].remove(); ui[k] = null; } });
    forget();
  }
  function close() {
    closed = shown.timed || closed;
    shown = null;
    lines = [];
    asked += 1;
    layout();
    clear();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  }

  let held = [];
  function hush(on) {
    if (on === held.length > 0) return;
    held.forEach((el) => { el.inert = false; });
    held = on ? [...document.body.children].filter((el) => el !== ui.shell && !el.inert) : [];
    held.forEach((el) => { el.inert = true; });
  }
  function layout() {
    if (!ui.shell) return;
    const two = !!shown && (has("duo-wide") || has("duo-fold") || has("duo-side"));
    const whole = !!shown && !open();
    const was = has("duo-two") || has("duo-whole");
    if (two && !ui.a) {
      ui.a = make("iframe", "duo-frame", { name: "mo-duo-a", title: document.title });
      ui.a.src = window.location.href;
      ui.first.append(ui.a);
    }
    root.classList.toggle("duo-open", !!shown);
    root.classList.toggle("duo-two", two);
    root.classList.toggle("duo-whole", whole);
    hush(two || whole);
    if (was && !two && !whole) hold(place);
    paintPlayers();
  }

  /* ---------- half folded ---------- */
  let dismissed = false;
  // What a page pairs with: an essay with the first source it cites, a list with its first story, the dashboard with today's liturgy.
  function partner() {
    const visible = (sel) => [...document.querySelectorAll(sel)].find((a) => a.getClientRects().length && opensBeside(a, new URL(a.href)));
    const a = visible(".article-content a[href*='/the-faith-received/read/'], [data-dlr-body] a[href*='/the-faith-received/read/']")
      || visible(".fd a[href='/daily-liturgy/read/']") || visible("a.hw-it, a.hh-lat, a.feature-entry, a.entry, a.ae-row");
    return a ? a.href : "";
  }
  const JUMPS = ".article-content > h2[id], .article-content > h3[id], [data-dlr-body] .dlr-label";
  function table() {
    const jumps = [...document.querySelectorAll(JUMPS)].filter((h) => h.getClientRects().length);
    const plays = document.querySelector(STARTERS);
    if (!jumps.length && !plays) return false;
    if (!ui.table) {
      ui.table = make("aside", "duo-table");
      ui.table.setAttribute("aria-label", "Contents and player");
      const list = make("nav", "duo-jumps");
      list.setAttribute("aria-label", "Contents");
      jumps.forEach((h) => {
        const b = make("button", "", { type: "button", textContent: h.textContent.trim() });
        b.addEventListener("click", () => window.scrollBy({ top: h.getBoundingClientRect().top - textTop() - 16, behavior: "smooth" }));
        list.append(b);
      });
      if (jumps.length) ui.table.append(list);
      if (plays) ui.table.append(player("duo-player-big"));
      document.body.append(ui.table);
    }
    return true;
  }
  // The Faith Received opens to its original beside the English, and goes back to English alone when it lies flat.
  let bothByFold = false;
  function languages(folded) {
    const lane = (name) => document.querySelector(`[data-fx-lane="${name}"]`);
    const app = document.querySelector("#app.faith-port-read-page");
    if (!app || !lane("both")) return;
    const book = folded && has("duo-wide");
    if (book && !bothByFold && app.classList.contains("only-en")) { bothByFold = true; lane("both").click(); }
    else if (!book && bothByFold) { bothByFold = false; lane("en").click(); }
  }
  function fold() {
    const folded = has("duo-fold") && open();
    languages(folded);
    if (!folded && shown && shown.auto) close();
    if (!folded) dismissed = false;
    const pair = folded && !shown && !dismissed;
    const laptop = pair && has("duo-tall") && table();
    root.classList.toggle("duo-table-on", laptop);
    if (laptop || !pair) return;
    const timed = onShow() && sound && transcriptOf(sound.currentSrc);
    if (timed) { openTranscript(timed, { auto: true }); return; }
    const url = partner();
    if (url) show(url, { auto: true });
  }

  /* ---------- start ---------- */
  let started = false;
  function shapeChanged(e) {
    // A tablet turned upright has no shape left, and what it has open still needs a new layout.
    // A Duo turning passes through no shape for a moment, and that moment is not acted on.
    if (!SHAPES.some(has) && !(started && e && e.detail === "side")) return;
    if (!started) {
      started = true;
      place = readPlace();
      watchPlace();
      watchSound(playing);
      const was = window.history.state && window.history.state.moDuo;
      if (typeof was === "string" && open()) show(was, { again: true });
    }
    layout();
    fold();
  }
  window.moDuo = {
    open: (url) => show(url),
    transcript: (url, href) => openTranscript(url, { href }),
    shut,
    portal(hash) { if (shown) close(); window.location.hash = hash; },
    place(p) { if (p !== undefined) place = p; return place; },
    ready: () => ui.first.classList.add("is-in"),
    arrived,
    playing,
  };
  window.addEventListener("mo:duo", shapeChanged);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", shapeChanged, { once: true });
  else shapeChanged();
})();
