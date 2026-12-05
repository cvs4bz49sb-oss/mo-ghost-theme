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
 *   - phones open with the readings folded unless the reader chose Expand
 *     (app-liturgy.js does this for the old header, which this design drops)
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

  // ── Phones open with the readings folded, unless the reader chose ──
  // daily-liturgy-reader.js saves "expand" or "collapse" only when one is pressed.
  let choice = null;
  try { choice = localStorage.getItem("mo-liturgy-scripture"); } catch (e) { /* private mode: fold, do not save */ }
  if (!choice && window.matchMedia("(max-width: 840px)").matches) {
    page.querySelectorAll(".dlr-scripture").forEach((block) => {
      block.classList.add("is-collapsed");
      const ref = block.querySelector(".dlr-scripture-ref");
      if (ref) ref.setAttribute("aria-expanded", "false");
    });
    page.querySelectorAll("[data-dlr-expand]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-dlr-expand") === "collapse");
    });
  }
})();
