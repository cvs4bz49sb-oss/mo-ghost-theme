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
const ymdCentral = iso => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dayHead = ymd => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const shortDay = ymd => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const andList = parts => { const p = parts.filter(Boolean); return p.length > 1 ? `${p.slice(0, -1).join(", ")} and ${p.at(-1)}` : p[0] || ""; };
const errText = e => e?.message || "Something went wrong";
const isHttps = u => /^https:\/\/[^\s"'<>`]+$/i.test(String(u || ""));
const indent = s => String(s).split("\n").map(l => `    ${l}`).join("\n");

const postsOf = item => [...(item.data?.posts || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)));
const edOf = (item, p) => item.edits?.posts?.[p.id] || {};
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
const ahead = p => Date.parse(p.at) > Date.now();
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
const toSchedule = item => postsOf(item).filter(p => edOf(item, p).status === "approved" && ahead(p))
  .map(p => ({ p, chs: channelsOf(item, p).filter(ch => !scheduledOf(item, p)[ch]) })).filter(x => x.chs.length);

// What survives the view being rebuilt. Memory only.
const MEM = { screen: { kind: "list" }, list: null, listErr: null, items: new Map(), art: new Map(), artFor: null, results: new Map() };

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
  const week = item.data?.week || item.recorded, folder = `communications/social/weekly-${week}`;
  const posts = postsOf(item), weekNote = String(item.edits?.notes || "").trim();
  const label = p => `${p.day} at ${p.time}, ${p.kind}: ${p.title} (${p.id})`;
  const out = [
    `Revise the social posts for the ${String(item.title).replace(/^Week/, "week")} in ${folder}/. Change only what the notes below ask for and keep everything else as it is.`,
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

// ---------------------------------------------------------------- the view
function view() {
  const el = h("div", { class: "view rd rs" });
  let alive = true, rec = null, chain = Promise.resolve();
  const W = { tabs: {}, art: {}, confirm: null, sending: false, approveAll: false, copied: false, unsched: null, removing: false, boxes: {}, cards: {} };
  // a focused field saves on blur; blur it before the page under it is replaced
  const flush = () => { const a = document.activeElement; if (a && el.contains(a) && a.matches("textarea")) a.blur(); };
  const go = screen => { flush(); MEM.screen = screen; Object.assign(W, { tabs: {}, art: {}, confirm: null, sending: false, approveAll: false, copied: false, unsched: null, removing: false }); paint(); scrollTo(0, 0); };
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
  function paintList() {
    if (!MEM.list) {
      if (MEM.listErr) return put(el, head("Social"), failCard("Couldn't load the weeks", MEM.listErr, () => { MEM.listErr = null; paint(); }));
      loadList().then(() => alive && MEM.screen.kind === "list" && paint());
      return put(el, head("Social"), h("div", { class: "skel", style: "height: 64px" }), h("div", { class: "skel" }));
    }
    const rows = [...MEM.list].sort((a, b) => String(b.recorded).localeCompare(String(a.recorded)) || b.revision - a.revision);
    put(el, head("Social"), rows.length ? h("div", { class: "rd-rows rise" }, rows.map(row)) : h("div", { class: "card empty rise" }, h("h2", {}, "No weeks to review"),
      h("p", { class: "lbl" }, "Each week's posts land here after the weekly build. A week brings its artwork and its captions for every channel.")));
  }
  function row(x) {
    const st = STATUS[x.status] || [x.status, "var(--muted)"], mon = x.recorded;
    const range = /^\d{4}-\d{2}-\d{2}$/.test(mon || "") ? `${shortDay(mon)} to ${shortDay(addDays(mon, 6))}` : "";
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
    const b = W.boxes = { head: h("div", { class: "rs-head" }), note: h("div", { class: "card rise" }), prompt: h("div", { class: "card rd-prompt rise", id: "rs-prompt" }) };
    W.cards = {};
    put(el, back, b.head, b.note, h("div", { class: "rs-days" }, days()), b.prompt);
    paintHead(); paintNote(); paintPrompt();
  }
  // panels too: after Buffer changes, which locks or frees captions (never after a plain save, which would take the focus)
  const refreshBits = panels => { paintHead(); paintPrompt(); for (const p of postsOf(rec.item)) { const c = W.cards[p.id]; if (c) { c.paintActs(); c.paintTabs(); if (panels) c.paintPanel(); else c.paintMeta(); } } };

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
    const passed = postsOf(item).filter(p => edOf(item, p).status === "approved" && !ahead(p) && stateOf(item, p) !== "scheduled").length;
    const changes = postsOf(item).filter(p => edOf(item, p).status === "changes").length, waiting = postsOf(item).filter(p => !edOf(item, p).status).length;
    return h("div", { class: "rd-confirm rs-sched" },
      h("p", {}, `Schedule ${plural(c.list.length, "post", "posts")} on Buffer? That is ${plural(total, "Buffer post", "Buffer posts")} in all. Times are Central.`),
      h("ul", { class: "rs-slist" }, c.list.map(({ p, chs }) => h("li", {}, h("span", { class: "rs-when" }, `${p.day} at ${p.time}`), h("strong", {}, p.title), h("span", { class: "lbl" }, chs.map(chLabel).join(", "))))),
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
  function days() {
    const item = rec.item, mon = item.data?.week || item.recorded, posts = postsOf(item);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i)).map(day => {
      const list = posts.filter(p => ymdCentral(p.at) === day);
      return h("section", { class: "rs-day" }, h("h2", {}, dayHead(day)), list.length ? list.map(postCard) : h("p", { class: "lbl" }, "No posts"));
    });
  }
  function postCard(p) {
    const item = () => rec.item, id = rec.item.id;
    const card = h("article", { class: "card rs-post rise" });
    const tabsBox = h("div", { class: "rs-ctabs", role: "tablist", "aria-label": "Captions" }), panel = h("div", { class: "rs-cpanel" }), meta = h("div", { class: "rs-cmeta" });
    const acts = h("div", { class: "rs-acts" });
    const tab = () => W.tabs[p.id] ||= captionsIn(p)[0];
    const savedNote = () => String(edOf(item(), p).note || "");

    function paintTabs() {
      const cur = tab(), on = channelsOf(item(), p);
      put(tabsBox, captionsIn(p).map(ch => h("button", { type: "button", role: "tab", class: `chip${on.includes(ch) ? "" : " off"}`, "aria-selected": String(ch === cur), "aria-pressed": String(ch === cur), title: on.includes(ch) ? null : "Off for this post",
        onclick: () => { if (ch === tab()) return; flush(); W.tabs[p.id] = ch; paintTabs(); paintPanel(); } }, chLabel(ch), isEdited(item(), p, ch) ? h("span", { class: "rs-dot", "aria-label": "edited" }) : null)));
    }
    function paintMeta() {
      const ch = tab(), ta = panel.querySelector("textarea"), text = ta ? ta.value : captionOf(item(), p, ch), lim = CH[ch]?.limit || 0, len = lengthOn(ch, text);
      const edited = ta ? text !== (p.captions?.[ch] ?? "") : isEdited(item(), p, ch);
      put(meta,
        h("span", { class: lim && len > lim ? "rs-over" : null }, lim ? `${fmt(len)} of ${fmt(lim)}` : plural(len, "character", "characters")),
        ch === "x" ? h("span", {}, "Links count as 23") : null,
        edited ? h("span", { class: "rs-edited" }, "Edited") : null,
        edited ? h("button", { type: "button", class: "plain rd-link", onclick: () => revert(ch) }, "Revert") : null,
        onBuffer(item(), p, ch) ? h("span", { class: "rs-warnline" }, "Already on Buffer. Remove it from Buffer below to change it.") : null,
        claimed(item(), p, ch) ? h("span", { class: "rs-warnline" }, "Buffer's answer wasn't recorded. Check Buffer and clear it below to change it.") : null);
    }
    function paintPanel() {
      const ch = tab(), on = channelsOf(item(), p).includes(ch), text = captionOf(item(), p, ch), held = !!scheduledOf(item(), p)[ch];
      const ta = h("textarea", { rows: Math.min(14, Math.max(3, Math.ceil(text.length / 70) + (text.match(/\n/g) || []).length)), value: text, readonly: held, "aria-label": `${chLabel(ch)} caption`, oninput: paintMeta });
      ta.addEventListener("blur", () => {
        if (ta.value === captionOf(item(), p, ch)) return;
        save({ posts: { [p.id]: { captions: { [ch]: ta.value === (p.captions?.[ch] ?? "") ? null : ta.value } } } }, `${chLabel(ch)} caption saved`);
      });
      const box = h("input", { type: "checkbox", checked: on, disabled: held, onchange: e => setChannel(ch, e.target.checked) });
      const extra = ch === "linkedin" && p.media?.linkedin_pdf?.length ? h("p", { class: "lbl rs-small" }, `LinkedIn gets the slides as a document (${p.media.linkedin_pdf[0]}).`) : null;
      put(panel, h("label", { class: "rd-check" }, box, `Post to ${chLabel(ch)}`), extra, ta, meta);
      paintMeta();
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
    function paintActs() {
      const e = edOf(item(), p), st = stateOf(item(), p), sch = scheduledOf(item(), p), errs = MEM.results.get(id) || {};
      card.classList.toggle("approved", e.status === "approved"); card.classList.toggle("changes", e.status === "changes");
      const set = v => save({ posts: { [p.id]: { status: e.status === v ? null : v } } });
      const remove = ch => h("button", { type: "button", class: "plain rd-link", disabled: W.removing, onclick: () => { W.unsched = { post: p.id, ch }; paintActs(); } }, sch[ch].buffer_id ? "Remove from Buffer" : "Clear");
      const chips = [...CH_ORDER.filter(ch => sch[ch]?.buffer_id).map(ch => h("span", { class: "rs-chip ok", title: `Due ${new Date(sch[ch].due_at).toLocaleString("en-US", { timeZone: TZ })} Central` }, `${chLabel(ch)} scheduled`, Date.parse(sch[ch].due_at) > Date.now() ? remove(ch) : null)),
        ...CH_ORDER.filter(ch => sch[ch] && !sch[ch].buffer_id).map(ch => h("span", { class: "rs-chip held" }, `${chLabel(ch)}: check Buffer`, remove(ch))),
        ...CH_ORDER.filter(ch => !sch[ch] && errs[`${p.id}/${ch}`]).map(ch => h("span", { class: "rs-chip bad" }, `${chLabel(ch)}: ${errs[`${p.id}/${ch}`]}`))];
      const u = W.unsched?.post === p.id && sch[W.unsched.ch] ? W.unsched.ch : null;
      const ask = u ? h("div", { class: "rd-confirm rs-unsched" },
        h("p", {}, sch[u].buffer_id ? `Remove the ${chLabel(u)} post from Buffer? It won't go out.` : `Clear the ${chLabel(u)} claim? The desk won't touch Buffer. Check Buffer first and delete the post there if it's there.`),
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", disabled: W.removing, onclick: () => unschedule(u) }, W.removing ? "Removing" : sch[u].buffer_id ? "Yes, remove it" : "Yes, clear it"),
          h("button", { type: "button", class: "btn quiet", disabled: W.removing, onclick: () => { W.unsched = null; paintActs(); } }, "Cancel"))) : null;
      put(acts,
        h("button", { type: "button", class: "btn rs-yes", "aria-pressed": String(e.status === "approved"), onclick: () => set("approved") }, icon("rd-check"), "Approve"),
        h("button", { type: "button", class: "btn rs-no", "aria-pressed": String(e.status === "changes"), onclick: () => set("changes") }, "Needs changes"),
        h("span", { class: "rs-state", style: `--c: ${STATE[st][1]}` }, STATE[st][0]),
        chips.length ? h("span", { class: "rs-chips" }, chips) : null,
        e.status !== "approved" && Object.keys(sch).length ? h("p", { class: "rs-warnline rs-still" }, "Some channels are already on Buffer and will still post. Remove them from Buffer below if they should not go out.") : null,
        ask);
    }
    async function unschedule(ch) {
      W.removing = true; paintActs();
      const claim = claimed(item(), p, ch);
      try {
        const r = await API.unschedule(id, p.id, ch);
        merge(id, r.item);
        toast(claim ? `${chLabel(ch)} cleared` : r.buffer === "not_found" ? `${chLabel(ch)} wasn't in Buffer anymore. It's cleared here.` : `${chLabel(ch)} removed from Buffer`);
      } catch (e) {
        const code = errCode(e), detail = typeof e?.data?.detail === "string" ? e.data.detail : "";
        toast(code === "already_sent" ? `The ${chLabel(ch)} post's time has passed. Delete it in Buffer itself.`
          : code === "not_scheduled" ? `${chLabel(ch)} isn't scheduled anymore.`
          : code === "buffer_refused" ? `Buffer didn't remove it${detail ? `: ${detail}` : "."}`
          : code === "buffer_unclear" ? "Buffer's answer couldn't be read. Check Buffer before trying again."
          : code === "claim_recent" ? `This was claimed less than 15 minutes ago and may still be sending. Try again ${clearAfter(e)}.`
          : `Couldn't remove it: ${errText(e)}`);
        if (code === "not_scheduled") await loadItem(id).catch(reloadFailed);
      }
      W.removing = false; W.unsched = null;
      if (!still(id)) return;
      rec = MEM.items.get(id);
      refreshBits(true);
    }
    const noteTa = h("textarea", { rows: 2, maxlength: 4000, value: savedNote(), id: `rs-note-${p.id}`, placeholder: "What should change in this post?" });
    noteTa.addEventListener("blur", () => { if (noteTa.value !== savedNote()) save({ posts: { [p.id]: { note: noteTa.value } } }, "Note saved"); });
    W.cards[p.id] = { paintActs, paintTabs, paintMeta, paintPanel };
    put(card, h("div", { class: "rs-pgrid" },
      art(p),
      h("div", { class: "rs-body" },
        h("p", { class: "rs-kind" }, h("span", { class: "rd-show", style: `--c: ${KIND_COLOR[p.kind] || "var(--muted)"}` }, p.kind), h("span", { class: "lbl" }, `${p.day} at ${p.time} Central`), ahead(p) ? null : h("span", { class: "rs-past" }, "This time has passed")),
        h("h3", {}, p.title),
        p.link ? h("p", { class: "rs-small" }, isHttps(p.link) ? h("a", { href: p.link, target: "_blank", rel: "noopener" }, p.link) : p.link) : null,
        p.notes ? h("div", { class: "rs-gen" }, h("p", { class: "lbl" }, "From the build"), h("p", {}, p.notes)) : null,
        h("div", { class: "rs-caps" }, tabsBox, panel),
        h("div", { class: "rs-note" }, h("label", { class: "lbl", for: `rs-note-${p.id}` }, "Note for the master prompt"), noteTa))),
      acts);
    paintTabs(); paintPanel(); paintActs();
    return card;
  }

  // The artwork, never cropped: the feed image or the carousel as a strip, with Story, Wide and the Reel beside it
  function art(p) {
    const m = p.media || {}, id = rec.item.id;
    const kinds = [["feed", m.feed?.length > 1 ? `Carousel (${m.feed.length})` : "Feed"], ["story", "Story"], ["wide", "Wide"], ["reel", "Reel"]].filter(([k]) => m[k]?.length);
    const box = h("div", { class: "rs-art" }), frame = h("div", { class: "rs-frame" });
    const img = name => {
      const el = h("img", { alt: p.alt || "", decoding: "async" });
      artUrl(id, name).then(u => { el.src = u; }).catch(e => el.replaceWith(h("p", { class: "rs-artfail" }, `Couldn't load ${name}: ${errText(e)} `, h("button", { type: "button", class: "plain rd-link", onclick: show }, "Try again"))));
      return el;
    };
    function show() {
      const k = W.art[p.id] || "feed", names = m[k] || [];
      if (k === "reel") {
        const v = h("video", { controls: true, playsinline: true, preload: "metadata", "aria-label": `${p.title} Reel` });
        if (m.reel_cover?.[0]) artUrl(id, m.reel_cover[0]).then(u => { v.poster = u; }).catch(() => {});
        artUrl(id, names[0]).then(u => { v.src = u; }).catch(e => v.replaceWith(h("p", { class: "rs-artfail" }, `Couldn't load the Reel: ${errText(e)}`)));
        return put(frame, v);
      }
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
      h("button", { type: "button", class: "chip", "aria-pressed": String((W.art[p.id] || "feed") === k), onclick: e => { W.art[p.id] = k; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); show(); } }, label))) : null;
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
  return { el, update() {}, leave() { flush(); alive = false; offT?.(); } };
}

