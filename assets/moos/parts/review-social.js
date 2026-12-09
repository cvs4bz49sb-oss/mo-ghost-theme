// MOOS: Review Desk, Social (Ian, 2026-12-03). One week of generated social posts: the team reads each post with its
// artwork, edits any caption, notes what should change, approves each post or sends it back, copies one master prompt
// for Claude's revision, and schedules the approved posts on Buffer. Contract: website/moos/REVIEW-DESK-SOCIAL.md.
// Data: mo-admin /review/* (kind social) through the Tools bridge only; every call is in API below. Artwork comes down
// per file as a Blob (M.tools.media) and stays in page memory. Text from an item is drawn as text nodes.
// The group and its look belong to parts/review-desk.js: this view carries its "rd" class and reuses its rd- rules.
const M = window.MOOS;
const { h, put, icon, toast, fmt } = M;
const T = () => M.tools;

Object.assign(M.ICONS, {
  "review-social": '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 15l4.5-4.5 4 4 2.5-2.5L20 17"/><circle cx="15" cy="8" r="1.6"/>',
  "review-buffer": '<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
});

// ---------------------------------------------------------------- mo-admin, REVIEW-DESK-SOCIAL.md routes (A)
const enc = encodeURIComponent;
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", pdf: "application/pdf" };
const API = {
  list: () => T().api("/review/items?kind=social"),                                                  // { items: [summary] }
  get: id => T().api(`/review/items/${enc(id)}`),                                                     // { item, revisions }
  save: (id, body) => T().api(`/review/items/${enc(id)}`, { method: "PUT", body }),                   // { item }
  // Long: the server calls Buffer once per channel in turn and records the ids at the end; hanging up cancels it mid-run
  schedule: (id, postIds) => T().api(`/review/items/${enc(id)}/schedule`, { method: "POST", body: { post_ids: postIds }, timeout: 600000 }),  // { item, results }
  unschedule: (id, post, ch) => T().api(`/review/items/${enc(id)}/schedule/${enc(post)}/${enc(ch)}`, { method: "DELETE", timeout: 60000 }),  // { item, buffer }
  // { text?, due_at?, now? } changes the post in Buffer, then the week's record
  edit: (id, post, ch, body) => T().api(`/review/items/${enc(id)}/schedule/${enc(post)}/${enc(ch)}`, { method: "PATCH", body, timeout: 60000 }),  // { item, buffer }
  queue: (days = 14) => T().api(`/review/buffer/queue?days=${days}`, { timeout: 60000 }),                         // { days, complete, posts }
  editBuffer: (bid, body) => T().api(`/review/buffer/posts/${enc(bid)}`, { method: "PATCH", body, timeout: 60000 }),  // { item, buffer, desk }
  deleteBuffer: bid => T().api(`/review/buffer/posts/${enc(bid)}`, { method: "DELETE", timeout: 60000 }),            // { item, buffer, desk }
  generate: body => T().api("/review/social/generate", { method: "POST", body }),                    // { request }
  requests: () => T().api("/review/social/generate"),                                                // { requests }
  dropRequest: id => T().api(`/review/social/generate/${enc(id)}`, { method: "DELETE" }),             // { request }
  media: (id, name) => T().media(`/review/items/${enc(id)}/media/${enc(name)}`, { accept: TYPES[name.split(".").pop()] }),  // a Blob
};

// ---------------------------------------------------------------- words and the week's model
const CH = {
  instagram: { label: "Instagram", limit: 2200 }, story: { label: "Story", limit: 0 }, facebook: { label: "Facebook", limit: 63206 },
  threads: { label: "Threads", limit: 500 }, linkedin: { label: "LinkedIn", limit: 3000 }, x: { label: "X", limit: 280 },
  bluesky: { label: "Bluesky", limit: 300 }, substack: { label: "Substack", limit: 0 },
};
const CH_ORDER = Object.keys(CH);
const chLabel = ch => CH[ch]?.label || ch;
const lengthOn = (ch, t) => [...(ch === "x" ? t.replace(/https?:\/\/\S+/g, "x".repeat(23)) : t)].length;  // X counts every link as 23
const KIND_COLOR = { "Daily Liturgy": "var(--cat-6)", "Mere Fidelity": "var(--cat-1)", "Christians Reading Classics": "var(--cat-5)", "The Faith Received": "var(--cat-3)",
  Essay: "var(--cat-2)", "Essay (older)": "var(--cat-2)", "Year end": "var(--cat-4)", "Gift membership": "var(--cat-4)", "Mere Orthodoxy": "var(--cat-ink)", Reel: "var(--cat-7)" };
const STATUS = {
  new: ["Ready for review", "var(--accent)"], changes: ["Changes requested", "var(--c-lifetime)"], approved: ["Approved", "var(--cat-8)"],
  scheduled: ["Scheduled", "var(--cat-5)"], superseded: ["Replaced by a newer build", "var(--c-subscriber)"],
};
const STATE = { waiting: ["Waiting", "var(--muted)"], approved: ["Approved", "var(--cat-8)"], changes: ["Needs changes", "var(--alert)"], scheduled: ["Scheduled", "var(--cat-5)"] };
const TZ = "America/Chicago";
const CLOCK = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const LABEL = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
// An instant as Central wall time { date: "2026-12-09", time: "09:00" }, and back
function wall(iso) {
  const o = Object.fromEntries(CLOCK.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour}:${o.minute}` };
}
function fromWall(date, time) {
  const want = Date.parse(`${date}T${time}:00Z`);
  let t = want;
  for (let i = 0; i < 2; i++) { const w = wall(t); t += want - Date.parse(`${w.date}T${w.time}:00Z`); }  // twice settles a DST edge
  return new Date(t).toISOString();
}
const ymdCentral = iso => wall(iso).date;
const whenLabel = iso => { const o = Object.fromEntries(LABEL.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${o.weekday} ${o.month} ${o.day}, ${o.hour}:${o.minute} ${o.dayPeriod}`; };
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dayHead = ymd => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const shortDay = ymd => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
// An item's days: data.week to data.end, or the seven days from data.week when it has no end
const endOf = (from, end) => end || addDays(from, 6);
const rangeLabel = (from, to) => from === to ? shortDay(from) : `${shortDay(from)} to ${shortDay(to)}`;
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const andList = parts => { const p = parts.filter(Boolean); return p.length > 1 ? `${p.slice(0, -1).join(", ")} and ${p.at(-1)}` : p[0] || ""; };
const errText = e => e?.message || "Something went wrong";
const isHttps = u => /^https:\/\/[^\s"'<>`]+$/i.test(String(u || ""));
const indent = s => String(s).split("\n").map(l => `    ${l}`).join("\n");

const edOf = (item, p) => item.edits?.posts?.[p.id] || {};
const atOf = (item, p) => edOf(item, p).at ?? p.at;  // the team's time, else the suggestion
const postsOf = item => [...(item.data?.posts || [])].sort((a, b) => Date.parse(atOf(item, a)) - Date.parse(atOf(item, b)));
const captionsIn = p => CH_ORDER.filter(ch => ch in (p.captions || {}) || (p.channels || []).includes(ch));
const captionOf = (item, p, ch) => edOf(item, p).captions?.[ch] ?? p.captions?.[ch] ?? "";
const isEdited = (item, p, ch) => { const e = edOf(item, p).captions?.[ch]; return e != null && e !== (p.captions?.[ch] ?? ""); };
const channelsOf = (item, p) => { const on = edOf(item, p).channels || p.channels || []; return CH_ORDER.filter(ch => on.includes(ch)); };
// scheduled[ch] is { buffer_id, due_at, by, at } once Buffer has it, or { pending, by, at }: a claim the server keeps
// when Buffer's answer wasn't clear. Either one holds the channel: its caption and switch are locked until it's removed.
const scheduledOf = (item, p) => edOf(item, p).scheduled || {};
const onBuffer = (item, p, ch) => !!scheduledOf(item, p)[ch]?.buffer_id;
const claimed = (item, p, ch) => { const r = scheduledOf(item, p)[ch]; return !!r && !r.buffer_id; };
const errCode = e => e?.data?.code || "";
const reloadFailed = () => toast("Couldn't reload the week. Refresh to see the latest.");
const ahead = iso => Date.parse(iso) > Date.now();
// claim_recent: when the server will let a claim be cleared, from its clear_after field or the time in its message
function clearAfter(e) {
  const at = Date.parse(e?.data?.clear_after || errText(e).match(/\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)/)?.[0] || "");
  return Number.isFinite(at) ? `after ${new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "in 15 minutes";
}
function stateOf(item, p) {
  const st = edOf(item, p).status, on = channelsOf(item, p), sch = scheduledOf(item, p);
  if (st === "approved") return on.length && on.every(ch => sch[ch]?.buffer_id) ? "scheduled" : "approved";
  return st === "changes" ? "changes" : "waiting";
}
// What Schedule approved sends: approved posts still ahead, each with its channels not yet on Buffer
const toSchedule = item => postsOf(item).filter(p => edOf(item, p).status === "approved" && ahead(atOf(item, p)))
  .map(p => ({ p, chs: channelsOf(item, p).filter(ch => !scheduledOf(item, p)[ch]) })).filter(x => x.chs.length);

// What survives the view being rebuilt. Memory only.
// Remembered per browser: List or Calendar, and the calendar's range and layout
const keep = (k, v) => { try { return v === undefined ? localStorage.getItem(`moos-rs-${k}`) : localStorage.setItem(`moos-rs-${k}`, v); } catch { return null; } };
const MEM = { mode: keep("mode") === "calendar" ? "calendar" : "list", screen: { kind: "list" }, list: null, listErr: null, gen: null, genErr: null, genBusy: new Set(), items: new Map(), art: new Map(), artFor: null, results: new Map() };

async function loadList() {
  try { MEM.list = (await API.list())?.items || []; MEM.listErr = null; } catch (e) { MEM.listErr = errText(e); }
}
async function loadItem(id) {
  const d = await API.get(id);
  MEM.items.set(id, { item: d.item, revisions: d.revisions || [] });
}
const merge = (id, item) => { const r = MEM.items.get(id); if (r && item) r.item = { ...r.item, ...item, data: item.data ?? r.item.data }; };
// One file of a post's artwork as an object URL, fetched once. Opening another week lets the last one's files go.
function artUrl(itemId, name) {
  if (MEM.artFor !== itemId) { for (const job of MEM.art.values()) job.then(u => URL.revokeObjectURL(u)).catch(() => {}); MEM.art.clear(); MEM.artFor = itemId; }
  if (!MEM.art.has(name)) {
    const job = API.media(itemId, name).then(blob => URL.createObjectURL(blob));
    MEM.art.set(name, job);
    job.catch(() => MEM.art.delete(name));
  }
  return MEM.art.get(name);
}

// ---------------------------------------------------------------- the master prompt
function buildPrompt(item) {
  const week = item.data?.week || item.recorded, end = item.data?.end, title = String(item.title);
  // Monday to Sunday lives in weekly-<monday>/, any other range in social-<from>_<to>/
  const weekly = !end || (end === addDays(week, 6) && new Date(`${week}T12:00:00Z`).getUTCDay() === 1);
  const folder = `communications/social/${weekly ? `weekly-${week}` : `social-${week}_${end}`}`;
  const posts = postsOf(item), weekNote = String(item.edits?.notes || "").trim();
  const label = p => `${whenLabel(atOf(item, p))}, ${p.kind}: ${p.title} (${p.id})`;
  const out = [
    `Revise the social posts for ${/^Week/.test(title) ? `the ${title.replace(/^Week/, "week")}` : title} in ${folder}/. Change only what the notes below ask for and keep everything else as it is.`,
    "Follow memory/brand-voice.md and the Instagram rules in skills/social-post.md.",
    `When the changes are made, rebuild the week and send it to the Review Desk with node website/tools/review-desk/submit-social.mjs ${folder}. It arrives as revision ${item.revision + 1}.`,
    "",
  ];
  if (weekNote) out.push("Notes on the whole week:", weekNote, "");
  const flagged = posts.filter(p => edOf(item, p).status === "changes" || String(edOf(item, p).note || "").trim());
  if (flagged.length) {
    out.push("Posts to change:");
    for (const p of flagged) {
      const e = edOf(item, p), note = String(e.note || "").trim();
      out.push(`- ${label(p)}`);
      if (e.status === "changes") out.push(note ? "  Marked Needs changes." : "  Marked Needs changes with no note. Look at it again.");
      if (note) out.push("  Note:", indent(note));
    }
    out.push("");
  }
  const edits = posts.flatMap(p => captionsIn(p).filter(ch => isEdited(item, p, ch)).map(ch => [p, ch]));
  if (edits.length) {
    out.push("Edited captions. Put the new text into the week's copy (build/copy.py) as written so the next build keeps it:");
    for (const [p, ch] of edits) out.push(`- ${label(p)}, ${chLabel(ch)}`, "  Was:", indent(p.captions?.[ch] ?? ""), "  Now:", indent(captionOf(item, p, ch)));
    out.push("");
  }
  if (!weekNote && !flagged.length && !edits.length) out.push("(No notes yet. Notes, posts marked Needs changes and edited captions appear here.)", "");
  return out.join("\n").trimEnd();
}

// ---------------------------------------------------------------- a post in Buffer: its time and its menu (the desk and the queue)
// A date and a time field in Central. commit(date, time) runs when the focus leaves both with each filled in.
function timeFields(iso, disabled, commit) {
  const w = wall(iso);
  const date = h("input", { type: "date", value: w.date, disabled });
  const time = h("input", { type: "time", value: w.time, disabled });
  const box = h("div", { class: "rs-when2" }, h("label", {}, h("span", { class: "lbl" }, "Date"), date), h("label", {}, h("span", { class: "lbl" }, "Time (Central)"), time));
  box.pick = () => date.value && time.value ? { date: date.value, time: time.value } : null;
  if (commit) box.addEventListener("focusout", e => { const v = box.pick(); if (v && !box.contains(e.relatedTarget)) commit(v.date, v.time); });
  return box;
}
// The server's codes for a Buffer change, in plain words
function bufferErr(e, label) {
  const detail = typeof e?.data?.detail === "string" ? e.data.detail : "";
  return {
    already_sent: `The ${label} post has gone out already. Change it on ${label} itself.`,
    not_scheduled: `${label} isn't scheduled anymore.`,
    not_found: "Buffer doesn't have that post anymore.",
    claim_only: "Buffer's answer for this channel wasn't recorded. Check Buffer and clear it first.",
    buffer_refused: `Buffer didn't make the change${detail ? `: ${detail}` : "."}`,
    buffer_unclear: "Buffer's answer couldn't be read. Check Buffer before trying again.",
    rate_limited: "Too many changes at once. Try again in a minute.",
    past_time: "That time has passed. Pick a later one.",
    superseded: "A newer build of this week came in. Change it from that one.",
    not_configured: "Buffer isn't connected to the desk.",
    not_ours: "That post isn't on one of Mere Orthodoxy's channels.",
  }[errCode(e)] || errText(e);
}
// The menu for one post in Buffer. st keeps its state across repaints: { mode, busy, err, text }.
// o: { label, due, text, editText?, patch(body), remove() -> message?, done(message), close?, failed? }
function bufferMenu(st, o) {
  const box = h("div", { class: "rd-confirm rs-bmenu" });
  const btn = (label, onclick, cls = "btn quiet") => h("button", { type: "button", class: cls, disabled: !!st.busy, onclick }, label);
  const to = mode => () => { Object.assign(st, { mode, err: "" }); paint(); };
  const acts = (...b) => h("div", { class: "rd-acts" }, ...b);
  async function run(job, said, busyLabel) {
    Object.assign(st, { busy: busyLabel, err: "" }); paint();
    try {
      const msg = await job();
      st.busy = false;
      return o.done(typeof msg === "string" ? msg : said);
    } catch (e) { Object.assign(st, { busy: false, err: bufferErr(e, o.label) }); }
    if (o.failed) o.failed();
    paint();
  }
  function paint() {
    let body;
    if (st.mode === "edit") {
      const ta = h("textarea", { rows: 5, value: st.text ?? o.text ?? "", "aria-label": `${o.label} text`, oninput: () => { st.text = ta.value; } });
      body = [ta, acts(btn(st.busy || "Save to Buffer", () => run(() => o.patch({ text: ta.value }), `${o.label} text saved to Buffer`, "Saving to Buffer"), "btn solid"), btn("Back", to("menu")))];
    } else if (st.mode === "resched") {
      const f = timeFields(st.pick ? fromWall(st.pick.date, st.pick.time) : o.due, !!st.busy);
      const send = () => {
        const v = f.pick();
        if (!v) { st.err = "Pick a date and a time."; return paint(); }
        st.pick = v;
        const iso = fromWall(v.date, v.time);
        if (!ahead(iso)) { st.err = "That time has passed. Pick a later one."; return paint(); }
        run(() => o.patch({ due_at: iso }), `${o.label} moved to ${whenLabel(iso)}`, "Saving the new time");
      };
      body = [f, acts(btn(st.busy || "Save new time", send, "btn solid"), btn("Back", to("menu")))];
    } else if (st.mode === "now") {
      body = [h("p", {}, `Publish to ${o.label} now?`), acts(btn(st.busy || "Yes, publish now", () => run(() => o.patch({ now: true }), `Sent to ${o.label}`, "Publishing"), "btn solid"), btn("Back", to("menu")))];
    } else if (st.mode === "cancel") {
      body = [h("p", {}, `Cancel the ${o.label} post? Buffer deletes it and it won't go out.`), acts(btn(st.busy || "Yes, cancel the post", () => run(o.remove, `${o.label} post canceled`, "Canceling"), "btn solid"), btn("Keep it", to("menu")))];
    } else {
      const link = (label, onclick, cls = "") => btn(label, onclick, `plain rd-link${cls}`);
      body = [h("div", { class: "rd-iacts" }, link("Edit text", o.editText || to("edit")), link("Reschedule", to("resched")), link("Publish now", to("now")), link("Cancel post", to("cancel"), " alert"), o.close ? link("Close", o.close) : null)];
    }
    box.classList.toggle("idle", !st.mode || st.mode === "menu");
    put(box, ...body, st.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), st.err) : null);
  }
  paint();
  return box;
}

