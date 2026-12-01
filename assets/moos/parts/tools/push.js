// MOOS Tools: Push notifications. Write one notification and send it to every device that has the site on its Home
// Screen with "News and announcements" turned on, after seeing how many it will reach. mo-admin, through the bridge:
//   GET /push/stats    devices_total, devices_announcements, people_announcements, by_device, home_screen, kit_used_app, recent
//   POST /push/send    { title, body, url, audience: "test_self" | "announcements", confirm } -> { queued }
//   GET /push/opens?nid=   who opened one notification: { opened: [{ email, at, device }], delivered_count, opened_count }
// Stats carry delivered and opened per send (blank for sends from before tracking began) and the automatic sends in
// auto[]. Who opened is people's emails: fetched when a send is opened and kept in this page's memory only.
//   GET /push/scheduled, POST /push/scheduled/cancel { id }, PUT /push/scheduled { id, title, body, url, send_at }:
//   POST /push/count { emails } -> { devices, people }: a segment's reach. A segment is people MOOS picks (a ready one,
//   a survey answer or any list this person may see, so gated data stays gated); it is sent as audience "segment" with
//   their lower-cased emails and its label. A scheduled segment keeps the emails it was scheduled with.
//   a send to everyone can carry send_at (2 minutes to 60 days ahead), picked in this computer's time zone.
// confirm is the device count Ian was shown. If it no longer matches, mo-admin answers count_changed with the new
// count and nothing is sent, so a send never reaches more devices than the confirmation said.
const M = window.MOOS;
const { h, put, fmt, toast, icon } = M;
const T = () => M.tools;

const TITLE_MAX = 60, BODY_MAX = 180;
const ICON_URL = "https://mereorthodoxy.com/assets/images/app/icon-180.png";
const DEVICE = { ios: "iPhone and iPad", iphone: "iPhone", ipad: "iPad", android: "Android", mac: "Mac", macos: "Mac", windows: "Windows", desktop: "Computer", other: "Other" };
const AUDIENCE = { test_self: "Test to my phone", announcements: "News and announcements" };
const PREFS = [["essays", "New essays"], ["liturgy", "Daily Liturgy"], ["podcasts", "New podcast episodes"], ["announcements", "News and announcements"]];
const KIND = { essay: "Essays", liturgy: "Daily Liturgy", episode: "Episodes" };
const FIELD_ERRORS = {
  invalid_title: ["title", `The title needs 1 to ${TITLE_MAX} characters.`],
  invalid_body: ["body", `The message needs 1 to ${BODY_MAX} characters.`],
  invalid_url: ["link", "The site didn't accept that link. Use a page on mereorthodoxy.com."],
  invalid_send_at: ["when", "Pick a time from 2 minutes to 60 days from now."],
};
const RATE_LIMITED = "Too many sends in a short time. Wait a few minutes and try again.";

// Kept while MOOS is open, so a draft survives a trip to another view. Memory only.
const S = { phase: "loading", error: "", stats: null, title: "", body: "", link: "", fieldErr: {}, note: null, busy: "",
  later: false, date: "", time: "07:00", editing: null, sched: null, schedError: "", seg: "all", segQ: "", segA: "", segCount: null };

const count = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const errText = e => String(e?.message || "Something went wrong");
const errCode = e => e?.data?.error || e?.code;
const when = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const who = s => String(s || "").split("@")[0];
const num = v => v == null ? "" : fmt(v);
const rate = r => r.delivered == null ? "" : r.delivered ? `${Math.round(r.opened / r.delivered * 100)}%` : "n/a";