document.head.append(h("style", { id: "rs-style" }, `
.rs .rd-htitle h1 { margin-bottom: 4px }
.rs-counts { display: flex; flex-wrap: wrap; gap: 6px 20px; margin: 4px 0 0 }
.rs-count, .rs-state { display: inline-flex; align-items: center; gap: 7px; font-size: 15px } .rs-count::before, .rs-state::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c) }
.rs-head { display: grid; gap: 16px }
.rs-pending { padding: 14px 18px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card) } .rs-pending .lbl { margin: 0 0 6px; font-size: 14px }
.rs-pending ul { margin: 0; padding-left: 20px; display: grid; gap: 4px; font-size: 15px }
.rs-label { display: grid; gap: 4px; margin-bottom: 12px } .rs-label h2 { margin: 0 }
.rs-days { display: grid; gap: 36px }
.rs-day { display: grid; gap: 16px } .rs-day > h2 { margin: 0; font-size: 22px } .rs-day > .lbl { margin: 0 }
.rd .rs-post { container-type: inline-size; display: grid; gap: 20px; padding: 24px }
.rs-post.approved { box-shadow: inset 3px 0 0 var(--cat-8) } .rs-post.changes { box-shadow: inset 3px 0 0 var(--alert) }
.rs-pgrid { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 28px; align-items: start }
@container (max-width: 640px) { .rs-pgrid { grid-template-columns: minmax(0, 1fr) } .rs-art { max-width: 420px } }
.rs-art { display: grid; gap: 10px; min-width: 0 }
.rs-frame { display: grid; place-items: center; min-height: 160px; padding: 8px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field) }
.rs-frame img, .rs-frame video { display: block; max-width: 100%; height: auto; max-height: 560px; object-fit: contain }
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
@media (max-width: 760px) { .rs-slist li { grid-template-columns: minmax(0, 1fr) } .rs-slist li > * { grid-column: 1 } .rd .rs-post { padding: 18px } }
`));

// ---------------------------------------------------------------- the rail: after Podcasts, once review-desk.js has made the group
(function boot() {
  if (!M.tools?.register || !M.ICONS["group-review"]) return void setTimeout(boot, 60);
  M.addView("review-social", "Social", view, { group: "review", icon: M.ICONS["review-social"] });
})();