// ---------------------------------------------------------------- the calendar's model: every post on every channel, from the desk and from Buffer
const PHONE = matchMedia("(max-width: 760px)");
const ABBR = { instagram: "IG", story: "ST", facebook: "FB", threads: "TH", linkedin: "LI", x: "X", bluesky: "BS", substack: "SS" };
const CSTATE = {
  waiting: ["Waiting", "var(--muted)"], approved: ["Approved", "var(--cat-8)"], changes: ["Needs changes", "var(--alert)"], scheduled: ["Scheduled", "var(--cat-5)"],
  sending: ["Sending", "var(--cat-5)"], published: ["Published", "var(--ink)"], due: ["Due in Buffer", "var(--ink)"], held: ["Check Buffer", "var(--c-lifetime)"], failed: ["Failed", "var(--alert)"],
};
const QUEUE_DAYS = 60;  // the queue route's most; it reads from a day back
const ICON_URL = "https://mereorthodoxy.com/assets/images/app/icon-180.png";
// Runtime only. art holds every week's files for the calendar (the desk's artUrl keeps one week at a time).
const CAL = { queue: null, queueErr: null, loading: false, failed: new Set(), itemErr: null, art: new Map() };
MEM.cal = { range: keep("cal-range") || "week", anchor: null, filter: "", layout: { phone: keep("cal-layout-phone") || "list", wide: keep("cal-layout-wide") || "grid" } };
const todayCentral = () => wall(Date.now()).date;
const layoutOf = () => MEM.cal.range === "day" ? "list" : MEM.cal.layout[PHONE.matches ? "phone" : "wide"];
function calRange() {
  const a = MEM.cal.anchor || todayCentral(), r = MEM.cal.range, monday = d => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
  if (r === "day") return { from: a, to: a, gridFrom: a, gridTo: a, title: `${dayHead(a)}, ${a.slice(0, 4)}` };
  if (r === "week") { const from = monday(a), to = addDays(from, 6); return { from, to, gridFrom: from, gridTo: to, title: `${shortDay(from)} to ${shortDay(to)}, ${to.slice(0, 4)}` }; }
  const from = `${a.slice(0, 7)}-01`, to = addDays(shiftMonth(from, 1), -1);
  return { from, to, gridFrom: monday(from), gridTo: addDays(monday(to), 6), title: new Date(`${from}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) };
}
// The newest revision of each desk week (superseded ones are left out by the list) that reaches the days shown, give or take
// a week for a post whose time was moved
function deskIds(from, to) {
  const newest = new Map();
  for (const x of MEM.list || []) { const k = x.source_id || x.id, o = newest.get(k); if (x.status !== "superseded" && (!o || x.revision > o.revision)) newest.set(k, x); }
  return [...newest.values()].filter(x => { const w = x.week || x.recorded; return /^\d{4}-\d\d-\d\d$/.test(w || "") && w <= addDays(to, 7) && endOf(w, x.end) >= addDays(from, -7); }).map(x => x.id);
}
function calEntries(ids) {
  const out = [], byBid = new Map((CAL.queue?.posts || []).map(q => [q.id, q])), seen = new Set();
  for (const id of ids) {
    const item = MEM.items.get(id)?.item, errs = MEM.results.get(id) || {};
    if (!item) continue;
    for (const p of postsOf(item)) {
      const e = edOf(item, p), sch = scheduledOf(item, p);
      for (const ch of channelsOf(item, p)) {
        const rec = sch[ch], bid = rec?.buffer_id || null, q = bid ? byBid.get(bid) : null, fail = q?.status === "error" || (!rec && errs[`${p.id}/${ch}`]);
        if (bid) seen.add(bid);
        const state = fail ? "failed" : q?.status === "sending" ? "sending" : rec?.published_now ? "published" : bid ? (ahead(rec.due_at) ? "scheduled" : "due")
          : rec ? "held" : e.status === "approved" ? "approved" : e.status === "changes" ? "changes" : "waiting";
        out.push({ key: `${id}/${p.id}/${ch}`, at: rec?.due_at || atOf(item, p), ch, title: p.title, state, item, p, rec, bid, q, text: captionOf(item, p, ch), error: q?.error || (!rec && errs[`${p.id}/${ch}`]) || null });
      }
    }
  }
  for (const q of CAL.queue?.posts || []) if (!seen.has(q.id)) {
    const ch = q.desk?.channel || (q.service === "twitter" ? "x" : q.service);
    out.push({ key: `b/${q.id}`, at: q.due_at, ch, title: String(q.text || "").split("\n")[0].replace(/https?:\/\/\S+/g, "").trim() || "(no text)", state: q.status === "error" ? "failed" : q.status === "sending" ? "sending" : "scheduled",
      bid: q.id, q, text: q.text || "", error: q.error });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
const entryLabel = e => e.q && !e.item ? serviceOf(e.q) : chLabel(e.ch);
const clockOf = iso => new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
function calArt(itemId, name) {
  const k = `${itemId}/${name}`;
  if (!CAL.art.has(k)) { const job = API.media(itemId, name).then(b => URL.createObjectURL(b)); CAL.art.set(k, job); job.catch(() => CAL.art.delete(k)); }
  return CAL.art.get(k);
}
// The picture a post shows on this channel (or, for "thumb", any it has), as a promise of a URL, or null
function pictureOf(e, kind) {
  if (e.item) {
    const m = e.p.media || {}, id = e.item.id;
    const order = { story: ["story"], wide: ["wide", "feed"], feed: ["feed", "wide"] }[kind] || ["feed", "wide", "story", "reel_cover"];
    for (const k of order) if (m[k]?.length) return calArt(id, m[k][0]);
    return kind === "thumb" && linkCardOk(e.p.link_image) ? T().image(e.p.link_image) : null;
  }
  const a = e.q.assets?.[0];
  return a ? T().image(a.thumb || a.url) : null;
}
const linkCardOk = u => { try { const x = new URL(u); return x.protocol === "https:" && ["mereorthodoxy.com", "storage.ghost.io", "images.unsplash.com"].includes(x.hostname); } catch { return false; } };
const linkOf = e => e.p?.link || String(e.text).match(/https:\/\/\S+/)?.[0] || "";
function pic(job, cls = "") {
  const el = h("img", { alt: "", decoding: "async", class: cls || null });
  job.then(u => { el.src = u; }).catch(() => el.replaceWith(h("span", { class: "lbl rs-nopic" }, "Couldn't load the image")));
  return el;
}

// A plain, platform-like frame for one post on one channel, from our own data. No platform marks: the channel is named in text.
let avatarJob = null;
function mockup(e, label) {
  const m = e.p?.media || {}, ch = e.ch;
  const avatar = h("span", { class: "rs-mk-av" }, "MO");
  (avatarJob ||= T().image(ICON_URL)).then(u => put(avatar, h("img", { src: u, alt: "" }))).catch(() => {});  // the initials stay
  const head = h("div", { class: "rs-mk-h" }, avatar, h("span", { class: "rs-mk-who" }, h("strong", {}, "Mere Orthodoxy"), h("span", {}, label)));
  const text = (limit, lead) => {
    const t = String(e.text || ""), box = h("p", { class: "rs-mk-text" });
    const full = () => put(box, lead ? h("strong", {}, lead, " ") : null, t);
    if (!limit || [...t].length <= limit) full();
    else put(box, lead ? h("strong", {}, lead, " ") : null, [...t].slice(0, limit).join("").trimEnd(), "… ", h("button", { type: "button", class: "rs-mk-more", onclick: full }, "more"));
    return box;
  };
  const frame = (job, shape) => h("div", { class: `rs-mk-img ${shape}` }, job ? pic(job) : h("span", { class: "lbl" }, "No image"));
  const card = () => {
    const link = linkOf(e);
    if (!link) return null;
    let host = ""; try { host = new URL(link).hostname.replace(/^www\./, ""); } catch { host = link; }
    return h("div", { class: "rs-mk-card" }, linkCardOk(e.p?.link_image) ? h("div", { class: "rs-mk-img wide" }, pic(T().image(e.p.link_image))) : null,
      h("p", {}, h("span", { class: "lbl" }, host), h("strong", {}, e.title)));
  };
  const picture = kind => pictureOf(e, kind);
  let body;
  if (ch === "story") {
    body = [h("div", { class: "rs-mk-img tall" }, picture("story") ? pic(picture("story")) : h("span", { class: "lbl" }, "No image"),
      linkOf(e) ? h("span", { class: "rs-mk-sticker" }, (() => { try { return new URL(linkOf(e)).hostname.replace(/^www\./, ""); } catch { return "Link"; } })()) : null)];
  } else if (ch === "instagram" && e.item && m.reel?.length && !m.feed?.length) {
    const v = h("video", { controls: true, playsinline: true, preload: "metadata", "aria-label": `${e.title} Reel` });
    if (m.reel_cover?.[0]) calArt(e.item.id, m.reel_cover[0]).then(u => { v.poster = u; }).catch(() => {});  // no cover: the first frame shows
    calArt(e.item.id, m.reel[0]).then(u => { v.src = u; }).catch(x => v.replaceWith(h("p", { class: "lbl" }, `Couldn't load the Reel: ${errText(x)}`)));
    body = [h("div", { class: "rs-mk-img tall" }, v), text(125, "mereorthodoxy")];
  } else if (ch === "instagram") {
    const names = e.item ? m.feed || [] : [];
    const imgs = names.length > 1 ? h("div", { class: "rs-mk-img feed" }, h("div", { class: "rs-strip", tabindex: "0", "aria-label": `${names.length} slides` }, names.map(n => pic(calArt(e.item.id, n)))),
      h("span", { class: "rs-mk-count" }, `${names.length} slides`)) : frame(picture("feed"), "feed");
    body = [imgs, text(125, "mereorthodoxy")];
  } else if (ch === "facebook" || ch === "linkedin") {
    const job = picture("feed");
    body = [text(280), job ? frame(job, "wide") : card()];
  } else {
    const job = picture("wide");
    body = [text(0), job ? frame(job, "wide") : card()];
  }
  return h("div", { class: `rs-mk ${ch}` }, ch === "story" ? null : head, body);
}

// ---------------------------------------------------------------- the view
function view() {
  const el = h("div", { class: "view rd rs" });
  let alive = true, rec = null, chain = Promise.resolve(), poll = null, genAsked = false;
  const W = { tabs: {}, art: {}, confirm: null, sending: false, approveAll: false, copied: false, unsched: null, removing: false, menu: null, editing: null, boxes: {}, cards: {} };
  // a focused field saves on blur; blur it before the page under it is replaced
  const flush = () => { const a = document.activeElement; if (a && el.contains(a) && a.matches("textarea")) a.blur(); };
  const go = screen => { flush(); MEM.screen = screen; Object.assign(W, { tabs: {}, art: {}, confirm: null, sending: false, approveAll: false, copied: false, unsched: null, removing: false, menu: null, editing: null }); paint(); scrollTo(0, 0); };
  const still = id => alive && MEM.screen.kind === "week" && MEM.screen.id === id;

  const head = (title, ...right) => h("div", { class: "head rise" }, h("div", { class: "rd-htitle" }, h("p", { class: "lbl" }, "Review Desk"), h("h1", {}, title)), h("div", { class: "rd-head-r" }, ...right, T().chip()));
  const failCard = (what, msg, retry) => h("div", { class: "card empty rise" }, h("h2", {}, what), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));

  function paint() {
    if (!alive) return;
    const g = T().gate();
    if (g) return put(el, head("Social"), g);
    if (MEM.screen.kind === "week") return paintWeek();
    paintList();
  }

  // -------------------------------------------------------------- the weeks
  const listHead = () => head("Social",
    M.chipset([["list", "List"], ["calendar", "Calendar"]], MEM.mode, v => { if (v === MEM.mode) return; MEM.mode = v; keep("mode", v); paint(); }),
    h("button", { type: "button", class: "btn solid", onclick: () => generateDialog(queued) }, "Generate"));
  function paintList() {
    if (!genAsked) { genAsked = true; refreshGen(); }
    if (MEM.mode === "calendar" && MEM.list) return paintCalendar();
    if (!MEM.list) {
      if (MEM.listErr) return put(el, listHead(), failCard("Couldn't load the weeks", MEM.listErr, () => { MEM.listErr = null; paint(); }));
      loadList().then(() => alive && MEM.screen.kind === "list" && paint());
      return put(el, listHead(), h("div", { class: "skel", style: "height: 64px" }), h("div", { class: "skel" }));
    }
    // newest first, so a generated range lands at the top whatever days it covers
    const rows = [...MEM.list].sort((a, b) => (b.created || 0) - (a.created || 0) || String(b.recorded).localeCompare(String(a.recorded)) || b.revision - a.revision);
    const reqs = shownRequests();
    put(el, listHead(),
      MEM.genErr ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't read the generate requests: ${MEM.genErr}`) : null,
      reqs.length ? h("div", { class: "rd-rows rise" }, reqs.map(requestRow)) : null,
      rows.length ? h("div", { class: "rd-rows rise" }, rows.map(row)) : h("div", { class: "card empty rise" }, h("h2", {}, "No weeks to review"),
        h("p", { class: "lbl" }, "Each week's posts land here after the weekly build. A week brings its artwork and its captions for every channel.")));
  }

  // -------------------------------------------------------------- generate requests: queued, running and failed show above the weeks
  const onList = () => alive && MEM.screen.kind === "list";
  const busyGen = () => (MEM.gen || []).some(r => r.status === "queued" || r.status === "running");
  const shownRequests = () => (MEM.gen || []).filter(r => ["queued", "running", "failed"].includes(r.status));
  // While one is queued or running, read them again every 30 s. One turning done brings its new item into the list.
  async function refreshGen() {
    clearTimeout(poll);
    const sig = () => JSON.stringify([shownRequests(), MEM.genErr]), was = sig();
    const before = new Set((MEM.gen || []).filter(r => r.status !== "done").map(r => r.id));
    try { MEM.gen = (await API.requests()).requests; MEM.genErr = null; } catch (e) { MEM.genErr = errText(e); }
    if (!alive) return;
    const done = (MEM.gen || []).some(r => r.status === "done" && before.has(r.id));
    if (done) await loadList();
    if (onList() && (done || sig() !== was)) paint();
    if (busyGen()) poll = setTimeout(refreshGen, 30000);
  }
  function queued(req) {
    MEM.gen = [req, ...(MEM.gen || []).filter(r => r.id !== req.id)];
    toast(`Queued ${rangeLabel(req.from, req.to)}`);
    if (onList()) paint();
    clearTimeout(poll); poll = setTimeout(refreshGen, 30000);
  }
  async function dropRequest(r, said) {
    MEM.genBusy.add(r.id); if (onList()) paint();
    try { await API.dropRequest(r.id); toast(said); }
    catch (e) { toast(genErr(e)); }
    MEM.genBusy.delete(r.id);
    await refreshGen();
    if (onList()) paint();
  }
  async function retry(r) {
    MEM.genBusy.add(r.id); if (onList()) paint();
    try {
      queued((await API.generate({ from: r.from, to: r.to, ...(r.notes ? { notes: r.notes } : {}) })).request);
      try { await API.dropRequest(r.id); } catch (e) { toast(`Queued again. The failed request is still listed: ${genErr(e)}`); }
    } catch (e) { toast(genErr(e)); }
    MEM.genBusy.delete(r.id);
    await refreshGen();
    if (onList()) paint();
  }
  function requestRow(r) {
    const busy = MEM.genBusy.has(r.id), btn = (label, onclick, cls = "btn quiet") => h("button", { type: "button", class: cls, disabled: busy, onclick }, label);
    const line = { queued: "Queued", running: `Generating since ${new Date(r.started || r.created).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}`, failed: "Failed" }[r.status];
    return h("div", { class: `rd-row rs-greq ${r.status}` },
      h("span", { class: "rd-show", style: `--c: ${r.status === "failed" ? "var(--alert)" : "var(--accent)"}` }, rangeLabel(r.from, r.to)),
      h("div", { class: "rd-rmain" },
        h("span", { class: "rd-rtitle" }, line),
        r.status === "failed" ? h("span", { class: "rs-gfail" }, r.error || "The generator gave no reason.") : null,
        r.notes ? h("span", { class: "rd-rmeta rs-gnotes" }, r.notes) : null),
      h("div", { class: "rd-rside" },
        r.status === "queued" ? btn("Cancel", () => dropRequest(r, `Canceled ${rangeLabel(r.from, r.to)}`)) : null,
        r.status === "failed" ? btn("Retry", () => retry(r), "btn solid") : null,
        r.status === "failed" ? btn("Dismiss", () => dropRequest(r, "Dismissed")) : null));
  }

  // -------------------------------------------------------------- the calendar
  async function loadCal(ids) {
    CAL.loading = true;
    const jobs = ids.filter(id => !MEM.items.has(id) && !CAL.failed.has(id)).map(id => loadItem(id).catch(e => { CAL.failed.add(id); CAL.itemErr = errText(e); }));
    if (!CAL.queue && !CAL.queueErr) jobs.push(API.queue(QUEUE_DAYS).then(d => { CAL.queue = d; }, e => { CAL.queueErr = errText(e); }));
    await Promise.all(jobs);
    CAL.loading = false;
    if (onList()) paint();
  }
  function paintCalendar() {
    const c = MEM.cal, r = calRange(), ids = deskIds(r.gridFrom, r.gridTo), layout = layoutOf();
    const waiting = (!CAL.queue && !CAL.queueErr) || ids.some(id => !MEM.items.has(id) && !CAL.failed.has(id));
    if (waiting && !CAL.loading) loadCal(ids);
    const set = (k, v) => { c[k] = v; paint(); };
    const all = waiting ? [] : calEntries(ids).filter(e => { const d = ymdCentral(e.at); return d >= r.gridFrom && d <= r.gridTo; });
    const chans = [...new Set(all.map(e => e.ch))].sort((a, b) => (CH_ORDER.indexOf(a) + 1 || 99) - (CH_ORDER.indexOf(b) + 1 || 99));
    if (c.filter && !chans.includes(c.filter)) c.filter = "";
    const shown = all.filter(e => !c.filter || e.ch === c.filter);
    const step = n => set("anchor", c.range === "day" ? addDays(r.from, n) : c.range === "week" ? addDays(r.from, 7 * n) : shiftMonth(r.from, n));
    const unit = { day: "day", week: "week", month: "month" }[c.range];
    // Buffer's queue reaches a day back and QUEUE_DAYS ahead; outside that only the desk's own records show
    const qFrom = addDays(todayCentral(), -1), qTo = addDays(todayCentral(), QUEUE_DAYS);
    const partial = CAL.queue && (r.gridFrom < qFrom || r.gridTo > qTo);
    put(el, listHead(),
      h("div", { class: "rs-calbar rise" },
        M.chipset([["day", "Today"], ["week", "This Week"], ["month", "This Month"]], c.range, v => { keep("cal-range", v); c.anchor = null; set("range", v); }),
        c.range === "day" ? null : M.chipset([["grid", "Grid"], ["list", "List"]], layout, v => { c.layout[PHONE.matches ? "phone" : "wide"] = v; keep(`cal-layout-${PHONE.matches ? "phone" : "wide"}`, v); paint(); }),
        h("div", { class: "rs-calnav" },
          h("button", { type: "button", class: "rs-nudge", "aria-label": `Previous ${unit}`, onclick: () => step(-1) }, "‹"),
          h("button", { type: "button", class: "btn quiet", onclick: () => set("anchor", null) }, "Today"),
          h("button", { type: "button", class: "rs-nudge", "aria-label": `Next ${unit}`, onclick: () => step(1) }, "›"),
          h("h2", { "aria-live": "polite" }, r.title))),
      chans.length > 1 ? M.chipset([["", "All channels"], ...chans.map(ch => [ch, chLabel(ch)])], c.filter, v => set("filter", v)) : null,
      CAL.queueErr ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't read Buffer, so only the desk's posts show: ${CAL.queueErr}`) : null,
      CAL.itemErr ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't load a week: ${CAL.itemErr}`) : null,
      partial ? h("p", { class: "lbl rs-calnote" }, `Posts made outside the desk show from ${shortDay(qFrom)} to ${shortDay(qTo)}, as far as Buffer's queue reaches.`) : null,
      waiting ? h("div", { class: "skel", style: "height: 360px" }) : layout === "grid" ? calGrid(r, shown) : calList(r, shown));
  }
  const chipFor = e => {
    const st = CSTATE[e.state];
    return h("button", { type: "button", class: "rs-cchip", "data-key": e.key, style: `--c: ${st[1]}`, "aria-label": `${clockOf(e.at)}, ${entryLabel(e)}, ${e.title}, ${st[0]}`, onclick: () => preview(e) },
      h("span", { class: "rs-cmeta2" }, h("span", {}, clockOf(e.at)), h("span", { class: "rs-ab" }, ABBR[e.ch] || entryLabel(e).slice(0, 2).toUpperCase())), h("span", { class: "rs-cname" }, e.title));
  };
  function calGrid(r, list) {
    const today = todayCentral(), n = Math.round((Date.parse(r.gridTo) - Date.parse(r.gridFrom)) / 864e5) + 1;
    return h("div", { class: `rs-mgrid rise${MEM.cal.range === "week" ? " week" : ""}` },
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(w => h("span", { class: "rs-mwd", "aria-hidden": "true" }, w.slice(0, 3))),
      Array.from({ length: n }, (_, i) => {
        const d = addDays(r.gridFrom, i), here = list.filter(e => ymdCentral(e.at) === d);
        return h("div", { class: `rs-mcell${d < r.from || d > r.to ? " out" : ""}${d === today ? " today" : ""}`, role: "group", "aria-label": dayHead(d) },
          h("span", { class: "rs-mday", "aria-current": d === today ? "date" : null }, String(+d.slice(8))), here.map(chipFor));
      }));
  }
  function calList(r, list) {
    const days = [...new Set(list.filter(e => { const d = ymdCentral(e.at); return d >= r.from && d <= r.to; }).map(e => ymdCentral(e.at)))];
    if (!days.length) return h("div", { class: "card empty rise" }, h("h2", {}, MEM.cal.range === "day" ? "Nothing on this day" : `Nothing this ${MEM.cal.range}`));
    const today = todayCentral();
    return h("div", { class: "rs-agenda rise" }, days.map(d => h("section", { class: "rs-aday" },
      MEM.cal.range === "day" ? null : h("h3", {}, dayHead(d), d === today ? h("span", { class: "rs-todaytag" }, "Today") : null),
      h("div", { class: "rs-arows" }, list.filter(e => ymdCentral(e.at) === d).map(e => {
        const st = CSTATE[e.state], job = pictureOf(e, e.ch === "story" ? "story" : "thumb");
        return h("button", { type: "button", class: "rs-arow", "data-key": e.key, style: `--c: ${st[1]}`, onclick: () => preview(e) },
          h("span", { class: "rs-atime" }, clockOf(e.at)),
          h("span", { class: "rs-athumb" }, job ? pic(job) : null),
          h("span", { class: "rs-amain" }, h("span", { class: "rs-aname" }, e.title), h("span", { class: "lbl" }, h("span", { class: "rs-atime2" }, `${clockOf(e.at)} · `), entryLabel(e))),
          h("span", { class: "rs-state" }, st[0]));
      })))));
  }

  // -------------------------------------------------------------- one post: a mock-up and its publishing details
  function preview(e) {
    const st = CSTATE[e.state], label = entryLabel(e), menu = { mode: "menu" };
    const close = () => dlg.close();
    const openDesk = (id, post) => { close(); go({ kind: "week", id, focus: post }); };
    const deskRef = e.item ? { id: e.item.id, post: e.p.id } : e.q?.desk ? { id: e.q.desk.item, post: e.q.desk.post } : null;
    const canChange = e.bid && (e.state === "scheduled" || e.state === "failed");
    const after = r => { if (r?.desk) MEM.items.delete(r.desk.item); if (e.item) MEM.items.delete(e.item.id); CAL.queue = null; };
    const by = e.rec?.by ? `${e.rec.by}, ${new Date(e.rec.at).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : null;
    const row = (k, v) => v ? [h("dt", {}, k), h("dd", {}, v)] : null;
    const link = linkOf(e);
    const details = h("dl", { class: "rs-pvd" },
      row("Channel", e.q?.channel_name ? `${label}, ${e.q.channel_name}` : label),
      row("When", `${whenLabel(e.at)} Central`),
      row("Status", h("span", { class: "rs-state", style: `--c: ${st[1]}` }, st[0])),
      row("Buffer post", e.bid || "Not in Buffer"),
      e.error ? row("Buffer's error", h("span", { class: "rs-gfail" }, e.error)) : null,
      row("From", e.item ? `${e.item.title}, revision ${e.item.revision}` : e.q?.desk ? "The desk" : "Buffer only"),
      row("Scheduled by", by),
      row("Link", link ? (isHttps(link) ? h("a", { href: link, target: "_blank", rel: "noopener" }, link) : link) : null),
      row("Alt text", e.p?.alt));
    const actions = h("div", { class: "rs-pvacts" },
      canChange ? bufferMenu(menu, {
        label, due: e.at, text: e.text,
        patch: async body => after(await API.editBuffer(e.bid, body)),
        remove: async () => { const r = await API.deleteBuffer(e.bid); after(r); return r.buffer === "not_found" ? `${label} wasn't in Buffer anymore` : `${label} post canceled`; },
        done: msg => { toast(msg); close(); if (onList()) paint(); },
      }) : null,
      deskRef ? h("button", { type: "button", class: "btn quiet", onclick: () => openDesk(deskRef.id, deskRef.post) }, "Open in desk") : null);
    const dlg = h("dialog", { class: "moos-dlg rs-pv", "aria-labelledby": "rs-pvt", onclose: () => { dlg.remove(); el.querySelector(`[data-key="${CSS.escape(e.key)}"]`)?.focus(); }, onclick: x => { if (x.target === dlg) close(); } },
      h("div", { class: "rs-pvhead" }, h("h2", { id: "rs-pvt" }, `${label}: ${e.title}`), h("button", { type: "button", class: "btn quiet", onclick: close }, "Close")),
      h("div", { class: "rs-pvbody" }, h("div", { class: "rs-pvmock" }, mockup(e, label)), h("div", { class: "rs-pvside" }, details, actions)));
    // keep Tab inside the panel
    dlg.addEventListener("keydown", x => {
      if (x.key !== "Tab") return;
      const f = [...dlg.querySelectorAll("button, a[href], textarea, input, select, video, [tabindex]:not([tabindex='-1'])")].filter(n => !n.disabled && n.getClientRects().length);
      if (!f.length) return;
      if (x.shiftKey && document.activeElement === f[0]) { x.preventDefault(); f.at(-1).focus(); }
      else if (!x.shiftKey && document.activeElement === f.at(-1)) { x.preventDefault(); f[0].focus(); }
    });
    document.body.append(dlg);
    dlg.showModal();
    dlg.querySelector(".rs-pvhead .btn").focus();
  }

  function row(x) {
    const st = STATUS[x.status] || [x.status, "var(--muted)"], from = x.week || x.recorded;
    const range = /^\d{4}-\d{2}-\d{2}$/.test(from || "") ? rangeLabel(from, endOf(from, x.end)) : "";
    return h("div", { class: "rd-row" },
      h("button", { type: "button", class: "rd-rbtn", "aria-label": `Open ${x.title}`, onclick: () => go({ kind: "week", id: x.id }) }),
      h("span", { class: "rd-show", style: "--c: var(--cat-7)" }, range),
      h("div", { class: "rd-rmain" }, h("span", { class: "rd-rtitle" }, x.title), h("span", { class: "rd-rmeta" }, [`Revision ${x.revision}`, x.posts_total != null && plural(x.posts_total, "post", "posts")].filter(Boolean).join(" · "))),
      h("div", { class: "rd-rside" },
        x.posts_total ? h("span", { class: "rd-flagn" }, `${fmt(x.posts_approved || 0)} of ${fmt(x.posts_total)} approved`) : null,
        x.posts_changes ? h("span", { class: "rd-flagn alert" }, plural(x.posts_changes, "needs changes", "need changes")) : null,
        x.notes_open ? h("span", { class: "rd-flagn" }, plural(x.notes_open, "note", "notes")) : null,
        x.posts_scheduled ? h("span", { class: "rd-flagn" }, `${fmt(x.posts_scheduled)} scheduled`) : null,
        h("span", { class: "rd-status", style: `--c: ${st[1]}` }, st[0])));
  }

  // -------------------------------------------------------------- one week
  function paintWeek() {
    const id = MEM.screen.id;
    rec = MEM.items.get(id) || null;
    const back = h("button", { type: "button", class: "back plain", onclick: () => { MEM.list = null; go({ kind: "list" }); } }, icon("back"), "All weeks");
    if (!rec) {
      put(el, back, h("div", { class: "skel", style: "height: 120px" }), h("div", { class: "skel" }));
      loadItem(id).then(() => still(id) && paintWeek()).catch(e => still(id) && put(el, back, failCard("Couldn't load this week", errText(e), () => paintWeek())));
      return;
    }
    const b = W.boxes = { head: h("div", { class: "rs-head" }), note: h("div", { class: "card rise" }), days: h("div", { class: "rs-days" }), prompt: h("div", { class: "card rd-prompt rise", id: "rs-prompt" }) };
    W.cards = {};
    b.days.classList.toggle("rs-hide-approved", !!MEM.hideApproved);
    put(el, back, b.head, b.note, b.prompt, b.days);
    put(b.days, days());
    paintHead(); paintNote(); paintPrompt();
    const focus = MEM.screen.focus;
    if (focus && W.cards[focus]) { MEM.screen.focus = null; requestAnimationFrame(() => W.cards[focus].card.scrollIntoView({ block: "start" })); }
  }
  // panels too: after Buffer changes, which locks or frees captions (never after a plain save, which would take the focus)
  const refreshBits = panels => { paintHead(); paintPrompt(); for (const p of postsOf(rec.item)) { const c = W.cards[p.id]; if (c) { c.paintActs(); c.paintTabs(); if (panels) { c.paintPanel(); c.paintTime(); } else c.paintMeta(); } } };

  function paintHead() {
    const { item } = rec, posts = postsOf(item), st = STATUS[item.status] || [item.status, "var(--muted)"];
    const n = { approved: 0, changes: 0, waiting: 0, scheduled: 0 };
    for (const p of posts) n[stateOf(item, p)]++;
    const counts = h("p", { class: "rs-counts" }, ["approved", "changes", "waiting", "scheduled"].map(k => h("span", { class: "rs-count", style: `--c: ${STATE[k][1]}` }, `${fmt(n[k])} ${k === "changes" ? (n[k] === 1 ? "needs changes" : "need changes") : STATE[k][0].toLowerCase()}`)));
    const pending = Object.values((item.data?.pending || []).reduce((g, x) => { const k = `${x.time}\n${x.note}`; (g[k] ||= { ...x, days: [] }).days.push(x.day); return g; }, {}));
    const newer = item.status === "superseded" ? rec.revisions.filter(r => r.revision > item.revision).sort((a, b) => b.revision - a.revision)[0] : null;
    const notes = posts.filter(p => String(edOf(item, p).note || "").trim()).length + (String(item.edits?.notes || "").trim() ? 1 : 0);
    put(W.boxes.head,
      h("div", { class: "head rd-ehead rise" },
        h("div", { class: "rd-htitle" }, h("p", { class: "lbl" }, `Review Desk · Social · revision ${item.revision}`), h("h1", {}, item.title), counts),
        h("div", { class: "rd-head-r" }, h("span", { class: "rd-status", style: `--c: ${st[1]}` }, st[0]), T().chip())),
      newer ? h("p", { class: "rd-warn" }, icon("rd-alert"), "A newer build of this week came in. ", h("button", { type: "button", class: "plain rd-link", onclick: () => go({ kind: "week", id: newer.id }) }, `Open revision ${newer.revision}`)) : null,
      pending.length ? h("div", { class: "rs-pending" }, h("p", { class: "lbl" }, "Not built yet"), h("ul", {}, pending.map(x => h("li", {}, h("strong", {}, `${andList(x.days)} at ${x.time}`), ` ${x.note}`)))) : null,
      h("div", { class: "rd-acts" },
        h("button", { type: "button", class: "btn quiet", disabled: !posts.some(p => edOf(item, p).status !== "approved") || W.sending, onclick: () => approveAll("ask") }, "Approve all"),
        (() => { const n = posts.filter(p => edOf(item, p).status === "approved").length; return n || MEM.hideApproved ? h("button", { type: "button", class: "btn quiet", "aria-pressed": String(!!MEM.hideApproved), onclick: toggleApproved }, MEM.hideApproved ? `Show approved (${fmt(n)})` : "Hide approved") : null; })(),
        h("button", { type: "button", class: "btn solid", disabled: W.sending || item.status === "superseded", onclick: askSchedule }, "Schedule approved"),
        h("button", { type: "button", class: "plain rd-link", onclick: () => W.boxes.prompt.scrollIntoView({ block: "start" }) }, notes ? `Master prompt (${plural(notes, "note", "notes")})` : "Master prompt")),
      W.approveAll ? confirmApproveAll(posts) : null,
      scheduleBox());
  }
  function confirmApproveAll(posts) {
    const back = posts.filter(p => edOf(rec.item, p).status === "changes").length;
    return h("div", { class: "rd-confirm" }, h("p", {}, `${plural(back, "post is", "posts are")} marked Needs changes. Approve ${back === 1 ? "it" : "them"} too?`),
      h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", onclick: () => approveAll("all") }, "Yes, approve every post"), h("button", { type: "button", class: "btn quiet", onclick: () => approveAll("waiting") }, "Approve only the waiting posts"), h("button", { type: "button", class: "btn quiet", onclick: () => { W.approveAll = false; paintHead(); } }, "Cancel")));
  }
  // mode: "ask" (the button; asks first when some posts are marked Needs changes), "all" or "waiting"
  async function approveAll(mode) {
    const posts = postsOf(rec.item), st = p => edOf(rec.item, p).status;
    if (mode === "ask" && posts.some(p => st(p) === "changes")) { W.approveAll = true; return paintHead(); }
    const pick = posts.filter(p => !st(p) || (mode !== "waiting" && st(p) === "changes"));
    W.approveAll = false;
    if (!pick.length) return paintHead();
    await save({ posts: Object.fromEntries(pick.map(p => [p.id, { status: "approved" }])) }, `Approved ${plural(pick.length, "post", "posts")}`);
  }

  // Schedule approved: a confirmation that lists every post, channel and time, then each channel's result
  function askSchedule() {
    const list = toSchedule(rec.item);
    if (!list.length) return toast("No approved post is waiting to go to Buffer");
    W.confirm = { list }; paintHead();
    W.boxes.head.querySelector(".rs-sched")?.scrollIntoView({ block: "nearest" });
  }
  function scheduleBox() {
    const c = W.confirm;
    if (!c) return null;
    const item = rec.item;
    if (c.results) {
      const bad = c.results.filter(r => !r.ok), byPost = new Map();
      for (const r of c.results) (byPost.get(r.post) || byPost.set(r.post, []).get(r.post)).push(r);
      const titleOf = id => postsOf(item).find(p => p.id === id)?.title || id;
      return h("div", { class: "rd-confirm rs-sched" },
        h("p", {}, bad.length ? `${plural(c.results.length - bad.length, "channel post is", "channel posts are")} on Buffer. ${fmt(bad.length)} failed.` : `All ${plural(c.results.length, "channel post is", "channel posts are")} on Buffer.`),
        h("ul", { class: "rs-slist" }, [...byPost].map(([post, rs]) => h("li", {}, h("strong", {}, titleOf(post)),
          h("span", { class: "rs-chips" }, rs.map(r => h("span", { class: `rs-chip ${r.ok ? "ok" : "bad"}` }, r.ok ? chLabel(r.channel) : `${chLabel(r.channel)}: ${r.error || "failed"}`)))))),
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn quiet", onclick: () => { W.confirm = null; paintHead(); } }, "Done")));
    }
    const total = c.list.reduce((n, x) => n + x.chs.length, 0);
    const passed = postsOf(item).filter(p => edOf(item, p).status === "approved" && !ahead(atOf(item, p)) && stateOf(item, p) !== "scheduled").length;
    const changes = postsOf(item).filter(p => edOf(item, p).status === "changes").length, waiting = postsOf(item).filter(p => !edOf(item, p).status).length;
    return h("div", { class: "rd-confirm rs-sched" },
      h("p", {}, `Schedule ${plural(c.list.length, "post", "posts")} on Buffer? That is ${plural(total, "Buffer post", "Buffer posts")} in all. Times are Central.`),
      h("ul", { class: "rs-slist" }, c.list.map(({ p, chs }) => h("li", {}, h("span", { class: "rs-when" }, whenLabel(atOf(item, p))), h("strong", {}, p.title), h("span", { class: "lbl" }, chs.map(chLabel).join(", "))))),
      passed ? h("p", { class: "rd-warn" }, icon("rd-alert"), `${plural(passed, "approved post has", "approved posts have")} passed ${passed === 1 ? "its" : "their"} time and ${passed === 1 ? "is" : "are"} left out.`) : null,
      changes || waiting ? h("p", { class: "lbl" }, `Not included: ${andList([changes && plural(changes, "post marked Needs changes", "posts marked Needs changes"), waiting && plural(waiting, "waiting post", "waiting posts")])}.`) : null,
      c.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), c.err) : null,
      h("div", { class: "rd-acts" },
        h("button", { type: "button", class: "btn solid", disabled: W.sending || !c.list.length, onclick: () => sendSchedule(c) }, W.sending ? "Sending to Buffer" : `Yes, schedule ${plural(c.list.length, "post", "posts")}`),
        h("button", { type: "button", class: "btn quiet", disabled: W.sending, onclick: () => { W.confirm = null; paintHead(); } }, "Cancel")));
  }
  async function sendSchedule(c) {
    const id = rec.item.id;
    W.sending = true; c.err = ""; paintHead();
    await chain;  // edits still saving go first
    try {
      const r = await API.schedule(id, c.list.map(x => x.p.id));
      merge(id, r.item);
      MEM.results.set(id, Object.fromEntries((r.results || []).filter(x => !x.ok).map(x => [`${x.post}/${x.channel}`, x.error || "failed"])));
      c.results = r.results || [];
    } catch (e) {
      // The server's own codes come before anything reaches Buffer, except not_recorded. No code (a timeout, a dropped
      // connection, an unexpected 500) means some channels may have gone.
      const code = errCode(e), msg = errText(e);
      const before = (code && code !== "server_error") || ["unavailable", "disconnected", "unauthorized"].includes(e?.code);
      c.err = code === "not_recorded" || /nothing was sent/i.test(msg) ? msg
        : before ? `Nothing went to Buffer. ${msg}`
        : `${e?.code === "server" || code === "server_error" ? "The desk hit an error partway" : msg.replace(/\.$/, "")}. Some posts may be on Buffer already. Check each post's channels below before scheduling again.`;
      await loadItem(id).catch(reloadFailed);  // some channels may have gone before the failure
      c.list = toSchedule(MEM.items.get(id).item);
    }
    W.sending = false;
    if (!still(id)) return;
    rec = MEM.items.get(id);
    refreshBits(true);
  }

  // -------------------------------------------------------------- the week note
  function paintNote() {
    const saved = () => String(rec.item.edits?.notes || "");
    const ta = h("textarea", { rows: 3, maxlength: 4000, id: "rs-weeknote", value: saved(), placeholder: "What should change across the whole week?" });
    ta.addEventListener("blur", () => { if (ta.value !== saved()) save({ notes: ta.value }, "Week note saved"); });
    put(W.boxes.note, h("div", { class: "rs-label" }, h("h2", {}, h("label", { for: "rs-weeknote" }, "Week note")), h("span", { class: "lbl" }, "It goes into the master prompt.")), ta);
  }

  // -------------------------------------------------------------- the days
  // Hide approved: approved and scheduled cards (and days left empty) drop out, so only posts still to review show
  function toggleApproved() {
    MEM.hideApproved = !MEM.hideApproved;
    W.boxes.days.classList.toggle("rs-hide-approved", MEM.hideApproved);
    paintHead();
  }
  function days() {
    const item = rec.item, from = item.data?.week || item.recorded, to = endOf(from, item.data?.end), posts = postsOf(item);
    // The range's days, and any day a changed time moved a post to
    const span = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
    const dates = [...new Set([...Array.from({ length: span }, (_, i) => addDays(from, i)), ...posts.map(p => ymdCentral(atOf(item, p)))])].sort();
    return dates.map(day => {
      const list = posts.filter(p => ymdCentral(atOf(item, p)) === day);
      return h("section", { class: "rs-day" }, h("h2", {}, dayHead(day)), list.length ? list.map(postCard) : h("p", { class: "lbl" }, "No posts"));
    });
  }
  // After a time changes: rebuild the days and keep the post in view
  function regroup(postId) {
    put(W.boxes.days, days());
    W.cards[postId]?.card.scrollIntoView({ block: "nearest" });
  }
  function postCard(p) {
    const item = () => rec.item, id = rec.item.id;
    const card = h("article", { class: "card rs-post rise" });
    const tabsBox = h("div", { class: "rs-ctabs", role: "tablist", "aria-label": "Captions" }), panel = h("div", { class: "rs-cpanel" }), meta = h("div", { class: "rs-cmeta" });
    const acts = h("div", { class: "rs-acts" }), timeBox = h("div", { class: "rs-time" });
    const tab = () => W.tabs[p.id] ||= captionsIn(p)[0];
    const savedNote = () => String(edOf(item(), p).note || "");
    const live = ch => W.editing?.post === p.id && W.editing.ch === ch;  // a caption in Buffer, open for Edit text

    function paintTime() {
      const at = atOf(item(), p), held = Object.keys(scheduledOf(item(), p)).length > 0, changed = at !== p.at;
      const f = timeFields(at, held, (date, time) => {
        const iso = fromWall(date, time);
        if (iso === atOf(item(), p)) return;
        save({ posts: { [p.id]: { at: iso === p.at ? null : iso } } }, `Moved to ${whenLabel(iso)}`).then(ok => ok && still(id) && regroup(p.id));
      });
      put(timeBox,
        h("p", { class: "rs-sugg" }, `Suggested: ${p.day}, ${p.time}`),
        p.slot ? h("p", { class: "rs-small lbl" }, p.slot) : null,
        f,
        changed ? h("p", { class: "rs-cmeta" }, h("span", { class: "rs-edited" }, "Changed from the suggestion"), held ? null : h("button", { type: "button", class: "plain rd-link",
          onclick: () => save({ posts: { [p.id]: { at: null } } }, `Back to ${p.day}, ${p.time}`).then(ok => ok && still(id) && regroup(p.id)) }, "Use suggested time")) : null,
        held ? h("p", { class: "rs-small lbl" }, "In Buffer. Reschedule from the channels below.") : null,
        ahead(at) ? null : h("p", { class: "rs-past" }, "This time has passed"));
    }
    function paintTabs() {
      const cur = tab(), on = channelsOf(item(), p);
      put(tabsBox, captionsIn(p).map(ch => h("button", { type: "button", role: "tab", class: `chip${on.includes(ch) ? "" : " off"}`, "aria-selected": String(ch === cur), "aria-pressed": String(ch === cur), title: on.includes(ch) ? null : "Off for this post",
        onclick: () => { if (ch === tab()) return; flush(); W.tabs[p.id] = ch; paintTabs(); paintPanel(); } }, chLabel(ch), isEdited(item(), p, ch) ? h("span", { class: "rs-dot", "aria-label": "edited" }) : null)));
    }
    function paintMeta() {
      const ch = tab(), ta = panel.querySelector("textarea"), text = ta ? ta.value : captionOf(item(), p, ch), lim = CH[ch]?.limit || 0, len = lengthOn(ch, text);
      const edited = ta ? text !== (p.captions?.[ch] ?? "") : isEdited(item(), p, ch);
      const held = !!scheduledOf(item(), p)[ch];
      put(meta,
        h("span", { class: lim && len > lim ? "rs-over" : null }, lim ? `${fmt(len)} of ${fmt(lim)}` : plural(len, "character", "characters")),
        ch === "x" ? h("span", {}, "Links count as 23") : null,
        edited ? h("span", { class: "rs-edited" }, "Edited") : null,
        edited && !held ? h("button", { type: "button", class: "plain rd-link", onclick: () => revert(ch) }, "Revert") : null,
        onBuffer(item(), p, ch) && !live(ch) ? h("span", { class: "rs-warnline" }, "In Buffer. Change it with Edit text on its channel below.") : null,
        claimed(item(), p, ch) ? h("span", { class: "rs-warnline" }, "Buffer's answer wasn't recorded. Check Buffer and clear it below to change it.") : null);
    }
    function paintPanel() {
      const ch = tab(), on = channelsOf(item(), p).includes(ch), held = !!scheduledOf(item(), p)[ch], open = held && live(ch);
      const text = open && W.editing.text != null ? W.editing.text : captionOf(item(), p, ch);
      const ta = h("textarea", { rows: Math.min(14, Math.max(3, Math.ceil(text.length / 70) + (text.match(/\n/g) || []).length)), value: text, readonly: held && !open, "aria-label": `${chLabel(ch)} caption`,
        oninput: () => { if (open) W.editing.text = ta.value; paintMeta(); } });
      ta.addEventListener("blur", () => {
        if (held || ta.value === captionOf(item(), p, ch)) return;
        save({ posts: { [p.id]: { captions: { [ch]: ta.value === (p.captions?.[ch] ?? "") ? null : ta.value } } } }, `${chLabel(ch)} caption saved`);
      });
      const box = h("input", { type: "checkbox", checked: on, disabled: held, onchange: e => setChannel(ch, e.target.checked) });
      const extra = ch === "linkedin" && p.media?.linkedin_pdf?.length ? h("p", { class: "lbl rs-small" }, `LinkedIn gets the slides as a document (${p.media.linkedin_pdf[0]}).`) : null;
      const send = open ? h("div", { class: "rd-acts" },
        h("button", { type: "button", class: "btn solid", disabled: W.editing.busy, onclick: () => saveText(ch, ta.value) }, W.editing.busy ? "Saving to Buffer" : "Save to Buffer"),
        h("button", { type: "button", class: "btn quiet", disabled: W.editing.busy, onclick: () => { W.editing = null; paintPanel(); } }, "Back"),
        W.editing.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), W.editing.err) : null) : null;
      put(panel, h("label", { class: "rd-check" }, box, `Post to ${chLabel(ch)}`), extra, ta, meta, send);
      paintMeta();
      if (open && !W.editing.focused) { W.editing.focused = true; ta.focus(); }
    }
    async function saveText(ch, text) {
      Object.assign(W.editing, { busy: true, err: "" }); paintPanel();
      try {
        await editOnBuffer(ch, { text });
        W.editing = null;
        toast(`${chLabel(ch)} text saved to Buffer`);
      } catch (e) { Object.assign(W.editing, { busy: false, err: bufferErr(e, chLabel(ch)) }); }
      if (still(id)) { rec = MEM.items.get(id); refreshBits(true); }
    }
    // PATCH one channel's Buffer post, then take the week as the server has it
    async function editOnBuffer(ch, body) {
      try { merge(id, (await API.edit(id, p.id, ch, body)).item); }
      catch (e) {
        if (["not_recorded", "not_scheduled", "already_sent"].includes(errCode(e))) await loadItem(id).catch(reloadFailed);
        throw e;
      }
    }
    async function revert(ch) {
      const ta = panel.querySelector("textarea");
      if (ta) ta.value = p.captions?.[ch] ?? "";
      if (edOf(item(), p).captions?.[ch] == null) return paintMeta();
      if (await save({ posts: { [p.id]: { captions: { [ch]: null } } } }, "Back to the generated text") && still(id) && tab() === ch) paintPanel();
    }
    async function setChannel(ch, on) {
      const next = CH_ORDER.filter(c => c === ch ? on : channelsOf(item(), p).includes(c));
      await save({ posts: { [p.id]: { channels: next } } }, on ? `${chLabel(ch)} on` : `${chLabel(ch)} off`);
    }
    // The channels in Buffer that haven't gone out: what Reschedule all channels moves
    const waitingInBuffer = () => { const sch = scheduledOf(item(), p); return CH_ORDER.filter(ch => sch[ch]?.buffer_id && ahead(sch[ch].due_at)); };
    function paintActs() {
      const e = edOf(item(), p), st = stateOf(item(), p), sch = scheduledOf(item(), p), errs = MEM.results.get(id) || {};
      card.classList.toggle("approved", e.status === "approved"); card.classList.toggle("changes", e.status === "changes");
      const set = v => save({ posts: { [p.id]: { status: e.status === v ? null : v } } });
      const m = W.menu?.post === p.id ? W.menu : null;
      const toggle = ch => { W.menu = m && m.ch === ch ? null : { post: p.id, ch, mode: "menu" }; W.unsched = null; paintActs(); };
      const clear = ch => h("button", { type: "button", class: "plain rd-link", disabled: W.removing, onclick: () => { W.unsched = { post: p.id, ch }; W.menu = null; paintActs(); } }, "Clear");
      const chips = [...CH_ORDER.filter(ch => sch[ch]?.buffer_id).map(ch => {
          const r = sch[ch], when = whenLabel(r.due_at);
          if (r.published_now) return h("span", { class: "rs-chip ok" }, `${chLabel(ch)}: published ${when}`);
          if (!ahead(r.due_at)) return h("span", { class: "rs-chip ok" }, `${chLabel(ch)}: due ${when}`);
          return h("button", { type: "button", class: "rs-chip ok rs-chipbtn", "aria-expanded": String(m?.ch === ch), "aria-label": `${chLabel(ch)}, scheduled ${when}. Change it.`, onclick: () => toggle(ch) }, `${chLabel(ch)}: ${when}`, h("span", { class: "rs-caret", "aria-hidden": "true" }, "▾"));
        }),
        ...CH_ORDER.filter(ch => sch[ch] && !sch[ch].buffer_id).map(ch => h("span", { class: "rs-chip held" }, `${chLabel(ch)}: check Buffer`, clear(ch))),
        ...CH_ORDER.filter(ch => !sch[ch] && errs[`${p.id}/${ch}`]).map(ch => h("span", { class: "rs-chip bad" }, `${chLabel(ch)}: ${errs[`${p.id}/${ch}`]}`))];
      const u = W.unsched?.post === p.id && sch[W.unsched.ch] ? W.unsched.ch : null;
      const ask = u ? h("div", { class: "rd-confirm rs-unsched" },
        h("p", {}, `Clear the ${chLabel(u)} claim? The desk won't touch Buffer. Check Buffer first and delete the post there if it's there.`),
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", disabled: W.removing, onclick: () => unschedule(u) }, W.removing ? "Clearing" : "Yes, clear it"),
          h("button", { type: "button", class: "btn quiet", disabled: W.removing, onclick: () => { W.unsched = null; paintActs(); } }, "Cancel"))) : null;
      const all = waitingInBuffer(), every = channelsOf(item(), p).every(ch => all.includes(ch));
      put(acts,
        h("button", { type: "button", class: "btn rs-yes", "aria-pressed": String(e.status === "approved"), onclick: () => set("approved") }, icon("rd-check"), "Approve"),
        h("button", { type: "button", class: "btn rs-no", "aria-pressed": String(e.status === "changes"), onclick: () => set("changes") }, "Needs changes"),
        h("span", { class: "rs-state", style: `--c: ${STATE[st][1]}` }, STATE[st][0]),
        chips.length ? h("span", { class: "rs-chips" }, chips) : null,
        all.length > 1 && every && !m?.all ? h("button", { type: "button", class: "btn quiet", onclick: () => { W.menu = { post: p.id, all: true }; paintActs(); } }, "Reschedule all channels") : null,
        e.status !== "approved" && Object.keys(sch).length ? h("p", { class: "rs-warnline rs-still" }, "Some channels are already in Buffer and will still post. Cancel them from their channel menus if they should not go out.") : null,
        m?.all ? rescheduleAll(m, all) : m && sch[m.ch]?.buffer_id ? channelMenu(m) : null,
        ask);
    }
    function channelMenu(m) {
      const ch = m.ch, r = scheduledOf(item(), p)[ch], label = chLabel(ch);
      const done = msg => { toast(msg); W.menu = null; if (still(id)) { rec = MEM.items.get(id); refreshBits(true); } };
      return bufferMenu(m, {
        label, due: r.due_at,
        editText: () => { W.menu = null; W.editing = { post: p.id, ch }; W.tabs[p.id] = ch; paintActs(); paintTabs(); paintPanel(); },
        patch: body => editOnBuffer(ch, body),
        remove: async () => {
          let out;
          try { out = await API.unschedule(id, p.id, ch); }
          catch (e) { if (["not_scheduled", "already_sent"].includes(errCode(e))) await loadItem(id).catch(reloadFailed); throw e; }
          merge(id, out.item);
          return out.buffer === "not_found" ? `${label} wasn't in Buffer anymore. It's cleared here.` : `${label} post canceled`;
        },
        done, close: () => { W.menu = null; paintActs(); },
        failed: () => {
          if (!still(id)) return;
          rec = MEM.items.get(id);
          if (!scheduledOf(item(), p)[ch]?.buffer_id) { toast(m.err); W.menu = null; }  // the record is gone, and the menu with it
          refreshBits(true);
        },
      });
    }
    // One new time for every channel in Buffer, sent channel by channel
    function rescheduleAll(m, chs) {
      const box = h("div", { class: "rd-confirm rs-bmenu" });
      if (m.results) {
        const bad = m.results.filter(r => !r.ok);
        put(box, h("p", {}, bad.length ? `${fmt(m.results.length - bad.length)} of ${plural(m.results.length, "channel", "channels")} moved. ${fmt(bad.length)} didn't.` : `All ${plural(m.results.length, "channel", "channels")} moved to ${m.when}.`),
          h("span", { class: "rs-chips" }, m.results.map(r => h("span", { class: `rs-chip ${r.ok ? "ok" : "bad"}` }, r.ok ? chLabel(r.ch) : `${chLabel(r.ch)}: ${r.err}`))),
          h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn quiet", onclick: () => { W.menu = null; paintActs(); } }, "Done")));
        return box;
      }
      const first = chs.map(ch => scheduledOf(item(), p)[ch].due_at).sort()[0];
      m.pick ||= wall(first);
      const f = timeFields(fromWall(m.pick.date, m.pick.time), m.busy);
      put(box, h("p", {}, `Move ${andList(chs.map(chLabel))} to one new time.`), f, m.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), m.err) : null,
        h("div", { class: "rd-acts" },
          h("button", { type: "button", class: "btn solid", disabled: m.busy, onclick: () => { m.pick = f.pick() || m.pick; sendAll(m, chs); } }, m.busy ? "Moving" : "Save new time"),
          h("button", { type: "button", class: "btn quiet", disabled: m.busy, onclick: () => { W.menu = null; paintActs(); } }, "Back")));
      return box;
    }
    async function sendAll(m, chs) {
      const iso = fromWall(m.pick.date, m.pick.time);
      if (!ahead(iso)) { m.err = "That time has passed. Pick a later one."; return paintActs(); }
      Object.assign(m, { busy: true, err: "" }); paintActs();
      const results = [];
      for (const ch of chs) {
        try { await editOnBuffer(ch, { due_at: iso }); results.push({ ch, ok: true }); }
        catch (e) { results.push({ ch, ok: false, err: bufferErr(e, chLabel(ch)) }); }
      }
      Object.assign(m, { busy: false, results, when: whenLabel(iso) });
      if (still(id)) { rec = MEM.items.get(id); refreshBits(true); }
    }
    async function unschedule(ch) {
      W.removing = true; paintActs();
      try {
        merge(id, (await API.unschedule(id, p.id, ch)).item);
        toast(`${chLabel(ch)} cleared`);
      } catch (e) {
        const code = errCode(e);
        toast(code === "claim_recent" ? `This was claimed less than 15 minutes ago and may still be sending. Try again ${clearAfter(e)}.` : bufferErr(e, chLabel(ch)));
        if (code === "not_scheduled") await loadItem(id).catch(reloadFailed);
      }
      W.removing = false; W.unsched = null;
      if (!still(id)) return;
      rec = MEM.items.get(id);
      refreshBits(true);
    }
    const noteTa = h("textarea", { rows: 2, maxlength: 4000, value: savedNote(), id: `rs-note-${p.id}`, placeholder: "What should change in this post?" });
    noteTa.addEventListener("blur", () => { if (noteTa.value !== savedNote()) save({ posts: { [p.id]: { note: noteTa.value } } }, "Note saved"); });
    W.cards[p.id] = { card, paintActs, paintTabs, paintMeta, paintPanel, paintTime };
    put(card, h("div", { class: "rs-pgrid" },
      art(p),
      h("div", { class: "rs-body" },
        h("p", { class: "rs-kind" }, h("span", { class: "rd-show", style: `--c: ${KIND_COLOR[p.kind] || "var(--muted)"}` }, p.kind)),
        h("h3", {}, p.title),
        timeBox,
        p.link ? h("p", { class: "rs-small" }, isHttps(p.link) ? h("a", { href: p.link, target: "_blank", rel: "noopener" }, p.link) : p.link) : null,
        p.notes ? h("div", { class: "rs-gen" }, h("p", { class: "lbl" }, "From the build"), h("p", {}, p.notes)) : null,
        h("div", { class: "rs-caps" }, tabsBox, panel),
        h("div", { class: "rs-note" }, h("label", { class: "lbl", for: `rs-note-${p.id}` }, "Note for the master prompt"), noteTa))),
      acts);
    paintTime(); paintTabs(); paintPanel(); paintActs();
    return card;
  }

  // The artwork, never cropped: the feed image or the carousel as a strip, with Story, Wide and the Reel beside it
  // Only images from the site or Ghost's storage, as the ingest records them
  const cardOk = u => { try { const x = new URL(u); return x.protocol === "https:" && ["mereorthodoxy.com", "storage.ghost.io", "images.unsplash.com"].includes(x.hostname); } catch { return false; } };
  function art(p) {
    const m = p.media || {}, id = rec.item.id;
    const kinds = [["feed", m.feed?.length > 1 ? `Carousel (${m.feed.length})` : "Feed"], ["story", "Story"], ["wide", "Wide"], ["reel", "Reel"]].filter(([k]) => m[k]?.length);
    const first = kinds[0]?.[0] || "feed";  // a Story-only or wide-only post opens on what it has
    const box = h("div", { class: "rs-art" }), frame = h("div", { class: "rs-frame" });
    const img = name => {
      const el = h("img", { alt: p.alt || "", decoding: "async" });
      artUrl(id, name).then(u => { el.src = u; }).catch(e => el.replaceWith(h("p", { class: "rs-artfail" }, `Couldn't load ${name}: ${errText(e)} `, h("button", { type: "button", class: "plain rd-link", onclick: show }, "Try again"))));
      return el;
    };
    function show() {
      const k = W.art[p.id] || first, names = m[k] || [];
      if (k === "reel") {
        const v = h("video", { controls: true, playsinline: true, preload: "metadata", "aria-label": `${p.title} Reel` });
        if (m.reel_cover?.[0]) artUrl(id, m.reel_cover[0]).then(u => { v.poster = u; }).catch(() => {});
        artUrl(id, names[0]).then(u => { v.src = u; }).catch(e => v.replaceWith(h("p", { class: "rs-artfail" }, `Couldn't load the Reel: ${errText(e)}`)));
        return put(frame, v);
      }
      if (!names.length && cardOk(p.link_image)) return put(frame, h("figure", { class: "rs-card" },
        h("img", { src: p.link_image, alt: "", decoding: "async", referrerpolicy: "no-referrer", onerror: e => e.target.closest("figure").replaceWith(h("p", { class: "lbl" }, "No image")) }),
        h("figcaption", { class: "rs-small lbl" }, "Link card from the article")));
      if (names.length < 2) return put(frame, names[0] ? img(names[0]) : h("p", { class: "lbl" }, "No image"));
      const strip = h("div", { class: "rs-strip", tabindex: "0", "aria-label": `${names.length} slides` }, names.map(img));
      const count = h("span", { class: "lbl" }, `1 of ${names.length}`);
      const at = () => Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      const step = d => strip.scrollTo({ left: (at() + d) * strip.clientWidth, behavior: "smooth" });
      strip.addEventListener("scroll", () => { count.textContent = `${at() + 1} of ${names.length}`; });
      put(frame, h("div", { class: "rs-carousel" }, strip, h("div", { class: "rs-cnav" },
        h("button", { type: "button", class: "rs-nudge", "aria-label": "Previous slide", onclick: () => step(-1) }, "‹"), count, h("button", { type: "button", class: "rs-nudge", "aria-label": "Next slide", onclick: () => step(1) }, "›"))));
    }
    const bar = kinds.length > 1 ? h("div", { class: "rs-artbar", role: "group", "aria-label": "Artwork" }, kinds.map(([k, label]) =>
      h("button", { type: "button", class: "chip", "aria-pressed": String((W.art[p.id] || first) === k), onclick: e => { W.art[p.id] = k; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); show(); } }, label))) : null;
    show();
    put(box, frame, bar, p.alt ? h("p", { class: "rs-small lbl" }, `Alt text: ${p.alt}`) : null);
    return box;
  }

  // -------------------------------------------------------------- the master prompt
  function paintPrompt() {
    const box = W.boxes.prompt; if (!box) return;
    const { item } = rec, text = buildPrompt(item), posts = postsOf(item);
    const notes = posts.filter(p => String(edOf(item, p).note || "").trim()).length + (String(item.edits?.notes || "").trim() ? 1 : 0);
    const marked = posts.filter(p => edOf(item, p).status === "changes").length;
    const edits = posts.reduce((n, p) => n + captionsIn(p).filter(ch => isEdited(item, p, ch)).length, 0);
    const any = notes || marked || edits;
    const copy = async () => { await M.copy(text); if (!["changes", "scheduled", "superseded"].includes(item.status)) { W.copied = true; paintPrompt(); } };
    put(box, h("div", { class: "card-head" }, h("h2", {}, "Master prompt"), h("button", { type: "button", class: "btn solid", disabled: !any, onclick: copy }, icon("rd-copy"), "Copy")),
      h("p", { class: "lbl" }, any ? `${andList([notes && plural(notes, "note", "notes"), marked && plural(marked, "post marked Needs changes", "posts marked Needs changes"), edits && plural(edits, "edited caption", "edited captions")])} compiled into one prompt for Claude.` : "The week note, post notes, posts marked Needs changes and edited captions compile here."),
      W.copied ? h("p", { class: "rd-after" }, "Copied. Mark the week Changes requested? ", h("button", { type: "button", class: "plain rd-link", onclick: () => { W.copied = false; save({ status: "changes" }, "Marked Changes requested"); } }, "Yes"), " ", h("button", { type: "button", class: "plain rd-link", onclick: () => { W.copied = false; paintPrompt(); } }, "Not now")) : null,
      h("pre", { class: "rd-ptext" }, text));
  }

  // -------------------------------------------------------------- saving: one at a time, in order, so a late answer never undoes a newer edit
  function save(body, done) {
    const id = rec.item.id;
    const job = chain.then(() => API.save(id, body)).then(r => {
      merge(id, r.item || r);
      if (done) toast(done);
      if (still(id)) { rec = MEM.items.get(id); refreshBits(); }
      return true;
    }, async e => {
      const code = errCode(e);
      if (code !== "in_buffer" && code !== "edit_conflict") { toast(`Couldn't save: ${errText(e)}`); if (still(id)) refreshBits(); return false; }
      // the server's copy moved on (Buffer has the channel, or someone saved first): show the week as it is now
      toast(code === "in_buffer" ? "That channel is in Buffer already. Remove it from Buffer first to change it." : "Someone changed this week a moment ago. It's reloaded.");
      await loadItem(id).catch(err => toast(`Couldn't reload the week: ${errText(err)}`));
      if (still(id)) { flush(); paintWeek(); }
      return false;
    });
    chain = job;
    return job;
  }

  const offT = T()?.onChange?.(() => { flush(); paint(); });
  paint();
  return { el, update() {}, leave() { flush(); alive = false; clearTimeout(poll); offT?.(); } };
}

