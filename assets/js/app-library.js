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

  const form = document.querySelector("[data-tfr-app-search]");
  if (form) {
    form.addEventListener("submit", (e) => {
      const input = form.querySelector("input[name=q]");
      const q = input ? input.value.trim() : "";
      if (!q) { e.preventDefault(); if (input) input.focus(); return; }
      const parsed = window.MOResolve ? window.MOResolve.parse(q) : null;
      if (!parsed) return;
      e.preventDefault();
      const go = function (url) {
        const safe = window.MOSafeHref ? window.MOSafeHref.sanitize(url) : url;
        // eslint-disable-next-line no-restricted-syntax -- same-origin path built here from a parsed citation, sanitized above
        window.location.href = safe;
      };
      if (parsed.kind === "scripture") {
        go(`/the-faith-received/scripture/?ref=${encodeURIComponent(parsed.label)}`);
        return;
      }
      window.MOResolve.resolve(parsed).then((hit) => {
        go(hit && hit.url ? hit.url : `/the-faith-received/all-works/?collection=all&q=${encodeURIComponent(q)}`);
      }, () => {
        go(`/the-faith-received/all-works/?collection=all&q=${encodeURIComponent(q)}`);
      });
    });
  }

  const card = document.querySelector("[data-tfr-app-cont]");
  const begin = document.querySelector("[data-tfr-app-begin]");
  if (!card) return;

  let last = null;
  try {
    const lr = JSON.parse(window.localStorage.getItem("fr_lastread") || "{}");
    const cat = window.MOFaithCatalogue;
    Object.keys(lr && typeof lr === "object" ? lr : {}).forEach((key) => {
      const e = lr[key];
      if (!e || e.page === null || e.page === undefined || e.page === "" || !(e.slug || e.title)) return;
      if (cat && cat.displayWork && !cat.displayWork(e.slug || key)) return;
      if (!last || (e.ts || 0) > (last.e.ts || 0)) last = { key, e };
    });
  } catch (err) {
    last = null;
  }
  if (!last) return;

  const {e} = last;
  const slug = String(e.slug || last.key);
  const title = String(e.title || slug.split("/").pop());
  card.href = `/the-faith-received/read/?w=${encodeURIComponent(slug) 
    }${e.top ? "" : `#b${encodeURIComponent(e.page)}-0`}`;
  card.querySelector("[data-tfr-app-cont-t]").textContent = title;
  card.querySelector("[data-tfr-app-cont-m]").textContent =
    [e.author, e.top ? "" : `page ${e.page}`].filter(Boolean).join(" · ");
  const plate = card.querySelector("[data-tfr-app-cover]");
  plate.textContent = title.replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase();
  card.hidden = false;
  if (begin) begin.hidden = true;

  /* The cover: the work's title-page scan, when the catalogue has one. The
     catalogue is the one the page's counts already load (MOFaithCatalogue.load is shared),
     so this adds no request of its own. Born-digital works keep the lettered plate. */
  const cat2 = window.MOFaithCatalogue;
  const baseMeta = document.querySelector('meta[name="tfr-library-base"]');
  const base = baseMeta ? baseMeta.getAttribute("content") : "";
  if (!cat2 || !cat2.load || !base) return;
  const m = /^(pg|pld|po|eebo)-\d+$/.exec(slug);
  const corpora = m ? [m[1]] : ["tfr", "mo"];
  Promise.all(corpora.map((id) => { return cat2.load(id).catch(() => { return []; }); }))
    .then((sets) => {
      let work = null;
      sets.forEach((works) => {
        (works || []).forEach((w) => { if (!work && cat2.workSlug(w) === slug) work = w; });
      });
      if (!work) return;
      // The catalogue's own cover (the title-page scan the shelves show), else, on the
      // normalized records, the first page of a work that has scans.
      const src = typeof work.cover === "string" && work.cover.indexOf(base) === 0 ? work.cover
        : work.pages ? `${base.replace(/\/$/, "")}/v1/works/${encodeURIComponent(slug)}/p/${ 
          encodeURIComponent(work.title_page || 1)}.webp` : "";
      if (!src) return;
      const img = new Image();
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

  const toggle = document.querySelector("[data-tfr-app-saved-toggle]");
  const box = document.getElementById("tfrAppSaved");
  if (!toggle || !box) return;
  const esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  let loaded = false;

  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    box.hidden = !open;
    if (open && !loaded && box.hasAttribute("data-tfr-app-saved")) { loaded = true; load(); }
  });

  function load() {
    const count = box.querySelector("[data-tfr-app-saved-n]");
    const list = box.querySelector("[data-tfr-app-saved-list]");
    const BM = window.MOFaithBookmarks;
    const cat = window.MOFaithCatalogue;
    const failed = function () {
      count.innerHTML = 'Your saved works could not load. <a href="/the-faith-received/research/#bookmarks">Open Bookmarks</a>';
    };
    if (!BM || !BM.available()) {
      count.textContent = "Saving works comes with a free account during the beta.";
      return;
    }
    let lr = {};
    try { lr = JSON.parse(window.localStorage.getItem("fr_lastread") || "{}") || {}; } catch (e) { lr = {}; }
    const stopped = function (slug) {
      let hit = null;
      Object.keys(lr).forEach((k) => {
        const e = lr[k];
        if (e && (e.slug === slug || k === slug) && (!hit || (e.ts || 0) > (hit.ts || 0))) hit = e;
      });
      return hit;
    };
    BM.ready().then((ids) => {
      const works = Array.from(ids || []).map((id) => { return BM.parseId(id); }).filter(Boolean);
      if (!works.length) {
        count.textContent = "No saved works yet. Bookmark a work from Tools in the reader and it appears here.";
        return;
      }
      count.textContent = works.length === 1 ? "1 work saved" : `${works.length} works saved`;
      const slugOf = function (p) {
        return ["pg", "pld", "po", "eebo"].indexOf(p.corpus) >= 0 && p.work.indexOf(`${p.corpus}-`) !== 0 ? `${p.corpus}-${p.work}` : p.work;
      };
      const corpora = works.map((p) => { return p.corpus; }).filter((c, i, a) => { return a.indexOf(c) === i; });
      const loads = cat && cat.load ? corpora.map((c) => { return cat.load(c).catch(() => { return []; }); }) : [];
      return Promise.all(loads).then((sets) => {
        const bySlug = {};
        sets.forEach((ws) => { (ws || []).forEach((w) => { bySlug[cat.workSlug(w)] = w; }); });
        const label = window.MOFaithLabel && window.MOFaithLabel.shelf ? window.MOFaithLabel.shelf : function (t) { return t; };
        list.innerHTML = works.map((p) => {
          const slug = slugOf(p);
          const w = bySlug[slug] || {};
          const here = stopped(slug);
          const title = w.title || (here && here.title) || slug;
          const meta = [w.author || (here && here.author), w.tradition ? label(w.tradition) : ""].filter(Boolean).join(" · ");
          const href = `/the-faith-received/read/?w=${encodeURIComponent(slug)}${here && !here.top && here.page ? `#b${encodeURIComponent(here.page)}-0` : ""}`;
          const cover = typeof w.cover === "string" && /^https:\/\//.test(w.cover)
            ? `<img src="${esc(w.cover)}" alt="" width="52" height="68" loading="lazy">`
            : `<span class="tfr-app-sb-plate" aria-hidden="true">${esc(String(title).replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase())}</span>`;
          return `<a class="tfr-app-sb-row" href="${esc(href)}">${cover 
            }<span><span class="tfr-app-sb-t">${esc(title)}</span>${ 
            meta ? `<span class="tfr-app-sb-m">${esc(meta)}</span>` : "" 
            }${here && !here.top && here.page ? `<span class="tfr-app-sb-s">Where you stopped, page ${esc(here.page)}</span>` : "" 
            }</span></a>`;
        }).join("");
      });
    }).catch(failed);
  }
})();
