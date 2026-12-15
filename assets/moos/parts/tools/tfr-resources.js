// MOOS Tools: TFR Resources (2026-12-15). Mere O's articles and episodes, newest first, each with one button that
// puts it on The Faith Received's Resources page (and the TFR pages it is about) without a site deploy.
// Backend: mo-admin /tfr-resources (workers admin/lib/tfr-resources.js), through MOOS.tools.api. The site reads what
// was added in the theme's assets/js/lib/mo-articles.js.
const M = window.MOOS;
const { h, put, icon, toast } = M;
const T = () => M.tools;
const PAGE_URL = "https://mereorthodoxy.com/the-faith-received/resources/";
const TYPES = [["articles", "Articles"], ["podcasts", "Podcasts"]];
const NOUN = { articles: ["article", "articles"], podcasts: ["episode", "episodes"] };
const errText = e => String(e && (e.message || e.error) || e || "Something went wrong");
const day = d => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const S = { type: "articles", q: "", items: null, total: 0, page: 0, more: false, loading: false, error: "" };
let ui = null, asked = 0;

async function load(page = 1) {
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

// item.busy is "add" or "remove" while its button works; rows are independent, so several can run at once
async function change(item, action) {
  if (item.busy) return;
  item.busy = action; item.error = ""; item.draw();
  try {
    const r = await T().api(`/tfr-resources/${action}`, { method: "POST", body: { type: item.type, id: item.id } });
    if (item.gone) { S.items = S.items.filter(i => i !== item); toast("Removed from TFR Resources"); return void ui?.paint(); }
    item.in = r.in; item.why = r.why || "";
    toast(action === "remove" ? "Removed from TFR Resources" : r.tagged === false ? "Added without tags. Claude didn't answer." : "Added to TFR Resources");
  } catch (e) { item.error = errText(e); }
  item.busy = ""; item.draw();
}

function row(item) {
  const el = h("li", { class: "tr-row" });
  item.draw = () => {
    const refocus = el.contains(document.activeElement);
    const act = item.busy ? h("button", { type: "button", class: "btn quiet", disabled: true }, item.busy === "add" ? "Adding" : "Removing")
      : item.in ? [h("span", { class: "tr-in" }, icon("check"), "In TFR"), item.in === "added" ? h("button", { type: "button", class: "tr-undo", "aria-label": `Remove ${item.title} from TFR Resources`, onclick: () => change(item, "remove") }, "Remove") : null]
      : h("button", { type: "button", class: "btn solid", "aria-label": `Add ${item.title} to TFR Resources`, onclick: () => change(item, "add") }, "Add to TFR");
    put(el,
      h("div", { class: "tr-what" },
        h("a", { class: "tr-title", href: item.url, target: "_blank", rel: "noopener" }, item.title),
        h("div", { class: "tr-meta" }, `${item.by} · ${day(item.date)}${item.gone ? " · No longer published" : ""}`),
        item.why ? h("div", { class: "tr-why" }, item.why) : null,
        item.error ? h("div", { class: "tr-err", role: "alert" }, item.error) : null),
      h("div", { class: "tr-act" }, act));
    if (refocus) el.querySelector(".tr-act button")?.focus();
  };
  item.draw();
  return el;
}

function mount(root) {
  let timer = 0;
  const search = h("input", { type: "search", class: "tr-q", placeholder: "Search titles and writers", "aria-label": "Search", value: S.q, autocomplete: "off", spellcheck: "false",
    oninput: e => { clearTimeout(timer); const q = e.target.value.trim(); timer = setTimeout(() => { if (q !== S.q) { S.q = q; load(); } }, 300); } });
  const tabs = TYPES.map(([id, label]) => h("button", { type: "button", class: "chip", onclick: () => { if (S.type !== id) { S.type = id; load(); } } }, label));
  const count = h("div", { class: "tr-count", role: "status" }), list = h("ul", { class: "tr-list" }), foot = h("div", { class: "tr-foot" });
  put(root,
    h("div", { class: "head" }, h("h1", {}, "TFR Resources"), T()?.chip?.() || null),
    h("div", { class: "tr-bar" }, h("div", { class: "tr-tabs", role: "group", "aria-label": "Kind" }, tabs), search),
    h("div", { class: "tr-top" }, count, h("a", { class: "tr-open", href: PAGE_URL, target: "_blank", rel: "noopener" }, "Open TFR Resources")), list, foot);
  let drawn = null;
  ui = {
    paint() {
      tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(TYPES[i][0] === S.type)));
      put(count, S.items ? `${S.total.toLocaleString("en-US")} ${NOUN[S.type][S.total === 1 ? 0 : 1]}` : "");
      if (S.items !== drawn) { drawn = S.items; put(list, (S.items || []).map(row)); }
      put(foot, S.error ? [h("p", { class: "tr-err", role: "alert" }, S.error), h("button", { type: "button", class: "btn quiet", onclick: () => load(S.items ? S.page + 1 : 1) }, "Try again")]
        : S.loading ? h("div", { class: "skel", style: `height: ${S.items ? 64 : 420}px` })
        : S.more ? h("button", { type: "button", class: "btn", onclick: () => load(S.page + 1) }, "Show more") : null);
    },
  };
  ui.paint();
  if (!S.items && !S.loading) load();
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
.tr-tabs { display: flex; gap: 8px }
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
.tr-foot { display: grid; justify-items: center; gap: 12px } .tr-foot .skel { width: 100% }
@media (max-width: 640px) {
  .tr h1 { font-size: 28px }
  .tr-bar { grid-template-columns: minmax(0, 1fr) }
  .tr-row { gap: 12px }
  .tr-act { min-width: 0; flex-direction: column; align-items: flex-end; gap: 2px }
  .tr-undo { min-height: 44px }
}
`));

function boot() {
  if (!window.MOOS?.tools?.register) return void setTimeout(boot, 60);
  M.addView("tfr-resources", "TFR Resources", view, { group: "tools", after: "affiliate-links", icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H19"/><path d="M12 7v6M9 10h6"/>' });
}
boot();
