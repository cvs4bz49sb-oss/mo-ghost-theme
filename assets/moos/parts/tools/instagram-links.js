// MOOS Tools: Instagram Links (2026-12-17). The Instagram feed as a grid. Click a post and give it a link, and it is on
// mereorthodoxy.com/instagram (the link in the bio) with that link. A post without one stays off the page.
// Backend: mo-admin /instagram-links (workers admin/lib/instagram-links.js), through MOOS.tools.api. The feed comes from
// Buffer, which also lists posts made in the Instagram app, some hours late. One it hasn't got yet is added by hand.
const M = window.MOOS;
const { h, put, icon, toast } = M;
const T = () => M.tools;
const PAGE_URL = "https://mereorthodoxy.com/instagram/";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp", IMAGE_MAX = 5 * 1024 * 1024;
const errText = e => String(e && (e.message || e.error) || e || "Something went wrong");

// ---------------------------------------------------------------- times, always Central

const CT = "America/Chicago";
const fmt = opts => { const f = new Intl.DateTimeFormat("en-US", { timeZone: CT, ...opts }); return iso => f.format(new Date(iso)); };
const day = fmt({ month: "short", day: "numeric" }), dayYear = fmt({ month: "short", day: "numeric", year: "numeric" }), clock = fmt({ hour: "numeric", minute: "2-digit" });
const thisYear = iso => dayYear(iso).slice(-4) === dayYear(Date.now()).slice(-4);
const shortDay = iso => (thisYear(iso) ? day : dayYear)(iso);
const fullTime = iso => `${shortDay(iso)}, ${clock(iso)}`;
/** The clock in Central as a datetime-local field holds it, and back. */
const toField = ms => new Date(ms).toLocaleString("sv-SE", { timeZone: CT }).slice(0, 16).replace(" ", "T");
function fromField(v) {
  const want = Date.parse(`${v}:00Z`);
  if (Number.isNaN(want)) return null;
  let t = want;
  for (let i = 0; i < 2; i++) t += want - Date.parse(`${toField(t)}:00Z`); // twice, for a day the clocks change
  return new Date(t).toISOString();
}

// ---------------------------------------------------------------- the feed

const S = { posts: null, entries: new Map(), next: null, behind: false, loading: false, error: "", feedError: "" };
let ui = null, asked = 0;

async function load(more = false) {
  const n = ++asked;
  S.loading = true; S.error = ""; ui?.paint();
  try {
    const r = await T().api(`/instagram-links${more ? `?after=${encodeURIComponent(S.next)}` : ""}`);
    if (n !== asked) return;
    const have = new Set(more ? S.posts.map(p => p.buffer_id) : []);
    S.posts = [...(more ? S.posts : []), ...r.posts.filter(p => !have.has(p.buffer_id))];
    if (!more) { S.entries = new Map(r.entries.map(e => [e.id, e])); S.feedError = r.error || ""; }
    Object.assign(S, { next: r.next, behind: r.behind });
  } catch (e) {
    if (n !== asked) return;
    S.error = errText(e);
  }
  S.loading = false; ui?.paint();
}

