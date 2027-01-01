// MOOS People: Organizations, Groups, Gifts and Students (2026-11-30). Every organizational, group, gift and
// student membership, and how the people in it use the site. Data: mo-admin GET /orgs, /groups, /gifts, /students
// and each one's /:id (admin/lib/orgs.js and member-programs.js), through the Tools bridge, kept in page memory only.
// Per person the site's own records come from mo-admin (Ghost's last visit, Faith Received questions, notification
// opens and devices, views of the organization's section); reading, Daily Liturgy and email come from MOOS's
// Activity data, joined here by email, and show only to people who hold Activity. Money shows only with Finances.
// Names, schools and gift messages were typed by the public: drawn as text only (h() appends text nodes).
const M = window.MOOS;
const { h, put, icon, toast, fmt, S } = M;
const T = () => M.tools;

const DAY = 864e5;
const MEM = { data: {}, detail: new Map(), screen: {}, q: {}, pick: {} };
const errText = e => e?.message || "Something went wrong";
const many = (n, one, more = one + "s") => `${fmt(n)} ${n === 1 ? one : more}`;
const day = iso => iso ? new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
const ago = iso => { if (!iso) return ""; const d = Math.floor((Date.now() - Date.parse(iso)) / DAY); return d <= 0 ? "Today" : d === 1 ? "Yesterday" : d < 60 ? `${d} days ago` : day(iso); };
const daysUntil = d => d ? Math.ceil((Date.parse(d + "T12:00:00") - Date.now()) / DAY) : null;
const num = v => v == null ? "" : fmt(v);
const money = v => v == null ? "" : "$" + Math.round(v).toLocaleString("en-US");
const GHOST = { paid: "Paying", comped: "Complimentary", free: "Free subscriber" };
const ghostLabel = st => GHOST[st] || st || "";
const canMoney = () => M.can("finances");
const canAct = () => !!S.activity;

// ---------------------------------------------------------------- people in MOOS
let pmap = null, pkey = "";
function personOf(email) {
  const e = String(email || "").toLowerCase();
  if (!e || !S.people?.length) return null;
  const key = `${S.version}:${S.people.length}`;
  if (key !== pkey) { pkey = key; pmap = new Map(); for (const p of S.people) for (const x of p.e || []) pmap.set(String(x).toLowerCase(), p); }
  return pmap.get(e) || null;
}
// Activity's engagement for a person (moos.html: [score, essays read, days since read, Daily Liturgy days/30, streak,
// Faith Received days/30, Faith Received days, email clicks, saves and plays, sign-ins/90, days since active, topic,
// emails opened, emails sent])
const engOf = email => { const p = personOf(email); return p ? M.actOf(p)?.eng || null : null; };
function who(email, name) {
  const p = personOf(email), label = p?.n || name || email;
  if (!M.can("contacts")) return h("span", { class: "ms-who" }, label);
  if (p) return h("a", { class: "ms-who", href: "#p-" + p.id, title: "Open their contact in MOOS" }, label);
  return h("button", { type: "button", class: "plain ms-who", title: "Search MOOS for this email", onclick: () => M.showPeople({ q: email }) }, label);
}
const cell = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
async function download(name, rows) {
  if (!M.can("export")) return toast("Downloads aren't part of your access");
  const dl = await M.use("downloads");
  if (!dl) return toast("Downloads aren't available here");
  try { await dl.save({ filename: `${name.replace(/[^\w ,.-]+/g, "").trim().slice(0, 80) || "MOOS"} ${M.localDay()}.csv`, data: rows.map(r => r.map(cell).join(",")).join("\r\n") }); }
  catch (e) { if (e?.code !== "declined") toast("Couldn't save the file"); }
}
async function copyEmails(emails) {
  if (!M.can("export")) return toast("Copying emails isn't part of your access");
  const list = [...new Set(emails.filter(Boolean))];
  try { await navigator.clipboard.writeText(list.join(", ")); toast(`Copied ${many(list.length, "email")}`); }
  catch { toast("Couldn't copy. Download the CSV instead."); }
}
const exportRow = (name, emails, rows) => h("div", { class: "actions" },
  h("button", { type: "button", class: "btn quiet", disabled: !emails().length, onclick: () => copyEmails(emails()) }, icon("copy"), "Copy emails"),
  h("button", { type: "button", class: "btn quiet", disabled: !emails().length, onclick: () => download(name, rows()) }, "Download CSV"));

// ---------------------------------------------------------------- loading
async function load(base, id) {
  const path = id ? `/${base}/${id}` : `/${base}`;
  try {
    const data = await T().api(path);
    if (id) MEM.detail.set(path, { data, at: Date.now() }); else MEM.data[base] = { data, at: Date.now() };
  } catch (e) {
    if (id) MEM.detail.set(path, { error: errText(e) }); else MEM.data[base] = { error: errText(e) };
  }
}
const tile = (label, value, sub, i = 0) => h("div", { class: "tile rise", style: `--i:${i}` }, h("span", { class: "big md" }, value), h("span", { class: "lbl" }, label), sub ? h("span", { class: "lbl ms-sub" }, sub) : null);
const failed = (msg, retry) => h("div", { class: "card empty" }, h("h2", {}, "This didn't load"), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));
const back = (label, onclick) => h("button", { type: "button", class: "plain ms-back", onclick }, icon("back"), label);
const sourceNote = d => [d.ghost_ok === false ? "Ghost didn't answer, so last site visits are missing." : "", d.views_tracked === false ? "Views of the organization's own section start once the site records them." : "",
  d.stripe_ok === false ? "Stripe didn't answer, so amounts are missing." : ""].filter(Boolean).join(" ");
const search = (key, placeholder, paint) => {
  const el = h("input", { type: "search", placeholder, "aria-label": placeholder });
  el.value = MEM.q[key] || "";
  el.addEventListener("input", () => { MEM.q[key] = el.value.trim().toLowerCase(); paint(); });
  return el;
};
const match = (key, ...texts) => !MEM.q[key] || texts.some(t => String(t || "").toLowerCase().includes(MEM.q[key]));

