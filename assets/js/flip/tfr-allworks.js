/*
 * All Works, 2027 plate (FLIP-PREP 3.8). The plate's search box is the
 * room's own search: typing mirrors into faith-room.js's [data-room-filter],
 * which filters the list in place, and a submit carries the filters already
 * chosen so the reload keeps them. The lede carries the library total the
 * TFR home shows.
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-centuries.hbs; does
 * nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  const form = document.querySelector("[data-fx-aw-search]");
  const room = document.querySelector("[data-faith-room]");
  if (!form || !room) return;

  const params = new URLSearchParams(window.location.search);
  const KEEP = ["century", "in", "tradition", "denomination", "party", "scans", "view"];
  const input = form.querySelector('input[name="q"]');
  if (params.get("q")) input.value = params.get("q");

  KEEP.forEach((k) => {
    const v = params.get(k);
    if (!v) return;
    const h = document.createElement("input");
    h.type = "hidden";
    h.name = k;
    h.value = v;
    form.appendChild(h);
  });

  function roomFilter() {
    return room.querySelector("[data-room-filter]");
  }
  input.addEventListener("input", () => {
    const f = roomFilter();
    if (!f) return;
    f.value = input.value;
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
  form.addEventListener("submit", (e) => {
    // With the room drawn, the list is already filtered: go to it.
    if (!roomFilter()) return;
    e.preventDefault();
    room.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // The library total: the same number the TFR home shows
  // (faith-landing-counts.js): every entry of the seven catalogues, counted
  // from the same files. MOFaithCatalogue caches them, and faith-room.js
  // loads the same seven, so this costs no second fetch. Never a figure in
  // the template: the sentence stays hidden until the count arrives.
  const total = document.querySelector("[data-fx-aw-total]");
  const n = document.querySelector("[data-landing-total]");
  const cat = window.MOFaithCatalogue;
  if (!total || !n || !cat) return;
  const ids = ["pg", "pld", "po", "tfr", "eebo", "confessions", "mo"];
  Promise.all(ids.map((id) => cat.load(id).catch(() => null))).then((raw) => {
    if (raw.some((ws) => !ws || !ws.length)) return;
    n.textContent = raw.reduce((sum, ws) => sum + ws.length, 0).toLocaleString();
    total.hidden = false;
  });
})();
