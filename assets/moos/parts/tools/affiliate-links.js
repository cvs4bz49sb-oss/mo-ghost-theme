// MOOS Tools: Affiliate Links (2026-12-11). Paste an Amazon link, a Bookshop link, an ISBN or a title and get
// Mere O's Amazon (tag mereorthodo01-20) and Bookshop (affiliate 13748) links for that book.
// Backend: mo-admin GET /book-links?q= (workers admin/lib/book-links.js), through MOOS.tools.api.
const M = window.MOOS;
const { h, put, icon, toast, copy } = M;
const T = () => M.tools;
const RECENT_KEY = "moos.affiliate.recent";
const errText = e => String(e && (e.message || e.error) || e || "Something went wrong");

const S = { q: "", busy: false, result: null, error: "", recent: readRecent() };
function readRecent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").slice(0, 8); } catch { return []; } }
function saveRecent() { try { localStorage.setItem(RECENT_KEY, JSON.stringify(S.recent)); } catch { /* private window */ } }

const pics = new Map();
const picture = src => { if (!src || !T()?.image) return Promise.resolve(src); if (!pics.has(src)) pics.set(src, T().image(src).catch(() => src)); return pics.get(src); };

let ui = null;
async function generate(q) {
  q = String(q ?? S.q).trim();
  if (!q || S.busy) return;
  S.q = q; S.busy = true; S.error = ""; ui?.paint();
  try {
    const r = await T().api(`/book-links?q=${encodeURIComponent(q)}`);
    S.result = r;
    const label = r.book?.title || q;
    S.recent = [{ q, label, author: (r.book?.authors || [])[0] || "" }, ...S.recent.filter(x => x.q !== q && x.label !== label)].slice(0, 8);
    saveRecent();
  } catch (e) {
    S.result = null; S.error = errText(e);
  }
  S.busy = false; ui?.paint();
}

function linkRow(name, link, note) {
  return h("div", { class: "af-link" },
    h("div", { class: "af-lhead" }, h("span", { class: "af-lname" }, name), note ? h("span", { class: "af-note" }, note) : null),
    h("div", { class: "af-lbody" },
      h("input", { type: "text", readonly: true, value: link.url, "aria-label": `${name} link`, onfocus: e => e.target.select() }),
      h("button", { type: "button", class: "btn solid", onclick: () => copy(link.url) }, icon("copy"), "Copy"),
      h("a", { class: "btn quiet", href: link.url, target: "_blank", rel: "noopener" }, "Open")));
}

function result(r) {
  const b = r.book || {};
  const cover = h("div", { class: "af-cover" });
  if (b.cover) picture(b.cover).then(src => { if (src) put(cover, h("img", { src, alt: "" })); });
  const amazonNote = !r.amazon.exact ? "Search results. No product page found." : r.amazon.note || null;
  const bs = r.bookshop;
  const bookshopNote = !bs.exact ? "Search results. Bookshop doesn't carry this book."
    : bs.other_edition ? `Bookshop doesn't carry this edition. This is the ${bs.edition || "closest"} edition.`
    : bs.checked === false ? "Couldn't confirm Bookshop carries this ISBN. Open it to check." : null;
  const ids = [b.isbn13 && `ISBN ${b.isbn13}`, b.year].filter(Boolean).join(" · ");
  return h("section", { class: "af-result rise" },
    h("div", { class: "af-book" }, cover,
      h("div", { class: "af-meta" },
        h("div", { class: "af-title" }, b.title || "Book not identified"),
        (b.authors || []).length ? h("div", { class: "af-author" }, b.authors.join(", ")) : null,
        ids ? h("div", { class: "af-ids" }, ids) : null,
        r.guessed ? h("div", { class: "af-note" }, "Best match for what you typed. Check it's the right book.") : null)),
    linkRow("Amazon", r.amazon, amazonNote),
    linkRow("Bookshop", bs, bookshopNote),
    h("div", { class: "af-both" }, h("button", { type: "button", class: "btn", onclick: () => copy(`Amazon: ${r.amazon.url}\nBookshop: ${bs.url}`) }, icon("copy"), "Copy both")),
    (r.others || []).length ? h("div", { class: "af-others" }, h("div", { class: "lbl" }, b.isbn13 ? "Other editions" : "Possible matches"),
      h("div", { class: "af-chips" }, r.others.map(o => h("button", { type: "button", class: "chip", onclick: () => generate(o.isbn13) },
        [o.title, (o.authors || [])[0], o.year].filter(Boolean).join(" · "))))) : null);
}

