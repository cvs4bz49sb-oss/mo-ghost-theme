/*
 * /daily-liturgy/, the Jan 1 2027 design (custom-daily-liturgy.hbs, flip/new).
 * Ported from the approved mockup's page script (MOCA
 * website/previews/brand-landing-2026-12/daily-liturgy/build.mjs). The mockup
 * baked a December 4 snapshot into the page; here everything is live:
 *
 *   today's office    assets/data/daily-liturgy/landing.json (scripts/build-liturgy-landing.mjs)
 *   the season color  window.MOChurchSeason (assets/js/flip/church-season.js)
 *   the episodes      mo-podcast-feed, ?show=daily-liturgy (body[data-podcast-feed-url])
 *
 * The page works the day out from the visitor's own date. ?date=YYYY-MM-DD
 * previews another day. The signup form and Alan Noble's portrait are driven
 * by the live site-forms.js and engraved-portrait.js, not by this file.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  const page = document.querySelector("[data-fdl]");
  if (!page || !window.MOChurchSeason) return;

  const CS = window.MOChurchSeason;
  const Q = new URLSearchParams(location.search);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = page) => el.querySelector(s);
  const $$ = (s, el = page) => Array.from(el.querySelectorAll(s));
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const longDate = (d) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const curly = (s) => String(s).replace(/"(?=\w)/g, "“").replace(/"/g, "”").replace(/'/g, "’");
  const mins = (s) => `${Math.max(1, Math.round(s / 60))} min`;
  const clock = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };

  page.classList.add("fdl-js");

  // ── The day ───────────────────────────────────────────────────
  const qDate = /^\d{4}-\d{2}-\d{2}$/.test(Q.get("date") || "") ? Q.get("date") : null;
  const today = qDate ? new Date(`${qDate}T12:00:00`) : new Date(new Date().setHours(12, 0, 0, 0));
  const tIso = iso(today);

  // ── The church season, from the date (church-season.js) ────────
  const S = CS.churchSeason(tIso);
  // The canonical dates are UTC midnights; the page works in local noons so its labels never slip a day.
  const local = (u) => new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 12);
  const easter = (y) => local(CS.easter(y));
  const advent = (y) => local(CS.adventSunday(y));
  const COLOR_WORD = { violet: "violet", rose: "rose", gold: "white and gold", green: "green", red: "red", passion: "red" };
  const SEG_COLOR = { Advent: "violet", Christmas: "gold", Epiphany: "green", Lent: "violet", "Holy Week": "passion", Easter: "gold", Pentecost: "red", "Ordinary Time": "green" };
  // One painting per season (two in Ordinary Time, alternating by week): file, width, height, caption, alt.
  const ART = {
    Advent: [["memling-annunciation", 1008, 1400, "Hans Memling, The Annunciation.", "The angel Gabriel greets Mary in her bedchamber. Two angels attend her."]],
    Christmas: [["david-nativity", 1063, 1400, "Gerard David, The Nativity.", "Mary and Joseph kneel before the Christ child among ruined arches. Shepherds look on behind them."]],
    Epiphany: [["giotto-adoration-magi", 1364, 1400, "Giotto, The Adoration of the Magi.", "The three kings bring gifts to the Christ child under a stable roof. Angels fly above."]],
    Lent: [["rembrandt-prodigal-son", 1228, 1400, "Rembrandt, The Return of the Prodigal Son. Etching, 1636.", "An etching of the father embracing his kneeling son on the steps of the house."]],
    "Holy Week": [["rembrandt-three-crosses", 1400, 1198, "Rembrandt, The Three Crosses. Drypoint, 1653.", "A drypoint of Christ crucified between the two thieves. Light falls on him through the dark."]],
    Easter: [["angelico-noli-me-tangere", 1071, 1400, "Fra Angelico, Noli me tangere. Fresco, San Marco, Florence.", "The risen Christ meets Mary Magdalene in the garden beside the empty tomb."]],
    Pentecost: [["walters-hours-pentecost", 620, 963, "Pentecost, from a Book of Hours. Walters Art Museum.", "A leaf from a Book of Hours. The Holy Spirit comes down on Mary and the apostles."]],
    "Ordinary Time": [
      ["millet-angelus", 1400, 1164, "Jean-François Millet, The Angelus, 1857–59.", "Two farm workers stand with heads bowed in a field at dusk, praying the Angelus."],
      ["friedrich-morning", 1400, 1010, "Caspar David Friedrich, Morning, 1821–22.", "Mist lifts off a lake below a fir forest at sunrise. A small boat sits on the water."],
    ],
  };

  // The year as the strip draws it, on the same boundaries as church-season.js.
  function churchYear(d) {
    let A = advent(d.getFullYear());
    if (d < A) A = advent(d.getFullYear() - 1);
    const Y = A.getFullYear(), E = easter(Y + 1), N = advent(Y + 1);
    const seg = [["Advent", A], ["Christmas", new Date(Y, 11, 25, 12)], ["Epiphany", new Date(Y + 1, 0, 6, 12)], ["Lent", addDays(E, -46)], ["Holy Week", addDays(E, -7)], ["Easter", E], ["Pentecost", addDays(E, 49)], ["Ordinary Time", addDays(E, 50)]];
    const segs = seg.map(([name, start], i) => ({ name, start, end: i < seg.length - 1 ? seg[i + 1][1] : N }));
    const cur = segs.find((s) => d >= s.start && d < s.end);
    // the one-day feasts that take their own color inside a season: Gaudete, The Epiphany, Laetare, Trinity Sunday
    const feasts = [[addDays(A, 14), "rose"], [new Date(Y + 1, 0, 6, 12), "gold"], [addDays(E, -21), "rose"], [addDays(E, 56), "gold"]];
    return { segs, cur, feasts, A, N, next: segs[segs.indexOf(cur) + 1] || { name: "Advent", start: N } };
  }
  const Y = churchYear(today);

  // The whole page takes today's season: the season ground, its type color, and type in the season color on light grounds.
  function fillSeason() {
    page.style.setProperty("--sc", S.hex);
    page.style.setProperty("--scf", S.fg);
    page.style.setProperty("--sct", S.text);
    page.dataset.season = S.color;
    const set = ART[S.season] || ART["Ordinary Time"];
    const [file, w, h, cap, alt] = set[Math.floor(today.getTime() / 864e5 / 7) % set.length];
    const fig = $("[data-fdl-art]");
    const img = $("img", fig);
    img.width = w;
    img.height = h;
    img.alt = alt;
    img.src = fig.getAttribute("data-src").replace("memling-annunciation", file);
    $("figcaption", fig).textContent = cap;
  }

  function fillYear() {
    $("[data-fdl-season-name]").textContent = S.season;
    const wk = Math.floor((today - Y.cur.start) / 864e5 / 7) + 1;
    const dayN = Math.floor((today - Y.cur.start) / 864e5) + 1;
    const label = S.day || (["Christmas", "Holy Week"].includes(Y.cur.name) ? `Day ${dayN}` : `Week ${wk}`);
    $("[data-fdl-yk]").innerHTML = `<b>${esc(label)}</b> · The liturgical color is ${COLOR_WORD[S.color]}.`;
    const oneDay = Y.cur.end - Y.cur.start < 2 * 864e5;
    const began = oneDay ? " is today" : iso(Y.cur.start) === tIso ? " begins today" : ` began ${longDate(Y.cur.start)}`;
    $("[data-fdl-yl]").textContent = `${Y.cur.name}${began}. ${Y.next.name} begins ${longDate(Y.next.start)}.`;
    const span = Y.N - Y.A, strip = $("[data-fdl-strip]");
    strip.innerHTML = Y.segs.map((s) => {
      const st = CS.SEASON_STYLE[SEG_COLOR[s.name]], len = s.end - s.start;
      const marks = Y.feasts.filter(([d]) => d >= s.start && d < s.end)
        .map(([d, c]) => `<u style="background:${CS.SEASON_STYLE[c].hex};left:${((d - s.start) / len * 100).toFixed(3)}%;width:${(864e5 / len * 100).toFixed(3)}%"></u>`).join("");
      return `<i style="flex:${(len / span).toFixed(4)} 1 0;background:${st.hex};color:${st.fg}"${s === Y.cur ? ' class="now"' : ""}>${marks}<b>${s.name}</b><small>${shortDate(s.start)}</small></i>`;
    }).join("");
    const segEls = $$("i", strip);
    const tighten = () => segEls.forEach((el) => { el.classList.remove("tight"); if (el.scrollWidth > el.clientWidth + 1) el.classList.add("tight"); });
    requestAnimationFrame(tighten);
    addEventListener("resize", tighten);
    // where today falls on the strip, in px from its left edge
    candleX = () => { const el = segEls[Y.segs.indexOf(Y.cur)]; return el.offsetLeft + (today - Y.cur.start) / (Y.cur.end - Y.cur.start) * el.offsetWidth; };
    // The Advent note: the reader's Advent readings run Nov 30 to Dec 24, 2026 (advent-readings-2026.json).
    $("[data-fdl-advent]").hidden = !(tIso >= "2026-11-29" && tIso <= "2026-12-24");
  }
  let candleX = null;

  fillSeason();
  fillYear();

  // ── Today's office ────────────────────────────────────────────
  const titleOf = (t) => {
    let m;
    if ((m = t.match(/^(.+?) - Week (\d+), \w+$/))) return `Week ${m[2]} of ${m[1]}`;
    if ((m = t.match(/^Lent - Day (\d+)(?: \((.+)\))?(?:, (.+))?$/))) return (m[2] || m[3]) ? `${m[2] || m[3]}, Day ${m[1]} of Lent` : `Day ${m[1]} of Lent`;
    if ((m = t.match(/^(Christmas|Epiphany) Day (\d+)$/))) return `Day ${m[2]} of ${m[1]}`;
    return t;
  };
  let DATA = null, dayKey = null, dev = null, isToday = false;

  function fillToday() {
    $("[data-fdl-k]").textContent = `Today · ${longDate(today)}`;
    const t = $("[data-fdl-t]"), op = $("[data-fdl-op]"), sun = $("[data-fdl-sun]");
    const weeks = Math.floor((today - Y.cur.start) / 864e5 / 7) + 1;
    t.textContent = dev && isToday ? titleOf(dev[0]) : S.day || (["Christmas", "Holy Week", "Pentecost"].includes(Y.cur.name) ? Y.cur.name : `Week ${weeks} of ${Y.cur.name}`);
    if (dev && dev[2]) {
      op.innerHTML = dev[2].split("\n").filter(Boolean).map((l) => `<span>${esc(curly(l))}</span>`).join("");
      op.hidden = false;
    } else op.hidden = true;
    if (dev && !isToday) {
      sun.hidden = false;
      sun.textContent = today.getDay() === 0 ? "There is no office on the Lord’s Day. Here is Saturday’s." : "Here is the most recent office.";
    }
    $("[data-fdl-refs]").textContent = dev ? [dev[3], dev[4], dev[5]].filter(Boolean).join(" · ") : "";
    $$("[data-fdl-o]").forEach((el) => { el.textContent = dev ? dev[Number(el.getAttribute("data-fdl-o"))] || "" : ""; });
    $("[data-fdl-ben]").textContent = dev && DATA.ben[dev[6]] ? curly(DATA.ben[dev[6]]) : "";
    $("[data-fdl-ben-k]").textContent = isToday ? "Today’s benediction" : "The benediction";
  }
  // landing.json office rows: [title, opening prayer source, opening lines, ot, nt, ps, benediction index].
  // The order list's data-fdl-o names the row index it shows.

  // ── Episodes ──────────────────────────────────────────────────
  const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  function epDate(ep) {
    const m = String(ep.title || "").match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
    if (!m || !MONTHS[m[1].toLowerCase()]) return null;
    return `${m[3]}-${pad(MONTHS[m[1].toLowerCase()])}-${pad(Number(m[2]))}`;
  }
  function refsFor(date, ep) {
    const k = DATA && DATA.days[date], o = k && DATA.office[k];
    if (o) return [o[3], o[4], o[5]].filter(Boolean).join(", ");
    // the feed's description carries "Advent - Jeremiah 33:1-16, Luke 1:39-56, Psalm 62 Writers:"
    const m = String(ep.description || "").match(/\. [A-Z][A-Za-z ]+ - (.+?) Writers:/);
    return m ? m[1].trim() : "";
  }
  let EPS = [], ep = null;

  function fillPast() {
    const list = $("[data-fdl-days]");
    const rows = EPS.filter((e) => e.d < (dayKey || tIso) && e !== ep).slice(0, 6);
    list.innerHTML = rows.map((e) => {
      const d = new Date(`${e.d}T12:00:00`), refs = refsFor(e.d, e.raw);
      return `<li><span class="fdl-dn">${d.toLocaleDateString("en-US", { weekday: "long" })}</span>`
        + `<span class="fdl-dd"><b>${d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}</b>${refs ? ` · ${esc(refs)}` : ""}</span>`
        + `<button class="fdl-mini" type="button" data-fdl-ep="${e.d}" aria-label="Play ${esc(e.t)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>${mins(e.s)}</button></li>`;
    }).join("");
    list.closest("section").hidden = !rows.length;
  }

  // ── Audio: the hero player, the dock and Earlier mornings share one <audio> ──
  const audio = new Audio();
  audio.preload = "none";
  let curEp = null;
  const players = $$("[data-fdl-player]");
  function setEp(e) { if (curEp === e && audio.src) return; curEp = e; audio.src = e.u; }
  function paint() {
    const playing = !audio.paused && !audio.ended && !audio.error;
    players.forEach((p) => {
      p.classList.toggle("playing", playing);
      $(".fdl-pbtn", p).setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${curEp ? curEp.t : "today’s episode"}`);
      const tt = $("[data-fdl-ptitle]", p);
      if (curEp) tt.textContent = curEp === ep && isToday ? "Today’s episode" : curEp.t.replace(/, \d{4}$/, "");
      const dur = audio.duration || (curEp && curEp.s) || 0;
      $("[data-fdl-ptime]", p).textContent = audio.currentTime > 0 ? `${clock(audio.currentTime)} / ${clock(dur)}` : (dur ? mins(dur) : "");
      $(".fdl-bar i", p).style.width = `${dur ? audio.currentTime / dur * 100 : 0}%`;
      const sl = $(".fdl-bar", p);
      sl.setAttribute("aria-valuenow", Math.round(audio.currentTime));
      sl.setAttribute("aria-valuemax", Math.round(dur));
      sl.setAttribute("aria-valuetext", clock(audio.currentTime));
    });
    $$(".fdl-mini").forEach((m) => m.classList.toggle("playing", playing && !!curEp && m.dataset.fdlEp === curEp.d));
    dock();
  }
  ["play", "pause", "timeupdate", "loadedmetadata", "ended", "error"].forEach((ev) => audio.addEventListener(ev, paint));
  function play() { const p = audio.play(); if (p && p.catch) p.catch((err) => console.warn("Daily Liturgy audio:", err)); }
  function toggle(e) {
    if (!curEp && !e) return;
    if (e && e !== curEp) { setEp(e); play(); return; }
    if (!audio.src) setEp(curEp);
    // A source that failed to load leaves the element unpaused: reload it and try again.
    if (audio.error) { audio.load(); play(); } else if (audio.paused) play(); else audio.pause();
  }
  players.forEach((p) => {
    $(".fdl-pbtn", p).addEventListener("click", () => toggle());
    const bar = $(".fdl-bar", p);
    const seek = (x) => {
      if (!curEp) return;
      const r = bar.getBoundingClientRect(), dur = audio.duration || curEp.s;
      if (!audio.src) setEp(curEp);
      audio.currentTime = clamp((x - r.left) / r.width) * dur;
    };
    bar.addEventListener("pointerdown", (ev) => { seek(ev.clientX); bar.setPointerCapture(ev.pointerId); });
    bar.addEventListener("pointermove", (ev) => { if (bar.hasPointerCapture(ev.pointerId)) seek(ev.clientX); });
    bar.addEventListener("keydown", (ev) => {
      if (!curEp || (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft")) return;
      if (!audio.src) setEp(curEp);
      audio.currentTime += ev.key === "ArrowRight" ? 15 : -15;
      ev.preventDefault();
    });
  });
  page.addEventListener("click", (ev) => {
    const m = ev.target.closest(".fdl-mini");
    if (!m) return;
    const e = EPS.find((x) => x.d === m.dataset.fdlEp);
    if (e) toggle(e);
  });
  const heroPlayer = $(".fdl-hero [data-fdl-player]"), dockEl = $(".fdl-dock");
  let heroVisible = true;
  new IntersectionObserver((es) => { heroVisible = es[0].isIntersecting; dock(); }).observe(heroPlayer);
  function dock() { dockEl.classList.toggle("fdl-on", !heroVisible && !audio.error && (!audio.paused || audio.currentTime > 0) && !audio.ended); }

  // ── Load the data ─────────────────────────────────────────────
  // Either source can fail on its own. Without the office the hero keeps the
  // season's week as its title; without the feed the players and Earlier
  // mornings stay hidden. Both are logged.
  const FEED = (document.body.getAttribute("data-podcast-feed-url") || "").trim() || "https://mo-podcast-feed.mo-podcast-feed.workers.dev";
  const getJSON = (url, init) => fetch(url, init).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${url} HTTP ${r.status}`))));
  const office = getJSON(window.moDataUrl("/assets/data/daily-liturgy/landing.json")).then((d) => {
    DATA = d;
    dayKey = Object.keys(d.days).filter((x) => x <= tIso).sort().pop() || null;
    dev = dayKey ? d.office[d.days[dayKey]] : null;
    isToday = dayKey === tIso;
  }).catch((err) => console.warn("Daily Liturgy office:", err));
  const feed = getJSON(`${FEED}${FEED.indexOf("?") > -1 ? "&" : "?"}show=daily-liturgy&limit=12`, { credentials: "omit" }).then((d) => {
    const list = (d && d["daily-liturgy"] && d["daily-liturgy"].episodes) || [];
    const now = Date.now();
    EPS = list.filter((e) => e && e.audioUrl && !(Date.parse(e.pubDate) > now))
      .map((e) => ({ d: epDate(e), t: e.title || "The Daily Liturgy", s: Number(e.duration) || 0, u: e.audioUrl, raw: e }))
      .filter((e) => e.d && e.d <= tIso);
  }).catch((err) => console.warn("Daily Liturgy episodes:", err));

  office.then(fillToday);
  Promise.all([office, feed]).then(() => {
    ep = EPS.find((e) => e.d === dayKey) || EPS[0] || null;
    curEp = ep;
    players.forEach((p) => { p.hidden = !ep; });
    fillPast();
    paint();
  });

  // ── Fitted display words ──────────────────────────────────────
  function fit() {
    const cw = (box) => { const cs = getComputedStyle(box); return box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
    const set = (el, px) => { el.style.fontSize = px; if (el.parentElement.matches("h1, h2, p, .fdl-vers > span")) el.parentElement.style.fontSize = px; };
    $$("[data-fdl-fit]").forEach((el) => {
      const box = el.closest("[data-fdl-box]") || el.parentElement;
      set(el, "100px"); // the parent too, so an em letter-spacing scales with it
      const w = Number(el.getAttribute("data-fdl-fit-w")) || 1, max = Number(el.getAttribute("data-fdl-fit-max")) || 9;
      set(el, `${Math.min(100 * cw(box) * w / el.getBoundingClientRect().width * 0.995, cw(box) * max)}px`);
    });
    const groups = {};
    $$("[data-fdl-fit-g]").forEach((el) => { (groups[el.getAttribute("data-fdl-fit-g")] = groups[el.getAttribute("data-fdl-fit-g")] || []).push(el); });
    Object.values(groups).forEach((g) => {
      const box = g[0].closest("[data-fdl-box]");
      g.forEach((el) => { el.style.fontSize = "100px"; });
      const w = Math.max(...g.map((el) => el.getBoundingClientRect().width));
      g.forEach((el) => set(el, `${100 * cw(box) / w * 0.995}px`));
    });
  }
  const run = () => { fit(); page.classList.add("fdl-fitted"); motion(); };
  const fontsIn = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
  fontsIn.then(run);
  let lastW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; run(); } });

  // ── Scroll-linked: dawn on the horizon, the book settling, the candle walking to today ──
  const hero = $(".fdl-hero"), bell = $(".fdl-bell"), book = $(".fdl-hours img"), candle = $(".fdl-candle"), stripWrap = $(".fdl-strip-wrap");
  const P0 = 0.4;
  const items = [
    { target: () => clamp(P0 + scrollY / (hero.offsetHeight * 0.75)), draw(p) { hero.style.setProperty("--p", p.toFixed(4)); bell.style.transform = `translate3d(0,${((1 - p) * 4).toFixed(2)}%,0)`; } },
    { target() { const r = book.parentElement.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight * 0.8)); }, draw(p) { book.style.transform = `translate3d(0,${((1 - p) * 26).toFixed(2)}%,0) rotate(${((1 - p) * 7 - 2).toFixed(2)}deg)`; } },
    { target() { const r = stripWrap.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight * 0.7)); }, draw(p) { const x = candleX ? candleX() : 0, half = candle.offsetWidth / 2; candle.style.left = `${Math.max(half - 6, x * p).toFixed(1)}px`; } },
  ];
  function motion() { items.forEach((it) => { it.p = still ? 1 : it.target(); it.draw(it.p); }); }
  let running = false;
  function tick() {
    let moving = false;
    items.forEach((it) => {
      const t = it.target(), d = t - it.p;
      if (Math.abs(d) > 0.0008) { it.p += d * 0.1; moving = true; } else it.p = t;
      it.draw(it.p);
    });
    running = moving;
    if (moving) requestAnimationFrame(tick);
  }
  motion();
  if (!still) addEventListener("scroll", () => { if (!running) { running = true; requestAnimationFrame(tick); } }, { passive: true });
})();