// One view per kind, each a list that opens one record. The view keeps its screen while MOOS is open.
function view(base, title, drawList, drawOne) {
  return () => {
    const el = h("div", { class: "view ms" });
    let shown = null;
    const go = id => { MEM.screen[base] = id; paint(true); scrollTo(0, 0); };
    async function paint(force) {
      const st = T().status();
      if (!force && st === shown) return;
      shown = st;
      if (T().gate(el)) return;
      const id = MEM.screen[base];
      const path = id ? `/${base}/${id}` : `/${base}`, have = id ? MEM.detail.get(path) : MEM.data[base];
      if (!have) { put(el, h("div", { class: "skel", style: "height: 48px; width: 280px" }), h("div", { class: "skel", style: "height: 420px" })); await load(base, id); return paint(true); }
      if (have.error) return put(el, id ? back(`All ${title.toLowerCase()}`, () => go(null)) : null, failed(have.error, () => { if (id) MEM.detail.delete(path); else delete MEM.data[base]; paint(true); }));
      if (id) drawOne(el, have.data, { back: back(`All ${title.toLowerCase()}`, () => go(null)), go, refresh: () => { MEM.detail.delete(path); paint(true); } });
      else drawList(el, have.data, { go, refresh: () => { delete MEM.data[base]; paint(true); } });
    }
    const off = T().onChange(() => paint());
    paint();
    return { el, update() {}, leave() { off(); } };
  };
}
const head = (title, sub, extra) => h("div", { class: "head rise" }, h("div", { class: "ms-title" }, h("h1", {}, title), sub ? h("p", { class: "lbl" }, sub) : null), extra || null);
// Each cell carries its column's name, which a phone shows above the value
function table(cls, cols, rows) {
  for (const r of rows) [...r.children].forEach((c, i) => { if (cols[i]) c.dataset.l = cols[i]; });
  return h("div", { class: "ms-table " + cls }, h("div", { class: "trow th" }, cols.map(c => h("span", {}, c))), rows);
}

// ---------------------------------------------------------------- organizations and groups
// What needs a look, most pressing first
function health(o) {
  const until = daysUntil(o.renews_on);
  if (o.status && !["active"].includes(o.status)) return ["Not active", "var(--c-dot)"];
  if (!o.members) return ["No members yet", "var(--cat-4)"];
  if (o.seats && o.members > o.seats) return ["Over its seats", "var(--cat-11)"];
  if (until != null && until < 0) return ["Past its renewal date", "var(--cat-11)"];
  if (until != null && until <= 45) return [`Renews in ${many(until, "day")}`, "var(--cat-4)"];
  if (!o.last_activity || Date.now() - Date.parse(o.last_activity) > 30 * DAY) return ["Quiet for 30 days", "var(--cat-11)"];
  if (o.active_30 / o.members < .25) return ["Few members active", "var(--cat-4)"];
  return ["In use", "var(--cat-8)"];
}
const flag = ([label, c]) => h("span", { class: "badge", style: `--b: ${c}` }, label);

function orgList(kind) {
  const orgs = kind === "institution", base = orgs ? "orgs" : "groups", noun = orgs ? "organization" : "group";
  return (el, d, nav) => {
    const box = h("div", { class: "ms-stack" });
    MEM.pick[base] ??= "active";
    const paint = () => {
      const all = d.orgs, list = all.filter(o => (MEM.pick[base] === "all" || o.status === "active") && match(base, o.name, o.type, ...o.admins));
      const active = all.filter(o => o.status === "active"), members = active.reduce((n, o) => n + o.members, 0), on = active.reduce((n, o) => n + o.active_30, 0);
      const soon = active.filter(o => { const u = daysUntil(o.renews_on); return u != null && u >= 0 && u <= 60; }).length;
      put(box,
        h("div", { class: "tiles" }, tile(orgs ? "Active organizations" : "Active groups", fmt(active.length), null, 0), tile("Members", fmt(members), null, 1),
          tile("Active in the last 30 days", fmt(on), members ? `${Math.round(on / members * 100)}% of members` : null, 2),
          orgs ? tile("Pushed in the last 30 days", fmt(active.reduce((n, o) => n + o.pushes_30, 0)), "Essays and episodes their admins sent", 3) : null,
          orgs ? tile("Renewing in 60 days", fmt(soon), null, 4) : null,
          orgs && active.some(o => o.discussions) ? tile("Discussion messages, 30 days", fmt(active.reduce((n, o) => n + (o.discussions?.messages_30 || 0), 0)),
            "Counts only: message text stays private to each organization", 5) : null),
        h("section", { class: "card rise" },
          h("div", { class: "ms-bar" }, M.chipset([["active", "Active"], ["all", `All ${fmt(all.length)}`]], MEM.pick[base], v => { MEM.pick[base] = v; paint(); }),
            search(base, `Search ${noun}s and admins`, paint)),
          list.length ? table(orgs ? "ms-orgs" : "ms-groups", ["Name", "Members", "Seats", "Active, 30 days", ...(orgs ? ["Section views, 30 days", "Pushed, 30 days", "Messages, 30 days", "Renews"] : []), "Last activity", "Needs a look"],
            list.map(o => h("div", { class: "trow" },
              h("span", { class: "ms-name" }, h("button", { type: "button", class: "plain", onclick: () => nav.go(o.id) }, o.name), h("span", { class: "lbl" }, [orgs ? o.type : "", o.status !== "active" ? o.status : ""].filter(Boolean).join(" · "))),
              h("span", {}, fmt(o.members)), h("span", {}, num(o.seats)), h("span", {}, fmt(o.active_30)),
              orgs ? [h("span", {}, o.org_views_30 == null ? "" : fmt(o.org_views_30)), h("span", {}, fmt(o.pushes_30)),
                h("span", {}, o.discussions ? fmt(o.discussions.messages_30) : ""), h("span", {}, day(o.renews_on))] : null,
              h("span", {}, ago(o.last_activity)), h("span", {}, flag(health(o)))))) : h("p", { class: "lbl" }, `No ${noun}s match.`),
          sourceNote(d) ? h("p", { class: "lbl ms-note" }, sourceNote(d)) : null));
    };
    put(el, head(orgs ? "Organizations" : "Groups", orgs ? "Institutional memberships: a school, church or ministry that covers its people." : "Group memberships: five to ten seats bought together and assigned by the group's admin.",
      h("div", { class: "actions" }, T().chip(), h("button", { type: "button", class: "btn quiet", onclick: nav.refresh }, "Refresh"))), box);
    paint();
  };
}

