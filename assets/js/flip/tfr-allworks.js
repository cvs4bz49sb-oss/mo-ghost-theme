/*
 * All Works, 2027 plate (FLIP-PREP 3.8). The plate's search box is the
 * room's own search: typing mirrors into faith-room.js's [data-room-filter],
 * which filters the list in place, and a submit carries the filters already
 * chosen so the reload keeps them. The lede's whole-library count comes from
 * the room's own count line, and only when nothing is filtered.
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

  // The whole-library count, read from the room when no filter is applied.
  const filtered = ["century", "tradition", "denomination", "party", "q", "scans", "letter"].some((k) => params.get(k))
    || (params.get("in") && params.get("in") !== "all");
  const total = document.querySelector("[data-fx-aw-total]");
  const n = document.querySelector("[data-fx-aw-n]");
  if (filtered || !total || !n) return;
  function readCount() {
    const c = room.querySelector("[data-room-count]");
    const m = c && c.textContent.match(/^([\d,]+)\s+works?\b/);
    if (!m) return false;
    n.textContent = m[1];
    total.hidden = false;
    return true;
  }
  if (readCount()) return;
  const mo = new MutationObserver(() => { if (readCount()) mo.disconnect(); });
  mo.observe(room, { childList: true, subtree: true, characterData: true });
  window.setTimeout(() => mo.disconnect(), 15000);
})();
