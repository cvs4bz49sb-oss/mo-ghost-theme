/*
 * Daily Liturgy reader: follow-along and the bottom mini player.
 *
 * Follow-along works like the essay player's (article-audio.js): the part
 * being read gets an orange line down its left side, the page scrolls with
 * the audio, and a tap on a prayer, line or reading moves the audio there.
 * Scrolling away stops the following and shows "Back to audio".
 *
 * The timing comes from the episode's Buzzsprout transcript, which has a
 * start time for every word (mo-podcast-feed's /words/ route). Each block on the page is matched
 * to the transcript in reading order by its opening words. Blocks the
 * narrator doesn't read (another translation, Bible in 2 Years, the Advent
 * reading) simply get no line. A day whose page and episode disagree, or an
 * episode with no transcript yet, plays without following.
 *
 * Once the reader scrolls past the player at the top, the essay player's
 * bar (.mo-player, styled by app-player.css on phones) rises at the bottom,
 * tucked away; tap or swipe it up for the controls.
 *
 * The audio itself is daily-liturgy-reader.js's (window.MODLRPlayer).
 */
(function () {
  "use strict";

  const page = document.querySelector("[data-dlr-page]");
  const content = page && page.querySelector("[data-dlr-body]");
  const P = window.MODLRPlayer;
  if (!page || !content || !P || !P.audio) return;
  const { audio } = P;
  const SKIP = 15;
  const SLIVER = 32; // matches screen.css .mo-player.is-open.is-collapsed
  const root = document.documentElement;
  const mq = window.matchMedia("(max-width: 719px)");
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Words ─────────────────────────────────────────────────────
  // Lowercase words without punctuation. Verse numbers and the narrator's
  // spoken numbers never line up, so bare numbers are dropped on both sides.
  function words(text) {
    return String(text || "").toLowerCase().replace(/[’']/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim().split(" ")
      .filter((w) => w && !/^\d+$/.test(w));
  }

  // Longest common subsequence of two short word lists.
  function lcs(a, b) {
    const row = new Array(b.length + 1).fill(0);
    for (let i = 0; i < a.length; i++) {
      let prev = 0;
      for (let j = 0; j < b.length; j++) {
        const keep = row[j + 1];
        row[j + 1] = a[i] === b[j] ? prev + 1 : Math.max(row[j + 1], row[j]);
        prev = keep;
      }
    }
    return row[b.length];
  }

  // ── Blocks on the page ───────────────────────────────────────
  // Each prayer line, paragraph and reading; a container only when it has
  // no paragraphs of its own. Hidden parts (collapsed Scripture) are left out.
  function blocks() {
    // .fx-bq is a stanza and .fx-bd a psalm's title, which the episode may not read (lib/bible-format.js).
    const all = Array.from(content.querySelectorAll("p:not(.fx-bd), .fx-bq, .dlr-line, .dlr-prayer-text, .dlr-scripture-text"));
    return all.filter((b) => {
      if (b.closest("button, summary, .dlr-scripture-gap")) return false;
      if (b.matches(".dlr-prayer-text, .dlr-scripture-text") && b.querySelector("p, .fx-bq, .dlr-line")) return false;
      if (b.tagName === "P" && b.parentElement && b.parentElement.closest("p")) return false;
      if (!b.getClientRects().length) return false;
      return spoken(b).length > 0;
    });
  }

  // A block's words without its verse numbers, which sit against the word after them ("1The").
  function spoken(b) {
    const copy = b.cloneNode(true);
    copy.querySelectorAll("sup").forEach((s) => s.remove());
    return words(copy.textContent);
  }

  // Where block words `bw` begin in the transcript, searching from `from`.
  // The opening words have to come back in order; the first word (or the
  // second, when the transcriber missed the first) anchors the start time.
  const NEAR = 80; // words: the next block is usually right here
  const FAR = 1500; // a reading the page doesn't show can sit in between
  function find(bw, W, from) {
    const n = Math.min(10, bw.length);
    const head = bw.slice(0, n);
    const hi = Math.min(W.length, from + (n < 3 ? 40 : FAR));
    for (let i = from; i < hi; i++) {
      const { w } = W[i];
      if (w !== head[0] && !(n >= 4 && w === head[1])) continue;
      const start = w === head[0] ? i : i - 1;
      if (n < 3) {
        if (head.every((x, k) => W[i + k] && W[i + k].w === x)) return i;
        continue;
      }
      const win = W.slice(Math.max(0, start), start + n + 4).map((x) => x.w);
      const score = lcs(head, win) / n;
      if (score >= (i - from < NEAR ? 0.7 : 0.85)) return i;
    }
    return -1;
  }

  // ── Auto-scroll setting (Options) ─────────────────────────────
  // On unless the reader turns it off. Off, the line and tap-to-seek stay
  // and the page stays where the reader puts it.
  const SCROLL_KEY = "mo-liturgy-autoscroll";
  let scrollOn = true;
  try { scrollOn = localStorage.getItem(SCROLL_KEY) !== "off"; } catch (_) { /* storage blocked: on */ }
  function autoScroll() { return scrollOn; }
  const scrollRow = page.querySelector("[data-dlr-scroll-row]");
  function paintScroll() {
    if (!scrollRow) return;
    scrollRow.querySelectorAll("[data-dlr-scroll]").forEach((b) => {
      const on = (b.getAttribute("data-dlr-scroll") === "on") === scrollOn;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  if (scrollRow) {
    scrollRow.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dlr-scroll]");
      if (!b) return;
      scrollOn = b.getAttribute("data-dlr-scroll") === "on";
      try { localStorage.setItem(SCROLL_KEY, scrollOn ? "on" : "off"); } catch (_) { /* this page only */ }
      paintScroll();
      following = true;
      returnBtn.hidden = true;
    });
    paintScroll();
  }

  // ── Follow-along ──────────────────────────────────────────────
  let W = []; // [{ w, t }] the loaded episode's transcript, one entry per word
  let timed = []; // [{ el, t }] in reading order
  let byEl = new Map();
  let currentIdx = -1;
  let started = false; // this episode has played; the lines and taps are on
  let following = true;
  let ownScroll = false;
  let ownScrollTimer = 0;
  let settleUntil = 0;
  let loadToken = 0;
  let transcriptFor = "";

  function clear() {
    timed.forEach((x) => { x.el.removeAttribute("data-mo-follow"); x.el.classList.remove("is-audio-current"); });
    timed = [];
    byEl = new Map();
    currentIdx = -1;
    content.classList.remove("is-following-along");
    returnBtn.hidden = true;
  }

  function align() {
    clear();
    if (!W.length) return;
    const all = blocks();
    let from = 0;
    all.forEach((b) => {
      const bw = spoken(b);
      const i = find(bw, W, from);
      if (i < 0) return;
      timed.push({ el: b, t: W[i].t });
      from = i + Math.max(1, Math.floor(bw.length * 0.6));
    });
    // Too few matches means the page and the episode disagree (another
    // day on screen while this one plays): offer nothing rather than wrong lines.
    if (timed.length < Math.max(4, all.length * 0.3)) { timed = []; return; }
    timed.forEach((x) => { x.el.setAttribute("data-mo-follow", ""); byEl.set(x.el, x); });
    content.classList.toggle("is-following-along", started);
    tick();
  }

  // Word start times from the episode's Buzzsprout transcript, through the
  // podcast feed worker (the site CSP allows it, not buzzsprout.com):
  // GET <feed>/words/daily-liturgy/<id> → {"words": [[seconds, "word"], …]}.
  const FEED = ((document.body.getAttribute("data-podcast-feed-url") || "").trim()
    || "https://mo-podcast-feed.mo-podcast-feed.workers.dev").replace(/\/+$/, "");
  function loadTranscript(ep) {
    const id = ep && /^\d{4,12}$/.test(String(ep.id || "")) ? String(ep.id) : "";
    if (id === transcriptFor) return;
    transcriptFor = id;
    const token = ++loadToken;
    W = [];
    started = !audio.paused;
    clear();
    if (!id) return;
    fetch(`${FEED}/words/daily-liturgy/${id}`, { mode: "cors", credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j) => {
        if (token !== loadToken || !j || !Array.isArray(j.words)) return;
        const out = [];
        j.words.forEach((x) => {
          if (!Array.isArray(x) || typeof x[0] !== "number") return;
          words(x[1]).forEach((w) => out.push({ w, t: x[0] }));
        });
        W = out;
        align();
      });
  }

  // The reader paints the prayers at once and the readings as they arrive,
  // and repaints on a new day, translation or plan.
  let alignTimer = 0;
  new MutationObserver(() => {
    clearTimeout(alignTimer);
    alignTimer = setTimeout(align, 400);
  }).observe(content, { childList: true, subtree: true, characterData: true });

  function band() {
    const h = bar.hidden ? 0 : parseFloat(getComputedStyle(root).getPropertyValue("--mo-player-h")) || 0;
    const tabbar = document.querySelector("[data-app-tabbar]");
    const tabH = tabbar && tabbar.offsetParent ? tabbar.offsetHeight : 0;
    return { top: 72, bottom: window.innerHeight - h - tabH - 24 };
  }


  // Our own scroll lasts until scrollend (timer fallback for Safari
  // without it); until then the scroll handler leaves following alone.
  window.addEventListener("scrollend", () => {
    if (!ownScroll) return;
    clearTimeout(ownScrollTimer);
    ownScrollTimer = setTimeout(() => { ownScroll = false; }, 50);
  });

  // Where the narrator is, on screen: the top of the part being read, or,
  // in a long part (a whole reading is one block), the point the narrator
  // has reached through it, at the narrator's pace.
  function readingPoint(t) {
    const x = timed[currentIdx];
    const r = x.el.getBoundingClientRect();
    const { top, bottom } = band();
    if (r.height < (bottom - top) * 0.5) return r.top;
    const next = timed[currentIdx + 1];
    const t1 = next ? next.t : audio.duration;
    if (!isFinite(t1) || t1 <= x.t) return r.top;
    return r.top + r.height * Math.min(1, Math.max(0, (t - x.t) / (t1 - x.t)));
  }

  // Keeps the reading point in the upper part of the screen. `moved`: a new
  // part began, so bring it in even if it is only just off the band.
  function follow(t, moved, now) {
    if (!autoScroll() || !following || document.hidden || currentIdx < 0) return;
    if (audio.paused && !now) return;
    if (ownScroll && !moved) return;
    const y = readingPoint(t);
    const { top, bottom } = band();
    const span = bottom - top;
    const lo = top + span * (moved ? 0.05 : 0);
    const hi = top + span * (moved ? 0.75 : 0.6);
    if (y >= lo && y <= hi) return;
    ownScroll = true;
    clearTimeout(ownScrollTimer);
    ownScrollTimer = setTimeout(() => { ownScroll = false; }, 2500);
    // "instant", not "auto": html has scroll-behavior: smooth.
    window.scrollTo({ top: window.scrollY + y - (top + span * 0.3), behavior: reduceMotion || now ? "instant" : "smooth" });
  }

  function tick() {
    if (!timed.length || !started) return;
    const t = audio.currentTime;
    let idx = -1;
    for (let i = 0; i < timed.length; i++) { if (timed[i].t <= t + 0.25) idx = i; else break; }
    if (idx === currentIdx) { if (idx >= 0) follow(t, false); return; }
    if (currentIdx >= 0) timed[currentIdx].el.classList.remove("is-audio-current");
    currentIdx = idx;
    if (idx < 0) return;
    const elm = timed[idx].el;
    elm.classList.add("is-audio-current");
    // Readings start collapsed on phones: open the one being read.
    const box = elm.closest(".dlr-scripture.is-collapsed");
    const ref = box && box.querySelector(".dlr-scripture-ref");
    if (ref) ref.click();
    // Locked phone or background tab: the audio plays on, the page waits.
    follow(t, true);
  }

  // A scroll we didn't start, that leaves the part being read out of
  // view, means the reader went elsewhere: stop following.
  window.addEventListener("scroll", () => {
    if (!started || !timed.length || currentIdx < 0 || source !== audio) return;
    if (ownScroll || document.hidden || performance.now() < settleUntil) return;
    const y = readingPoint(audio.currentTime);
    const { top, bottom } = band();
    const vis = y > top - 40 && y < bottom;
    if (following && !vis) { following = false; returnBtn.hidden = !scrollOn; }
    else if (!following && vis) { following = true; returnBtn.hidden = true; }
  }, { passive: true });

  // Back from a locked phone: the reader is where the audio is, at once.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !started || !following || currentIdx < 0) return;
    settleUntil = performance.now() + 800;
    follow(audio.currentTime, true, true);
  });

  // Tap a part to move the audio there. Links, buttons and text selection
  // keep their own behavior; a double-click to select a word is not a seek.
  const selecting = () => {
    const sel = window.getSelection && window.getSelection();
    return !!(sel && !sel.isCollapsed);
  };
  function playFrom(block) {
    const x = block && byEl.get(block);
    if (!x) return;
    audio.currentTime = x.t;
    following = true;
    returnBtn.hidden = true;
    tick();
    if (audio.paused) P.play();
  }
  // "Play from here" on a verse's card (dl-study.js).
  content.addEventListener("dlr-play-from", (e) => { playFrom(e.target); });
  let wasSelecting = false;
  let pending = 0;
  content.addEventListener("pointerdown", () => { wasSelecting = selecting(); });
  content.addEventListener("click", (e) => {
    clearTimeout(pending);
    if (!started || !timed.length || wasSelecting || e.detail > 1) return;
    if (e.target.closest("a, button, input, textarea, select, summary, label, [role=button]")) return;
    if (selecting()) return;
    const b = e.target.closest("[data-mo-follow]");
    if (!b || !byEl.get(b)) return;
    pending = setTimeout(() => { if (!selecting()) playFrom(b); }, 250);
  });

  // ── Mini player ───────────────────────────────────────────────
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (k === "text") node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach((c) => node.appendChild(c));
    return node;
  }
  function icon(path, cls) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", `mo-player-icon ${cls || ""}`.trim());
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", path);
    svg.appendChild(p);
    return svg;
  }
  const PATHS = {
    play: "M8 5.5v13l11-6.5z",
    pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
    back: "M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z",
    fwd: "M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z",
    close: "M6.4 5L5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z",
  };

  const art = el("img", { class: "mo-player-art", src: P.artwork, alt: "", width: "56", height: "56" });
  const titleEl = el("div", { class: "mo-player-title", text: "The Daily Liturgy" });
  const bylineEl = el("div", { class: "mo-player-byline", text: "The Daily Liturgy" });
  const backBtn = el("button", { class: "mo-player-skip", type: "button", "aria-label": `Back ${SKIP} seconds` }, [icon(PATHS.back)]);
  const playBtn = el("button", { class: "mo-player-play", type: "button", "aria-label": "Play" },
    [icon(PATHS.play, "mo-player-icon--play"), icon(PATHS.pause, "mo-player-icon--pause")]);
  const fwdBtn = el("button", { class: "mo-player-skip", type: "button", "aria-label": `Forward ${SKIP} seconds` }, [icon(PATHS.fwd)]);
  const curEl = el("span", { class: "mo-player-time", text: "0:00" });
  const durEl = el("span", { class: "mo-player-time mo-player-time--dur", text: "--:--" });
  const scrub = el("input", {
    class: "mo-player-scrub", type: "range", min: "0", max: "1000", step: "1", value: "0",
    "aria-label": "Seek", "aria-valuetext": "0:00",
  });
  const closeBtn = el("button", { class: "mo-player-close", type: "button", "aria-label": "Close player" }, [icon(PATHS.close)]);
  const handle = el("button", {
    class: "mo-player-handle", type: "button", "aria-expanded": "false", "aria-label": "Show player",
  }, [el("span", { class: "mo-player-grip", "aria-hidden": "true" })]);
  const bar = el("div", { class: "mo-player dlr-mini", role: "region", "aria-label": "Audio player", hidden: "" }, [
    handle,
    el("div", { class: "mo-player-sliver-line", "aria-hidden": "true" }),
    el("div", { class: "mo-player-inner" }, [
      el("div", { class: "mo-player-meta" }, [art, el("div", { class: "mo-player-text" }, [titleEl, bylineEl])]),
      el("div", { class: "mo-player-center" }, [
        el("div", { class: "mo-player-controls" }, [backBtn, playBtn, fwdBtn]),
        el("div", { class: "mo-player-progress" }, [curEl, scrub, durEl]),
      ]),
      el("div", { class: "mo-player-side" }, [closeBtn]),
    ]),
  ]);
  const returnBtn = el("button", { class: "mo-player-return", type: "button", hidden: "", text: "Back to audio" });
  bar.appendChild(returnBtn);
  document.body.appendChild(bar);
  const inner = bar.querySelector(".mo-player-inner");

  returnBtn.addEventListener("click", () => {
    following = true;
    returnBtn.hidden = true;
    follow(audio.currentTime, true, true);
  });

  let collapsed = true;
  function writeHeight() {
    if (bar.hidden) return;
    root.style.setProperty("--mo-player-h", `${collapsed && !mq.matches ? SLIVER : bar.offsetHeight}px`);
  }
  if ("ResizeObserver" in window) new ResizeObserver(writeHeight).observe(bar);

  function setCollapsed(on) {
    collapsed = on;
    bar.classList.toggle("is-collapsed", on);
    if (on && inner.contains(document.activeElement)) handle.focus({ preventScroll: true });
    inner.inert = on;
    handle.setAttribute("aria-expanded", String(!on));
    handle.setAttribute("aria-label", on ? "Show player" : "Tuck player away");
    writeHeight();
  }
  setCollapsed(true);
  handle.addEventListener("click", () => setCollapsed(!collapsed));

  // Swipe: a vertical drag on the bar (not the scrubber) moves it with the
  // finger; past a short distance it tucks away or comes back.
  let drag = null;
  let swallowUntil = 0;
  bar.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest(".mo-player-scrub, .mo-player-return")) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dy: 0, active: false };
  });
  bar.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx)) return;
      drag.active = true;
      try { bar.setPointerCapture(drag.id); } catch (_) { /* pointer gone */ }
      bar.classList.add("is-dragging");
    }
    e.preventDefault();
    drag.dy = dy;
    if (!collapsed) bar.style.transform = `translateY(${Math.max(0, dy)}px)`;
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.active) return;
    bar.classList.remove("is-dragging");
    bar.style.transform = "";
    swallowUntil = performance.now() + 350;
    if (!collapsed && d.dy > 40) setCollapsed(true);
    else if (collapsed && d.dy < -30) setCollapsed(false);
  }
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);
  bar.addEventListener("click", (e) => {
    if (performance.now() > swallowUntil) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // What the bar plays: the day's episode, or the Advent reading's "Music
  // while you read" once that is started (app-liturgy.js), which takes the
  // bar over until the episode plays again. The two never play together.
  const music = page.querySelector("[data-dlr-ambient-audio]");
  let source = audio;
  let epTitle = "The Daily Liturgy";
  function setSource(el) {
    source = el;
    if (el === music) returnBtn.hidden = true;
    titleEl.textContent = el === music ? "Music while you read" : epTitle;
    paintPlaying();
    showTime();
  }
  function paintPlaying() {
    const on = !source.paused;
    bar.classList.toggle("is-playing", on);
    playBtn.setAttribute("aria-label", on ? "Pause" : "Play");
  }

  // Shown once the player at the top (the phone header's or the desktop
  // card, whichever is on screen) has scrolled up out of view, and only
  // while there is something to play. It comes up tucked away every time.
  let dismissed = false; // closed with ×; back on the next play
  let past = false;
  function showBar(on) {
    on = on && !dismissed && !!(source.currentSrc || source.src);
    if (on === !bar.hidden) return;
    if (on) {
      setCollapsed(true);
      bar.hidden = false;
      root.classList.add("has-mo-player");
      writeHeight();
      requestAnimationFrame(() => bar.classList.add("is-open"));
    } else {
      bar.classList.remove("is-open");
      bar.hidden = true;
      root.classList.remove("has-mo-player");
      root.style.removeProperty("--mo-player-h");
    }
  }
  function topPlayer() {
    const cands = page.querySelectorAll("[data-dlm-hero-player], [data-dlr-podcast]");
    for (let i = 0; i < cands.length; i++) if (cands[i].getClientRects().length) return cands[i];
    return null;
  }
  function checkPast() {
    const tp = topPlayer();
    past = tp ? tp.getBoundingClientRect().bottom < 0 : false;
    showBar(past);
  }
  window.addEventListener("scroll", checkPast, { passive: true });
  window.addEventListener("resize", checkPast);

  closeBtn.addEventListener("click", () => {
    source.pause();
    dismissed = true;
    showBar(false);
  });
  playBtn.addEventListener("click", () => {
    if (!source.paused) source.pause();
    else if (source === audio) P.play();
    else source.play().catch(() => {});
  });
  function skip(delta) {
    if (source === audio) { P.nudge(delta); return; }
    const d = source.duration;
    if (d && isFinite(d)) source.currentTime = Math.min(d, Math.max(0, source.currentTime + delta));
  }
  backBtn.addEventListener("click", () => skip(-SKIP));
  fwdBtn.addEventListener("click", () => skip(SKIP));

  function fmt(s) {
    if (!isFinite(s)) return "--:--";
    s = Math.max(0, Math.floor(s));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  }
  // The right-hand time, and the tucked-away line, count down (Ian, Dec 1).
  const left = (s) => (isFinite(s) ? `\u2212${fmt(s)}` : "--:--");
  durEl.setAttribute("data-pb-mini-time", "");
  let scrubbing = false;
  function showTime() {
    const d = source.duration;
    const now = source.currentTime || 0;
    curEl.textContent = fmt(now);
    durEl.textContent = left(d - now);
    if (!scrubbing) {
      const pct = d && isFinite(d) ? now / d : 0;
      scrub.value = String(Math.round(pct * 1000));
      bar.style.setProperty("--mo-pct", `${pct * 100}%`);
    }
    scrub.setAttribute("aria-valuetext", `${fmt(now)} of ${fmt(d)}`);
  }
  scrub.addEventListener("input", () => {
    scrubbing = true;
    const d = source.duration;
    if (d && isFinite(d)) source.currentTime = (Number(scrub.value) / 1000) * d;
    curEl.textContent = fmt(source.currentTime);
    durEl.textContent = left(d - source.currentTime);
  });
  scrub.addEventListener("change", () => { scrubbing = false; showTime(); });

  audio.addEventListener("play", () => {
    if (music && !music.paused) music.pause();
    setSource(audio);
    dismissed = false;
    if (!started) {
      started = true;
      following = true;
      if (timed.length) content.classList.add("is-following-along");
    }
    checkPast();
    tick();
  });
  audio.addEventListener("pause", () => { if (source === audio) paintPlaying(); });
  audio.addEventListener("timeupdate", () => { if (source === audio) showTime(); tick(); });
  audio.addEventListener("seeked", tick);
  audio.addEventListener("loadedmetadata", () => { if (source === audio) showTime(); });

  if (music) {
    music.addEventListener("play", () => {
      if (!audio.paused) audio.pause();
      setSource(music);
      dismissed = false;
      checkPast();
    });
    music.addEventListener("pause", () => { if (source === music) paintPlaying(); });
    music.addEventListener("timeupdate", () => { if (source === music) showTime(); });
    music.addEventListener("loadedmetadata", () => { if (source === music) showTime(); });
  }

  function onEpisode(ep) {
    if (!ep) return;
    epTitle = ep.title || "The Daily Liturgy";
    if (source === audio) {
      titleEl.textContent = epTitle;
      durEl.textContent = ep.duration ? left(Number(ep.duration)) : "--:--";
    }
    loadTranscript(ep);
    checkPast();
  }
  audio.addEventListener("dlr:episode", (e) => onEpisode(e.detail));
  onEpisode(P.episode());
})();
