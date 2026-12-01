// MOOS Tools: Push notifications. Write one notification and send it to every device that has the site on its Home
// Screen with "News and announcements" turned on, after seeing how many it will reach. mo-admin, through the bridge:
//   GET /push/stats    devices_total, devices_announcements, people_announcements, by_device, home_screen, kit_used_app, recent
//   POST /push/send    { title, body, url, audience: "test_self" | "announcements", confirm } -> { queued }
//   GET /push/opens?nid=   who opened one notification: { opened: [{ email, at, device }], delivered_count, opened_count }
// Stats carry delivered and opened per send (blank for sends from before tracking began) and the automatic sends in
// auto[]. Who opened is people's emails: fetched when a send is opened and kept in this page's memory only.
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
};
const RATE_LIMITED = "Too many sends in a short time. Wait a few minutes and try again.";

// Kept while MOOS is open, so a draft survives a trip to another view. Memory only.
const S = { phase: "loading", error: "", stats: null, title: "", body: "", link: "", fieldErr: {}, note: null, busy: "" };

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
const ready = () => S.title.trim() && S.body.trim() && !linkError(S.link);
const payload = audience => ({ title: S.title.trim(), body: S.body.trim(), url: S.link.trim() || "/", audience });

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
async function download(d, opened) {
  if (!M.can("export")) return toast("Downloads aren't part of your access");
  const dl = await M.use("downloads");
  if (!dl) return toast("Downloads aren't available here");
  const rows = [["Name", "Email", "Opened", "Device"], ...opened.map(o => [personOf(o.email)?.n || "", o.email, o.at, DEVICE[o.device] || o.device || ""])];
  try { await dl.save({ filename: `${d.title.replace(/[^\w ,.-]+/g, "").trim().slice(0, 80) || "Push"} opens ${M.localDay()}.csv`, data: rows.map(r => r.map(csvCell).join(",")).join("\r\n") }); }
  catch (e) { if (e?.code !== "declined") toast("Couldn't save the file"); }
}
async function copyEmails(opened) {
  if (!M.can("export")) return toast("Copying emails isn't part of your access");
  const emails = [...new Set(opened.map(o => o.email))];
  try { await navigator.clipboard.writeText(emails.join(", ")); toast(`Copied ${count(emails.length, "email", "emails")}`); }
  catch { toast("Couldn't copy. Download the CSV instead."); }
}

let closeDetail = () => {};
// d: { nid, label, title, body, at, by, sent, delivered, opened, opened_people }
function openDetail(d) {
  closeDetail();
  const st = { phase: "loading", opened: [], error: "" };
  const body = h("div", { class: "pu-dbody" });
  const panel = h("aside", { class: "pu-drawer", role: "dialog", "aria-modal": "true", "aria-label": d.title, tabindex: "-1" },
    h("button", { type: "button", class: "x pu-dclose", "aria-label": "Close", onclick: () => closeDetail() }, icon("x")), body);
  const scrim = h("div", { class: "pu-dscrim", onclick: () => closeDetail() });
  const key = e => { if (e.key === "Escape") closeDetail(); };
  closeDetail = () => { removeEventListener("keydown", key); removeEventListener("hashchange", closeDetail); panel.remove(); scrim.remove(); closeDetail = () => {}; };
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
        st.opened.length ? h("div", { class: "actions" },
          h("button", { type: "button", class: "btn quiet", onclick: () => copyEmails(st.opened) }, icon("copy"), "Copy emails"),
          h("button", { type: "button", class: "btn quiet", onclick: () => download(d, st.opened) }, "Download CSV")) : null),
      list);
  }
  async function load() {
    st.phase = "loading"; paint();
    try { const r = await T().api(`/push/opens?nid=${encodeURIComponent(d.nid)}`); st.opened = r.opened; st.phase = "ready"; }
    catch (e) { st.phase = "error"; st.error = errText(e); }
    if (panel.isConnected) paint();
  }
  document.body.append(scrim, panel);
  addEventListener("keydown", key); addEventListener("hashchange", closeDetail);
  panel.focus();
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
function failed(e) {
  const code = errCode(e);
  if (FIELD_ERRORS[code]) { const [f, text] = FIELD_ERRORS[code]; S.fieldErr = { [f]: text }; return; }
  S.note = ["err", code === "rate_limited" ? RATE_LIMITED : `Not sent. ${errText(e)}`];
}

