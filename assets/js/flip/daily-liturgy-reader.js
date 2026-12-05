/*
 * /daily-liturgy/read/, the Jan 1 2027 design (custom-daily-liturgy-reader.hbs, flip/new).
 *
 * The live scripts drive the page: daily-liturgy-reader.js renders the day and
 * plays the episode, dl-follow.js follows along, app-liturgy.js runs Light/Dark
 * and the Advent music. This file adds only what the mockup changed:
 *   - the day as the mockup names it ("Saturday · Week 1", not "Advent - Week 1, Saturday")
 *   - the Psalm transition without its comma ("The word of the Lord from the Psalms")
 *   - the player's label and date ("Today’s episode  December 5"), and the plan note in Bible in 2 Years
 *   - the speed button (1×, 1.25×, 1.5×, 2×)
 *   - the header's painting and the season color, from today's church season
 *     (church-season.js, the same rules as the landing page and the social kit)
 * Readings open on phones too (Ian, Dec 5); the old design still folds them.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  const page = document.querySelector("[data-fdlr]");
  if (!page) return;
  const $ = (s) => page.querySelector(s);

  // Rewrite an element's text whenever another script sets it. fn must be
  // idempotent: the observer sees its own write and stops there.
  function restyle(el, fn) {
    if (!el) return;
    const apply = () => { const t = el.textContent, n = fn(t); if (n !== t) el.textContent = n; };
    new MutationObserver(apply).observe(el, { childList: true, characterData: true, subtree: true });
    apply();
  }

  // "Advent - Week 1, Saturday" -> "Saturday · Week 1"; "Lent - Day 3" -> "Day 3"
  const heading = (t) => {
    const m = t.match(/^(.+?) - Week (\d+), (\w+)$/);
    return m ? `${m[3]} · Week ${m[2]}` : t.replace(/^Lent - /, "");
  };
  restyle($("[data-fdlr-heading]"), heading);
  restyle($("[data-fdlr-ps-tr]"), (t) => t.replace("The word of the Lord, from", "The word of the Lord from"));

  // ── The season: its color and one painting per season (Ian, Dec 5) ──
  // Paintings whole and in real color: file, width, height, caption, alt.
  const ART = {
    advent: ["tanner-annunciation", 1100, 889, "Henry Ossawa Tanner, The Annunciation, 1898.", "Mary sits on her bed at night and looks up at the angel Gabriel, a column of light."],
    christmas: ["honthorst-adoration-shepherds", 1100, 904, "Gerard van Honthorst, The Adoration of the Shepherds, 1622.", "Shepherds lean in by lamplight around the Christ child in the manger as Mary lifts the cloth."],
    epiphany: ["angelico-lippi-adoration-magi", 1100, 1100, "Fra Angelico and Filippo Lippi, The Adoration of the Magi, about 1440–60.", "A round painting crowded with the kings and their train coming to the Christ child at the stable."],
    afterEpiphany: ["piero-baptism", 754, 1100, "Piero della Francesca, The Baptism of Christ, 1450s.", "John pours water over Christ in the Jordan as the dove descends. Three angels stand by a tree."],
    lent: ["kramskoi-christ-wilderness", 1100, 965, "Ivan Kramskoi, Christ in the Wilderness, 1872.", "Christ sits alone on a stone in a rocky desert at dawn with his hands clasped."],
    holyWeek: ["mantegna-agony-garden", 1100, 852, "Andrea Mantegna, The Agony in the Garden, about 1458–60.", "Christ kneels in prayer on a rock while three disciples sleep below. Soldiers come from the city."],
    easter: ["caravaggio-emmaus", 1100, 783, "Caravaggio, The Supper at Emmaus, 1601.", "The risen Christ blesses the bread at table as two disciples recognize him."],
    pentecost: ["giotto-pentecost", 1020, 1100, "Giotto and workshop, Pentecost, about 1320–25.", "The apostles sit in an upper room with the Spirit's rays on their heads. Two men outside look in."],
    ordinary: ["bruegel-harvesters", 1100, 802, "Pieter Bruegel the Elder, The Harvesters, 1565.", "Farm workers cut and stack wheat in a golden field. Others rest and eat under a pear tree."],
  };
  const KEY = { Advent: "advent", Christmas: "christmas", Lent: "lent", "Holy Week": "holyWeek", Easter: "easter", Pentecost: "pentecost", "Ordinary Time": "ordinary" };
  const fig = $("[data-fdlr-art]");
  if (window.MOChurchSeason && fig) {
    const d = new Date();
    const S = window.MOChurchSeason.churchSeason(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    page.style.setProperty("--sc", S.hex);
    page.dataset.season = S.color;
    // The Epiphany (Jan 6) has its own painting; the weeks after it another.
    const key = S.season === "Epiphany" ? (S.day ? "epiphany" : "afterEpiphany") : KEY[S.season];
    const [file, w, h, cap, alt] = ART[key];
    const img = fig.querySelector("img");
    img.width = w;
    img.height = h;
    img.alt = alt;
    img.src = fig.getAttribute("data-src").replace("tanner-annunciation", file);
    fig.querySelector("figcaption").textContent = cap;
    fig.hidden = false;
  }

  // ── Signed out: the gate needs nothing else ──
  const audio = $("[data-dlr-audio]");
  if (!audio) return;

  // ── The player's label, date and plan note ──
  const title = $("[data-dlr-player-title]"), note = $("[data-dlr-player-note]"), catchup = $("[data-dlr-catchup]");
  const label = $("[data-fdlr-plabel]"), date = $("[data-fdlr-pdate]"), planNote = $("[data-fdlr-note]");
  const modeBtn = $('[data-dlr-mode="bi2y"]'), podcast = $("[data-dlr-podcast]");
  function paintLabel() {
    const n = note.textContent.trim();
    if (/^(Latest episode|Still playing)/.test(n)) label.textContent = n;
    else label.textContent = catchup && !catchup.hidden ? "This day’s episode" : "Today’s episode";
    date.textContent = title.textContent.replace(/, \d{4}$/, "");
    planNote.hidden = podcast.hidden || !modeBtn.classList.contains("is-active");
  }
  const watch = new MutationObserver(paintLabel);
  watch.observe(title, { childList: true, characterData: true, subtree: true });
  watch.observe(note, { childList: true, characterData: true, subtree: true });
  if (catchup) watch.observe(catchup, { attributes: true, attributeFilter: ["hidden"] });
  watch.observe(modeBtn, { attributes: true, attributeFilter: ["class"] });
  watch.observe(podcast, { attributes: true, attributeFilter: ["hidden"] });
  paintLabel();

  // ── Speed ──
  const RATES = [1, 1.25, 1.5, 2];
  let rate = 0;
  const speed = $("[data-fdlr-speed]");
  speed.addEventListener("click", () => {
    rate = (rate + 1) % RATES.length;
    // defaultPlaybackRate too: the reader swaps the episode's src when the day changes.
    audio.playbackRate = audio.defaultPlaybackRate = RATES[rate];
    speed.textContent = `${RATES[rate]}×`;
    speed.setAttribute("aria-label", `Playback speed ${RATES[rate]} times`);
  });
})();