const SERIES = [["org_views", "Section views"], ["tfr_questions", "Faith Received questions"], ["push_opens", "Notification opens"], ["pushes", "Pushed"]];
function orgOne(kind) {
  const orgs = kind === "institution", base = orgs ? "orgs" : "groups";
  return (el, d, nav) => {
    const o = d.org, current = d.members.filter(m => m.status === "active"), act = canAct();
    let showRemoved = false, metric = d.views_tracked ? "org_views" : "tfr_questions";
    const sum = (k, ms = current) => ms.reduce((n, m) => n + (m[k] || 0), 0);
    const eng = m => engOf(m.email);
    const since30 = Date.now() - 30 * DAY;
    const active = current.filter(m => [m.last_site_visit, m.push_last_open, m.org_last_view, m.tfr_last && m.tfr_last + "T12:00:00Z"].some(t => t && Date.parse(t) >= since30)).length;
    const chartBox = h("div"), membersBox = h("div");
    const paintChart = () => {
      const opts = SERIES.filter(([k]) => orgs || k !== "pushes").filter(([k]) => d.series.some(s => s[k] != null));
      put(chartBox, h("div", { class: "card-head" }, h("h2", {}, "Activity, last 90 days"), M.chipset(opts, metric, v => { metric = v; paintChart(); })),
        d.series.some(s => s[metric]) ? M.lineChart(d.series.map(s => s.day), d.series.map(s => s[metric] ?? 0), fmt) : h("p", { class: "lbl" }, "Nothing in the last 90 days."));
    };
    const memberRows = () => d.members.filter(m => (showRemoved || m.status === "active") && match(base + "-m", m.email, m.first_name, m.last_name, personOf(m.email)?.n));
    const csvRows = () => [["Name", "Email", "Admin", "Status", "Joined", "Last site visit", "Section views 30 days", "Last section view", "Faith Received questions 30 days", "Notification opens 30 days",
      ...(act ? ["Essays read", "Daily Liturgy days 30", "Emails opened", "Engagement"] : [])],
      ...memberRows().map(m => { const e = eng(m); return [personOf(m.email)?.n || [m.first_name, m.last_name].filter(Boolean).join(" "), m.email, m.admin ? "Yes" : "", m.status, m.joined, m.last_site_visit || "", num(m.org_views_30), m.org_last_view || "", m.tfr_questions_30, m.push_opens_30,
        ...(act ? [e?.[1] ?? "", e?.[3] ?? "", e?.[12] ?? "", e?.[0] ?? ""] : [])]; })];
    const paintMembers = () => {
      const rows = memberRows(), removed = d.members.length - current.length;
      put(membersBox, h("div", { class: "card-head" }, h("h2", {}, `Members (${fmt(current.length)})`), exportRow(`${o.name} members`, () => rows.map(m => m.email), csvRows)),
        h("div", { class: "ms-bar" }, search(base + "-m", "Search members", paintMembers),
          removed ? h("button", { type: "button", class: "chip", "aria-pressed": String(showRemoved), onclick: () => { showRemoved = !showRemoved; paintMembers(); } }, `Show ${many(removed, "removed member")}`) : null),
        rows.length ? table("ms-members" + (act ? " ms-act" : ""), ["Name", "Joined", "Last site visit", "Section views, 30 days", ...(act ? [] : ["Last section view"]), "Faith Received questions, 30 days", "Notification opens, 30 days",
          ...(act ? ["Essays read", "Daily Liturgy days, 30", "Emails opened", "Engagement"] : [])],
          rows.map(m => { const e = eng(m); return h("div", { class: "trow" + (m.status === "removed" ? " ms-gone" : "") },
            h("span", { class: "ms-name" }, who(m.email, [m.first_name, m.last_name].filter(Boolean).join(" ")),
              h("span", { class: "lbl" }, [m.admin ? "Admin" : "", m.status === "removed" ? `Removed ${day(m.removed)}` : "", personOf(m.email) ? "" : m.email].filter(Boolean).join(" · "))),
            h("span", {}, day(m.joined)), h("span", {}, ago(m.last_site_visit)), h("span", { title: m.org_last_view ? `Last looked ${ago(m.org_last_view)}` : "" }, num(m.org_views_30)), act ? null : h("span", {}, ago(m.org_last_view)),
            h("span", {}, fmt(m.tfr_questions_30)), h("span", {}, fmt(m.push_opens_30)),
            act ? [h("span", {}, e ? fmt(e[1] || 0) : ""), h("span", {}, e ? fmt(e[3] || 0) : ""), h("span", {}, e ? fmt(e[12] || 0) : ""),
              h("span", { class: "ms-eng" }, e ? [M.meter((e[0] || 0) / 100, true), h("span", {}, fmt(e[0] || 0))] : "")] : null); })) : h("p", { class: "lbl" }, "No members match."));
    };
    const renew = daysUntil(o.renews_on);
    const pushes = d.pushes || [];
    put(el, nav.back,
      head(o.name, [orgs ? o.type : "Group", o.status, o.seats ? `${fmt(o.seats_used)} of ${many(o.seats, "seat")}` : `${many(o.seats_used, "member")}`,
        o.renews_on ? (renew < 0 ? `Was due to renew ${day(o.renews_on)}` : `Renews ${day(o.renews_on)}`) : "", `Since ${day(o.created_at)}`].filter(Boolean).join(" · "),
        h("div", { class: "actions" }, flag(health({ ...o, members: current.length, active_30: active, last_activity: [...current.flatMap(m => [m.last_site_visit, m.push_last_open, m.org_last_view]), ...pushes.map(p => p.at)].filter(Boolean).sort().at(-1) })),
          h("button", { type: "button", class: "btn quiet", onclick: nav.refresh }, "Refresh"))),
      h("div", { class: "tiles" },
        tile("Members", fmt(current.length), o.seats ? `of ${many(o.seats, "seat")}` : null, 0),
        tile("Active in the last 30 days", fmt(active), current.length ? `${Math.round(active / current.length * 100)}% of members` : null, 1),
        d.views_tracked ? tile("Section views, 30 days", fmt(sum("org_views_30")), "Their dashboard box and organization page", 2) : null,
        orgs ? tile("Pushed", fmt(pushes.filter(p => Date.parse(p.at) >= since30).length), `in 30 days, ${fmt(pushes.length)} in all`, 3) : null,
        tile("Faith Received questions, 30 days", fmt(sum("tfr_questions_30")), null, 4),
        tile("Notification opens, 30 days", fmt(sum("push_opens_30")), `${many(current.filter(m => m.push_devices).length, "member")} with notifications on`, 5),
        act ? tile("Essays read", fmt(current.reduce((n, m) => n + (eng(m)?.[1] || 0), 0)), "All time, from Activity", 6) : null,
        act ? tile("Daily Liturgy days, 30 days", fmt(current.reduce((n, m) => n + (eng(m)?.[3] || 0), 0)), null, 7) : null,
        // Discussions are private to the organization: MOOS gets counts, never text or who wrote what.
        d.discussions ? tile("Discussion messages, 30 days", fmt(d.discussions.messages_30), `${many(d.discussions.posters_30, "person", "people")} posting`, 8) : null,
        d.discussions ? tile("Following a discussion", fmt(d.discussions.following), "Joined, so they get notified", 9) : null,
        d.discussions ? tile("Circles", fmt(d.discussions.circles), `${many(d.discussions.people_in_circles, "person", "people")} in circles`, 10) : null),
      h("div", { class: "ms-grid" },
        h("section", { class: "card rise ms-wide" }, chartBox),
        h("section", { class: "card rise" }, h("h2", {}, "Admins"),
          h("ul", { class: "ms-list" }, o.admins.map(a => h("li", {}, who(a.email), h("span", { class: "lbl" }, a.added_at ? `Since ${day(a.added_at)}` : "")))),
          d.admins_not_members?.length ? h("p", { class: "lbl" }, `${many(d.admins_not_members.length, "admin")} without a seat of their own.`) : null),
        h("section", { class: "card rise" }, h("h2", {}, "Membership"),
          M.facts([["How people join", orgs ? ({ code: "A signup code", domain: "A school or church email address", both: "A signup code or their email address" }[o.signup_mode] || o.signup_mode) : "The group's admin assigns each seat"],
            ["Email domains", (o.domains || []).join(", ")], ["Invitations", orgs ? "None: people join themselves, so there is nothing pending" : "None: seats are assigned directly"],
            ["Bought", o.purchase_source || ""], ["Paid", canMoney() ? money(o.amount_paid_usd) : ""], ["Term", o.contract_start ? `${day(o.contract_start)} to ${day(o.renews_on)}` : ""],
            ["Contact", o.contact?.email ? who(o.contact.email, o.contact.name) : ""]])),
        orgs ? h("section", { class: "card rise ms-wide" }, h("h2", {}, `What its admins pushed (${fmt(pushes.length)})`),
          pushes.length ? h("ol", { class: "ms-timeline" }, pushes.map(p => h("li", { class: p.removed_at ? "ms-gone" : "" },
            h("span", { class: "lbl" }, day(p.at)),
            h("span", {}, p.url ? h("a", { href: "https://mereorthodoxy.com" + p.url, target: "_blank", rel: "noopener" }, p.title || p.slug) : p.title,
              h("span", { class: "lbl" }, ` ${p.kind === "podcast" ? "Episode" : "Essay"}${p.by ? `, by ${p.by}` : ""}${p.removed_at ? `, taken down ${day(p.removed_at)}` : ""}`)),
            h("span", { class: "lbl" }, p.seen_by == null ? "" : `${fmt(p.seen_by)} of ${fmt(current.length)} have looked since`,
              p.discussion ? h("span", { class: "ms-talk" }, `${p.discussion.circle ? `To ${p.discussion.circle}. ` : ""}${many(p.discussion.messages, "message")} from ${many(p.discussion.posters, "person", "people")}, ${fmt(p.discussion.following)} following`) : null)))) : h("p", { class: "lbl" }, "Nothing pushed yet.")) : null,
        h("section", { class: "card rise ms-wide" }, membersBox)),
      sourceNote(d) ? h("p", { class: "lbl ms-note" }, sourceNote(d)) : null,
      act ? null : h("p", { class: "lbl ms-note" }, "Reading, Daily Liturgy and email figures come with Activity access."));
    paintChart(); paintMembers();
  };
}