// ---------------------------------------------------------------- confirm and send to everyone
function confirmSend() {
  const st = S.stats;
  const d = { devices: st.devices_announcements, people: st.people_announcements, busy: false, note: null };
  const cancel = h("button", { type: "button", class: "btn quiet", onclick: () => close() }, "Cancel");
  const box = h("div", { class: "pu-askbox", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "pu-ask-title" });
  const root = h("div", { class: "pu-scrim", onclick: e => { if (e.target === root) close(); } }, box);
  const key = e => { if (e.key === "Escape") close(); };
  function close() { if (d.busy) return; removeEventListener("keydown", key); root.remove(); }
  function paint() {
    put(box,
      h("h2", { id: "pu-ask-title" }, `Send to ${count(d.devices, "device", "devices")}?`),
      h("div", { class: "pu-askshow" }, notice()),
      h("p", {}, `It goes now to ${count(d.devices, "device", "devices")} (${count(d.people, "person", "people")}) with News and announcements on. A sent notification can't be taken back.`),
      d.note ? h("p", { class: "pu-note " + d.note[0], role: "alert" }, d.note[1]) : null,
      h("div", { class: "pu-askrow" }, cancel,
        h("button", { type: "button", class: "btn solid", disabled: d.busy || !d.devices, onclick: send }, d.busy ? "Sending" : `Send to ${count(d.devices, "device", "devices")}`)));
  }
  async function send() {
    d.busy = true; d.note = null; paint();
    try {
      const { queued } = await T().api("/push/send", { method: "POST", body: { ...payload("announcements"), confirm: d.devices } });
      d.busy = false; close();
      S.title = S.body = S.link = ""; S.fieldErr = {};
      S.note = ["ok", `Sent. Queued for ${count(queued, "device", "devices")}.`];
      ui?.fields(); ui?.actions();
      loadStats();
      return;
    } catch (e) {
      d.busy = false;
      const code = errCode(e);
      if (code === "count_changed") {
        await loadStats();
        d.devices = S.stats.devices_announcements; d.people = S.stats.people_announcements;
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
  const actions = h("div", { class: "pu-acts" }), noteEl = h("div", { "aria-live": "polite" });
  const audience = h("section", { class: "card pu-aud", "aria-label": "Who it reaches" });
  const history = h("section", { class: "card pu-hist", "aria-labelledby": "pu-hist-title" });
  const auto = h("section", { class: "card pu-hist", "aria-labelledby": "pu-auto-title" });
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
    paintPreview();
  }
  function paintPreview() {
    put(phone, h("div", { class: "pu-clock", "aria-hidden": "true" },
      h("span", {}, new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })), h("b", {}, "9:41")), notice());
  }
  function paintActions() {
    const st = S.stats, n = st?.devices_announcements || 0, can = ready() && !S.busy;
    const hint = !S.title.trim() || !S.body.trim() ? "Add a title and a message to send."
      : st && !n ? "No one has News and announcements on yet." : "";
    put(actions,
      h("button", { type: "button", class: "btn quiet", disabled: !can, onclick: sendTest }, S.busy === "test" ? "Sending" : "Send a test to my phone"),
      h("button", { type: "button", class: "btn solid", disabled: !can || !n, onclick: confirmSend }, st ? `Send to ${count(n, "device", "devices")}` : "Send to everyone"),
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
    put(audience,
      h("p", { class: "pu-reach" }, "Will reach ", h("b", {}, fmt(st.devices_announcements)), ` ${st.devices_announcements === 1 ? "device" : "devices"} (${count(st.people_announcements, "person", "people")})`),
      h("p", { class: "lbl" }, "Only people who turned on News and announcements receive these."),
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
    put(prefs, h("h2", { id: "pu-prefs-title" }, "Who has notifications on"),
      h("div", { class: "pu-prefs" }, PREFS.map(([k, label]) => h("div", { class: "pu-pref" }, h("span", { class: "lbl" }, label),
        h("b", {}, [people ? count(people[k], "person", "people") : null, count(st.prefs[k], "device", "devices")].filter(Boolean).join(" · "))))));
  }
  function paintHistory() {
    const sent = (S.stats?.recent || []).slice(0, 20).map(r => ({ nid: `announce-${r.id}`, label: AUDIENCE[r.audience] || r.audience, test: r.audience === "test_self",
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
        field("Link", "pu-link", linkIn, h("span", { class: "pu-count" }, "Optional. Leave it empty to open the home page."), linkErr),
        actions, noteEl),
      h("div", { class: "pu-side" }, h("div", { class: "pu-phone", "aria-label": "Preview on an iPhone lock screen", role: "img" }, phone), audience, prefs)),
    history, auto);
  ui = { fields: paintFields, actions: paintActions, audience: paintAudience, history: () => { paintHistory(); paintPrefs(); } };
  paintFields(); paintActions(); paintAudience(); paintHistory(); paintPrefs();
}

function view() {
  const el = h("div", { class: "view pu" });
  let shown = null;
  const paint = () => {
    const st = T().status();
    if (st === shown) return; shown = st;
    if (T().gate(el)) { ui = null; return; }
    mount(el);
    loadStats();
  };
  const off = T().onChange(paint);
  paint();
  return { el, update() {}, leave() { off(); ui = null; closeDetail(); } };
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
.pu-pref { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 16px; padding-top: 12px; border-top: 1px solid var(--rule) }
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
