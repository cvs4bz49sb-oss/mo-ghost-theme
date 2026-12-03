// MOOS: the Review Desk (Ian, 2026-12-03). Its own group in the rail; each sub-tool is a view in it. The first is
// Podcasts: an edited episode from the nightly edit task, with its audio, edit notes, issues, title ideas, draft show
// notes and transcript. The team listens, drops timestamped marks, corrects the transcript, copies one prompt that
// asks Claude for the fixes, and schedules the episode on Buzzsprout. Contract: website/moos/REVIEW-DESK.md.
// Data: mo-admin /review/* (admin/lib/review-desk.js in mo-workers), through the Tools bridge only. The audio comes
// down once per episode as a Blob (M.tools.media) and lives in this page's memory. Nothing is kept in the shared
// store. Text in an episode (notes, transcript, show notes) is drawn as text nodes; links open only when https.
// Later sub-tools: M.addView(id, label, factory, { group: "review", icon }).
const M = window.MOOS;
const { h, put, icon, toast, fmt } = M;
const T = () => M.tools;

Object.assign(M.ICONS, {
  "group-review": '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H13l-4 4v-4H5.5A1.5 1.5 0 0 1 4 14.5z"/><path d="M8.5 10l2 2 4-4"/>',
  "review-podcasts": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  "rd-play": '<path d="M8 5l11 7-11 7z"/>',
  "rd-pause": '<path d="M8 5v14M16 5v14"/>',
  "rd-back": '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  "rd-fwd": '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/>',
  "rd-mark": '<path d="M6 3.5h12v17l-6-4.2-6 4.2z"/>',
  "rd-flag": '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  "rd-edit": '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  "rd-copy": '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  "rd-check": '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 5-5.3"/>',
  "rd-alert": '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  "rd-out": '<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>',
  "rd-follow": '<path d="M12 5v14M6 13l6 6 6-6"/>',
});

const SHOWS = {
  "mere-fidelity": { name: "Mere Fidelity", color: "var(--cat-1)" },
  "christians-reading-classics": { name: "Christians Reading Classics", color: "var(--cat-5)" },
  "daily-liturgy": { name: "The Daily Liturgy", color: "var(--cat-6)" },
};
const showName = s => SHOWS[s]?.name || s || "Podcast";
const STATUS = {
  new: ["Ready for review", "var(--accent)"], changes: ["Changes requested", "var(--c-lifetime)"], approved: ["Approved", "var(--cat-8)"],
  scheduled: ["Scheduled", "var(--cat-5)"], published: ["Published", "var(--c-board)"], superseded: ["Replaced by a newer edit", "var(--c-subscriber)"],
};
const SETTABLE = ["new", "changes", "approved"];
// Buzzsprout publishes on its own; a scheduled episode whose time has passed reads as published
const statusOf = x => x.status === "scheduled" && Date.parse(x.buzzsprout?.publish_at) <= Date.now() ? "published" : x.status;
const TZ = "America/Chicago";
const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
const REFRESH_MS = 30000;

// What survives the view being rebuilt: the screen, the data, the downloaded audio. Memory only.
const MEM = { screen: { kind: "list" }, filter: "waiting", list: null, listAt: 0, listErr: null, items: new Map(), audio: new Map(), pos: new Map(), shows: new Map() };

