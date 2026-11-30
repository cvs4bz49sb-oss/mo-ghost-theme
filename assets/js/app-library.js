/*
 * The Faith Received landing, phone and tablet screen (custom-the-faith-received.hbs,
 * the .tfr-app-* markup; styles in assets/css/app-library.css).
 *
 * SEARCH. The form submits to All Works' own search box, /the-faith-received/all-works/
 * ?collection=all&q= (faith-room.js: authors first, then titles), free to everyone. A Scripture reference ("Rom 9:16",
 * "Psalm 23") goes to the Scripture reader, and a Migne reference ("PL 176, 17c") to the
 * passage, both read by the site's citation resolver (faith-resolve.js, MOResolve), which
 * this page already loads.
 *
 * CONTINUE READING. The reader writes fr_lastread on every page turn
 * ({ <work>: { page, slug, title, author, ts, top? } }, port/reader-core.js). The newest
 * entry fills the card, with the same filter and link as the Library's own Continue reading
 * shelf (faith-room-openers.js). No entry: the card stays hidden and Begin reading shows.
 */
(function () {
  "use strict";

  var form = document.querySelector("[data-tfr-app-search]");
  if (form) {
    form.addEventListener("submit", function (e) {
      var input = form.querySelector("input[name=q]");
      var q = input ? input.value.trim() : "";
      if (!q) { e.preventDefault(); if (input) input.focus(); return; }
      var parsed = window.MOResolve ? window.MOResolve.parse(q) : null;
      if (!parsed) return;
      e.preventDefault();
      var go = function (url) {
        var safe = window.MOSafeHref ? window.MOSafeHref.sanitize(url) : url;
        // eslint-disable-next-line no-restricted-syntax -- same-origin path built here from a parsed citation, sanitized above
        window.location.href = safe;
      };
      if (parsed.kind === "scripture") {
        go("/the-faith-received/scripture/?ref=" + encodeURIComponent(parsed.label));
        return;
      }
      window.MOResolve.resolve(parsed).then(function (hit) {
        go(hit && hit.url ? hit.url : "/the-faith-received/all-works/?collection=all&q=" + encodeURIComponent(q));
      }, function () {
        go("/the-faith-received/all-works/?collection=all&q=" + encodeURIComponent(q));
      });
    });
  }

  var card = document.querySelector("[data-tfr-app-cont]");
  var begin = document.querySelector("[data-tfr-app-begin]");
  if (!card) return;

  var last = null;
  try {
    var lr = JSON.parse(window.localStorage.getItem("fr_lastread") || "{}");
    var cat = window.MOFaithCatalogue;
    Object.keys(lr && typeof lr === "object" ? lr : {}).forEach(function (key) {
      var e = lr[key];
      if (!e || e.page === null || e.page === undefined || e.page === "" || !(e.slug || e.title)) return;
      if (cat && cat.displayWork && !cat.displayWork(e.slug || key)) return;
      if (!last || (e.ts || 0) > (last.e.ts || 0)) last = { key: key, e: e };
    });
  } catch (err) {
    last = null;
  }
  if (!last) return;

  var e = last.e;
  var slug = String(e.slug || last.key);
  var title = String(e.title || slug.split("/").pop());
  card.href = "/the-faith-received/read/?w=" + encodeURIComponent(slug) +
    (e.top ? "" : "#b" + encodeURIComponent(e.page) + "-0");
  card.querySelector("[data-tfr-app-cont-t]").textContent = title;
  card.querySelector("[data-tfr-app-cont-m]").textContent =
    [e.author, e.top ? "" : "page " + e.page].filter(Boolean).join(" · ");
  var plate = card.querySelector("[data-tfr-app-cover]");
  plate.textContent = title.replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase();
  card.hidden = false;
  if (begin) begin.hidden = true;

  /* The cover: the work's title-page scan, when the catalogue has one. The
     catalogue is the one the page's counts already load (MOFaithCatalogue.load is shared),
     so this adds no request of its own. Born-digital works keep the lettered plate. */
  var cat2 = window.MOFaithCatalogue;
  var baseMeta = document.querySelector('meta[name="tfr-library-base"]');
  var base = baseMeta ? baseMeta.getAttribute("content") : "";
  if (!cat2 || !cat2.load || !base) return;
  var m = /^(pg|pld|po|eebo)-\d+$/.exec(slug);
  var corpora = m ? [m[1]] : ["tfr", "mo"];
  Promise.all(corpora.map(function (id) { return cat2.load(id).catch(function () { return []; }); }))
    .then(function (sets) {
      var work = null;
      sets.forEach(function (works) {
        (works || []).forEach(function (w) { if (!work && cat2.workSlug(w) === slug) work = w; });
      });
      if (!work) return;
      // The catalogue's own cover (the title-page scan the shelves show), else, on the
      // normalized records, the first page of a work that has scans.
      var src = typeof work.cover === "string" && work.cover.indexOf(base) === 0 ? work.cover
        : work.pages ? base.replace(/\/$/, "") + "/v1/works/" + encodeURIComponent(slug) + "/p/" +
          encodeURIComponent(work.title_page || 1) + ".webp" : "";
      if (!src) return;
      var img = new Image();
      img.alt = "";
      img.decoding = "async";
      img.onload = function () { plate.textContent = ""; plate.appendChild(img); };
      img.src = src;
    });
})();