// ---------------------------------------------------------------- gifts
const GIFT_PICKS = [["all", "All"], ["waiting", "Not started"], ["ending", "Ending in 30 days"], ["converted", "Now paying"], ["lifetime", "Lifetime"], ["benefit", "From lifetime members"]];
const giftKind = g => g.source === "lifetime_benefit" ? "One year, from a lifetime member" : g.length === "lifetime" ? "Lifetime" : "One year";
const giftTests = {
  all: () => true, waiting: g => !g.delivered_at, converted: g => g.recipient_status === "paid", lifetime: g => g.length === "lifetime", benefit: g => g.source === "lifetime_benefit",
  ending: g => { const u = daysUntil(g.expires_on); return u != null && u >= 0 && u <= 30; },
};
function giftList(el, d, nav) {
  const box = h("div", { class: "ms-stack" });
  MEM.pick.gifts ??= "all"; MEM.pick.giftsBy ??= "gifts";
  const gifts = d.gifts, ended = gifts.filter(g => g.expires_on && daysUntil(g.expires_on) < 0);
  const paint = () => {
    const list = gifts.filter(g => giftTests[MEM.pick.gifts](g) && match("gifts", g.giver, g.giver_name, g.recipient, g.recipient_name));
    const givers = [...gifts.reduce((m, g) => m.set(g.giver, [...(m.get(g.giver) || []), g]), new Map())].sort((a, b) => b[1].length - a[1].length);
    put(box,
      h("div", { class: "tiles" }, tile("Gifts", fmt(gifts.length), `${fmt(gifts.filter(g => g.source === "bought").length)} bought`, 0),
    canMoney() ? tile("Revenue", money(gifts.reduce((n, g) => n + (g.amount_usd || 0), 0)), "Bought gifts, from Stripe", 1) : null,
        tile("Started", `${gifts.length ? Math.round(gifts.filter(g => g.delivered_at).length / gifts.length * 100) : 0}%`, "Recipients whose membership began", 2),
        tile("Paying after their gift ended", ended.length ? `${Math.round(ended.filter(g => g.recipient_status === "paid").length / ended.length * 100)}%` : "None ended yet", ended.length ? `${fmt(ended.filter(g => g.recipient_status === "paid").length)} of ${fmt(ended.length)}` : null, 3),
        tile("Givers", fmt(givers.length), `${fmt(givers.filter(([, gs]) => gs.length > 1).length)} gave more than one`, 4)),
      h("section", { class: "card rise" },
        h("div", { class: "ms-bar" }, M.chipset([["gifts", "Gifts"], ["givers", "By giver"]], MEM.pick.giftsBy, v => { MEM.pick.giftsBy = v; paint(); }),
          MEM.pick.giftsBy === "gifts" ? M.chipset(GIFT_PICKS, MEM.pick.gifts, v => { MEM.pick.gifts = v; paint(); }) : null, search("gifts", "Search givers and recipients", paint)),
        MEM.pick.giftsBy === "givers"
          ? table("ms-givers", ["Giver", "Gifts", "Recipients now paying", ...(canMoney() ? ["Spent"] : []), "Latest"],
            givers.filter(([e, gs]) => match("gifts", e, gs[0].giver_name)).map(([e, gs]) => h("div", { class: "trow" }, h("span", { class: "ms-name" }, who(e, gs[0].giver_name)), h("span", {}, fmt(gs.length)),
              h("span", {}, fmt(gs.filter(g => g.recipient_status === "paid").length)), canMoney() ? h("span", {}, money(gs.reduce((n, g) => n + (g.amount_usd || 0), 0))) : null,
              h("span", {}, h("button", { type: "button", class: "plain", onclick: () => nav.go(gs[0].id) }, day(gs[0].bought_at))))))
          : list.length ? table("ms-gifts" + (canMoney() ? " money" : ""), ["Given", "Giver", "Recipient", "Gift", "Started", "Ends", "Recipient now", ...(canMoney() ? ["Amount"] : [])],
            list.map(g => h("div", { class: "trow" }, h("span", {}, h("button", { type: "button", class: "plain", onclick: () => nav.go(g.id) }, day(g.bought_at))),
              h("span", { class: "ms-name" }, who(g.giver, g.giver_name)), h("span", { class: "ms-name" }, who(g.recipient, g.recipient_name)),
              h("span", {}, giftKind(g)), h("span", {}, g.delivered_at ? day(g.delivered_at) : g.deliver_at ? `Set for ${day(g.deliver_at)}` : "Not yet"),
              h("span", {}, g.expires_on ? day(g.expires_on) : "Never"), h("span", {}, ghostLabel(g.recipient_status)),
              canMoney() ? h("span", {}, money(g.amount_usd)) : null))) : h("p", { class: "lbl" }, "No gifts match."),
        h("p", { class: "lbl ms-note" }, ["Gifts of one to twelve months bought through the site's member portal are kept by Ghost and aren't listed here.", sourceNote(d)].filter(Boolean).join(" "))));
  };
  put(el, head("Gifts", "Gift memberships bought on the site, and the one-year gifts lifetime members give.", h("div", { class: "actions" }, T().chip(), h("button", { type: "button", class: "btn quiet", onclick: nav.refresh }, "Refresh"))), box);
  paint();
}
// A person's use of the site: mo-admin's records beside MOOS's Activity
function useCard(title, email, name, status, u) {
  const e = engOf(email);
  return h("section", { class: "card rise" }, h("h2", {}, title), h("p", {}, who(email, name), h("span", { class: "lbl" }, ` ${email}`)),
    M.facts([["Now", ghostLabel(status)], ["Last site visit", ago(u.last_site_visit)], ["Faith Received questions, 30 days", u.tfr_questions_30 ? fmt(u.tfr_questions_30) : ""],
      ["Notification opens, 30 days", u.push_opens_30 ? fmt(u.push_opens_30) : ""], ["Devices with notifications", u.push_devices ? fmt(u.push_devices) : ""],
      ...(e ? [["Essays read", fmt(e[1] || 0)], ["Daily Liturgy days, 30 days", fmt(e[3] || 0)], ["Faith Received days, 30 days", fmt(e[5] || 0)], ["Emails opened", fmt(e[12] || 0)], ["Engagement", `${fmt(e[0] || 0)} of 100`]] : [])]));
}
const timeline = items => h("ol", { class: "ms-timeline" }, items.map(t => h("li", {}, h("span", { class: "lbl" }, day(t.at)), h("span", {}, t.what))));
function giftOne(el, d, nav) {
  const g = d.gift;
  put(el, nav.back,
    head(`${giftKind(g)} gift`, [`Given ${day(g.bought_at)}`, g.expires_on ? `ends ${day(g.expires_on)}` : "", canMoney() && g.amount_usd ? money(g.amount_usd) : ""].filter(Boolean).join(" · ")),
    h("div", { class: "ms-grid" },
      useCard("Giver", d.giver.email, g.giver_name, g.giver_status, d.giver),
      useCard("Recipient", d.recipient.email, g.recipient_name, g.recipient_status, d.recipient),
      h("section", { class: "card rise" }, h("h2", {}, "Timeline"), timeline(d.timeline)),
      g.message ? h("section", { class: "card rise" }, h("h2", {}, "Their note"), h("p", { class: "ms-quote" }, g.message)) : null,
      d.giver_gifts.length > 1 ? h("section", { class: "card rise ms-wide" }, h("h2", {}, `Everything this giver gave (${fmt(d.giver_gifts.length)})`),
        table("ms-mini", ["Given", "Recipient", "Gift", "Recipient now"], d.giver_gifts.map(x => h("div", { class: "trow" },
          h("span", {}, x.id === g.id ? day(x.bought_at) : h("button", { type: "button", class: "plain", onclick: () => nav.go(x.id) }, day(x.bought_at))),
          h("span", {}, who(x.recipient, x.recipient_name)), h("span", {}, giftKind(x)), h("span", {}, ghostLabel(x.recipient_status)))))) : null),
    sourceNote(d) ? h("p", { class: "lbl ms-note" }, sourceNote(d)) : null);
}