// ---------------------------------------------------------------- words, times, sizes
const pad2 = n => String(n).padStart(2, "0");
function clock(t) {
  t = Math.max(0, Math.floor(Number(t) || 0));
  const hh = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60;
  return hh ? `${hh}:${pad2(mm)}:${pad2(ss)}` : `${mm}:${pad2(ss)}`;
}
function parseClock(s) {
  const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/.exec(String(s || "").trim());
  return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + (m[4] ? +`0.${m[4]}` : 0) : null;
}
const length = s => { s = Math.round(Number(s) || 0); const hh = Math.floor(s / 3600), mm = Math.round(s % 3600 / 60); return hh ? `${hh} hr ${mm} min` : `${mm} min`; };
const mb = b => b ? `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0)} MB` : "";
const dayOf = d => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d || "")) return ""; const [y, m, n] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, n, 12)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); };
const when = ms => { const d = new Date(ms); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const fullWhen = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ }) + " Central"; };
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const andList = parts => { const p = parts.filter(Boolean); return p.length > 1 ? `${p.slice(0, -1).join(", ")} and ${p.at(-1)}` : p[0] || ""; };
const errText = e => e?.message || "Something went wrong";
const firstName = s => String(s || "").split(/[\s@]/)[0] || "Someone";
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// A transcript turn reads as paragraphs. Breaks the transcript or a correction already has (a blank line) are kept.
// A long turn without them is split at sentence ends: a new paragraph once one runs past about 110 words, or past
// about 55 when the next sentence turns the thought ("So", "But", "Now"), never inside a quotation and never leaving
// a short tail.
const flat = s => String(s || "").replace(/\s+/g, " ").trim();
const ABBR = new RegExp("(?:^|\\s)(?:" + ["Mr", "Mrs", "Ms", "Dr", "St", "Jr", "Sr", "Fr", "Rev", "Prof", "vs", "cf", "etc", "e\\.g", "i\\.e", "U\\.S", "ch", "vv?", "no", "vol", "pp?"].join("|") + ")\\.$", "i");
const TURNS_TO = new RegExp("^[\"“‘(]?(?:" + ["So", "But", "Now", "And so", "And then", "Well", "Okay", "OK", "Anyway", "I mean", "I think", "Actually", "Also", "Then", "Again", "Still", "Of course", "In fact", "At the same time", "On the other hand", "The other thing", "One thing", "Another", "First", "Second", "Third", "Finally", "Part of", "What", "Which is why", "That's why", "Here's", "Think about", "Take"].join("|") + ")\\b");
const LEAD_IN = 5; // seconds of run-up before a Listen to cut, so the join is heard in context
const wordsIn = s => s ? s.split(" ").length : 0;
const count = (s, c) => s.split(c).length - 1;
const inQuote = s => count(s, '"') % 2 === 1 || count(s, "“") > count(s, "”");
function sentences(text) {
  const parts = text.split(/(?<=[.!?…]["”’)\]]*)\s+(?=["“‘(\[]?[A-Z0-9])/), out = [];
  for (const x of parts) out.length && ABBR.test(out[out.length - 1]) ? out[out.length - 1] += ` ${x}` : out.push(x);
  return out;
}
function paras(text) {
  const given = String(text || "").split(/\n\s*\n/).map(flat).filter(Boolean);
  if (given.length !== 1) return given;
  const all = given[0];
  if (wordsIn(all) < 90) return [all];
  const sents = sentences(all), out = [];
  let cur = [], n = 0, left = wordsIn(all);
  for (const x of sents) {
    const w = wordsIn(x);
    if (cur.length && left >= 30 && !inQuote(cur.join(" ")) && (n >= 110 || (n >= 55 && TURNS_TO.test(x)))) { out.push(cur.join(" ")); cur = []; n = 0; }
    cur.push(x); n += w; left -= w;
  }
  if (cur.length) out.push(cur.join(" "));
  return out;
}
const isHttps = u => /^https:\/\/[^\s"'<>`]+$/i.test(String(u || ""));
const store = { get(k) { try { return localStorage.getItem("rd:" + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("rd:" + k, v); } catch { /* private window */ } } };

// A day and a time in Central time as an ISO string with Central's offset on that day
function centralIso(date, time) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" }).formatToParts(new Date(`${date}T12:00:00Z`)).find(p => p.type === "timeZoneName")?.value || "GMT-06:00";
  const off = name.replace("GMT", "").trim() || "+00:00";
  return `${date}T${time}:00${off}`;
}
const centralToday = (plus = 0) => { const d = new Date(Date.now() + plus * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); };

// ---------------------------------------------------------------- Markdown: one parser, two renderers (the page, and Buzzsprout's HTML)
const INL = new RegExp([
  "(`[^`\\n]+`)",  // code
  "\\[([^\\]\\n]+)\\]\\((https?://[^\\s)]+)\\)",  // a link
  "\\*\\*([^*\\n]+)\\*\\*",  // bold
  "(?<![\\w*])\\*([^*\\n]+)\\*(?![\\w*])",  // emphasis, shown as plain text (no italics, D25)
  "(?<![\\w_])_([^_\\n]+)_(?!\\w)",
  // a time: not part of a longer number, not a Bible reference (John 3:16), not a clock time (10:30 PM)
  "(?<![\\d:.\\w])(?<![A-Z][a-z]+\\s)((?:\\d{1,2}:)?\\d{1,2}:[0-5]\\d)(?:\\.\\d{1,3})?(?!\\d|:\\d|\\s?[AaPp]\\.?[Mm]\\b)",
].join("|"), "g");
function inlineTokens(text) {
  const out = []; let last = 0;
  for (const m of String(text).matchAll(INL)) {
    if (m.index > last) out.push({ t: "text", v: text.slice(last, m.index) });
    if (m[1]) out.push({ t: "code", v: m[1].slice(1, -1) });
    else if (m[2]) out.push({ t: "link", v: m[2], href: m[3] });
    else if (m[4]) out.push({ t: "b", kids: inlineTokens(m[4]) });
    else if (m[5] || m[6]) out.push({ t: "i", kids: inlineTokens(m[5] || m[6]) });
    else if (m[7]) out.push({ t: "time", v: m[0], s: parseClock(m[7]) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}
function mdParse(src) {
  const lines = String(src || "").replace(/\r\n?/g, "\n").split("\n"), blocks = [];
  let para = [];
  const flush = () => { if (para.length) blocks.push({ t: "p", v: para.join(" ") }); para = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], trim = line.trim();
    if (!trim) { flush(); continue; }
    if (/^```/.test(trim)) {
      flush(); const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i].trim()); i++) code.push(lines[i]);
      blocks.push({ t: "pre", v: code.join("\n") }); continue;
    }
    let m;
    if ((m = /^(#{1,6})\s+(.*)$/.exec(trim))) { flush(); blocks.push({ t: "h", level: m[1].length, v: m[2].replace(/\s+#+$/, "") }); continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trim)) { flush(); blocks.push({ t: "hr" }); continue; }
    if (/^\|.*\|$/.test(trim) && /^\|?\s*:?-{2,}/.test((lines[i + 1] || "").trim())) {
      flush();
      const row = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const head = row(line), rows = [];
      for (i += 2; i < lines.length && /^\|.*\|$/.test(lines[i].trim()); i++) rows.push(row(lines[i]));
      i--; blocks.push({ t: "table", head, rows }); continue;
    }
    if ((m = /^([-*+]|\d+[.)])\s+(.*)$/.exec(trim))) {
      flush();
      const ordered = /\d/.test(m[1]), items = [];
      for (; i < lines.length; i++) {
        const l = lines[i], mm = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(l);
        if (mm) items.push({ v: mm[2], deep: /^\s{2,}/.test(l) });
        else if (l.trim() && /^\s{2,}/.test(l) && items.length) items[items.length - 1].v += " " + l.trim();
        else break;
      }
      i--; blocks.push({ t: ordered ? "ol" : "ul", items }); continue;
    }
    if (/^>\s?/.test(trim)) {
      flush(); const q = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) q.push(lines[i].trim().replace(/^>\s?/, ""));
      i--; blocks.push({ t: "quote", v: q.join(" ") }); continue;
    }
    para.push(trim);
  }
  flush();
  return blocks;
}
// The page: text nodes only. A time inside the episode's length becomes a button that plays from there.
function mdNodes(src, { seek, max = Infinity } = {}) {
  const inl = toks => toks.map(k => {
    if (k.t === "text") return k.v;
    if (k.t === "code") return h("code", {}, k.v);
    if (k.t === "link") return isHttps(k.href) ? h("a", { href: k.href, target: "_blank", rel: "noopener" }, k.v) : k.v;
    if (k.t === "b") return h("strong", {}, inl(k.kids));
    if (k.t === "i") return inl(k.kids);
    if (k.t === "time") return seek && k.s != null && k.s <= max ? h("button", { type: "button", class: "rd-ts", title: `Play from ${k.v}`, onclick: () => seek(k.s, true) }, k.v) : k.v;
    return "";
  });
  return mdParse(src).map(b => {
    if (b.t === "p") return h("p", {}, inl(inlineTokens(b.v)));
    if (b.t === "h") return h(b.level <= 2 ? "h3" : "h4", {}, inl(inlineTokens(b.v)));
    if (b.t === "hr") return h("hr");
    if (b.t === "pre") return h("pre", {}, b.v);
    if (b.t === "quote") return h("blockquote", {}, inl(inlineTokens(b.v)));
    if (b.t === "table") return h("div", { class: "rd-tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, b.head.map(c => h("th", {}, inl(inlineTokens(c)))))), h("tbody", {}, b.rows.map(r => h("tr", {}, r.map(c => h("td", {}, inl(inlineTokens(c)))))))));
    return h(b.t, {}, b.items.map(it => h("li", { class: it.deep ? "deep" : null }, inl(inlineTokens(it.v)))));
  });
}
// Buzzsprout's description: plain HTML, escaped, https links only, times as text
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function mdHtml(src) {
  const inl = toks => toks.map(k => k.t === "b" ? `<strong>${inl(k.kids)}</strong>` : k.t === "i" ? inl(k.kids)
    : k.t === "link" ? (isHttps(k.href) ? `<a href="${esc(k.href)}">${esc(k.v)}</a>` : esc(`${k.v} (${k.href})`)) : esc(k.v)).join("");
  return mdParse(src).map(b => {
    if (b.t === "p" || b.t === "quote") return `<p>${inl(inlineTokens(b.v))}</p>`;
    if (b.t === "h") return `<p><strong>${inl(inlineTokens(b.v))}</strong></p>`;
    if (b.t === "pre") return `<p>${esc(b.v).replace(/\n/g, "<br>")}</p>`;
    if (b.t === "table") return b.rows.map(r => `<p>${r.map(c => inl(inlineTokens(c))).join(" | ")}</p>`).join("");
    if (b.t === "ul" || b.t === "ol") return `<${b.t}>${b.items.map(it => `<li>${inl(inlineTokens(it.v))}</li>`).join("")}</${b.t}>`;
    return "";
  }).join("");
}

// ---------------------------------------------------------------- the data
const api = (path, opts) => T().api(path, opts);
async function loadList() {
  try { MEM.list = (await api("/review/items?kind=podcast"))?.items || []; MEM.listAt = Date.now(); MEM.listErr = null; }
  catch (e) { MEM.listErr = errText(e); }
  M.refresh?.();
}
async function loadItem(id) {
  const d = await api(`/review/items/${encodeURIComponent(id)}`);
  const rec = { item: d.item, marks: d.marks || [], revisions: d.revisions || [], at: Date.now() };
  MEM.items.set(id, rec);
  return rec;
}
const merge = (id, item) => { const r = MEM.items.get(id); if (r && item) r.item = { ...r.item, ...item, data: item.data ?? r.item.data }; if (MEM.list && item) { const i = MEM.list.findIndex(x => x.id === id); if (i >= 0) MEM.list[i] = { ...MEM.list[i], ...item }; } };
// The episode's audio as a URL for <audio>. Kept for the two most recent episodes; older ones are let go.
function audioFor(item) {
  const have = MEM.audio.get(item.id);
  if (have) return have.job;
  const job = T().media(`/review/items/${encodeURIComponent(item.id)}/audio?v=listen`).then(blob => ({ blob, url: URL.createObjectURL(blob) }));
  MEM.audio.set(item.id, { job });
  job.catch(() => MEM.audio.delete(item.id));
  for (const [k, v] of [...MEM.audio].slice(0, -2)) { v.job.then(a => URL.revokeObjectURL(a.url)).catch(() => {}); MEM.audio.delete(k); }
  return job;
}
const turnsOf = rec => (rec.item.data?.transcript || []).map((t, i) => ({ ...t, i, orig: t.text, text: rec.item.edits?.transcript?.[i] ?? t.text, fixed: rec.item.edits?.transcript?.[i] != null }));
const titleOf = item => item.edits?.chosen_title || item.title;
const openMarks = rec => rec.marks.filter(m => !m.resolved).sort((a, b) => a.t - b.t);
// Each issue the edit reported can be dismissed or added to the prompt with a comment (edits.issues, keyed by its number)
const issuesOf = rec => (rec.item.data?.issues || []).map((text, i) => ({ text, i, ...(rec.item.edits?.issues?.[i] || {}) }));
const promptIssues = rec => issuesOf(rec).filter(x => x.state === "prompt");

// ---------------------------------------------------------------- the prompt
function buildPrompt(rec) {
  const { item } = rec, d = item.data || {}, f = d.files || {}, marks = openMarks(rec), fixes = turnsOf(rec).filter(t => t.fixed), issues = promptIssues(rec);
  const out = [
    "Revise the edit of this podcast episode. Change only what the notes below ask for and leave the rest of the edit as it is.",
    "",
    `Show: ${showName(item.show)}`,
    `Episode: ${item.title} (recorded ${dayOf(item.recorded) || item.recorded || "date not given"}; revision ${item.revision})`,
  ];
  if (f.mp3) out.push(`Final MP3: ${f.mp3}`);
  if (f.edit_notes) out.push(`Edit notes: ${f.edit_notes}`);
  if (f.transcript_md) out.push(`Transcript: ${f.transcript_md}`);
  if (d.riverside_url) out.push(`Riverside edit: ${d.riverside_url}`);
  out.push(`Review Desk item: ${item.id} (source ${item.source_id})`, "");
  if (marks.length) {
    out.push("Notes from review (times are in the final MP3):");
    marks.forEach((m, i) => {
      const who = m.author_name || firstName(m.author);
      out.push(m.kind === "transcript"
        ? `${i + 1}. ${clock(m.t)}, in the transcript (${who}): ${m.quote ? `"${m.quote}". ` : ""}${m.note}`
        : `${i + 1}. ${clock(m.t)} (${who}): ${m.note}`);
    });
    out.push("");
  }
  if (issues.length) {
    out.push("Issues the edit reported that need fixing:");
    for (const x of issues) out.push(`- ${x.text}`, ...(x.note ? [`  Comment (from review): ${x.note}`] : []));
    out.push("");
  }
  if (fixes.length) {
    out.push("Transcript corrections. These change the transcript files, not the audio:");
    for (const t of fixes) out.push(`- ${clock(t.t)}, ${t.speaker}: "${flat(t.orig)}" should read "${flat(t.text)}"`);
    out.push("");
  }
  if (!marks.length && !fixes.length && !issues.length) out.push("(No open notes yet. Add marks while you listen and they appear here.)", "");
  out.push("When the changes are made, check them as in skills/podcast-auto-edit.md section 5. Then update the edit notes and the transcript (Markdown and PDF).",
    `Send the new version to the Review Desk with website/tools/review-desk/submit.mjs and the same source_id (${item.source_id}). It arrives as revision ${item.revision + 1}.`);
  return out.join("\n");
}

// ---------------------------------------------------------------- the view
function view() {
  const el = h("div", { class: "view rd" });
  let alive = true, P = null, timer = 0;
  const go = screen => {
    P?.stop(); P = null; MEM.screen = screen; curTurn = -1;
    Object.assign(E, { tab: "transcript", q: "", hit: 0, follow: true, draft: null, fixing: null, confirm: null, busy: false, pushing: false, pushErr: "", form: null, move: null, editMark: null, delMark: null, prompt: false, sn: null, issueDraft: null });
    paint(); scrollTo(0, 0);
  };
  // after an await: is this episode still the one on screen?
  const still = id => alive && MEM.screen.kind === "episode" && MEM.screen.id === id;

  function head(title, ...right) {
    return h("div", { class: "head rise" }, h("div", { class: "rd-htitle" }, h("p", { class: "lbl" }, "Review Desk"), h("h1", {}, title)), h("div", { class: "rd-head-r" }, ...right, T().chip()));
  }
  const failCard = (what, msg, retry) => h("div", { class: "card empty rise" }, h("h2", {}, what), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));

  function paint() {
    if (!alive) return;
    const g = T().gate();
    if (g) return put(el, head("Podcasts"), g);
    if (MEM.screen.kind === "episode") return paintEpisode();
    paintList();
  }

  // -------------------------------------------------------------- the list
  function paintList() {
    if (!MEM.list) {
      if (MEM.listErr) return put(el, head("Podcasts"), failCard("Couldn't load the episodes", MEM.listErr, () => { MEM.listErr = null; paint(); loadList().then(paint); }));
      loadList().then(() => alive && MEM.screen.kind === "list" && paint());
      return put(el, head("Podcasts"), h("div", { class: "skel", style: "height: 64px" }), h("div", { class: "skel" }));
    }
    const groups = { waiting: ["new", "changes", "approved"], scheduled: ["scheduled"], published: ["published"], all: null };
    const rows = MEM.list.filter(x => !groups[MEM.filter] || groups[MEM.filter].includes(statusOf(x)));
    const count = k => MEM.list.filter(x => !groups[k] || groups[k].includes(statusOf(x))).length;
    const bar = h("div", { class: "rd-bar" }, M.chipset([["waiting", `Waiting (${count("waiting")})`], ["scheduled", `Scheduled (${count("scheduled")})`], ["published", "Published"], ["all", "All"]], MEM.filter, k => { MEM.filter = k; paint(); }));
    const empty = h("div", { class: "card empty rise" }, h("h2", {}, MEM.filter === "waiting" ? "Nothing waiting for review" : "Nothing here yet"),
      h("p", { class: "lbl" }, "Edited episodes land here after the nightly edit. Each one brings its audio, edit notes, title ideas, show notes and transcript."));
    put(el, head("Podcasts"), bar, rows.length ? h("div", { class: "rd-rows rise" }, rows.map(row)) : empty);
  }
  function row(x) {
    const st = STATUS[statusOf(x)] || [x.status, "var(--muted)"];
    const bits = [dayOf(x.recorded) && `Recorded ${dayOf(x.recorded)}`, x.duration_s && length(x.duration_s), x.revision > 1 && `Revision ${x.revision}`].filter(Boolean);
    const at = x.buzzsprout?.publish_at && (x.status === "scheduled" || x.status === "published") ? fullWhen(x.buzzsprout.publish_at) : "";
    return h("div", { class: "rd-row" },
      h("button", { type: "button", class: "rd-rbtn", "aria-label": `Open ${titleOf(x)}`, onclick: () => go({ kind: "episode", id: x.id }) }),
      h("span", { class: "rd-show", style: `--c: ${SHOWS[x.show]?.color || "var(--muted)"}` }, showName(x.show)),
      h("div", { class: "rd-rmain" }, h("span", { class: "rd-rtitle" }, titleOf(x)), h("span", { class: "rd-rmeta" }, bits.join(" · ")), at ? h("span", { class: "rd-rmeta" }, at) : null),
      h("div", { class: "rd-rside" },
        x.issues_count ? h("span", { class: "rd-flagn alert" }, icon("rd-alert"), plural(x.issues_count, "issue", "issues")) : null,
        x.marks_open ? h("span", { class: "rd-flagn" }, icon("rd-mark"), plural(x.marks_open, "open mark", "open marks")) : null,
        h("span", { class: "rd-status", style: `--c: ${st[1]}` }, st[0])));
  }

  // -------------------------------------------------------------- one episode
  const E = { tab: "transcript", q: "", hit: 0, follow: true, showResolved: false, draft: null, fixing: null, confirm: null, busy: false, pushing: false, pushErr: "", form: null, move: null, editMark: null, delMark: null, prompt: false, sn: null, issueDraft: null, boxes: {} };
  let rec = null, turns = [], curTurn = -1;

  function paintEpisode() {
    const id = MEM.screen.id;
    rec = MEM.items.get(id) || null;
    const back = h("button", { type: "button", class: "back plain", onclick: () => { go({ kind: "list" }); loadList().then(() => alive && MEM.screen.kind === "list" && paint()); } }, icon("back"), "All episodes");
    if (!rec) {
      put(el, back, h("div", { class: "skel", style: "height: 120px" }), h("div", { class: "skel" }));
      loadItem(id).then(() => alive && MEM.screen.id === id && paintEpisode()).catch(e => alive && put(el, back, failCard("Couldn't load this episode", errText(e), () => paintEpisode())));
      return;
    }
    turns = turnsOf(rec);
    if (!P) P = player(rec.item);
    const b = E.boxes = { head: h("div"), issues: h("div"), tabs: h("div", { class: "rd-main" }), marks: h("div", { class: "card rd-marks rise" }), prompt: h("div", { class: "card rd-prompt rise" }) };
    put(el, back, b.head, P.el, b.issues, h("div", { class: "rd-grid" }, b.tabs, h("div", { class: "rd-side" }, b.marks, b.prompt)));
    paintHead(); paintIssues(); paintTabs(); paintMarks(); paintPrompt(); P.ticks();
  }
  function paintHead() {
    const { item } = rec, st = STATUS[statusOf(item)] || [item.status, "var(--muted)"];
    const meta = [showName(item.show), dayOf(item.recorded) && `recorded ${dayOf(item.recorded)}`, item.data?.duration_s && length(item.data.duration_s), `revision ${item.revision}`].filter(Boolean).join(" · ");
    const statusCtl = SETTABLE.includes(item.status)
      ? h("label", { class: "rd-statsel" }, h("span", { class: "lbl" }, "Status"), h("select", { onchange: e => saveItem({ status: e.target.value }, "Status saved") }, SETTABLE.map(s => h("option", { value: s, selected: s === item.status }, STATUS[s][0]))))
      : h("span", { class: "rd-status", style: `--c: ${st[1]}` }, st[0]);
    const revs = rec.revisions.length > 1 ? h("p", { class: "rd-revs lbl" }, "Revisions: ", rec.revisions.sort((a, b) => a.revision - b.revision).map(r => r.id === item.id
      ? h("span", { class: "rd-rev cur" }, String(r.revision)) : h("button", { type: "button", class: "rd-rev plain", onclick: () => go({ kind: "episode", id: r.id }) }, String(r.revision)))) : null;
    const newer = item.status === "superseded" ? rec.revisions.filter(r => r.revision > item.revision).sort((a, b) => b.revision - a.revision)[0] : null;
    put(E.boxes.head, h("div", { class: "head rd-ehead rise" },
      h("div", { class: "rd-htitle" }, h("p", { class: "lbl" }, meta), h("h1", {}, titleOf(item)), item.edits?.chosen_title && item.edits.chosen_title !== item.title ? h("p", { class: "lbl" }, `Working title: ${item.title}`) : null, revs),
      h("div", { class: "rd-head-r" }, statusCtl, T().chip())),
      newer ? h("p", { class: "rd-warn" }, icon("rd-alert"), "A newer edit of this episode came in. ", h("button", { type: "button", class: "plain rd-link", onclick: () => go({ kind: "episode", id: newer.id }) }, `Open revision ${newer.revision}`)) : null);
  }
  function paintIssues() {
    const box = E.boxes.issues; if (!box) return;
    const all = issuesOf(rec);
    if (!all.length) return put(box);
    const dismissed = all.filter(x => x.state === "dismissed").length, queued = all.filter(x => x.state === "prompt").length, left = all.length - dismissed - queued;
    const tally = [queued && `${fmt(queued)} in the prompt`, dismissed && `${fmt(dismissed)} dismissed`].filter(Boolean).join(" · ");
    put(box, h("div", { class: `card rd-issues rise${left ? "" : " settled"}` },
      h("h2", {}, icon("rd-alert"), plural(all.length, "issue from the edit", "issues from the edit"), tally ? h("span", { class: "rd-n" }, tally) : null),
      h("ul", {}, all.map(issueRow))));
  }
  function issueRow(x) {
    const body = h("div", { class: "rd-itext" }, mdNodes(x.text, { seek: P.seek, max: P.max() }).flatMap(n => n.tagName === "P" ? [...n.childNodes] : [n]));
    const link = (label, fn, cls = "") => h("button", { type: "button", class: `plain rd-link${cls}`, disabled: E.busy, onclick: fn }, label);
    const d = E.issueDraft;
    if (d?.i === x.i) {
      const ta = h("textarea", { rows: 2, maxlength: 2000, value: d.note, placeholder: "What should the fix do? (optional)", "aria-label": "Comment for the prompt", oninput: e => { d.note = e.target.value; } });
      const save = () => setIssue(x.i, { state: "prompt", ...(d.note.trim() ? { note: d.note.trim() } : {}) }, x.state === "prompt" ? "Comment saved" : "Added to the prompt");
      const cancel = () => { E.issueDraft = null; paintIssues(); };
      ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); } else if (e.key === "Escape") { e.preventDefault(); cancel(); } });
      setTimeout(() => ta.focus());
      return h("li", { class: "rd-issue" }, body, h("div", { class: "rd-idraft" }, ta,
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", disabled: E.busy, onclick: save }, x.state === "prompt" ? "Save comment" : "Add to prompt"), h("button", { type: "button", class: "btn quiet", onclick: cancel }, "Cancel"), h("span", { class: "lbl" }, "Enter saves · Esc cancels"))));
    }
    const draft = () => { E.issueDraft = { i: x.i, note: x.note || "" }; paintIssues(); };
    if (x.state === "dismissed") return h("li", { class: "rd-issue done" }, body, h("div", { class: "rd-iacts" }, h("span", { class: "rd-itag" }, "Dismissed"), link("Restore", () => setIssue(x.i, null, "Restored"))));
    if (x.state === "prompt") return h("li", { class: "rd-issue queued" }, body,
      x.note ? h("p", { class: "rd-inote" }, x.note) : null,
      h("div", { class: "rd-iacts" }, h("span", { class: "rd-itag" }, icon("rd-copy"), "In the prompt"), link(x.note ? "Edit comment" : "Add a comment", draft), link("Take out", () => setIssue(x.i, null, "Taken out of the prompt"))));
    return h("li", { class: "rd-issue" }, body, h("div", { class: "rd-iacts" }, link("Add to prompt", draft), link("Dismiss", () => setIssue(x.i, { state: "dismissed" }, "Dismissed"))));
  }
  async function setIssue(i, value, done) {
    if (E.issueDraft?.i !== i && E.issueDraft?.note.trim()) return toast("Save or cancel the open comment first");
    E.busy = true; paintIssues();
    const id = rec.item.id, ok = await saveItem({ issues: { [i]: value } }, done);
    E.busy = false;
    if (!still(id)) return;
    if (ok) E.issueDraft = null;
    paintIssues();
    if (E.tab === "publish") paintTabs();
  }

  // -------------------------------------------------------------- the player
  function player(item) {
    const audio = h("audio", { preload: "auto" });
    let ready = false, failed = null, dragging = false, ticksEl = h("div", { class: "rd-ticks", "aria-hidden": "true" });
    const playBtn = h("button", { type: "button", class: "rd-pbtn big", "aria-label": "Play", disabled: true, onclick: () => toggle() }, icon("rd-play"));
    const range = h("input", { type: "range", class: "rd-range", min: 0, max: 1000, step: 1, value: 0, "aria-label": "Position", disabled: true });
    const now = h("span", { class: "rd-now" }, "0:00"), total = h("span", { class: "rd-total" }, clock(item.data?.duration_s || 0));
    const speed = h("select", { class: "rd-speed", "aria-label": "Speed", onchange: e => { audio.playbackRate = +e.target.value; store.set("speed", e.target.value); } }, SPEEDS.map(s => h("option", { value: s, selected: s === (+store.get("speed") || 1) }, `${s}×`)));
    const status = h("span", { class: "rd-pstat lbl" });
    const followBtn = h("button", { type: "button", class: "btn quiet rd-followbtn", hidden: true, onclick: () => { E.follow = true; followBtn.hidden = true; scrollToTurn(curTurn, true); } }, icon("rd-follow"), "Go to what's playing");
    const composer = h("div", { class: "rd-composer" });
    const dur = () => isFinite(audio.duration) && audio.duration > 0 ? audio.duration : item.data?.duration_s || 0;
    const cur = () => audio.currentTime || 0;
    const fill = () => { const d = dur(); range.style.setProperty("--p", d ? `${cur() / d * 100}%` : "0%"); };
    function sync() {
      if (!dragging) { const d = dur(); range.value = d ? Math.round(cur() / d * 1000) : 0; }
      fill(); now.textContent = clock(cur());
      playBtn.replaceChildren(icon(audio.paused ? "rd-play" : "rd-pause")); playBtn.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
      onTime(cur());
    }
    function seek(t, play = false) {
      if (!ready) return toast("The audio is still loading");
      audio.currentTime = Math.max(0, Math.min(dur() - 0.05, t)); sync();
      if (play && audio.paused) audio.play().catch(() => {});
      E.follow = true; followBtn.hidden = true;
      scrollToTurn(turnAt(t), true);
    }
    function toggle() { if (!ready) return; audio.paused ? audio.play().catch(() => toast("Couldn't play the audio")) : audio.pause(); }
    range.addEventListener("input", () => { dragging = true; const t = range.value / 1000 * dur(); now.textContent = clock(t); range.style.setProperty("--p", `${range.value / 10}%`); });
    range.addEventListener("change", () => { dragging = false; seek(range.value / 1000 * dur()); });
    for (const ev of ["timeupdate", "play", "pause", "seeked", "loadedmetadata"]) audio.addEventListener(ev, sync);
    audio.addEventListener("timeupdate", () => { if (!audio.paused) { MEM.pos.set(item.id, cur()); store.set("pos:" + item.id, String(Math.floor(cur()))); } });
    audio.addEventListener("loadedmetadata", () => { total.textContent = clock(dur()); ticks(); });
    const size = item.listen_bytes || item.audio_bytes;
    function load() {
      failed = null; status.textContent = `Loading the audio${size ? `, ${mb(size)}` : ""}`; status.className = "rd-pstat lbl loading";
      audioFor(item).then(a => {
        let fellBack = false;
        audio.addEventListener("error", function onErr() {
          // a page that won't play a blob: URL gets the same audio as a data: URL, read locally
          if (fellBack || !a.blob) { status.textContent = "This audio won't play here"; status.className = "rd-pstat rd-bad"; return; }
          fellBack = true; const fr = new FileReader(); fr.onload = () => { audio.src = fr.result; }; fr.readAsDataURL(a.blob);
        });
        audio.src = a.url;
        audio.playbackRate = +speed.value || 1;
        ready = true; status.textContent = ""; status.className = "rd-pstat lbl";
        for (const x of [playBtn, range, ...ctl.querySelectorAll("button[data-need]")]) x.disabled = false;
        const at = MEM.pos.get(item.id) ?? +store.get("pos:" + item.id) ?? 0;
        if (at > 5) audio.addEventListener("loadedmetadata", () => { audio.currentTime = Math.min(at, dur() - 1); sync(); }, { once: true });
      }).catch(e => { failed = errText(e); status.replaceChildren(h("span", { class: "rd-bad" }, `Couldn't load the audio: ${failed}`), " ", h("button", { type: "button", class: "plain rd-link", onclick: load }, "Try again")); status.className = "rd-pstat"; });
    }
    function ticks() {
      const d = dur(); if (!d) return;
      const pts = [...rec.marks.filter(m => !m.resolved).map(m => ["mark", m.t, m.note]), ...(rec.item.data?.listen_to || []).map(l => ["listen", typeof l.t === "number" ? l.t : parseClock(l.t), l.note])];
      put(ticksEl, pts.filter(p => p[1] != null && p[1] <= d).map(([k, t]) => h("span", { class: `rd-tick ${k}`, style: `left: ${t / d * 100}%` })));
    }
    const ctl = h("div", { class: "rd-ctl" },
      h("button", { type: "button", class: "rd-pbtn", "aria-label": "Back 15 seconds", title: "Back 15 seconds (Left arrow: 5)", "data-need": "", disabled: true, onclick: () => seek(cur() - 15) }, icon("rd-back"), h("span", { class: "rd-pn" }, "15")),
      playBtn,
      h("button", { type: "button", class: "rd-pbtn", "aria-label": "Forward 30 seconds", title: "Forward 30 seconds (Right arrow: 5)", "data-need": "", disabled: true, onclick: () => seek(cur() + 30) }, icon("rd-fwd"), h("span", { class: "rd-pn" }, "30")),
      h("div", { class: "rd-track" }, h("div", { class: "rd-rangewrap" }, range, ticksEl), h("div", { class: "rd-times" }, now, total)),
      speed,
      h("button", { type: "button", class: "btn solid rd-markbtn", title: "Mark this moment (M)", "data-need": "", disabled: true, onclick: () => newMark() }, icon("rd-mark"), "Mark"));
    const el = h("div", { class: "rd-player rise" }, ctl, h("div", { class: "rd-pfoot" }, status, h("span", { class: "rd-keys lbl" }, "Space plays and pauses · M marks · arrows skip 5 seconds"), followBtn), composer, audio);
    load();
    return { el, audio, seek, toggle, cur, ticks, composer, followBtn, max: () => dur(), ready: () => ready, stop() { audio.pause(); audio.removeAttribute("src"); audio.load(); } };
  }

  // -------------------------------------------------------------- marks
  function newMark(t = P.cur(), extra = {}) {
    if (!P.ready()) return toast("The audio is still loading");
    if (E.draft?.note.trim()) { toast("Save or cancel the open mark first"); return P.composer.querySelector("textarea")?.focus(); }
    const pauseOn = store.get("pauseWhileWriting") !== "0";
    E.draft = { t: Math.max(0, t), note: "", kind: "note", resume: pauseOn && !P.audio.paused, ...extra };
    if (pauseOn) P.audio.pause();
    paintComposer();
  }
  function paintComposer() {
    const d = E.draft;
    if (!d) return put(P.composer);
    const ta = h("textarea", { rows: 2, placeholder: d.kind === "transcript" ? "What's wrong in this line?" : "What should change here?", "aria-label": "Note", maxlength: 2000, value: d.note, oninput: e => { d.note = e.target.value; } });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveDraft(); } else if (e.key === "Escape") { e.preventDefault(); cancelDraft(); } });
    const nudge = s => { d.t = Math.max(0, Math.min(P.max(), d.t + s)); put(P.composer); paintComposer(); };
    const pauseOn = store.get("pauseWhileWriting") !== "0";
    put(P.composer, h("div", { class: "rd-draft" },
      h("div", { class: "rd-drafthead" },
        h("span", { class: "rd-at" }, h("button", { type: "button", class: "rd-nudge", "aria-label": "One second earlier", onclick: () => nudge(-1) }, "‹"), h("button", { type: "button", class: "rd-ts", onclick: () => P.seek(d.t, true) }, clock(d.t)), h("button", { type: "button", class: "rd-nudge", "aria-label": "One second later", onclick: () => nudge(1) }, "›")),
        d.quote ? h("span", { class: "rd-quote" }, `“${d.quote}”`) : h("span", { class: "lbl" }, d.kind === "transcript" ? "Transcript" : "New mark"),
        h("label", { class: "rd-check lbl" }, h("input", { type: "checkbox", checked: pauseOn, onchange: e => store.set("pauseWhileWriting", e.target.checked ? "1" : "0") }), "Pause while I write")),
      ta,
      h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", disabled: E.busy, onclick: saveDraft }, "Save mark"), h("button", { type: "button", class: "btn quiet", onclick: cancelDraft }, "Cancel"), h("span", { class: "lbl" }, "Enter saves · Esc cancels"))));
    ta.focus();
  }
  function cancelDraft() { const resume = E.draft?.resume; E.draft = null; paintComposer(); if (resume) P.audio.play().catch(() => {}); }
  async function saveDraft() {
    const d = E.draft; if (!d || E.busy) return;
    if (!d.note.trim()) return toast("Write what should change first");
    E.busy = true;
    const r0 = rec, id = r0.item.id;
    try {
      const body = { t: Math.round(d.t * 10) / 10, note: d.note.trim(), kind: d.kind, ...(d.quote ? { quote: d.quote } : {}), ...(d.turn != null ? { turn: d.turn } : {}) };
      const m = await api(`/review/items/${id}/marks`, { method: "POST", body });
      r0.marks.push(m.mark || m);
      E.busy = false;
      if (!still(id)) return toast("Mark saved");
      const resume = d.resume; E.draft = null;
      paintComposer(); paintMarks(); paintPrompt(); P.ticks();
      if (E.tab === "transcript" && E.fixing == null && d.turn != null) E.boxes.turns?.querySelector(`[data-i="${d.turn}"]`)?.classList.add("flagged");
      toast("Mark saved");
      if (resume) P.audio.play().catch(() => {});
    } catch (e) { E.busy = false; toast(`Couldn't save the mark: ${errText(e)}`); }
  }
  async function markPut(m, body, done) {
    const id = rec.item.id;
    try { const r = await api(`/review/items/${id}/marks/${m.id}`, { method: "PUT", body }); Object.assign(m, r.mark || r); if (still(id)) { paintMarks(); paintPrompt(); P.ticks(); } if (done) toast(done); }
    catch (e) { toast(`Couldn't save: ${errText(e)}`); }
  }
  async function markDelete(m) {
    const r0 = rec, id = r0.item.id;
    try { await api(`/review/items/${id}/marks/${m.id}`, { method: "DELETE" }); r0.marks = r0.marks.filter(x => x !== m); if (still(id)) { paintMarks(); paintPrompt(); P.ticks(); } toast("Mark deleted"); }
    catch (e) { toast(`Couldn't delete: ${errText(e)}`); }
  }
  function paintMarks() {
    const box = E.boxes.marks; if (!box) return;
    const all = [...rec.marks].sort((a, b) => a.t - b.t), open = all.filter(m => !m.resolved), shown = E.showResolved ? all : open;
    const resolvedN = all.length - open.length;
    put(box, h("div", { class: "card-head" }, h("h2", {}, "Marks ", h("span", { class: "rd-n" }, open.length ? `${fmt(open.length)} open` : "")),
      resolvedN ? h("button", { type: "button", class: "plain rd-link", onclick: () => { E.showResolved = !E.showResolved; paintMarks(); } }, E.showResolved ? "Hide resolved" : `Show resolved (${resolvedN})`) : null),
    shown.length ? h("ol", { class: "rd-mlist" }, shown.map(markRow))
      : h("p", { class: "lbl" }, "Press Mark (or M) while you listen to note anything that should change. Each mark keeps its time."));
  }
  function markRow(m) {
    const editing = E.editMark === m.id;
    const who = m.author_name || firstName(m.author);
    const acts = h("div", { class: "rd-macts" },
      h("button", { type: "button", class: "plain rd-link", onclick: () => { E.editMark = m.id; paintMarks(); } }, "Edit"),
      h("button", { type: "button", class: "plain rd-link", onclick: () => markPut(m, { resolved: !m.resolved }, m.resolved ? "Reopened" : "Resolved") }, m.resolved ? "Reopen" : "Resolve"),
      E.delMark === m.id ? h("span", {}, h("button", { type: "button", class: "plain rd-link alert", onclick: () => { E.delMark = null; markDelete(m); } }, "Delete it"), " ", h("button", { type: "button", class: "plain rd-link", onclick: () => { E.delMark = null; paintMarks(); } }, "Keep"))
        : h("button", { type: "button", class: "plain rd-link", onclick: () => { E.delMark = m.id; paintMarks(); } }, "Delete"));
    if (editing) {
      const ta = h("textarea", { rows: 3, maxlength: 2000, value: m.note, "aria-label": "Note" });
      const save = () => { const v = ta.value.trim(); if (!v) return toast("A mark needs a note"); E.editMark = null; markPut(m, { note: v }, "Saved"); };
      ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); } else if (e.key === "Escape") { E.editMark = null; paintMarks(); } });
      setTimeout(() => ta.focus());
      return h("li", { class: "rd-mark editing" }, h("button", { type: "button", class: "rd-ts", onclick: () => P.seek(m.t, true) }, clock(m.t)), h("div", { class: "rd-mbody" }, ta, h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", onclick: save }, "Save"), h("button", { type: "button", class: "btn quiet", onclick: () => { E.editMark = null; paintMarks(); } }, "Cancel"))));
    }
    return h("li", { class: `rd-mark${m.resolved ? " done" : ""}` },
      h("button", { type: "button", class: "rd-ts", title: `Play from ${clock(m.t)}`, onclick: () => P.seek(m.t, true) }, clock(m.t)),
      h("div", { class: "rd-mbody" },
        m.kind === "transcript" ? h("span", { class: "rd-mkind" }, "Transcript", m.quote ? h("span", { class: "rd-quote" }, ` “${m.quote}”`) : null) : null,
        h("p", { class: "rd-mnote" }, m.note),
        h("span", { class: "rd-mwho lbl" }, `${who} · ${when(m.created)}`), acts));
  }

  // -------------------------------------------------------------- prompt
  function paintPrompt() {
    const box = E.boxes.prompt; if (!box) return;
    const text = buildPrompt(rec), open = openMarks(rec).length, fixes = turnsOf(rec).filter(t => t.fixed).length, queued = promptIssues(rec).length;
    const copy = async () => {
      await M.copy(text);
      if (rec.item.status === "new") { E.prompt = true; paintPrompt(); }
    };
    put(box, h("div", { class: "card-head" }, h("h2", {}, "Prompt for Claude"), h("button", { type: "button", class: "btn solid", disabled: !open && !fixes && !queued, onclick: copy }, icon("rd-copy"), "Copy")),
      h("p", { class: "lbl" }, open || fixes || queued ? andList([open && plural(open, "open mark", "open marks"), queued && plural(queued, "issue", "issues"), fixes && plural(fixes, "transcript correction", "transcript corrections")]) + " compiled into one prompt to paste into Claude." : "Marks, issues and transcript corrections compile into a prompt here."),
      E.prompt ? h("p", { class: "rd-after" }, "Copied. Set this episode to Changes requested? ", h("button", { type: "button", class: "plain rd-link", onclick: () => { E.prompt = false; saveItem({ status: "changes" }, "Set to Changes requested"); } }, "Yes"), " ", h("button", { type: "button", class: "plain rd-link", onclick: () => { E.prompt = false; paintPrompt(); } }, "Not now")) : null,
      h("pre", { class: "rd-ptext" }, text));
  }

  // -------------------------------------------------------------- saving the episode's own edits
  async function saveItem(body, done) {
    const id = rec.item.id;
    try {
      const r = await api(`/review/items/${id}`, { method: "PUT", body });
      merge(id, r.item || r);
      if (done) toast(done);
      if (!still(id)) return false;
      rec = MEM.items.get(id); turns = turnsOf(rec);
      paintHead(); paintPrompt();
      return true;
    } catch (e) { toast(`Couldn't save: ${errText(e)}`); if (still(id)) paintHead(); return false; }
  }

  // -------------------------------------------------------------- the tabs
  const TABS = [["transcript", "Transcript"], ["notes", "Edit notes"], ["titles", "Titles"], ["shownotes", "Show notes"], ["publish", "Publish"]];
  function paintTabs() {
    const box = E.boxes.tabs; if (!box) return;
    const tabs = h("div", { class: "rd-tabs", role: "tablist" }, TABS.map(([k, label]) => h("button", { type: "button", role: "tab", class: "chip", "aria-pressed": String(E.tab === k), "aria-selected": String(E.tab === k), onclick: () => { E.tab = k; paintTabs(); } }, label)));
    const body = E.tab === "transcript" ? transcript() : E.tab === "notes" ? notes() : E.tab === "titles" ? titles() : E.tab === "shownotes" ? showNotes() : publish();
    put(box, tabs, body);
    if (E.tab === "transcript") { curTurn = -1; onTime(P.cur()); }
  }

  // ---- transcript
  const turnAt = t => { let lo = 0, hi = turns.length - 1, at = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (turns[mid].t <= t + 0.05) { at = mid; lo = mid + 1; } else hi = mid - 1; } return at; };
  function onTime(t) {
    if (!P || E.tab !== "transcript" || !E.boxes.turns) return;
    const at = turnAt(t);
    if (at === curTurn) return;
    E.boxes.turns.querySelector(".rd-turn.now")?.classList.remove("now");
    curTurn = at;
    const node = E.boxes.turns.querySelector(`[data-i="${at}"]`);
    node?.classList.add("now");
    if (E.follow && !P.audio.paused) scrollToTurn(at);
  }
  let autoScroll = 0;
  function scrollToTurn(i, force = false) {
    if (E.tab !== "transcript" || i < 0) return;
    const node = E.boxes.turns?.querySelector(`[data-i="${i}"]`); if (!node) return;
    const r = node.getBoundingClientRect(), vh = innerHeight;
    if (!force && r.top > vh * .3 && r.bottom < vh * .85) return;
    autoScroll = Date.now(); node.scrollIntoView({ block: "center", behavior: force ? "auto" : "smooth" });
  }
  // A scroll the reader makes while it plays stops following until they ask again
  const onUserScroll = () => { if (Date.now() - autoScroll < 900 || !P || P.audio.paused || !E.follow || E.tab !== "transcript") return; E.follow = false; P.followBtn.hidden = false; };
  for (const ev of ["wheel", "touchmove"]) addEventListener(ev, onUserScroll, { passive: true });

  const speakerColor = (() => { const seen = new Map(); return s => { if (!seen.has(s)) seen.set(s, `var(--cat-${[5, 1, 8, 3, 4, 7][seen.size % 6]})`); return seen.get(s); }; })();
  function hl(text, q) {
    if (!q) return text;
    const f = fold(text), out = []; let last = 0, i;
    while ((i = f.indexOf(q, last)) >= 0) { out.push(text.slice(last, i), h("mark", {}, text.slice(i, i + q.length))); last = i + q.length; }
    out.push(text.slice(last)); return out;
  }
  function transcript() {
    if (!turns.length) return h("div", { class: "card empty" }, h("h2", {}, "No transcript came with this edit"), h("p", { class: "lbl" }, "The nightly edit sends one with every episode. Ask for it in the prompt if it's missing."));
    const q = fold(E.q.trim());
    const hits = q ? turns.filter(t => fold(flat(t.text)).includes(q) || fold(t.speaker).includes(q)).map(t => t.i) : [];
    if (E.hit >= hits.length) E.hit = 0;
    const jump = n => { if (!hits.length) return; E.hit = (E.hit + n + hits.length) % hits.length; E.follow = false; if (!P.audio.paused) P.followBtn.hidden = false; const node = E.boxes.turns.querySelector(`[data-i="${hits[E.hit]}"]`); autoScroll = Date.now(); node?.scrollIntoView({ block: "center" }); countEl.textContent = `${E.hit + 1} of ${hits.length}`; };
    const search = h("input", { type: "search", placeholder: "Search the transcript", "aria-label": "Search the transcript", value: E.q });
    search.addEventListener("input", () => { E.q = search.value; E.hit = 0; const pos = search.selectionStart; paintTabs(); const s = E.boxes.tabs.querySelector(".rd-tsearch input"); s?.focus(); s?.setSelectionRange(pos, pos); });
    search.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); jump(e.shiftKey ? -1 : 1); } });
    const countEl = h("span", { class: "lbl" }, q ? (hits.length ? `${hits.length === 1 ? "1 match" : `${fmt(hits.length)} matches`}` : "No matches") : "");
    const fixed = turns.filter(t => t.fixed).length, flagged = new Set(rec.marks.filter(m => m.kind === "transcript" && !m.resolved && m.turn != null).map(m => m.turn));
    const list = h("div", { class: "rd-turns" }, turns.map(t => turnEl(t, q, flagged.has(t.i))));
    E.boxes.turns = list;
    return h("div", { class: "card rd-tcard rise" },
      h("div", { class: "card-head" }, h("h2", {}, "Transcript"), h("span", { class: "lbl" }, [plural(turns.length, "turn", "turns"), rec.item.data?.speakers?.length ? rec.item.data.speakers.join(", ") : "", fixed ? plural(fixed, "correction", "corrections") : ""].filter(Boolean).join(" · "))),
      h("div", { class: "rd-tsearch" }, search, countEl, hits.length > 1 ? h("span", { class: "rd-hitnav" }, h("button", { type: "button", class: "btn quiet", onclick: () => jump(-1) }, "Previous"), h("button", { type: "button", class: "btn quiet", onclick: () => jump(1) }, "Next")) : null),
      h("p", { class: "lbl rd-thint" }, "Click a time to play from it. Correct fixes the words in the transcript files; Flag notes a problem at that moment."),
      list);
  }
  function turnEl(t, q, flagged) {
    if (E.fixing === t.i) {
      const shown = paras(t.text).join("\n\n");
      const ta = h("textarea", { rows: Math.min(18, Math.max(4, Math.ceil(t.text.length / 80) + paras(t.text).length)), value: shown, "aria-label": `Correct ${t.speaker} at ${clock(t.t)}` });
      const save = async () => {
        const v = paras(ta.value.trim()).join("\n\n"); E.fixing = null;
        if (v === shown) return paintTabs();
        await saveItem({ transcript: { [t.i]: v === paras(t.orig).join("\n\n") ? null : v } }, "Correction saved"); paintTabs();
      };
      ta.addEventListener("keydown", e => { if (e.key === "Escape") { E.fixing = null; paintTabs(); } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } });
      setTimeout(() => ta.focus());
      return h("div", { class: "rd-turn fixing", "data-i": t.i },
        h("div", { class: "rd-tmeta" }, h("button", { type: "button", class: "rd-ts", onclick: () => P.seek(t.t, true) }, clock(t.t)), h("span", { class: "rd-spk", style: `--c: ${speakerColor(t.speaker)}` }, t.speaker)),
        h("div", { class: "rd-tbody" }, ta, t.fixed ? h("p", { class: "lbl rd-orig" }, `Original: ${flat(t.orig)}`) : null,
          h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", onclick: save }, "Save correction"), h("button", { type: "button", class: "btn quiet", onclick: () => { E.fixing = null; paintTabs(); } }, "Cancel"),
            t.fixed ? h("button", { type: "button", class: "plain rd-link", onclick: async () => { E.fixing = null; await saveItem({ transcript: { [t.i]: null } }, "Back to the original"); paintTabs(); } }, "Back to the original") : null, h("span", { class: "lbl" }, "A blank line starts a paragraph · Cmd+Enter saves"))));
    }
    let quote = "";
    const textEl = h("div", { class: "rd-ttext" }, paras(t.text).map(x => h("p", {}, hl(x, q))));
    const grab = () => { const s = getSelection(); quote = s && !s.isCollapsed && textEl.contains(s.anchorNode) && textEl.contains(s.focusNode) ? flat(s.toString()).slice(0, 1000) : ""; };
    return h("div", { class: `rd-turn${t.fixed ? " fixed" : ""}${flagged ? " flagged" : ""}${t.i === curTurn ? " now" : ""}`, "data-i": t.i },
      h("div", { class: "rd-tmeta" }, h("button", { type: "button", class: "rd-ts", title: `Play from ${clock(t.t)}`, onclick: () => P.seek(t.t, true) }, clock(t.t)), h("span", { class: "rd-spk", style: `--c: ${speakerColor(t.speaker)}` }, t.speaker)),
      h("div", { class: "rd-tbody" }, textEl,
        h("div", { class: "rd-tacts" },
          t.fixed ? h("span", { class: "rd-tag" }, "Corrected") : null, flagged ? h("span", { class: "rd-tag alert" }, "Flagged") : null,
          h("button", { type: "button", class: "plain rd-link", onclick: () => { E.fixing = t.i; paintTabs(); } }, icon("rd-edit"), "Correct"),
          h("button", { type: "button", class: "plain rd-link", onpointerdown: grab, onclick: () => { if (!quote) grab(); newMark(t.t, { kind: "transcript", turn: t.i, quote: quote || flat(t.text).slice(0, 200) + (flat(t.text).length > 200 ? "…" : "") }); } }, icon("rd-flag"), "Flag"))));
  }

  // ---- edit notes
  function notes() {
    const d = rec.item.data || {}, seek = P.seek, max = P.max();
    const listen = (d.listen_to || []).map(l => ({ t: typeof l.t === "number" ? l.t : parseClock(l.t), note: l.note })).filter(l => l.t != null).sort((a, b) => a.t - b.t);
    const files = Object.entries({ "Final MP3": d.files?.mp3, "Edit notes": d.files?.edit_notes, "Transcript (Markdown)": d.files?.transcript_md, "Transcript (PDF)": d.files?.transcript_pdf }).filter(([, v]) => v);
    return h("div", { class: "rd-notes" },
      listen.length ? h("div", { class: "card rise" }, h("div", { class: "card-head" }, h("h2", {}, "Listen to"), h("span", { class: "lbl" }, `Each plays from ${LEAD_IN} seconds before the cut`)), h("ul", { class: "rd-listen" }, listen.map(l => h("li", {}, h("button", { type: "button", class: "rd-ts", title: `Play from ${clock(Math.max(0, l.t - LEAD_IN))}, ${LEAD_IN} seconds before the cut`, onclick: () => seek(Math.max(0, l.t - LEAD_IN), true) }, clock(l.t)), h("span", {}, l.note || ""))))) : null,
      d.ads?.length ? h("div", { class: "card rise" }, h("h2", {}, "Ads placed"), h("ul", { class: "rd-ads" }, d.ads.map(a => h("li", {}, h("strong", {}, a.slot || "Ad"), `: ${a.sponsor || "sponsor not given"}`, a.file ? h("span", { class: "lbl" }, ` · ${a.file}`) : null,
        a.month_ok === false ? h("span", { class: "rd-tag alert" }, "Wrong month") : a.month_ok ? h("span", { class: "rd-tag" }, "This month's read") : null)))) : null,
      d.summary_md ? h("div", { class: "card rd-md rise" }, h("h2", {}, "Summary"), mdNodes(d.summary_md, { seek, max })) : null,
      h("div", { class: "card rd-md rise" }, h("div", { class: "card-head" }, h("h2", {}, "Edit notes"), d.riverside_url && isHttps(d.riverside_url) ? h("a", { class: "rd-link", href: d.riverside_url, target: "_blank", rel: "noopener" }, "Riverside edit", icon("rd-out")) : null),
        d.edit_notes_md ? mdNodes(d.edit_notes_md, { seek, max }) : h("p", { class: "lbl" }, "No edit notes came with this edit.")),
      files.length ? h("div", { class: "card rise" }, h("h2", {}, "Files on the office Mac"), h("ul", { class: "rd-files" }, files.map(([k, v]) => h("li", {}, h("span", { class: "lbl" }, k), h("code", {}, v), h("button", { type: "button", class: "plain rd-link", onclick: () => navigator.clipboard.writeText(v).then(() => toast("Path copied"), () => toast(v)) }, icon("rd-copy"), "Copy"))))) : null);
  }

  // ---- titles
  function titles() {
    const d = rec.item.data || {}, ed = rec.item.edits || {};
    const ideas = [...new Set([...(d.titles || []), ...(ed.titles || [])])];
    const chosen = ed.chosen_title || "";
    const own = h("input", { type: "text", placeholder: "Add your own title", "aria-label": "Your own title", maxlength: 200 });
    const add = async () => { const v = own.value.trim(); if (!v) return; if (await saveItem({ titles: [...(ed.titles || []), v], chosen_title: v }, "Title added and chosen")) paintTabs(); };
    own.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    const pick = async v => { if (await saveItem({ chosen_title: v === chosen ? null : v }, v === chosen ? "Title cleared" : "Title chosen")) paintTabs(); };
    return h("div", { class: "card rd-titles rise" },
      h("div", { class: "card-head" }, h("h2", {}, "Title ideas"), h("span", { class: "lbl" }, chosen ? "The chosen title goes to Buzzsprout" : "Pick one to use on Buzzsprout")),
      h("ul", { class: "rd-tlist" }, ideas.map(t => h("li", {}, h("button", { type: "button", class: `rd-title${t === chosen ? " on" : ""}`, "aria-pressed": String(t === chosen), onclick: () => pick(t) },
        h("span", { class: "rd-radio", "aria-hidden": "true" }), h("span", { class: "rd-ttl" }, t), h("span", { class: `rd-len${t.length > 60 ? " alert" : ""}` }, `${t.length} characters`))))),
      chosen && !ideas.includes(chosen) ? h("p", { class: "lbl" }, `Chosen: ${chosen}`) : null,
      h("div", { class: "rd-own" }, own, h("button", { type: "button", class: "btn", onclick: add }, "Add and use")));
  }

  // ---- show notes
  function showNotes() {
    const d = rec.item.data || {}, ed = rec.item.edits || {};
    const saved = ed.show_notes_md ?? d.show_notes_md ?? "";
    const draft = E.sn ?? saved;
    const ta = h("textarea", { class: "rd-sn", rows: 18, value: draft, "aria-label": "Show notes" });
    const preview = h("div", { class: "rd-md rd-preview" }, mdNodes(draft));
    const state = h("span", { class: "lbl" }, E.sn != null ? "Not saved yet" : ed.show_notes_md != null ? "Edited by the team" : "The draft from the edit");
    ta.addEventListener("input", () => { E.sn = ta.value === saved ? null : ta.value; put(preview, mdNodes(ta.value)); state.textContent = E.sn != null ? "Not saved yet" : "Saved"; });
    const save = async () => { const v = ta.value; if (await saveItem({ show_notes_md: v }, "Show notes saved")) { E.sn = null; state.textContent = "Edited by the team"; } };
    return h("div", { class: "card rise" },
      h("div", { class: "card-head" }, h("h2", {}, "Show notes"), state),
      h("div", { class: "rd-sngrid" }, h("div", {}, h("p", { class: "lbl" }, "Markdown: **bold**, *italic*, [link](https://…), lines starting with - for a list."), ta),
        h("div", {}, h("p", { class: "lbl" }, "As it will read on Buzzsprout"), preview)),
      h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", onclick: save }, "Save show notes"),
        ed.show_notes_md != null || E.sn != null ? h("button", { type: "button", class: "btn quiet", onclick: async () => { E.sn = null; if (ed.show_notes_md == null || await saveItem({ show_notes_md: null }, "Back to the draft")) paintTabs(); } }, "Back to the draft") : null,
        h("span", { class: "lbl" }, `${fmt(ta.value.length)} characters`)));
  }

  // ---- publish
  function publish() {
    const { item } = rec, bz = item.buzzsprout;
    if (bz?.episode_id) return published(bz);
    if (item.status === "superseded") return h("div", { class: "card empty" }, h("h2", {}, "A newer edit replaced this one"), h("p", { class: "lbl" }, "Publish the newest revision instead."));
    const showKey = item.show, info = MEM.shows.get(showKey);
    if (!info) { const id = item.id; api(`/review/buzzsprout/show?show=${encodeURIComponent(showKey)}`).then(d => { MEM.shows.set(showKey, d); }).catch(e => { MEM.shows.set(showKey, { err: errText(e) }); }).then(() => still(id) && E.tab === "publish" && paintTabs()); return h("div", { class: "skel" }); }
    if (info.err) MEM.shows.delete(showKey);  // shown once; the next visit asks Buzzsprout again
    const f = E.form ||= { title: titleOf(item), titleTouched: false, season: info.next?.season ?? "", episode: info.next?.episode ?? "", date: centralToday(1), time: info.typical_time || "", explicit: false };
    if (!f.titleTouched) f.title = titleOf(item);
    const notesMd = item.edits?.show_notes_md ?? item.data?.show_notes_md ?? "";
    const open = openMarks(rec).length, issues = issuesOf(rec).filter(x => !x.state).length;
    const input = (k, attrs) => h("input", { ...attrs, value: f[k], oninput: e => { f[k] = e.target.value; if (k === "title") f.titleTouched = true; E.confirm = null; E.pushErr = ""; paintConfirm(); } });
    const unsaved = E.sn != null;
    const conf = h("div");
    function check(now) {
      if (!f.title.trim()) return "Give it a title";
      if (!notesMd.trim()) return "Write the show notes first";
      if (unsaved) return "Save the show notes first (they have changes that aren't saved)";
      if (!now) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !/^\d{2}:\d{2}$/.test(f.time)) return "Pick a date and a time";
        if (Date.parse(centralIso(f.date, f.time)) < Date.now() + 5 * 60e3) return "That time has passed. Pick a later one, or publish now.";
      }
      return "";
    }
    function paintConfirm() {
      const c = E.confirm;
      if (!c) return put(conf, E.pushErr ? h("p", { class: "rd-warn rd-pusherr" }, icon("rd-alert"), E.pushErr) : null);
      const at = c.now ? "now" : `on ${fullWhen(centralIso(f.date, f.time))}`;
      put(conf, h("div", { class: "rd-confirm" },
        h("p", {}, c.now ? `Publish “${f.title.trim()}” on ${showName(item.show)} now? It goes out to listeners within minutes.` : `Schedule “${f.title.trim()}” on ${showName(item.show)} ${at}?`),
        open ? h("p", { class: "rd-warn" }, icon("rd-alert"), `${plural(open, "mark is", "marks are")} still open.`) : null,
        item.status !== "approved" ? h("p", { class: "rd-warn" }, icon("rd-alert"), "This episode isn't marked Approved.") : null,
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", disabled: E.pushing, onclick: () => push(c.now) }, E.pushing ? "Sending to Buzzsprout" : c.now ? "Yes, publish now" : "Yes, schedule it"), h("button", { type: "button", class: "btn quiet", onclick: () => { E.confirm = null; paintConfirm(); } }, "Cancel"))));
    }
    async function push(now) {
      E.pushing = true; E.pushErr = ""; paintConfirm();
      const title = f.title.trim(), id = item.id;
      const body = { title, confirm: title, description_html: mdHtml(notesMd), publish_at: now ? new Date().toISOString() : centralIso(f.date, f.time), explicit: !!f.explicit,
        ...(f.season !== "" ? { season: +f.season } : {}), ...(f.episode !== "" ? { episode: +f.episode } : {}) };
      try {
        const r = await api(`/review/items/${id}/buzzsprout`, { method: "POST", body, timeout: 90000 });
        merge(id, r.item); MEM.shows.delete(showKey);
        toast(now ? "Sent to Buzzsprout" : "Scheduled on Buzzsprout");
        if (!still(id)) return;
        rec = MEM.items.get(id); E.pushing = false; E.confirm = null; E.form = null;
        paintHead(); paintTabs();
      } catch (e) {
        const code = e?.data?.code, detail = typeof e?.data?.detail === "string" ? e.data.detail.slice(0, 200) : "";
        if (code === "already_pushed" || code === "push_pending") { MEM.shows.delete(showKey); await loadItem(id).catch(() => {}); }
        if (!still(id)) return toast(`Buzzsprout didn't take it: ${errText(e)}`);
        E.pushing = false; E.confirm = null;
        E.pushErr = `Buzzsprout didn't take it: ${errText(e)}${detail ? ` (${detail})` : ""}`;
        if (code === "already_pushed" || code === "push_pending") { rec = MEM.items.get(id); paintHead(); paintTabs(); }
        else paintConfirm();
      }
    }
    const ask = now => { const bad = check(now); if (bad) return toast(bad); E.confirm = { now }; paintConfirm(); conf.scrollIntoView({ block: "nearest" }); };
    const sched = (info.scheduled || []).filter(s => s.published_at);
    const out = h("div", { class: "rd-pub" },
      h("div", { class: "card rise" },
        h("div", { class: "card-head" }, h("h2", {}, "Publish to Buzzsprout"), h("span", { class: "lbl" }, showName(item.show))),
        info.err ? h("p", { class: "rd-warn" }, icon("rd-alert"), `Couldn't read ${showName(item.show)} from Buzzsprout: ${info.err}. Season and episode numbers aren't filled in.`) : null,
        issues ? h("p", { class: "rd-warn" }, icon("rd-alert"), `${plural(issues, "issue from the edit hasn't", "issues from the edit haven't")} been dismissed or added to the prompt. Check ${issues === 1 ? "it" : "them"} before this goes out.`) : null,
        h("div", { class: "rd-form" },
          h("label", { class: "wide" }, h("span", { class: "lbl" }, "Title"), input("title", { type: "text", maxlength: 200 }), h("span", { class: "lbl" }, f.title === titleOf(item) ? "The chosen title (change it in Titles)" : "Changed here only")),
          h("label", {}, h("span", { class: "lbl" }, "Season"), input("season", { type: "number", min: 0, step: 1, inputmode: "numeric" })),
          h("label", {}, h("span", { class: "lbl" }, "Episode"), input("episode", { type: "number", min: 0, step: 1, inputmode: "numeric" })),
          h("label", {}, h("span", { class: "lbl" }, "Day"), input("date", { type: "date", min: centralToday(0) })),
          h("label", {}, h("span", { class: "lbl" }, "Time (Central)"), input("time", { type: "time", step: 300 })),
          h("label", { class: "rd-check wide" }, h("input", { type: "checkbox", checked: f.explicit, onchange: e => { f.explicit = e.target.checked; } }), h("span", {}, "Explicit"))),
        h("p", { class: "lbl" }, [info.last ? `Last on Buzzsprout: ${info.last.title}${info.last.season || info.last.episode ? ` (season ${info.last.season ?? "none"}, episode ${info.last.episode ?? "none"})` : ""}` : "", info.typical_time ? `usually at ${fmtTime(info.typical_time)} Central` : ""].filter(Boolean).join(", ")),
        sched.length ? h("p", { class: "lbl" }, "Already scheduled: ", sched.map(s => `${s.title} (${fullWhen(s.published_at)})`).join("; ")) : null,
        unsaved ? h("p", { class: "rd-warn" }, icon("rd-alert"), "The show notes have changes that aren't saved. Save them in Show notes first.") : null,
        h("p", { class: "lbl" }, `Audio: the final MP3${item.audio_bytes ? `, ${mb(item.audio_bytes)}` : ""}. Buzzsprout fetches it from the site and processes it in a few minutes.`),
        h("div", { class: "rd-acts" }, h("button", { type: "button", class: "btn solid", onclick: () => ask(false) }, "Schedule"), h("button", { type: "button", class: "btn quiet", onclick: () => ask(true) }, "Publish now")),
        conf),
      h("div", { class: "card rd-md rise" }, h("div", { class: "card-head" }, h("h2", {}, "Description"), h("button", { type: "button", class: "plain rd-link", onclick: () => { E.tab = "shownotes"; paintTabs(); } }, icon("rd-edit"), "Edit in Show notes")),
        notesMd.trim() ? mdNodes(notesMd) : h("p", { class: "lbl" }, "No show notes yet.")));
    paintConfirm();
    return out;
  }
  const fmtTime = t => { const [hh, mm] = t.split(":").map(Number); return `${hh % 12 || 12}${mm ? ":" + pad2(mm) : ""} ${hh < 12 ? "AM" : "PM"}`; };
  function published(bz) {
    const live = Date.parse(bz.publish_at) <= Date.now();
    const page = /^\d+$/.test(String(bz.show_id)) && /^\d+$/.test(String(bz.episode_id)) ? `https://www.buzzsprout.com/${bz.show_id}/episodes/${bz.episode_id}` : null;
    const g = E.move ||= { date: new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(bz.publish_at)), time: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(bz.publish_at)), open: false };
    const move = async () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(g.date) || !/^\d{2}:\d{2}$/.test(g.time)) return toast("Pick a date and a time");
      const at = centralIso(g.date, g.time);
      if (Date.parse(at) < Date.now() + 5 * 60e3) return toast("Pick a time at least five minutes from now");
      const id = rec.item.id;
      try { const r = await api(`/review/items/${id}/buzzsprout`, { method: "PUT", body: { publish_at: at } }); merge(id, r.item); MEM.shows.delete(rec.item.show); toast("New time saved on Buzzsprout"); if (!still(id)) return; rec = MEM.items.get(id); E.move = null; paintHead(); paintTabs(); }
      catch (e) { toast(`Buzzsprout didn't take it: ${errText(e)}`); }
    };
    return h("div", { class: "card rd-done rise" },
      h("h2", {}, icon("rd-check"), live ? "Published on Buzzsprout" : "Scheduled on Buzzsprout"),
      h("p", {}, `“${bz.title}” on ${showName(rec.item.show)}, ${live ? "went out" : "goes out"} ${fullWhen(bz.publish_at)}.`),
      h("p", { class: "lbl" }, [bz.season != null ? `Season ${bz.season}` : "", bz.episode != null ? `episode ${bz.episode}` : "", bz.pushed_by ? `sent by ${firstName(bz.pushed_by)} ${when(bz.pushed_at)}` : ""].filter(Boolean).join(", ")),
      h("div", { class: "rd-acts" }, page ? h("a", { class: "btn quiet", href: page, target: "_blank", rel: "noopener" }, "Episode page", icon("rd-out")) : null,
        !live && !g.open ? h("button", { type: "button", class: "btn quiet", onclick: () => { g.open = true; paintTabs(); } }, "Change the time") : null),
      !live && g.open ? h("div", { class: "rd-form" },
        h("label", {}, h("span", { class: "lbl" }, "Day"), h("input", { type: "date", min: centralToday(0), value: g.date, oninput: e => { g.date = e.target.value; } })),
        h("label", {}, h("span", { class: "lbl" }, "Time (Central)"), h("input", { type: "time", step: 300, value: g.time, oninput: e => { g.time = e.target.value; } })),
        h("div", { class: "rd-acts wide" }, h("button", { type: "button", class: "btn solid", onclick: move }, "Save the new time"), h("button", { type: "button", class: "btn quiet", onclick: () => { g.open = false; paintTabs(); } }, "Cancel"))) : null);
  }

  // -------------------------------------------------------------- keys, refresh, life
  function onKey(e) {
    if (MEM.screen.kind !== "episode" || !P || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === " ") { e.preventDefault(); P.toggle(); }
    else if (e.key === "m" || e.key === "M") { e.preventDefault(); newMark(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); P.seek(P.cur() - 5); }
    else if (e.key === "ArrowRight") { e.preventDefault(); P.seek(P.cur() + 5); }
  }
  document.addEventListener("keydown", onKey);
  // Other people's marks come in every 30 seconds while the page is open, never under someone's typing
  async function poll() {
    clearTimeout(timer);
    if (!alive) return;
    if (!document.hidden && MEM.screen.kind === "episode" && rec && T().status() === "connected") {
      const busy = el.contains(document.activeElement) && document.activeElement.matches("textarea, input:not([type=range])");
      if (!busy && !E.draft && !E.editMark && E.fixing == null) {
        try {
          const id = rec.item.id, d = await api(`/review/items/${encodeURIComponent(id)}`);
          if (alive && rec?.item.id === id && JSON.stringify(d.marks) !== JSON.stringify(rec.marks)) { rec.marks = d.marks || []; rec.item = d.item; paintMarks(); paintPrompt(); P.ticks(); }
        } catch { /* the next poll tries again */ }
      }
    }
    timer = setTimeout(poll, REFRESH_MS);
  }
  timer = setTimeout(poll, REFRESH_MS);
  const offT = T()?.onChange?.(() => paint());
  paint();
  return {
    el,
    update() {},
    leave() { alive = false; P?.stop(); clearTimeout(timer); offT?.(); document.removeEventListener("keydown", onKey); for (const ev of ["wheel", "touchmove"]) removeEventListener(ev, onUserScroll); },
  };
}

