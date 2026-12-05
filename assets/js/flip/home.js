/*
 * Homepage, 2027 design (index.hbs, partials/flip/home/*). Runs only under html.flip-2027.
 *   1. The Faith Received band: the tfr_home_band switch (and ?tfr=preview, as mo-tfr-band.js reads it), the
 *      works total (assets/data/flip/home-tfr.json, the TFR home's headline counted at build) and four works a
 *      day from the live band's pools (assets/data/tfr-spotlight.json, the same day rule as mo-tfr-band.js).
 *   2. Listen: the latest two episodes of Mere Fidelity and Christians Reading Classics, and the first two of
 *      Passages: Nicaea (a closed series, fetched on its own since a limit of 5 stops short of them), from the
 *      mo-podcast-feed Worker, played in one shared bar. Only one thing plays at a time: the bar pauses when the Daily Liturgy
 *      band (or any other audio on the page) starts, and pauses that audio when it starts.
 * Feed text goes in with textContent only.
 */
(function () {
  if (!document.documentElement.classList.contains("flip-2027")) return;

  const getJSON = (url) => fetch(url, { credentials: "omit" }).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); });

  /* ---------- 1. The Faith Received ---------- */
  const tfr = document.querySelector("[data-home-tfr]");
  if (tfr && (tfr.hasAttribute("data-tfr-live") || /[?&]tfr=preview\b/.test(location.search))) {
    tfr.hidden = false;

    getJSON(tfr.dataset.tfrTotal).then((d) => {
      if (!d || !(d.total > 0)) return;
      tfr.querySelector("[data-tfr-n]").textContent = d.total.toLocaleString("en-US");
      tfr.querySelector("[data-tfr-count]").hidden = false;
    }).catch((e) => console.warn("Faith Received total unavailable:", e.message));

    // Days since 2026-01-01 UTC and the strides of mo-tfr-band.js, so the first three match the live band's day.
    const day = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 86400000);
    const pick = (pool, slot) => (pool && pool.length ? pool[((day * (slot === 1 ? 13 : 1)) + (slot * 7)) % pool.length] : null);
    getJSON(tfr.dataset.tfrSpot).then((d) => {
      if (!d || !d.pools) return;
      const works = [pick(d.pools.middle, 0), pick(d.pools.middle, 1), pick(d.pools.near, 0), pick(d.pools.near, 1)].filter((w) => w && w.slug);
      if (!works.length) return;
      const list = tfr.querySelector("[data-tfr-list]");
      list.replaceChildren(...works.map((w) => {
        const li = document.createElement("li"), a = document.createElement("a"), by = document.createElement("small");
        a.href = `/the-faith-received/read/?w=${encodeURIComponent(w.slug)}`;
        a.textContent = w.title;
        a.dataset.hmGoal = "tfr-spotlight";
        by.textContent = w.author || "";
        li.append(a, by);
        return li;
      }));
      tfr.querySelector("[data-tfr-today]").hidden = false;
    }).catch((e) => console.warn("Faith Received spotlight unavailable:", e.message));
  }

  /* ---------- 2. Listen ---------- */
  const listen = document.querySelector("[data-home-listen]");
  const np = document.querySelector("[data-home-np]");
  const FEED = document.body.getAttribute("data-podcast-feed-url") || "";
  if (!listen || !np || !FEED) return;

  const NAMES = { "mere-fidelity": "Mere Fidelity", "christians-reading-classics": "Christians Reading Classics", "passages-nicaea": "Passages: Nicaea" };
  // The day a show published, in Eastern time: "December 2".
  const monthDay = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "long", day: "numeric" });
  const mins = (s) => `${Math.round(s / 60)} min`;
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  // The first two sentences of the notes. Mere Fidelity's notes open with Buzzsprout's "Send Us A Message" link text.
  const lede = (d) => { d = String(d || "").trim().replace(/^\s*Send Us A Message\s*/i, ""); return ((d.match(/[^.?!]+[.?!]+["”’]?/g) || [d]).slice(0, 2).join("")).trim(); };
  // Curly quotes, as the rest of the page prints them.
  const curly = (s) => String(s || "").replace(/(^|[\s(“])'/g, "$1‘").replace(/'/g, "’").replace(/(^|[\s(‘])"/g, "$1“").replace(/"/g, "”");

  const EPS = {};
  const feed = (q) => getJSON(`${FEED + (FEED.includes("?") ? "&" : "?")}${q}`);
  // A closed series (data-home-first) offers its first two episodes, the others their latest two.
  function fill(panel, show) {
    if (!show || show.error || !Array.isArray(show.episodes)) return;
    const slug = panel.dataset.homeShow, first = panel.hasAttribute("data-home-first");
    const now = Date.now();
    const eps = show.episodes
      .map((e) => ({ t: Date.parse(e.pubDate), title: curly(e.title), desc: curly(lede(e.description)), dur: Number(e.duration) || 0, url: e.audioUrl || "" }))
      .filter((e) => e.url && e.title && !(e.t > now))
      .sort((a, b) => (first ? a.t - b.t : (b.t || 0) - (a.t || 0)))
      .slice(0, 2);
    if (!eps.length) return;
    // Libsyn titles read "Chapter 1 - …".
    if (first) eps.forEach((x) => { x.title = x.title.replace(/^(Introduction|Conclusion|Chapter \d+) - /, "$1: "); });
    eps.forEach((e, i) => { EPS[`${slug}:${i}`] = Object.assign(e, { show: NAMES[slug] }); });
    const [e, prev] = eps;
    const set = (sel, text) => { const el = panel.querySelector(sel); el.textContent = text; el.hidden = !text; };
    set("[data-ep-meta]", (first ? ["Episode 1", e.dur ? mins(e.dur) : ""] : ["Latest episode", e.t ? monthDay.format(e.t) : "", e.dur ? mins(e.dur) : ""]).filter(Boolean).join(" · "));
    set("[data-ep-title]", e.title);
    set("[data-ep-desc]", e.desc);
    panel.querySelector('[data-play="0"]').hidden = false;
    if (prev) {
      panel.querySelector("[data-prev-title]").textContent = prev.title;
      panel.querySelector("[data-prev-dur]").textContent = prev.dur ? mins(prev.dur) : "";
      panel.querySelector('[data-play="1"]').setAttribute("aria-label", `Play ${prev.title}`);
      panel.querySelector("[data-ep-prev]").hidden = false;
    }
  }
  const panels = Array.from(listen.querySelectorAll(".hy-show[data-home-show]"));
  feed("limit=5").then((data) => {
    panels.filter((p) => !p.hasAttribute("data-home-first")).forEach((p) => fill(p, data && data[p.dataset.homeShow]));
  }).catch((e) => console.warn("Podcast feed unavailable:", e.message));
  panels.filter((p) => p.hasAttribute("data-home-first")).forEach((p) => {
    const slug = p.dataset.homeShow;
    feed(`show=${slug}&limit=20`).then((data) => fill(p, data && data[slug])).catch((e) => console.warn(`${slug} feed unavailable:`, e.message));
  });

  /* The shared player */
  const au = new Audio();
  au.preload = "none";
  const tg = np.querySelector(".tg"), seek = np.querySelector(".seek"), time = np.querySelector(".time"), rate = np.querySelector(".rate");
  let cur = null;
  const key = (b) => `${b.closest(".hy-show").dataset.homeShow}:${b.dataset.play}`;

  function sync() {
    const on = !au.paused && !au.error;
    listen.querySelectorAll("[data-play]").forEach((b) => b.classList.toggle("is-playing", on && key(b) === cur));
    tg.classList.toggle("is-playing", on);
    tg.setAttribute("aria-label", on ? "Pause" : "Play");
  }
  function reveal() {
    np.classList.add("show");
    np.setAttribute("aria-hidden", "false");
    np.inert = false;
  }
  function go() { au.play().catch((e) => { if (e.name !== "AbortError") console.warn("Episode did not play:", e.message); }); }

  listen.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-play]");
    if (!b) return;
    const k = key(b), e = EPS[k];
    if (!e) return;
    if (k === cur && !au.error) { if (au.paused) go(); else au.pause(); return; }
    cur = k;
    au.src = e.url;
    np.querySelector(".nt b").textContent = e.show;
    np.querySelector(".nt span").textContent = e.title;
    time.textContent = `0:00 / ${fmt(e.dur)}`;
    seek.value = 0;
    reveal();
    go();
  });
  tg.addEventListener("click", () => {
    if (!cur) return;
    if (au.error) { au.load(); go(); } else if (au.paused) go(); else au.pause();
  });
  const RATES = [1, 1.25, 1.5, 2];
  rate.addEventListener("click", () => {
    au.playbackRate = RATES[(RATES.indexOf(au.playbackRate) + 1) % RATES.length];
    rate.textContent = `${au.playbackRate}×`;
  });
  const length = () => au.duration || (cur && EPS[cur].dur) || 1;
  seek.addEventListener("input", () => { au.currentTime = seek.value / 1000 * length(); });
  au.addEventListener("timeupdate", () => {
    seek.value = Math.round(au.currentTime / length() * 1000);
    time.textContent = `${fmt(au.currentTime)} / ${fmt(length())}`;
  });
  ["play", "pause", "ended", "error"].forEach((t) => au.addEventListener(t, sync));

  // One thing plays at a time. "play" does not bubble, so listen in the capture phase for the page's own audio
  // (the Daily Liturgy band's <audio>); this bar's Audio is not in the document, so its events never reach here.
  document.addEventListener("play", (ev) => { if (ev.target !== au && !au.paused) au.pause(); }, true);
  au.addEventListener("play", () => {
    document.querySelectorAll("audio, video").forEach((m) => { if (!m.paused) m.pause(); });
  });
})();