// ---------------------------------------------------------------- Generate: pick a range (or one day) and notes, and queue a build
const genErr = e => ({ already_queued: "That range is queued already.", rate_limited: "That's the most requests for this hour. Try again later." }[errCode(e)] || errText(e));
const shiftMonth = (ymd, n) => {
  const [y, m, d] = ymd.split("-").map(Number), last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
};
function generateDialog(queued) {
  const today = wall(Date.now()).date, LIMIT = 31;
  let start = null, end = null, cursor = today, busy = false;
  const off = d => d < today || (start && !end && d > addDays(start, LIMIT - 1));
  const title = h("h3", { "aria-live": "polite" }), grid = h("div", { class: "rs-calgrid", role: "group", "aria-label": "Days" });
  const nav = (label, n, glyph) => h("button", { type: "button", class: "rs-nudge", "aria-label": label, onclick: () => { move(shiftMonth(cursor, n), n); } }, glyph);
  const prev = nav("Previous month", -1, "‹"), next = nav("Next month", 1, "›");
  const picked = h("p", { class: "rs-gsel", "aria-live": "polite" });
  const notes = h("textarea", { id: "rs-gnotes", rows: 4, maxlength: 4000 });
  const err = h("div");
  const go = h("button", { type: "submit", class: "btn solid", disabled: true }, "Generate");
  const close = () => { dlg.close(); dlg.remove(); };
  // Arrow keys and the month buttons move the cursor; a month with no day to pick keeps it where it was
  function move(d, months) {
    if (months && d.slice(0, 7) !== cursor.slice(0, 7)) {
      const first = `${d.slice(0, 7)}-01`, open = Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter(x => x.slice(0, 7) === d.slice(0, 7) && !off(x));
      d = open.includes(d) ? d : open[0];
      if (!d) return;
    }
    if (off(d)) return;
    cursor = d; paintCal(true);
  }
  function pick(d) {
    if (!start || end || d < start) { start = d; end = null; } else end = d;
    cursor = d; paintCal(true);
  }
  function paintCal(focus) {
    const ym = cursor.slice(0, 7), first = `${ym}-01`, lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
    const daysIn = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(), to = end || start;
    title.textContent = new Date(`${first}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    prev.disabled = ym <= today.slice(0, 7);
    put(grid, ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(w => h("span", { class: "rs-wd", "aria-hidden": "true" }, w)),
      Array.from({ length: lead }, () => h("span")),
      Array.from({ length: daysIn }, (_, i) => {
        const d = addDays(first, i), edge = d === start || d === to, inside = start && d > start && d < to;
        return h("button", { type: "button", class: `rs-cd${edge ? " edge" : inside ? " in" : ""}${d === today ? " today" : ""}`, "data-day": d, disabled: off(d), tabindex: d === cursor ? 0 : -1,
          "aria-label": `${dayHead(d)}${d === today ? ", today" : ""}`, "aria-pressed": String(!!(edge || inside)), "aria-current": d === today ? "date" : null, onclick: () => pick(d) }, String(i + 1));
      }));
    picked.textContent = start ? rangeLabel(start, to) : "";
    picked.hidden = !start;
    go.disabled = !start || busy;
    if (focus) grid.querySelector(`[data-day="${cursor}"]`)?.focus();
  }
  grid.addEventListener("keydown", e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], months = { PageUp: -1, PageDown: 1 }[e.key];
    if (!step && !months) return;
    e.preventDefault();
    move(step ? addDays(cursor, step) : shiftMonth(cursor, months), months);
  });
  async function submit(e) {
    e.preventDefault();
    if (!start || busy) return;
    busy = true; go.textContent = "Queuing"; put(err); paintCal(false);
    const note = notes.value.trim();
    try { const r = await API.generate({ from: start, to: end || start, ...(note ? { notes: note } : {}) }); close(); return queued(r.request); }
    catch (x) { put(err, h("p", { class: "rd-warn" }, icon("rd-alert"), genErr(x))); }
    busy = false; go.textContent = "Generate"; paintCal(false);
  }
  const dlg = h("dialog", { class: "moos-dlg wide rs-gdlg", "aria-labelledby": "rs-gtitle", onclose: () => dlg.remove(), onclick: e => { if (e.target === dlg) close(); } },
    h("form", { class: "dlg-form", onsubmit: submit },
      h("h2", { id: "rs-gtitle" }, "Generate posts"),
      h("div", { class: "rs-cal" }, h("div", { class: "rs-calhead" }, prev, title, next), grid),
      picked,
      h("div", { class: "rs-gnote" }, h("div", { class: "rs-label" }, h("label", { for: "rs-gnotes" }, "Notes"), h("span", { class: "lbl" }, "They go into the generator's prompt.")), notes),
      err,
      h("div", { class: "actions" }, go, h("button", { type: "button", class: "btn quiet", onclick: close }, "Cancel"))));
  paintCal(false);
  document.body.append(dlg);
  dlg.showModal();
  grid.querySelector(`[data-day="${cursor}"]`)?.focus();
}

// ---------------------------------------------------------------- the Buffer queue: the next 14 days of everything in Buffer
const SERVICE = { instagram: "Instagram", facebook: "Facebook", threads: "Threads", linkedin: "LinkedIn", twitter: "X", x: "X", bluesky: "Bluesky", substack: "Substack",
  mastodon: "Mastodon", youtube: "YouTube", tiktok: "TikTok", pinterest: "Pinterest", googlebusiness: "Google Business" };
const QSTATUS = { scheduled: "Scheduled", sending: "Sending", error: "Error" };
const serviceOf = x => x.desk?.channel === "story" ? "Instagram Story" : SERVICE[x.service] || x.service || "Buffer";
const QMEM = { data: null, err: null, loading: false, filter: "", menus: new Map() };

function queueView() {
  const el = h("div", { class: "view rd rs rb" });
  let alive = true;
  const head = () => h("div", { class: "head rise" }, h("div", { class: "rd-htitle" }, h("p", { class: "lbl" }, "Review Desk"), h("h1", {}, "Buffer queue")),
    h("div", { class: "rd-head-r" }, h("button", { type: "button", class: "btn quiet", disabled: !QMEM.data && !QMEM.err, onclick: reload }, "Reload"), T().chip()));

  async function load() {
    if (QMEM.loading) return;
    QMEM.loading = true;
    try {
      const [d] = await Promise.all([API.queue(), MEM.list ? null : loadList()]);  // the weeks' titles for the desk links
      Object.assign(QMEM, { data: d, err: null });
    } catch (e) { Object.assign(QMEM, { data: null, err: errText(e) }); }
    QMEM.loading = false;
    if (alive) paint();
  }
  function reload() { Object.assign(QMEM, { data: null, err: null }); QMEM.menus.clear(); paint(); }

  function paint() {
    if (!alive) return;
    const g = T().gate();
    if (g) return put(el, head(), g);
    if (QMEM.err) return put(el, head(), h("div", { class: "card empty rise" }, h("h2", {}, "Couldn't load the Buffer queue"), h("p", { class: "lbl" }, QMEM.err), h("button", { type: "button", class: "btn", onclick: reload }, "Try again")));
    if (!QMEM.data) { load(); return put(el, head(), h("div", { class: "skel", style: "height: 64px" }), h("div", { class: "skel" })); }
    const all = QMEM.data.posts || [];
    const chans = [...new Map(all.map(x => [x.channel, `${serviceOf(x)}${x.channel_name ? `, ${x.channel_name}` : ""}`]))].sort((a, b) => a[1].localeCompare(b[1]));
    if (!chans.some(([c]) => c === QMEM.filter)) QMEM.filter = "";
    const filter = h("select", { "aria-label": "Channel", onchange: e => { QMEM.filter = e.target.value; paint(); } },
      h("option", { value: "" }, "All channels"), chans.map(([c, label]) => h("option", { value: c, selected: c === QMEM.filter }, label)));
    const shown = all.filter(x => !QMEM.filter || x.channel === QMEM.filter);
    const byDay = new Map();
    for (const x of shown) { const d = ymdCentral(x.due_at); (byDay.get(d) || byDay.set(d, []).get(d)).push(x); }
    put(el, head(),
      h("div", { class: "rb-bar rise" }, filter, h("span", { class: "lbl" }, `${plural(shown.length, "post", "posts")} in the next ${fmt(QMEM.data.days)} days`)),
      QMEM.data.complete === false ? h("p", { class: "rd-warn" }, icon("rd-alert"), "Buffer has more posts than the queue could read. Pick a channel to see fewer.") : null,
      shown.length ? h("div", { class: "rs-days" }, [...byDay].map(([d, list]) => h("section", { class: "rs-day" }, h("h2", {}, dayHead(d)), list.map(qrow))))
        : h("div", { class: "card empty rise" }, h("h2", {}, "Nothing in Buffer"), h("p", { class: "lbl" }, QMEM.filter ? "Nothing is queued on this channel in the next 14 days." : "Nothing is queued in the next 14 days.")));
  }

  function qrow(x) {
    const label = serviceOf(x), thumb = x.assets?.[0]?.thumb || x.assets?.[0]?.url;
    const open = x.status !== "sending" && !(x.status === "scheduled" && !ahead(x.due_at));
    const st = QMEM.menus.get(x.id) || QMEM.menus.set(x.id, { mode: "menu" }).get(x.id);
    const art = thumb ? h("div", { class: "rb-thumb" }) : null;
    if (art) T().image(thumb).then(u => put(art, h("img", { src: u, alt: "", decoding: "async" }))).catch(() => put(art, h("span", { class: "lbl" }, "No preview")));
    const week = x.desk ? MEM.list?.find(w => w.id === x.desk.item)?.title : null;
    const done = msg => { toast(msg); paint(); };
    // a desk post's week holds a record of it: let the desk read the week again next time
    const touched = r => { if (r.desk) MEM.items.delete(r.desk.item); };
    return h("article", { class: `card rb-row rise${x.status === "error" ? " bad" : ""}` },
      art,
      h("div", { class: "rb-main" },
        h("p", { class: "rb-top" }, h("strong", {}, label), x.channel_name ? h("span", { class: "lbl" }, x.channel_name) : null,
          h("span", {}, new Date(x.due_at).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })),
          h("span", { class: `rb-status${x.status === "error" ? " bad" : ""}` }, QSTATUS[x.status] || x.status)),
        x.error ? h("p", { class: "rb-err" }, `Buffer: ${x.error}`) : null,
        h("p", { class: "rb-text" }, x.text || ""),
        x.desk ? h("button", { type: "button", class: "plain rd-link rb-desk", onclick: () => { MEM.screen = { kind: "week", id: x.desk.item }; M.go("review-social"); } }, week ? `From the desk: ${week}` : "From the desk") : null,
        open ? bufferMenu(st, {
          label, due: x.due_at, text: x.text,
          patch: async body => {
            const r = await API.editBuffer(x.id, body);
            touched(r);
            Object.assign(x, { status: r.buffer?.status || x.status, due_at: r.buffer?.dueAt || x.due_at }, "text" in body ? { text: body.text } : null);
            QMEM.menus.delete(x.id);
            if ("due_at" in body) QMEM.data.posts.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
          },
          remove: async () => {
            const r = await API.deleteBuffer(x.id);
            touched(r);
            QMEM.data.posts = QMEM.data.posts.filter(y => y !== x);
            QMEM.menus.delete(x.id);
            return r.buffer === "not_found" ? `${label} wasn't in Buffer anymore` : `${label} post canceled`;
          },
          done,
        }) : null));
  }

  // Buffer changes from the desk and from Buffer itself: read it fresh on every visit
  if (!QMEM.loading) Object.assign(QMEM, { data: null, err: null });
  QMEM.menus.clear();
  const offT = T()?.onChange?.(() => paint());
  paint();
  return { el, update() {}, leave() { alive = false; offT?.(); } };
}

