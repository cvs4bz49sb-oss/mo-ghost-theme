/*
 * Daily Liturgy reader, phone header (custom-daily-liturgy-reader.hbs, 840px
 * and below; app-liturgy.css).
 *
 * Members: daily-liturgy-reader.js renders the day into the desktop header
 * and drives the podcast card's <audio>. This copies the title and season up
 * into the dark header and gives that same <audio> a second set of controls,
 * so there is still one player, one lock-screen session and one engagement
 * ping. The card's own button is clicked rather than calling audio.play(),
 * because the card's handler is what records the listen.
 *
 * Phones open with the Scripture readings collapsed to their reference bars,
 * unless the reader has chosen Expand in Options (the reader saves that).
 *
 * Signed-out visitors: the header names the day from day-titles.json, a small
 * date-to-title map built by scripts/build-liturgy-day-titles.mjs, so the
 * 1.6MB devotionals file never loads for them.
 */
(function () {
  const hero = document.querySelector("[data-dlm-hero], [data-dlm-gate]");
  if (!hero) return;

  const $title = hero.querySelector("[data-dlm-hero-title]");
  const $season = hero.querySelector("[data-dlm-hero-season]");
  const DATE_FMT = { weekday: "long", month: "long", day: "numeric", year: "numeric" };

  function ymd(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function addDays(dateStr, n) {
    const d = new Date(`${dateStr}T12:00:00`);
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function longDate(dateStr) {
    return new Date(`${dateStr}T12:00:00`).toLocaleDateString("en-US", DATE_FMT);
  }

  let days = null;
  const daysReady = fetch(window.moDataUrl("/assets/data/daily-liturgy/day-titles.json"))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`day-titles HTTP ${r.status}`))))
    .then((d) => { days = d; });

  // The reader's findTodayOrLatest: today, or the last day within a week.
  function todayOrLatest() {
    let d = ymd(new Date());
    for (let i = 0; i < 8; i++) {
      if (days[d]) return d;
      d = addDays(d, -1);
    }
    return null;
  }

  function warn(err) {
    if (window.console) window.console.warn("Daily Liturgy header:", err);
  }

  if (hero.hasAttribute("data-dlm-gate")) {
    daysReady.then(() => {
      const d = todayOrLatest();
      if (!d) return;
      $title.textContent = days[d].title;
      $season.textContent = `${days[d].season} \u00b7 ${longDate(d)}`;
      $title.hidden = false;
      $season.hidden = false;
    }).catch(warn);
    return;
  }

  const page = document.querySelector("[data-dlr-page]");
  if (!page) return;

  // ── Title and season line ─────────────────────────────────────
  const $srcTitle = page.querySelector("[data-dlr-title]");
  const $srcSeason = page.querySelector("[data-dlr-season]");

  // The reader keeps the day it shows to itself. Its prev and next buttons
  // carry the day they lead to (._date), so read that on the way down,
  // before the reader's own click handler renders it. null means the day
  // the reader opens on, which Today also returns to.
  let viewDate = null;
  page.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dlr-prev], [data-dlr-next], [data-dlr-today]");
    if (!btn) return;
    if (btn.hasAttribute("data-dlr-today")) viewDate = null;
    else if (btn._date) viewDate = btn._date;
  }, true);

  function paintDay() {
    $title.textContent = $srcTitle.textContent;
    const season = $srcSeason.textContent.trim();
    const d = viewDate || (days && todayOrLatest());
    $season.textContent = d ? `${season} · ${longDate(d)}` : season;
  }
  const dayObserver = new MutationObserver(paintDay);
  dayObserver.observe($srcTitle, { childList: true, characterData: true, subtree: true });
  dayObserver.observe($srcSeason, { childList: true, characterData: true, subtree: true });
  paintDay();
  daysReady.then(paintDay).catch(warn);

  // ── Scripture collapsed on phones ─────────────────────────────
  // The reader saves "expand" or "collapse" only when someone presses one,
  // so an empty value means no choice yet. Collapse without saving it.
  let scriptureChoice = null;
  try { scriptureChoice = localStorage.getItem("mo-liturgy-scripture"); } catch (e) { /* private mode */ }
  if (!scriptureChoice && window.matchMedia("(max-width: 840px)").matches) {
    page.querySelectorAll(".dlr-scripture").forEach((block) => {
      block.classList.add("is-collapsed");
      const ref = block.querySelector(".dlr-scripture-ref");
      if (ref) ref.setAttribute("aria-expanded", "false");
    });
    page.querySelectorAll("[data-dlr-expand]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-dlr-expand") === "collapse");
    });
  }

  // ── Player ────────────────────────────────────────────────────
  const $card = page.querySelector("[data-dlr-podcast]");
  const $audio = page.querySelector("[data-dlr-audio]");
  const $cardPlay = page.querySelector("[data-dlr-play]");
  const $cardTime = page.querySelector("[data-dlr-time]");
  const $note = page.querySelector("[data-dlr-player-note]");
  const $catchup = page.querySelector("[data-dlr-catchup]");
  const $player = hero.querySelector("[data-dlm-hero-player]");
  const $play = hero.querySelector("[data-dlm-hero-play]");
  const $k = hero.querySelector("[data-dlm-hero-k]");
  const $scrub = hero.querySelector("[data-dlm-hero-scrub]");
  const $bar = hero.querySelector("[data-dlm-hero-bar]");
  const $elapsed = hero.querySelector("[data-dlm-hero-elapsed]");
  const $time = hero.querySelector("[data-dlm-hero-time]");
  if (!$card || !$audio || !$cardPlay) return;

  function fmt(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  }
  function knownDuration() {
    const dur = $audio.duration;
    return dur && isFinite(dur) ? dur : 0;
  }

  function paint() {
    const dur = knownDuration();
    const pct = dur ? ($audio.currentTime / dur) * 100 : 0;
    $bar.style.width = `${pct}%`;
    $elapsed.textContent = fmt($audio.currentTime || 0);
    $time.textContent = dur ? fmt(dur) : $cardTime.textContent;
    $scrub.setAttribute("aria-valuenow", String(Math.round(pct)));
    $scrub.setAttribute("aria-valuetext", `${fmt($audio.currentTime || 0)}${dur ? ` of ${fmt(dur)}` : ""}`);
  }

  function paintPlaying() {
    const playing = !$audio.paused;
    $play.classList.toggle("is-playing", playing);
    $play.setAttribute("aria-label", playing ? "Pause episode" : "Play episode");
  }

  // The card's note says when the episode is a stand-in or still playing
  // from another day; otherwise the label names whose episode it is.
  function paintLabel() {
    const note = $note ? $note.textContent.trim() : "";
    if (/^(Latest episode|Still playing)/.test(note)) $k.textContent = note;
    else $k.textContent = $catchup && !$catchup.hidden ? "This day’s episode" : "Today’s episode";
  }

  function syncCard() {
    $player.hidden = $card.hidden;
    paintLabel();
    paint();
  }
  const cardObserver = new MutationObserver(syncCard);
  cardObserver.observe($card, { attributes: true, attributeFilter: ["hidden"] });
  if ($note) cardObserver.observe($note, { childList: true, characterData: true, subtree: true });
  if ($catchup) cardObserver.observe($catchup, { attributes: true, attributeFilter: ["hidden"] });
  syncCard();

  $play.addEventListener("click", () => { $cardPlay.click(); });

  ["loadstart", "loadedmetadata", "durationchange", "timeupdate", "seeked", "emptied"].forEach((evt) => {
    $audio.addEventListener(evt, paint);
  });
  ["play", "pause", "ended"].forEach((evt) => {
    $audio.addEventListener(evt, paintPlaying);
  });

  // ── Scrubbing ─────────────────────────────────────────────────
  function seekTo(clientX) {
    const dur = knownDuration();
    if (!dur) return;
    const rect = $scrub.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    $audio.currentTime = pct * dur;
    paint();
  }
  let scrubbing = false;
  $scrub.addEventListener("pointerdown", (e) => {
    if (!knownDuration()) return;
    scrubbing = true;
    $scrub.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
  });
  $scrub.addEventListener("pointermove", (e) => {
    if (scrubbing) seekTo(e.clientX);
  });
  ["pointerup", "pointercancel"].forEach((evt) => {
    $scrub.addEventListener(evt, () => { scrubbing = false; });
  });
  $scrub.addEventListener("keydown", (e) => {
    const dur = knownDuration();
    if (!dur) return;
    const steps = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30 };
    if (e.key in steps) $audio.currentTime = Math.min(dur, Math.max(0, $audio.currentTime + steps[e.key]));
    else if (e.key === "Home") $audio.currentTime = 0;
    else if (e.key === "End") $audio.currentTime = dur;
    else return;
    e.preventDefault();
    paint();
  });
})();

