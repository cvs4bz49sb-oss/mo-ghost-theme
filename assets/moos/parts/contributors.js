// MOOS People: Contributors (2026-12-15). Who can have the contributor membership, who has it, and who each
// contributor gifted one to. Contract: website/moos/CONTRIBUTORS.md. Also the Contributor and gift cards on a
// person's profile. Data: mo-admin /contributors (admin/lib/contributors.js), Ghost staff and MOOS admins only, in page memory only.
// Uses the .ms- styles and the table shape from memberships.js.
const M = window.MOOS;
const { h, put, icon, toast, fmt, S } = M;
const T = () => M.tools;

const C = { list: null, gifts: null, bought: [], err: null, loading: null, subs: new Set(), staff: false };
const V = { one: null, tab: "contributors", pick: "all", q: "", adding: false };
const errText = e => e?.message || "Something went wrong";
const day = iso => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
const lower = s => String(s || "").toLowerCase();
const giftsOf = c => C.gifts.filter(g => g.contributor_id === c.id);
// Gift memberships a contributor paid for at $75 (mo-membership contributor_gift_purchases): paid, or paid and then claimed.
const boughtBy = c => C.bought.filter(b => b.contributor_id === c.id);
const byId = id => C.list.find(c => c.id === id);
const changed = () => { for (const fn of [...C.subs]) fn(); };

async function load() {
  C.loading ||= (async () => {
    try { const r = await T().api("/contributors"); C.list = r.contributors; C.gifts = r.gifts; C.bought = r.bought || []; C.err = null; }
    catch (e) { C.err = e; }
    C.loading = null;
    changed();
    M.refresh();
  })();
  return C.loading;
}
async function send(path, method, body, done) {
  try {
    const { contributor } = await T().api(path, { method, body });
    const i = C.list.findIndex(c => c.id === contributor.id);
    if (i < 0) C.list.push(contributor); else C.list[i] = contributor;
    if (done) toast(done);
    changed();
    return contributor;
  } catch (e) { toast(errText(e)); return null; }
}

const MEMBERSHIP = { active: ["Active", "var(--cat-8)"], ended: ["Ended", "var(--cat-11)"], none: ["Not on it", "var(--c-dot)"] };
const state = c => { const [label, hue] = MEMBERSHIP[c.membership]; return h("span", { class: "badge", style: `--b: ${hue}` }, label); };
const giftState = g => h("span", { class: "badge", style: `--b: ${g.status === "active" ? "var(--cat-8)" : "var(--cat-11)"}` }, g.status === "active" ? "Active" : "Ended");
const otherAccount = c => c.membership === "active" && c.email && lower(c.membership_email) !== lower(c.email);

const link = url => url ? h("span", { class: "ct-link" }, h("code", {}, url.replace("https://", "")),
  h("button", { type: "button", class: "btn quiet", onclick: () => M.copy(url) }, icon("copy"), "Copy")) : null;
const personLink = (email, name) => {
  const p = S.people.find(x => (x.e || []).some(a => lower(a) === lower(email)));
  return p ? h("a", { class: "ms-who", href: "#p-" + p.id }, name || p.n || email) : h("span", { class: "ms-who" }, name || email);
};
const open = id => { V.one = id; changed(); scrollTo(0, 0); };
const facts = c => [["Redeemed", day(c.redeemed_at) || "Not yet"], ["Contributor membership", state(c)], ["Since", day(c.membership_at)], ["Ended", c.membership === "ended" ? day(c.membership_ended_at) : ""],
  ["Account", otherAccount(c) ? `${c.membership_email}, not their own address` : ""],
  ["Link to redeem", c.status === "active" ? link(c.redeem_link) : null], ["Gift link", link(c.gift_link)]];