// ---------------------------------------------------------------- students
const STU_PICKS = [["all", "All"], ["pending", "Not paid yet"], ["active", "Active"], ["ending", "Ending in 30 days"], ["expired", "Ended"], ["converted", "Now paying full price"]];
const stuTests = {
  all: () => true, pending: s => s.status === "pending", active: s => s.status === "active", expired: s => s.status === "expired" || s.status === "cancelled",
  ending: s => { const u = daysUntil(s.expires_at); return s.status === "active" && u != null && u >= 0 && u <= 30; },
  converted: s => s.ghost_status === "paid",
};
const schoolKind = s => /seminar|theolog|divinity|bible/i.test(s || "") ? "Seminary" : /college|universit|institute/i.test(s || "") ? "College or university" : "Other";
const stuName = s => [s.first_name, s.last_name].filter(Boolean).join(" ");
// ---------------------------------------------------------------- student links and comps
// The old /admin/members/students/ page's buttons, through mo-admin (lib/member-programs.js) to mo-membership's studentAdmin:
// POST /students/link makes a short checkout link that works for 72 hours (copied, or emailed by the membership system with
// its fixed text), POST /students/comp gives a free year, GET and POST /students/approved list and remove approvals. A
// personal (non-school) address gets a link only once staff tick that they checked the person is a student; that approves
// the address, and removing the approval stops its links, sent ones included. The server checks all of it again.
const SCHOOL_RE = /@[^\s@]+\.(edu|ac\.[a-z]{2,3}|edu\.[a-z]{2,3})$/i;
const PLAN = { digital: "Digital, $20 a year", print: "Print and digital, $50 a year" };
const until = sec => new Date(sec * 1000).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
async function copyText(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
const linkLine = (out, r) => {
  const url = h("input", { type: "text", readonly: true, value: r.url, "aria-label": "Student link", onfocus: e => e.target.select() });
  put(out, r.emailed ? h("p", { class: "ms-ok" }, `Emailed to ${r.email}. The link works until ${until(r.expires_at)}.`) : null,
    h("div", { class: "ms-linkrow" }, url, h("button", { type: "button", class: "btn", onclick: async () => toast(await copyText(r.url) ? "Link copied" : "Couldn't copy. Select the link and copy it.") }, icon("copy"), "Copy")),
    r.emailed ? null : h("p", { class: "lbl" }, `Works until ${until(r.expires_at)}.`));
};
const errLine = (out, e, r) => { put(out, h("p", { class: "ms-err", role: "alert" }, errText(e))); if (r?.url) linkLine(out.appendChild(h("div")), r); };
async function makeLink(body, send, out, btns) {
  btns.forEach(b => { b.disabled = true; });
  put(out, h("p", { class: "lbl" }, send ? "Sending…" : "Making the link…"));
  try {
    const r = await T().api("/students/link", { method: "POST", body: { ...body, send_email: send } });
    linkLine(out, r);
    if (send) toast(`Link emailed to ${r.email}`);
    else if (await copyText(r.url)) toast("Link copied");
    if (r.staff_approved) delete MEM.approved;
    return r;
  } catch (e) { errLine(out, e, e?.data); }
  finally { btns.forEach(b => { b.disabled = false; }); }
}
async function comp(body, out, btns, nav) {
  if (!confirm(`Give ${body.email} a free year as a student (${PLAN[body.variant] ? PLAN[body.variant].split(",")[0].toLowerCase() : "digital"})? No payment is taken.`)) return;
  btns.forEach(b => { b.disabled = true; });
  try { await T().api("/students/comp", { method: "POST", body }); toast(`${body.email} has a free year`); nav.refresh(); }
  catch (e) { errLine(out, e); btns.forEach(b => { b.disabled = false; }); }
}
function sendCard(nav) {
  const f = MEM.form ??= { email: "", variant: "digital", first_name: "", last_name: "", school: "", grad_year: "", checked: false };
  const out = h("div", { class: "ms-out", "aria-live": "polite" });
  const input = (k, label, attrs = {}) => h("label", { class: "ms-field" }, h("span", { class: "lbl" }, label),
    h("input", { type: "text", value: f[k], ...attrs, oninput: e => { f[k] = e.target.value; if (k === "email") { f.checked = false; box.checked = false; paintCheck(); } } }));
  const box = h("input", { type: "checkbox", checked: f.checked, onchange: e => { f.checked = e.target.checked; } });
  const check = h("label", { class: "toggle ms-check" }, box, "Not a school email. I've checked they're a student.");
  const paintCheck = () => { check.hidden = !f.email.includes("@") || SCHOOL_RE.test(f.email.trim()); };
  paintCheck();
  const body = () => {
    const email = f.email.trim().toLowerCase();
    return { email, variant: f.variant, ...Object.fromEntries(["first_name", "last_name", "school"].map(k => [k, f[k].trim()]).filter(([, v]) => v)), ...(f.grad_year.trim() ? { grad_year: f.grad_year.trim() } : {}),
      ...(!SCHOOL_RE.test(email) && f.checked ? { approve: true } : {}) };
  };
  const ready = () => {
    const b = body();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) { put(out, h("p", { class: "ms-err", role: "alert" }, "Enter their email address.")); return null; }
    if (b.grad_year && !/^\d{4}$/.test(b.grad_year)) { put(out, h("p", { class: "ms-err", role: "alert" }, "The graduation year is four digits.")); return null; }
    return b;
  };
  // The tick vouches for one address: it clears once that address has its link
  const send = async (b, mail) => { if (await makeLink(b, mail, out, btns)) { f.checked = false; box.checked = false; } };
  const copyBtn = h("button", { type: "button", class: "btn solid", onclick: () => { const b = ready(); if (b) send(b, false); } }, icon("copy"), "Copy a link");
  const mailBtn = h("button", { type: "button", class: "btn", onclick: () => { const b = ready(); if (b && confirm(`Email ${b.email} their link?`)) send(b, true); } }, "Email it to them");
  const compBtn = h("button", { type: "button", class: "btn quiet", onclick: () => { const b = ready(); if (b) { delete b.approve; comp(b, out, btns, nav); } } }, "Give a free year");
  const btns = [copyBtn, mailBtn, compBtn];
  return h("section", { class: "card rise ms-send" }, h("h2", {}, "Send a student link"),
    h("div", { class: "ms-fields" }, input("email", "Email", { inputmode: "email", autocomplete: "off", spellcheck: "false" }),
      h("label", { class: "ms-field" }, h("span", { class: "lbl" }, "Plan"), h("select", { onchange: e => { f.variant = e.target.value; } },
        Object.entries(PLAN).map(([v, l]) => h("option", { value: v, selected: f.variant === v }, l)))),
      input("first_name", "First name"), input("last_name", "Last name"), input("school", "School"), input("grad_year", "Graduates", { inputmode: "numeric", maxlength: 4 })),
    check, h("div", { class: "actions" }, ...btns), out);
}
function pendingCard(list, nav) {
  if (!list.length) return null;
  return h("section", { class: "card rise" }, h("h2", {}, `Not paid yet (${fmt(list.length)})`),
    h("ul", { class: "ms-pending" }, list.map(s => {
      const out = h("div", { class: "ms-out", "aria-live": "polite" });
      const body = { email: s.email, variant: s.variant || "digital" };
      const b1 = h("button", { type: "button", class: "btn", onclick: () => makeLink(body, false, out, bs) }, icon("copy"), "Copy link");
      const b2 = h("button", { type: "button", class: "btn quiet", onclick: () => { if (confirm(`Email ${s.email} their link?`)) makeLink(body, true, out, bs); } }, "Email link");
      const b3 = h("button", { type: "button", class: "btn quiet", onclick: () => comp({ ...body, first_name: s.first_name || "", last_name: s.last_name || "", school: s.school || "", ...(s.grad_year ? { grad_year: String(s.grad_year) } : {}) }, out, bs, nav) }, "Free year");
      const bs = [b1, b2, b3];
      return h("li", {}, h("div", { class: "ms-name" }, h("button", { type: "button", class: "plain", onclick: () => nav.go(s.id) }, stuName(s) || s.email),
        h("span", { class: "lbl" }, [s.email, s.school, s.variant === "print" ? "Print" : "Digital", ago(s.started_at)].filter(Boolean).join(" · "))),
        h("div", { class: "actions" }, ...bs), out);
    })));
}
function approvedCard() {
  const card = h("section", { class: "card rise" });
  const paint = () => {
    const a = MEM.approved;
    if (!a) { put(card, h("h2", {}, "Approved personal addresses"), h("div", { class: "skel", style: "height: 40px" })); T().api("/students/approved").then(d => { MEM.approved = { list: d.approved || [] }; }, e => { MEM.approved = { error: errText(e) }; }).then(paint); return; }
    if (a.error) return put(card, h("h2", {}, "Approved personal addresses"), h("p", { class: "ms-err" }, a.error), h("button", { type: "button", class: "btn", onclick: () => { delete MEM.approved; paint(); } }, "Try again"));
    put(card, h("h2", {}, `Approved personal addresses (${fmt(a.list.length)})`),
      a.list.length ? h("ul", { class: "ms-pending" }, a.list.map(x => h("li", {},
        h("div", { class: "ms-name" }, h("span", {}, x.email), h("span", { class: "lbl" }, x.source === "secret" ? "On the STUDENT_APPROVED_EMAILS secret" : [x.by ? `Approved by ${x.by}` : "Approved", day(x.at)].filter(Boolean).join(" · "))),
        x.source === "secret" ? null : h("div", { class: "actions" }, h("button", { type: "button", class: "btn quiet", onclick: async e => {
          const btn = e.currentTarget;
          if (!confirm(`Remove ${x.email}? Links already sent to this address stop working.`)) return;
          btn.disabled = true;
          try { await T().api("/students/approved/remove", { method: "POST", body: { email: x.email } }); toast(`${x.email} removed`); delete MEM.approved; paint(); }
          catch (err) { toast(errText(err)); btn.disabled = false; }
        } }, "Remove"))))) : h("p", { class: "lbl" }, "None yet."));
  };
  paint();
  return card;
}
function studentList(el, d, nav) {
  const box = h("div", { class: "ms-stack" });
  MEM.pick.students ??= "active"; MEM.pick.studentsBy ??= "people";
  const all = d.students;
  const active = all.filter(s => s.status === "active"), ended = all.filter(stuTests.expired);
  const kinds = ["Seminary", "College or university", "Other"].map(k => [k, active.filter(s => schoolKind(s.school) === k).length]);
  const tiles = h("div", { class: "tiles" }, tile("Active students", fmt(active.length), kinds.filter(([, n]) => n).map(([k, n]) => `${fmt(n)} ${k.toLowerCase()}`).join(", "), 0),
    tile("Not paid yet", fmt(all.filter(stuTests.pending).length), "Confirmed their school email, then stopped", 1),
    tile("Ending in 30 days", fmt(all.filter(stuTests.ending).length), null, 2),
    tile("Paying full price after", ended.length ? `${Math.round(ended.filter(s => s.ghost_status === "paid").length / ended.length * 100)}%` : "None ended yet", ended.length ? `${fmt(ended.filter(s => s.ghost_status === "paid").length)} of ${fmt(ended.length)} whose student membership ended` : null, 3),
    canMoney() ? tile("Revenue", money(all.reduce((n, s) => n + (s.amount_usd || 0), 0)), "Latest payment each, from Stripe", 4) : null);
  const paint = () => {
    const list = all.filter(s => stuTests[MEM.pick.students](s) && match("students", s.email, stuName(s), s.school));
    const schools = [...all.reduce((m, s) => { const k = (s.school || "No school given").trim(); const r = m.get(k) || { all: 0, active: 0, paying: 0 }; r.all++; if (s.status === "active") r.active++; if (s.ghost_status === "paid") r.paying++; return m.set(k, r); }, new Map())].sort((a, b) => b[1].all - a[1].all);
    put(box,
      h("section", { class: "card rise" },
        h("div", { class: "ms-bar" }, M.chipset([["people", "Students"], ["schools", "By school"]], MEM.pick.studentsBy, v => { MEM.pick.studentsBy = v; paint(); }),
          MEM.pick.studentsBy === "people" ? M.chipset(STU_PICKS, MEM.pick.students, v => { MEM.pick.students = v; paint(); }) : null, search("students", "Search students and schools", paint)),
        MEM.pick.studentsBy === "schools"
          ? table("ms-schools", ["School", "Kind", "Students", "Active", "Now paying full price"], schools.filter(([k]) => match("students", k)).map(([k, r]) => h("div", { class: "trow" },
            h("span", { class: "ms-name" }, k), h("span", {}, schoolKind(k)), h("span", {}, fmt(r.all)), h("span", {}, fmt(r.active)), h("span", {}, fmt(r.paying)))))
          : list.length ? table("ms-students", ["Name", "School", "Plan", "Graduates", "Started", "Ends", "Status", "Last site visit"], list.map(s => h("div", { class: "trow" },
            h("span", { class: "ms-name" }, h("button", { type: "button", class: "plain", onclick: () => nav.go(s.id) }, stuName(s) || s.email), h("span", { class: "lbl" }, s.email)),
            h("span", {}, s.school || ""), h("span", {}, s.variant === "print" ? "Print" : "Digital"), h("span", {}, s.grad_year ? String(s.grad_year) : ""),
            h("span", {}, day(s.started_at)), h("span", {}, day(s.expires_at)),
            h("span", {}, s.ghost_status === "paid" && s.status !== "active" ? "Paying full price" : { pending: "Not paid yet", active: "Active", expired: "Ended", cancelled: "Cancelled" }[s.status] || s.status),
            h("span", {}, ago(s.last_site_visit))))) : h("p", { class: "lbl" }, "No students match."),
        sourceNote(d) ? h("p", { class: "lbl ms-note" }, sourceNote(d)) : null));
  };
  put(el, head("Students", "Student memberships: a confirmed school email address and a yearly payment.", h("div", { class: "actions" }, T().chip(), h("button", { type: "button", class: "btn quiet", onclick: nav.refresh }, "Refresh"))),
    tiles, h("div", { class: "ms-grid" }, sendCard(nav), pendingCard(all.filter(stuTests.pending), nav)), box, approvedCard());
  paint();
}
// A link to pay (or renew) for one student on file, or a free year
function oneActions(s, nav) {
  const out = h("div", { class: "ms-out", "aria-live": "polite" });
  const body = { email: s.email, variant: s.variant || "digital" };
  const bs = [];
  bs.push(h("button", { type: "button", class: "btn solid", onclick: () => makeLink(body, false, out, bs) }, icon("copy"), "Copy a link"),
    h("button", { type: "button", class: "btn", onclick: () => { if (confirm(`Email ${s.email} their link?`)) makeLink(body, true, out, bs); } }, "Email it to them"),
    h("button", { type: "button", class: "btn quiet", onclick: () => comp({ ...body, first_name: s.first_name || "", last_name: s.last_name || "", school: s.school || "", ...(s.grad_year ? { grad_year: String(s.grad_year) } : {}) }, out, bs, nav) }, "Give a free year"));
  return h("section", { class: "card rise" }, h("h2", {}, s.status === "pending" ? "Send their link" : "Renew"), h("div", { class: "actions" }, ...bs), out);
}
function studentOne(el, d, nav) {
  const s = d.student;
  put(el, nav.back,
    head(stuName(s) || s.email, [s.school, s.grad_year ? `Graduates ${s.grad_year}` : "", s.variant === "print" ? "Print and digital" : "Digital", canMoney() && s.amount_usd ? money(s.amount_usd) : ""].filter(Boolean).join(" · ")),
    h("div", { class: "ms-grid" },
      useCard("Their use of the site", s.email, stuName(s), s.ghost_status, d.activity),
      h("section", { class: "card rise" }, h("h2", {}, "Timeline"), timeline(d.timeline),
        h("p", { class: "lbl" }, "Only the latest school email confirmation is kept, so earlier ones don't show.")),
      h("section", { class: "card rise" }, h("h2", {}, "Membership"), M.facts([["Status", { pending: "Not paid yet", active: "Active", expired: "Ended", cancelled: "Cancelled" }[s.status] || s.status],
        ["School", s.school || ""], ["Kind of school", s.school ? schoolKind(s.school) : ""], ["Ends", day(s.expires_at)], ["Now in Ghost", ghostLabel(s.ghost_status)]])),
      s.status === "active" ? null : oneActions(s, nav)),
    sourceNote(d) ? h("p", { class: "lbl ms-note" }, sourceNote(d)) : null);
}

