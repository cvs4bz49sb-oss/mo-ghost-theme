/* The Bookshelf, 2027 design (flip). Show all on each shelf, The Faith Received band from editions.json
   (the same file as the TFR Books tab), and one search across both collections. Does nothing unless
   html.flip-2027 is on (STAFF-SWITCH.md rule 3). */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("flip-2027")) return;
  var page = document.querySelector(".bs-page");
  if (!page) return;

  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  var AMAZON = /^https:\/\/www\.amazon\.com\//;
  var safe = function (u) { return /^(https:\/\/|\/)/.test(u || "") ? u : ""; };
  var rel = function (u) { return AMAZON.test(u) ? "sponsored noopener" : "noopener"; };

  // Show all
  page.addEventListener("click", function (e) {
    var b = e.target.closest("[data-bs-more]");
    if (!b) return;
    var grid = b.previousElementSibling;
    if (grid) grid.classList.add("is-open");
    b.remove();
  });

  // The Faith Received band
  var ERA_SHOWN = 18, era = "", shown = ERA_SHOWN, data = null;
  var tfrUl = page.querySelector("[data-bs-tfr]"), tfrMore = page.querySelector("[data-bs-tfr-more]"),
    tfrStatus = page.querySelector("[data-bs-tfr-status]"), eras = page.querySelector("[data-bs-eras]");
  var LIB = "/the-faith-received/read/?w=";

  function credit(b) { // the same credits as the TFR Books tab: translators, then roles from cr
    var parts = (b.tr && b.tr.length ? ["Translated by " + b.tr.join(" and ")] : [])
      .concat((b.cr || []).map(function (c) { return c[0] + " " + c[1].join(" and "); }));
    return parts.length ? '<span class="bs-tr">' + esc(parts.join(" · ")) + "</span>" : "";
  }
  function tcard(b) {
    var u = safe(b.u), work = b.w && b.w[0], series = (data.series[b.s] || {}).short || "";
    var cover = b.c ? '<img src="/assets/' + esc(b.c) + '" alt="" width="' + Number(b.cw || 240) + '" height="' + Number(b.ch || 360) + '" loading="lazy" decoding="async">' : '<span class="bs-cv-t">' + esc(b.t) + "</span>";
    return '<li class="bs-bk"><a class="bs-bl" href="' + esc(u) + '" target="_blank" rel="' + rel(u) + '"><span class="bs-cv">' + cover + '</span><span class="bs-bt">' + esc(b.t) + '</span><span class="bs-ba">' + esc((b.by || []).join(" and ")) + "</span>" + credit(b) + "</a>"
      + '<span class="bs-ser">' + esc(series) + (b.y ? " · " + esc(b.y) : "") + "</span>"
      + '<span class="bs-lnk"><a href="' + esc(u) + '" target="_blank" rel="' + rel(u) + '">Amazon<span class="bs-sr">: ' + esc(b.t) + ", opens in a new tab</span></a>"
      + (work ? '<a href="' + LIB + encodeURIComponent(work[0]) + '">Read it in the library</a>' : "") + "</span></li>";
  }
  function mix(list) { // round-robin across series so the first rows show the range
    var groups = {}, order = [];
    list.forEach(function (b) { if (!groups[b.s]) { groups[b.s] = []; order.push(b.s); } groups[b.s].push(b); });
    var out = [];
    for (var i = 0; out.length < list.length; i++) order.forEach(function (s) { if (groups[s][i]) out.push(groups[s][i]); });
    return out;
  }
  function drawTfr() {
    var list = mix(data.books.filter(function (b) { return b.c && (!era || (b.er || []).indexOf(era) > -1); }));
    tfrUl.innerHTML = list.slice(0, shown).map(tcard).join("");
    tfrMore.hidden = shown >= list.length;
  }
  var loading = null;
  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(page.getAttribute("data-bs-editions"), { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { data = d; return d; })
      .catch(function (e) { loading = null; throw e; });
    return loading;
  }
  function failed() { tfrStatus.hidden = false; tfrStatus.textContent = "The books did not load. Reload the page to try again."; }
  load().then(drawTfr, failed);
  eras.addEventListener("click", function (e) {
    var b = e.target.closest("[data-era]");
    if (!b || !data) return;
    era = b.getAttribute("data-era"); shown = ERA_SHOWN;
    eras.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    drawTfr();
  });
  tfrMore.addEventListener("click", function () { shown += ERA_SHOWN; drawTfr(); });

  // One search, two collections
  var q = page.querySelector("[data-bs-q]"), clear = page.querySelector("[data-bs-clear]");
  var results = page.querySelector("[data-bs-results]"), sections = page.querySelector("[data-bs-sections]");
  var resMo = page.querySelector("[data-bs-res-mo]"), resTfr = page.querySelector("[data-bs-res-tfr]");
  var moCards = (function () { // each Mere O book once, from the server-rendered shelves
    var seen = {}, out = [];
    sections.querySelectorAll(".bs-bk[data-q]").forEach(function (el) {
      var k = norm(el.getAttribute("data-q"));
      if (seen[k]) return; seen[k] = 1; out.push({ k: k, el: el });
    });
    return out;
  })();
  function search() {
    var raw = q.value.trim(), terms = norm(raw).split(/\s+/).filter(Boolean);
    clear.hidden = !raw;
    if (raw.length < 2) { results.hidden = true; sections.hidden = false; return; }
    var hit = function (s) { return terms.every(function (w) { return s.indexOf(w) > -1; }); };
    var mo = moCards.filter(function (c) { return hit(c.k); }).slice(0, 60);
    resMo.innerHTML = "";
    mo.forEach(function (c) { var n = c.el.cloneNode(true); n.classList.remove("bs-x"); resMo.appendChild(n.tagName === "LI" ? n : wrapLi(n)); });
    page.querySelector("[data-bs-res-mo-0]").hidden = mo.length > 0;
    results.hidden = false; sections.hidden = true;
    load().then(function (d) {
      var t = d.books.filter(function (b) { return hit(norm([b.t, b.st, (b.by || []).join(" "), (b.tr || []).join(" "), (b.cr || []).map(function (c) { return c[1].join(" "); }).join(" "), (d.series[b.s] || {}).short].join(" "))); }).slice(0, 60);
      resTfr.innerHTML = t.map(tcard).join("");
      page.querySelector("[data-bs-res-tfr-0]").hidden = t.length > 0;
    }, function () { resTfr.innerHTML = ""; });
  }
  function wrapLi(n) { var li = document.createElement("li"); li.className = n.className; li.innerHTML = n.innerHTML; return li; }
  var timer = 0;
  q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(search, 120); });
  page.querySelector("[data-bs-search]").addEventListener("submit", function (e) { e.preventDefault(); search(); });
  clear.addEventListener("click", function () { q.value = ""; search(); q.focus(); });
})();
