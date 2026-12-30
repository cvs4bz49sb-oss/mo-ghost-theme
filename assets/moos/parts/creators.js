// MOOS: Creators (2026-12-07). The creator affiliate program: who shares a Mere O link, how many members came through
// it, what they have earned and been paid, and how often Mere O promotes them. Contract: website/moos/CREATORS.md.
// Data: mo-admin /creators (admin/lib/creators.js in mo-workers) through the Tools bridge, kept in page memory only:
//   GET /creators                     { settings, creators, totals }. Each creator carries link, stats, money, tier,
//                                     posts_per_month, next_tier and to_next, all worked out by the server.
//   GET /creators/:id                 { creator, referrals, commissions, payouts }, as are the answers to every write
//                                     on one creator (POST /creators, PUT /creators/:id, payouts, approve)
//   POST /creators, PUT /creators/:id create and edit (the server checks the code against both referral tables)
//   POST /creators/:id/payouts        { method, reference, note, amount_cents }: every owed commission becomes paid under
//                                     one payout. amount_cents is the owed total on screen; when the server's differs it
//                                     answers 409 and the panel reads the creator again before anyone can retry.
//   PUT /creators/settings            tier thresholds and posts per month (integers, tiers ascending)
//   GET /creators/applications?status=new  { applications }. POST .../:id/approve { code, size, payout_method },
//                                     POST .../:id/decline
//                                     the public sign-up at mereorthodoxy.com/creators/
// Tiers count confirmed referrals in the trailing 12 months (stats.confirmed_12m); all-time confirmed is its own column.
// Money arrives as integer cents and shows in dollars. The header totals are the server's. Opening a creator reads it
// again (GET /creators/:id), and every write answers with the creator, so the tier, the stats and the money in the
// panel always come from the server; the list is read again after each write.
// Ghost staff and MOOS admins only. mo-admin refuses /creators to anyone else. A MOOS token on the desktop always belongs to Ghost staff;
// on the web, where delegated admin users also sign in, the view is added only once GET /my-permissions says isStaff or moosAdmin (Admin in MOOS Access).
// It sits in the Sponsors group, so it also needs the Sponsors permission.
// Names, notes and emails are drawn as text (h() appends text nodes). Links open only when http(s), with
// rel="noopener noreferrer". Applications are typed by the public: every field is text only, never markup. A row the
// injection guard flagged carries a Flagged marker and its link stays plain text.
const M = window.MOOS;
const { h, put, icon, toast, fmt, chipset, meter, calm } = M;
const T = () => M.tools;

// ---------------------------------------------------------------- vocabulary
const PLATFORM = { youtube: "YouTube", podcast: "Podcast", substack: "Substack", other: "Other" };
const SIZE = { big: "Big", mid: "Mid", small: "Small" };
const STATUS = { active: ["Active", "var(--cat-8)"], paused: ["Paused", "var(--cat-4)"], ended: ["Ended", "var(--c-subscriber)"] };
const TIER = { gold: ["Gold", "var(--cat-4)"], silver: ["Silver", "var(--cat-ink)"], bronze: ["Bronze", "var(--cat-12)"] };
const TIERS = ["bronze", "silver", "gold"];
const PAYOUT = { ach: "ACH", paypal: "PayPal", check: "Check", none: "None" };
const REF_STATUS = { pending: "Pending", converted: "Converted", confirmed: "Confirmed", void: "Void" };
const COM_STATUS = { pending: "Pending", owed: "Owed", paid: "Paid", void: "Void" };
const CODE_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;
const ROWS_SHOWN = 20;  // a panel list shows this many before "Show all"

