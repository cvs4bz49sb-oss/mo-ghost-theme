/*
 * The Faith Received reader on phones and tablets (719px and below): the
 * chrome of the approved app mockup (website/previews/pwa-install-mockup.html,
 * tfrReader, tfrPanel, tfrScan). Styles: assets/css/app-reader.css.
 *
 * NOTHING HERE READS OR WRITES THE TEXT. The reader engine
 * (assets/js/port/reader-core.js) still does every job. This file builds the
 * mockup's header, its four-button dock and its three sheets (Contents, Text,
 * Tools), and every button in them presses the engine's own control: the
 * phone toolbar's buttons (nav.frthumb [data-t]), the page buttons (#pPrev,
 * #pNext), the reading settings (#szDn, #readerFlowView, #fSerif ...). So
 * gates, bookmarks, themes and saved places behave exactly as they did; the
 * engine's own toolbar is only hidden (app-reader.css), never removed.
 *
 * About (AI Transparency) is the engine's own modal, restyled as a sheet, and
 * Scan is the engine's own scan pane, restyled as the mockup's dark viewer.
 */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var scroll = document.getElementById("scroll");
  if (!app || !scroll || !window.matchMedia) return;
  var mq = window.matchMedia("(max-width: 719px)");

  var byId = function (id) { return document.getElementById(id); };
  /* The 2027 design (FLIP-PREP 3.7; Ian, Dec 5): Language takes Text's place
     in the dock, Text settings move into Tools, and Tools is a tabbed sheet.
     Only under html.flip-2027; everyone else gets today's dock and sheets. */
  var flip = document.documentElement.classList.contains("flip-2027");
  var tool = function (key) { return document.querySelector('nav.frthumb [data-t="' + key + '"]'); };
  var press = function (el) { if (el) el.click(); };
  var pressed = function (el) { return !!el && el.getAttribute("aria-pressed") === "true"; };
  var text = function (el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  var sv = function (p, w) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.5) +
      '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + p + "</svg>";
  };
  var I = {
    list: sv('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>'),
    chevL: sv('<path d="M14.5 6l-6 6 6 6"/>'),
    chev: sv('<path d="M9.5 6l6 6-6 6"/>'),
    search: sv('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>', 1.6),
    aa: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><text x="2" y="18" font-size="15" font-family="Georgia,serif">A</text><text x="12.5" y="18" font-size="10" font-family="Georgia,serif">a</text></svg>',
    tools: sv('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    both: sv('<rect x="3.5" y="4.5" width="7" height="15" rx="1"/><rect x="13.5" y="4.5" width="7" height="15" rx="1"/>'),
    scan: sv('<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M8 7h8M8 10h8M8 13h5"/>'),
    info: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>'),
    pages: sv('<path d="M5 4h9l5 5v11H5z"/><path d="M8 12h8M8 15h8"/>'),
    sun: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
    moon: sv('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
    link: sv('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    mark: sv('<path d="M7 3.5h10v17l-5-4-5 4z"/>'),
    markF: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
    flag: sv('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    x: sv('<path d="M6 6l12 12M18 6 6 18"/>', 1.6),
    tick: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 1.8),
    music: sv('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    paras: sv('<path d="M4 5h16M4 9h11M4 15h16M4 19h9"/>'),
    pin: sv('<path d="M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2"/>'),
  };

  var work = "";
  try { work = new URLSearchParams(window.location.search).get("w") || ""; } catch (e) { work = ""; }

  /* ── Music while you read ────────────────────────────────────────
     Ian, 2026-11-30: a Music tile in Tools opens a player shaped like the
     essays' audio player (.mo-player), with four songs and play/pause. The
     songs are theme assets; custom-faith-port-read.hbs passes their
     versioned addresses on [data-frm-music]. One <audio>, nothing loaded
     until a song is played, looping, kept across page turns (the reader
     never reloads to turn a page). Any other audio on the page pauses it. */
  var music = (function () {
    var src = document.querySelector("[data-frm-music]");
    var songs = src ? [1, 2, 3, 4].map(function (n) { return src.getAttribute("data-song" + n); }).filter(Boolean) : [];
    var api = { ok: songs.length === 4, open: function () {}, stop: function () {} };
    if (!api.ok) return api;
    var KEY = "fr_music_song";
    var cur = 0;
    try { cur = Math.min(3, Math.max(0, +(window.localStorage.getItem(KEY) || 0) || 0)); } catch (e) { cur = 0; }
    var audio = null, bar = null;
    var playIco = '<svg class="frm-music-ico frm-music-ico--play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z"/></svg>';
    var pauseIco = '<svg class="frm-music-ico frm-music-ico--pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="7" y="5.5" width="3.5" height="13" rx=".5"/><rect x="13.5" y="5.5" width="3.5" height="13" rx=".5"/></svg>';
    var closeIco = '<svg class="frm-music-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

    function sync() {
      var on = !!audio && !audio.paused;
      bar.classList.toggle("is-playing", on);
      var play = bar.querySelector(".frm-music-play");
      play.setAttribute("aria-label", on ? "Pause" : "Play");
      bar.querySelectorAll("[data-frm-song]").forEach(function (b) {
        b.setAttribute("aria-checked", String(+b.getAttribute("data-frm-song") === cur));
      });
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = on ? "playing" : "paused";
    }
    function measure() {
      document.documentElement.style.setProperty("--frm-music-h", bar.hidden ? "0px" : bar.offsetHeight + "px");
    }
    function play(n) {
      if (n !== undefined && n !== cur) {
        cur = n;
        try { window.localStorage.setItem(KEY, String(n)); } catch (e) { /* storage blocked: the choice lasts this visit */ }
        audio.src = songs[n];
      }
      if (!audio.getAttribute("src")) audio.src = songs[cur];
      if ("mediaSession" in navigator && window.MediaMetadata) {
        navigator.mediaSession.metadata = new window.MediaMetadata({ title: "Music while you read", artist: "Song " + (cur + 1), album: "The Faith Received" });
      }
      var p = audio.play();
      if (p && p.catch) p.catch(function () { sync(); });
    }
    function build() {
      audio = new Audio();
      audio.preload = "none";
      audio.loop = true;
      audio.volume = 0.6;
      ["play", "pause", "ended"].forEach(function (ev) { audio.addEventListener(ev, function () { if (bar) sync(); }); });
      /* Something else on the page starts sounding (an audio note, a clip): the music stops for it. */
      document.addEventListener("play", function (e) { if (e.target !== audio && audio && !audio.paused) audio.pause(); }, true);
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.setActionHandler("play", function () { play(); });
          navigator.mediaSession.setActionHandler("pause", function () { audio.pause(); });
        } catch (e) { /* an older browser without these actions */ }
      }
      bar = document.createElement("div");
      bar.className = "frm-music";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Music while you read");
      bar.hidden = true;
      bar.innerHTML =
        '<button type="button" class="frm-music-handle" aria-expanded="true" aria-label="Tuck the player away"><span class="frm-music-grip"></span></button>' +
        '<div class="frm-music-inner">' +
          '<div class="frm-music-songs" role="radiogroup" aria-label="Song">' +
            [0, 1, 2, 3].map(function (n) { return '<button type="button" role="radio" data-frm-song="' + n + '" aria-checked="false">Song ' + (n + 1) + "</button>"; }).join("") +
          "</div>" +
          '<button type="button" class="frm-music-close" aria-label="Close the music">' + closeIco + "</button>" +
          '<button type="button" class="frm-music-play" aria-label="Play">' + playIco + pauseIco + "</button>" +
        "</div>";
      document.body.appendChild(bar);
      bar.addEventListener("click", function (e) {
        var s = e.target.closest("[data-frm-song]");
        if (s) { play(+s.getAttribute("data-frm-song")); sync(); return; }
        if (e.target.closest(".frm-music-play")) { if (audio.paused) play(); else audio.pause(); return; }
        if (e.target.closest(".frm-music-close")) { api.stop(); return; }
        var h = e.target.closest(".frm-music-handle");
        if (h) {
          var tucked = bar.classList.toggle("is-collapsed");
          h.setAttribute("aria-expanded", String(!tucked));
          h.setAttribute("aria-label", tucked ? "Open the player" : "Tuck the player away");
          measure();
        }
      });
    }
    api.open = function () {
      if (!bar) build();
      bar.hidden = false;
      bar.classList.remove("is-collapsed");
      document.documentElement.classList.add("frm-music-on");
      sync();
      measure();
      bar.querySelector('[data-frm-song="' + cur + '"]').focus({ preventScroll: true });
    };
    api.stop = function () {
      if (!bar) return;
      audio.pause();
      bar.hidden = true;
      document.documentElement.classList.remove("frm-music-on");
      measure();
    };
    return api;
  })();

  /* ── The header ───────────────────────────────────────────────── */
  var head = document.createElement("header");
  head.className = "frm-head";
  head.innerHTML =
    '<div class="frm-head-in">' +
      '<div class="frm-row">' +
        /* The phone header's Library is the TFR home, the landing the Library tab opens (Ian, 2026-11-30).
           The engine's own #mhHome, used on desktop, still goes to All Works. */
        /* data-keep-href: faith-port-links.js otherwise rewrites the TFR home to All Works. */
        '<a class="frm-btn" href="/the-faith-received/" data-keep-href>' + I.chevL + "Library</a>" +
      "</div>" +
      '<p class="frm-h1" role="heading" aria-level="1"><button type="button" data-frm-full aria-expanded="false" title="Show the full title"><span data-frm-title></span>' + I.chev + "</button></p>" +
      '<p class="frm-meta"><a data-frm-author href="#"></a><span data-frm-orig></span>' +
        '<button type="button" class="frm-loc" data-frm-open="contents" data-frm-loc aria-label="Go to a place in this work"></button>' +
        '<span class="frm-saved" data-frm-saved hidden title="Your place in this work is kept on this device">' + I.tick + '<span class="frm-sr">Your place is saved</span></span></p>' +
      '<div class="frm-row">' +
        '<button type="button" class="frm-ai" data-frm-ai hidden></button>' +
        '<div class="frm-pager" role="group" aria-label="Page">' +
          '<button type="button" aria-label="Previous page" data-frm-prev>' + I.chevL + "</button>" +
          '<span class="frm-page" data-frm-page></span>' +
          '<button type="button" aria-label="Next page" data-frm-next>' + I.chev + "</button>" +
        "</div>" +
      "</div>" +
      '<div class="frm-dock" role="group" aria-label="Reading controls">' +
        '<button type="button" data-frm-open="contents" aria-pressed="false">' + I.list + "Contents</button>" +
        '<button type="button" data-frm-search>' + I.search + "Search</button>" +
        (flip
          ? '<button type="button" data-frm-open="lang" aria-pressed="false">' + I.both + "Language</button>"
          : '<button type="button" data-frm-open="text" aria-pressed="false">' + I.aa + "Text</button>") +
        '<button type="button" data-frm-open="tools" aria-pressed="false">' + I.tools + "Tools</button>" +
      "</div>" +
      '<div class="frm-resume" data-frm-resume hidden role="status">' +
        '<p><span data-frm-resume-t></span> <button type="button" class="frm-resume-go" data-frm-resume-go>Start at the beginning</button></p>' +
        '<button type="button" class="frm-resume-x" data-frm-resume-x aria-label="Dismiss">' + I.x + "</button>" +
      "</div>" +
    "</div>";
  /* Inside the engine's own toolbar, whose other children app-reader.css
     hides: the engine already measures that toolbar for the text's top
     offset (--phh, reader-core.js setPhh) and slides it away while the
     reader reads down and back on the way up, so the mockup's header gets
     the same offset and the same behaviour without a second system. */
  var bar = document.querySelector("header.ph.fr-reader-head");
  if (!bar) return;
  bar.appendChild(head);
  new MutationObserver(function () { if (!head.isConnected || head.parentNode !== bar) bar.appendChild(head); })
    .observe(bar, { childList: true });
  document.documentElement.classList.add("frm-on");

  /* THE READING CONTROLS AT THE FOOT (Stiven, 2026-12-21). On a phone the dock takes the place of the site's tab bar while a work
     is open, as tablet.css already hides that bar in the reader; the tabs come back with the site menu. It is moved out of the
     header because the engine's toolbar slides away by a transform, and a fixed bar inside it would ride up with it.
     Above 719px it stands in the header as before. */
  const dock = head.querySelector(".frm-dock");
  const placeDock = function () {
    if (mq.matches) document.body.appendChild(dock);
    else head.querySelector(".frm-head-in").insertBefore(dock, head.querySelector("[data-frm-resume]"));
    document.documentElement.classList.toggle("frm-foot", mq.matches);
  };
  placeDock();
  mq.addEventListener("change", placeDock);

  var q = function (sel) { return head.querySelector(sel) || dock.querySelector(sel); };

  function paintHead() {
    var t = text(byId("h1"));
    if (t) q("[data-frm-title]").textContent = t;
    var au = byId("reader-author");
    var a = q("[data-frm-author]");
    if (au && text(au)) { a.textContent = text(au); a.href = au.getAttribute("href") || "#"; a.hidden = false; }
    else a.hidden = true;
    var loc = text(byId("reader-location"));
    var locBtn = q("[data-frm-loc]");
    locBtn.textContent = loc;
    locBtn.hidden = !loc;
    var pg = byId("pgJump");
    var total = text(byId("pgTotal")).replace(/^\/\s*/, "");
    var shown = shownFolio();
    const n = shown ? shownPageNo(shown) : pg ? String(pg.value || "").trim() : "";
    if (shown) { locBtn.textContent = "p. " + n; locBtn.hidden = false; }
    locBtn.setAttribute("data-total", total ? ` / ${total}` : ""); // the compact header shows both in one chip
    q("[data-frm-page]").textContent = n && total ? n + " / " + total : n || total;
    q("[data-frm-prev]").disabled = n === "1";
    q("[data-frm-next]").disabled = !!n && n === total;
    if (n !== shownPage) { shownPage = n; q("[data-frm-saved]").hidden = true; }
    paintSaved();
    /* 2027: an English-only work has no other language. The drawer hides
       its own Language tool then, as the desktop bar hides its button. */
    if (flip) {
      var lx = tool("x-lang");
      q('[data-frm-open="lang"]').hidden = !lx || lx.hidden;
    }
  }

  /* THE PAGE IN VIEW. The engine's own count looks at a line measured from
     its toolbar, and blank leaves of the scan (no text, no height) sit on
     the same line as the page after them, so it can name a blank page while
     its text is on screen. The header names the first page with text whose
     body reaches below the header, which is the page the reader sees. */
  var folios = function () { return document.querySelectorAll("#reading section.folio"); };
  var hasText = function (f) { return !!f.querySelector(".row"); };
  function headBottom() { return Math.max(0, head.getBoundingClientRect().bottom); }
  function shownFolio() {
    var list = folios();
    if (!list.length) return null;
    var line = headBottom() + 20;
    var lo = 0, hi = list.length - 1, at = list.length;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (list[mid].getBoundingClientRect().bottom > line) { at = mid; hi = mid - 1; } else lo = mid + 1;
    }
    for (var i = at; i < list.length; i++) if (hasText(list[i])) return list[i];
    return null;
  }
  /* A PAGE THAT OPENS MID-SENTENCE. The engine joins a sentence cut by a
     page turn into one paragraph and marks the turn with an inline
     .pganchor inside the previous page's box (reader-core.js, as on The
     Faith Received). That page's own box starts only after the paragraph,
     so naming the page by its box called p. 300 "p. 299" while p. 300's
     opening was on screen, and a turn to it skipped its first lines. The
     page in view is the last visible page mark above the reading line, box
     or inline mark (the engine's own scroll spy works the same way), and a
     turn lands on a page's own mark. */
  function inlineMark(p) {
    const a = document.querySelector(`#reading .pganchor.an-en[data-page="${p}"]`) || document.querySelector(`#reading .pganchor[data-page="${p}"]`);
    return a && a.offsetParent ? a : null;
  }
  function shownPageNo(f) {
    const { top } = f.getBoundingClientRect();
    const line = headBottom() + 20;
    let n = f.getAttribute("data-page"), best = -Infinity;
    f.querySelectorAll(".pganchor[data-page]").forEach((a) => {
      if (!a.offsetParent) return;
      const t = a.getBoundingClientRect().top;
      if (t <= line && t > top && t > best) { best = t; n = a.getAttribute("data-page"); }
    });
    return n;
  }
  /* Every page on the screen's text, in reading order, and where it opens:
     its inline mark when it opens mid-sentence, else its own box. A page
     joined whole into the one before it has a mark and no text of its own,
     and the arrows used to step over it. */
  function pageMarks() {
    const seen = new Map();
    document.querySelectorAll("#reading section.folio[data-page], #reading .pganchor[data-page]").forEach((el) => {
      const n = el.getAttribute("data-page");
      if (seen.has(n)) return;
      if (el.classList.contains("pganchor")) { const a = inlineMark(n); if (a) seen.set(n, a); }
      else if (hasText(el)) seen.set(n, el);
    });
    return seen;
  }
  /* A page turned from the header keeps the header up: the engine hides its
     toolbar on any scroll down, and this one was asked for from the toolbar. */
  var keepUntil = 0;
  function bringUp(f) {
    keepUntil = Date.now() + 3000;
    showBar();
    scroll.scrollTop += f.getBoundingClientRect().top - headBottom() - 14;
  }
  /* Only when it is hidden: classList.remove writes the class attribute even
     when nothing changes, and reveal() below watches that attribute and calls
     this. After a page turn the two called each other without a break until
     keepUntil ran out, and the page was frozen for three seconds. */
  function showBar() {
    const { classList } = document.documentElement;
    const on = ["mh-hide", "mh-mini", "fr-bar-hidden"].filter((c) => classList.contains(c));
    if (on.length) classList.remove(...on);
  }
  function turn(step) {
    touched = true;
    var cur = shownFolio();
    const marks = pageMarks(), pages = Array.from(marks.keys());
    const at = cur ? pages.indexOf(shownPageNo(cur)) : -1;
    const to = at < 0 ? null : marks.get(pages[at + step]);
    if (to) bringUp(to); else press(byId(step > 0 ? "pNext" : "pPrev"));
  }

  /* ── Your place ─────────────────────────────────────────────────
     The engine records where the reader stopped on every page turn
     (fr_lastread, reader-core.js) and, when the address names no page,
     opens the work there (frResumePage). Neither was visible. So the page
     chip carries a quiet "Saved" once the page in view is the one on
     record, and a reader the engine brought back to their place is told
     so, with a way back to the start. The place is kept on this device:
     a work Bookmark (MOFaithBookmarks, mo-kit) stores the work and has
     no field for a page. */
  var workKey = (function () {
    try {
      var qs = new URLSearchParams(window.location.search);
      var is = window.frIS || function (x) { return x; };
      return is(qs.get("ws")) || is(qs.get("w")) || "";
    } catch (e) { return ""; }
  })();
  function lastRead() {
    try { return (JSON.parse(window.localStorage.getItem("fr_lastread") || "{}") || {})[workKey] || null; } catch (e) { return null; }
  }
  /* The engine records the page a moment after the turn settles, so the
     check repeats a few times before it gives up on this position. */
  var savedTimer = 0;
  var shownPage = "";
  function paintSaved(tries) {
    clearTimeout(savedTimer);
    tries = tries || 0;
    savedTimer = setTimeout(function () {
      var e = lastRead();
      var on = !!(e && shownPage && String(e.page) === shownPage);
      q("[data-frm-saved]").hidden = !on;
      if (!on && tries < 5) paintSaved(tries + 1);
    }, 700);
  }

  var arrival = window.__frmArrival;
  var fromSaved = !!(arrival && arrival.saved);
  var resumed = fromSaved ? String(arrival.saved.page) : (function () {
    if (!arrival || arrival.p || arrival.hash) return null;
    var e = lastRead();
    if (!e || e.top || e.page == null) return null;
    var pg = String(e.page);
    return !/^\d+$/.test(pg) || Number(pg) > 3 ? pg : null;
  })();
  var resumeBox = q("[data-frm-resume]");
  var resumeAt = 0;
  var noteTimer = 0;
  function hideResume() { clearTimeout(noteTimer); if (!resumeBox.hidden) { resumeBox.hidden = true; } }
  if (resumed) {
    q("[data-frm-resume-t]").textContent = (fromSaved ? "Back at your saved place, p. " : "Back where you stopped, p. ") + resumed + ".";
    resumeBox.hidden = false;
    setTimeout(function () { resumeAt = scroll.scrollTop; }, 2500);
    scroll.addEventListener("scroll", function () {
      if (resumeAt && Math.abs(scroll.scrollTop - resumeAt) > 600) hideResume();
    }, { passive: true });
  }
  q("[data-frm-resume-x]").addEventListener("click", hideResume);
  q("[data-frm-resume-go]").addEventListener("click", function () {
    hideResume();
    touched = true;
    var first = document.querySelector("#nav .nav-node a.nn-t");
    if (first) press(first);
    else scroll.scrollTop = 0;
  });

  /* Save place (Tools): the reader's own mark, kept until they save again.
     It holds the paragraph being read, the first one whose text reaches
     below the header, and app-reader-early.js opens the work there next
     time. The automatic place above still records every page turn; a saved
     place wins over it. Kept on this device, like that one. */
  var PLACES = "fr_saved_place";
  function places() {
    try { return JSON.parse(window.localStorage.getItem(PLACES) || "{}") || {}; } catch (e) { return {}; }
  }
  function rowInView() {
    var line = headBottom() + 16;
    return Array.prototype.find.call(document.querySelectorAll("#reading .row[id]:not(.rapp)"), function (r) {
      return r.getClientRects().length && r.getBoundingClientRect().bottom > line;
    }) || null;
  }
  function savedHere() {
    var spot = workKey && places()[workKey];
    var row = spot && rowInView();
    return !!(row && row.id === spot.ref);
  }
  function savePlace() {
    var row = rowInView();
    var m = row && /^b(.+)-\d+$/.exec(row.id);
    if (!m || !workKey) return null;
    var folio = row.closest(".folio");
    /* How far into a long paragraph the reader was, as a share of its height, so a new text size keeps the line. */
    var box = row.getBoundingClientRect();
    var at = box.height ? Math.min(1, Math.max(0, (headBottom() + 16 - box.top) / box.height)) : 0;
    var spot = { ref: row.id, at: Math.round(at * 100) / 100, page: (folio && folio.getAttribute("data-page")) || m[1], ts: Date.now() };
    var all = places();
    all[workKey] = spot;
    try { window.localStorage.setItem(PLACES, JSON.stringify(all)); } catch (e) { return null; }
    return spot;
  }
  /* The engine lands an anchor measured from its own toolbar, which this
     header replaces, so the saved paragraph arrives well down the screen.
     Once the landing has held still, the paragraph is brought up under the
     header, unless the reader has started moving. */
  if (fromSaved) {
    var moved = false;
    var stop = function () { moved = true; };
    ["touchstart", "wheel"].forEach(function (t) { scroll.addEventListener(t, stop, { passive: true, once: true }); });
    document.addEventListener("keydown", stop, { once: true });
    var lastY = null, still = 0, settleTries = 0;
    (function settle() {
      if (moved || touched || ++settleTries > 60) return;
      var el = document.getElementById(arrival.saved.ref);
      var y = el && el.getClientRects().length ? Math.round(el.getBoundingClientRect().top) : null;
      still = y !== null && y === lastY ? still + 1 : 0;
      lastY = y;
      if (still < 3) { setTimeout(settle, 250); return; }
      keepUntil = Date.now() + 3000;
      showBar();
      var into = Math.min(1, Math.max(0, Number(arrival.saved.at) || 0)) * el.getBoundingClientRect().height;
      scroll.scrollTop += y + into - headBottom() - (into ? 16 : 14);
      resumeAt = scroll.scrollTop;
    })();
  }

  /* The answer to a press, in the resume line's place, without its button. */
  function note(msg) {
    q("[data-frm-resume-t]").textContent = msg;
    q("[data-frm-resume-go]").hidden = true;
    resumeBox.hidden = false;
    showBar();
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () {
      resumeBox.hidden = true;
      q("[data-frm-resume-go]").hidden = false;
    }, 4000);
  }

  /* The original title and the printing's year: the citation record the
     reader's own Cite tool loads (read-tools.js), the same address, so the
     browser answers it from cache. Missing, the line keeps the author only. */
  if (work) {
    fetch("https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/cite?w=" + encodeURIComponent(work) + "&record=1")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var rec = d && d.record;
        if (!rec) return;
        var bits = [rec.title_orig, rec.year].filter(Boolean).join(", ");
        if (bits) q("[data-frm-orig]").textContent = " · " + bits;
      })
      .catch(function () {});
  }

  /* "AI translated from Latin": the first fact of the reader's own AI
     Transparency panel. Shown only once the panel has said it. */
  function paintAi() {
    var facts = Array.prototype.map.call(document.querySelectorAll("[data-tt-facts] .fr-tt-fact"), text);
    var btn = q("[data-frm-ai]");
    var label = facts.filter(function (f) { return /translated from/i.test(f); })[0] || facts[0] || "";
    if (label && /translat/i.test(label)) {
      /* The compact header says "AI translated"; the whole label is kept for the full header and for screen readers. */
      const from = document.createElement("span");
      from.className = "frm-ai-from";
      from.textContent = label.replace(/^.*?translated/i, "");
      btn.replaceChildren(label.slice(0, label.length - from.textContent.length), from);
      btn.setAttribute("aria-label", label);
      btn.hidden = false;
    }
    return !!label;
  }

  q("[data-frm-full]").addEventListener("click", (e) => {
    const full = head.classList.toggle("frm-full");
    e.currentTarget.setAttribute("aria-expanded", String(full));
  });
  q("[data-frm-prev]").addEventListener("click", function () { turn(-1); });
  q("[data-frm-next]").addEventListener("click", function () { turn(1); });
  q("[data-frm-search]").addEventListener("click", function () { press(tool("find")); });
  q("[data-frm-ai]").addEventListener("click", function () { sheetTop(); press(tool("x-tt")); });

  /* ── The sheets ───────────────────────────────────────────────── */
  var wrap = document.createElement("div");
  wrap.className = "frm-sheet";
  wrap.hidden = true;
  wrap.innerHTML = '<button type="button" class="frm-scrim" aria-label="Close" tabindex="-1"></button>' +
    '<div class="frm-panel" role="dialog" aria-modal="true" aria-labelledby="frmPanelH"></div>';
  document.body.appendChild(wrap);
  var panel = wrap.querySelector(".frm-panel");
  var openKey = null;
  var opener = null;

  /* Sheets sit between the site masthead (when it is showing) and the tab
     bar, as in the mockup; the engine's AI Transparency sheet reads the
     same value. */
  function sheetTop() {
    var mast = document.querySelector("header.site-header");
    var top = mast ? Math.max(0, Math.round(mast.getBoundingClientRect().bottom)) : 0;
    document.documentElement.style.setProperty("--frm-top", top + "px");
  }

  var panelHead = function (h) {
    return '<div class="frm-panel-h"><h3 id="frmPanelH">' + h + '</h3><button type="button" class="frm-close" data-frm-close>Close</button></div>';
  };

  function lanes() {
    var en = pressed(byId("m-en")), src = pressed(byId("m-par"));
    var name = text(byId("source-size-name")) || "Latin";
    if (en && src) return "Both";
    if (src) return name + " only";
    return "English only";
  }
  function themeNow() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t === "sepia" || t === "dark" || t === "light") return t;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function gateSuffix(name) {
    var g = window.MOFeatureGate;
    if (!g || g.allowed(name)) return "";
    var beta = window.MO_TFR_BETA_OPEN_TO_ALL_MEMBERS !== false;
    return name === "ask" || beta ? " · Subscribers" : " · Members";
  }

  function contentsHtml() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll("#nav .nav-node"));
    if (!nodes.length) return null;
    return panelHead("Contents") + '<div class="frm-toc">' + nodes.map(function (n, i) {
      var link = n.querySelector("a.nn-t");
      var title = n.getAttribute("data-fr-title-full") || text(link);
      var m = /--nav-depth:\s*(\d+)/.exec(n.getAttribute("style") || "");
      var depth = m ? +m[1] : 0;
      var page = n.getAttribute("data-page");
      return '<button type="button" data-frm-node="' + i + '" class="' + (depth >= 2 ? "d3" : "") + (n.classList.contains("on") ? " on" : "") + '"' +
        (n.classList.contains("on") ? ' aria-current="location"' : "") + ">" + esc(title) +
        (page ? "<span>p. " + esc(page) + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }

  function textHtml() {
    return panelHead("Text") + textSets();
  }
  function textSets() {
    var size = byId("tzs") ? byId("tzs").value : "";
    var layout = pressed(byId("readerPageView")) ? "Pages" : "Flow";
    var notes = pressed(byId("readerNotesAll")) ? "Show all" : "On demand";
    var font = pressed(byId("fSans")) ? "Sans" : pressed(byId("fEasy")) ? "Legible" : "Serif";
    return '<div class="frm-set"><span>Text size</span><span class="frm-stp">' +
        '<button type="button" data-frm-size="-1" aria-label="Smaller">A−</button><span class="frm-stp-n">' + esc(size) + "</span>" +
        '<button type="button" data-frm-size="1" aria-label="Larger">A+</button></span></div>' +
      '<div class="frm-set"><span>Layout</span><button type="button" class="frm-val" data-frm-cycle="layout" aria-label="Layout: ' + layout + '. Change">' + layout + "</button></div>" +
      '<div class="frm-set"><span>Footnotes</span><button type="button" class="frm-val" data-frm-cycle="notes" aria-label="Footnotes: ' + notes + '. Change">' + notes + "</button></div>" +
      '<div class="frm-set"><span>Font</span><button type="button" class="frm-val" data-frm-cycle="font" aria-label="Font: ' + font + '. Change">' + font + "</button></div>";
  }

  /* 2027: Language, one sheet, three choices. The drawer's own Language button
     (tool "x-lang") cycles Both, English, source; it is pressed until the
     lanes match, so its lane logic and place-keeping do the work. */
  function laneKey() {
    var en = pressed(byId("m-en")), src = pressed(byId("m-par"));
    return en && src ? "both" : src ? "src" : "en";
  }
  function langHtml() {
    var name = text(byId("source-size-name")) || "Latin";
    var cur = laneKey();
    var c = function (k, label) {
      return '<button type="button" role="menuitemradio" data-frm-lane="' + k + '" aria-checked="' + (cur === k) + '">' + esc(label) + "</button>";
    };
    return panelHead("Language") + '<div class="frm-langs" role="menu" aria-label="Language">' +
      c("en", "English") + c("src", name) + c("both", "Both") + "</div>";
  }
  var toolsTab = "text";
  function flipToolsHtml() {
    var theme = themeNow();
    var keep = tool("x-keep");
    var kept = pressed(keep) || pressed(byId("rdKeep"));
    var flow = tool("x-flow");
    var b = function (act, icon, label, isPressed) {
      return '<button type="button" data-frm-tool="' + act + '"' + (isPressed !== undefined ? ' aria-pressed="' + isPressed + '"' : "") + ">" + icon + esc(label) + "</button>";
    };
    var tabs = [["text", "Text"], ["study", "Study"], ["share", "Save and share"], ["page", "This page"]];
    var body = {
      text: '<div class="frm-set"><span>Theme</span><button type="button" class="frm-val" data-frm-tool="x-theme" aria-label="Theme: ' + { light: "Light", sepia: "Linen", dark: "Dark" }[theme] + '. Change">' + { light: "Light", sepia: "Linen", dark: "Dark" }[theme] + "</button></div>" + textSets(),
      study: '<div class="frm-tools">' + b("study", I.scan, "The printed page") + b("nb", I.search, "Research" + gateSuffix("tfr-research")) + b("x-ask", I.info, "Ask" + gateSuffix("ask")) + b("x-tt", I.info, "AI Transparency") + "</div>",
      share: '<div class="frm-tools">' + b("x-keep", kept ? I.markF : I.mark, kept ? "Bookmarked" : "Bookmark", kept) + b("x-link", I.link, "Copy link") + "</div>",
      page: '<div class="frm-tools">' + b("x-flow", I.pages, text(flow && flow.querySelector(".lb")) || "Pages") + (music.ok ? b("music", I.music, "Music") : "") + b("x-report", I.flag, "Report") + "</div>",
    };
    return panelHead("Tools") +
      '<div class="frm-tabs" role="tablist" aria-label="Tools">' + tabs.map(function (t) {
        return '<button type="button" role="tab" data-frm-tab="' + t[0] + '" aria-selected="' + (toolsTab === t[0]) + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="frm-tabpanel" role="tabpanel">' + body[toolsTab] + "</div>";
  }

  function toolsHtml() {
    if (flip) return flipToolsHtml();
    var theme = themeNow();
    var keep = tool("x-keep");
    var kept = pressed(keep) || pressed(byId("rdKeep"));
    var flow = tool("x-flow");
    var split = document.querySelector(".fr-tb-paras");
    var here = savedHere();
    var b = function (act, icon, label, isPressed) {
      return '<button type="button" data-frm-tool="' + act + '"' + (isPressed !== undefined ? ' aria-pressed="' + isPressed + '"' : "") + ">" + icon + esc(label) + "</button>";
    };
    return panelHead("Tools") + '<div class="frm-tools">' +
      b("lang", I.both, lanes()) +
      b("study", I.scan, "Scan") +
      b("nb", I.search, "Research" + gateSuffix("tfr-research")) +
      b("x-ask", I.info, "Ask" + gateSuffix("ask")) +
      b("x-flow", I.pages, text(flow && flow.querySelector(".lb")) || "Pages") +
      /* The desktop's Split paragraphs (faith-port-read-paragraphs.js), pressed for the phone. */
      (split && !split.hidden ? b("paras", I.paras, "Split paragraphs", pressed(split)) : "") +
      b("x-theme", theme === "dark" ? I.moon : I.sun, { light: "Light", sepia: "Sepia", dark: "Dark" }[theme]) +
      b("x-tt", I.info, "AI Transparency") +
      b("x-link", I.link, "Copy link") +
      b("x-keep", kept ? I.markF : I.mark, kept ? "Bookmarked" : "Bookmark", kept) +
      b("place", I.pin, here ? "Place saved" : "Save place") +
      b("x-report", I.flag, "Report") +
      (music.ok ? b("music", I.music, "Music") : "") +
      "</div>";
  }

  /* 2027 (Ian, Dec 10 2026): Tools on a phone is the desktop's own dialog (#fxTools, assets/js/flip/tfr-reader.js) set in
     this sheet, so both widths offer the same doors and settings. It goes back where it lives whenever the sheet changes. */
  function fxHome() {
    var fx = window.FXTools && window.FXTools.el;
    if (fx && panel.contains(fx)) { fx.hidden = true; (fx.__home || document.body).appendChild(fx); }
  }
  function render() {
    fxHome();
    var fx = flip && openKey === "tools" && window.FXTools && window.FXTools.el;
    if (fx) {
      panel.innerHTML = panelHead("Tools");
      fx.__home = fx.__home || fx.parentNode;
      panel.appendChild(fx);
      fx.hidden = false;
      window.FXTools.paint();
      return;
    }
    var html = openKey === "contents" ? contentsHtml() : openKey === "text" ? textHtml() : openKey === "lang" ? langHtml() : toolsHtml();
    panel.innerHTML = html;
  }

  function open(key, from) {
    touched = true;
    if (key === "contents" && !document.querySelector("#nav .nav-node")) { press(tool("toc")); return; }
    openKey = key;
    opener = from || document.activeElement;
    render();
    sheetTop();
    wrap.hidden = false;
    document.documentElement.classList.add("frm-sheet-open");
    dock.querySelectorAll("[data-frm-open]").forEach(function (d) {
      d.setAttribute("aria-pressed", String(d.getAttribute("data-frm-open") === key));
    });
    var cur = panel.querySelector(".frm-toc .on");
    if (cur) cur.scrollIntoView({ block: "center" });
    var close = panel.querySelector("[data-frm-close]");
    if (close) close.focus({ preventScroll: true });
  }
  function shut() {
    if (wrap.hidden) return;
    wrap.hidden = true;
    fxHome();
    openKey = null;
    document.documentElement.classList.remove("frm-sheet-open");
    dock.querySelectorAll("[data-frm-open]").forEach(function (d) { d.setAttribute("aria-pressed", "false"); });
    if (opener && opener.focus) opener.focus({ preventScroll: true });
    opener = null;
  }

  const onOpen = function (e) {
    var t = e.target.closest("[data-frm-open]");
    if (!t) return;
    var key = t.getAttribute("data-frm-open");
    if (openKey === key) shut(); else open(key, t);
  };
  head.addEventListener("click", onOpen);
  dock.addEventListener("click", function (e) { if (!head.contains(dock)) onOpen(e); });

  wrap.addEventListener("click", function (e) {
    if (e.target.closest(".frm-scrim") || e.target.closest("[data-frm-close]")) { shut(); return; }
    var node = e.target.closest("[data-frm-node]");
    if (node) {
      var n = document.querySelectorAll("#nav .nav-node")[+node.getAttribute("data-frm-node")];
      shut();
      press(n && n.querySelector("a.nn-t"));
      return;
    }
    var tab = e.target.closest("[data-frm-tab]");
    if (tab) {
      toolsTab = tab.getAttribute("data-frm-tab");
      render();
      panel.querySelector('[data-frm-tab="' + toolsTab + '"]').focus();
      return;
    }
    var lane = e.target.closest("[data-frm-lane]");
    if (lane) {
      var want = lane.getAttribute("data-frm-lane");
      for (var i = 0; i < 3 && laneKey() !== want && tool("x-lang"); i++) press(tool("x-lang"));
      shut();
      return;
    }
    var size = e.target.closest("[data-frm-size]");
    if (size) { press(byId(size.getAttribute("data-frm-size") === "1" ? "szUp" : "szDn")); render(); return; }
    var cyc = e.target.closest("[data-frm-cycle]");
    if (cyc) {
      var k = cyc.getAttribute("data-frm-cycle");
      if (k === "layout") press(byId(pressed(byId("readerPageView")) ? "readerFlowView" : "readerPageView"));
      else if (k === "notes") press(byId(pressed(byId("readerNotesAll")) ? "readerNotesDemand" : "readerNotesAll"));
      else if (k === "font") press(byId(pressed(byId("fSerif")) ? "fSans" : pressed(byId("fSans")) ? "fEasy" : "fSerif"));
      render();
      wrap.querySelector('[data-frm-cycle="' + k + '"]').focus();
      return;
    }
    var tb = e.target.closest("[data-frm-tool]");
    if (!tb) return;
    var act = tb.getAttribute("data-frm-tool");
    if (act === "music") { shut(); music.open(); return; }
    if (act === "paras") {
      press(document.querySelector(".fr-tb-paras"));
      render();
      panel.querySelector('[data-frm-tool="paras"]').focus();
      return;
    }
    if (act === "place") {
      var spot = savePlace();
      shut();
      note(spot ? "Place saved, p. " + spot.page + ". The work opens here next time." : "This place could not be saved on this device.");
      return;
    }
    if (act === "lang") { press(tool("x-lang")); render(); panel.querySelector('[data-frm-tool="lang"]').focus(); return; }
    if (act === "x-theme" || act === "x-keep") {
      var wasKept = pressed(tool("x-keep")) || pressed(byId("rdKeep"));
      press(tool(act));
      /* 2027 (Ian, Dec 5): a bookmark is also the notebook's "Save this place". */
      if (flip && act === "x-keep" && !wasKept) {
        setTimeout(function () {
          if (!document.querySelector(".feature-gate-modal.is-visible")) press(byId("nbSaveReadingPlace"));
        }, 30);
      }
      /* Bookmarking can open the sign-up box instead; then the sheet makes way. */
      setTimeout(function () {
        if (document.querySelector(".feature-gate-modal")) shut();
        else if (openKey === "tools") { render(); var again = panel.querySelector('[data-frm-tool="' + act + '"]'); if (again) again.focus(); }
      }, 60);
      return;
    }
    shut();
    if (act === "x-tt" || act === "study") sheetTop();
    press(tool(act));
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !wrap.hidden) { e.stopPropagation(); shut(); }
  }, true);
  window.FRMSheet = { shut: shut };

  /* ── Keeping the header current ───────────────────────────────── */
  var queued = false;
  var refresh = function () {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; paintHead(); });
  };
  scroll.addEventListener("scroll", refresh, { passive: true });
  ["h1", "reader-location", "reader-author", "pgTotal"].forEach(function (id) {
    var el = byId(id);
    if (el) new MutationObserver(refresh).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
  });
  document.addEventListener("click", function () { setTimeout(refresh, 120); }, true);
  if (flip && tool("x-lang")) new MutationObserver(refresh).observe(tool("x-lang"), { attributes: true, attributeFilter: ["hidden"] });
  paintHead();

  if (!paintAi()) {
    var tries = 0;
    var watch = new MutationObserver(function () {
      if (paintAi() || ++tries > 400) watch.disconnect();
    });
    watch.observe(document.body, { childList: true, subtree: true });
  }

  /* The mockup opens on its header. The engine lands on the page asked for
     and counts that landing as reading down, so its toolbar (and this header
     in it) starts hidden. Once the landing has settled, and only if the
     reader has not touched the page yet, the header comes back, exactly as
     it would on a first scroll up. */
  var touched = false;
  ["touchstart", "pointerdown", "wheel", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { touched = true; }, { once: true, passive: true });
  });
  var started = Date.now();
  var reveal = function () {
    if (Date.now() < keepUntil) { showBar(); return; }
    if (touched || !mq.matches || Date.now() - started > 15000) return;
    var root = document.documentElement;
    if (root.classList.contains("mh-hide") || root.classList.contains("mh-mini") || root.classList.contains("fr-bar-hidden")) {
      root.classList.remove("mh-hide", "mh-mini", "fr-bar-hidden");
    }
    if (window.scrollY) window.scrollTo(0, 0);
    land();
  };
  /* A plain landing on a page (?p=, or the engine's own #bN-0) opens with
     that page's top just under the header, as the mockup opens. An address
     naming a passage keeps the passage the engine scrolled to. */
  var landed = 0;
  function land() {
    /* A saved place keeps its own line (Save place), not the page's top. */
    if (fromSaved) return;
    var m = /^#b(\d+)-0$/.exec(window.location.hash);
    if (window.location.hash && !m) return;
    var want = m ? +m[1] : +(new URLSearchParams(window.location.search).get("p") || 0);
    if (!want || landed > 8) return;
    var list = folios(), f = null;
    for (var i = 0; i < list.length; i++) if (+list[i].getAttribute("data-page") >= want && hasText(list[i])) { f = list[i]; break; }
    if (!f) return;
    var d = f.getBoundingClientRect().top - headBottom() - 14;
    if (Math.abs(d) > 2 && Math.abs(d) < 2000) { landed++; scroll.scrollTop += d; refresh(); }
  }
  new MutationObserver(reveal).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  if (window.ResizeObserver) new ResizeObserver(function () { reveal(); }).observe(head);
  reveal();
  [800, 2000, 4000, 7000].forEach(function (ms) { setTimeout(reveal, ms); });

  mq.addEventListener && mq.addEventListener("change", function () { if (!mq.matches) shut(); });
  mq.addEventListener && mq.addEventListener("change", function () { if (!mq.matches) music.stop(); });
})();