document.head.append(h("style", { id: "rd-style" }, `
.view.rd { gap: 28px }
.rd .btn { font-weight: 400 }
.rd h1 { font-size: 34px; overflow-wrap: anywhere }
.rd-htitle { display: grid; gap: 4px; min-width: 0 } .rd-htitle > .lbl { margin: 0 }
.rd-head-r { display: flex; align-items: center; gap: 12px 16px; flex-wrap: wrap }
.rd-ehead { align-items: flex-start }
.rd-bar { display: flex; flex-wrap: wrap; gap: 12px }
.rd-bar .chip { padding: 10px 16px; font-size: 15px }
.rd-rows { display: grid; gap: 10px }
.rd-row { position: relative; display: grid; grid-template-columns: 190px minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 18px 20px; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); transition: border-color .2s, box-shadow .2s }
.rd-row:hover, .rd-row:focus-within { border-color: var(--rule-strong); box-shadow: 0 6px 20px rgba(45,41,39,.07) }
.rd-rbtn { position: absolute; inset: 0; z-index: 0; border: 0; border-radius: 10px; background: none; cursor: pointer }
.rd-rbtn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
.rd-row > :not(.rd-rbtn) { position: relative; pointer-events: none }
.rd-show { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--muted) } .rd-show::before { content: ""; flex: none; width: 10px; height: 10px; border-radius: 2px; background: var(--c) }
.rd-rmain { display: grid; gap: 3px; min-width: 0 } .rd-rtitle { font-size: 18px; overflow-wrap: anywhere } .rd-rmeta { color: var(--muted); font-size: 14px }
.rd-rside { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; justify-content: flex-end }
.rd-flagn { display: inline-flex; align-items: center; gap: 5px; font-size: 14px; color: var(--muted) } .rd-flagn svg { width: 15px; height: 15px } .rd-flagn.alert { color: var(--alert) }
.rd-status { display: inline-flex; align-items: center; gap: 7px; font-size: 14px } .rd-status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c) }
.rd-statsel { display: flex; align-items: center; gap: 10px } .rd-statsel select { padding: 8px 12px }
.rd-revs { display: flex; gap: 8px; align-items: center; margin: 4px 0 0 } .rd-rev { min-width: 26px; padding: 2px 6px; border: 1px solid var(--rule-strong); border-radius: 3px; text-align: center; font-size: 14px } .rd-rev.cur { background: var(--ink); color: var(--ground); border-color: var(--ink) }
.rd-warn { display: flex; gap: 8px; align-items: flex-start; margin: 0; color: var(--alert); font-size: 15px } .rd-warn svg { flex: none; width: 16px; height: 16px; margin-top: 3px }
.rd-link { display: inline-flex; align-items: center; gap: 5px; color: var(--accent); font-size: 15px } .rd-link svg { width: 14px; height: 14px } .rd-link:hover { text-decoration: underline } .rd-link.alert { color: var(--alert) }
.rd-ts { align-self: start; justify-self: start; padding: 1px 6px; border: 1px solid var(--rule-strong); border-radius: 3px; background: var(--field); color: var(--accent); font-size: 14px; font-variant-numeric: tabular-nums; cursor: pointer; white-space: nowrap } .rd-ts:hover { border-color: var(--accent) }
.rd-issues { border-color: color-mix(in srgb, var(--alert) 45%, var(--rule)); background: color-mix(in srgb, var(--alert) 5%, var(--card)) }
.rd-issues h2 { display: flex; align-items: center; gap: 10px; color: var(--alert); margin-bottom: 14px } .rd-issues h2 svg { width: 20px; height: 20px }
.rd-issues ul { margin: 0; padding-left: 22px; display: grid; gap: 12px }
.rd-issues h2 .rd-n { margin-left: auto; color: var(--muted); font-size: 14px; font-weight: 400 }
.rd-issues.settled { border-color: var(--rule); background: var(--card) } .rd-issues.settled h2 { color: var(--ink) }
.rd-issue { display: grid; gap: 4px } .rd-issue.done .rd-itext { opacity: .55; text-decoration: line-through }
.rd-iacts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px } .rd-iacts .rd-link { font-size: 14px }
.rd-itag { display: inline-flex; align-items: center; gap: 5px; color: var(--muted); font-size: 14px } .rd-itag svg { width: 13px; height: 13px }
.rd-issue.queued .rd-itag { color: var(--accent) }
.rd-inote { margin: 0; padding-left: 10px; border-left: 2px solid var(--accent); font-size: 15px }
.rd-idraft { display: grid; gap: 8px; margin-top: 4px } .rd-idraft textarea { width: 100% }

.rd-player { position: sticky; top: 0; z-index: 20; display: grid; gap: 8px; padding: 16px 20px; border: 1px solid var(--rule-strong); border-radius: 10px; background: var(--card); box-shadow: 0 8px 24px rgba(45,41,39,.08) }
.rd-ctl { display: flex; align-items: center; gap: 12px }
.rd-pbtn { position: relative; display: grid; place-items: center; width: 44px; height: 44px; flex: none; border: 1px solid var(--rule-strong); border-radius: 50%; background: var(--field) } .rd-pbtn svg { width: 20px; height: 20px }
.rd-pbtn.big { width: 52px; height: 52px; background: var(--accent); border-color: var(--accent); color: var(--on-accent) } .rd-pbtn.big svg { width: 22px; height: 22px; fill: currentColor }
.rd-pbtn:disabled { opacity: .4; cursor: default } .rd-pbtn:not(:disabled):hover { border-color: var(--ink) }
.rd-pn { position: absolute; font-size: 9px; font-weight: 600; top: 50%; left: 50%; transform: translate(-50%, -45%) } .rd-pbtn:has(.rd-pn) svg { opacity: .55 }
.rd-track { flex: 1 1 auto; display: grid; gap: 2px; min-width: 120px }
.rd-rangewrap { position: relative; height: 22px; display: flex; align-items: center }
.rd-range { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; margin: 0; border-radius: 3px; background: linear-gradient(var(--accent), var(--accent)) no-repeat left / var(--p, 0%) 100%, color-mix(in srgb, var(--ink) 12%, transparent); cursor: pointer }
.rd-range::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: var(--accent); border: 2px solid var(--card); box-shadow: 0 1px 4px rgba(0,0,0,.25) }
.rd-range:disabled { cursor: default; opacity: .5 }
.rd-ticks { position: absolute; inset: 0; pointer-events: none }
.rd-tick { position: absolute; top: 1px; width: 3px; height: 8px; margin-left: -1px; border-radius: 1px; background: var(--alert) } .rd-tick.listen { top: auto; bottom: 1px; background: var(--cat-5) }
.rd-times { display: flex; justify-content: space-between; font-size: 13px; color: var(--muted) }
.rd-speed { padding: 8px 28px 8px 10px; font-size: 14px }
.rd-markbtn { padding: 11px 18px }
.rd-pfoot { display: flex; align-items: center; gap: 10px 18px; flex-wrap: wrap; min-height: 20px } .rd-keys { font-size: 13px; margin-left: auto } .rd-pstat { font-size: 14px }
.rd-pstat.loading::after { content: ""; display: inline-block; width: 60px; height: 3px; margin-left: 10px; vertical-align: middle; border-radius: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent) 0 0 / 200% 100%; animation: shimmer 1.2s linear infinite }
.rd-bad { color: var(--alert) }
.rd-followbtn { padding: 6px 12px; font-size: 14px } .rd-followbtn svg { width: 14px; height: 14px }
.rd-draft { display: grid; gap: 10px; padding-top: 12px; border-top: 1px solid var(--rule) }
.rd-drafthead { display: flex; align-items: center; gap: 10px 16px; flex-wrap: wrap }
.rd-at { display: inline-flex; align-items: center; gap: 4px } .rd-nudge { width: 26px; height: 26px; border: 1px solid var(--rule-strong); border-radius: 3px; background: none; color: var(--muted) } .rd-nudge:hover { color: var(--ink); border-color: var(--ink) }
.rd-draft textarea { min-height: 64px }
.rd-check { display: inline-flex; align-items: center; gap: 8px; font-size: 14px } .rd-check input { width: 16px; height: 16px; accent-color: var(--accent) }
.rd-drafthead .rd-check { margin-left: auto }
.rd-acts { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap }
.rd-quote { color: var(--muted); overflow-wrap: anywhere }

.rd-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 28px; align-items: start }
.rd-main, .rd-side, .rd-notes, .rd-pub { display: grid; gap: 20px; min-width: 0 }
.rd-tabs { display: flex; flex-wrap: wrap; gap: 8px } .rd-tabs .chip { padding: 9px 15px; font-size: 15px }
.rd .card { padding: 26px 28px }
.rd .card > h2 { margin-bottom: 16px }
.rd .card-head { margin-bottom: 16px }
.rd-n { color: var(--muted); font-weight: 400 }
.rd-mlist { list-style: none; margin: 0; padding: 0; display: grid }
.rd-mark { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; padding: 14px 0; border-top: 1px solid var(--rule) } .rd-mark:first-child { border-top: 0; padding-top: 0 }
.rd-mark.done { opacity: .6 } .rd-mark.done .rd-mnote { text-decoration: line-through }
.rd-mbody { display: grid; gap: 4px; min-width: 0 } .rd-mnote { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere }
.rd-mkind { font-size: 13px; color: var(--muted) } .rd-mwho { font-size: 13px }
.rd-macts { display: flex; gap: 14px } .rd-macts .rd-link { font-size: 14px }
.rd-mark.editing textarea { min-height: 72px }
.rd-prompt .card-head { margin-bottom: 8px }
.rd-ptext { margin: 12px 0 0; padding: 14px 16px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field); font: 13px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere }
.rd-after { margin: 8px 0 0; font-size: 15px }

.rd-tsearch { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; margin-bottom: 6px } .rd-tsearch input { flex: 1 1 240px }
.rd-hitnav { display: inline-flex; gap: 8px } .rd-hitnav .btn { padding: 7px 12px; font-size: 14px }
.rd-thint { font-size: 14px; margin: 0 0 12px }
.rd-turns { display: grid }
.rd-turn { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 18px 14px; margin: 0 -14px; border-radius: 8px; scroll-margin-top: 160px; transition: background-color .25s }
.rd-turn + .rd-turn { border-top: 1px solid var(--rule) } .rd-turn.now, .rd-turn.now + .rd-turn { border-top-color: transparent }
.rd-turn.now { background: var(--tint) }
.rd-turn.flagged { box-shadow: inset 3px 0 0 var(--alert) }
.rd-tmeta { display: flex; align-items: center; gap: 10px }
.rd-spk { display: inline-flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere } .rd-spk::before { content: ""; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--c) }
.rd-tbody { display: grid; gap: 8px; min-width: 0 }
.rd-ttext { max-width: 68ch; font-size: 17.5px; line-height: 1.7; overflow-wrap: anywhere; hyphens: manual; text-wrap: pretty }
.rd-ttext p { margin: 0 } .rd-ttext p + p { margin-top: .85em }
.rd-ttext mark { background: color-mix(in srgb, var(--accent) 22%, transparent); color: inherit; border-radius: 2px }
.rd-tacts { display: flex; align-items: center; gap: 14px; opacity: 0; transition: opacity .15s } .rd-tacts .rd-link { font-size: 14px }
.rd-turn:hover .rd-tacts, .rd-turn:focus-within .rd-tacts, .rd-turn.fixed .rd-tacts, .rd-turn.flagged .rd-tacts { opacity: 1 }
@media (hover: none) { .rd-tacts { opacity: 1 } }
.rd-tag { font-size: 13px; color: var(--cat-8) } .rd-tag.alert { color: var(--alert) }
.rd-orig { margin: 0; font-size: 14px }
.rd-turn.fixing textarea { min-height: 120px; font-size: 16.5px; line-height: 1.65 }

.rd-md { overflow-wrap: anywhere } .rd-md p, .rd-md ul, .rd-md ol, .rd-md blockquote, .rd-md pre { margin: 0 0 12px } .rd-md > :last-child { margin-bottom: 0 }
.rd-md h3 { font-size: 17px; margin: 20px 0 8px } .rd-md h4 { font-size: 15px; margin: 16px 0 6px; color: var(--muted) }
.rd-md ul, .rd-md ol { padding-left: 22px } .rd-md li { margin: 3px 0 } .rd-md li.deep { margin-left: 18px }
.rd-md blockquote { padding-left: 14px; border-left: 3px solid var(--rule-strong); color: var(--muted) }
.rd-md pre, .rd-md code { font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace } .rd-md pre { white-space: pre-wrap; padding: 12px; background: var(--field); border: 1px solid var(--rule); border-radius: 6px }
.rd-md a { color: var(--accent); text-decoration: underline }
.rd-md hr { border: 0; border-top: 1px solid var(--rule); margin: 18px 0 }
.rd-tablewrap { margin: 0 0 12px } .rd-md table { width: 100%; border-collapse: collapse; font-size: 14px } .rd-md th, .rd-md td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--rule); vertical-align: top } .rd-md th { color: var(--muted); font-weight: 600 }
.rd-listen, .rd-ads, .rd-files { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px }
.rd-listen li { display: grid; grid-template-columns: 4.5em minmax(0, 1fr); gap: 12px; align-items: baseline }
.rd-ads li { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline }
.rd-files li { display: grid; grid-template-columns: 170px minmax(0, 1fr) auto; gap: 12px; align-items: baseline } .rd-files code { font-size: 13px; overflow-wrap: anywhere }

.rd-tlist { list-style: none; margin: 0 0 18px; padding: 0; display: grid; gap: 8px }
.rd-title { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 14px; align-items: center; width: 100%; padding: 14px 16px; border: 1px solid var(--rule); border-radius: 8px; background: var(--field); text-align: left }
.rd-title:hover { border-color: var(--rule-strong) } .rd-title.on { border-color: var(--accent); background: var(--tint) }
.rd-radio { width: 18px; height: 18px; border: 2px solid var(--rule-strong); border-radius: 50% } .rd-title.on .rd-radio { border-color: var(--accent); background: radial-gradient(var(--accent) 45%, transparent 50%) }
.rd-ttl { font-size: 17px; overflow-wrap: anywhere } .rd-len { font-size: 13px; color: var(--muted); white-space: nowrap } .rd-len.alert { color: var(--alert) }
.rd-own { display: flex; gap: 10px; flex-wrap: wrap } .rd-own input { flex: 1 1 280px }

.rd-sngrid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; margin-bottom: 16px } .rd-sngrid .lbl { margin: 0 0 8px; font-size: 14px }
.rd-sn { min-height: 380px; font: 14px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace }
.rd-preview { padding: 14px 16px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field); min-height: 380px }

.rd-form { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin: 4px 0 16px }
.rd-form label { display: grid; gap: 6px; align-content: start } .rd-form .wide { grid-column: 1 / -1 } .rd-form label .lbl { font-size: 14px }
.rd-form input[type="number"], .rd-form input[type="time"] { background: var(--field); border: 1px solid var(--rule-strong); border-radius: 6px; padding: 11px 14px; font-size: 15px; min-width: 0; min-height: 46px }
.rd-form .rd-check { display: inline-flex }
.rd-pub .card > .lbl { margin: 0 0 10px; font-size: 14px }
.rd-confirm { display: grid; gap: 10px; margin-top: 16px; padding: 16px 18px; border: 1px solid var(--accent); border-radius: 8px; background: var(--tint) } .rd-confirm p { margin: 0 }
.rd-done h2 { display: flex; align-items: center; gap: 10px } .rd-done h2 svg { width: 22px; height: 22px; color: var(--cat-8) } .rd-done p { margin: 0 0 10px }

@media (max-width: 1080px) { .rd-grid { grid-template-columns: minmax(0, 1fr) } .rd-side { order: -1 } }
@media (max-width: 760px) {
  .rd-row { grid-template-columns: minmax(0, 1fr) } .rd-rside { justify-content: flex-start }
  .rd-player { padding: 12px 14px; gap: 4px } .rd-ctl { flex-wrap: wrap; gap: 8px } .rd-track { order: 5; flex-basis: 100% } .rd-markbtn { margin-left: auto; padding: 10px 14px } .rd-keys { display: none }
  .rd-pbtn { width: 40px; height: 40px } .rd-pbtn.big { width: 48px; height: 48px } .rd-speed { padding: 8px 24px 8px 8px } .rd-pfoot { min-height: 0 }
  .rd-turn { padding: 16px 12px; margin: 0 -12px }
  .rd-ttext { font-size: 17px; line-height: 1.65 }
  .rd-sngrid, .rd-form { grid-template-columns: minmax(0, 1fr) 1fr } .rd-sngrid { grid-template-columns: minmax(0, 1fr) }
  .rd-files li { grid-template-columns: minmax(0, 1fr) }
  .rd .card { padding: 20px }
}
`));

// ---------------------------------------------------------------- the rail: a group of its own, Podcasts first, and the number waiting
function boot() {
  if (!window.MOOS?.tools?.register || !M.addGroup) return void setTimeout(boot, 60);
  M.addGroup("review", "Review Desk", { icon: M.ICONS["group-review"], after: "group:tools" });
  M.addView("review-podcasts", "Podcasts", view, { group: "review", icon: M.ICONS["review-podcasts"] });
  if (Array.isArray(M.hooks?.count)) M.hooks.count.push(() => ({ "review-podcasts": MEM.list ? MEM.list.filter(x => x.status === "new").length : 0 }));
  // the rail's number: once Tools are connected, then every ten minutes while MOOS is open
  const tick = () => { if (T().status() === "connected" && !document.hidden) loadList(); };
  T().ready.then(tick);
  T().onChange(s => { if (s === "connected") tick(); });
  setInterval(tick, 10 * 60e3);
}
boot();