// ---------------------------------------------------------------- register
const ICON = {
  orgs: '<path d="M3 21h18"/><path d="M5 21V8l7-4 7 4v13"/><path d="M9 21v-5h6v5"/><path d="M9 11h.01M15 11h.01"/>',
  groups: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19c.7-3 2.9-4.6 5.5-4.6s4.8 1.6 5.5 4.6"/><path d="M13.5 15c.8-.4 1.6-.6 2.5-.6 2.6 0 4.8 1.6 5.5 4.6"/>',
  gifts: '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M3 12h18M12 8v13"/><path d="M12 8c-1.5-3-5-4-5.5-2S9 8 12 8c3 0 6-.5 5.5-2.5S13.5 5 12 8z"/>',
  students: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 9v6"/>',
};
function boot() {
  if (!M.tools?.api) return void setTimeout(boot, 60);
  M.addView("orgs", "Organizations", view("orgs", "Organizations", orgList("institution"), orgOne("institution")), { group: "people", icon: ICON.orgs });
  M.addView("groups", "Groups", view("groups", "Groups", orgList("group"), orgOne("group")), { group: "people", icon: ICON.groups });
  M.addView("gifts", "Gifts", view("gifts", "Gifts", giftList, giftOne), { group: "people", icon: ICON.gifts });
  M.addView("students", "Students", view("students", "Students", studentList, studentOne), { group: "people", icon: ICON.students });
}
boot();