function linkError(v) {
  v = v.trim();
  if (!v || /^\/(?!\/)\S*$/.test(v)) return "";
  const bad = "Use a path like /daily-liturgy/read/ or a mereorthodoxy.com address.";
  let u;
  try { u = new URL(v); } catch { return bad; }
  return u.protocol === "https:" && u.hostname === "mereorthodoxy.com" && !u.username && !u.password ? "" : bad;
}
// ---------------------------------------------------------------- scheduling, in this computer's time zone
const pad = n => String(n).padStart(2, "0");
const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tomorrow = () => dayOf(new Date(Date.now() + 864e5));
const ZONE = (new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" }).formatToParts(new Date()).find(p => p.type === "timeZoneName")?.value || "").replace(/ Time$/, " time");
const atLabel = iso => { const d = new Date(iso); return `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`; };
// The picked day and time as ISO with this computer's UTC offset on that day
function sendAt() {
  const d = new Date(`${S.date}T${S.time}:00`);
  if (!S.date || !/^\d\d:\d\d$/.test(S.time) || isNaN(d)) return "";
  const o = -d.getTimezoneOffset(), a = Math.abs(o);
  return `${S.date}T${S.time}:00${o < 0 ? "-" : "+"}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}
function whenError() {
  if (!S.later) return "";
  const at = sendAt();
  if (!at) return "Pick a day and a time.";
  const ms = new Date(at) - Date.now();
  return ms < 120e3 ? "Pick a time at least 2 minutes from now." : ms > 60 * 864e5 ? "Pick a time within 60 days." : "";
}
const ready = () => S.title.trim() && S.body.trim() && !linkError(S.link) && !whenError();
const payload = audience => ({ title: S.title.trim(), body: S.body.trim(), url: S.link.trim() || "/", audience });
const clearDraft = () => { S.title = S.body = S.link = ""; S.fieldErr = {}; S.editing = null; S.later = false; S.date = tomorrow(); S.time = "07:00"; S.seg = "all"; S.segQ = S.segA = ""; S.segCount = null; };

// ---------------------------------------------------------------- segments
const SURVEY = [["role", "Role"], ["denomination", "Church"], ["age", "Age"], ["gender", "Gender"], ["interests", "Interests"], ["heard_about", "Heard about Mere O"], ["join_reasons", "Joined for"]];
// Several answers to one question arrive as a JSON list
const answersOf = v => { if (typeof v === "string" && v.startsWith("[")) { try { return JSON.parse(v); } catch { return [v]; } } return v ? [String(v)] : []; };
const surveyOf = p => M.actOf(p)?.survey;
// Lapsing: set to end, or renewing within 30 days (the Renews filter's data, which only Finances access receives)
const lapsing = p => { const r = M.renewOf(p); return !!r && (r[3] === "ending" || r[0] <= dayOf(new Date(Date.now() + 30 * 864e5))); };
const READY = [["members", "Paid members"], ["subscribers", "Free subscribers"], ["lapsing", "Lapsing"], ["engaged", "Power users"],
  ["liturgy-users", "Daily Liturgy readers"], ["tfr-users", "The Faith Received readers"], ["podcast-listeners", "Podcast listeners"]];
// What this person may pick: ready segments, survey questions and lists, each with its test
function choices() {
  const groups = M.listGroups(), byId = new Map(groups.flatMap(([, ls]) => ls).map(l => [l.id, l]));
  const ready = READY.map(([id, label]) => id === "lapsing" ? M.S.renew && ["r:lapsing", label, lapsing] : byId.has(id) && [`r:${id}`, label, byId.get(id).test]).filter(Boolean);
  return { ready, survey: !!M.S.activity, groups: groups.map(([title, ls]) => [title, ls.map(l => [`l:${l.id}`, l.name, l.test])]) };
}
function segment() {
  if (S.seg === "all") return null;
  if (S.seg === "s") {
    const q = SURVEY.find(([k]) => k === S.segQ);
    return q && S.segA && M.S.activity ? { label: `${q[1]}: ${S.segA} (survey)`, test: p => answersOf(surveyOf(p)?.[S.segQ]).includes(S.segA) } : null;
  }
  const c = choices(), hit = [...c.ready, ...c.groups.flatMap(([, ls]) => ls)].find(([k]) => k === S.seg);
  return hit ? { label: hit[1], test: hit[2] } : null;
}
const segKey = () => [S.seg, S.segQ, S.segA, M.S.version].join("|");
async function countSegment() {
  const seg = segment();
  if (!seg) { S.segCount = null; ui?.audience(); ui?.actions(); return; }
  const key = segKey(), people = M.S.people.filter(seg.test);
  const emails = [...new Set(people.flatMap(p => p.e).map(e => String(e).toLowerCase()))];
  S.segCount = { key, label: seg.label, size: people.length, emails, phase: "loading" };
  ui?.audience(); ui?.actions();
  try {
    const r = await T().api("/push/count", { method: "POST", body: { emails } });
    if (S.segCount?.key === key) Object.assign(S.segCount, { phase: "ready", devices: r.devices, people: r.people });
  } catch (e) { if (S.segCount?.key === key) Object.assign(S.segCount, { phase: "error", error: errText(e) }); }
  ui?.audience(); ui?.actions();
}
// Who a send to everyone, or to the picked segment, reaches now (null while a segment is being counted)
function target() {
  if (S.seg === "all") return S.stats && { devices: S.stats.devices_announcements, people: S.stats.people_announcements, label: "" };
  const c = S.segCount;
  return c?.phase === "ready" ? { devices: c.devices, people: c.people, label: c.label } : null;
}

async function loadScheduled() {
  try { S.sched = (await T().api("/push/scheduled")).scheduled; S.schedError = ""; }
  catch (e) { S.schedError = errText(e); }
  ui?.scheduled();
}
function editScheduled(r) {
  const d = new Date(r.send_at);
  Object.assign(S, { editing: r, title: r.title, body: r.body, link: r.url === "/" ? "" : r.url, later: true, date: dayOf(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, fieldErr: {}, note: null });
  ui?.fields(); ui?.actions();
  document.getElementById("pu-title")?.focus();
}
async function saveScheduled() {
  S.busy = "save"; S.note = null; S.fieldErr = {}; ui?.actions();
  try {
    await T().api("/push/scheduled", { method: "PUT", body: { id: S.editing.id, title: S.title.trim(), body: S.body.trim(), url: S.link.trim() || "/", send_at: sendAt() } });
    const at = sendAt();
    clearDraft();
    S.note = ["ok", `Changes saved. It sends on ${atLabel(at)}.`];
    loadScheduled();
  } catch (e) { failed(e, "Not saved."); }
  S.busy = ""; ui?.fields(); ui?.actions();
}
async function cancelScheduled(r) {
  if (!(await M.emailKit.ask(`"${r.title}" won't go out on ${atLabel(r.send_at)}.`, { ok: "Cancel it", cancel: "Keep it", danger: true, title: "Cancel this notification?" }))) return;
  try {
    await T().api("/push/scheduled/cancel", { method: "POST", body: { id: r.id } });
    if (S.editing?.id === r.id) { clearDraft(); ui?.fields(); ui?.actions(); }
    toast("Canceled");
    loadScheduled();
  } catch (e) { toast(`Not canceled. ${errText(e)}`); }
}

// The page can't load a picture from the web itself; the bridge hands the icon over as a data: URL.
let iconSrc = "";
function appIcon() {
  const el = h("span", { class: "pu-icon", "aria-hidden": "true" }, iconSrc ? h("img", { src: iconSrc, alt: "" }) : "MO");
  if (!iconSrc) T().image(ICON_URL).then(src => { iconSrc = src; document.querySelectorAll(".pu-icon").forEach(i => put(i, h("img", { src, alt: "" }))); },
    e => console.warn("Push: the app icon didn't load, showing the MO mark instead.", e.message));
  return el;
}
// The notification as an iPhone shows it on the lock screen
// (a draft shows placeholders for what isn't written yet; a sent one shows only what it had)
const notice = (title = S.title.trim(), body = S.body.trim(), draft = true) => h("div", { class: "pu-notice" }, appIcon(),
  h("div", { class: "pu-ntext" },
    h("div", { class: "pu-nhead" }, h("span", {}, "Mere O"), h("span", {}, "now")),
    h("div", { class: "pu-ntitle" + (title ? "" : " pu-ph") }, title || "Title"),
    draft || body ? h("div", { class: "pu-nbody" + (body ? "" : " pu-ph") }, body || "Message") : null));

// ---------------------------------------------------------------- who opened one send
let pmap = null, pkey = "";
function personOf(email) {
  const P = M.S, e = String(email || "").toLowerCase();
  if (!e || !P.people?.length) return null;
  const key = `${P.version}:${P.people.length}`;
  if (key !== pkey) { pkey = key; pmap = new Map(); for (const p of P.people) for (const x of p.e || []) pmap.set(String(x).toLowerCase(), p); }
  return pmap.get(e) || null;
}
// Their MOOS contact when MOOS has them; otherwise a search for the email
function person(email) {
  const p = personOf(email), name = p?.n || email;
  if (!M.can("contacts")) return h("span", { class: "pu-pname" }, name);
  if (p) return h("a", { class: "pu-pname", href: "#p-" + p.id, title: "Open their contact in MOOS" }, name);
  return h("button", { type: "button", class: "plain pu-pname", title: "Search MOOS for this email", onclick: () => M.showPeople({ q: email }) }, name);
}
const csvCell = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
async function download(name, rows) {
  if (!M.can("export")) return toast("Downloads aren't part of your access");
  const dl = await M.use("downloads");
  if (!dl) return toast("Downloads aren't available here");
  try { await dl.save({ filename: `${name.replace(/[^\w ,.-]+/g, "").trim().slice(0, 80) || "Push"} ${M.localDay()}.csv`, data: rows.map(r => r.map(csvCell).join(",")).join("\r\n") }); }
  catch (e) { if (e?.code !== "declined") toast("Couldn't save the file"); }
}
async function copyEmails(list) {
  if (!M.can("export")) return toast("Copying emails isn't part of your access");
  const emails = [...new Set(list.map(o => o.email))];
  try { await navigator.clipboard.writeText(emails.join(", ")); toast(`Copied ${count(emails.length, "email", "emails")}`); }
  catch { toast("Couldn't copy. Download the CSV instead."); }
}

// One right-hand panel at a time. Opening a contact (a hash change) closes it.
let closeDetail = () => {};
function openDrawer(label) {
  closeDetail();
  const body = h("div", { class: "pu-dbody" });
  const panel = h("aside", { class: "pu-drawer", role: "dialog", "aria-modal": "true", "aria-label": label, tabindex: "-1" },
    h("button", { type: "button", class: "x pu-dclose", "aria-label": "Close", onclick: () => closeDetail() }, icon("x")), body);
  const scrim = h("div", { class: "pu-dscrim", onclick: () => closeDetail() });
  const key = e => { if (e.key === "Escape" && !document.querySelector(".eb-ask")) closeDetail(); };
  closeDetail = () => { removeEventListener("keydown", key); removeEventListener("hashchange", closeDetail); panel.remove(); scrim.remove(); closeDetail = () => {}; };
  document.body.append(scrim, panel);
  addEventListener("keydown", key); addEventListener("hashchange", closeDetail);
  panel.focus();
  return { body, panel };
}
// list() is what is on screen when the button is pressed (a search narrows it)
const exportButtons = (list, name, rows) => list().length ? h("div", { class: "actions" },
  h("button", { type: "button", class: "btn quiet", onclick: () => copyEmails(list()) }, icon("copy"), "Copy emails"),
  h("button", { type: "button", class: "btn quiet", onclick: () => download(name, rows()) }, "Download CSV")) : null;

// Who has a kind of notification on (pref null: anything at all)
const clock = t => { const m = /^(\d\d):(\d\d)/.exec(t || ""); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? "AM" : "PM"}` : ""; };
const city = tz => String(tz || "").split("/").pop().replace(/_/g, " ");
function openSubscribers(pref, label) {
  const { body, panel } = openDrawer(label);
  const st = { phase: "loading", people: [], error: "", q: "" };
  const search = h("input", { type: "search", placeholder: "Search names and emails", "aria-label": "Search" });
  const list = h("div");
  search.addEventListener("input", () => { st.q = search.value.trim().toLowerCase(); paintList(); });
  const prefsOf = r => PREFS.filter(([k]) => r.devices.some(d => d[k]));
  const since = r => r.devices.map(d => d.created_at).sort()[0];
  const liturgy = r => { const d = r.devices.find(x => x.liturgy && x.liturgy_time); return d ? `${clock(d.liturgy_time)}${d.tz ? `, ${city(d.tz)} time` : ""}` : ""; };
  const shown = () => st.people.filter(r => !st.q || r.email.toLowerCase().includes(st.q) || (personOf(r.email)?.n || "").toLowerCase().includes(st.q));
  const rows = () => [["Name", "Email", "Notifications", "Daily Liturgy time", "Devices", "Turned on"],
    ...shown().map(r => [personOf(r.email)?.n || "", r.email, prefsOf(r).map(([, l]) => l).join("; "), liturgy(r), r.devices.map(d => DEVICE[d.device] || d.device).join("; "), since(r) || ""])];
  function paintList() {
    const ppl = shown();
    put(list, st.phase === "loading" ? h("div", { class: "skel", style: "height: 200px" })
      : st.phase === "error" ? [h("p", { class: "pu-note err", role: "alert" }, `Couldn't load the list. ${st.error}`), h("div", { class: "actions" }, h("button", { type: "button", class: "btn quiet", onclick: load }, "Try again"))]
      : !ppl.length ? h("p", { class: "lbl" }, st.q ? "No one matches." : "No one yet.")
      : h("div", { class: "pu-opens" }, ppl.map(r => h("div", { class: "pu-sub" },
        h("div", { class: "pu-pwho" }, person(r.email), personOf(r.email) ? h("span", { class: "lbl" }, r.email) : null,
          h("span", { class: "pu-tags" }, prefsOf(r).map(([, l]) => h("span", { class: "pu-tag" }, l)))),
        h("div", { class: "pu-subfacts lbl" },
          liturgy(r) ? h("span", {}, `Daily Liturgy at ${liturgy(r)}`) : null,
          h("span", {}, r.devices.map(d => DEVICE[d.device] || d.device).join(", ")),
          since(r) ? h("span", {}, `On since ${new Date(since(r)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`) : null)))));
  }
  function paint() {
    const devices = st.people.reduce((n, r) => n + r.devices.length, 0);
    put(body, h("h2", {}, label),
      st.phase === "ready" ? h("p", { class: "lbl pu-dmeta" }, `${count(st.people.length, "person", "people")} · ${count(devices, "device", "devices")}`) : null,
      h("div", { class: "pu-dhead" }, search, exportButtons(() => st.phase === "ready" ? shown() : [], `${label} notifications`, rows)), list);
    paintList();
  }
  async function load() {
    st.phase = "loading"; paint();
    try { st.people = (await T().api(`/push/subscribers${pref ? `?pref=${pref}` : ""}`)).people; st.phase = "ready"; }
    catch (e) { st.phase = "error"; st.error = errText(e); }
    if (panel.isConnected) paint();
  }
  load();
}