document.head.append(h("style", { id: "rs-style" }, `
.rs .rd-htitle h1 { margin-bottom: 4px }
.rs-counts { display: flex; flex-wrap: wrap; gap: 6px 20px; margin: 4px 0 0 }
.rs-count, .rs-state { display: inline-flex; align-items: center; gap: 7px; font-size: 15px } .rs-count::before, .rs-state::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c) }
.rs-head { display: grid; gap: 16px }
.rs-pending { padding: 14px 18px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card) } .rs-pending .lbl { margin: 0 0 6px; font-size: 14px }
.rs-pending ul { margin: 0; padding-left: 20px; display: grid; gap: 4px; font-size: 15px }
.rs-calbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px }
.rs-calnav { display: flex; align-items: center; gap: 8px; margin-left: auto } .rs-calnav h2 { margin: 0 0 0 8px; font-size: 20px }
.rs-calnav .rs-nudge { width: 44px; height: 44px }
.rs-calnote { margin: 0; font-size: 14px }
.rs-mgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-left: 1px solid var(--rule); border-top: 1px solid var(--rule); border-radius: 8px; overflow: hidden; background: var(--card) }
.rs-mwd { padding: 8px; border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule); font-size: 13px; color: var(--muted) }
.rs-mcell { display: grid; align-content: start; gap: 4px; min-width: 0; min-height: 112px; padding: 6px; border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule) }
.rs-mgrid.week .rs-mcell { min-height: 420px }
.rs-mcell.out { background: color-mix(in srgb, var(--ground) 70%, transparent) } .rs-mcell.out .rs-mday { opacity: .55 }
.rs-mday { justify-self: start; min-width: 24px; padding: 1px 6px; border-radius: 12px; font-size: 13px; color: var(--muted); text-align: center }
.rs-mcell.today .rs-mday { background: var(--accent); color: var(--on-accent); font-weight: 700 }
.rs-cchip { display: grid; gap: 1px; min-width: 0; padding: 4px 6px; border: 0; border-left: 3px solid var(--c); border-radius: 3px; background: color-mix(in srgb, var(--c) 9%, var(--card)); color: var(--ink); font: inherit; font-size: 12px; text-align: left; cursor: pointer }
.rs-cchip:hover { background: color-mix(in srgb, var(--c) 18%, var(--card)) } .rs-cchip:focus-visible { outline: 2px solid var(--ring); outline-offset: 1px }
.rs-cmeta2 { display: flex; justify-content: space-between; gap: 6px; color: var(--muted); font-variant-numeric: tabular-nums }
.rs-ab { font-size: 11px; font-weight: 700; letter-spacing: .04em; color: var(--ink) }
.rs-cname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.rs-agenda { display: grid; gap: 24px } .rs-aday { display: grid; gap: 10px } .rs-aday h3 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 19px }
.rs-todaytag { padding: 2px 8px; border-radius: 10px; background: var(--accent); color: var(--on-accent); font-size: 12px; font-weight: 600 }
.rs-arows { display: grid; gap: 8px }
.rs-arow { display: grid; grid-template-columns: 78px 56px minmax(0, 1fr) auto; gap: 14px; align-items: center; min-height: 72px; padding: 8px 16px 8px 14px; border: 1px solid var(--rule); border-left: 3px solid var(--c); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; text-align: left; cursor: pointer }
.rs-arow:hover { border-color: var(--rule-strong); border-left-color: var(--c) } .rs-arow:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }
.rs-atime { font-size: 15px; font-variant-numeric: tabular-nums }
.rs-athumb { display: grid; place-items: center; width: 56px; height: 56px; overflow: hidden; border-radius: 6px; background: var(--field) } .rs-athumb img { width: 100%; height: 100%; object-fit: contain }
.rs-amain { display: grid; gap: 2px; min-width: 0 } .rs-aname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px } .rs-amain .lbl { font-size: 14px }
.rs-nopic { font-size: 11px; text-align: center } .rs-atime2 { display: none }
.moos-dlg.rs-pv { width: min(980px, calc(100vw - 32px)); padding: 0 }
.rs-pvhead { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 22px; border-bottom: 1px solid var(--rule); background: var(--card) } .rs-pvhead h2 { margin: 0; font-size: 20px; overflow-wrap: anywhere }
.rs-pvbody { display: grid; grid-template-columns: minmax(0, 380px) minmax(0, 1fr); gap: 28px; padding: 22px }
.rs-pvside { display: grid; gap: 18px; align-content: start; min-width: 0 }
.rs-pvd { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 8px 14px; margin: 0; font-size: 15px } .rs-pvd dt { color: var(--muted) } .rs-pvd dd { margin: 0; overflow-wrap: anywhere } .rs-pvd a { color: var(--accent) }
.rs-pvacts { display: grid; gap: 12px; justify-items: start } .rs-pvacts .rs-bmenu { width: 100%; margin: 0 }
.rs-mk { display: grid; max-width: 380px; overflow: hidden; border: 1px solid var(--rule); border-radius: 14px; background: var(--field); font-family: system-ui, -apple-system, "Segoe UI", sans-serif }
.rs-mk-h { display: flex; align-items: center; gap: 10px; padding: 10px 12px }
.rs-mk-av { display: grid; place-items: center; flex: none; width: 34px; height: 34px; overflow: hidden; border-radius: 50%; background: var(--ink); color: var(--ground); font-size: 12px; font-weight: 700 } .rs-mk-av img { width: 100%; height: 100% }
.rs-mk-who { display: grid; font-size: 14px; line-height: 1.25 } .rs-mk-who span { color: var(--muted); font-size: 12px }
.rs-mk-text { margin: 0; padding: 10px 12px 12px; font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere }
.rs-mk.facebook .rs-mk-text, .rs-mk.linkedin .rs-mk-text, .rs-mk.x .rs-mk-text, .rs-mk.threads .rs-mk-text, .rs-mk.bluesky .rs-mk-text, .rs-mk.substack .rs-mk-text { padding-top: 0 }
.rs-mk-more { padding: 0; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer }
.rs-mk-img { position: relative; display: grid; place-items: center; overflow: hidden; background: #1d1a18 }
.rs-mk-img.feed { aspect-ratio: 4 / 5 } .rs-mk-img.tall { aspect-ratio: 9 / 16; max-height: 640px } .rs-mk-img.wide { aspect-ratio: 1.91 / 1 }
.rs-mk-img img, .rs-mk-img video { width: 100%; height: 100%; object-fit: contain } .rs-mk-img .lbl { color: #cfc6bd }
.rs-mk-img .rs-strip { width: 100%; height: 100% } .rs-mk-img .rs-strip img { flex: 0 0 100% }
.rs-mk-count { position: absolute; top: 10px; right: 10px; padding: 2px 8px; border-radius: 10px; background: rgba(0, 0, 0, .6); color: #fff; font-size: 12px }
.rs-mk.story { max-width: 360px; border-radius: 18px } .rs-mk.story .rs-mk-img { aspect-ratio: 9 / 16 }
.rs-mk-sticker { position: absolute; bottom: 16%; left: 50%; transform: translateX(-50%); max-width: 80%; padding: 8px 16px; border-radius: 999px; background: #fff; color: #2d2927; font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: 0 4px 14px rgba(0, 0, 0, .25) }
.rs-mk-card { margin: 0 12px 12px; overflow: hidden; border: 1px solid var(--rule); border-radius: 12px } .rs-mk-card p { display: grid; gap: 2px; margin: 0; padding: 10px 12px; font-size: 14px } .rs-mk-card .lbl { font-size: 12px }
.rs-mk > .rs-mk-img.wide { margin: 0 12px 12px; border-radius: 12px }
@media (max-width: 760px) {
  .rs-calnav { margin-left: 0; flex-wrap: wrap } .rs-calnav h2 { flex-basis: 100%; margin: 4px 0 0; font-size: 18px }
  .rs-mwd { padding: 6px 2px; font-size: 11px; text-align: center } .rs-mcell { min-height: 72px; padding: 3px } .rs-mgrid.week .rs-mcell { min-height: 200px }
  .rs-cchip { padding: 3px 4px; font-size: 11px } .rs-cmeta2 > :first-child { display: none } .rs-cname { display: none }
  .rs-arow { grid-template-columns: 56px minmax(0, 1fr); grid-template-areas: "thumb main" "thumb state"; gap: 2px 12px; padding: 10px 12px }
  .rs-arow .rs-atime { display: none } .rs-atime2 { display: inline } .rs-athumb { grid-area: thumb } .rs-amain { grid-area: main } .rs-arow .rs-state { grid-area: state; margin: 0 }
  .moos-dlg.rs-pv { width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh; margin: 0; border: 0; border-radius: 0 }
  .rs-pvbody { grid-template-columns: minmax(0, 1fr); padding: 16px } .rs-pvhead { padding: 12px 16px } .rs-pvd { grid-template-columns: 100px minmax(0, 1fr) }
}
.rs-label { display: grid; gap: 4px; margin-bottom: 12px } .rs-label h2 { margin: 0 }
.rd-row.rs-greq { border-style: dashed } .rd-row.rs-greq:hover { box-shadow: none; border-color: var(--rule) } .rd-row.rs-greq > * { pointer-events: auto }
.rs-greq.failed { border-color: color-mix(in srgb, var(--alert) 50%, var(--rule)); border-style: solid } .rs-gfail { color: var(--alert); font-size: 15px; overflow-wrap: anywhere } .rs-greq .rd-rside:empty { display: none }
.rs-gnotes { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere }
.moos-dlg.rs-gdlg { padding: 26px }
.rs-cal { display: grid; gap: 6px }
.rs-calhead { display: flex; align-items: center; justify-content: space-between; gap: 8px } .rs-calhead h3 { margin: 0; font-size: 18px }
.rs-calhead .rs-nudge { width: 44px; height: 44px } .rs-nudge:disabled { opacity: .35 }
.rs-calgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)) }
.rs-wd { padding-bottom: 4px; text-align: center; font-size: 12px; color: var(--muted) }
.rs-cd { height: 44px; padding: 0; border: 0; border-radius: 0; background: none; color: var(--ink); font: inherit; font-size: 15px; font-variant-numeric: tabular-nums }
.rs-cd:hover:not(:disabled) { box-shadow: inset 0 0 0 1px var(--accent) }
.rs-cd.in { background: var(--tint) } .rs-cd.edge { border-radius: 6px; background: var(--accent); color: var(--on-accent) }
.rs-cd.today { font-weight: 700; text-decoration: underline 2px var(--accent); text-underline-offset: 5px } .rs-cd.edge.today { text-decoration-color: currentColor }
.rs-cd:disabled { color: var(--muted); opacity: .45 }
.rs-cd:focus-visible { position: relative; outline: 2px solid var(--ring); outline-offset: -2px }
.rs-gsel { margin: 0; font-size: 17px; font-weight: 600 }
.rs-gnote .rs-label { margin-bottom: 6px } .rs-gnote label { font-weight: 600 } .rs-gnote textarea { width: 100%; min-height: 96px }
.rs-days { display: grid; gap: 36px }
.rs-hide-approved .rs-post.approved, .rs-hide-approved .rs-day:not(:has(> .rs-post:not(.approved))) { display: none }
.rs-day { display: grid; gap: 16px } .rs-day > h2 { margin: 0; font-size: 22px } .rs-day > .lbl { margin: 0 }
.rd .rs-post { container-type: inline-size; display: grid; gap: 20px; padding: 24px }
.rs-post.approved { box-shadow: inset 3px 0 0 var(--cat-8) } .rs-post.changes { box-shadow: inset 3px 0 0 var(--alert) }
.rs-pgrid { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 28px; align-items: start }
@container (max-width: 640px) { .rs-pgrid { grid-template-columns: minmax(0, 1fr) } .rs-art { max-width: 420px } }
.rs-art { display: grid; gap: 10px; min-width: 0 }
.rs-frame { display: grid; place-items: center; min-height: 160px; padding: 8px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field) }
.rs-frame img, .rs-frame video { display: block; max-width: 100%; height: auto; max-height: 560px; object-fit: contain }
.rs-card { margin: 0; display: grid; gap: 6px; justify-items: center }
.rs-carousel { display: grid; gap: 8px; width: 100% }
.rs-strip { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: thin }
.rs-strip img { flex: 0 0 100%; width: 100%; max-height: none; scroll-snap-align: center }
.rs-strip:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
.rs-cnav { display: flex; align-items: center; justify-content: center; gap: 12px } .rs-cnav .lbl { font-size: 14px; min-width: 52px; text-align: center }
.rs-nudge { width: 32px; height: 32px; border: 1px solid var(--rule-strong); border-radius: 3px; background: none; color: var(--muted); font-size: 18px; line-height: 1 } .rs-nudge:hover { color: var(--ink); border-color: var(--ink) }
.rs-artbar { display: flex; flex-wrap: wrap; gap: 8px } .rs-artbar .chip { padding: 7px 12px; font-size: 14px }
.rs-artfail { margin: 0; color: var(--alert); font-size: 14px; text-align: center }
.rs-small { margin: 0; font-size: 14px; overflow-wrap: anywhere } .rs-small a { color: var(--accent) }
.rs-body { display: grid; gap: 12px; min-width: 0 }
.rs-body h3 { margin: 0; font-size: 20px; overflow-wrap: anywhere }
.rs-kind { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin: 0 } .rs-kind .lbl { font-size: 14px }
.rs-past { font-size: 14px; color: var(--alert) }
.rs-gen { padding: 12px 14px; border-left: 2px solid var(--rule-strong); background: color-mix(in srgb, var(--field) 60%, transparent) } .rs-gen p { margin: 0; font-size: 15px; overflow-wrap: anywhere } .rs-gen .lbl { font-size: 13px; margin-bottom: 4px }
.rs-caps { display: grid; gap: 12px; margin-top: 4px }
.rs-ctabs { display: flex; flex-wrap: wrap; gap: 6px } .rs-ctabs .chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; font-size: 14px }
.rs-ctabs .chip.off { color: var(--muted); text-decoration: line-through }
.rs-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent) }
.rs-cpanel { display: grid; gap: 10px } .rs-cpanel textarea { min-height: 88px; font-size: 15px; line-height: 1.55 }
.rs-cmeta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; font-size: 14px; color: var(--muted) } .rs-cmeta .rd-link { font-size: 14px }
.rs-over { color: var(--alert); font-weight: 600 } .rs-edited { color: var(--accent) } .rs-warnline { color: var(--alert) }
.rs-note { display: grid; gap: 6px } .rs-note .lbl { font-size: 14px } .rs-note textarea { min-height: 64px }
.rs-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding-top: 16px; border-top: 1px solid var(--rule) }
.rs-acts .btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px } .rs-acts .btn svg { width: 16px; height: 16px }
.rs-acts .rs-yes[aria-pressed="true"] { background: var(--cat-8); border-color: var(--cat-8); color: #fff }
.rs-acts .rs-no[aria-pressed="true"] { background: var(--alert); border-color: var(--alert); color: var(--ground) }
.rs-state { margin-left: auto; color: var(--muted); font-size: 14px }
.rs-chips { display: flex; flex-wrap: wrap; gap: 6px; flex-basis: 100% }
.rs-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid var(--rule-strong); border-radius: 3px; font-size: 13px }
.rs-chip::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--cat-8) } .rs-chip.bad { color: var(--alert); border-color: color-mix(in srgb, var(--alert) 50%, var(--rule)) } .rs-chip.bad::before { background: var(--alert) }
.rs-chip.held { border-color: var(--c-lifetime) } .rs-chip.held::before { background: var(--c-lifetime) } .rs-chip .rd-link { margin-left: 4px; font-size: 13px }
.rs-unsched { flex-basis: 100%; margin-top: 0 }
.rs-still { flex-basis: 100%; margin: 0; font-size: 14px }
.rs-cpanel textarea[readonly] { background: var(--ground); color: var(--muted) }
.rs-slist { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px }
.rs-slist li { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 2px 14px; font-size: 15px } .rs-slist li > :not(.rs-when) { grid-column: 2 } .rs-slist .rs-chips { margin-top: 4px }
.rs-slist li:has(> strong:first-child) { grid-template-columns: minmax(0, 1fr) } .rs-slist li:has(> strong:first-child) > * { grid-column: 1 }
.rs-when { color: var(--muted); font-size: 14px }
.rs-time { display: grid; gap: 8px } .rs-time p { margin: 0 }
.rs-sugg { font-size: 15px; font-weight: 600 }
.rs-when2 { display: flex; flex-wrap: wrap; gap: 10px 12px } .rs-when2 label { display: grid; gap: 4px } .rs-when2 .lbl { font-size: 13px }
.rs-when2 input[type="time"] { min-height: 46px; padding: 11px 14px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--field); font-size: 15px }
.rs-when2 input:disabled { color: var(--muted) }
.rs-chipbtn { min-height: 36px; background: none; color: inherit; cursor: pointer } .rs-chipbtn:hover, .rs-chipbtn[aria-expanded="true"] { border-color: var(--accent) }
.rs-caret { color: var(--muted); font-size: 11px }
.rs-bmenu { flex-basis: 100%; margin-top: 0 } .rs-bmenu .rd-iacts .rd-link { min-height: 36px; font-size: 15px }
.rb .rs-bmenu.idle { padding: 0; border: 0; background: none }
.rb-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px } .rb-bar select { flex: 0 1 340px }
.rd .rb-row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 18px; align-items: start; padding: 18px 20px }
.rd .rb-row:not(:has(.rb-thumb)) { grid-template-columns: minmax(0, 1fr) }
.rb-row.bad { box-shadow: inset 3px 0 0 var(--alert) }
.rb-thumb { display: grid; place-items: center; width: 96px; aspect-ratio: 1; overflow: hidden; border: 1px solid var(--rule); border-radius: 6px; background: var(--field) } .rb-thumb img { width: 100%; height: 100%; object-fit: contain } .rb-thumb .lbl { font-size: 12px; text-align: center }
.rb-main { display: grid; gap: 8px; min-width: 0 }
.rb-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin: 0; font-size: 15px } .rb-top .lbl { font-size: 14px }
.rb-status { margin-left: auto; color: var(--muted); font-size: 14px } .rb-status.bad { color: var(--alert); font-weight: 600 }
.rb-err { margin: 0; color: var(--alert); font-size: 15px; overflow-wrap: anywhere }
.rb-text { margin: 0; font-size: 15px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere }
.rb-desk { justify-self: start; font-size: 14px; text-align: left }
@media (max-width: 760px) { .rs-when2 input { font-size: 16px } .rs-when2 label { flex: 1 1 140px } .rs-chipbtn, .rs-bmenu .rd-iacts .rd-link { min-height: 44px } .rd .rb-row { grid-template-columns: 64px minmax(0, 1fr); gap: 14px; padding: 16px } .rb-thumb { width: 64px } }
@media (max-width: 760px) { .moos-dlg.rs-gdlg { padding: 18px } }
@media (max-width: 760px) { .rs-slist li { grid-template-columns: minmax(0, 1fr) } .rs-slist li > * { grid-column: 1 } .rd .rs-post { padding: 18px } }
`));

// ---------------------------------------------------------------- the rail: after Podcasts, once review-desk.js has made the group
(function boot() {
  if (!M.tools?.register || !M.ICONS["group-review"]) return void setTimeout(boot, 60);
  M.addView("review-social", "Social", view, { group: "review", icon: M.ICONS["review-social"] });
  M.addView("review-buffer", "Buffer queue", queueView, { group: "review", icon: M.ICONS["review-buffer"] });
})();