// ---------------------------------------------------------------- the list
const PICKS = [["all", "All"], ["waiting", "Not redeemed"], ["redeemed", "Redeemed"], ["on", "On the membership"], ["gifted", "Have gifted"], ["noemail", "No email"], ["ended", "Off the program"]];
const TESTS = {
  all: c => c.status === "active", on: c => c.membership === "active",
  waiting: c => c.status === "active" && !c.redeemed_at, redeemed: c => c.status === "active" && !!c.redeemed_at,
  gifted: c => giftsOf(c).length > 0, noemail: c => c.status === "active" && !c.email, ended: c => c.status === "ended",
};
const tile = (label, value, i) => h("div", { class: "tile rise", style: `--i:${i}` }, h("span", { class: "big md" }, value), h("span", { class: "lbl" }, label));
function table(cls, cols, rows) {
  for (const r of rows) [...r.children].forEach((x, i) => { x.dataset.l = cols[i]; });
  return h("div", { class: "ms-table " + cls }, h("div", { class: "trow th" }, cols.map(x => h("span", {}, x))), rows);
}
const giftTable = (list, from) => table(from ? "ct-gifts from" : "ct-gifts", ["Member", ...(from ? ["Gifted by"] : []), "Joined", "Membership"], list.map(g => h("div", { class: "trow" },
  h("span", { class: "ms-name" }, personLink(g.email, g.name), h("span", { class: "lbl" }, g.email)),
  from ? h("span", {}, h("button", { type: "button", class: "plain", onclick: () => open(g.contributor_id) }, byId(g.contributor_id).name)) : null,
  h("span", {}, day(g.redeemed_at)), h("span", {}, giftState(g)))));

const field = (label, control) => h("label", { class: "ct-field" }, h("span", { class: "lbl" }, label), control);
function addForm() {
  const name = h("input", { type: "text", autocomplete: "off" }), email = h("input", { type: "email", autocomplete: "off" });
  const source = h("select", {}, [["online", "Online"], ["journal", "Journal"], ["staff", "Staff"]].map(([k, l]) => h("option", { value: k }, l)));
  return h("form", { class: "card rise ct-form", novalidate: true, onsubmit: async e => {
    e.preventDefault();
    const c = await send("/contributors", "POST", { name: name.value, email: email.value, source: source.value }, "Added");
    if (c) { V.adding = false; open(c.id); }
  } }, h("h2", {}, "Add a contributor"), h("div", { class: "ct-fields" }, field("Name", name), field("Email", email), field("Writes for", source)),
    h("div", { class: "actions" }, h("button", { type: "submit", class: "btn solid" }, "Add"), h("button", { type: "button", class: "btn quiet", onclick: () => { V.adding = false; changed(); } }, "Cancel")));
}

function drawList(el) {
  const rows = h("div", {});
  const search = h("input", { type: "search", placeholder: "Search names and emails", "aria-label": "Search names and emails", oninput: () => { V.q = lower(search.value.trim()); paint(); } });
  search.value = V.q;
  function paint() {
    const hit = (...t) => !V.q || t.some(x => lower(x).includes(V.q));
    if (V.tab === "gifts") {
      const list = C.gifts.filter(g => hit(g.name, g.email, byId(g.contributor_id).name));
      return put(rows, list.length ? giftTable(list, true) : h("p", { class: "lbl" }, C.gifts.length ? "No gift members match." : "No gift members yet."));
    }
    const list = C.list.filter(c => TESTS[V.pick](c) && hit(c.name, c.email)).sort((a, b) => a.name.localeCompare(b.name));
    put(rows, list.length ? table("ct-list", ["Contributor", "Contributor membership", "Redeemed", "Gifted", "Link to redeem"], list.map(c => h("div", { class: "trow" },
      h("span", { class: "ms-name" }, h("button", { type: "button", class: "plain", onclick: () => open(c.id) }, c.name), h("span", { class: "lbl" }, c.email || "No email")),
      h("span", {}, state(c)), h("span", {}, day(c.redeemed_at) || "Not yet"), h("span", {}, fmt(giftsOf(c).length)),
      h("span", {}, c.status === "active" ? h("button", { type: "button", class: "btn quiet", "aria-label": `Copy ${c.name}'s link to redeem`, onclick: () => M.copy(c.redeem_link) }, icon("copy"), "Copy") : null)))) : h("p", { class: "lbl" }, "No contributors match."));
  }
  const n = k => fmt(C.list.filter(TESTS[k]).length);
  put(el, h("div", { class: "head rise" }, h("h1", {}, "Contributors"), h("div", { class: "actions" }, T().chip(),
      h("button", { type: "button", class: "btn quiet", onclick: load }, "Refresh"), h("button", { type: "button", class: "btn solid", onclick: () => { V.adding = true; changed(); } }, "Add contributor"))),
    V.adding ? addForm() : null,
    h("div", { class: "tiles" }, tile("Contributors", n("all"), 0), tile("Redeemed", n("redeemed"), 1), tile("On the contributor membership", n("on"), 2),
      tile("Active gift members", fmt(C.gifts.filter(g => g.status === "active").length), 3), tile("Gifts bought at $75", fmt(C.bought.length), 4),
      tile("No email on file", n("noemail"), 5)),
    h("section", { class: "card rise" }, h("div", { class: "ms-bar" },
      M.chipset([["contributors", "Contributors"], ["gifts", "Gift members"]], V.tab, v => { V.tab = v; changed(); }),
      V.tab === "contributors" ? M.chipset(PICKS, V.pick, v => { V.pick = v; changed(); }) : null, search), rows));
  paint();
}