// d: { nid, label, title, body, at, by, sent, delivered, opened, opened_people }
function openDetail(d) {
  const { body, panel } = openDrawer(d.title);
  const st = { phase: "loading", opened: [], error: "" };
  const stat = (label, value) => h("div", { class: "pu-stat" }, h("span", { class: "lbl" }, label), h("b", {}, value === "" ? "Not tracked" : value));
  function paint() {
    const list = st.phase === "loading" ? h("div", { class: "skel", style: "height: 160px" })
      : st.phase === "error" ? [h("p", { class: "pu-note err", role: "alert" }, `Couldn't load who opened it. ${st.error}`), h("div", { class: "actions" }, h("button", { type: "button", class: "btn quiet", onclick: load }, "Try again"))]
      : !st.opened.length ? h("p", { class: "lbl" }, d.delivered == null ? "Opens weren't tracked when this went out." : "No one has opened it yet.")
      : h("div", { class: "pu-opens" }, st.opened.map(o => h("div", { class: "pu-open" },
        h("div", { class: "pu-pwho" }, person(o.email), personOf(o.email) ? h("span", { class: "lbl" }, o.email) : null),
        h("span", { class: "lbl" }, when(o.at)), h("span", { class: "lbl" }, DEVICE[o.device] || o.device || ""))));
    put(body,
      h("p", { class: "lbl pu-dmeta" }, [d.label, when(d.at), d.by ? `by ${who(d.by)}` : ""].filter(Boolean).join(" · ")),
      h("h2", {}, d.title),
      h("div", { class: "pu-askshow" }, notice(d.title, d.body || "", false)),
      h("div", { class: "pu-stats" }, stat("Sent", num(d.sent)), stat("Delivered", num(d.delivered)), stat("Opened", num(d.opened)),
        stat("People who opened", num(d.opened_people)), stat("Open rate", rate(d))),
      h("div", { class: "pu-dhead" }, h("h3", {}, "Who opened it"),
        exportButtons(() => st.opened, `${d.title} opens`, () => [["Name", "Email", "Opened", "Device"], ...st.opened.map(o => [personOf(o.email)?.n || "", o.email, o.at, DEVICE[o.device] || o.device || ""])])),
      list);
  }
  async function load() {
    st.phase = "loading"; paint();
    try { const r = await T().api(`/push/opens?nid=${encodeURIComponent(d.nid)}`); st.opened = r.opened; st.phase = "ready"; }
    catch (e) { st.phase = "error"; st.error = errText(e); }
    if (panel.isConnected) paint();
  }
  load();
}

