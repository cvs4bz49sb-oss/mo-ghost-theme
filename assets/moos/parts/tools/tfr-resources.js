// MOOS Tools: TFR Resources (2026-12-15). Mere O's articles and episodes, newest first, each with one button that
// puts it on The Faith Received's Resources page (and the TFR pages it is about) without a site deploy. Anything in
// TFR, the Books tab's editions included, can be featured, and the Featured tab here sets the page's order.
// Backend: mo-admin /tfr-resources (workers admin/lib/tfr-resources.js), through MOOS.tools.api. The site reads what
// was added in the theme's assets/js/lib/mo-articles.js.
const M = window.MOOS;
const { h, put, icon, toast } = M;
const T = () => M.tools;
const PAGE_URL = "https://mereorthodoxy.com/the-faith-received/resources/";
const TYPES = [["articles", "Articles"], ["podcasts", "Podcasts"], ["books", "Books"], ["featured", "Featured"]];
const NOUN = { articles: ["article", "articles"], podcasts: ["episode", "episodes"], books: ["book", "books"], featured: ["pick", "picks"] };
const PICK = { books: "book", articles: "article", podcasts: "podcast" };
const GROUPS = [["book", "Books"], ["article", "Articles"], ["podcast", "Podcasts"]];
const errText = e => String(e && (e.message || e.error) || e || "Something went wrong");
const day = d => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const S = { type: "articles", q: "", items: null, total: 0, page: 0, more: false, loading: false, error: "" };
// Featured: the picks in the page's order and the rev they were read at. One save runs at a time; a change made meanwhile goes in the next.
const F = { items: null, rev: 0, error: "", saving: false, again: false };
let ui = null, asked = 0, reads = 0;

async function load(page = 1) {
  if (S.type === "featured") return loadFeatured();
  const n = ++asked;
  S.loading = true; S.error = ""; if (page === 1) S.items = null;
  ui?.paint();
  try {
    const r = await T().api(`/tfr-resources?type=${S.type}&page=${page}&q=${encodeURIComponent(S.q)}`);
    if (n !== asked) return;
    // A piece published between two pages moves the rest along, so the next page can repeat one
    const have = new Set((S.items || []).map(i => i.id));
    S.items = [...(S.items || []), ...r.items.filter(i => !have.has(i.id))];
    Object.assign(S, { total: r.total, page, more: r.more });
  } catch (e) {
    if (n !== asked) return;
    S.error = errText(e);
  }
  S.loading = false; ui?.paint();
}

async function loadFeatured() {
  F.error = ""; ui?.paint();
  if (F.saving) return; // what is on screen is newer than what the server has
  const n = ++reads; // a change made while this is out makes the answer stale
  try {
    const r = await T().api("/tfr-resources/featured");
    if (n !== reads) return;
    Object.assign(F, r);
  } catch (e) {
    if (n !== reads) return;
    F.error = errText(e);
  }
  paintFeatured();
}
const paintFeatured = () => { for (const i of S.items || []) i.draw?.(); ui?.paint(); };
const isPick = item => !!F.items?.some(p => p.pick === PICK[item.type] && p.id === item.id);

async function setFeatured(items, said) {
  reads++;
  F.items = items; paintFeatured();
  if (F.saving) { F.again = true; return; }
  F.saving = true;
  try {
    do {
      F.again = false;
      F.rev = (await T().api("/tfr-resources/featured", { method: "POST", body: { rev: F.rev, items: F.items.map(p => ({ type: p.pick, id: p.id })) } })).rev;
    } while (F.again);
    F.saving = false;
    if (said) toast(said);
  } catch (e) { F.saving = false; toast(errText(e)); await loadFeatured(); }
}
function toggleFeatured(item) {
  const pick = PICK[item.type];
  if (isPick(item)) return setFeatured(F.items.filter(p => !(p.pick === pick && p.id === item.id)), "Removed from Featured");
  // A new pick leads its own group
  const { id, title, by, date, url, series, year } = item;
  return setFeatured([{ id, pick, title, by, date, url, series, year }, ...F.items], "Added to Featured");
}
function movePick(p, step) {
  const items = [...F.items], group = items.filter(x => x.pick === p.pick), other = group[group.indexOf(p) + step];
  const a = items.indexOf(p), b = items.indexOf(other);
  [items[a], items[b]] = [other, p];
  setFeatured(items);
}

// item.busy is "add" or "remove" while its button works; rows are independent, so several can run at once
async function change(item, action) {
  if (item.busy) return;
  item.busy = action; item.error = ""; item.draw();
  try {
    const r = await T().api(`/tfr-resources/${action}`, { method: "POST", body: { type: item.type, id: item.id } });
    if (action === "remove" && isPick(item)) loadFeatured();
    if (item.gone) { S.items = S.items.filter(i => i !== item); toast("Removed from TFR Resources"); return void ui?.paint(); }
    item.in = r.in; item.why = r.why || "";
    toast(action === "remove" ? "Removed from TFR Resources" : r.tagged === false ? "Added without tags. Claude didn't answer." : "Added to TFR Resources");
  } catch (e) { item.error = errText(e); }
  item.busy = ""; item.draw();
}

