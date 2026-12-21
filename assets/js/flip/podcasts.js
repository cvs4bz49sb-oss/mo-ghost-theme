/*
 * Mere Fidelity, Christians Reading Classics and Passages: Nicaea pages, 2027 design
 * (partials/flip/mere-fidelity.hbs, christians-reading-classics.hbs, passages-nicaea.hbs).
 * Ported from the approved mockups' own scripts. Episodes come from the
 * mo-podcast-feed Worker (newest 20, Most played) and assets/data/podcast-wiki.json
 * (the whole archive, topics and guests), merged by episode id. If the Worker
 * fails the wiki alone fills the page; it is rebuilt daily. Passages is on Libsyn and has neither.
 * Every node is built with textContent: titles and notes are feed text.
 */
(function () {
  const root = document.querySelector("[data-pod-page]");
  if (!root || !document.documentElement.classList.contains("flip-2027")) return;

  const SHOW = root.dataset.podPage;
  const MF = SHOW === "mere-fidelity";
  const PN = SHOW === "passages-nicaea";
  const PRE = MF ? "mf-" : PN ? "pn-" : "crc-";
  const BZ = root.dataset.podBz;
  // One "Podcast Play" event per episode per page view: the show and episode a listener started.
  const SHOW_NAME = MF ? "Mere Fidelity" : PN ? "Passages: Nicaea" : "Christians Reading Classics";
  const told = new Set();
  const tellPlay = (episode) => {
    if (!episode || told.has(episode) || typeof window.plausible !== "function") return;
    told.add(episode);
    window.plausible("Podcast Play", { props: { show: SHOW_NAME, episode: String(episode).slice(0, 150) } });
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add(`${PRE}js`);

  const $ = (s) => root.querySelector(s);
  const $$ = (s) => Array.from(root.querySelectorAll(s));
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls.split(" ").map((c) => PRE + c).join(" ");
    if (text != null) n.textContent = text;
    return n;
  };
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  const mins = (d) => `${Math.round(d / 60)} min`;
  // Running length as the mockups print it: minutes past sixty, no hours.
  const clock = (d) => `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;
  // Dates as the shows publish them, Eastern time.
  const dateFmt = (o) => new Intl.DateTimeFormat("en-US", ({timeZone: "America/New_York", ...o}));
  const SHORT = dateFmt({ month: "short", day: "numeric" });
  const LONG = dateFmt({ month: "long", day: "numeric", year: "numeric" });
  const MEDIUM = dateFmt({ month: "short", day: "numeric", year: "numeric" });
  const YEAR = dateFmt({ year: "numeric" });
  const ISO = (d) => dateFmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).reduce((o, p) => (o[p.type] = p.value, o), {});
  const isoDay = (d) => { const p = ISO(d); return `${p.year}-${p.month}-${p.day}`; };
  // The first sentences of an episode's notes. Mere Fidelity's notes open with Buzzsprout's "Send Us A Message" link text.
  const lede = (d, n) => { d = (d || "").replace(/^\s*Send Us A Message\s*/i, ""); return ((d.match(/[^.?!]+[.?!]+["”’]?/g) || [d]).slice(0, n).join("")).trim(); };
  const slug = (s) => s.toLowerCase().replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const norm = (e) => ({
    id: String(e.id || e.buzzsproutId || ""),
    title: e.title || "",
    date: new Date(e.pubDate),
    dur: Number(e.duration) || 0,
    audio: e.audioUrl || "",
    season: Number(e.season) || 0,
    episode: Number(e.episode) || 0,
    // The feed gives a path on its own host, which is where the transcript pages live.
    transcript: e.hasTranscript && e.hasTranscript !== "False" && e.transcriptUrl ? new URL(e.transcriptUrl, FEED || window.location.href).href : "",
    desc: e.description || "",
    topics: Array.isArray(e.topics) ? e.topics : [],
    guests: Array.isArray(e.guests) ? e.guests : [],
  });

  const FEED = document.body.getAttribute("data-podcast-feed-url");
  const getJSON = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); });
  const feedP = FEED ? getJSON(`${FEED + (FEED.includes("?") ? "&" : "?")}limit=20&top=true`).then((d) => d[SHOW]) : Promise.reject(new Error("podcast_feed_url is not set"));
  const wikiP = PN ? Promise.resolve(null) : getJSON(root.dataset.podWikiUrl).then((d) => d[SHOW]);
  if (!MF && !PN) crcBooks();

  Promise.allSettled([feedP, wikiP]).then(([feed, wiki]) => {
    if (feed.status === "rejected") console.warn("Podcast feed unavailable, using the archive index:", feed.reason);
    if (wiki.status === "rejected") console.warn("Podcast archive index unavailable:", wiki.reason);
    const live = feed.status === "fulfilled" && feed.value && Array.isArray(feed.value.episodes) ? feed.value.episodes.map(norm) : [];
    const archive = wiki.status === "fulfilled" && wiki.value ? wiki.value.episodes.map(norm) : [];
    const byId = new Map();
    // The archive carries topics and guests; the live feed is newer. Keep both.
    archive.forEach((e) => byId.set(e.id, e));
    live.forEach((e) => { const a = byId.get(e.id); byId.set(e.id, a ? ({ ...a, ...e, topics: a.topics, guests: a.guests}) : e); });
    const now = Date.now();
    const eps = Array.from(byId.values()).filter((e) => e.audio && !(e.date > now)).sort((a, b) => b.date - a.date);
    if (!eps.length) { showFailure(); return; }
    const top = feed.status === "fulfilled" && feed.value && feed.value.topEpisodes && feed.value.topEpisodes.length
      ? Promise.resolve(feed.value.topEpisodes)
      : PN ? Promise.resolve([]) : getJSON(root.dataset.podTopUrl).then((d) => d[SHOW] || []);
    const topEps = top.then((list) => list.map((t) => byId.get(String(t.id)) || Object.assign(norm(t), { audio: `${BZ + t.id}-${t.slug}.mp3` })));
    (MF ? mereFidelity : PN ? passages : crc)(eps, topEps, archive.length > 0);
  });

  function showFailure() {
    const box = $(MF ? "[data-pod-recent]" : "[data-pod-tocs]");
    box.replaceChildren(make("p", MF ? "eps-lede" : "", "The episode list did not load. Every episode is on Apple Podcasts and Spotify."));
  }

  /* Display words sized to their box, hidden until the fonts are in so nothing jumps. */
  const fontsIn = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
  function fitWords() {
    $$("[data-fit]").forEach((el) => {
      const box = MF ? el.parentElement : el.closest("[data-fitbox]");
      if (!box) return;
      const cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = "100px";
      const fs = 100 * w / el.getBoundingClientRect().width * 0.995;
      el.style.fontSize = `${fs}px`;
      if (!MF) { box.style.setProperty("--fs", `${fs}px`); box.parentElement.style.setProperty("--fs", `${fs}px`); }
    });
  }

  /* ---------------- Mere Fidelity ---------------- */
  const ICON = '<svg class="mf-i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg><svg class="mf-i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>';
  const mfPlay = (e) => {
    const b = make("button", "pb");
    b.type = "button";
    b.innerHTML = ICON; // fixed markup, no feed text
    Object.assign(b.dataset, { src: e.audio, title: e.title, dur: e.dur });
    b.setAttribute("aria-label", `Play ${e.title}`);
    return b;
  };
  const mfRow = (e) => {
    const li = make("li", "ep rv");
    const t = make("time", "", SHORT.format(e.date));
    t.dateTime = isoDay(e.date);
    const date = make("p", "ep-date"); date.append(t);
    const main = make("div", "ep-main");
    const h = make("h3"), a = make("a", "", e.title);
    a.href = BZ + e.id; a.target = "_blank"; a.rel = "noopener";
    h.append(a);
    const v = make("p", "ep-v");
    if (e.transcript) { const tr = make("a", "", "Transcript"); tr.href = e.transcript; tr.dataset.audio = e.audio; v.append(tr); }
    v.append(make("span", "", mins(e.dur)));
    main.append(h, v);
    li.append(date, main, mfPlay(e));
    return li;
  };

  function mereFidelity(eps, topEps, hasArchive) {
    const [n, ...rest] = eps;
    const f = (k) => $(`[data-pod-f="${k}"]`);
    f("date").dateTime = isoDay(n.date);
    f("date").textContent = LONG.format(n.date);
    f("mins").textContent = `· ${mins(n.dur)}`;
    f("title").href = BZ + n.id;
    f("title").textContent = n.title;
    if (n.transcript) { f("transcript").href = n.transcript; f("transcript").dataset.audio = n.audio; f("transcript").hidden = false; }
    f("desc").textContent = lede(n.desc, 3);
    f("clock").textContent = clock(n.dur);
    f("pl").dataset.src = n.audio;
    Object.assign(f("play").dataset, { src: n.audio, title: n.title, dur: n.dur });
    f("play").setAttribute("aria-label", `Play ${n.title}`);

    const recent = $("[data-pod-recent]");
    recent.replaceChildren(...rest.slice(0, 8).map(mfRow));
    reveal(recent.children);

    const all = $("[data-pod-all]");
    if (hasArchive && rest.length > 8) {
      all.hidden = false;
      let extra = null;
      all.addEventListener("click", () => {
        if (!extra) { extra = rest.slice(8).map(mfRow); extra.forEach((li) => li.classList.add("mf-in")); recent.append(...extra); }
        else extra.forEach((li) => { li.hidden = !li.hidden; });
        const open = !extra[0].hidden;
        all.setAttribute("aria-expanded", open);
        all.textContent = open ? "Show fewer" : "Every episode since 2017";
      });
    }

    topEps.then((list) => {
      if (!list.length) return;
      $("[data-pod-top]").replaceChildren(...list.map((e) => { const li = make("li"); li.append(make("span", "", e.title), mfPlay(e)); return li; }));
      $("[data-pod-top-box]").hidden = false;
    }, (err) => console.warn("Most played unavailable:", err));

    if (hasArchive) browse(eps);
    mfMoments();
    mfPlayer();
  }

  /* Topics and guests: every episode in the archive under one subject or one guest. */
  function browse(eps) {
    const count = (key) => { const m = new Map(); eps.forEach((e) => e[key].forEach((x) => m.set(x, (m.get(x) || 0) + 1))); return m; };
    const list = (m, min) => Array.from(m).filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const view = $("[data-pod-view]"), title = $("[data-pod-view-title]"), rows = $("[data-pod-view-list]");
    const links = [];
    const open = (key, name, focus) => {
      title.textContent = name;
      rows.replaceChildren(...eps.filter((e) => e[key].includes(name)).map((e) => { const li = mfRow(e); li.classList.add("mf-in"); return li; }));
      view.hidden = false;
      links.forEach((a) => a.toggleAttribute("aria-current", a.dataset.name === name && a.dataset.key === key));
      history.replaceState(null, "", `?${key.slice(0, -1)}=${slug(name)}#topics`);
      if (focus) title.focus();
    };
    const fill = (ul, key, min) => ul.replaceChildren(...list(count(key), min).map(([name, c]) => {
      const li = make("li"), a = make("a", "", name), sup = make("sup", "", String(c));
      a.href = `?${key.slice(0, -1)}=${slug(name)}#topics`;
      Object.assign(a.dataset, { name, key });
      a.addEventListener("click", (ev) => { ev.preventDefault(); open(key, name, true); });
      links.push(a);
      li.append(a, sup);
      return li;
    }));
    // Topics under ten episodes are leftovers of the classifier; guests are listed once they have come back.
    fill($("[data-pod-topics]"), "topics", 10);
    fill($("[data-pod-guests]"), "guests", 2);
    if (links.some((a) => a.dataset.key === "guests")) $("[data-pod-guests-h]").hidden = false;
    $("[data-pod-view-close]").addEventListener("click", () => {
      view.hidden = true; rows.replaceChildren();
      links.forEach((a) => a.removeAttribute("aria-current"));
      history.replaceState(null, "", `${location.pathname}#topics`);
    });
    const q = new URLSearchParams(location.search);
    ["topic", "guest"].forEach((k) => {
      const hit = q.get(k) && links.find((a) => a.dataset.key === `${k}s` && slug(a.dataset.name) === q.get(k));
      if (hit) open(`${k}s`, hit.dataset.name, false);
    });
  }

  let rvIO = null;
  function reveal(nodes) {
    if (still) return;
    if (!rvIO) rvIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("mf-in"); rvIO.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    Array.from(nodes).forEach((n) => rvIO.observe(n));
  }

  /* Word becomes World as the section scrolls in, the map rises, the etching drifts. */
  function mfMoments() {
    reveal($$(".mf-rv"));
    const items = [];
    const ww = $(".mf-ww-word"), lt = $(".mf-lt-l"), ld = $(".mf-lt-d"), globe = $(".mf-globe"), etch = $(".mf-etch");
    items.push({
      target() { const r = ww.getBoundingClientRect(); return clamp((innerHeight * 0.78 - r.top) / (innerHeight * 0.42)); },
      draw(p) {
        const e = p * p * (3 - 2 * p);
        lt.style.transform = `translate3d(0,${-(1 - e) * 115}%,0)`;
        lt.style.opacity = clamp(p * 3).toFixed(3);
        ld.style.transform = `translate3d(calc(${(-(1 - e)).toFixed(4)} * var(--lw)),0,0)`;
        globe.style.transform = `translate3d(0,${(1 - e) * 60}px,0)`;
      },
    });
    items.push({
      target() { const r = etch.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight + r.height)); },
      draw(p) { etch.style.transform = `translate3d(0,${(0.5 - p) * 70}px,0)`; },
    });
    const lW = () => ww.style.setProperty("--lw", `${lt.getBoundingClientRect().width}px`);
    const run = () => { fitWords(); lW(); items.forEach((it) => it.draw(it.p)); root.classList.add("mf-fitted"); };
    items.forEach((it) => { it.p = still ? 1 : it.target(); });
    let running = false;
    const tick = () => {
      let moving = false;
      items.forEach((it) => { const t = it.target(), d = t - it.p; if (Math.abs(d) > 0.0008) { it.p += d * 0.12; moving = true; } else it.p = t; it.draw(it.p); });
      running = moving; if (moving) requestAnimationFrame(tick);
    };
    if (!still) addEventListener("scroll", () => { if (!running) { running = true; requestAnimationFrame(tick); } }, { passive: true });
    let lastW = innerWidth;
    addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; run(); } });
    fontsIn.then(run);
  }

  /* One audio element: the newest-episode player, every row and the dock share it. */
  function mfPlayer() {
    const audio = new Audio(); audio.preload = "none";
    const dock = $(".mf-dock"), dockT = dock.querySelector("b"), dockTime = dock.querySelector(".mf-dock-time");
    const mainPl = $(".mf-now .mf-pl");
    const RATES = [1, 1.25, 1.5, 2];
    let cur = null, curTitle = "", rate = 1;
    const go = () => { const p = audio.play(); if (p && p.catch) p.catch((err) => console.warn("Mere Fidelity audio:", err)); };
    // A source that failed to load leaves the element unpaused: count it as stopped, and reload it on the next press.
    const toggle = () => { if (audio.error) { audio.load(); go(); } else if (audio.paused) go(); else audio.pause(); };
    const sync = () => {
      const on = !audio.paused && !audio.error;
      $$("button[data-src]").forEach((b) => b.classList.toggle("mf-playing", on && b.dataset.src === cur));
      dock.querySelector(".mf-pl-b").classList.toggle("mf-playing", on);
    };
    const progress = () => {
      const btn = cur && $$("button[data-src]").find((b) => b.dataset.src === cur);
      const d = audio.duration || (btn ? Number(btn.dataset.dur) : 0), f = d ? audio.currentTime / d : 0;
      dock.querySelector(".mf-pl-bar .mf-blk").style.width = `${f * 100}%`;
      dockTime.textContent = `${fmt(audio.currentTime)} / ${fmt(d)}`;
      if (cur === mainPl.dataset.src) { mainPl.querySelector(".mf-pl-bar .mf-blk").style.width = `${f * 100}%`; mainPl.querySelector(".mf-cur").textContent = fmt(audio.currentTime); }
    };
    const play = (btn) => {
      const {src} = btn.dataset;
      if (!src) return;
      if (cur === src) { toggle(); return; }
      cur = src; curTitle = btn.dataset.title || ""; audio.src = src; audio.playbackRate = rate; go();
      dockT.textContent = btn.dataset.title; dock.classList.add("mf-on");
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-src]"); if (b) { play(b); return; }
      const bar = e.target.closest(".mf-pl-bar");
      if (bar && cur) {
        const own = bar.closest(".mf-pl"); if (own && own.dataset.src !== cur) return;
        const r = bar.getBoundingClientRect(), d = audio.duration;
        if (d) audio.currentTime = d * clamp((e.clientX - r.left) / r.width);
      }
    });
    dock.querySelector(".mf-pl-b").addEventListener("click", () => { if (cur) toggle(); });
    dock.querySelector(".mf-dock-x").addEventListener("click", () => { audio.pause(); dock.classList.remove("mf-on"); });
    $(".mf-pl-s").addEventListener("click", (e) => { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; audio.playbackRate = rate; e.currentTarget.textContent = `${rate}×`; });
    ["play", "pause", "ended", "error"].forEach((t) => audio.addEventListener(t, sync));
    audio.addEventListener("timeupdate", progress);
    audio.addEventListener("playing", () => tellPlay(curTitle));
  }

  /* ---------------- Christians Reading Classics ---------------- */
  const PLAY = `<svg viewBox="0 0 16 16" aria-hidden="true"><path class="${PRE}i-play" d="M4 2.5v11l9.5-5.5z"/><path class="${PRE}i-pause" d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>`;
  const crcRow = (e) => {
    const li = make("li", "ep");
    li.dataset.id = e.id;
    const tt = make("span", "tt"), a = make("a", "", e.title), dt = make("span", "dt", MEDIUM.format(e.date));
    a.href = BZ + e.id; a.rel = "noopener";
    if (e.transcript) { const tr = make("a", "", "Transcript"); tr.href = e.transcript; tr.dataset.audio = e.audio; dt.append(" · ", tr); }
    tt.append(a, dt);
    const ld = make("span", "ld"); ld.setAttribute("aria-hidden", "true");
    const b = make("button", "pl"); b.type = "button"; b.dataset.play = e.id; b.setAttribute("aria-label", `Play ${e.title}`); b.innerHTML = PLAY;
    li.append(make("span", "no", e.episode ? String(e.episode) : ""), tt, ld, make("span", "du", mins(e.dur)), b);
    return li;
  };
  const toc = (id, rows, label) => {
    const box = make("div", "toc"); box.id = id; box.hidden = true;
    const ol = make("ol", "eps");
    rows.forEach((li, i) => { if (i >= 10) li.classList.add("crc-more"); ol.append(li); });
    box.append(ol);
    if (rows.length > 10) {
      const all = make("button", "all", label || `Show all ${rows.length} episodes`); all.type = "button"; all.setAttribute("aria-expanded", "false");
      all.addEventListener("click", () => {
        const opened = box.classList.toggle("crc-open");
        all.setAttribute("aria-expanded", opened);
        all.textContent = opened ? "Show fewer" : `Show all ${rows.length} episodes`;
      });
      box.append(all);
    }
    return box;
  };
  const tab = (id, name, note) => {
    const b = make("button", "", `${name} `); b.type = "button"; b.dataset.toc = id; b.setAttribute("aria-pressed", "false");
    b.append(make("span", "", note));
    return b;
  };

  function crc(eps, topEps, hasArchive) {
    const L = eps[0], byId = new Map(eps.map((e) => [e.id, e]));
    const hero = $(".crc-player"), np = $(".crc-np");
    const f = (k) => $(`[data-pod-f="${k}"]`);
    const meta = (e) => {
      const m = f("meta");
      m.replaceChildren(`${(e.episode ? `Season ${e.season}, Episode ${e.episode} · ` : "") + MEDIUM.format(e.date)} · ${mins(e.dur)}`);
      if (e.transcript) { const a = make("a", "", "Transcript"); a.href = e.transcript; a.dataset.audio = e.audio; m.append(" · ", a); }
    };
    f("title").textContent = L.title;
    meta(L);
    f("desc").textContent = lede(L.desc, 3);
    $(".crc-player .crc-time").textContent = `0:00 / ${clock(L.dur)}`;
    np.querySelector(".crc-nt").textContent = L.title;

    // Contents: a tab per season (newest first), Most listened, then topics and guests from the archive.
    const tabs = $("[data-pod-tabs]"), tocs = $("[data-pod-tocs]");
    const seasons = Array.from(new Set(eps.map((e) => e.season).filter(Boolean))).sort((a, b) => b - a);
    seasons.forEach((s) => {
      const list = eps.filter((e) => e.season === s);
      const years = Array.from(new Set(list.map((e) => YEAR.format(e.date)))).sort();
      tabs.append(tab(`toc-${s}`, `Season ${s}`, `${years[0] + (years.length > 1 ? `–${years[years.length - 1]}` : "")} · ${list.length} episodes`));
      tocs.append(toc(`toc-${s}`, list.map(crcRow)));
    });
    const select = (id) => {
      $$("[data-pod-tabs] button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.toc === id));
      $$("[data-pod-tocs] > div").forEach((t) => { t.hidden = t.id !== id; });
    };
    tabs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) select(b.dataset.toc); });
    topEps.then((list) => {
      if (!list.length) return;
      tabs.insertBefore(tab("toc-top", "Most listened", `${list.length} episodes`), tabs.children[seasons.length] || null);
      tocs.append(toc("toc-top", list.map(crcRow)));
    }, (err) => console.warn("Most listened unavailable:", err));
    if (hasArchive) {
      [["topics", "By topic", "topics"], ["guests", "By guest", "guests"]].forEach(([key, name, noun]) => {
        const m = new Map(); eps.forEach((e) => e[key].forEach((x) => m.set(x, (m.get(x) || 0) + 1)));
        const cats = Array.from(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        if (!cats.length) return;
        const box = make("div", "toc"); box.id = `toc-${key}`; box.hidden = true;
        const listCats = () => {
          const ol = make("ol", "eps");
          cats.forEach(([cat, c]) => {
            const li = make("li", "ep"), tt = make("span", "tt"), b = make("button", "", cat);
            b.type = "button";
            b.addEventListener("click", () => {
              const back = make("button", "all back", `All ${noun}`); back.type = "button";
              back.addEventListener("click", listCats);
              const rows = make("ol", "eps"); rows.append(...eps.filter((e) => e[key].includes(cat)).map(crcRow));
              box.replaceChildren(back, rows);
              syncRows();
              back.focus();
            });
            tt.append(b);
            const ld = make("span", "ld"); ld.setAttribute("aria-hidden", "true");
            li.append(make("span", "no"), tt, ld, make("span", "du", c + (c === 1 ? " episode" : " episodes")), make("span"));
            ol.append(li);
          });
          box.replaceChildren(ol);
        };
        listCats();
        tabs.append(tab(`toc-${key}`, name, `${cats.length} ${noun}`));
        tocs.append(box);
      });
    }
    select(`toc-${seasons[0]}`);
    crcShelf();
    crcPlayer(eps, byId, meta);
  }

  /* ---------------- Passages: Nicaea ---------------- */
  // Libsyn titles read "Chapter 4 - …" or "Introduction - …": the chapter number goes in the number column.
  const curly = (t) => t.replace(/(^|[\s(])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s(])'/g, "$1‘").replace(/'/g, "’");
  function passages(newest) {
    const eps = newest.slice().reverse().map((e) => {
      const m = e.title.match(/^(?:Chapter (\d+)|(Introduction|Conclusion))\s+-\s+(.+)$/);
      if (!m) return { ...e, title: curly(e.title) };
      return { ...e, episode: Number(m[1]) || 0, title: curly(m[1] ? m[3] : `${m[2]}: ${m[3]}`) };
    });
    const f = (k) => $(`[data-pod-f="${k}"]`);
    const meta = (e) => f("meta").replaceChildren(`${(e.episode ? `Chapter ${e.episode} · ` : "") + LONG.format(e.date)} · ${mins(e.dur)}`);
    f("title").textContent = eps[0].title;
    meta(eps[0]);
    f("desc").textContent = lede(eps[0].desc, 2);
    $(".pn-player .pn-time").textContent = `0:00 / ${clock(eps[0].dur)}`;
    const ol = make("ol", "eps");
    ol.append(...eps.map(crcRow));
    $("[data-pod-tocs]").replaceChildren(ol);
    const run = () => { fitWords(); root.classList.add("pn-fitted"); };
    let lastW = innerWidth;
    addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; run(); } });
    fontsIn.then(run);
    crcPlayer(eps, new Map(eps.map((e) => [e.id, e])), meta);
  }

  let syncRows = () => {};

  /* Every book the show has read, newest first: assets/data/crc-books.json, kept by scripts/build-crc-books.mjs.
     A cover plays its episode through the page's one player (crcPlayer listens for [data-play]). */
  function crcBooks() {
    const box = $("[data-crc-books]");
    const url = new URL(box.dataset.crcBooks, location.href);
    getJSON(url).then(({ books }) => {
      const ol = box.querySelector("ol"), all = box.querySelector(".crc-all");
      books.forEach((b) => {
        const li = make("li"), cvr = make("button", "scv"), img = document.createElement("img"), a = make("a", "", "Get the book"), get = make("p", "sl");
        cvr.type = "button"; cvr.dataset.play = b.id; cvr.setAttribute("aria-label", `Play the episode on ${b.title}`);
        Object.assign(img, { src: new URL(`../${b.cover}`, url).href, width: b.w, height: b.h, alt: "", loading: "lazy" });
        a.href = b.amazon; a.rel = "sponsored noopener";
        cvr.append(img); get.append(a);
        li.append(cvr, make("p", "st", b.title), make("p", "sa", b.author), get);
        ol.append(li);
      });
      all.addEventListener("click", () => {
        const opened = box.classList.toggle("crc-open");
        all.setAttribute("aria-expanded", opened);
        all.textContent = opened ? "Show fewer" : "All the books";
      });
      box.hidden = false;
    }, (err) => console.warn("Book shelves unavailable:", err));
  }

  function crcShelf() {
    const caseEl = $(".crc-case");
    const books = $$(".crc-case .crc-bk").map((li) => ({ li, img: li.querySelector(".crc-cvr img"), cap: li.querySelector(".crc-cap"), p: 1 }));
    const sizeCase = () => { const b = caseEl.querySelector(".crc-bk"); if (b) caseEl.style.setProperty("--colpx", `${b.getBoundingClientRect().width}px`); };
    const measure = () => {
      const {right} = caseEl.getBoundingClientRect();
      let top = null, k = 0;
      books.forEach((b) => {
        const r = b.li.getBoundingClientRect();
        if (top === null || Math.abs(r.top - top) > 4) { top = r.top; k = 0; }
        b.k = k++; b.dist = right - r.left + 60;
      });
    };
    // Each book slides in along the plank from the right and stands up.
    const target = (b) => { if (still) return 1; const r = b.li.getBoundingClientRect(); return clamp(((innerHeight * 0.96 - r.top) / (innerHeight * 0.5)) * 1.6 - b.k * 0.16); };
    const paint = (b) => { const q = 1 - b.p; b.img.style.transform = q < 0.001 ? "" : `translate3d(${(q * b.dist).toFixed(1)}px,0,0) rotate(${(q * 7).toFixed(2)}deg)`; b.img.style.opacity = q > 0.98 ? 0 : 1; b.cap.style.opacity = Math.min(1, Math.max(0, (b.p - 0.55) / 0.45)); };
    const draw = (snap) => {
      let moving = false;
      books.forEach((b) => { const t = target(b), d = t - b.p; if (snap || Math.abs(d) < 0.001) b.p = t; else { b.p += d * 0.13; moving = true; } paint(b); });
      return moving;
    };
    let running = false;
    const tick = () => { running = draw(false); if (running) requestAnimationFrame(tick); };
    if (!still) addEventListener("scroll", () => { if (!running) { running = true; requestAnimationFrame(tick); } }, { passive: true });
    const run = () => { fitWords(); sizeCase(); root.classList.add("crc-fitted"); measure(); draw(true); };
    let lastW = innerWidth;
    addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; run(); } });
    fontsIn.then(run);
  }

  /* One audio element: the hero player and the bar at the foot share it. */
  function crcPlayer(eps, byId, meta) {
    const au = new Audio(); au.preload = "none";
    const hero = $(`.${PRE}player`), np = $(`.${PRE}np`);
    let cur = eps[0];
    const firstLab = hero.querySelector(`.${PRE}lab`).textContent;
    const load = (e) => {
      cur = e; au.src = e.audio;
      hero.querySelector(`.${PRE}lab`).textContent = e === eps[0] ? firstLab : "Now playing";
      hero.querySelector("h2").textContent = e.title;
      meta(e);
      hero.querySelector(`.${PRE}desc`).hidden = e !== eps[0];
      np.querySelector(`.${PRE}nt`).textContent = e.title;
    };
    const go = () => { const p = au.play(); if (p && p.catch) p.catch((err) => console.warn(`${SHOW} audio:`, err)); };
    // A source that failed to load leaves the element unpaused: count it as stopped, and reload it on the next press.
    const sync = () => {
      const on = !au.paused && !au.error;
      $$(`.${PRE}tog`).forEach((b) => { b.classList.toggle(`${PRE}is-playing`, on); b.setAttribute("aria-label", on ? "Pause" : "Play"); });
      $$(`.${PRE}tog .${PRE}tx`).forEach((t) => { t.textContent = on ? "Pause" : "Play episode"; });
      $$(`.${PRE}ep`).forEach((li) => li.classList.toggle(`${PRE}on`, li.dataset.id === cur.id && on));
      $$("[data-play]").forEach((b) => b.classList.toggle(`${PRE}is-playing`, b.dataset.play === cur.id && on));
    };
    syncRows = sync;
    const play = (id) => {
      const e = byId.get(id); if (!e) return;
      if (cur !== e || !au.src) load(e);
      else if (au.error) au.load();
      else if (!au.paused) { au.pause(); return; }
      go();
    };
    $$(`.${PRE}tog`).forEach((b) => b.addEventListener("click", () => { if (!au.src) load(cur); if (au.error) { au.load(); go(); } else if (au.paused) go(); else au.pause(); }));
    root.addEventListener("click", (ev) => { const b = ev.target.closest("[data-play]"); if (b) play(b.dataset.play); });
    $$("[data-skip]").forEach((b) => b.addEventListener("click", () => { au.currentTime = Math.max(0, au.currentTime + Number(b.dataset.skip)); }));
    const RATES = [1, 1.25, 1.5, 2];
    $$(`.${PRE}rate`).forEach((b) => b.addEventListener("click", () => { au.playbackRate = RATES[(RATES.indexOf(au.playbackRate) + 1) % RATES.length]; $$(`.${PRE}rate`).forEach((r) => { r.textContent = `${au.playbackRate}×`; }); }));
    const seeks = $$(`.${PRE}seek`), times = $$(`.${PRE}time`);
    seeks.forEach((s) => s.addEventListener("input", () => { const d = au.duration || cur.dur; au.currentTime = s.value / 1000 * d; }));
    au.addEventListener("timeupdate", () => { const d = au.duration || cur.dur; seeks.forEach((s) => { s.value = Math.round(au.currentTime / d * 1000); }); times.forEach((t) => { t.textContent = `${fmt(au.currentTime)} / ${fmt(d)}`; }); });
    let heroIn = true;
    const showBar = () => { np.classList.toggle(`${PRE}show`, !heroIn && !!au.src && !au.error && (!au.paused || au.currentTime > 0)); np.setAttribute("aria-hidden", !np.classList.contains(`${PRE}show`)); np.inert = !np.classList.contains(`${PRE}show`); };
    ["play", "pause", "ended", "error"].forEach((t) => au.addEventListener(t, () => { sync(); showBar(); }));
    au.addEventListener("playing", () => tellPlay(cur && cur.title));
    new IntersectionObserver((es) => { heroIn = es[0].isIntersecting; showBar(); }).observe(hero);

    // RSS: copy the feed address instead of opening raw XML.
    const toast = $(`.${PRE}copied`);
    $$("[data-copy]").forEach((a) => a.addEventListener("click", (ev) => {
      if (!navigator.clipboard) return;
      ev.preventDefault();
      navigator.clipboard.writeText(a.dataset.copy).then(() => { toast.classList.add(`${PRE}show`); setTimeout(() => toast.classList.remove(`${PRE}show`), 1800); }, () => window.open(a.href, "_blank", "noopener"));
    }));
  }
})();