document.head.append(h("style", { id: "ms-style" }, `
.view.ms { max-width: 1320px; gap: 32px }
.ms .btn { font-weight: 400 }
.ms-title { display: grid; gap: 8px } .ms-title p { margin: 0; max-width: 640px }
.ms .tiles { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)) }
.ms-sub { font-size: 14px }
.ms-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin-bottom: 16px }
.ms-bar input[type="search"] { flex: 1 1 220px; max-width: 360px; margin-left: auto }
.ms-back { display: inline-flex; align-items: center; gap: 8px; justify-self: start; color: var(--muted); font-size: 15px } .ms-back:hover { color: var(--accent) } .ms-back svg { width: 16px; height: 16px }
.ms-table { display: grid; overflow-x: auto }
.ms-table .trow { min-width: 0; gap: 12px }
.ms-stack { display: grid; gap: 32px }
.ms-orgs .trow { grid-template-columns: minmax(170px, 1.6fr) 64px 48px 64px 72px 64px 72px 104px 96px 150px }
.ms-groups .trow { grid-template-columns: minmax(200px, 1.6fr) 72px 64px 88px 112px 168px }
.ms-members .trow { grid-template-columns: minmax(200px, 1.6fr) 104px 112px 88px 112px 96px 96px }
.ms-members.ms-act .trow { grid-template-columns: minmax(160px, 1.4fr) 100px 96px 64px 72px 72px 64px 64px 64px 100px }
.ms-gifts .trow { grid-template-columns: 112px minmax(140px, 1fr) minmax(140px, 1fr) 150px 112px 112px 96px }
.ms-gifts.money .trow { grid-template-columns: 112px minmax(140px, 1fr) minmax(140px, 1fr) 150px 112px 112px 96px 80px }
.ms-givers .trow { grid-template-columns: minmax(200px, 1fr) 72px 120px 96px 112px }
.ms-students .trow { grid-template-columns: minmax(180px, 1.3fr) minmax(140px, 1fr) 64px 72px 100px 100px 104px 96px }
.ms-schools .trow { grid-template-columns: minmax(200px, 1fr) 160px 88px 72px 120px }
.ms-mini .trow { grid-template-columns: 112px minmax(140px, 1fr) 180px 112px }
.ms-table.ms-gifts .trow > *, .ms-table.ms-students .trow > *, .ms-table.ms-schools .trow > *, .ms-table.ms-mini .trow > * { text-align: left }
.ms-table .trow > :first-child, .ms-name { text-align: left }
.ms-name { display: grid; gap: 2px; min-width: 0 } .ms-name .lbl { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.ms-name > button, .ms-who { justify-self: start; text-align: left; color: var(--ink) } .ms-name > button:hover, a.ms-who:hover, button.ms-who:hover { color: var(--accent) }
.ms-gone { opacity: .55 }
.ms-eng { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center }
.ms-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; align-items: start }
.ms-wide { grid-column: 1 / -1 }
.ms-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none } .ms-list li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px }
.ms-timeline { display: grid; margin: 0; padding: 0; list-style: none }
.ms-timeline li { display: grid; grid-template-columns: 112px minmax(0, 1fr) auto; gap: 16px; padding: 12px 0; border-top: 1px solid var(--rule) }
.ms-timeline li:first-child { border-top: 0 }
.ms-timeline .ms-talk { display: block }
.ms-quote { margin: 0; white-space: pre-wrap }
.ms-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; margin-bottom: 16px }
.ms-field { display: grid; gap: 6px; min-width: 0 } .ms-field input, .ms-field select { width: 100% }
.ms-check { margin-bottom: 16px } .ms-check[hidden] { display: none }
.ms-out { display: grid; gap: 8px; margin-top: 14px } .ms-out:empty { display: none } .ms-out p { margin: 0 }
.ms-linkrow { display: flex; gap: 10px } .ms-linkrow input { flex: 1 1 auto; min-width: 0 }
.ms-err { color: var(--alert) } .ms-ok { color: var(--ink) }
.ms-pending { display: grid; margin: 0; padding: 0; list-style: none }
.ms-pending li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px 16px; align-items: center; padding: 14px 0; border-top: 1px solid var(--rule) }
.ms-grid .ms-pending li { grid-template-columns: minmax(0, 1fr) }
.ms-pending li:first-child { border-top: 0; padding-top: 0 } .ms-pending li > .ms-out { grid-column: 1 / -1; margin-top: 0 }
.ms .actions .btn { display: inline-flex; align-items: center; gap: 7px } .ms .actions .btn svg { width: 15px; height: 15px }
.ms-note { margin: 16px 0 0; font-size: 14px }
@media (max-width: 1020px) { .ms-grid { grid-template-columns: minmax(0, 1fr) } }
@media (max-width: 760px) {
  .ms-bar input[type="search"] { max-width: none; margin-left: 0 }
  .ms-table .trow.th { display: none }
  .ms-table .trow, .ms-orgs .trow, .ms-groups .trow, .ms-members .trow, .ms-members.ms-act .trow, .ms-gifts .trow, .ms-gifts.money .trow, .ms-givers .trow, .ms-students .trow, .ms-schools .trow, .ms-mini .trow {
    grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; padding: 12px 0 }
  .ms-table .trow:not(.th) > * { text-align: left; font-size: 14px }
  .ms-table .trow:not(.th) > :nth-child(n+3) { display: block }
  .ms-table .trow:not(.th) > :not(:first-child)::before { content: attr(data-l); display: block; color: var(--muted); font-size: 12px }
  .ms-table .trow > :first-child { grid-column: 1 / -1; font-size: 16px }
  .ms-timeline li { grid-template-columns: 1fr; gap: 2px }
  .ms-fields, .ms-pending li { grid-template-columns: minmax(0, 1fr) }
  .ms-linkrow { flex-wrap: wrap } .ms-linkrow input { flex-basis: 100% }
}
`));