const metaOf = i => [i.by, i.series, i.date ? day(i.date) : i.year, i.gone ? "No longer published" : null].filter(Boolean).join(" · ");

function row(item) {
  const el = h("li", { class: "tr-row" });
  item.draw = () => {
    const refocus = el.contains(document.activeElement);
    const act = item.busy ? h("button", { type: "button", class: "btn quiet", disabled: true }, item.busy === "add" ? "Adding" : "Removing")
      : item.type === "books" ? null
      : item.in ? h("div", { class: "tr-state" }, h("span", { class: "tr-in" }, icon("check"), "In TFR"), item.in === "added" ? h("button", { type: "button", class: "tr-undo", "aria-label": `Remove ${item.title} from TFR Resources`, onclick: () => change(item, "remove") }, "Remove") : null)
      : h("button", { type: "button", class: "btn solid", "aria-label": `Add ${item.title} to TFR Resources`, onclick: () => change(item, "add") }, "Add to TFR");
    const on = isPick(item);
    const feature = F.items && !item.busy && !item.gone && (item.in || item.type === "books")
      ? h("button", { type: "button", class: "btn tr-feat", "aria-pressed": String(on), "aria-label": `Feature ${item.title}`, onclick: () => toggleFeatured(item) }, on ? [icon("check"), "Featured"] : "Feature") : null;
    const at = document.activeElement?.classList.contains("tr-feat") ? ".tr-feat" : "button";
    put(el,
      h("div", { class: "tr-what" },
        h("a", { class: "tr-title", href: item.url, target: "_blank", rel: "noopener" }, item.title),
        h("div", { class: "tr-meta" }, metaOf(item)),
        item.why ? h("div", { class: "tr-why" }, item.why) : null,
        item.error ? h("div", { class: "tr-err", role: "alert" }, item.error) : null),
      h("div", { class: "tr-act" }, act, feature));
    if (refocus) el.querySelector(`.tr-act ${at}`)?.focus();
  };
  item.draw();
  return el;
}

function pickRow(p, i, n) {
  const move = (step, label, off) => h("button", { type: "button", class: `tr-move${step < 0 ? " up" : ""}`, "aria-label": `Move ${p.title} ${label}`, "data-k": `${p.id}${step}`, disabled: off, onclick: () => movePick(p, step) }, icon("chev"));
  return h("li", { class: "tr-row" },
    h("div", { class: "tr-what" },
      p.url ? h("a", { class: "tr-title", href: p.url, target: "_blank", rel: "noopener" }, p.title) : h("span", { class: "tr-title" }, p.title),
      h("div", { class: "tr-meta" }, p.gone ? "No longer in TFR" : metaOf(p))),
    h("div", { class: "tr-act tr-pick" }, move(-1, "up", i === 0), move(1, "down", i === n - 1),
      F.items.length > 1 ? h("button", { type: "button", class: "tr-undo", "aria-label": `Remove ${p.title} from Featured`, onclick: () => setFeatured(F.items.filter(x => x !== p), "Removed from Featured") }, "Remove") : null));
}
const noFeatured = () => [h("p", { class: "tr-err", role: "alert" }, `Featured didn't load. ${F.error}`), h("button", { type: "button", class: "btn quiet", onclick: loadFeatured }, "Try again")];
const pickList = () => GROUPS.map(([pick, label]) => {
  const group = F.items.filter(p => p.pick === pick);
  return group.length ? h("section", { class: "tr-group" }, h("h2", {}, label), h("ul", { class: "tr-list" }, group.map((p, i) => pickRow(p, i, group.length)))) : null;
});

function mount(root) {
  let timer = 0;
  const search = h("input", { type: "search", class: "tr-q", placeholder: "Search titles and writers", "aria-label": "Search", value: S.q, autocomplete: "off", spellcheck: "false",
    oninput: e => { clearTimeout(timer); const q = e.target.value.trim(); timer = setTimeout(() => { if (q !== S.q) { S.q = q; load(); } }, 300); } });
  const tabs = TYPES.map(([id, label]) => h("button", { type: "button", class: "chip", onclick: () => { if (S.type !== id) { S.type = id; load(); } } }, label));
  const picks = h("div", { class: "tr-picks" });
  const count = h("div", { class: "tr-count", role: "status" }), list = h("ul", { class: "tr-list" }), foot = h("div", { class: "tr-foot" });
  put(root,
    h("div", { class: "head" }, h("h1", {}, "TFR Resources"), T()?.chip?.() || null),
    h("div", { class: "tr-bar" }, h("div", { class: "tr-tabs", role: "group", "aria-label": "Kind" }, tabs), search),
    h("div", { class: "tr-top" }, count, h("a", { class: "tr-open", href: PAGE_URL, target: "_blank", rel: "noopener" }, "Open TFR Resources")), list, picks, foot);
  let drawn = null;
  ui = {
    paint() {
      tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(TYPES[i][0] === S.type)));
      const feat = S.type === "featured";
      search.hidden = list.hidden = feat; picks.hidden = !feat;
      if (feat) {
        const key = document.activeElement?.dataset?.k;
        put(count, F.items ? `${F.items.length} ${NOUN.featured[F.items.length === 1 ? 0 : 1]}` : "");
        put(picks, F.items ? pickList() : null);
        // A pick that reached the end of its group has no button that way, so focus goes to the other one
        if (key) { const b = picks.querySelector(`[data-k="${key}"]`); (b?.disabled ? b.parentElement.querySelector(".tr-move:not(:disabled)") : b)?.focus(); }
        put(foot, F.error ? noFeatured() : F.items ? null : h("div", { class: "skel", style: "height: 420px" }));
        return;
      }
      put(count, S.items ? `${S.total.toLocaleString("en-US")} ${NOUN[S.type][S.total === 1 ? 0 : 1]}` : "");
      if (S.items !== drawn) { drawn = S.items; put(list, (S.items || []).map(row)); }
      put(foot, F.error ? noFeatured() : null, S.error ? [h("p", { class: "tr-err", role: "alert" }, S.error), h("button", { type: "button", class: "btn quiet", onclick: () => load(S.items ? S.page + 1 : 1) }, "Try again")]
        : S.loading ? h("div", { class: "skel", style: `height: ${S.items ? 64 : 420}px` })
        : S.more ? h("button", { type: "button", class: "btn", onclick: () => load(S.page + 1) }, "Show more") : null);
    },
  };
  ui.paint();
  if (S.type !== "featured" && !S.items && !S.loading) load();
  loadFeatured();
}