/*
 * Music while you read (the Advent reading's ambient player): one looped
 * track, off until tapped, quieter than speech, and it steps aside when the
 * day's episode starts so the two never play over each other.
 */
(function () {
  const box = document.querySelector("[data-dlr-ambient]");
  if (!box) return;
  const btn = box.querySelector("[data-dlr-ambient-toggle]");
  const audio = box.querySelector("[data-dlr-ambient-audio]");
  audio.volume = 0.6;
  function paint() {
    const on = !audio.paused;
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Pause the music" : "Play music while you read");
    box.classList.toggle("is-playing", on);
  }
  btn.addEventListener("click", () => {
    if (audio.paused) {
      audio.play().catch((err) => { console.error("dlr ambient", err); paint(); });
    } else {
      audio.pause();
    }
  });
  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);
  // The day's episode takes over: pause the music when any other audio starts.
  document.addEventListener("play", (e) => {
    if (e.target !== audio && e.target instanceof HTMLMediaElement) audio.pause();
  }, true);
})();

/*
 * Options: Light / Dark. Same setting as the essay page's toggle
 * (localStorage "mo-article-theme", applied as html[data-theme] by
 * dark-mode.js on every page load); these buttons set it directly.
 */
(function () {
  const row = document.querySelector("[data-dlr-theme-row]");
  if (!row) return;
  const KEY = "mo-article-theme";
  const buttons = row.querySelectorAll("[data-dlr-theme]");
  function paint() {
    const now = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    buttons.forEach((b) => {
      const on = b.getAttribute("data-dlr-theme") === now;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  buttons.forEach((b) => b.addEventListener("click", () => {
    const theme = b.getAttribute("data-dlr-theme");
    if (theme === "dark") document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem(KEY, theme); } catch (e) { /* storage blocked: applies to this page only */ }
    paint();
  }));
  paint();
})();