// ---------------------------------------------------------------- server
async function loadStats() {
  try { S.stats = await T().api("/push/stats"); S.phase = "ready"; S.error = ""; }
  catch (e) { S.phase = S.stats ? "ready" : "error"; S.error = errText(e); }
  ui?.audience(); ui?.actions(); ui?.history();
}
async function sendTest() {
  S.busy = "test"; S.note = null; S.fieldErr = {}; ui?.actions();
  try {
    const { queued } = await T().api("/push/send", { method: "POST", body: payload("test_self") });
    S.note = queued ? ["ok", queued === 1 ? "Sent to your phone." : `Sent to ${fmt(queued)} of your devices.`]
      : ["warn", "Turn on notifications in the Home Screen app on your phone first, then try again."];
    loadStats();
  } catch (e) { failed(e); }
  S.busy = ""; ui?.actions(); ui?.fields();
}
function failed(e, lead = "Not sent.") {
  const code = errCode(e);
  if (FIELD_ERRORS[code]) { const [f, text] = FIELD_ERRORS[code]; S.fieldErr = { [f]: text }; return; }
  S.note = ["err", code === "rate_limited" ? RATE_LIMITED : `${lead} ${errText(e)}`];
}

// ---------------------------------------------------------------- confirm and send to everyone
function confirmSend() {
  const t = target(), seg = S.segCount && S.seg !== "all" ? S.segCount : null;
  const d = { devices: t.devices, people: t.people, busy: false, note: null, at: S.later ? sendAt() : "" };
  const whom = t.label ? `${t.label} with News and announcements on` : "everyone with News and announcements on";
  const cancel = h("button", { type: "button", class: "btn quiet", onclick: () => close() }, "Cancel");
  const box = h("div", { class: "pu-askbox", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "pu-ask-title" });
  const root = h("div", { class: "pu-scrim", onclick: e => { if (e.target === root) close(); } }, box);
  const key = e => { if (e.key === "Escape") close(); };
  function close() { if (d.busy) return; removeEventListener("keydown", key); root.remove(); }
  function paint() {
    put(box,
      h("h2", { id: "pu-ask-title" }, d.at ? "Schedule this notification?" : `Send to ${count(d.devices, "device", "devices")}?`),
      h("div", { class: "pu-askshow" }, notice()),
      d.at ? h("p", {}, `Send on ${atLabel(d.at)} to ${whom} (now ${count(d.devices, "device", "devices")}). You can edit or cancel it until then.`)
        : h("p", {}, `It goes now to ${count(d.devices, "device", "devices")} (${count(d.people, "person", "people")})${t.label ? ` in ${t.label}` : ""} with News and announcements on. A sent notification can't be taken back.`),
      d.note ? h("p", { class: "pu-note " + d.note[0], role: "alert" }, d.note[1]) : null,
      h("div", { class: "pu-askrow" }, cancel,
        h("button", { type: "button", class: "btn solid", disabled: d.busy || !d.devices, onclick: send }, d.at ? (d.busy ? "Scheduling" : "Schedule") : d.busy ? "Sending" : `Send to ${count(d.devices, "device", "devices")}`)));
  }
  async function send() {
    d.busy = true; d.note = null; paint();
    try {
      const r = await T().api("/push/send", { method: "POST", body: { ...payload(seg ? "segment" : "announcements"), ...(seg ? { emails: seg.emails, segment: seg.label } : {}), confirm: d.devices, ...(d.at ? { send_at: d.at } : {}) } });
      d.busy = false; close();
      clearDraft();
      S.note = ["ok", d.at ? `Scheduled for ${atLabel(r.scheduled.send_at)}.` : `Sent. Queued for ${count(r.queued, "device", "devices")}.`];
      ui?.fields(); ui?.actions();
      if (d.at) loadScheduled(); else loadStats();
      return;
    } catch (e) {
      d.busy = false;
      const code = errCode(e);
      if (code === "count_changed") {
        if (seg) await countSegment(); else await loadStats();
        const now = target() || { devices: 0, people: 0 };
        d.devices = now.devices; d.people = now.people;
        d.note = ["warn", d.devices ? `The count changed while you were writing. It's now ${count(d.devices, "device", "devices")}. Send again to confirm.` : "No devices have News and announcements on now. Nothing was sent."];
      } else if (code === "rate_limited") d.note = ["err", RATE_LIMITED];
      else if (FIELD_ERRORS[code]) { close(); failed(e); ui?.fields(); ui?.actions(); return; }
      else d.note = ["err", `Not sent. ${errText(e)}`];
    }
    paint();
  }
  paint();
  document.body.append(root);
  addEventListener("keydown", key);
  cancel.focus();
}