function view() {
  const el = h("div", { class: "view tr" });
  let shown = null;
  const paint = () => {
    const st = T().status();
    if (st === shown) return; shown = st;
    if (T().gate(el)) { ui = null; return; }
    mount(el);
  };
  const off = T().onChange(paint);
  paint();
  return { el, update() {}, leave() { off(); ui = null; asked++; Object.assign(S, { items: null, loading: false, error: "" }); } };
}

document.head.append(h("style", { id: "tr-style" }, `
.view.tr { max-width: 900px; gap: 20px }
.tr h1 { font-size: 34px }
.tr .btn { font-weight: 400 }
.tr-bar { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center }
.tr-tabs { display: flex; flex-wrap: wrap; gap: 8px }
.tr-q { width: 100%; font-size: 16px }
.tr-top { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; font-size: 14px; min-height: 1.4em }
.tr-count { color: var(--muted) }
.tr-open { color: inherit; text-decoration: underline; text-underline-offset: 3px }
.tr-list { list-style: none; margin: 0; padding: 0 }
.tr-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 20px; align-items: center; padding: 14px 0; border-top: 1px solid var(--rule) }
.tr-what { display: grid; gap: 3px; min-width: 0 }
.tr-title { font-size: 17px; line-height: 1.35; overflow-wrap: anywhere; color: inherit; text-decoration: none }
.tr-title:hover { text-decoration: underline }
.tr-meta, .tr-why { color: var(--muted); font-size: 14px }
.tr-err { margin: 0; color: var(--alert); font-size: 14px }
.tr-act { display: flex; align-items: center; justify-content: flex-end; gap: 14px; min-width: 124px }
.tr-in { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 15px; white-space: nowrap } .tr-in svg { width: 15px; height: 15px }
.tr-undo { border: 0; background: none; color: inherit; font: inherit; font-size: 14px; text-decoration: underline; text-underline-offset: 3px; padding: 8px 0; cursor: pointer }
.tr-state { display: flex; align-items: center; gap: 14px }
.tr-feat { gap: 6px; min-width: 104px; justify-content: center } .tr-feat svg { width: 15px; height: 15px }
.tr-feat[aria-pressed="true"], .tr-feat[aria-pressed="true"]:is(:hover, :focus-visible) { background: var(--tint); color: var(--ink); border-color: var(--accent) }
.tr-picks, .tr-group { display: grid; gap: 34px } .tr-group { gap: 10px }
.tr-group h2 { font-size: 22px }
.tr-pick { gap: 4px } .tr-pick .tr-undo { margin-left: 10px }
.tr-move { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 3px; background: none; cursor: pointer; color: var(--muted) } .tr-move svg { width: 18px; height: 18px }
.tr-move.up svg { transform: rotate(180deg) } .tr-move:hover { background: var(--tint); color: var(--ink) } .tr-move:disabled { opacity: .25; background: none }
.tr-foot { display: grid; justify-items: center; gap: 12px } .tr-foot .skel { width: 100% }
@media (max-width: 640px) {
  .tr h1 { font-size: 28px }
  .tr-bar { grid-template-columns: minmax(0, 1fr) }
  .tr-row { gap: 12px }
  .tr-act { min-width: 0; flex-direction: column; align-items: flex-end; gap: 2px }
  .tr-pick { flex-direction: row; align-items: center; gap: 0 } .tr-move { height: 44px }
  .tr-undo { min-height: 44px }
}
`));

function boot() {
  if (!window.MOOS?.tools?.register) return void setTimeout(boot, 60);
  M.addView("tfr-resources", "TFR Resources", view, { group: "tools", after: "affiliate-links", icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H19"/><path d="M12 7v6M9 10h6"/>' });
}
boot();