/*
 * SAVED BOOKS, opened in place (the mockup's Saved books row). Signed in, the
 * list is the member's own: the works kept with Bookmark, from
 * MOFaithBookmarks (lib/faith-work-bookmarks.js, the mo-kit list that follows
 * the reader between devices), each with where the reader stopped in it on
 * this device (fr_lastread). Titles, authors and covers come from the library
 * catalogue the page already loads. Signed out, the row only opens its note.
 */
(function () {
  "use strict";

  var toggle = document.querySelector("[data-tfr-app-saved-toggle]");
  var box = document.getElementById("tfrAppSaved");
  if (!toggle || !box) return;
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var loaded = false;

  toggle.addEventListener("click", function () {
    var open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    box.hidden = !open;
    if (open && !loaded && box.hasAttribute("data-tfr-app-saved")) { loaded = true; load(); }
  });

  function load() {
    var count = box.querySelector("[data-tfr-app-saved-n]");
    var list = box.querySelector("[data-tfr-app-saved-list]");
    var BM = window.MOFaithBookmarks;
    var cat = window.MOFaithCatalogue;
    var failed = function () {
      count.innerHTML = 'Your saved works could not load. <a href="/the-faith-received/research/#bookmarks">Open Bookmarks</a>';
    };
    if (!BM || !BM.available()) {
      count.textContent = "Saving works comes with a free account during the beta.";
      return;
    }
    var lr = {};
    try { lr = JSON.parse(window.localStorage.getItem("fr_lastread") || "{}") || {}; } catch (e) { lr = {}; }
    var stopped = function (slug) {
      var hit = null;
      Object.keys(lr).forEach(function (k) {
        var e = lr[k];
        if (e && (e.slug === slug || k === slug) && (!hit || (e.ts || 0) > (hit.ts || 0))) hit = e;
      });
      return hit;
    };
    BM.ready().then(function (ids) {
      var works = Array.from(ids || []).map(function (id) { return BM.parseId(id); }).filter(Boolean);
      if (!works.length) {
        count.textContent = "No saved works yet. Bookmark a work from Tools in the reader and it appears here.";
        return;
      }
      count.textContent = works.length === 1 ? "1 work saved" : works.length + " works saved";
      var slugOf = function (p) {
        return ["pg", "pld", "po", "eebo"].indexOf(p.corpus) >= 0 && p.work.indexOf(p.corpus + "-") !== 0 ? p.corpus + "-" + p.work : p.work;
      };
      var corpora = works.map(function (p) { return p.corpus; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
      var loads = cat && cat.load ? corpora.map(function (c) { return cat.load(c).catch(function () { return []; }); }) : [];
      return Promise.all(loads).then(function (sets) {
        var bySlug = {};
        sets.forEach(function (ws) { (ws || []).forEach(function (w) { bySlug[cat.workSlug(w)] = w; }); });
        var label = window.MOFaithLabel && window.MOFaithLabel.shelf ? window.MOFaithLabel.shelf : function (t) { return t; };
        list.innerHTML = works.map(function (p) {
          var slug = slugOf(p);
          var w = bySlug[slug] || {};
          var here = stopped(slug);
          var title = w.title || (here && here.title) || slug;
          var meta = [w.author || (here && here.author), w.tradition ? label(w.tradition) : ""].filter(Boolean).join(" · ");
          var href = "/the-faith-received/read/?w=" + encodeURIComponent(slug) + (here && !here.top && here.page ? "#b" + encodeURIComponent(here.page) + "-0" : "");
          var cover = typeof w.cover === "string" && /^https:\/\//.test(w.cover)
            ? '<img src="' + esc(w.cover) + '" alt="" width="52" height="68" loading="lazy">'
            : '<span class="tfr-app-sb-plate" aria-hidden="true">' + esc(String(title).replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase()) + "</span>";
          return '<a class="tfr-app-sb-row" href="' + esc(href) + '">' + cover +
            '<span><span class="tfr-app-sb-t">' + esc(title) + "</span>" +
            (meta ? '<span class="tfr-app-sb-m">' + esc(meta) + "</span>" : "") +
            (here && !here.top && here.page ? '<span class="tfr-app-sb-s">Where you stopped, page ' + esc(here.page) + "</span>" : "") +
            "</span></a>";
        }).join("");
      });
    }).catch(failed);
  }
})();
