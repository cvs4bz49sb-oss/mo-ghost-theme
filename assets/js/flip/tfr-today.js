/* TFR Today, 2027 design (FLIP-PREP 3.15). Draws custom-faith-today.hbs's
   flip/new markup from the same two sources initToday reads in
   faith-received.js: assets/data/faith-received/today.json (one entry per
   day of the year, wrapping) and the library's v1/mo/<slug>.json for the
   passage text. #d=<day of month> and #m=<month> pick an earlier day of
   this year; later days are listed but not opened. */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("flip-2027")) return;
  var root = document.querySelector("[data-td]");
  if (!root) return;

  var LIB = "https://mo-tfr-library.mo-podcast-feed.workers.dev";
  var FOLD_AT = 2400;
  var $ = function (s) { return root.querySelector(s); };
  var asset = function (p) { return window.moAssetUrl ? window.moAssetUrl(p) : p; };
  var fmt = function (n) { return Number(n).toLocaleString("en-US"); };

  var now = new Date();
  var YEAR = now.getFullYear();
  var docs = {};
  var plan = null;
  var shown = null;

  function dayOfYear(d) {
    var start = new Date(d.getFullYear(), 0, 0);
    var diff = d - start + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000;
    return Math.floor(diff / 86400000);
  }
  var TODAY = new Date(YEAR, now.getMonth(), now.getDate());
  var longDate = function (d) { return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); };
  var monthName = function (m) { return new Date(YEAR, m - 1, 1).toLocaleDateString("en-US", { month: "long" }); };

  function entryFor(d) { return plan[dayOfYear(d) % plan.length]; }

  // "Work · Book I · Title" → work, place ("Book I, Chapter 22"), title.
  function parts(e) {
    var p = String(e.label || "").split(" · ");
    var anchor = (e.url.split("#")[1] || "");
    var id = (e.src && e.src.id) || anchor;
    var ch = (id.match(/-(?:ch|chapter)-(\d+)$/) || [])[1];
    var mid = p.slice(1, -1);
    if (ch && !mid.some(function (x) { return /chapter/i.test(x); })) mid.push("Chapter " + ch);
    return { work: p[0] || "", place: mid.join(", "), title: p.length > 1 ? p[p.length - 1] : p[0] || "" };
  }

  // The passage, from our copy of the work. A miss on "-ch-N" is retried as
  // "-chapter-N", as todayFromOurCopy does.
  function loadDoc(slug) {
    if (!docs[slug]) {
      docs[slug] = fetch(LIB + "/v1/mo/" + encodeURIComponent(slug) + ".json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return docs[slug];
  }
  function section(doc, e) {
    var secs = (doc && doc.sections) || [];
    var want = String((e.src && e.src.id) || e.url.split("#")[1] || "");
    var num = (want.match(/(\d+)$/) || [])[1];
    var prefix = want.replace(/\d+$/, "").replace(/-ch-$/, "-chapter-");
    return secs.find(function (x) { return x.id === want; })
      || (num ? secs.find(function (x) { return x.id === prefix + num; }) : null);
  }
  function paragraphs(sec) {
    return ((sec && sec.rows) || [])
      .filter(function (row) { return row && row.kind !== "heading" && typeof row.en === "string" && row.en.trim(); })
      .map(function (row) { return row.en.replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1").trim(); });
  }
  var words = function (ps) { return ps.join(" ").split(/\s+/).filter(Boolean).length; };

  function para(t) { var p = document.createElement("p"); p.textContent = t; return p; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function hashFor(d) {
    if (+d === +TODAY) return location.pathname;
    return location.pathname + "#m=" + (d.getMonth() + 1) + "&d=" + d.getDate();
  }

  function setFact(k, text, href) {
    var dd = $('[data-td-f="' + k + '"]');
    dd.textContent = "";
    dd.parentElement.hidden = !text;
    if (!text) return;
    if (href) { var a = el("a", null, text); a.href = href; dd.appendChild(a); } else dd.textContent = text;
  }

  function pagerLink(d, label, cls) {
    var e = entryFor(d), pt = parts(e);
    var a = el("a", cls);
    a.href = hashFor(d);
    a.setAttribute("data-td-go", d.getMonth() + 1 + "-" + d.getDate());
    a.appendChild(el("small", null, label));
    a.appendChild(el("b", null, longDate(d)));
    a.appendChild(el("em", null, [pt.place, pt.title].filter(Boolean).join(" · ")));
    return a;
  }

  function show(d) {
    shown = d;
    var e = entryFor(d), pt = parts(e), n = dayOfYear(d);
    var isToday = +d === +TODAY;
    $("[data-td-date]").textContent = longDate(d) + ", " + YEAR;
    $("[data-td-past]").hidden = isToday;
    $("[data-td-rb]").textContent = isToday ? "Read today’s passage" : "Read this day’s passage";
    document.title = (isToday ? "Today’s Reading" : longDate(d)) + " | The Faith Received";

    var art = $("[data-td-reading]");
    $("[data-td-eye]").textContent = ["Day " + n, pt.work, pt.place].filter(Boolean).join(" · ");
    $("[data-td-title]").textContent = pt.title;
    $("[data-td-continue]").href = e.url;
    $("[data-td-continue]").textContent = "Continue in " + pt.work.replace(/^The /, "the ");
    $("[data-td-by]").hidden = true;
    $("[data-td-more]").hidden = true;
    var text = $("[data-td-text]");
    text.textContent = "";
    text.appendChild(el("p", "td-wait", "Loading the passage…"));
    setFact("work", pt.work, e.url);
    setFact("author", "");
    setFact("place", pt.place);
    setFact("plan", "Passage " + fmt((n % plan.length) + 1) + " of " + fmt(plan.length));
    setFact("len", "");

    var pager = $("[data-td-pager]");
    pager.textContent = "";
    var prev = new Date(d); prev.setDate(d.getDate() - 1);
    var next = new Date(d); next.setDate(d.getDate() + 1);
    if (prev.getFullYear() === YEAR) pager.appendChild(pagerLink(prev, "Previous day"));
    else pager.appendChild(el("span"));
    if (+next <= +TODAY) pager.appendChild(pagerLink(next, "Next day", "td-nx"));
    else {
      var s = el("span", "td-nx");
      s.setAttribute("aria-disabled", "true");
      s.appendChild(el("small", null, "Next day"));
      s.appendChild(el("b", null, longDate(next)));
      s.appendChild(el("em", null, "Opens at midnight"));
      pager.appendChild(s);
    }

    $("[data-td-status]").hidden = true;
    art.hidden = false;
    drawMonth(d.getMonth() + 1);

    var slug = (e.src && e.src.mo) || e.slug;
    loadDoc(slug).then(function (doc) {
      if (shown !== d) return;
      var sec = section(doc, e);
      var ps = paragraphs(sec);
      text.textContent = "";
      if (!ps.length) {
        text.appendChild(el("p", "td-wait", "This passage opens in the reader."));
        return;
      }
      if (sec.title && !/^\d+$/.test(sec.title)) $("[data-td-title]").textContent = sec.title;
      var author = (doc && doc.author) || "";
      if (author) {
        var a = $("[data-td-author]");
        a.textContent = author;
        a.href = "/the-faith-received/author/?a=" + encodeURIComponent(author);
        setFact("author", author, a.href);
      }
      var w = words(ps);
      $("[data-td-len]").textContent = (author ? "· " : "") + fmt(w) + " words · about " + Math.max(1, Math.round(w / 230)) + " minutes";
      $("[data-td-by]").hidden = false;
      setFact("len", fmt(w) + " words");

      var cut = 0, acc = 0;
      for (var i = 0; i < ps.length; i++) { cut++; acc += ps[i].length; if (acc > FOLD_AT) break; }
      if (ps.length - cut <= 2) cut = ps.length;
      ps.slice(0, cut).forEach(function (t) { text.appendChild(para(t)); });
      var rest = ps.slice(cut);
      if (rest.length) {
        var box = el("div", "td-rest");
        box.hidden = true;
        rest.forEach(function (t) { box.appendChild(para(t)); });
        text.appendChild(box);
        var open = $("[data-td-open]");
        open.setAttribute("aria-expanded", "false");
        open.textContent = "Read the rest of the chapter";
        $("[data-td-more-n]").hidden = false;
        $("[data-td-more-n]").textContent = rest.length + " more paragraph" + (rest.length === 1 ? "" : "s") + ", " + fmt(words(rest)) + " words";
        $("[data-td-more]").hidden = false;
      }
    });
  }

  function drawMonth(m) {
    $("[data-td-month-name]").textContent = monthName(m);
    var list = $("[data-td-month]");
    list.textContent = "";
    var days = new Date(YEAR, m, 0).getDate();
    for (var day = 1; day <= days; day++) {
      var d = new Date(YEAR, m - 1, day);
      var pt = parts(entryFor(d));
      var future = +d > +TODAY;
      var li = el("li");
      var row = el(future ? "span" : "a", future ? "td-fut" : null);
      var dd = el("span", "td-d", String(day));
      dd.appendChild(el("small", null, d.toLocaleDateString("en-US", { weekday: "short" })));
      var tt = el("span", "td-t");
      if (pt.place) tt.appendChild(el("small", null, pt.place));
      tt.appendChild(document.createTextNode(pt.title));
      var st = el("span", "td-s", future ? "Opens " + d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : +d === +TODAY ? "Today" : "Read");
      row.appendChild(dd); row.appendChild(tt); row.appendChild(st);
      if (!future) {
        row.href = hashFor(d);
        row.setAttribute("data-td-go", m + "-" + day);
        if (shown && +d === +shown) row.setAttribute("aria-current", "date");
      }
      li.appendChild(row);
      list.appendChild(li);
    }
    var nav = $("[data-td-mnav]");
    nav.textContent = "";
    var CH = { prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>' };
    var icon = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CH[k] + "</svg>"; };
    var mbtn = function (to, k) {
      var on = to >= 1 && to <= TODAY.getMonth() + 1;
      var b = el(on ? "a" : "span", "t-btn t-btn--sm");
      if (on) { b.href = location.pathname + "#m=" + to; b.setAttribute("data-td-month-go", to); } else b.setAttribute("aria-disabled", "true");
      var name = monthName(((to + 11) % 12) + 1);
      b.innerHTML = k === "prev" ? icon(k) : "";
      b.appendChild(document.createTextNode(name));
      if (k === "next") b.insertAdjacentHTML("beforeend", icon(k));
      return b;
    };
    nav.appendChild(mbtn(m - 1, "prev"));
    nav.appendChild(el("span", null, String(YEAR)));
    nav.appendChild(mbtn(m + 1, "next"));
  }

  // { day, month }: the day to open and the month to list.
  function fromHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    var m = parseInt(h.get("m"), 10), day = parseInt(h.get("d"), 10);
    var cur = TODAY.getMonth() + 1;
    if (!(m >= 1 && m <= cur)) m = cur;
    var d = day ? new Date(YEAR, m - 1, day) : null;
    if (!d || d.getMonth() !== m - 1 || +d > +TODAY) d = TODAY;
    return { day: d, month: m, listOnly: h.has("m") && !day };
  }
  function route() {
    var r = fromHash();
    show(r.day);
    if (r.listOnly) drawMonth(r.month);
    return r;
  }

  root.addEventListener("click", function (ev) {
    var go = ev.target.closest("[data-td-go]");
    if (go) {
      ev.preventDefault();
      var md = go.getAttribute("data-td-go").split("-");
      var d = new Date(YEAR, +md[0] - 1, +md[1]);
      history.replaceState(null, "", hashFor(d));
      show(d);
      document.getElementById("reading").scrollIntoView({ block: "start" });
      return;
    }
    var mg = ev.target.closest("[data-td-month-go]");
    if (mg) {
      ev.preventDefault();
      history.replaceState(null, "", location.pathname + "#m=" + mg.getAttribute("data-td-month-go"));
      drawMonth(+mg.getAttribute("data-td-month-go"));
      return;
    }
    if (ev.target.closest("[data-td-today]")) {
      ev.preventDefault();
      history.replaceState(null, "", location.pathname);
      show(TODAY);
      return;
    }
    var open = ev.target.closest("[data-td-open]");
    if (open) {
      var rest = $(".td-rest");
      if (!rest) return;
      rest.hidden = !rest.hidden;
      open.setAttribute("aria-expanded", String(!rest.hidden));
      open.textContent = rest.hidden ? "Read the rest of the chapter" : "Show less";
      $("[data-td-more-n]").hidden = !rest.hidden;
      return;
    }
    var out = $("[data-td-copied]");
    var url = location.origin + hashFor(shown || TODAY);
    if (ev.target.closest("[data-td-copy]")) {
      var done = function () { out.textContent = "Link copied"; setTimeout(function () { out.textContent = ""; }, 2200); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { out.textContent = url; });
      else out.textContent = url;
      return;
    }
    if (ev.target.closest("[data-td-share]")) {
      navigator.share({ title: document.title, url: url }).catch(function () { /* dismissed */ });
    }
  });

  $("[data-td-share]").hidden = typeof navigator.share !== "function";

  fetch(asset("/assets/data/faith-received/today.json"), { credentials: "same-origin" })
    .then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); })
    .then(function (p) {
      if (!Array.isArray(p) || !p.length) throw new Error("empty");
      plan = p;
      var works = {};
      p.forEach(function (e) { works[e.slug] = 1; });
      $("[data-td-plan]").textContent = "The plan reads through " + Object.keys(works).length + " works in order: " + fmt(p.length) + " passages in all.";
      if (route().listOnly) document.getElementById("month").scrollIntoView({ block: "start" });
      window.addEventListener("hashchange", function () {
        if (/(^|&)[dm]=/.test(location.hash.slice(1))) route();
      });
    })
    .catch(function () {
      var s = $("[data-td-status]");
      s.textContent = "Today’s reading is unavailable. Try again in a moment.";
      s.classList.add("is-error");
      s.hidden = false;
    });
})();