// ---------------------------------------------------------------- view
let ui = null;
function mount(root) {
  const titleIn = h("input", { type: "text", id: "pu-title", maxlength: TITLE_MAX, value: S.title, autocomplete: "off" });
  const bodyIn = h("textarea", { id: "pu-body", maxlength: BODY_MAX, rows: 3 });
  bodyIn.value = S.body;
  const linkIn = h("input", { type: "text", id: "pu-link", inputmode: "url", placeholder: "/daily-liturgy/read/", value: S.link, autocomplete: "off", spellcheck: "false" });
  const titleN = h("span", { class: "pu-count" }), bodyN = h("span", { class: "pu-count" });
  const titleErr = h("p", { class: "pu-ferr", id: "pu-title-err" }), bodyErr = h("p", { class: "pu-ferr", id: "pu-body-err" }), linkErr = h("p", { class: "pu-ferr", id: "pu-link-err" });
  const phone = h("div", { class: "pu-screen" });
  if (!S.date) S.date = tomorrow();
  const dateIn = h("input", { type: "date", id: "pu-date", "aria-label": "Day" }), timeIn = h("input", { type: "time", id: "pu-time", "aria-label": "Time", step: 300 });
  const onWhen = () => { S.date = dateIn.value; S.time = timeIn.value; S.fieldErr = {}; paintWhen(); paintActions(); };
  dateIn.addEventListener("input", onWhen); timeIn.addEventListener("input", onWhen);
  const whenBox = h("div", { class: "pu-field" }), editBar = h("div"), segBox = h("div", { class: "pu-field" });
  const segIn = h("select", { id: "pu-seg" }), qIn = h("select", { "aria-label": "Survey question" }), aIn = h("select", { "aria-label": "Answer" });
  segIn.addEventListener("change", () => { S.seg = segIn.value; S.segQ = S.segA = ""; paintSeg(); countSegment(); });
  qIn.addEventListener("change", () => { S.segQ = qIn.value; S.segA = ""; paintSeg(); countSegment(); });
  aIn.addEventListener("change", () => { S.segA = aIn.value; countSegment(); });
  const actions = h("div", { class: "pu-acts" }), noteEl = h("div", { "aria-live": "polite" });
  const audience = h("section", { class: "card pu-aud", "aria-label": "Who it reaches" });
  const history = h("section", { class: "card pu-hist", "aria-labelledby": "pu-hist-title" });
  const auto = h("section", { class: "card pu-hist", "aria-labelledby": "pu-auto-title" });
  const sched = h("section", { class: "card pu-hist", "aria-labelledby": "pu-sched-title" });
  const prefs = h("section", { class: "card pu-aud", "aria-labelledby": "pu-prefs-title" });
  const field = (label, forId, input, extra, err) => h("div", { class: "pu-field" },
    h("div", { class: "pu-flabel" }, h("label", { for: forId }, label), extra), input, err);

  const onInput = () => {
    S.title = titleIn.value; S.body = bodyIn.value; S.link = linkIn.value; S.fieldErr = {};
    paintFields(); paintPreview(); paintActions();
  };
  for (const el of [titleIn, bodyIn, linkIn]) el.addEventListener("input", onInput);

  function paintFields() {
    if (titleIn.value !== S.title) titleIn.value = S.title;
    if (bodyIn.value !== S.body) bodyIn.value = S.body;
    if (linkIn.value !== S.link) linkIn.value = S.link;
    titleN.textContent = `${S.title.length}/${TITLE_MAX}`; bodyN.textContent = `${S.body.length}/${BODY_MAX}`;
    const errs = { title: S.fieldErr.title, body: S.fieldErr.body, link: S.fieldErr.link || linkError(S.link) };
    for (const [input, el, text] of [[titleIn, titleErr, errs.title], [bodyIn, bodyErr, errs.body], [linkIn, linkErr, errs.link]]) {
      el.textContent = text || "";
      input.toggleAttribute("aria-invalid", !!text);
      if (text) input.setAttribute("aria-describedby", el.id); else input.removeAttribute("aria-describedby");
    }
    paintWhen(); paintSeg();
    paintPreview();
  }
  // Who it goes to. An edit keeps the audience it was scheduled with.
  function paintSeg() {
    const sig = [S.editing?.id, S.seg, S.segQ, M.S.version, M.S.lists.map(l => l.id).join(), !!M.S.activity, !!M.S.renew].join("|");
    if (segBox.dataset.sig === sig) return;
    segBox.dataset.sig = sig;
    if (S.editing) return put(segBox);
    const c = choices(), opt = (v, l) => h("option", { value: v }, l);
    put(segIn, opt("all", "Everyone with News and announcements on"),
      c.ready.length ? h("optgroup", { label: "Segments" }, c.ready.map(([k, l]) => opt(k, l))) : null,
      c.survey ? h("optgroup", { label: "Survey" }, opt("s", "A survey answer")) : null,
      c.groups.map(([title, ls]) => h("optgroup", { label: `Lists: ${title}` }, ls.map(([k, l]) => opt(k, l)))));
    if (![...segIn.options].some(o => o.value === S.seg)) { S.seg = "all"; S.segCount = null; }
    segIn.value = S.seg;
    let survey = null;
    if (S.seg === "s") {
      put(qIn, opt("", "Pick a question"), SURVEY.map(([k, l]) => opt(k, l)));
      qIn.value = S.segQ;
      if (S.segQ) {
        const tally = new Map();
        for (const p of M.S.people) for (const a of answersOf(surveyOf(p)?.[S.segQ])) tally.set(a, (tally.get(a) || 0) + 1);
        put(aIn, opt("", "Pick an answer"), [...tally].sort((a, b) => b[1] - a[1]).map(([a, n]) => opt(a, `${a} (${fmt(n)})`)));
        aIn.value = S.segA;
      }
      survey = h("div", { class: "pu-whenrow" }, qIn, S.segQ ? aIn : null);
    }
    put(segBox, h("div", { class: "pu-flabel" }, h("label", { for: "pu-seg" }, "Audience")), segIn, survey,
      S.seg === "r:lapsing" ? h("p", { class: "lbl pu-hint" }, "Members whose membership is set to end, or renews in the next 30 days.") : null);
  }
  // Send now or at a set time. An edit is always a scheduled one.
  function paintWhen() {
    dateIn.value = S.date; timeIn.value = S.time;
    dateIn.min = dayOf(new Date()); dateIn.max = dayOf(new Date(Date.now() + 60 * 864e5));
    const err = S.fieldErr.when || whenError();
    put(editBar, S.editing ? h("p", { class: "pu-note warn" }, `Editing the notification scheduled for ${atLabel(S.editing.send_at)}${S.editing.segment ? ` to ${S.editing.segment}` : ""}.`) : null);
    put(whenBox,
      h("div", { class: "pu-flabel" }, h("span", {}, "When")),
      S.editing ? null : h("div", { class: "chips", role: "group", "aria-label": "When" },
        [[false, "Send now"], [true, "Schedule"]].map(([v, l]) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.later === v), onclick: () => { S.later = v; S.fieldErr = {}; paintWhen(); paintActions(); } }, l))),
      S.later ? h("div", { class: "pu-whenrow" }, dateIn, timeIn, h("span", { class: "lbl" }, ZONE)) : null,
      S.later && err ? h("p", { class: "pu-ferr", role: "alert" }, err) : null);
  }
  function paintPreview() {
    put(phone, h("div", { class: "pu-clock", "aria-hidden": "true" },
      h("span", {}, new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })), h("b", {}, "9:41")), notice());
  }
  function paintActions() {
    const st = S.stats, t = target(), n = t?.devices || 0, can = ready() && !S.busy;
    const hint = !S.title.trim() || !S.body.trim() ? "Add a title and a message to send."
      : S.seg === "s" && !S.segA ? "Pick a survey question and an answer."
      : S.seg !== "all" && S.segCount?.phase === "loading" ? "Counting the segment."
      : t && !n ? (S.seg === "all" ? "No one has News and announcements on yet." : "No one in this segment has News and announcements on.") : "";
    const main = S.editing ? h("button", { type: "button", class: "btn solid", disabled: !can, onclick: saveScheduled }, S.busy === "save" ? "Saving" : "Save changes")
      : h("button", { type: "button", class: "btn solid", disabled: !can || !n, onclick: confirmSend }, S.later ? "Schedule" : t ? `Send to ${count(n, "device", "devices")}` : "Send to everyone");
    put(actions,
      h("button", { type: "button", class: "btn quiet", disabled: !can, onclick: sendTest }, S.busy === "test" ? "Sending" : "Send a test to my phone"),
      main,
      S.editing ? h("button", { type: "button", class: "btn quiet", onclick: () => { clearDraft(); paintFields(); paintActions(); } }, "Stop editing") : null,
      hint ? h("span", { class: "lbl pu-hint" }, hint) : null);
    put(noteEl, S.note ? h("p", { class: "pu-note " + S.note[0], role: S.note[0] === "err" ? "alert" : "status" }, S.note[1]) : null);
  }
  function paintAudience() {
    if (S.phase === "loading") return put(audience, h("div", { class: "skel", style: "height: 220px" }));
    if (S.phase === "error") return put(audience, h("h2", {}, "Who it reaches"), h("p", { class: "pu-note err", role: "alert" }, `Couldn't load the count. ${S.error}`),
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn quiet", onclick: () => { S.phase = "loading"; paintAudience(); loadStats(); } }, "Try again")));
    const st = S.stats, home = st.home_screen || {};
    const devices = Object.entries(st.by_device || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const all = devices.reduce((s, [, v]) => s + v, 0);
    const lines = [
      home.app_opened_people_30d == null ? null : `${count(home.app_opened_people_30d, "person", "people")} opened the Home Screen app in the last 30 days`,
      st.kit_used_app == null ? null : `${count(st.kit_used_app, "member has", "members have")} used the app`,
      `${count(st.devices_total, "device has", "devices have")} notifications on for anything`,
    ].filter(Boolean);
    const sc = S.seg !== "all" ? S.segCount : null;
    const reach = !sc ? [h("p", { class: "pu-reach" }, "Will reach ", h("b", {}, fmt(st.devices_announcements)), ` ${st.devices_announcements === 1 ? "device" : "devices"} (${count(st.people_announcements, "person", "people")})`),
        h("p", { class: "lbl" }, "Only people who turned on News and announcements receive these.")]
      : sc.phase === "loading" ? [h("div", { class: "skel", style: "height: 96px" })]
      : sc.phase === "error" ? [h("p", { class: "pu-note err", role: "alert" }, `Couldn't count ${sc.label}. ${sc.error}`), h("div", { class: "actions" }, h("button", { type: "button", class: "btn quiet", onclick: countSegment }, "Try again"))]
      : [h("p", { class: "pu-reach" }, "Will reach ", h("b", {}, fmt(sc.devices)), ` ${sc.devices === 1 ? "device" : "devices"} (${count(sc.people, "person", "people")}) in ${sc.label}`),
        h("p", { class: "lbl" }, `Of ${count(sc.size, "person", "people")} in this segment, only those who turned on News and announcements receive it.`)];
    put(audience, reach,
      S.error ? h("p", { class: "pu-note err", role: "alert" }, `Couldn't refresh the count. ${S.error}`) : null,
      h("ul", { class: "pu-lines" }, lines.map(l => h("li", {}, l))),
      devices.length ? h("div", { class: "pu-devs", role: "list", "aria-label": "Devices with notifications on, by type" }, devices.map(([k, v]) =>
        h("div", { class: "pu-dev", role: "listitem" }, h("span", {}, DEVICE[k.toLowerCase()] || k[0].toUpperCase() + k.slice(1)),
          h("span", { class: "pu-bar", "aria-hidden": "true" }, h("i", { style: `width: ${Math.max(2, Math.round(v / all * 100))}%` })), h("span", { class: "pu-n" }, fmt(v))))) : null);
  }
  // One table for both lists. A row opens the send's detail and who opened it.
  const table = (rows, manual) => h("div", { class: "pu-table" + (manual ? "" : " pu-auto") },
    h("div", { class: "pu-row pu-th", "aria-hidden": "true" }, h("span", {}, "When"), manual ? h("span", {}, "Who") : null, h("span", {}, "Title"),
      ["Sent", "Delivered", "Opened", "Open rate"].map(l => h("span", { class: "pu-n" }, l))),
    rows.map(d => h("button", { type: "button", class: "pu-row" + (d.test ? " test" : ""), onclick: () => openDetail(d) },
      h("span", { class: "pu-when" }, when(d.at)), manual ? h("span", { class: "pu-when" }, who(d.by)) : null,
      h("span", { class: "pu-ttl" }, h("span", {}, d.title), manual ? h("span", { class: "lbl" }, d.label) : null),
      [["Sent", num(d.sent)], ["Delivered", num(d.delivered)], ["Opened", num(d.opened)], ["Open rate", rate(d)]].map(([l, v]) => h("span", { class: "pu-n", "data-l": l }, v)))));
  // prefs_people arrives with a later mo-admin deploy; until then each counter shows devices only
  function paintPrefs() {
    if (S.phase !== "ready") return put(prefs, S.phase === "loading" ? h("div", { class: "skel", style: "height: 160px" }) : null);
    const st = S.stats, people = st.prefs_people;
    const row = (k, label, text) => h("button", { type: "button", class: "pu-pref", onclick: () => openSubscribers(k, label), title: "See who" }, h("span", { class: "lbl" }, label), h("b", {}, text));
    put(prefs, h("h2", { id: "pu-prefs-title" }, "Who has notifications on"),
      h("div", { class: "pu-prefs" }, PREFS.map(([k, label]) => row(k, label, [people ? count(people[k], "person", "people") : null, count(st.prefs[k], "device", "devices")].filter(Boolean).join(" · "))),
        row(null, "Everyone with notifications", count(st.devices_total, "device", "devices"))));
  }
  function paintScheduled() {
    const rows = (S.sched || []).filter(r => r.status === "scheduled" || r.status === "failed").sort((a, b) => new Date(a.send_at) - new Date(b.send_at));
    put(sched, h("h2", { id: "pu-sched-title" }, "Scheduled"),
      S.schedError ? h("p", { class: "pu-note err", role: "alert" }, `Couldn't load the schedule. ${S.schedError}`) : null,
      !S.sched ? (S.schedError ? null : h("div", { class: "skel", style: "height: 60px" }))
        : !rows.length ? h("p", { class: "lbl" }, "Nothing scheduled.")
        : h("div", { class: "pu-table" },
          h("div", { class: "pu-row pu-srow pu-th", "aria-hidden": "true" }, h("span", {}, "When"), h("span", {}, "Title"), h("span", { class: "pu-n" }, "Devices now"), h("span", {})),
          rows.map(r => h("div", { class: "pu-row pu-srow" + (S.editing?.id === r.id ? " on" : "") },
            h("span", { class: "pu-when" }, atLabel(r.send_at)),
            h("span", { class: "pu-ttl" }, h("span", {}, r.title), h("span", { class: "lbl" }, r.status === "failed" ? "Didn't send" : `${r.segment || "Everyone"} · by ${who(r.created_by)}`)),
            h("span", { class: "pu-n", "data-l": "Devices now" }, num(r.devices_now)),
            h("span", { class: "pu-sacts" }, r.status === "scheduled" ? [
              h("button", { type: "button", class: "btn quiet", onclick: () => editScheduled(r) }, "Edit"),
              h("button", { type: "button", class: "btn quiet", onclick: () => cancelScheduled(r) }, "Cancel")] : null)))));
  }
  function paintHistory() {
    const sent = (S.stats?.recent || []).slice(0, 20).map(r => ({ nid: `announce-${r.id}`, label: r.segment || AUDIENCE[r.audience] || r.audience, test: r.audience === "test_self",
      title: r.title, body: r.body, at: r.at, by: r.by, sent: r.queued, delivered: r.delivered, opened: r.opened, opened_people: r.opened_people }));
    const autos = (S.stats?.auto || []).filter(a => KIND[a.kind]).map(a => ({ nid: a.nid, kind: a.kind, label: KIND[a.kind], title: a.title, at: a.created_at,
      sent: a.sent, delivered: a.delivered, opened: a.opened, opened_people: a.opened_people }));
    const waiting = S.phase === "loading" ? h("div", { class: "skel", style: "height: 120px" }) : null;
    put(history, h("h2", { id: "pu-hist-title" }, "Sent"),
      waiting || (!sent.length ? h("p", { class: "lbl" }, S.phase === "error" ? "The list didn't load." : "Nothing sent yet.") : table(sent, true)));
    put(auto, h("h2", { id: "pu-auto-title" }, "Automatic notifications"),
      waiting || (!autos.length ? h("p", { class: "lbl" }, S.phase === "error" ? "The list didn't load." : "No automatic notifications in the last 30 sends.")
        : Object.keys(KIND).filter(k => autos.some(a => a.kind === k)).map(k => h("div", { class: "pu-group" }, h("h3", {}, KIND[k]), table(autos.filter(a => a.kind === k), false)))));
  }

  put(root,
    h("div", { class: "head" }, h("div", { class: "pu-title" }, h("h1", {}, "Push notifications"), T().chip())),
    h("div", { class: "pu-body" },
      h("section", { class: "card pu-compose", "aria-label": "Compose" },
        field("Title", "pu-title", titleIn, titleN, titleErr),
        field("Message", "pu-body", bodyIn, bodyN, bodyErr),
        editBar,
        field("Link", "pu-link", linkIn, h("span", { class: "pu-count" }, "Optional. Leave it empty to open the home page."), linkErr),
        segBox, whenBox, actions, noteEl),
      h("div", { class: "pu-side" }, h("div", { class: "pu-phone", "aria-label": "Preview on an iPhone lock screen", role: "img" }, phone), audience, prefs)),
    sched, history, auto);
  ui = { fields: paintFields, actions: paintActions, audience: paintAudience, history: () => { paintHistory(); paintPrefs(); }, scheduled: paintScheduled, seg: paintSeg };
  paintFields(); paintActions(); paintAudience(); paintHistory(); paintPrefs(); paintScheduled();
}

function view() {
  const el = h("div", { class: "view pu" });
  let shown = null;
  const paint = () => {
    const st = T().status();
    if (st === shown) return; shown = st;
    if (T().gate(el)) { ui = null; return; }
    mount(el);
    loadStats(); loadScheduled();
  };
  const off = T().onChange(paint);
  paint();
  return { el, update() { if (ui && !S.editing) { ui.seg(); if (S.seg !== "all" && S.segCount?.key !== segKey()) countSegment(); } }, leave() { off(); ui = null; closeDetail(); } };
}

document.head.append(h("style", { id: "pu-style" }, `
.view.pu { max-width: 1240px; gap: 32px }
.pu .btn { font-weight: 400 }
.pu-title { display: grid; gap: 8px }
.pu-body { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 32px; align-items: start }
.pu-compose { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px }
.pu-field { display: grid; gap: 8px; min-width: 0 }
.pu-flabel { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 4px 16px; font-size: 15px }
.pu-count { color: var(--muted); font-size: 14px }
.pu-field input[type="text"], .pu-field textarea { width: 100% }
.pu-field textarea { min-height: 96px }
.pu-field [aria-invalid] { border-color: var(--alert) }
.pu-ferr { margin: 0; color: var(--alert); font-size: 14px }
.pu-ferr:empty { display: none }
.pu-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 12px }
.pu-whenrow { display: flex; flex-wrap: wrap; align-items: center; gap: 12px }
/* Every select fits its column: a long option name must not widen the field past the screen. */
.pu-field { min-width: 0 }
.pu-field select { display: block; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; text-overflow: ellipsis }
.pu-whenrow select, .pu-whenrow input { max-width: 100%; min-width: 0; box-sizing: border-box }
.pu-whenrow input[type="time"] { min-height: 46px; padding: 11px 14px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--field); color: var(--ink); font: inherit; font-size: 15px }
.pu-auto .pu-row.pu-srow, .pu-row.pu-srow { grid-template-columns: 168px minmax(0, 1fr) 112px auto; align-items: center }
.pu-row.pu-srow.on { background: var(--tint) }
.pu-sacts { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px }
.pu-hint { font-size: 14px }
.pu-note { margin: 0; padding: 12px 16px; border-left: 3px solid var(--accent); background: var(--tint); border-radius: 2px; font-size: 15px }
.pu-note.warn { border-left-color: var(--c-lifetime); background: color-mix(in srgb, var(--c-lifetime) 12%, transparent) }
.pu-note.err { border-left-color: var(--alert); background: color-mix(in srgb, var(--alert) 10%, transparent) }
.pu-side { display: grid; gap: 24px; min-width: 0 }
.pu-phone { width: min(360px, 100%); justify-self: center; padding: 12px; border-radius: 44px; background: #1f1c1a; box-shadow: 0 28px 56px -24px rgba(0,0,0,.45) }
.pu-screen { display: grid; align-content: start; gap: 28px; min-height: 340px; padding: 40px 12px 24px; border-radius: 32px; background: linear-gradient(160deg, #6d4c3d, #2f3b4f 55%, #1b2030); color: #fff; font-family: -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif }
.pu-clock { display: grid; justify-items: center; gap: 0; text-shadow: 0 1px 8px rgba(0,0,0,.2) }
.pu-clock span { font-size: 16px; font-weight: 500; opacity: .9 }
.pu-clock b { font-size: 72px; font-weight: 600; line-height: 1.05; letter-spacing: -.02em }
.pu-notice { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 12px; align-items: start; padding: 12px 14px; border-radius: 20px; background: rgba(245, 242, 240, .78); backdrop-filter: blur(18px); color: #111; font-family: -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif; font-size: 15px; line-height: 1.3; text-align: left }
.pu-icon { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 9px; overflow: hidden; background: #c1593c; color: #fff; font: 600 14px/1 Georgia, serif }
.pu-icon img { width: 100%; height: 100% }
.pu-ntext { display: grid; gap: 2px; min-width: 0 }
.pu-nhead { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; color: rgba(0,0,0,.5) }
.pu-ntitle { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.pu-nbody { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere }
.pu-ntitle.pu-ph, .pu-nbody.pu-ph { color: rgba(0,0,0,.35) }
.pu-aud { display: grid; gap: 16px; padding: 28px }
.pu-reach { margin: 0; font-size: 20px; line-height: 1.3 }
.pu-reach b { display: block; font-size: 48px; font-weight: 600; line-height: 1.1; letter-spacing: -.02em }
.pu-aud .lbl { margin: 0 }
.pu-lines { display: grid; gap: 8px; margin: 0; padding: 16px 0 0; list-style: none; border-top: 1px solid var(--rule); font-size: 15px }
.pu-devs { display: grid; gap: 8px; font-size: 14px }
.pu-dev { display: grid; grid-template-columns: 120px minmax(0, 1fr) 56px; gap: 12px; align-items: center }
.pu-bar { height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--ink) 7%, transparent); overflow: hidden }
.pu-bar i { display: block; height: 100%; background: var(--accent); border-radius: 4px; transform-origin: left; animation: grow .6s cubic-bezier(.2,.7,.2,1) both }
.pu-n { text-align: right; color: var(--muted) }
.pu-hist h2 { margin-bottom: 16px }
.pu-prefs { display: grid; gap: 12px }
.pu-pref { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 16px; width: calc(100% + 16px); padding: 12px 8px 4px; margin: 0 -8px; border: 0; border-top: 1px solid var(--rule); background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer }
.pu-pref:hover, .pu-pref:focus-visible { background: var(--tint) }
.pu-sub { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 12px; padding: 12px 0; border-top: 1px solid var(--rule); font-size: 15px }
.pu-subfacts { display: grid; gap: 2px; font-size: 14px; text-align: right }
.pu-tags { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 4px; margin-top: 4px }
.pu-sub .pu-pwho { align-content: start }
.pu-tag { padding: 0 8px; border: 1px solid var(--rule-strong); border-radius: 3px; color: var(--muted); font-size: 13px }
.pu-dhead input[type="search"] { flex: 1 1 200px }
.pu-pref b { font-weight: 600 }
.pu-group { display: grid; gap: 8px } .pu-group + .pu-group { margin-top: 24px }
.pu-group h3 { margin: 0; font-size: 16px; font-weight: 600 }
.pu-table { display: grid }
.pu-row { display: grid; grid-template-columns: 128px 72px minmax(0, 1fr) repeat(4, 84px); gap: 16px; align-items: baseline; width: 100%; padding: 12px 8px; margin: 0 -8px; border: 0; border-top: 1px solid var(--rule); background: none; color: var(--ink); font: inherit; font-size: 15px; text-align: left }
.pu-auto .pu-row { grid-template-columns: 128px minmax(0, 1fr) repeat(4, 84px) }
button.pu-row { cursor: pointer; border-radius: 0; transition: background .15s }
button.pu-row:hover, button.pu-row:focus-visible { background: var(--tint) }
.pu-row.pu-th { padding-top: 0; border-top: 0; color: var(--muted); font-size: 14px }
.pu-row.test { color: var(--muted) }
.pu-ttl { display: grid; min-width: 0 } .pu-ttl > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .pu-ttl .lbl { font-size: 14px }
.pu-dscrim { position: fixed; inset: 0; z-index: 70; background: color-mix(in srgb, var(--ink) 28%, transparent); animation: rise .2s ease-out }
.pu-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 71; width: min(560px, 100%); overflow-y: auto; background: var(--card); border-left: 1px solid var(--rule); box-shadow: -12px 0 40px rgba(45,41,39,.18); animation: pu-in .25s cubic-bezier(.2,.7,.2,1) }
.pu-drawer:focus { outline: none }
@keyframes pu-in { from { transform: translateX(24px); opacity: 0 } }
.pu-dclose { position: absolute; top: 16px; right: 16px }
.pu-dbody { display: grid; gap: 20px; padding: 32px }
.pu-dbody h2 { padding-right: 40px; font-size: 24px }
.pu-dmeta { margin: 0 0 -12px; padding-right: 40px; font-size: 14px }
.pu-aud > h2 { margin: 0 }
.pu-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px }
.pu-stat { display: grid; gap: 4px } .pu-stat .lbl { font-size: 14px } .pu-stat b { font-size: 22px; font-weight: 600 }
.pu-dhead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-top: 16px; border-top: 1px solid var(--rule) }
.pu-dhead h3 { margin: 0; font-size: 18px }
.pu-opens { display: grid }
.pu-open { display: grid; grid-template-columns: minmax(0, 1fr) auto 110px; gap: 12px; align-items: baseline; padding: 12px 0; border-top: 1px solid var(--rule); font-size: 15px }
.pu-open .lbl { font-size: 14px }
.pu-pwho { display: grid; min-width: 0 } .pu-pwho .lbl { overflow: hidden; text-overflow: ellipsis }
.pu-pname { justify-self: start; color: var(--ink); text-align: left } a.pu-pname:hover, button.pu-pname:hover { color: var(--accent) }
.pu-scrim { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 20px; background: color-mix(in srgb, var(--ink) 32%, transparent); animation: rise .2s ease-out }
.pu-askbox { display: grid; gap: 16px; width: min(480px, 100%); padding: 28px 32px; background: var(--card); border: 1px solid var(--rule); border-radius: 12px; box-shadow: 0 2px 4px rgba(45,41,39,.05), 0 20px 50px rgba(45,41,39,.22) }
.pu-askbox h2 { font-size: 22px }
.pu-askbox p { margin: 0 }
.pu-askshow { padding: 16px; border-radius: 12px; background: linear-gradient(160deg, #6d4c3d, #2f3b4f 55%, #1b2030) }
.pu-askrow { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 12px }
@media (max-width: 1020px) { .pu-body { grid-template-columns: minmax(0, 1fr) } }
@media (max-width: 760px) {
  .pu-compose, .pu-aud { padding: 20px }
  .pu-row, .pu-auto .pu-row { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px 8px }
  .pu-row.pu-th { display: none }
  .pu-ttl { grid-column: 1 / -1; grid-row: 1 }
  .pu-when { grid-column: span 2; color: var(--muted); font-size: 14px }
  .pu-row .pu-n { display: grid; text-align: left; font-size: 14px } .pu-row .pu-n::before { content: attr(data-l); font-size: 13px }
  .pu-dbody { padding: 24px 20px }
  .pu-row.pu-srow { grid-template-columns: minmax(0, 1fr) auto } .pu-srow .pu-when { grid-column: 1 / -1 }
  .pu-open { grid-template-columns: minmax(0, 1fr) auto }
  .pu-open > :last-child { grid-column: 2 }
  .pu-dev { grid-template-columns: 96px minmax(0, 1fr) 48px }
  .pu-askbox { padding: 24px 20px }
}
`));

function boot() {
  if (!window.MOOS?.tools?.register) return void setTimeout(boot, 60);
  M.tools.register("push", "Push notifications", view, { icon: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>' });
}
boot();