/** Every tile: Buffer's posts, then whatever is on the page that Buffer didn't list. */
function tiles() {
  const used = new Set(), out = (S.posts || []).map(post => { const entry = S.entries.get(post.entry) || null; if (entry) used.add(entry.id); return { post, entry, at: post.at }; });
  for (const entry of S.entries.values()) if (!used.has(entry.id)) out.push({ post: null, entry, at: entry.at });
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
const keyOf = t => t.post?.buffer_id || `entry:${t.entry.id}`;

// A picture, whether it is kept by the Review Desk (a file only mo-admin serves) or on the web
const pics = new Map();
function picture(pic) {
  const key = pic.item ? `/review/items/${pic.item}/media/${pic.name}` : pic.url;
  if (!pics.has(key)) {
    const got = pic.item ? T().media(key, { accept: /\.png$/i.test(pic.name) ? "image/png" : "image/jpeg" }).then(b => URL.createObjectURL(b)) : T().image(pic.url);
    got.catch(() => pics.delete(key));
    pics.set(key, got);
  }
  return pics.get(key);
}
function fill(box, pic) {
  if (!pic) return;
  picture(pic).then(src => put(box, h("img", { src, alt: "" }))).catch(() => put(box, h("span", { class: "il-nopic" }, "No picture")));
}
const picOf = t => (t.entry ? { url: t.entry.thumb } : t.post.pic);

function tile(t) {
  const { post, entry } = t;
  const ahead = Date.parse(t.at) > Date.now(), failed = post?.status === "error";
  const state = failed ? ["bad", "Didn't post"] : entry?.held ? ["bad", "Not in Buffer"] : entry ? ["on", "Linked"] : ["off", "No link"];
  const box = h("span", { class: "il-pic" });
  fill(box, picOf(t));
  const name = entry?.title || (post?.caption || "").split("\n")[0].slice(0, 90) || "Post";
  return h("button", { type: "button", class: `il-tile ${state[0]}`, "data-key": keyOf(t), "aria-label": `${name}. ${ahead ? "Scheduled for" : "Posted"} ${fullTime(t.at)}. ${state[1]}`, onclick: () => open(t) },
    h("span", { class: "il-frame" }, box, ahead ? h("span", { class: "il-when" }, fullTime(t.at)) : null),
    h("span", { class: "il-foot" },
      h("span", { class: "il-state" }, state[0] === "on" ? icon("check") : null, state[1]),
      ahead ? null : h("span", { class: "il-day" }, shortDay(t.at))));
}

// ---------------------------------------------------------------- one post

async function upload(file) {
  if (!IMAGE_TYPES.split(",").includes(file.type)) throw new Error("Choose a JPG, PNG or WebP picture.");
  if (file.size > IMAGE_MAX) throw new Error("That picture is over 5 MB.");
  const body = new FormData(); body.append("file", file, file.name);
  const r = await T().api("/images/upload", { method: "POST", body, timeout: 60000 });
  if (!r?.url) throw new Error("The picture didn't upload. Try again.");
  return r.url;
}

/** t is a tile, or null for a post added by hand. */
function open(t) {
  const { post = null, entry = null } = t || {};
  const desk = post?.desk || null, from = entry || desk || {};
  const byHand = !post && !entry?.buffer_id;
  const touched = new Set(entry ? ["title", "kind", "cta"] : []); // what the link's own page no longer fills in
  let image = null, uploading = null, looking = null, looked = from.link || "", busy = false, dirty = false;

  const field = (key, label, value, attrs = {}) => {
    const input = h(attrs.rows ? "textarea" : "input", { type: attrs.rows ? null : "text", id: `il-${key}`, value: value || "", oninput: () => { dirty = true; touched.add(key); say(""); }, ...attrs });
    return { input, row: h("div", { class: "dlg-field" }, h("label", { for: `il-${key}` }, label), input) };
  };
  const link = field("link", "Link", from.link, { inputmode: "url", autocapitalize: "none", autocomplete: "off", spellcheck: "false", placeholder: "https://", maxlength: 2000, onchange: () => lookUp() });
  const title = field("title", "Title", from.title, { maxlength: 200 });
  const kind = field("kind", "Label", from.kind, { maxlength: 60 });
  const cta = field("cta", "Button", from.cta, { maxlength: 40 });
  const alt = field("alt", "Image description", entry ? entry.alt : desk?.alt || post?.alt, { rows: 3, maxlength: 1500 });
  const at = byHand ? field("at", "Posted (Central)", toField(entry ? Date.parse(entry.at) : Date.now()), { type: "datetime-local" }) : null;
  const ig = byHand ? field("ig", "Instagram link (optional)", entry?.ig_url, { inputmode: "url", autocapitalize: "none", autocomplete: "off", spellcheck: "false", maxlength: 300 }) : null;

  const err = h("p", { class: "il-err", role: "alert" });
  const say = text => put(err, text || null);
  const note = h("p", { class: "il-note", role: "status" });

  // The linked page gives the title, label and button, except where they were typed
  function lookUp() {
    const url = link.input.value.trim();
    if (!url || url === looked) return looking;
    looked = url;
    put(note, "Reading the page");
    const mine = looking = T().api(`/instagram-links/page?url=${encodeURIComponent(url)}`).then(r => {
      if (looking !== mine) return;
      link.input.value = looked = r.link;
      for (const [key, f] of [["title", title], ["kind", kind], ["cta", cta]]) if (!touched.has(key) && r[key]) f.input.value = r[key];
      put(note, r.found === false ? "That page wasn't found. Check the link." : null);
    }).catch(e => { if (looking === mine) { looked = ""; put(note, null); say(errText(e)); } });
    return mine;
  }

  const pic = h("div", { class: "il-bigpic" });
  if (t) fill(pic, entry ? { url: entry.thumb } : post.pic);
  const file = h("input", { type: "file", accept: IMAGE_TYPES, hidden: true, "aria-label": "Picture", onchange: () => {
    const f = file.files[0]; file.value = "";
    if (!f) return;
    dirty = true; say("");
    const was = [...pic.childNodes], local = URL.createObjectURL(f);
    put(pic, h("img", { src: local, alt: "" }));
    const mine = uploading = upload(f).then(url => { if (uploading === mine) image = url; }).catch(e => { if (uploading === mine) { uploading = null; put(pic, was); say(errText(e)); } });
  } });

  const saveBtn = h("button", { type: "submit", class: "btn solid" }, "Save");
  const working = on => { busy = on; saveBtn.disabled = on; if (removeBtn) removeBtn.disabled = on; put(saveBtn, on ? "Saving" : "Save"); };
  async function send(path, body, said) {
    const r = await T().api(path, { method: "POST", body, timeout: 60000 });
    S.behind = r.behind;
    toast(r.behind ? "Saved here. The page didn't update." : said);
    return r;
  }
  async function save() {
    if (busy) return;
    say(""); working(true);
    try {
      await lookUp(); await uploading;
      if (err.textContent) return;
      const body = { link: link.input.value, title: title.input.value, kind: kind.input.value, cta: cta.input.value, alt: alt.input.value };
      if (entry) body.id = entry.id;
      if (post) body.buffer_id = post.buffer_id;
      if (image) body.image = image;
      if (byHand) { body.at = fromField(at.input.value); body.ig_url = ig.input.value.trim(); }
      const r = await send("/instagram-links/save", body, "Saved");
      S.entries.set(r.entry.id, r.entry);
      if (post) post.entry = r.entry.id;
      close();
    } catch (e) { say(errText(e)); } finally { working(false); }
  }
  let sure = false;
  const removeBtn = entry ? h("button", { type: "button", class: "btn quiet il-remove", onclick: async () => {
    if (busy) return;
    if (!sure) { sure = true; put(removeBtn, "Remove it?"); return; }
    say(""); working(true);
    try {
      await send("/instagram-links/remove", { id: entry.id }, "Removed from the page");
      S.entries.delete(entry.id);
      if (post) post.entry = null;
      close();
    } catch (e) { say(errText(e)); } finally { working(false); sure = false; put(removeBtn, "Remove from page"); }
  }, onblur: () => { if (sure && !busy) { sure = false; put(removeBtn, "Remove from page"); } } }, "Remove from page") : null;

  const ahead = t && Date.parse(t.at) > Date.now();
  const igUrl = post?.ig_url || entry?.ig_url;
  const close = () => dlg.close();
  const dlg = h("dialog", { class: "moos-dlg il-dlg", "aria-labelledby": "il-h", onclick: e => { if (e.target === dlg && !dirty && !busy) close(); }, oncancel: e => { if (busy) e.preventDefault(); },
    onclose: () => { dlg.remove(); ui?.paint(); ui?.focus(t ? keyOf(t) : null); } },
    h("div", { class: "il-top" },
      h("h2", { id: "il-h" }, !t ? "Add a post" : ahead ? `Scheduled for ${fullTime(t.at)}` : fullTime(t.at)),
      h("button", { type: "button", class: "x", "aria-label": "Close", onclick: () => { if (!busy) close(); } }, icon("x"))),
    h("div", { class: "il-body" },
      h("div", { class: "il-side" }, pic,
        h("button", { type: "button", class: "btn quiet", onclick: () => file.click() }, t ? "Change picture" : "Choose picture"), file,
        post?.caption ? h("p", { class: "il-caption" }, post.caption) : null,
        /^https:\/\/www\.instagram\.com\//.test(igUrl || "") ? h("a", { class: "il-ext", href: igUrl, target: "_blank", rel: "noopener" }, "Open on Instagram") : null),
      h("form", { class: "dlg-form", novalidate: true, onsubmit: e => { e.preventDefault(); save(); } },
        link.row, note, title.row, h("div", { class: "il-pair" }, kind.row, cta.row), alt.row, at?.row || null, ig?.row || null, err,
        h("div", { class: "actions" }, saveBtn, removeBtn))));
  document.body.append(dlg);
  dlg.showModal();
  if (!matchMedia("(pointer: coarse)").matches) link.input.focus(); // on a phone the keyboard would cover the post
}

// ---------------------------------------------------------------- the view

function mount(root) {
  const grid = h("div", { class: "il-grid" }), state = h("div", { class: "il-msgs" }), foot = h("div", { class: "il-more" });
  put(root,
    h("div", { class: "head" }, h("h1", {}, "Instagram Links"), T()?.chip?.() || null),
    h("div", { class: "il-bar" },
      h("button", { type: "button", class: "btn", onclick: () => open(null) }, "Add a post"),
      h("a", { class: "il-ext", href: PAGE_URL, target: "_blank", rel: "noopener" }, "mereorthodoxy.com/instagram")),
    state, grid, foot);
  const line = (text, label, act) => h("div", { class: "il-msg", role: "alert" }, h("span", {}, text), h("button", { type: "button", class: "btn quiet", onclick: act }, label));
  async function publish(e) {
    e.currentTarget.disabled = true;
    try { S.behind = (await T().api("/instagram-links/publish", { method: "POST", body: {}, timeout: 60000 })).behind; toast(S.behind ? "The page still didn't update" : "The page is up to date"); }
    catch (x) { toast(errText(x)); }
    ui?.paint();
  }
  ui = {
    paint() {
      put(state, S.error ? line(S.error, "Try again", () => load()) : S.feedError ? line(S.feedError, "Try again", () => load()) : null,
        S.behind ? line("The page is missing the latest changes.", "Update the page", publish) : null);
      const all = S.posts ? tiles() : null;
      put(grid, all ? all.map(tile) : S.loading ? Array.from({ length: 9 }, () => h("div", { class: "skel il-skel" })) : null);
      put(foot, S.next ? h("button", { type: "button", class: "btn", disabled: S.loading, onclick: () => load(true) }, S.loading ? "Loading" : "Show more") : null);
    },
    focus(key) { if (key) grid.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus(); },
  };
  ui.paint();
  load();
}

function view() {
  const el = h("div", { class: "view il" });
  let shown = null;
  const paint = () => {
    const st = T().status();
    if (st === shown) return; shown = st;
    if (T().gate(el)) { ui = null; return; }
    mount(el);
  };
  const off = T().onChange(paint);
  paint();
  return { el, update() {}, leave() { off(); ui = null; asked++; S.loading = false; } };
}

document.head.append(h("style", { id: "il-style" }, `
.view.il { max-width: 860px; gap: 20px }
.il h1 { font-size: 34px }
.il .btn, .il-dlg .btn { font-weight: 400 }
.il-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px }
.il-ext { color: inherit; font-size: 14px; text-decoration: underline; text-underline-offset: 3px }
.il-msgs { display: grid; gap: 10px } .il-msgs:empty { display: none }
.il-msg { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; color: var(--alert) }
.il-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 10px }
.il-skel { aspect-ratio: 4 / 5 }
.il-tile { display: grid; gap: 8px; align-content: start; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer }
.il-frame { position: relative; display: block }
.il-pic { display: grid; place-items: center; aspect-ratio: 4 / 5; border-radius: 6px; overflow: hidden; background: var(--tint) }
.il-pic img { width: 100%; height: 100%; object-fit: cover; display: block }
.il-tile:hover .il-pic, .il-tile:focus-visible .il-pic { outline: 2px solid var(--accent); outline-offset: 2px }
.il-tile:focus-visible { outline: none }
.il-nopic { color: var(--muted); font-size: 13px }
.il-when { position: absolute; left: 8px; bottom: 8px; max-width: calc(100% - 16px); padding: 4px 9px; border-radius: 4px; background: var(--card); color: var(--ink); font-size: 13px; line-height: 1.3 }
.il-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 10px; font-size: 14px }
.il-state { display: inline-flex; align-items: center; gap: 5px } .il-state svg { width: 14px; height: 14px }
.il-tile.off .il-state { color: var(--accent); font-weight: 600 } .il-tile.bad .il-state { color: var(--alert) }
.il-day { color: var(--muted) }
.il-more { display: flex; justify-content: center } .il-more:empty { display: none }
.moos-dlg.il-dlg { width: min(860px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); padding: 0; overflow: auto }
.il-top { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 26px; border-bottom: 1px solid var(--rule); background: var(--card) } .il-top h2 { margin: 0; font-size: 22px }
.il-body { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 30px; align-items: start; padding: 24px 26px 26px }
.il-side { display: grid; gap: 14px; justify-items: start; min-width: 0 }
.il-bigpic { display: grid; place-items: center; width: 100%; min-height: 160px; border-radius: 6px; overflow: hidden; background: var(--tint) } .il-bigpic img { width: 100%; max-height: 420px; object-fit: contain; display: block }
.il-caption { margin: 0; width: 100%; max-height: 190px; overflow: auto; white-space: pre-line; overflow-wrap: anywhere; font-size: 14px; line-height: 1.5; color: var(--muted) }
.il-dlg label { font-size: 14px; color: var(--muted) } .il-dlg .dlg-field input, .il-dlg textarea { width: 100%; min-width: 0; font-size: 16px } .il-dlg textarea { min-height: 84px }
.il-dlg #il-at { color: var(--ink) }
.il-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px }
/* The note's line is always there: if it opened when the link field is left, Save would move out from under the click */
.il-note { margin: -10px 0 -8px; min-height: 20px; font-size: 14px; line-height: 20px; color: var(--muted) }
.il-err { margin: 0; font-size: 14px; color: var(--alert) } .il-err:empty { display: none }
.il-dlg .actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px }
@media (max-width: 760px) {
  .il h1 { font-size: 28px }
  .il-grid { gap: 14px 6px } .il-foot { font-size: 13px } .il-when { left: 4px; bottom: 4px; max-width: calc(100% - 8px); padding: 3px 6px; font-size: 12px }
  .il-ext { display: inline-flex; align-items: center; min-height: 44px }
  .moos-dlg.il-dlg { width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh; margin: 0; border: 0; border-radius: 0 }
  .il-top { padding: 10px 16px } .il-top h2 { font-size: 19px }
  .il-body { grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px)) }
  .il-side { grid-template-columns: 120px minmax(0, 1fr); align-items: start } .il-bigpic { grid-row: 1 / span 3; min-height: 0; aspect-ratio: 4 / 5 } .il-bigpic img { height: 100% } .il-caption { max-height: 96px }
}
`));

function boot() {
  if (!window.MOOS?.tools?.register) return void setTimeout(boot, 60);
  M.addView("instagram-links", "Instagram Links", view, { group: "tools", after: "tfr-resources", icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="4"/><circle cx="16.8" cy="7.2" r=".6"/>' });
}
boot();