// ---------------------------------------------------------------- small helpers
const str = v => v == null ? "" : String(v);
const int = v => { const n = Number(v); return Number.isFinite(n) ? Math.round(n) : 0; };
const cents = v => Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0;
const dollars = c => { c = cents(c); return c % 100 ? "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "$" + (c / 100).toLocaleString("en-US"); };
const day = iso => { const s = str(iso); if (!s) return ""; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T12:00:00" : /T/.test(s) ? s : s.replace(" ", "T") + "Z"); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
const https = u => /^https:\/\/[^\s<>"]+$/i.test(str(u)) ? str(u) : null;
const webLink = u => /^https?:\/\/[^\s<>"]+$/i.test(str(u).trim()) ? str(u).trim() : null;
const shortLink = u => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
const validEmail = e => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
const errText = e => e?.message || "Something went wrong";
const enc = encodeURIComponent;
const slug = s => str(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "");
const linkOf = c => https(c.link) || `https://mereorthodoxy.com/membership/?ref=${enc(c.code)}`;
const noPayee = c => cents(c.money?.owed_cents) > 0 && !str(c.payee_name).trim() && !str(c.payee_email).trim();
const tag = ([label, hue]) => h("span", { class: "badge", style: `--b: ${hue}` }, label);
const tierTag = t => TIER[t] ? tag(TIER[t]) : h("span", { class: "lbl" }, "–");
const stateTag = s => h("span", { class: "cr-state", style: `--c: ${(STATUS[s] || [s, "var(--c-dot)"])[1]}` }, (STATUS[s] || [s])[0]);

// ---------------------------------------------------------------- data
const C = { list: null, err: null, loading: null, at: 0, detail: new Map(), subs: new Set(), apps: null, appsErr: null };
const changed = () => { for (const fn of [...C.subs]) fn(); };
const settingsOf = () => {
  const s = C.list?.settings || {};
  return Object.fromEntries(["tier_bronze", "tier_silver", "tier_gold", "posts_bronze", "posts_silver", "posts_gold"].map(k => [k, int(s[k])]));
};
function clean(c) {
  return { ...c, id: c.id, name: str(c.name), code: str(c.code), stats: { ...(c.stats || {}), confirmed_12m: int(c.stats?.confirmed_12m) }, money: c.money || {}, tier: TIER[c.tier] ? c.tier : "none",
    posts_per_month: int(c.posts_per_month), to_next: c.to_next == null ? null : int(c.to_next), next_tier: TIER[c.next_tier] ? c.next_tier : null };
}
async function load(force) {
  if (C.loading) return C.loading;
  if (!force && C.list && Date.now() - C.at < 20000) return;
  C.loading = (async () => {
    try {
      const r = await T().api("/creators");
      C.list = { settings: r.settings || {}, totals: r.totals || {}, creators: (r.creators || []).filter(c => c && c.id != null).map(clean) };
      C.err = null; C.at = Date.now();
    } catch (e) {
      if (C.list && e.code !== "disconnected") toast(errText(e));
      C.err = e;
    } finally { C.loading = null; changed(); }
  })();
  loadApps();
  return C.loading;
}
async function loadApps() {
  try {
    const r = await T().api("/creators/applications?status=new");
    C.apps = (r.applications || []).filter(a => a && a.id != null && a.status === "new");
    C.appsErr = null;
  } catch (e) { C.appsErr = e; }
  changed();
  M.refresh?.();  // the rail's count beside Creators
}
// { creator, referrals, commissions, payouts }: the answer to GET /creators/:id and to every write on one creator
function keep(d) {
  const c = clean(d.creator);
  C.detail.set(String(c.id), { creator: c, referrals: d.referrals || [], commissions: d.commissions || [], payouts: d.payouts || [] });
  return c;
}
async function loadOne(id) {
  try { keep(await T().api(`/creators/${enc(id)}`)); }
  catch (e) { C.detail.set(String(id), { ...C.detail.get(String(id)), err: e }); }
  changed();
}
const byId = id => C.list?.creators.find(c => String(c.id) === String(id)) || null;

// Header totals: the server's, plus what is owed to creators with no payee
function totals() {
  const t = C.list.totals;
  return { creators: int(t.creators), confirmed: int(t.confirmed), active: int(t.active_est), owed: cents(t.owed_cents), paid: cents(t.paid_cents), posts: int(t.posts_per_month),
    unpaid: C.list.creators.filter(noPayee).reduce((n, c) => n + cents(c.money.owed_cents), 0) };
}

// ---------------------------------------------------------------- the form: every field of a creator
const box = (label, control, cls) => h("label", { class: "cr-field" + (cls ? " " + cls : "") }, h("span", { class: "lbl" }, label), control);
const textIn = (v, type = "text", extra = {}) => h("input", { type, value: str(v), autocomplete: "off", ...extra });
function pickIn(options, value, attrs = {}) {
  const sel = h("select", attrs, Object.entries(options).map(([k, l]) => h("option", { value: k }, l)));
  sel.value = value ?? "";
  return sel;
}
const FIELDS = ["name", "code", "platform", "size", "audience", "url", "contact_name", "contact_email", "payee_name", "payee_email", "payout_method", "w9", "status", "agreement_start", "agreement_end", "notes"];
function form(c, onInput) {
  const v = c || {};
  const f = {
    name: textIn(v.name), code: textIn(v.code, "text", { spellcheck: "false", autocapitalize: "off", maxlength: "32" }),
    platform: pickIn(PLATFORM, v.platform || "youtube"), size: pickIn(SIZE, v.size || "mid"),
    audience: textIn(v.audience ?? "", "number", { min: "0", step: "1", inputmode: "numeric" }),
    url: textIn(v.url, "url", { placeholder: "https://", spellcheck: "false" }),
    contact_name: textIn(v.contact_name), contact_email: textIn(v.contact_email, "email", { spellcheck: "false" }),
    payee_name: textIn(v.payee_name), payee_email: textIn(v.payee_email, "email", { spellcheck: "false" }),
    payout_method: pickIn(PAYOUT, v.payout_method || "none"), status: pickIn(Object.fromEntries(Object.entries(STATUS).map(([k, [l]]) => [k, l])), v.status || "active"),
    w9: h("input", { type: "checkbox", checked: Number(v.w9) === 1 || v.w9 === true }),
    agreement_start: textIn(v.agreement_start ? str(v.agreement_start).slice(0, 10) : "", "date"), agreement_end: textIn(v.agreement_end ? str(v.agreement_end).slice(0, 10) : "", "date"),
    notes: h("textarea", { rows: 3 }),
  };
  f.notes.value = str(v.notes);
  // A new creator's code follows the name until someone types a code of their own
  let ownCode = !!v.code;
  f.code.addEventListener("input", () => { ownCode = true; });
  f.name.addEventListener("input", () => { if (!ownCode) f.code.value = slug(f.name.value); });
  const nameBox = box("Name", f.name), codeBox = box("Code", f.code), urlBox = box("Link to their work", f.url);
  const mailBoxes = { contact_email: box("Contact email", f.contact_email), payee_email: box("Payee email", f.payee_email) };
  const el = h("div", { class: "cr-fields", oninput: onInput, onchange: onInput },
    h("div", { class: "cr-two" }, nameBox, codeBox),
    h("div", { class: "cr-three" }, box("Platform", f.platform), box("Size", f.size), box("Audience", f.audience)),
    urlBox,
    h("div", { class: "cr-two" }, box("Contact", f.contact_name), mailBoxes.contact_email),
    h("div", { class: "cr-two" }, box("Payee", f.payee_name), mailBoxes.payee_email),
    h("div", { class: "cr-two" }, box("Payout method", f.payout_method), h("div", { class: "cr-field cr-w9" }, h("label", { class: "toggle" }, f.w9, "W-9 on file"))),
    h("div", { class: "cr-three" }, box("Status", f.status), box("Agreement starts", f.agreement_start), box("Agreement ends", f.agreement_end)),
    box("Notes", f.notes));
  const read = () => {
    const a = f.audience.value.trim();
    return {
      name: f.name.value.trim(), code: f.code.value.trim().toLowerCase(), platform: f.platform.value, size: f.size.value,
      audience: a === "" ? null : Math.max(0, Math.round(Number(a))) || 0, url: f.url.value.trim() || null,
      contact_name: f.contact_name.value.trim() || null, contact_email: f.contact_email.value.trim() || null,
      payee_name: f.payee_name.value.trim() || null, payee_email: f.payee_email.value.trim() || null,
      payout_method: f.payout_method.value, w9: f.w9.checked ? 1 : 0, status: f.status.value,
      agreement_start: f.agreement_start.value || null, agreement_end: f.agreement_end.value || null, notes: f.notes.value.trim() || null,
    };
  };
  // Marks what is wrong and focuses the first; returns the values when all is well
  const check = () => {
    const x = read(), bad = [];
    const mark = (boxEl, on) => { boxEl.classList.toggle("bad", on); if (on) bad.push(boxEl); };
    mark(nameBox, !x.name);
    mark(codeBox, !CODE_RE.test(x.code));
    mark(urlBox, !!x.url && !webLink(x.url));
    for (const k of ["contact_email", "payee_email"]) mark(mailBoxes[k], !!x[k] && !validEmail(x[k]));
    if (x.agreement_start && x.agreement_end && x.agreement_end < x.agreement_start) bad.push(f.agreement_end.closest(".cr-field"));
    if (bad.length) { bad[0].querySelector("input, select")?.focus(); toast(!x.name ? "Add a name" : !CODE_RE.test(x.code) ? "Codes use a to z, 0 to 9 and dashes (2 to 32)" : "Check the marked fields"); return null; }
    return x;
  };
  return { el, read, check, focus: () => f.name.focus() };
}
// The fields that differ from the creator as the server has it
function diff(c, v) {
  const out = {};
  for (const k of FIELDS) {
    let a = c[k] ?? null;
    if (k === "w9") a = Number(a) === 1 || a === true ? 1 : 0;
    else if (k === "audience") a = a == null || a === "" ? null : Number(a);
    else if (k === "agreement_start" || k === "agreement_end") a = a ? str(a).slice(0, 10) : null;
    else if (k === "payout_method") a = a || "none";
    else if (a === "") a = null;
    if (a !== v[k]) out[k] = v[k];
  }
  return out;
}

// ---------------------------------------------------------------- the panel: one creator, or a new one
function drawer() {
  const scrim = h("div", { class: "cr-scrim", onclick: () => close() });
  const el = h("aside", { class: "cr-drawer", role: "dialog", "aria-modal": "true", "aria-label": "Creator", tabindex: "-1" });
  let id = null, fresh = false, opener = null, shown = false, busy = false, payOpen = false, f = null, fFor = null, pay = null, more = new Set();
  let sync = () => {};  // the Save button's check for the details on screen (the form outlives a repaint, the button doesn't)

  function show(from) {
    opener = from || document.activeElement;
    shown = true;
    if (!el.isConnected) document.body.append(scrim, el);
    paint();
    requestAnimationFrame(() => { scrim.classList.add("on"); el.classList.add("on"); el.focus({ preventScroll: true }); });
  }
  function open(cid, from) {
    id = String(cid); fresh = false; busy = false; payOpen = false; f = null; pay = null; more = new Set();
    const old = C.detail.get(id);
    if (old) C.detail.set(id, { ...old, creator: null });  // an earlier read is stale: Mark paid waits for this one
    show(from); loadOne(id);
  }
  function openNew(from) { id = null; fresh = true; busy = false; f = form(null, () => {}); fFor = "new"; show(from); setTimeout(() => f.focus(), calm ? 0 : 120); }
  function close() {
    if (!shown) return;
    shown = false;
    el.classList.remove("on"); scrim.classList.remove("on");
    setTimeout(() => { if (!el.classList.contains("on")) { el.remove(); scrim.remove(); } }, calm ? 0 : 340);
    id = null; fresh = false; f = null; pay = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
  const closeBtn = () => h("button", { type: "button", class: "x cr-x", "aria-label": "Close", onclick: () => close() }, icon("x"));

  async function create() {
    const v = f.check();
    if (!v) return;
    busy = true; paint();
    try {
      const made = keep(await T().api("/creators", { method: "POST", body: v }));
      toast(`${v.name} added`);
      await load(true);
      busy = false;
      open(made.id);
    } catch (e) { busy = false; paint(); toast(errText(e)); }
  }
  async function saveEdits(c) {
    const v = f.check();
    if (!v) return;
    const changes = diff(c, v);
    if (!Object.keys(changes).length) return;
    busy = true; paint();
    try {
      keep(await T().api(`/creators/${enc(c.id)}`, { method: "PUT", body: changes }));
      toast("Saved");
      f = null;
      await load(true);
    } catch (e) { toast(errText(e)); }
    busy = false; paint();
  }
  async function payOut(c) {
    const owed = cents(c.money.owed_cents);
    const body = { method: pay.method.value, reference: pay.ref.value.trim(), note: pay.note.value.trim(), amount_cents: owed };
    if (!body.reference) { pay.ref.closest(".cr-field").classList.add("bad"); pay.ref.focus(); return; }
    busy = true; paint();
    try {
      keep(await T().api(`/creators/${enc(c.id)}/payouts`, { method: "POST", body }));
      toast(`${dollars(owed)} marked paid`);
      payOpen = false; pay = null;
      await load(true);
    } catch (e) {
      toast(errText(e));
      // 409: the owed total changed on the server. Read both again so the button names the new amount.
      if (e.code === "conflict") await Promise.all([load(true), loadOne(c.id)]);
    }
    busy = false; paint();
  }

  // A list in the panel: the first rows, then all of them on request (no box that scrolls inside the panel)
  function rows(key, list, cols, row, none) {
    if (!list.length) return h("p", { class: "lbl" }, none);
    const cut = more.has(key) ? list : list.slice(0, ROWS_SHOWN);
    return h("div", { class: "cr-mini cr-" + key },
      h("div", { class: "trow th" }, cols.map(x => h("span", {}, x))),
      cut.map(x => { const r = row(x); [...r.children].forEach((cell, i) => { cell.dataset.l = cols[i]; }); return r; }),
      list.length > cut.length ? h("button", { type: "button", class: "btn quiet cr-more", onclick: () => { more.add(key); paint(); } }, `Show all ${fmt(list.length)}`) : null);
  }
  const newest = k => (a, b) => str(b[k]).localeCompare(str(a[k]));

  function payBox(c) {
    const owed = cents(c.money.owed_cents);
    if (!owed || !C.detail.get(id)?.creator) return null;  // only once the panel has read the creator itself
    if (!payOpen) return h("div", { class: "cr-decide" }, h("button", { type: "button", class: "btn solid", onclick: () => { payOpen = true; paint(); pay?.ref.focus(); } }, "Mark owed as paid"));
    if (!pay) {
      const method = pickIn({ ach: "ACH", paypal: "PayPal", check: "Check" }, PAYOUT[c.payout_method] && c.payout_method !== "none" ? c.payout_method : "ach", { "aria-label": "Method" });
      const ref = textIn("", "text", { oninput: e => e.target.closest(".cr-field").classList.remove("bad") });
      pay = { method, ref, note: h("textarea", { rows: 2 }) };
    }
    return h("form", { class: "cr-pay", novalidate: true, onsubmit: e => { e.preventDefault(); payOut(c); } },
      h("div", { class: "cr-two" }, box("Method", pay.method), box("Reference", pay.ref)),
      box("Note", pay.note),
      h("div", { class: "cr-decide" },
        h("button", { type: "submit", class: "btn solid", disabled: busy }, busy ? "Saving" : `Mark ${dollars(owed)} paid`),
        h("button", { type: "button", class: "btn quiet", onclick: () => { payOpen = false; pay = null; paint(); } }, "Cancel")));
  }

  function paint() {
    if (!shown) return;
    if (fresh) {
      return put(el, closeBtn(), h("div", { class: "cr-dhead" }, h("h2", {}, "New creator")),
        h("form", { class: "cr-newform", novalidate: true, onsubmit: e => { e.preventDefault(); create(); } }, f.el,
          h("div", { class: "cr-decide" }, h("button", { type: "submit", class: "btn solid", disabled: busy }, busy ? "Adding" : "Add creator"),
            h("button", { type: "button", class: "btn quiet", onclick: () => close() }, "Cancel"))));
    }
    const d = C.detail.get(id), c = d?.creator || byId(id);
    if (!c) { if (C.list && !C.loading && d) close(); return; }
    if (!f || fFor !== id) { f = form(c, () => sync()); fFor = id; }
    const save = h("button", { type: "button", class: "btn solid", disabled: true, onclick: () => saveEdits(c) }, busy ? "Saving" : "Save changes");
    sync = () => { save.disabled = busy || !Object.keys(diff(c, f.read())).length; };
    sync();
    const link = linkOf(c), m = c.money, st = c.stats;
    const site = webLink(c.url);
    put(el, closeBtn(),
      h("div", { class: "cr-dhead" }, h("h2", {}, c.name || c.code),
        h("div", { class: "cr-dmeta" }, tierTag(c.tier), stateTag(c.status), PLATFORM[c.platform] ? h("span", {}, PLATFORM[c.platform]) : null,
          SIZE[c.size] ? h("span", {}, SIZE[c.size]) : null, c.audience != null && c.audience !== "" ? h("span", {}, `${fmt(c.audience)} audience`) : null,
          site ? h("a", { class: "cr-site", href: site, target: "_blank", rel: "noopener noreferrer" }, icon("out"), shortLink(site)) : null)),
      noPayee(c) ? h("p", { class: "cr-alert" }, `No payee. ${dollars(m.owed_cents)} owed.`) : null,
      h("section", { class: "cr-sec" }, h("h3", {}, "Link"),
        h("div", { class: "cr-link" }, h("code", {}, link), h("button", { type: "button", class: "btn quiet", onclick: () => M.copy(link) }, icon("copy"), "Copy link"))),
      h("section", { class: "cr-sec" }, h("h3", {}, "Money"),
        h("div", { class: "cr-sums" },
          [["Pending", m.pending_cents], ["Owed", m.owed_cents], ["Paid", m.paid_cents]].map(([l, v]) => h("div", {}, h("span", { class: "cr-sum" }, dollars(v)), h("span", { class: "lbl" }, l)))),
        payBox(c)),
      h("section", { class: "cr-sec" }, h("h3", {}, "Referrals"),
        h("div", { class: "cr-sums" },
          [["Last 12 months", st.confirmed_12m], ["Confirmed", st.confirmed], ["Pending", st.pending], ["Converted", st.converted], ["Active (est.)", st.active_est], ["Void", st.void]].map(([l, v]) => h("div", {}, h("span", { class: "cr-sum" }, fmt(int(v))), h("span", { class: "lbl" }, l)))),
        c.next_tier ? h("div", { class: "cr-nextline" }, meter(progress(c), true), h("span", { class: "lbl" }, `${fmt(c.to_next)} to ${TIER[c.next_tier][0]}`)) : null,
        !d ? h("div", { class: "skel cr-skel" }) : d.err ? h("p", { class: "lbl" }, errText(d.err))
          : rows("refs", [...d.referrals].sort(newest("created_at")), ["Email", "Status", "Signed up", "Confirmed"],
            r => h("div", { class: "trow" }, h("span", { class: "cr-email" }, str(r.referred_email)),
              h("span", { title: r.status === "void" ? str(r.note) : "" }, REF_STATUS[r.status] || str(r.status)), h("span", {}, day(r.created_at)), h("span", {}, day(r.confirmed_at))), "None yet")),
      h("section", { class: "cr-sec" }, h("h3", {}, "Commissions"),
        !d ? h("div", { class: "skel cr-skel" }) : d.err ? null
          : rows("coms", [...d.commissions].sort(newest("created_at")), ["Date", "Kind", "Amount", "Status"],
            x => h("div", { class: "trow" }, h("span", {}, day(x.created_at)), h("span", {}, x.kind === "signup" ? "Signup" : x.kind === "renewal" ? "Renewal" : str(x.kind)),
              h("span", {}, dollars(x.amount_cents)), h("span", { title: x.paid_at ? `Paid ${day(x.paid_at)}` : str(x.note) }, COM_STATUS[x.status] || str(x.status))), "None yet")),
      h("section", { class: "cr-sec" }, h("h3", {}, "Payouts"),
        !d ? h("div", { class: "skel cr-skel" }) : d.err ? null
          : rows("pays", [...d.payouts].sort(newest("paid_at")), ["Paid", "Amount", "Method", "Reference"],
            p => h("div", { class: "trow" }, h("span", { title: p.paid_by ? `By ${p.paid_by}` : "" }, day(p.paid_at)), h("span", { title: p.commission_count ? `${fmt(p.commission_count)} commissions` : "" }, dollars(p.amount_cents)),
              h("span", {}, PAYOUT[p.method] || str(p.method)), h("span", { class: "cr-email", title: str(p.note) }, str(p.reference))), "None yet")),
      h("section", { class: "cr-sec" }, h("h3", {}, "Details"), f.el, h("div", { class: "cr-decide" }, save)));
  }
  const onKey = e => { if (e.key === "Escape" && shown) { e.preventDefault(); close(); } };
  addEventListener("keydown", onKey);
  return { open, openNew, close, paint, leave() { close(); removeEventListener("keydown", onKey); el.remove(); scrim.remove(); } };
}

// How far a creator is from their tier's threshold to the next one (confirmed in the last 12 months)
function progress(c) {
  if (!c.next_tier) return 1;
  const s = settingsOf(), confirmed = int(c.stats.confirmed_12m);
  const at = TIERS.indexOf(c.next_tier), from = at > 0 ? s["tier_" + TIERS[at - 1]] : 0, to = s["tier_" + c.next_tier] || confirmed + int(c.to_next);
  return to > from ? Math.max(0, Math.min(1, (confirmed - from) / (to - from))) : 0;
}

// ---------------------------------------------------------------- the view
const CF = { tab: "roster", platform: "", size: "", tier: "", status: "", q: "" };
const A = { open: null, asking: null, form: null, busy: false };  // the application being approved or declined
const many = (n, one, more = one + "s") => `${fmt(n)} ${n === 1 ? one : more}`;
const tile = (label, value, sub, i) => h("div", { class: "tile rise", style: `--i:${i}` }, h("span", { class: "big md" }, value), h("span", { class: "lbl" }, label), sub ? h("span", { class: "lbl cr-tsub" }, sub) : null);
const failed = (msg, retry) => h("div", { class: "card empty" }, h("h2", {}, "This didn't load"), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));

function view() {
  const el = h("div", { class: "view cr" }), dr = drawer();
  const appsN = () => C.apps?.length || 0;
  const head = () => h("div", { class: "head rise" }, h("h1", {}, "Creators"),
    h("div", { class: "actions" }, T().chip(),
      appsN() ? h("button", { type: "button", class: "btn quiet cr-appsbtn", onclick: () => { CF.tab = "applications"; paint(); } }, h("span", { class: "cr-dot", "aria-hidden": "true" }), many(appsN(), "new application")) : null,
      h("button", { type: "button", class: "btn quiet", onclick: () => load(true) }, "Refresh"),
      h("button", { type: "button", class: "btn solid", onclick: e => dr.openNew(e.currentTarget) }, "Add creator")));

  function roster() {
    const list = C.list.creators;
    const pickSel = (key, all, options) => {
      const sel = h("select", { "aria-label": all, onchange: e => { CF[key] = e.target.value; paintTable(); } }, h("option", { value: "" }, all), Object.entries(options).map(([k, l]) => h("option", { value: k }, l)));
      sel.value = CF[key];
      return sel;
    };
    const q = h("input", { type: "search", placeholder: "Search creators", "aria-label": "Search creators", value: CF.q, oninput: e => { CF.q = e.target.value.trim().toLowerCase(); paintTable(); } });
    const tableBox = h("div");
    const cols = ["Name", "Platform", "Size", "Tier", "Last 12 months", "To next tier", "Confirmed", "Active", "Owed", "Status"];
    function paintTable() {
      const shown = list.filter(c => (!CF.platform || c.platform === CF.platform) && (!CF.size || c.size === CF.size) && (!CF.tier || c.tier === CF.tier) && (!CF.status || c.status === CF.status)
        && (!CF.q || [c.name, c.code, c.contact_name, c.payee_name].some(t => str(t).toLowerCase().includes(CF.q))))
        .sort((a, b) => b.stats.confirmed_12m - a.stats.confirmed_12m || int(b.stats.confirmed) - int(a.stats.confirmed) || a.name.localeCompare(b.name));
      if (!shown.length) return put(tableBox, h("p", { class: "lbl cr-none" }, "No creators match."));
      put(tableBox, h("div", { class: "cr-t" }, h("div", { class: "trow th" }, cols.map(x => h("span", {}, x))),
        shown.map(c => {
          const r = h("div", { class: "trow cr-row", "data-id": c.id, onclick: e => { if (!e.target.closest("a")) dr.open(c.id, r.querySelector("button")); } },
            h("span", { class: "cr-name" }, h("button", { type: "button", class: "plain" }, c.name || c.code), noPayee(c) ? h("span", { class: "cr-flag" }, "No payee") : null),
            h("span", {}, PLATFORM[c.platform] || str(c.platform)), h("span", {}, SIZE[c.size] || str(c.size)), h("span", {}, tierTag(c.tier)),
            h("span", {}, fmt(c.stats.confirmed_12m)),
            h("span", { class: "cr-prog" }, c.next_tier ? [meter(progress(c), true), h("span", { class: "cr-to", "data-t": ` to ${TIER[c.next_tier][0]}` }, fmt(c.to_next))] : meter(1, true)),
            h("span", {}, fmt(int(c.stats.confirmed))), h("span", {}, fmt(int(c.stats.active_est))), h("span", {}, dollars(c.money.owed_cents)), h("span", {}, stateTag(c.status)));
          [...r.children].forEach((cell, i) => { cell.dataset.l = cols[i]; });
          return r;
        })));
    }
    paintTable();
    return h("section", { class: "card rise cr-tcard", style: "--i:6" },
      list.length ? [h("div", { class: "cr-bar" }, pickSel("platform", "All platforms", PLATFORM), pickSel("size", "All sizes", SIZE),
        pickSel("tier", "All tiers", { ...Object.fromEntries(TIERS.map(t => [t, TIER[t][0]])), none: "No tier" }),
        pickSel("status", "All statuses", Object.fromEntries(Object.entries(STATUS).map(([k, [l]]) => [k, l]))), q), tableBox]
        : h("div", { class: "empty" }, h("h2", {}, "No creators yet"), h("button", { type: "button", class: "btn solid", onclick: e => dr.openNew(e.currentTarget) }, "Add creator")));
  }

  function promotion() {
    const active = C.list.creators.filter(c => c.status === "active"), s = settingsOf();
    return [...TIERS].reverse().map((t, i) => {
      const mine = active.filter(c => c.tier === t).sort((a, b) => b.stats.confirmed_12m - a.stats.confirmed_12m || a.name.localeCompare(b.name));
      const per = s["posts_" + t];
      return h("section", { class: "card rise cr-promo", style: `--i:${6 + i}` },
        h("div", { class: "card-head" }, h("h2", {}, tierTag(t), h("span", { class: "cr-promo-n" }, `${fmt(per)} ${per === 1 ? "post" : "posts"} a month each`)),
          mine.length ? h("span", { class: "lbl" }, `${fmt(mine.reduce((n, c) => n + c.posts_per_month, 0))} posts a month`) : null),
        mine.length ? h("ul", { class: "cr-plist" }, mine.map(c => h("li", {},
          h("button", { type: "button", class: "plain cr-pname", onclick: e => dr.open(c.id, e.currentTarget) }, c.name || c.code),
          h("span", { class: "lbl" }, [PLATFORM[c.platform], c.audience ? `${fmt(c.audience)} audience` : ""].filter(Boolean).join(" · ")),
          webLink(c.url) ? h("a", { class: "cr-site", href: webLink(c.url), target: "_blank", rel: "noopener noreferrer" }, icon("out"), "Their work") : h("span"),
          h("span", { class: "cr-pposts" }, `${fmt(c.posts_per_month)} a month`)))) : h("p", { class: "lbl" }, "None yet"));
    });
  }

  async function approve(a) {
    const f = A.form, code = f.code.value.trim().toLowerCase(), size = f.size.value;
    f.codeBox.classList.toggle("bad", !CODE_RE.test(code)); f.sizeBox.classList.toggle("bad", !SIZE[size]);
    if (!CODE_RE.test(code)) { f.code.focus(); return toast("Codes use a to z, 0 to 9 and dashes (2 to 32)"); }
    if (!SIZE[size]) { f.size.focus(); return toast("Pick a size"); }
    A.busy = true; paint();
    try {
      const made = keep(await T().api(`/creators/applications/${enc(a.id)}/approve`, { method: "POST", body: { code, size, payout_method: f.payout.value } }));
      toast(`${str(a.creator_name) || "Creator"} added`);
      A.open = null; A.form = null; A.busy = false;
      await load(true);
      dr.open(made.id);
    } catch (e) { A.busy = false; paint(); toast(errText(e)); }
  }
  async function decline(a) {
    A.busy = true; paint();
    try {
      await T().api(`/creators/applications/${enc(a.id)}/decline`, { method: "POST" });
      toast("Declined");
      C.apps = C.apps.filter(x => x !== a);
      A.asking = null;
      loadApps();
    } catch (e) { toast(errText(e)); }
    A.busy = false; paint();
  }
  function appActions(a) {
    if (A.open === a.id) {
      if (!A.form || A.form.for !== a.id) {
        const code = textIn(slug(a.creator_name), "text", { spellcheck: "false", autocapitalize: "off", maxlength: "32" });
        const size = pickIn({ "": "Pick a size", ...SIZE }, "");
        A.form = { for: a.id, code, size, payout: pickIn(PAYOUT, "none"), codeBox: box("Code", code), sizeBox: box("Size", size) };
      }
      const f = A.form;
      return h("form", { class: "cr-approve", novalidate: true, onsubmit: e => { e.preventDefault(); approve(a); } },
        h("div", { class: "cr-three" }, f.codeBox, f.sizeBox, box("Payout method", f.payout)),
        h("div", { class: "cr-decide" }, h("button", { type: "submit", class: "btn solid", disabled: A.busy }, A.busy ? "Adding" : "Approve"),
          h("button", { type: "button", class: "btn quiet", onclick: () => { A.open = null; A.form = null; paint(); } }, "Cancel")));
    }
    if (A.asking === a.id) return h("div", { class: "cr-decide" }, h("span", {}, "Decline this application?"),
      h("button", { type: "button", class: "btn cr-danger", disabled: A.busy, onclick: () => decline(a) }, "Decline"),
      h("button", { type: "button", class: "btn quiet", onclick: () => { A.asking = null; paint(); } }, "Keep"));
    return h("div", { class: "cr-decide" },
      h("button", { type: "button", class: "btn solid", onclick: () => { A.open = a.id; A.asking = null; paint(); A.form?.code.focus(); } }, "Approve"),
      h("button", { type: "button", class: "btn quiet", onclick: () => { A.asking = a.id; A.open = null; paint(); } }, "Decline"));
  }
  // Every field here was typed by the public: text nodes only, and a link only when it is http(s)
  function applications() {
    if (!C.apps) return C.appsErr ? failed(errText(C.appsErr), () => loadApps()) : h("div", { class: "skel", style: "height: 220px" });
    if (!C.apps.length) return h("section", { class: "card empty rise", style: "--i:6" }, h("h2", {}, "No new applications"));
    const list = [...C.apps].sort((a, b) => str(b.created_at).localeCompare(str(a.created_at)));
    return h("section", { class: "card rise cr-apps", style: "--i:6" }, list.map(a => {
      const flagged = Number(a.flagged) === 1 || a.flagged === true;
      const who = [a.first_name, a.last_name].map(x => str(x).trim()).filter(Boolean).join(" "), link = flagged ? null : webLink(a.url);
      return h("article", { class: "cr-app" + (flagged ? " flagged" : ""), "data-id": a.id },
        h("div", { class: "cr-app-top" },
          h("div", { class: "cr-app-who" }, h("h3", {}, str(a.creator_name) || "No name"), h("span", { class: "lbl" }, [who, str(a.email)].filter(Boolean).join(" · "))),
          flagged ? h("span", { class: "cr-flagged" }, "Flagged") : null,
          h("span", { class: "lbl cr-app-day" }, day(a.created_at))),
        M.facts([["Platform", PLATFORM[a.platform] || str(a.platform)],
          ["Link", link ? h("a", { class: "cr-applink", href: link, target: "_blank", rel: "noopener noreferrer" }, link) : str(a.url)],
          ["Audience", a.audience != null && a.audience !== "" ? fmt(a.audience) : ""], ["Note", str(a.note)]]),
        appActions(a));
    }));
  }

  function settings() {
    const s = settingsOf();
    const ins = {};
    for (const t of TIERS) {
      ins["tier_" + t] = h("input", { type: "number", min: "1", step: "1", inputmode: "numeric", value: String(s["tier_" + t]), "aria-label": `${TIER[t][0]} confirmed referrals` });
      ins["posts_" + t] = h("input", { type: "number", min: "0", step: "1", inputmode: "numeric", value: String(s["posts_" + t]), "aria-label": `${TIER[t][0]} posts a month` });
    }
    const save = h("button", { type: "submit", class: "btn solid", disabled: true }, "Save settings");
    const read = () => Object.fromEntries(Object.entries(ins).map(([k, x]) => [k, x.value.trim() === "" ? NaN : Number(x.value)]));
    const sync = () => { const v = read(); save.disabled = Object.keys(v).every(k => v[k] === s[k]); };
    const submit = async () => {
      const v = read();
      const bad = Object.entries(v).find(([k, n]) => !Number.isInteger(n) || n < (k.startsWith("tier_") ? 1 : 0));
      if (bad) { ins[bad[0]].focus(); return toast("Use whole numbers"); }
      if (!(v.tier_bronze < v.tier_silver && v.tier_silver < v.tier_gold)) { ins.tier_silver.focus(); return toast("Bronze, Silver and Gold must go up"); }
      save.disabled = true; save.textContent = "Saving";
      try { await T().api("/creators/settings", { method: "PUT", body: v }); toast("Settings saved"); await load(true); }
      catch (e) { toast(errText(e)); save.textContent = "Save settings"; sync(); }
    };
    return h("section", { class: "card rise cr-set", style: "--i:6" },
      h("h2", {}, "Tiers"),
      h("form", { novalidate: true, oninput: sync, onsubmit: e => { e.preventDefault(); submit(); } },
        h("div", { class: "cr-setgrid" }, h("span"), h("span", { class: "lbl" }, "Confirmed in 12 months"), h("span", { class: "lbl" }, "Posts a month"),
          TIERS.map(t => [h("span", {}, tierTag(t)), ins["tier_" + t], ins["posts_" + t]])),
        h("div", { class: "cr-decide" }, save)));
  }

  function paint() {
    if (T().gate(el)) return;
    if (!C.list) {
      if (C.err && !C.loading) return put(el, head(), failed(errText(C.err), () => load(true)));
      return put(el, head(), h("div", { class: "tiles" }, Array.from({ length: 6 }, () => h("div", { class: "skel cr-skel-tile" }))), h("div", { class: "skel", style: "height: 420px" }));
    }
    const t = totals();
    const tabs = h("div", { class: "cr-tabs rise", style: "--i:5" }, chipset([["roster", "Roster"], ["applications", appsN() ? ["Applications", h("b", {}, fmt(appsN()))] : "Applications"], ["promotion", "Promotion"], ["settings", "Settings"]], CF.tab, v => { CF.tab = v; paint(); }));
    put(el, head(),
      h("div", { class: "tiles" },
        tile("Creators", fmt(t.creators), null, 0), tile("Confirmed referrals", fmt(t.confirmed), null, 1), tile("Active members (est.)", fmt(t.active), null, 2),
        tile("Owed", dollars(t.owed), t.unpaid ? `${dollars(t.unpaid)} with no payee` : null, 3), tile("Paid to date", dollars(t.paid), null, 4), tile("Posts this month", fmt(t.posts), null, 5)),
      tabs,
      CF.tab === "applications" ? applications() : CF.tab === "promotion" ? promotion() : CF.tab === "settings" ? settings() : roster());
    dr.paint();
  }
  C.subs.add(paint);
  const off = T().onChange(s => { if (s === "connected") load(); paint(); });
  T().ready.then(() => { if (T().status() === "connected") load(); paint(); });
  paint();
  return { el, update() {}, leave() { C.subs.delete(paint); off(); dr.leave(); } };
}

// ---------------------------------------------------------------- register
const ICON = '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.7-3.2 2.8-5 5.5-5 1.4 0 2.6.5 3.6 1.4"/><path d="M15 13.5l5 3-5 3z"/><path d="M15 8.5h5M17.5 6v5"/>';
// On the web a delegated admin user (not Ghost staff) can open MOOS; without Admin in MOOS Access mo-admin refuses them /creators, so the view is
// added only when /my-permissions says isStaff or moosAdmin. If that can't be read the view stays out of the rail until a reload.
async function staff() {
  if (!window.MOOS_WEB) return true;
  for (let i = 0; i < 3; i++) {
    try { const me = await T().api("/my-permissions"); return me?.isStaff === true || me?.moosAdmin === true; }
    catch (e) { if (e.code === "forbidden" || e.code === "unauthorized") return false; await new Promise(res => setTimeout(res, 1500 * (i + 1))); }
  }
  return false;
}
async function boot() {
  if (!M.tools?.api) return void setTimeout(boot, 60);
  if (!(await staff())) return;
  M.addView("creators", "Creators", view, { group: "sponsors", icon: ICON });
  if (Array.isArray(M.hooks?.count)) M.hooks.count.push(() => ({ creators: C.apps?.length || 0 }));
}
boot();

document.head.append(h("style", { id: "cr-style" }, `
.view.cr { max-width: 1320px; gap: 32px }
.cr .tiles { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)) }
.cr-tsub { font-size: 14px; color: var(--alert) }
.cr-skel-tile { height: 132px }
.cr-tabs { margin: -8px 0 -12px }
.cr-state { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap }
.cr-state::before { content: ""; width: 9px; height: 9px; border-radius: 2px; background: var(--c); flex: none }
.cr-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px }
.cr-bar select { min-width: 150px }
.cr-bar input[type="search"] { flex: 1 1 200px; max-width: 320px; margin-left: auto }
.cr-tcard { padding-left: 26px; padding-right: 26px }
.cr-t .trow { grid-template-columns: minmax(160px, 1.6fr) 80px 52px 84px 72px minmax(110px, 1fr) 80px 56px 72px 84px; gap: 12px; font-size: 15px }
.cr-t .trow > :nth-child(-n+4), .cr-t .trow > :last-child { text-align: left }
.cr-row { cursor: pointer; border-radius: 4px; transition: background .15s }
.cr-row:hover { background: color-mix(in srgb, var(--tint) 60%, transparent) }
.cr-row:hover .cr-name > button { color: var(--accent) }
.cr-name { display: grid; gap: 4px; justify-items: start; min-width: 0 }
.cr-name > button { text-align: left; color: var(--ink); line-height: 1.35; overflow-wrap: anywhere }
.cr-flag { font-size: 13px; color: var(--alert); font-weight: 600 }
.cr-prog { display: grid; grid-template-columns: minmax(40px, 1fr) auto; align-items: center; gap: 10px }
.cr-prog > .track:only-child { grid-column: 1 / -1 }
.cr-to { white-space: nowrap; font-size: 14px }
.cr-to::after { content: attr(data-t); color: var(--muted) }
.cr-none { padding: 14px 4px }
.cr-promo .card-head { margin-bottom: 18px }
.cr-promo h2 { display: flex; align-items: center; flex-wrap: wrap; gap: 12px }
.cr-promo h2 .badge { font-size: 15px; padding: 4px 11px }
.cr-promo-n { font-size: 16px; font-weight: 400; color: var(--muted) }
.cr-plist { display: grid; margin: 0; padding: 0; list-style: none }
.cr-plist li { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto 96px; align-items: center; gap: 6px 16px; padding: 11px 0; border-top: 1px solid var(--rule) }
.cr-plist li:first-child { border-top: 0 }
.cr-pname { justify-self: start; text-align: left; color: var(--ink); overflow-wrap: anywhere } .cr-pname:hover { color: var(--accent) }
.cr-pposts { text-align: right; white-space: nowrap }
.cr-site { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); font-size: 15px; overflow-wrap: anywhere } .cr-site:hover { color: var(--accent) } .cr-site svg { width: 15px; height: 15px; flex: none }
.cr-set form { display: grid; gap: 22px }
.cr-setgrid { display: grid; grid-template-columns: 110px minmax(0, 180px) minmax(0, 180px); gap: 12px 18px; align-items: center }
.cr-setgrid input { width: 100%; background: var(--field); border: 1px solid var(--rule-strong); border-radius: 6px; padding: 11px 14px; font-size: 15px; min-width: 0 }

.cr-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); flex: none }
.cr-tabs .chip b { margin-left: 2px; font-weight: 600; color: var(--accent) } .cr-tabs .chip[aria-pressed="true"] b { color: inherit }
.cr-apps { display: grid; padding-top: 14px; padding-bottom: 14px }
.cr-app { display: grid; gap: 16px; padding: 22px 0; border-top: 1px solid var(--rule) }
.cr-app:first-child { border-top: 0 }
.cr-app-top { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 16px }
.cr-app-who { display: grid; gap: 2px; flex: 1 1 260px; min-width: 0 }
.cr-app-who h3 { margin: 0; font-size: 19px; font-weight: 600; overflow-wrap: anywhere }
.cr-app-who .lbl { overflow-wrap: anywhere }
.cr-app-day { white-space: nowrap }
.cr-flagged { padding: 3px 9px; border: 1px solid var(--alert); border-radius: 3px; color: var(--alert); font-size: 13px; font-weight: 600; white-space: nowrap }
.cr-app.flagged { box-shadow: inset 3px 0 0 var(--alert); padding-left: 16px }
.cr-applink { color: var(--accent); overflow-wrap: anywhere } .cr-applink:hover { text-decoration: underline }
.cr-approve { display: grid; gap: 14px; padding: 18px; border: 1px solid var(--rule-strong); border-radius: 8px }
.cr-approve input, .cr-approve select { width: 100% }
.cr-approve .cr-field.bad input, .cr-approve .cr-field.bad select { border-color: var(--alert) }
.btn.cr-danger { border-color: var(--alert); color: var(--alert) } .btn.cr-danger:hover { background: var(--alert); color: var(--on-accent) }

/* the panel */
.cr-scrim { position: fixed; inset: 0; z-index: 44; background: color-mix(in srgb, var(--ink) 22%, transparent); opacity: 0; transition: opacity .3s }
.cr-scrim.on { opacity: 1 }
.cr-drawer { position: fixed; z-index: 45; top: 0; right: 0; bottom: 0; width: min(640px, 100vw); overflow-y: auto; overscroll-behavior: contain; display: grid; align-content: start; gap: 28px; padding: 30px 38px 90px; background: var(--card); border-left: 1px solid var(--rule); box-shadow: -18px 0 50px rgba(45, 41, 39, .14); transform: translateX(104%); transition: transform .34s cubic-bezier(.2, .7, .2, 1) }
.cr-drawer.on { transform: none }
.cr-drawer:focus { outline: none }
.cr-x { position: absolute; top: 18px; right: 18px }
.cr-dhead { display: grid; gap: 10px; padding-right: 40px }
.cr-dhead h2 { font-size: 27px; overflow-wrap: anywhere }
.cr-dmeta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; color: var(--muted); font-size: 15px }
.cr-alert { margin: -8px 0 0; color: var(--alert); font-weight: 600 }
.cr-sec { display: grid; gap: 12px }
.cr-sec h3 { margin: 0; font-size: 15px; font-weight: 600 }
.cr-link { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px }
.cr-link code { flex: 1 1 240px; min-width: 0; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field); font: 14px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere }
.cr-link .btn svg { width: 16px; height: 16px }
.cr-sums { display: flex; flex-wrap: wrap; gap: 12px 30px }
.cr-sums > div { display: grid; gap: 2px }
.cr-sum { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums }
.cr-sums .lbl { font-size: 14px }
.cr-nextline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px }
.cr-skel { height: 44px; border-radius: 6px }
.cr-mini { display: grid }
.cr-mini .trow { grid-template-columns: minmax(0, 1.6fr) 96px 104px 104px; gap: 10px; font-size: 14px; padding: 9px 2px }
.cr-mini .trow > * { text-align: left; min-width: 0 }
.cr-coms .trow { grid-template-columns: 104px 84px 80px minmax(0, 1fr) }
.cr-pays .trow { grid-template-columns: 104px 84px 80px minmax(0, 1fr) }
.cr-email { overflow-wrap: anywhere }
.cr-more { justify-self: start; margin-top: 10px }
.cr-pay, .cr-newform { display: grid; gap: 16px }
.cr-pay { padding: 18px; border: 1px solid var(--rule-strong); border-radius: 8px }
.cr-decide { display: flex; flex-wrap: wrap; align-items: center; gap: 12px }
.cr-fields { display: grid; gap: 16px }
.cr-field { display: grid; gap: 7px; min-width: 0 }
.cr-two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px }
.cr-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px }
.cr-w9 { align-content: end; min-height: 46px }
.cr-drawer input:not([type="checkbox"]), .cr-drawer select, .cr-drawer textarea { width: 100% }
.cr-drawer input[type="email"], .cr-drawer input[type="number"], .cr-drawer input[type="url"] { background: var(--field); border: 1px solid var(--rule-strong); border-radius: 6px; padding: 11px 14px; font-size: 15px; min-width: 0 }
.cr-field.bad input, .cr-field.bad select { border-color: var(--alert) }

@media (max-width: 760px) {
  .cr .head .btn { min-height: 44px }
  .cr-tabs { margin: -4px 0 0 }
  .cr-tcard { padding-left: 16px; padding-right: 16px }
  .cr-bar select, .cr-bar input[type="search"] { flex: 1 1 calc(50% - 6px); min-width: 0; max-width: none; margin-left: 0; min-height: 46px; font-size: 16px }
  .cr-bar input[type="search"] { flex-basis: 100% }
  .cr-t .trow.th { display: none }
  .cr-t .trow { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; padding: 14px 4px }
  .cr-t .trow > * { text-align: left; font-size: 14px }
  .cr-t .trow > :not(:first-child)::before { content: attr(data-l); display: block; color: var(--muted); font-size: 12px }
  .cr-t .trow > :first-child { grid-column: 1 / -1; font-size: 16px }
  .cr-name > button { min-height: 32px }
  .cr-plist li { grid-template-columns: minmax(0, 1fr) auto; } .cr-plist li > .lbl, .cr-plist li > .cr-site { grid-column: 1 } .cr-pposts { grid-column: 2; grid-row: 1 }
  .cr-setgrid { grid-template-columns: 84px minmax(0, 1fr) minmax(0, 1fr) }
  .cr-setgrid input { min-height: 46px; font-size: 16px }
  .cr-drawer { width: 100vw; padding: max(18px, env(safe-area-inset-top, 0px)) 18px calc(90px + env(safe-area-inset-bottom, 0px)); gap: 24px }
  .cr-x { top: max(10px, env(safe-area-inset-top, 0px)); right: 10px; width: 44px; height: 44px }
  .cr-dhead h2 { font-size: 24px }
  .cr-decide .btn { flex: 1 1 0; min-height: 46px }
  .cr-two, .cr-three { grid-template-columns: minmax(0, 1fr) }
  .cr-drawer input, .cr-drawer select { min-height: 46px; font-size: 16px }
  .cr-mini .trow.th { display: none }
  .cr-mini .trow, .cr-coms .trow, .cr-pays .trow { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; padding: 12px 2px }
  .cr-mini .trow > :first-child { grid-column: 1 / -1 }
  .cr-mini .trow:not(.th) > :not(:first-child)::before { content: attr(data-l); display: block; color: var(--muted); font-size: 12px }
  .cr-link .btn { min-height: 44px; flex: 1 1 100% }
  .cr .head .actions { width: 100% } .cr .head .actions .btn { flex: 1 1 auto }
  .cr-approve { padding: 14px } .cr-approve input, .cr-approve select { min-height: 46px; font-size: 16px }
  .cr-app.flagged { padding-left: 12px }
}
`));
