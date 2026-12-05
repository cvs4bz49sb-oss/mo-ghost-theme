/* TFR Today, 2027 design (FLIP-PREP 3.15). Draws custom-faith-today.hbs's
   flip/new markup from the same two sources initToday reads in
   faith-received.js: assets/data/faith-received/today.json (one entry per
   day of the year, wrapping) and the library's v1/mo/<slug>.json for the
   passage text. #d=<day of month> and #m=<month> pick an earlier day of
   this year; later days are listed but not opened. */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("flip-2027")) return;
  const root = document.querySelector("[data-td]");
  if (!root) return;

  const LIB = "https://mo-tfr-library.mo-podcast-feed.workers.dev";
  const FOLD_AT = 2400;
  const $ = function (s) { return root.querySelector(s); };
  const asset = function (p) { return window.moAssetUrl ? window.moAssetUrl(p) : p; };
  const fmt = function (n) { return Number(n).toLocaleString("en-US"); };

  const now = new Date();
  const YEAR = now.getFullYear();
  const docs = {};
  let plan = null;
  let shown = null;

  function dayOfYear(d) {
    const start = new Date(d.getFullYear(), 0, 0);
    const diff = d - start + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000;
    return Math.floor(diff / 86400000);
  }
  const TODAY = new Date(YEAR, now.getMonth(), now.getDate());
  const longDate = function (d) { return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); };
  const monthName = function (m) { return new Date(YEAR, m - 1, 1).toLocaleDateString("en-US", { month: "long" }); };

  function entryFor(d) { return plan[dayOfYear(d) % plan.length]; }

  // "Work · Book I · Title" → work, place ("Book I, Chapter 22"), title.
  function parts(e) {
    const p = String(e.label || "").split(" · ");
    const anchor = (e.url.split("#")[1] || "");
    const id = (e.src && e.src.id) || anchor;
    const ch = (id.match(/-(?:ch|chapter)-(\d+)$/) || [])[1];
    const mid = p.slice(1, -1);
    if (ch && !mid.some((x) => { return /chapter/i.test(x); })) mid.push(`Chapter ${ch}`);
    return { work: p[0] || "", place: mid.join(", "), title: p.length > 1 ? p[p.length - 1] : p[0] || "" };
  }

  // The passage, from our copy of the work. A miss on "-ch-N" is retried as
  // "-chapter-N", as todayFromOurCopy does.
  function loadDoc(slug) {
    if (!docs[slug]) {
      docs[slug] = fetch(`${LIB}/v1/mo/${encodeURIComponent(slug)}.json`)
        .then((r) => { return r.ok ? r.json() : null; })
        .catch(() => { return null; });
    }
    return docs[slug];
  }
  function section(doc, e) {
    const secs = (doc && doc.sections) || [];
    const want = String((e.src && e.src.id) || e.url.split("#")[1] || "");
    const num = (want.match(/(\d+)$/) || [])[1];
    const prefix = want.replace(/\d+$/, "").replace(/-ch-$/, "-chapter-");
    return secs.find((x) => { return x.id === want; })
      || (num ? secs.find((x) => { return x.id === prefix + num; }) : null);
  }
  function paragraphs(sec) {
    return ((sec && sec.rows) || [])
      .filter((row) => { return row && row.kind !== "heading" && typeof row.en === "string" && row.en.trim(); })
      .map((row) => { return row.en.replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1").trim(); });
  }
  const words = function (ps) { return ps.join(" ").split(/\s+/).filter(Boolean).length; };

  function para(t) { const p = document.createElement("p"); p.textContent = t; return p; }
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function hashFor(d) {
    if (d.getTime() === TODAY.getTime()) return location.pathname;
    return `${location.pathname}#m=${d.getMonth() + 1}&d=${d.getDate()}`;
  }

  function setFact(k, text, href) {
    const dd = $(`[data-td-f="${k}"]`);
    dd.textContent = "";
    dd.parentElement.hidden = !text;
    if (!text) return;
    if (href) { const a = el("a", null, text); a.href = href; dd.appendChild(a); } else dd.textContent = text;
  }

  function pagerLink(d, label, cls) {
    const e = entryFor(d), pt = parts(e);
    const a = el("a", cls);
    a.href = hashFor(d);
    a.setAttribute("data-td-go", `${d.getMonth() + 1}-${d.getDate()}`);
    a.appendChild(el("small", null, label));
    a.appendChild(el("b", null, longDate(d)));
    a.appendChild(el("em", null, [pt.place, pt.title].filter(Boolean).join(" · ")));
    return a;
  }

  function show(d) {
    shown = d;
    const e = entryFor(d), pt = parts(e), n = dayOfYear(d);
    const isToday = d.getTime() === TODAY.getTime();
    $("[data-td-date]").textContent = `${longDate(d)}, ${YEAR}`;
    $("[data-td-past]").hidden = isToday;
    $("[data-td-rb]").textContent = isToday ? "Read today’s passage" : "Read this day’s passage";
    document.title = `${isToday ? "Today’s Reading" : longDate(d)} | The Faith Received`;

    const art = $("[data-td-reading]");
    $("[data-td-eye]").textContent = [`Day ${n}`, pt.work, pt.place].filter(Boolean).join(" · ");
    $("[data-td-title]").textContent = pt.title;
    $("[data-td-continue]").href = e.url;
    $("[data-td-continue]").textContent = `Continue in ${pt.work.replace(/^The /, "the ")}`;
    $("[data-td-by]").hidden = true;
    $("[data-td-more]").hidden = true;
    const text = $("[data-td-text]");
    text.textContent = "";
    text.appendChild(el("p", "td-wait", "Loading the passage…"));
    setFact("work", pt.work, e.url);
    setFact("author", "");
    setFact("place", pt.place);
    setFact("plan", `Passage ${fmt((n % plan.length) + 1)} of ${fmt(plan.length)}`);
    setFact("len", "");

    const pager = $("[data-td-pager]");
    pager.textContent = "";
    const prev = new Date(d); prev.setDate(d.getDate() - 1);
    const next = new Date(d); next.setDate(d.getDate() + 1);
    if (prev.getFullYear() === YEAR) pager.appendChild(pagerLink(prev, "Previous day"));
    else pager.appendChild(el("span"));
    if (next.getTime() <= TODAY.getTime()) pager.appendChild(pagerLink(next, "Next day", "td-nx"));
    else {
      const s = el("span", "td-nx");
      s.setAttribute("aria-disabled", "true");
      s.appendChild(el("small", null, "Next day"));
      s.appendChild(el("b", null, longDate(next)));
      s.appendChild(el("em", null, "Opens at midnight"));
      pager.appendChild(s);
    }

    $("[data-td-status]").hidden = true;
    art.hidden = false;
    drawMonth(d.getMonth() + 1);

    const slug = (e.src && e.src.mo) || e.slug;
    loadDoc(slug).then((doc) => {
      if (shown !== d) return;
      const sec = section(doc, e);
      const ps = paragraphs(sec);
      text.textContent = "";
      if (!ps.length) {
        text.appendChild(el("p", "td-wait", "This passage opens in the reader."));
        return;
      }
      if (sec.title && !/^\d+$/.test(sec.title)) $("[data-td-title]").textContent = sec.title;
      const author = (doc && doc.author) || "";
      if (author) {
        const a = $("[data-td-author]");
        a.textContent = author;
        a.href = `/the-faith-received/author/?a=${encodeURIComponent(author)}`;
        setFact("author", author, a.href);
      }
      const w = words(ps);
      $("[data-td-len]").textContent = `${(author ? "· " : "") + fmt(w)} words · about ${Math.max(1, Math.round(w / 230))} minutes`;
      $("[data-td-by]").hidden = false;
      setFact("len", `${fmt(w)} words`);

      let cut = 0, acc = 0;
      for (let i = 0; i < ps.length; i++) { cut++; acc += ps[i].length; if (acc > FOLD_AT) break; }
      if (ps.length - cut <= 2) cut = ps.length;
      ps.slice(0, cut).forEach((t) => { text.appendChild(para(t)); });
      const rest = ps.slice(cut);
      if (rest.length) {
        const box = el("div", "td-rest");
        box.hidden = true;
        rest.forEach((t) => { box.appendChild(para(t)); });
        text.appendChild(box);
        const open = $("[data-td-open]");
        open.setAttribute("aria-expanded", "false");
        open.textContent = "Read the rest of the chapter";
        $("[data-td-more-n]").hidden = false;
        $("[data-td-more-n]").textContent = `${rest.length} more paragraph${rest.length === 1 ? "" : "s"}, ${fmt(words(rest))} words`;
        $("[data-td-more]").hidden = false;
      }
    });
  }

  function drawMonth(m) {
    $("[data-td-month-name]").textContent = monthName(m);
    const list = $("[data-td-month]");
    list.textContent = "";
    const days = new Date(YEAR, m, 0).getDate();
    for (let day = 1; day <= days; day++) {
      const d = new Date(YEAR, m - 1, day);
      const pt = parts(entryFor(d));
      const future = d.getTime() > TODAY.getTime();
      const li = el("li");
      const row = el(future ? "span" : "a", future ? "td-fut" : null);
      const dd = el("span", "td-d", String(day));
      dd.appendChild(el("small", null, d.toLocaleDateString("en-US", { weekday: "short" })));
      const tt = el("span", "td-t");
      if (pt.place) tt.appendChild(el("small", null, pt.place));
      tt.appendChild(document.createTextNode(pt.title));
      const st = el("span", "td-s", future ? `Opens ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
        : d.getTime() === TODAY.getTime() ? "Today" : "Read");
      row.appendChild(dd); row.appendChild(tt); row.appendChild(st);
      if (!future) {
        row.href = hashFor(d);
        row.setAttribute("data-td-go", `${m}-${day}`);
        if (shown && d.getTime() === shown.getTime()) row.setAttribute("aria-current", "date");
      }
      li.appendChild(row);
      list.appendChild(li);
    }
    const nav = $("[data-td-mnav]");
    nav.textContent = "";
    const CH = { prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>' };
    const icon = function (k) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CH[k]}</svg>`; };
    const mbtn = function (to, k) {
      const on = to >= 1 && to <= TODAY.getMonth() + 1;
      const b = el(on ? "a" : "span", "t-btn t-btn--sm");
      if (on) { b.href = `${location.pathname}#m=${to}`; b.setAttribute("data-td-month-go", to); } else b.setAttribute("aria-disabled", "true");
      const name = monthName(((to + 11) % 12) + 1);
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
    const h = new URLSearchParams(location.hash.slice(1));
    let m = parseInt(h.get("m"), 10);
    const day = parseInt(h.get("d"), 10);
    const cur = TODAY.getMonth() + 1;
    if (!(m >= 1 && m <= cur)) m = cur;
    let d = day ? new Date(YEAR, m - 1, day) : null;
    if (!d || d.getMonth() !== m - 1 || d.getTime() > TODAY.getTime()) d = TODAY;
    return { day: d, month: m, listOnly: h.has("m") && !day };
  }
  function route() {
    const r = fromHash();
    show(r.day);
    if (r.listOnly) drawMonth(r.month);
    return r;
  }

  root.addEventListener("click", (ev) => {
    const go = ev.target.closest("[data-td-go]");
    if (go) {
      ev.preventDefault();
      const md = go.getAttribute("data-td-go").split("-");
      const d = new Date(YEAR, Number(md[0]) - 1, Number(md[1]));
      history.replaceState(null, "", hashFor(d));
      show(d);
      document.getElementById("reading").scrollIntoView({ block: "start" });
      return;
    }
    const mg = ev.target.closest("[data-td-month-go]");
    if (mg) {
      ev.preventDefault();
      history.replaceState(null, "", `${location.pathname}#m=${mg.getAttribute("data-td-month-go")}`);
      drawMonth(Number(mg.getAttribute("data-td-month-go")));
      return;
    }
    if (ev.target.closest("[data-td-today]")) {
      ev.preventDefault();
      history.replaceState(null, "", location.pathname);
      show(TODAY);
      return;
    }
    const open = ev.target.closest("[data-td-open]");
    if (open) {
      const rest = $(".td-rest");
      if (!rest) return;
      rest.hidden = !rest.hidden;
      open.setAttribute("aria-expanded", String(!rest.hidden));
      open.textContent = rest.hidden ? "Read the rest of the chapter" : "Show less";
      $("[data-td-more-n]").hidden = !rest.hidden;
      return;
    }
    const out = $("[data-td-copied]");
    const url = location.origin + hashFor(shown || TODAY);
    if (ev.target.closest("[data-td-copy]")) {
      const done = function () { out.textContent = "Link copied"; setTimeout(() => { out.textContent = ""; }, 2200); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => { out.textContent = url; });
      else out.textContent = url;
      return;
    }
    if (ev.target.closest("[data-td-share]")) {
      navigator.share({ title: document.title, url }).catch(() => { /* dismissed */ });
    }
  });

  $("[data-td-share]").hidden = typeof navigator.share !== "function";

  fetch(asset("/assets/data/faith-received/today.json"), { credentials: "same-origin" })
    .then((r) => { if (!r.ok) throw new Error("bad"); return r.json(); })
    .then((p) => {
      if (!Array.isArray(p) || !p.length) throw new Error("empty");
      plan = p;
      const works = {};
      p.forEach((e) => { works[e.slug] = 1; });
      $("[data-td-plan]").textContent = `The plan reads through ${Object.keys(works).length} works in order: ${fmt(p.length)} passages in all.`;
      if (route().listOnly) document.getElementById("month").scrollIntoView({ block: "start" });
      window.addEventListener("hashchange", () => {
        if (/(^|&)[dm]=/.test(location.hash.slice(1))) route();
      });
    })
    .catch(() => {
      const s = $("[data-td-status]");
      s.textContent = "Today’s reading is unavailable. Try again in a moment.";
      s.classList.add("is-error");
      s.hidden = false;
    });
})();
