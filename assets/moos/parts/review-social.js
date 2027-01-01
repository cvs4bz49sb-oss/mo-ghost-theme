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
// Anything that changes Buffer makes the calendar read Buffer's queue again, so a canceled or moved post never lingers there
const changesBuffer = job => job.finally(() => { CAL.queue = null; CAL.queueErr = null; });
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", pdf: "application/pdf" };
const API = {
  list: () => T().api("/review/items?kind=social"),                                                  // { items: [summary] }
  get: id => T().api(`/review/items/${enc(id)}`),                                                     // { item, revisions }
  save: (id, body) => T().api(`/review/items/${enc(id)}`, { method: "PUT", body }),                   // { item }
  // Long: the server calls Buffer once per channel in turn and records the ids at the end; hanging up cancels it mid-run
  schedule: (id, postIds) => changesBuffer(T().api(`/review/items/${enc(id)}/schedule`, { method: "POST", body: { post_ids: postIds }, timeout: 600000 })),  // { item, results }
  unschedule: (id, post, ch) => changesBuffer(T().api(`/review/items/${enc(id)}/schedule/${enc(post)}/${enc(ch)}`, { method: "DELETE", timeout: 60000 })),  // { item, buffer }
  // { text?, due_at?, now? } changes the post in Buffer, then the week's record
  edit: (id, post, ch, body) => changesBuffer(T().api(`/review/items/${enc(id)}/schedule/${enc(post)}/${enc(ch)}`, { method: "PATCH", body, timeout: 60000 })),  // { item, buffer }
  queue: (days = 14) => T().api(`/review/buffer/queue?days=${days}`, { timeout: 60000 }),                         // { days, complete, posts }
  editBuffer: (bid, body) => changesBuffer(T().api(`/review/buffer/posts/${enc(bid)}`, { method: "PATCH", body, timeout: 60000 })),  // { item, buffer, desk }
  deleteBuffer: bid => changesBuffer(T().api(`/review/buffer/posts/${enc(bid)}`, { method: "DELETE", timeout: 60000 })),            // { item, buffer, desk }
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
// Platform glyphs, 24 x 24 path data from Simple Icons (CC0): simple-icons@16.40.0, and LinkedIn from simple-icons@13.21.0
// (later releases dropped it). Inlined: the web page's CSP loads nothing from elsewhere.
const GLYPH = {
  instagram: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  facebook: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  threads: "M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z",
  x: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  bluesky: "M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026",
  linkedin: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  substack: "M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z",
};
// A channel's logo, brand-colored by its class (see .rs-logo rules). Story is the Instagram glyph in a ring.
function logo(ch) {
  const key = ch === "story" ? "instagram" : ch === "twitter" ? "x" : ch, d = GLYPH[key];
  if (!d) return M.svg("svg", { class: "rs-logo", viewBox: "0 0 24 24", "aria-hidden": "true" }, M.svg("circle", { cx: 12, cy: 12, r: 9, fill: "none", stroke: "currentColor", "stroke-width": 2 }));
  return ch === "story"
    ? M.svg("svg", { class: "rs-logo story", viewBox: "-5 -5 34 34", "aria-hidden": "true" }, M.svg("circle", { cx: 12, cy: 12, r: 15.5, fill: "none", "stroke-width": 1.6 }), M.svg("path", { d }))
    : M.svg("svg", { class: `rs-logo ${key}`, viewBox: "0 0 24 24", "aria-hidden": "true" }, M.svg("path", { d }));
}
const chKey = q => q.desk?.channel || (q.service === "twitter" ? "x" : q.service);
// Content types, colored from the MO Brand Family palettes (the .rs-t-* rules hold the colors)
const CTYPES = { essay: "Essays", mf: "Mere Fidelity", crc: "Christians Reading Classics", dl: "Daily Liturgy", tfr: "The Faith Received", gilt: "Membership and gifts", awards: "Book Awards", brand: "Mere Orthodoxy" };
const KIND_TYPE = { "Mere Fidelity": "mf", "Christians Reading Classics": "crc", "Daily Liturgy": "dl", "The Faith Received": "tfr", "Gift membership": "gilt", "Year end": "gilt", "Journal": "gilt", "Book Awards": "awards", "Books of the Year": "awards" };
function typeOf(e) {
  if (e.p) return KIND_TYPE[e.p.kind] || (/^Essay/.test(e.p.kind) ? "essay" : "brand");
  const link = linkOf(e);
  let u; try { u = new URL(link); } catch { return "brand"; }
  const path = u.pathname;
  if (/\/podcasts?\/mere-fidelity/.test(path)) return "mf";
  if (/\/podcasts?\/christians-reading-classics/.test(path)) return "crc";
  if (/daily-?liturgy/.test(u.hostname + path)) return "dl";
  if (/\/(the-faith-received|tfr)\b/.test(path)) return "tfr";
  if (/\/(membership|give|gift)/.test(path)) return "gilt";
  if (/\/(books-of-the-year|book-awards)/.test(path)) return "awards";
  return /(^|\.)mereorthodoxy\.com$/.test(u.hostname) && path.length > 1 ? "essay" : "brand";
}
// Status markers: shape carries the state, so color is never the only signal
const MARK = {
  scheduled: ["check", "Scheduled"], sending: ["sent", "Sending"], published: ["sent", "Published"], due: ["clock", "Due in Buffer"],
  approved: ["dot", "Approved"], waiting: ["ring", "Waiting"], changes: ["warn", "Needs changes"], failed: ["warn", "Failed"], held: ["warn", "Check Buffer"], cancelled: ["cancel", "Cancelled"],
};
// The status filters and the states each one covers. Cancelled starts off.
const SFILTER = { waiting: ["waiting"], approved: ["approved"], scheduled: ["scheduled", "sending", "due"], published: ["published"], changes: ["changes"], failed: ["failed", "held"], cancelled: ["cancelled"] };
const SFILTER_LABEL = { waiting: "Waiting", approved: "Approved", scheduled: "Scheduled", published: "Published", changes: "Needs changes", failed: "Failed", cancelled: "Cancelled" };
const MARK_SHAPES = {
  check: () => [M.svg("path", { d: "M3 8.5l3.2 3.2L13 4.8", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })],
  dot: () => [M.svg("circle", { cx: 8, cy: 8, r: 4.2, fill: "currentColor" })],
  ring: () => [M.svg("circle", { cx: 8, cy: 8, r: 4, fill: "none", stroke: "currentColor", "stroke-width": 1.6 })],
  warn: () => [M.svg("path", { d: "M8 1.8L15 14H1z", fill: "currentColor" }), M.svg("path", { d: "M8 6v3.6M8 11.6v.3", stroke: "var(--card)", "stroke-width": 1.7, "stroke-linecap": "round" })],
  sent: () => [M.svg("path", { d: "M1.5 7.5L14.5 2 10 14.5 7.6 9z", fill: "currentColor" })],
  cancel: () => [M.svg("circle", { cx: 8, cy: 8, r: 6, fill: "none", stroke: "currentColor", "stroke-width": 1.6 }), M.svg("path", { d: "M4 12L12 4", stroke: "currentColor", "stroke-width": 1.6 })],
  clock: () => [M.svg("circle", { cx: 8, cy: 8, r: 6, fill: "none", stroke: "currentColor", "stroke-width": 1.6 }), M.svg("path", { d: "M8 4.6V8l2.4 1.6", fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round" })],
};
const marker = state => { const [shape] = MARK[state]; return M.svg("svg", { class: `rs-mark m-${shape}`, viewBox: "0 0 16 16", "aria-hidden": "true" }, ...MARK_SHAPES[shape]()); };
// Worst wins for a post across its channels
const RANK = { failed: 6, held: 6, changes: 5, waiting: 4, approved: 3, scheduled: 2, sending: 2, due: 1, published: 0, cancelled: -1 };
// One post a day: a desk post's channels, or Buffer-only rows with the same text due in the same minute
function groupEntries(list) {
  const groups = new Map();
  for (const e of list) {
    const day = ymdCentral(e.at);
    const k = e.item ? `${e.item.id}/${e.p.id}/${day}` : `b/${e.text}/${Math.floor(Date.parse(e.at) / 60000)}`;
    (groups.get(k) || groups.set(k, { key: k, day, entries: [] }).get(k)).entries.push(e);
  }
  return [...groups.values()].map(g => {
    g.entries.sort((a, b) => (CH_ORDER.indexOf(a.ch) + 1 || 99) - (CH_ORDER.indexOf(b.ch) + 1 || 99));
    g.at = g.entries.map(e => e.at).sort()[0];
    g.title = g.entries[0].title;
    g.type = typeOf(g.entries[0]);
    g.state = g.entries.map(e => e.state).sort((a, b) => RANK[b] - RANK[a])[0];
    // the state most channels share; a channel that differs gets a dot on its logo
    const n = {}; for (const e of g.entries) n[e.state] = (n[e.state] || 0) + 1;
    g.usual = Object.keys(n).sort((a, b) => n[b] - n[a] || RANK[a] - RANK[b])[0];
    return g;
  }).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
const QUEUE_DAYS = 60;  // the queue route's most; it reads from a day back
const ICON_URL = "https://mereorthodoxy.com/assets/images/app/icon-180.png";
// Runtime only. art holds every week's files for the calendar (the desk's artUrl keeps one week at a time).
const CAL = { queue: null, queueErr: null, loading: false, failed: new Set(), itemErr: null, art: new Map() };
MEM.cal = { range: keep("cal-range2") || "day",  // range2: Today became the default (Dec 10)
  anchor: null, filter: "", type: "", keyOpen: false, statuses: new Set(Object.keys(SFILTER).filter(k => k !== "cancelled")), layout: { phone: keep("cal-layout2-phone") || "list", wide: keep("cal-layout2-wide") || "list" } };  // layout2: List became the default (Dec 9)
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
      const e = edOf(item, p), sch = scheduledOf(item, p), on = channelsOf(item, p);
      // a channel the build chose and the team switched off, or one taken off Buffer (edits.cancelled, kept since Dec 9), is cancelled
      for (const ch of CH_ORDER.filter(c => on.includes(c) || (p.channels || []).includes(c))) {
        const rec = sch[ch], bid = rec?.buffer_id || null, q = bid ? byBid.get(bid) : null, fail = q?.status === "error" || (!rec && errs[`${p.id}/${ch}`]);
        const gone = !on.includes(ch) ? { off: true } : !rec && e.cancelled?.[ch];
        if (bid) seen.add(bid);
        const state = gone ? "cancelled" : fail ? "failed" : q?.status === "sending" ? "sending" : rec?.published_now ? "published" : bid ? (ahead(rec.due_at) ? "scheduled" : "due")
          : rec ? "held" : e.status === "approved" ? "approved" : e.status === "changes" ? "changes" : "waiting";
        // what Buffer will post wins over the desk's copy: a caption can be changed in Buffer itself
        const built = captionOf(item, p, ch), text = q && typeof q.text === "string" ? q.text : built;
        out.push({ key: `${id}/${p.id}/${ch}`, at: rec?.due_at || atOf(item, p), ch, title: p.title, state, item, p, rec, bid, q, gone: gone || null, text, inBuffer: text !== built, error: q?.error || (!rec && errs[`${p.id}/${ch}`]) || null });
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
const logos = (g, hit) => h("span", { class: "rs-logos" }, g.entries.map(e => h("span", { class: `rs-lg${hit && e.ch !== hit ? " dim" : ""}`, title: `${entryLabel(e)}: ${MARK[e.state][1]}` },
  logo(e.ch), e.state !== g.usual ? h("span", { class: `rs-ldot m-${MARK[e.state][0]}`, "aria-hidden": "true" }) : null)));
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
  const head = h("div", { class: "rs-mk-h" }, avatar, h("span", { class: "rs-mk-who" }, h("strong", {}, "Mere Orthodoxy"), h("span", {}, logo(ch), label)));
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
    const on = new Set([...c.statuses].flatMap(k => SFILTER[k]));
    const all = waiting ? [] : groupEntries(calEntries(ids).filter(e => { const d = ymdCentral(e.at); return d >= r.gridFrom && d <= r.gridTo && on.has(e.state); }));
    const chans = [...new Set(all.flatMap(g => g.entries.map(e => e.ch)))].sort((a, b) => (CH_ORDER.indexOf(a) + 1 || 99) - (CH_ORDER.indexOf(b) + 1 || 99));
    if (c.filter && !chans.includes(c.filter)) c.filter = "";
    const shown = all.filter(g => (!c.filter || g.entries.some(e => e.ch === c.filter)) && (!c.type || g.type === c.type));
    const step = n => set("anchor", c.range === "day" ? addDays(r.from, n) : c.range === "week" ? addDays(r.from, 7 * n) : shiftMonth(r.from, n));
    // Buffer's queue reaches a day back and QUEUE_DAYS ahead; outside that only the desk's own records show
    const qFrom = addDays(todayCentral(), -1), qTo = addDays(todayCentral(), QUEUE_DAYS);
    const partial = CAL.queue && (r.gridFrom < qFrom || r.gridTo > qTo);
    // The key: content types (each one a filter) and the status markers. A disclosure on a phone.
    const types = Object.keys(CTYPES).filter(t => t === c.type || all.some(g => g.type === t));
    const key = h("div", { class: "rs-key" },
      h("div", { class: "rs-types", role: "group", "aria-label": "Content types" }, types.map(t => h("button", { type: "button", class: `chip rs-tchip rs-t-${t}`, "aria-pressed": String(c.type === t), onclick: () => set("type", c.type === t ? "" : t) }, h("span", { class: "rs-sw", "aria-hidden": "true" }), CTYPES[t]))),
      h("div", { class: "rs-types", role: "group", "aria-label": "Statuses" }, Object.keys(SFILTER).map(k => h("button", { type: "button", class: `chip rs-schip${MARK[SFILTER[k][0]][0] === "warn" ? " bad" : ""}`, "aria-pressed": String(c.statuses.has(k)),
        onclick: () => { if (c.statuses.has(k)) c.statuses.delete(k); else c.statuses.add(k); paint(); } }, SFILTER[k].filter(s => s !== "sending" && s !== "held").map(marker), SFILTER_LABEL[k]))));
    put(el, listHead(),
      h("div", { class: "rs-calbar rise" },
        M.chipset([["day", "Today"], ["week", "This Week"], ["month", "This Month"]], c.range, v => { keep("cal-range2", v); c.anchor = null; set("range", v); }),
        c.range === "day" ? null : M.chipset([["grid", "Grid"], ["list", "List"]], layout, v => { c.layout[PHONE.matches ? "phone" : "wide"] = v; keep(`cal-layout2-${PHONE.matches ? "phone" : "wide"}`, v); paint(); }),
        h("div", { class: "rs-calnav" },
          h("button", { type: "button", class: "rs-nudge", "aria-label": `Previous ${c.range}`, onclick: () => step(-1) }, "‹"),
          h("button", { type: "button", class: "btn quiet", onclick: () => set("anchor", null) }, "Today"),
          h("button", { type: "button", class: "rs-nudge", "aria-label": `Next ${c.range}`, onclick: () => step(1) }, "›"),
          h("h2", { "aria-live": "polite" }, r.title))),
      chans.length > 1 ? M.chipset([["", "All channels"], ...chans.map(ch => [ch, [logo(ch), chLabel(ch)]])], c.filter, v => set("filter", v)) : null,
      PHONE.matches ? h("details", { class: "rs-keybox", open: c.keyOpen, ontoggle: x => { c.keyOpen = x.target.open; } }, h("summary", {}, "Key and filters"), key) : key,
      CAL.queueErr ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't read Buffer, so only the desk's posts show: ${CAL.queueErr}`) : null,
      CAL.itemErr ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't load a week: ${CAL.itemErr}`) : null,
      partial ? h("p", { class: "lbl rs-calnote" }, `Posts made outside the desk show from ${shortDay(qFrom)} to ${shortDay(qTo)}, as far as Buffer's queue reaches.`) : null,
      waiting ? null : bulkBar(shown),
      CAL.confirm ? confirmBox() : null,
      waiting ? h("div", { class: "skel", style: "height: 360px" }) : layout === "grid" ? calGrid(r, shown) : calList(r, shown));
  }
  const describe = g => `${clockOf(g.at)}, ${g.title}, ${CTYPES[g.type]}, ${g.entries.map(e => `${entryLabel(e)} ${MARK[e.state][1].toLowerCase()}`).join(", ")}`;
  const statusOf = g => h("span", { class: `rs-st${MARK[g.state][0] === "warn" ? " bad" : ""}` }, marker(g.state), h("span", { class: "rs-stl" }, MARK[g.state][1]));
  // -------------------------------------------------------------- approve and schedule from the calendar (the desk's own save and schedule routes)
  const deskOf = g => g.entries[0].item ? { item: MEM.items.get(g.entries[0].item.id)?.item || g.entries[0].item, p: g.entries[0].p } : null;
  const waitingSched = d => toSchedule(d.item).find(x => x.p.id === d.p.id) || null;  // approved, ahead, channels not yet in Buffer
  const uniq = list => [...new Map(list.filter(Boolean).map(d => [`${d.item.id}/${d.p.id}`, d])).values()];
  // Repaint, keeping the focus on the same action of the same post
  function repaintCal() {
    const a = document.activeElement, k = a?.closest?.("[data-key]")?.dataset.key, act = a?.dataset?.act;
    if (onList()) paint();
    if (k && act) el.querySelector(`[data-key="${CSS.escape(k)}"] [data-act="${act}"]`)?.focus();
  }
  async function setStatus(posts, status, said) {
    const byItem = new Map();
    for (const d of posts) (byItem.get(d.item.id) || byItem.set(d.item.id, []).get(d.item.id)).push(d.p.id);
    for (const [id, ids] of byItem) {
      try { merge(id, (r => r.item || r)(await API.save(id, { posts: Object.fromEntries(ids.map(pid => [pid, { status }])) }))); }
      catch (e) { toast(`Couldn't save: ${errText(e)}`); if (["in_buffer", "edit_conflict"].includes(errCode(e))) await loadItem(id).catch(reloadFailed); repaintCal(); return; }
    }
    toast(said);
    repaintCal();
  }
  // refresh: the preview redraws its own copy after a change (the calendar behind it repaints itself)
  function postActs(g, compact, closePanel, refresh) {
    const d = deskOf(g);
    if (!d || g.state === "cancelled") return null;
    const st = edOf(d.item, d.p).status, can = waitingSched(d);
    const b = (act, label, cls, pressed, onclick, kid) => h("button", { type: "button", class: `btn ${cls}`, "data-act": act, "aria-label": compact ? label : null, "aria-pressed": pressed == null ? null : String(pressed), title: compact ? label : null, onclick }, kid, compact ? null : label);
    return h("div", { class: `rs-pacts${compact ? " compact" : ""}` },
      b("approve", st === "approved" ? "Approved" : "Approve", "rs-yes", st === "approved", () => setStatus([d], st === "approved" ? null : "approved", st === "approved" ? `${d.p.title}: approval taken back` : `Approved ${d.p.title}`).then(refresh), icon("rd-check")),
      b("changes", "Needs changes", "rs-no", st === "changes", () => setStatus([d], st === "changes" ? null : "changes", st === "changes" ? `${d.p.title}: back to waiting` : `${d.p.title}: needs changes`).then(refresh), compact ? marker("changes") : null),
      can ? b("schedule", compact ? "Schedule" : closePanel ? "Schedule this post" : "Schedule", "solid", null, () => { closePanel?.(); askCalSchedule([d]); }, compact ? marker("scheduled") : null) : null);
  }
  function bulkBar(shown) {
    const posts = uniq(shown.filter(g => g.state !== "cancelled").map(deskOf));
    const toApprove = posts.filter(d => edOf(d.item, d.p).status !== "approved"), toSched = posts.filter(waitingSched);
    if (!toApprove.length && !toSched.length) return null;
    return h("div", { class: "rd-acts rs-bulk" },
      h("button", { type: "button", class: "btn quiet", disabled: !toApprove.length, onclick: () => { CAL.confirm = { approve: toApprove }; repaintCal(); } }, `Approve all shown (${fmt(toApprove.length)})`),
      h("button", { type: "button", class: "btn solid", disabled: !toSched.length, onclick: () => askCalSchedule(toSched) }, `Schedule all shown (${fmt(toSched.length)})`));
  }
  function askCalSchedule(posts) {
    const list = posts.map(d => { const x = waitingSched(d); return x && { item: d.item, p: x.p, chs: x.chs }; }).filter(Boolean);
    if (!list.length) return toast("No approved post here is waiting to go to Buffer");
    CAL.confirm = { list };
    repaintCal();
    el.querySelector(".rs-calconfirm")?.scrollIntoView({ block: "nearest" });
    el.querySelector(".rs-calconfirm .btn.solid")?.focus();
  }
  // The week page's confirmation, for posts from any week: every post, channel and time before anything goes to Buffer
  function confirmBox() {
    const c = CAL.confirm, done = () => { CAL.confirm = null; repaintCal(); };
    if (c.approve) {
      const back = c.approve.filter(d => edOf(d.item, d.p).status === "changes").length;
      return h("div", { class: "rd-confirm rs-calconfirm" },
        h("p", {}, `Approve ${plural(c.approve.length, "post", "posts")}?${back ? ` ${plural(back, "is", "are")} marked Needs changes.` : ""}`),
        h("ul", { class: "rs-slist" }, c.approve.map(d => h("li", {}, h("span", { class: "rs-when" }, whenLabel(atOf(d.item, d.p))), h("strong", {}, d.p.title)))),
        h("div", { class: "rd-acts" },
          h("button", { type: "button", class: "btn solid", onclick: () => { CAL.confirm = null; setStatus(c.approve, "approved", `Approved ${plural(c.approve.length, "post", "posts")}`); } }, `Yes, approve ${plural(c.approve.length, "post", "posts")}`),
          h("button", { type: "button", class: "btn quiet", onclick: done }, "Cancel")));
    }
    if (c.results) {
      const bad = c.results.filter(r => !r.ok);
      return h("div", { class: "rd-confirm rs-calconfirm" },
        h("p", {}, bad.length ? `${plural(c.results.length - bad.length, "channel post is", "channel posts are")} on Buffer. ${fmt(bad.length)} failed.` : `All ${plural(c.results.length, "channel post is", "channel posts are")} on Buffer.`),
        h("span", { class: "rs-chips" }, c.results.map(r => h("span", { class: `rs-chip ${r.ok ? "ok" : "bad"}` }, `${r.title}, ${chLabel(r.channel)}${r.ok ? "" : `: ${r.error || "failed"}`}`))),
        c.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), c.err) : null,
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn quiet", onclick: done }, "Done")));
    }
    const total = c.list.reduce((n, x) => n + x.chs.length, 0);
    return h("div", { class: "rd-confirm rs-calconfirm" },
      h("p", {}, `Schedule ${plural(c.list.length, "post", "posts")} on Buffer? That is ${plural(total, "Buffer post", "Buffer posts")} in all. Times are Central.`),
      h("ul", { class: "rs-slist" }, c.list.map(({ item, p, chs }) => h("li", {}, h("span", { class: "rs-when" }, whenLabel(atOf(item, p))), h("strong", {}, p.title), h("span", { class: "lbl" }, chs.map(chLabel).join(", "))))),
      c.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), c.err) : null,
      h("div", { class: "rd-acts" },
        h("button", { type: "button", class: "btn solid", disabled: !!c.sending, onclick: () => sendCalSchedule(c) }, c.sending ? "Sending to Buffer" : `Yes, schedule ${plural(c.list.length, "post", "posts")}`),
        h("button", { type: "button", class: "btn quiet", disabled: !!c.sending, onclick: done }, "Cancel")));
  }
  // One schedule call per week, as the week page makes it
  async function sendCalSchedule(c) {
    c.sending = true; repaintCal();
    const byItem = new Map(), results = [], errs = [];
    for (const x of c.list) (byItem.get(x.item.id) || byItem.set(x.item.id, []).get(x.item.id)).push(x.p);
    for (const [id, posts] of byItem) {
      try {
        const r = await API.schedule(id, posts.map(p => p.id));
        merge(id, r.item);
        MEM.results.set(id, Object.fromEntries((r.results || []).filter(x => !x.ok).map(x => [`${x.post}/${x.channel}`, x.error || "failed"])));
        for (const x of r.results || []) results.push({ ...x, title: posts.find(p => p.id === x.post)?.title || x.post });
      } catch (e) {
        errs.push(`${posts.map(p => p.title).join(", ")}: ${errText(e)}. Check each post's channels before scheduling again.`);
        await loadItem(id).catch(reloadFailed);  // some channels may have gone before the failure
      }
    }
    CAL.queue = null;  // Buffer has new posts: read the queue again
    CAL.confirm = { results, err: errs.join(" ") };
    repaintCal();
  }

  // A row or chip is a div: one button over the whole of it opens the preview, and the actions sit above that button
  const opener = g => h("button", { type: "button", class: "rs-open", "aria-label": describe(g), onclick: () => preview(g) });
  const chipFor = g => h("div", { class: `rs-cchip rs-t-${g.type}${g.state === "cancelled" ? " gone" : ""}`, "data-key": g.key }, opener(g),
    h("span", { class: "rs-cmeta2" }, h("span", { class: "rs-ctime" }, clockOf(g.at)), statusOf(g)),
    h("span", { class: "rs-cname" }, g.title),
    logos(g, MEM.cal.filter),
    postActs(g, true));
  function calGrid(r, list) {
    const today = todayCentral(), n = Math.round((Date.parse(r.gridTo) - Date.parse(r.gridFrom)) / 864e5) + 1;
    return h("div", { class: `rs-mgrid rise${MEM.cal.range === "week" ? " week" : ""}` },
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(w => h("span", { class: "rs-mwd", "aria-hidden": "true" }, w.slice(0, 3))),
      Array.from({ length: n }, (_, i) => {
        const d = addDays(r.gridFrom, i), here = list.filter(g => g.day === d);
        return h("div", { class: `rs-mcell${d < r.from || d > r.to ? " out" : ""}${d === today ? " today" : ""}`, role: "group", "aria-label": dayHead(d) },
          h("span", { class: "rs-mday", "aria-current": d === today ? "date" : null }, String(+d.slice(8))), here.map(chipFor));
      }));
  }
  function calList(r, list) {
    const days = [...new Set(list.filter(g => g.day >= r.from && g.day <= r.to).map(g => g.day))];
    if (!days.length) return h("div", { class: "card empty rise" }, h("h2", {}, MEM.cal.range === "day" ? "Nothing on this day" : `Nothing this ${MEM.cal.range}`));
    const today = todayCentral();
    return h("div", { class: "rs-agenda rise" }, days.map(d => h("section", { class: "rs-aday" },
      MEM.cal.range === "day" ? null : h("h3", {}, dayHead(d), d === today ? h("span", { class: "rs-todaytag" }, "Today") : null),
      h("div", { class: "rs-arows" }, list.filter(g => g.day === d).map(g => {
        const first = g.entries[0], job = pictureOf(first, first.ch === "story" && g.entries.length === 1 ? "story" : "thumb");
        return h("div", { class: `rs-arow rs-t-${g.type}${g.state === "cancelled" ? " gone" : ""}`, "data-key": g.key }, opener(g),
          h("span", { class: "rs-atime" }, clockOf(g.at)),
          h("span", { class: "rs-athumb" }, job ? pic(job) : null),
          h("span", { class: "rs-amain" }, h("span", { class: "rs-aname" }, g.title), h("span", { class: "lbl" }, h("span", { class: "rs-atime2" }, `${clockOf(g.at)} · `), CTYPES[g.type]), logos(g, MEM.cal.filter)),
          statusOf(g),
          postActs(g, false));
      })))));
  }

  // -------------------------------------------------------------- one post: a mock-up and its publishing details, a tab per channel
  function preview(g) {
    // ed: the caption being edited { e, orig, busy, err }; ask: what to do once unsaved changes are let go
    let ed = null, ask = null;
    const askBox = h("div", { class: "rs-pvask", role: "alert" });
    const dirty = () => { const ta = dlg.querySelector(".rs-capedit textarea"); return !!ed && !!ta && ta.value !== ed.orig; };
    function guard(fn) {
      if (!dirty()) { ed = null; return fn(); }
      ask = fn;
      put(askBox, h("div", { class: "rd-confirm" }, h("p", {}, "Discard your caption changes?"),
        h("div", { class: "rd-acts" },
          h("button", { type: "button", class: "btn solid", onclick: () => { const f = ask; ask = null; ed = null; put(askBox); f(); } }, "Discard"),
          h("button", { type: "button", class: "btn quiet", onclick: () => { ask = null; put(askBox); dlg.querySelector(".rs-capedit textarea")?.focus(); } }, "Keep editing"))));
      askBox.querySelector(".btn.quiet").focus();
    }
    const close = () => guard(() => dlg.close());
    const openDesk = (id, post) => guard(() => { dlg.close(); go({ kind: "week", id, focus: post }); });
    let cur = g.entries.find(e => e.state === "failed") || g.entries[0];
    const tabs = h("div", { class: "rs-pvtabs", role: "tablist", "aria-label": "Channels" }), title = h("h2", { id: "rs-pvt" }), body = h("div", { class: "rs-pvbody" });
    // A caption can change unless the post has gone out, is going, or is only a claim
    const editable = e => !["cancelled", "sending", "published", "due", "held"].includes(e.state);
    async function saveCaption(e, text) {
      const ch = e.ch, label = entryLabel(e);
      Object.assign(ed, { busy: true, err: "" }); show(e);
      try {
        if (e.bid && e.item) {        // in Buffer from the desk: the Edit text flow, so Buffer and the desk agree
          merge(e.item.id, (await API.edit(e.item.id, e.p.id, ch, { text })).item);
        } else if (e.bid) {           // Buffer only: the Buffer queue's route
          await API.editBuffer(e.bid, { text });
        } else {                      // the desk's caption edit, as the week page saves it
          merge(e.item.id, (r => r.item || r)(await API.save(e.item.id, { posts: { [e.p.id]: { captions: { [ch]: text === (e.p.captions?.[ch] ?? "") ? null : text } } } })));
        }
      } catch (x) {
        Object.assign(ed, { busy: false, err: e.bid ? bufferErr(x, label) : `Couldn't save: ${errText(x)}` });
        if (e.item && ["in_buffer", "edit_conflict", "not_recorded", "not_scheduled", "already_sent"].includes(errCode(x))) await loadItem(e.item.id).catch(reloadFailed);
        return show(e);
      }
      if (e.q) e.q.text = text;
      if (e.item) e.item = MEM.items.get(e.item.id)?.item || e.item;
      Object.assign(e, { text, inBuffer: false });
      ed = null;
      toast(`${label} caption saved${e.bid ? " to Buffer" : ""}`);
      show(e);
      repaintCal();
    }
    function captionBox(e) {
      if (!editable(e)) return null;
      const built = e.p?.captions?.[e.ch] ?? "", lim = CH[e.ch]?.limit || 0;
      if (!ed || ed.e !== e) {
        const revert = e.item && !e.bid && e.text !== built;
        return h("div", { class: "rs-capedit" }, h("div", { class: "rd-acts" },
          h("button", { type: "button", class: "btn quiet", "data-act": "edit-caption", onclick: () => { ed = { e, orig: e.text }; show(e); dlg.querySelector(".rs-capedit textarea")?.focus(); } }, "Edit caption"),
          revert ? h("button", { type: "button", class: "plain rd-link", onclick: () => { ed = { e, orig: e.text }; saveCaption(e, built); } }, "Revert to the built text") : null));
      }
      const count = h("span", { class: "lbl" });
      const ta = h("textarea", { rows: 8, value: ed.text ?? e.text, "aria-label": `${entryLabel(e)} caption`, disabled: ed.busy,
        oninput: () => { ed.text = ta.value; paintCount(); },
        onkeydown: x => {
          if (x.key === "Escape") { x.preventDefault(); x.stopPropagation(); ed = null; show(e); dlg.querySelector('[data-act="edit-caption"]')?.focus(); }
          else if (x.key === "Enter" && (x.metaKey || x.ctrlKey)) { x.preventDefault(); saveCaption(e, ta.value); }
        } });
      const paintCount = () => { const n = lengthOn(e.ch, ta.value); count.textContent = lim ? `${fmt(n)} of ${fmt(lim)}` : plural(n, "character", "characters"); count.classList.toggle("rs-over", !!lim && n > lim); };
      paintCount();
      return h("div", { class: "rs-capedit editing" }, ta, count,
        ed.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), ed.err) : null,
        h("div", { class: "rd-acts" },
          h("button", { type: "button", class: "btn solid", disabled: ed.busy, onclick: () => saveCaption(e, ta.value) }, ed.busy ? "Saving" : e.bid ? "Save to Buffer" : "Save caption"),
          h("button", { type: "button", class: "btn quiet", disabled: ed.busy, onclick: () => { ed = null; show(e); } }, "Cancel")));
    }
    function show(e, focus) {
      cur = e;
      const label = entryLabel(e), menu = { mode: "menu" };
      const deskRef = e.item ? { id: e.item.id, post: e.p.id } : e.q?.desk ? { id: e.q.desk.item, post: e.q.desk.post } : null;
      const canChange = e.bid && (e.state === "scheduled" || e.state === "failed");
      const after = r => { if (r?.desk) MEM.items.delete(r.desk.item); if (e.item) MEM.items.delete(e.item.id); CAL.queue = null; };
      const by = e.rec?.by ? `${e.rec.by}, ${new Date(e.rec.at).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : null;
      const row = (k, v) => v ? [h("dt", {}, k), h("dd", {}, v)] : null;
      const link = linkOf(e);
      put(title, logo(e.ch), `${label}: ${e.title}`);
      put(tabs, g.entries.length > 1 ? g.entries.map(x => h("button", { type: "button", role: "tab", class: "chip", "aria-selected": String(x === e), "aria-label": `${entryLabel(x)}, ${MARK[x.state][1]}`, tabindex: x === e ? 0 : -1,
        onclick: () => x === cur || guard(() => show(x, true)) }, logo(x.ch), entryLabel(x), MARK[x.state][0] === "warn" ? h("span", { class: "rs-st bad" }, marker(x.state)) : null)) : null);
      put(body, h("div", { class: "rs-pvmock", role: g.entries.length > 1 ? "tabpanel" : null }, mockup(e, label), captionBox(e)), h("div", { class: "rs-pvside" },
        h("dl", { class: "rs-pvd" },
          row("Channel", e.q?.channel_name ? `${label}, ${e.q.channel_name}` : label),
          row("When", `${whenLabel(e.at)} Central`),
          row("Status", statusOf({ state: e.state })),
          e.inBuffer ? row("Caption", "Edited in Buffer") : null,
          row("Type", CTYPES[g.type]),
          row("Buffer post", e.bid || (e.gone?.buffer_id ? `${e.gone.buffer_id} (deleted from Buffer)` : "Not in Buffer")),
          e.gone ? row("Cancelled", e.gone.off ? "Switched off in the desk" : `${e.gone.by}, ${new Date(e.gone.at).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`) : null,
          e.error ? row("Buffer's error", h("span", { class: "rs-gfail" }, e.error)) : null,
          row("From", e.item ? `${e.item.title}, revision ${e.item.revision}` : e.q?.desk ? "The desk" : "Buffer only"),
          row("Scheduled by", by),
          row("Link", link ? (isHttps(link) ? h("a", { href: link, target: "_blank", rel: "noopener" }, link) : link) : null),
          row("Alt text", e.p?.alt)),
        h("div", { class: "rs-pvacts" },
          canChange ? bufferMenu(menu, {
            label, due: e.at, text: e.text,
            patch: async b => after(await API.editBuffer(e.bid, b)),
            remove: async () => { const r = await API.deleteBuffer(e.bid); after(r); return r.buffer === "not_found" ? `${label} wasn't in Buffer anymore` : `${label} post canceled`; },
            done: msg => { toast(msg); close(); if (onList()) paint(); },
          }) : null,
          e.item ? (() => { const box = h("div"), fill = () => put(box, postActs(g, false, close, fill)); fill(); return box; })() : null,
          deskRef ? h("button", { type: "button", class: "btn quiet", onclick: () => openDesk(deskRef.id, deskRef.post) }, "Open in desk") : null)));
      if (focus) tabs.querySelector("[aria-selected=true]")?.focus();
    }
    tabs.addEventListener("keydown", x => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[x.key];
      if (!d) return;
      x.preventDefault();
      const i = g.entries.indexOf(cur);
      guard(() => show(g.entries[(i + d + g.entries.length) % g.entries.length], true));
    });
    const dlg = h("dialog", { class: "moos-dlg rs-pv", "aria-labelledby": "rs-pvt", onclose: () => { dlg.remove(); el.querySelector(`[data-key="${CSS.escape(g.key)}"] .rs-open`)?.focus(); }, onclick: x => { if (x.target === dlg) close(); } },
      h("div", { class: "rs-pvhead" }, title, h("button", { type: "button", class: "btn quiet", onclick: close }, "Close")), askBox, tabs, body);
    // Escape asks first when a caption has unsaved changes (in the caption box itself it only stops editing)
    dlg.addEventListener("cancel", x => { if (dirty() || document.activeElement?.matches(".rs-capedit textarea")) { x.preventDefault(); if (!document.activeElement?.matches(".rs-capedit textarea")) close(); } });
    // keep Tab inside the panel
    dlg.addEventListener("keydown", x => {
      if (x.key !== "Tab") return;
      const f = [...dlg.querySelectorAll("button, a[href], textarea, input, select, video, [tabindex]:not([tabindex='-1'])")].filter(n => !n.disabled && n.getClientRects().length && n.tabIndex >= 0);
      if (!f.length) return;
      if (x.shiftKey && document.activeElement === f[0]) { x.preventDefault(); f.at(-1).focus(); }
      else if (!x.shiftKey && document.activeElement === f.at(-1)) { x.preventDefault(); f[0].focus(); }
    });
    show(cur);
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
        h("p", { class: "rb-top" }, logo(chKey(x)), h("strong", {}, label), x.channel_name ? h("span", { class: "lbl" }, x.channel_name) : null,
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
/* content types: a solid bar and a tint, from the MO Brand Family palettes */
.rs-t-essay { --tb: #C1593C; --tt: #C1593C; --tp: 14% } .rs-t-mf { --tb: #293038; --tt: #B5B08A; --tp: 34% } .rs-t-crc { --tb: #2D404F; --tt: #ED4E28; --tp: 12% }
.rs-t-dl { --tb: #9A6440; --tt: #9A6440; --tp: 16% } .rs-t-tfr { --tb: #A3312A; --tt: #A3312A; --tp: 13% } .rs-t-gilt { --tb: #C9A24A; --tt: #C9A24A; --tp: 24% }
.rs-t-awards { --tb: #9C7A2E; --tt: #9C7A2E; --tp: 18% } .rs-t-brand { --tb: #2D2927; --tt: #2D2927; --tp: 8% }
/* bars a deuteranope can't tell from a neighbor's (essay and awards, MF and CRC, DL and TFR) are doubled */
.rs-t-awards, .rs-t-crc, .rs-t-tfr { --bs: double }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) :is(.rs, .rs-pv) :is(.rs-t-essay) { --tb: #EE7D51 } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-mf { --tb: #9AA5B1; --tp: 26% } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-crc { --tb: #7E9BB3; --tp: 16% } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-dl { --tb: #C98A5F } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-tfr { --tb: #D9675F; --tp: 18% } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-awards { --tb: #B89448 } :root:not([data-theme="light"]) :is(.rs, .rs-pv) .rs-t-brand { --tb: var(--ink); --tt: var(--ink); --tp: 8% } }
:root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-essay { --tb: #EE7D51 } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-mf { --tb: #9AA5B1; --tp: 26% } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-crc { --tb: #7E9BB3; --tp: 16% } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-dl { --tb: #C98A5F } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-tfr { --tb: #D9675F; --tp: 18% } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-awards { --tb: #B89448 } :root[data-theme="dark"] :is(.rs, .rs-pv) .rs-t-brand { --tb: var(--ink); --tt: var(--ink); --tp: 8% }
.rs-cchip { display: grid; gap: 3px; min-width: 0; padding: 5px 6px 6px 7px; border: 0; border-left: 5px var(--bs, solid) var(--tb); border-radius: 4px; background: color-mix(in srgb, var(--tt) var(--tp), var(--card)); color: var(--ink); font: inherit; font-size: 12px; text-align: left; cursor: pointer }
.rs-cchip:hover { box-shadow: inset 0 0 0 1px var(--tb) } .rs-cchip:focus-visible { outline: 2px solid var(--ring); outline-offset: 1px }
.rs-cmeta2 { display: flex; justify-content: space-between; align-items: center; gap: 6px; color: var(--muted); font-variant-numeric: tabular-nums }
.rs-cname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px }
.rs-cchip .rs-stl { display: none }
.rs-cchip, .rs-arow { position: relative } .rs-open { position: absolute; inset: 0; z-index: 0; width: 100%; padding: 0; border: 0; border-radius: inherit; background: none; cursor: pointer }
.rs-open:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px } :is(.rs-cchip, .rs-arow) > :not(.rs-open) { position: relative; pointer-events: none } :is(.rs-cchip, .rs-arow) > .rs-pacts { z-index: 1; pointer-events: auto }
.rs-pacts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center } .rs-pacts .btn { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 8px 14px; font-weight: 400 } .rs-pacts .btn svg { width: 15px; height: 15px }
.rs-pacts .rs-yes[aria-pressed="true"] { background: var(--cat-8); border-color: var(--cat-8); color: #fff } .rs-pacts .rs-no[aria-pressed="true"] { background: var(--rs-bad); border-color: var(--rs-bad); color: #fff }
.rs-pacts.compact { gap: 4px } .rs-pacts.compact .btn { min-height: 28px; width: 30px; padding: 0; justify-content: center; border-color: var(--rule-strong); background: var(--card) } .rs-pacts.compact .btn.solid { color: var(--on-accent); background: var(--accent); border-color: var(--accent) }
.rs-arow > .rs-pacts { grid-column: 1 / -1; justify-content: flex-end }
.rs-bulk { margin: 0 }
.rs-capedit { display: grid; gap: 8px; max-width: 380px; margin-top: 12px } .rs-capedit textarea { width: 100%; min-height: 160px; font-size: 15px; line-height: 1.5 }
.rs-pvask:not(:empty) { padding: 12px 22px 0 } .rs-pvask .rd-confirm { margin: 0 } .rs-calconfirm { margin-top: 0 }
:is(.rs-cchip, .rs-arow).gone { opacity: .6; background: var(--card) } :is(.rs-cchip, .rs-arow).gone :is(.rs-cname, .rs-aname) { text-decoration: line-through }
.rs-ldot.m-cancel { background: var(--muted) } .rs-schip { gap: 6px } .rs-schip .rs-mark { color: var(--ink) } .rs-schip.bad .rs-mark { color: var(--rs-bad) }
.rs-schip[aria-pressed="true"] { background: var(--tint); border-color: var(--accent); color: var(--ink) } .rs-schip[aria-pressed="false"] { opacity: .6; text-decoration: line-through }
.chip[aria-pressed="true"] :is(.rs-logo.threads, .rs-logo.x, .rs-logo.linkedin) { fill: currentColor }
.rs-logo { flex: none; width: 16px; height: 16px; fill: currentColor }
.rs-logo.instagram { fill: #E4405F } .rs-logo.story { fill: #E4405F; stroke: #E4405F } .rs-logo.story path { stroke: none } .rs-logo.facebook { fill: #0866FF } .rs-logo.threads, .rs-logo.x { fill: var(--ink) }
.rs-logo.bluesky { fill: #1185FE } .rs-logo.linkedin { fill: #0A66C2 } .rs-logo.substack { fill: #FF6719 }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .rs-logo.linkedin { fill: var(--ink) } }
:root[data-theme="dark"] .rs-logo.linkedin { fill: var(--ink) }
.rs-logos { display: flex; flex-wrap: wrap; gap: 5px }
.rs-lg { position: relative; display: inline-flex } .rs-lg.dim { opacity: .28 }
.rs-ldot { position: absolute; right: -3px; bottom: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 1.5px var(--card) }
.rs-ldot.m-warn { background: var(--rs-bad) } .rs-ldot.m-ring { background: var(--card); border: 1.5px solid var(--ink) } .rs-ldot.m-check { background: var(--cat-8) } .rs-ldot.m-clock, .rs-ldot.m-sent { background: var(--muted) }
.rs, .rs-pv { --rs-bad: #B42318 }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) :is(.rs, .rs-pv) { --rs-bad: #F97066 } }
:root[data-theme="dark"] :is(.rs, .rs-pv) { --rs-bad: #F97066 }
.rs-mark { flex: none; width: 12px; height: 12px }
.rs-st { display: inline-flex; align-items: center; gap: 5px; color: var(--ink); font-size: 13px } .rs-st.bad { color: var(--rs-bad) }
.rs-key { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 24px }
.rs-types { display: flex; flex-wrap: wrap; gap: 6px } .rs-tchip { gap: 7px }
.rs-sw { width: 14px; height: 14px; border-left: 5px var(--bs, solid) var(--tb); border-radius: 3px; background: color-mix(in srgb, var(--tt) calc(var(--tp) * 2), var(--card)) }
.rs-keybox summary { display: flex; align-items: center; min-height: 44px; font-size: 15px; cursor: pointer } .rs-keybox .rs-key { padding-top: 6px }
.rb-top .rs-logo { align-self: center }
.rs-pvhead h2 { display: flex; align-items: center; gap: 10px } .rs-pvhead h2 .rs-logo { width: 22px; height: 22px }
.rs-pvtabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 14px 22px 0 } .rs-pvtabs:empty { display: none } .rs-pvtabs .chip { min-height: 40px } .rs-pvtabs .chip[aria-selected="true"] { color: var(--ink); border-color: var(--ink); box-shadow: inset 0 -2px 0 var(--ink) }
.rs-mk-who span { display: inline-flex; align-items: center; gap: 4px } .rs-mk-who .rs-logo { width: 14px; height: 14px }
.rs-agenda { display: grid; gap: 24px } .rs-aday { display: grid; gap: 10px } .rs-aday h3 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 19px }
.rs-todaytag { padding: 2px 8px; border-radius: 10px; background: var(--accent); color: var(--on-accent); font-size: 12px; font-weight: 600 }
.rs-arows { display: grid; gap: 8px }
.rs-arow { display: grid; grid-template-columns: 78px 56px minmax(0, 1fr) auto; gap: 14px; align-items: center; min-height: 72px; padding: 8px 16px 8px 14px; border: 1px solid var(--rule); border-left: 6px var(--bs, solid) var(--tb); border-radius: 8px; background: color-mix(in srgb, var(--tt) calc(var(--tp) * .6), var(--card)); color: var(--ink); font: inherit; text-align: left; cursor: pointer }
.rs-arow:hover { border-color: var(--rule-strong); border-left-color: var(--tb) } .rs-amain .rs-logos { margin-top: 3px } .rs-arow:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }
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
  .rs-pacts.compact { display: none } .rs-capedit { max-width: none } .rs-pacts .btn { min-height: 44px }
  .rs-cchip { padding: 4px 3px 4px 4px } .rs-ctime, .rs-cname { display: none } .rs-cchip .rs-logos { gap: 4px } .rs-pvtabs .chip { min-height: 44px }
  .rs-arow { grid-template-columns: 56px minmax(0, 1fr); grid-template-areas: "thumb main" "thumb state"; gap: 2px 12px; padding: 10px 12px }
  .rs-arow .rs-atime { display: none } .rs-atime2 { display: inline } .rs-athumb { grid-area: thumb } .rs-amain { grid-area: main } .rs-arow > .rs-st { grid-area: state }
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