function drawOne(el, c) {
  const email = h("input", { type: "email", autocomplete: "off" }), note = h("textarea", { rows: 3 });
  email.value = c.email || ""; note.value = c.note || "";
  const status = h("select", {}, [["active", "On the program"], ["ended", "Off the program"]].map(([k, l]) => h("option", { value: k }, l)));
  status.value = c.status;
  const gifts = giftsOf(c), bought = boughtBy(c);
  put(el, h("button", { type: "button", class: "plain ms-back", onclick: () => open(null) }, icon("back"), "All contributors"),
    h("div", { class: "head rise" }, h("h1", {}, c.name)),
    h("div", { class: "ms-grid" },
      h("section", { class: "card rise" }, h("h2", {}, "Membership"), M.facts(facts(c)), c.email ? h("p", {}, personLink(c.email, "Open their profile")) : null),
      h("form", { class: "card rise ct-form", novalidate: true, onsubmit: e => { e.preventDefault(); send(`/contributors/${c.id}`, "PUT", { email: email.value, status: status.value, note: note.value }, "Saved"); } },
        h("h2", {}, "Details"), field("Email", email), field("Status", status), field("Note", note), h("div", { class: "actions" }, h("button", { type: "submit", class: "btn solid" }, "Save"))),
      h("section", { class: "card rise ms-wide" }, h("h2", {}, `Gift members (${fmt(gifts.length)})`), gifts.length ? giftTable(gifts, false) : h("p", { class: "lbl" }, "None yet.")),
      h("section", { class: "card rise ms-wide" }, h("h2", {}, `Gifts bought at $75 (${fmt(bought.length)})`), bought.length
        ? table("ct-gifts", ["Bought", "Claimed by", "Claimed"], bought.map(b => h("div", { class: "trow" },
          h("span", {}, day(b.paid_at || b.created_at)), h("span", {}, b.redeemed_email ? personLink(b.redeemed_email, b.redeemed_email) : "Not claimed yet"), h("span", {}, day(b.redeemed_at)))))
        : h("p", { class: "lbl" }, "None yet."))));
}

function view() {
  const el = h("div", { class: "view ms" });
  function paint() {
    if (T().gate(el)) return;
    if (!C.list && C.err) return put(el, h("div", { class: "card empty" }, h("h2", {}, "This didn't load"), h("p", { class: "lbl" }, errText(C.err)), h("button", { type: "button", class: "btn", onclick: () => { C.err = null; paint(); load(); } }, "Try again")));
    if (!C.list) { put(el, h("div", { class: "skel", style: "height: 48px; width: 280px" }), h("div", { class: "skel", style: "height: 420px" })); return void load(); }
    if (V.one) drawOne(el, byId(V.one)); else drawList(el);
  }
  C.subs.add(paint);
  const off = T().onChange(paint);
  paint();
  return { el, update() {}, leave() { C.subs.delete(paint); off(); } };
}