function mount(root) {
  const field = h("input", { type: "text", class: "af-q", placeholder: "Amazon link, Bookshop link, ISBN or title", "aria-label": "Book", value: S.q, spellcheck: "false",
    oninput: e => { S.q = e.target.value; }, onkeydown: e => { if (e.key === "Enter") generate(); } });
  const go = h("button", { type: "button", class: "btn solid", onclick: () => generate() });
  const out = h("div", { class: "af-out" });
  const recent = h("div", { class: "af-recent" });
  put(root,
    h("div", { class: "head" }, h("h1", {}, "Affiliate Links"), T()?.chip?.() || null),
    h("div", { class: "af-form" }, field, go),
    out, recent);
  ui = {
    paint() {
      go.disabled = S.busy; put(go, S.busy ? "Finding" : "Generate");
      if (field.value !== S.q) field.value = S.q;
      put(out, S.busy ? h("div", { class: "skel", style: "height: 260px" })
        : S.error ? h("p", { class: "af-err" }, S.error)
        : S.result ? result(S.result) : null);
      put(recent, S.recent.length ? [h("div", { class: "lbl" }, "Recent"),
        h("div", { class: "af-chips" }, S.recent.map(x => h("button", { type: "button", class: "chip", onclick: () => generate(x.q) }, [x.label, x.author].filter(Boolean).join(" · "))))] : null);
    },
  };
  ui.paint();
  requestAnimationFrame(() => field.focus());
}

function view() {
  const el = h("div", { class: "view af" });
  let shown = null;
  const paint = () => {
    const st = T().status();
    if (st === shown) return; shown = st;
    if (T().gate(el)) { ui = null; return; }
    mount(el);
  };
  const off = T().onChange(paint);
  paint();
  return { el, update() {}, leave() { off(); ui = null; } };
}

document.head.append(h("style", { id: "af-style" }, `
.view.af { max-width: 860px; gap: 26px }
.af .btn { font-weight: 400; display: inline-flex; align-items: center; gap: 7px } .af .btn svg { width: 15px; height: 15px }
.af h1 { font-size: 34px }
.af-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px }
.af-q { width: 100%; font-size: 16px }
.af-result { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 24px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card) }
.af-book { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 18px; align-items: center }
.af-cover { width: 72px; aspect-ratio: 2 / 3; border-radius: 4px; background: var(--tint); overflow: hidden }
.af-cover img { width: 100%; height: 100%; object-fit: cover; display: block }
.af-meta { display: grid; gap: 4px; min-width: 0 }
.af-title { font-size: 19px; line-height: 1.3 }
.af-author, .af-ids { color: var(--muted); font-size: 14px }
.af-link { display: grid; gap: 7px }
.af-lhead { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px }
.af-lname { font-weight: 600 }
.af-note { color: var(--c-lifetime); font-size: 13px }
.af-lbody { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px }
.af-lbody input { width: 100%; font-family: ui-monospace, Menlo, monospace; font-size: 13px; color: var(--muted) }
.af-both { display: flex; justify-content: flex-end }
.af-others, .af-recent { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px }
.af-out, .af-form, .af-recent { min-width: 0 }
.af-chips { display: flex; flex-wrap: wrap; gap: 8px }
.af-chips .chip { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left }
.af-err { margin: 0; color: var(--alert) }
@media (max-width: 640px) {
  .af h1 { font-size: 28px }
  .af-result { padding: 18px }
  .af-lbody { grid-template-columns: minmax(0, 1fr) auto }
  .af-lbody input { grid-column: 1 / -1 }
}
`));

function boot() {
  if (!window.MOOS?.tools?.register) return void setTimeout(boot, 60);
  M.tools.register("affiliate-links", "Affiliate Links", view, { icon: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>' });
}
boot();