// ---------------------------------------------------------------- a person's profile
// A contributor with no email on file is matched by name, and only to someone MOOS already lists as a writer.
const isPerson = (c, p, emails) => emails.has(lower(c.email)) || emails.has(lower(c.membership_email)) || (!c.email && p.r.includes("writer") && M.fold(c.name) === M.fold(p.n));
M.hooks.person.push(p => {
  if (!C.staff) return null;
  if (!C.list) { if (!C.err && T().status() === "connected") load(); return null; }
  const emails = new Set((p.e || []).map(lower));
  const c = C.list.find(x => isPerson(x, p, emails));
  const from = C.gifts.filter(g => emails.has(lower(g.email)));
  const gave = c ? giftsOf(c) : [];
  return [
    c ? M.section("Contributor", M.facts([...facts(c), ["Gifted to", gave.length ? h("span", { class: "ct-people" }, gave.map(g => h("span", {}, personLink(g.email, g.name), g.status === "ended" ? " (ended)" : ""))) : "No one yet"]]),
      h("button", { type: "button", class: "btn quiet", onclick: () => { V.one = c.id; M.go("contributors"); } }, "Open in Contributors")) : null,
    from.length ? M.section("Contributor gift", M.facts(from.flatMap(g => { const giver = byId(g.contributor_id); return [["From", giver.email ? personLink(giver.email, giver.name) : giver.name], ["Joined", day(g.redeemed_at)], ["Membership", giftState(g)], ["Ended", day(g.ended_at)]]; }))) : null,
  ];
});

// ---------------------------------------------------------------- register, for staff and MOOS admins only: mo-admin refuses everyone else
const ICON = '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/><path d="M13 20h7"/>';
async function isStaff() {
  if (!window.MOOS_WEB) return true;
  for (let i = 0; i < 3; i++) {
    try { const me = await T().api("/my-permissions"); return me?.isStaff === true || me?.moosAdmin === true; }
    catch (e) { if (e.code === "forbidden" || e.code === "unauthorized") return false; await new Promise(res => setTimeout(res, 1500 * (i + 1))); }
  }
  return false;
}
async function boot() {
  if (!M.tools?.api) return void setTimeout(boot, 60);
  C.staff = await isStaff();
  if (!C.staff) return;
  M.addView("contributors", "Contributors", view, { group: "people", icon: ICON });
  T().onChange(s => { if (s === "connected") M.refresh(); });
  M.refresh();
}
boot();

document.head.append(h("style", {}, `
.ct-list .trow { grid-template-columns: minmax(200px, 1.6fr) 190px 120px 72px 140px }
.ct-gifts .trow { grid-template-columns: minmax(200px, 1.6fr) 120px 110px } .ct-gifts.from .trow { grid-template-columns: minmax(200px, 1.6fr) minmax(140px, 1fr) 120px 110px }
.ms-table.ct-list .trow > *, .ms-table.ct-gifts .trow > * { text-align: left }
.ct-link { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px } .ct-link code { font-size: 14px; overflow-wrap: anywhere }
.ct-people { display: grid; gap: 6px }
.ct-form { display: grid; gap: 16px } .ct-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px }
.ct-field { display: grid; gap: 7px } .ct-field > :last-child { width: 100%; min-width: 0; background: var(--field); border: 1px solid var(--rule-strong); border-radius: 6px; padding: 11px 14px; font-size: 16px }
@media (max-width: 760px) {
  .ct-fields { grid-template-columns: minmax(0, 1fr) }
  .ct-list .trow, .ct-gifts .trow, .ct-gifts.from .trow { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .ct-link .btn, .ct-list .btn, .ct-form .btn { min-height: 44px }
}
`));
