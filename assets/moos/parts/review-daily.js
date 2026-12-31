// MOOS: Review Desk, Mere O Daily (2026-12-17). The weekday morning email makes itself at 3 PM Central the day before and goes out at
// 6:00 AM unless someone holds it. Here the team reads it, changes it, or holds it, and puts sponsors and CTAs in one day or many. Contract: website/moos/REVIEW-DESK-DAILY.md.
// Data: mo-admin /review/* (kind daily) through the Tools bridge; every call is in API below. mo-kit draws the email and owns Kit.
// The group and its look belong to parts/review-desk.js and the cards to parts/review-digest.js: this view reuses their rd- and dg- rules.
//
// What this page says about Kit comes from data.kit, which is what mo-kit last confirmed. "Held" and "Sent" are only ever said when Kit confirmed them.
const M = window.MOOS;
const { h, put, icon, toast } = M;
const T = () => M.tools;

Object.assign(M.ICONS, {
  "review-daily": '<circle cx="12" cy="13" r="4"/><path d="M12 5V3M5.6 7.6L4.2 6.2M18.4 7.6l1.4-1.4M3 20h18M4 14H2.5M21.5 14H20"/>',
});

const enc = encodeURIComponent;
const SLOW = 180000;  // a save waits for Kit, and for anything already on its way there
const API = {
  list: () => T().api("/review/items?kind=daily"),                                                              // { items: [summary], missing }; missing: the next day, when it should have been made and was not
  get: id => T().api(`/review/items/${enc(id)}`),                                                                // { item }
  save: (id, body) => T().api(`/review/items/${enc(id)}`, { method: "PUT", body, timeout: SLOW }),               // { item }; body.rev is the edits.rev last seen, 409 when behind
  hold: (id, hold) => T().api(`/review/items/${enc(id)}/hold`, { method: "POST", body: { hold }, timeout: SLOW }), // { item }
  populate: () => T().api("/review/daily/populate", { method: "POST", body: {}, timeout: SLOW }),                // { item, created, changed }
  preview: id => T().api(`/review/items/${enc(id)}/preview`, { method: "POST", body: {}, timeout: 60000 }),      // { subject, preview, html }
  plan: () => T().api("/review/daily/plan?days=130"),                                                              // { days: [{ date, id, sponsors, promo }] }, the weekdays to come; id is null until the day is made
  place: (days, set) => T().api("/review/daily/plan", { method: "POST", body: { days, set }, timeout: SLOW }),   // { failed: [{ date, message }] }; set: { sponsorTop, sponsorBottom, promo }, null takes one out
  kit: id => T().api(`/review/items/${enc(id)}/kit`, { timeout: SLOW }),                                         // { kit, item }; a held day is held again first
};
const errText = e => e?.message || "Something went wrong.";
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const longDay = day => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const central = (iso, o) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", ...o });
const clock = iso => central(iso, { hour: "numeric", minute: "2-digit" });
// What was typed as a full https address, "" for nothing, or null
function address(raw) {
  const v = raw.trim();
  if (!v) return "";
  try { const u = new URL(/^[a-z]+:/i.test(v) ? v : `https://${v}`); return u.protocol === "https:" && u.hostname.includes(".") ? u.href : null; } catch { return null; }
}

// ---------------------------------------------------------------- one day, from the item or its row in the list
const SECTIONS = { liturgy: "The Daily Liturgy", podcasts: "Podcasts", spotlight: "The Faith Received" };
const PARTS = { essays: "Essays", ...SECTIONS, reading: SECTIONS.spotlight };
const skipOf = item => ({ essays: [], episodes: [], sections: [], ...item.edits.skip });
// The team's order, then anything that came in after it, as mo-kit's renderer does
const essaysOf = item => { const o = item.edits.order || [], at = e => o.includes(e.id) ? o.indexOf(e.id) : o.length; return [...item.data.essays].sort((a, b) => at(a) - at(b)); };
const factsOf = item => ({ send: item.data.date, sendAt: item.data.sendAt, hold: item.edits.hold === true, kit: item.data.kit || {}, status: item.status,
  essays: essaysOf(item).filter(e => !skipOf(item).essays.includes(e.id)).map(e => e.title) });
// blurbs, sponsors and skip are saved by the entry, so two people can change different ones at once: { <essay id>: words, or null for the
// original }, { <place>: an ad, or null for none } and { <kind>: { <id>: true to leave out } }. fold makes the whole field, which is what the server takes.
const ENTRIES = ["blurbs", "sponsors"];
const fold = (k, was, change) => {
  if (ENTRIES.includes(k)) return Object.fromEntries(Object.entries({ ...was, ...change }).filter(([, v]) => v !== null));
  if (k !== "skip") return change;
  const out = { essays: [], episodes: [], sections: [], ...was };
  for (const [kind, ids] of Object.entries(change)) out[kind] = [...out[kind].filter(id => !(id in ids)), ...Object.keys(ids).filter(id => ids[id])];
  return out;
};
const foldAll = (edits, patch) => Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, fold(k, edits[k], v)]));
const isOver = x => Date.now() >= Date.parse(x.sendAt);
const OK = "var(--cat-8)", GO = "var(--accent)", BAD = "var(--alert)", QUIET = "var(--c-subscriber)";
const NEAR = 15 * 60e3;  // how long before the send time a hold can be too late
/** A day's status: [label, color, why, trouble]. `why` is shown on the day, and as a warning when there's trouble. */
function stateOf(x) {
  const { state, error, also, recheck, plan } = x.kit, at = clock(x.sendAt), said = error ? ` ${error.message}` : "", late = Date.now() - Date.parse(x.sendAt);
  const emails = also ? `${also === 1 ? "Two" : also + 1} emails` : "This email";
  // changed: something was saved that Kit hasn't been asked about. open: that, or the server is due to ask Kit again and hasn't.
  const changed = !!recheck && recheck !== plan, open = changed || (!!recheck && Date.now() >= recheck + (error ? 0 : 70e3)), sure = !error && !open;
  if (state === "sent") return ["Sent", OK, x.hold ? "Kit didn’t take the hold. This one went out." : "", x.hold];
  if (state === "sending") return ["Sending", GO, x.hold ? "Kit didn’t take the hold. This one is going out." : "", x.hold];
  if (late >= 0) {
    if (state === "held" && sure) return x.hold ? ["Held", QUIET, ""] : ["Not sent", BAD, "Kit didn’t release this one.", true];
    if (["draft", "rehearsal"].includes(state) && sure) return ["Not sent", QUIET, ""];
    const trouble = x.hold || !!error || !!also || changed || state !== "scheduled" || late > 600e3;
    return ["Not confirmed", trouble ? BAD : QUIET, `${trouble ? "Kit didn’t say whether this one went out." : "Kit hasn’t said yet whether this one went out."}${also ? ` ${emails} were set to go out that morning.` : ""}${said}`, trouble];
  }
  if (x.hold) {
    if (state === "held" && sure) return ["Held", QUIET, ""];
    if (state === "held" && error) return ["Not confirmed", BAD, `Kit took this hold but can’t be reached to check it. This email could still go out at ${at}.${said}`, true];
    if (state === "scheduled" && !changed) return ["Not held", BAD, `Kit hasn’t taken the hold. ${emails} will still go out at ${at}.${said}`, true];
    return ["Not confirmed", BAD, `Kit hasn’t confirmed the hold. This email could still go out at ${at}.${said}`, true];
  }
  if (state === "rehearsal") return ["Not scheduled", QUIET, "The Daily starts January 1."];
  if (changed) return ["Not confirmed", BAD, state === "held" ? "Kit hasn’t confirmed the release. This email may not go out." : `Kit hasn’t confirmed the latest change. An email could still go out at ${at}.`, true];
  if (state === "held") return ["Still held", BAD, `Kit hasn’t released this email yet.${error?.code === "still_held" ? "" : said}`, true];
  if (state === "scheduled" && also) return [`Scheduled for ${at}`, BAD, `${emails} are set to go out at ${at}. Hold takes off ${also === 1 ? "both" : "all of them"}.`, true];
  if (state === "scheduled") return [open ? "Not confirmed" : `Scheduled for ${at}`, open ? BAD : GO, error ? `Kit hasn’t confirmed the latest version. An email still goes out at ${at}.${said}` : "", !!error];
  if (state === "unknown") return ["Not confirmed", BAD, `Kit hasn’t confirmed this email. It could still go out at ${at}.${said}`, true];
  if (error) return ["Not scheduled", BAD, `Kit didn’t schedule this email.${said}`, true];
  return ["Not scheduled", BAD, state === "draft" ? "Kit has this email with no send time." : "Kit hasn’t been asked yet.", true];
}

// ---------------------------------------------------------------- sponsors and CTAs
// An ad or a CTA is copied into the day from the team's saved ones (Sponsorships & CTAs) or typed here. Only a day someone picks gets one:
// the run dates on a saved ad are for the Weekly Digest.
const text1 = v => String(v ?? "");
const webOnly = v => address(text1(v).trim().replace(/^http:/i, "https:")) || "";
const AD_FIELDS = ["id", "name", "label", "image", "headline", "body", "cta", "href"], CTA_FIELDS = ["title", "body", "label", "url", "image", "who", "id"];
const shaped = (fields, x) => Object.fromEntries(fields.map(k => [k, text1(x[k])]));
const SPONSOR = { one: "sponsor", lib: "mo:sponsorLibrary", pre: "spon_", title: "headline", link: "href", who: "Free readers only",
  blank: () => shaped(AD_FIELDS, { label: "Ministry Partner" }), saved: s => M.emailKit.sponsorTitle(s),
  from: s => shaped(AD_FIELDS, { ...s, image: webOnly(s.image), href: webOnly(s.href) }), to: ({ id, ...ad }) => ad,
  name: ad => [ad.name, ad.headline].filter(Boolean).join(": ") || "New ad",
  fields: [["Name", "name", { maxlength: 200 }], ["Label", "label", { maxlength: 120 }], ["Headline", "headline", { maxlength: 1000 }], ["Text", "body", { rows: 4, maxlength: 5000 }], ["Button", "cta", { maxlength: 200 }], ["Link", "href", { web: true }], ["Image", "image", { web: true }]] };
const CTA = { one: "CTA", lib: "mo:ctaLibrary", pre: "cta_", title: "title", link: "url",
  blank: () => shaped(CTA_FIELDS, { who: "free" }), saved: s => M.emailKit.ctaTitle(s),
  from: s => shaped(CTA_FIELDS, { id: s.id, title: s.headline, body: s.body, label: s.cta, url: webOnly(s.href), image: webOnly(s.image), who: s.slot === "memberThanks" ? "all" : "free" }),
  to: c => ({ headline: c.title, body: c.body, cta: c.label, href: c.url, image: c.image }),
  name: c => c.title || "New CTA",
  fields: [["Title", "title", { maxlength: 300 }], ["Text", "body", { rows: 4, maxlength: 5000 }], ["Button", "label", { maxlength: 200 }], ["Link", "url", { web: true }], ["Image", "image", { web: true }]] };
const SPOTS = { sponsorTop: { ...SPONSOR, color: "var(--cat-1)", label: "Top sponsor", where: "After the first essay" }, sponsorBottom: { ...SPONSOR, color: "var(--cat-5)", label: "Bottom sponsor", where: "Above the CTA" }, promo: { ...CTA, color: "var(--cat-8)", label: "CTA", where: "Near the end" } };
const inSpot = (x, spot) => (spot === "promo" ? x.promo : x.sponsors?.[spot]) || null;
const lacks = (kind, x) => { const no = [x[kind.title] ? "" : `a ${kind.title}`, x[kind.link] ? "" : "a link"].filter(Boolean).join(" and "); return no ? `It needs ${no} before it goes in the email.` : ""; };
// The saved ones are read once for the page, and again when they change here or in Sponsorships & CTAs
let libs = null;
const readLibs = () => libs ||= M.emailKit.refreshLibs().catch(e => { libs = null; throw e; });
const savedOf = kind => M.emailKit.libItems(kind.lib);

// items: each day as the page shows it. base: as the server last gave it. unsaved: text that stays in its box because someone else changed the same field.
// seen: what the server had for each text box when the box was drawn, or last saved from it. A box can sit behind base while someone types in it.
// holds: goes up as a hold or release starts and as it ends, so an answer asked for before that is known to be old.
const MEM = { screen: { kind: "list" }, list: null, listErr: null, missing: null, items: new Map(), base: new Map(), unsaved: new Map(), seen: new Map(), holds: 0, chain: Promise.resolve(), failed: 0, plan: null, planErr: null, weeks: 4, member: false, phone: innerWidth <= 760, resync: null };
const keep = item => {
  const x = { ...item, edits: { ...item.edits, ...foldAll(item.edits, MEM.unsaved.get(item.id) || {}) } };
  MEM.base.set(item.id, item); MEM.items.set(item.id, x); return x;
};
// Only what Kit has, for when the rest of the day on the page is newer than this answer
const withKit = (x, from) => ({ ...x, data: { ...x.data, kit: from.data.kit }, edits: { ...x.edits, hold: from.edits.hold } });
// A patch's text boxes, as [name, what `edits` has for it, what the patch says]. Empty and missing are the same.
const textsIn = (patch, edits) => Object.entries(patch).flatMap(([k, v]) => ENTRIES.includes(k) ? Object.entries(v).map(([e, w]) => [`${k} ${e}`, edits[k]?.[e], w])
  : ["subject", "preview", "note", "promo"].includes(k) ? [[k, edits[k], v]] : []).map(([k, ...two]) => [k, ...two.map(v => JSON.stringify(v || null))]);
const see = (id, patch, edits) => textsIn(patch, edits).forEach(([k, has]) => MEM.seen.set(`${id} ${k}`, has));
const behind = (id, patch, edits) => textsIn(patch, edits).some(([k, has, mine]) => { const was = MEM.seen.get(`${id} ${k}`); return was !== undefined && has !== was && has !== mine; });
const keepKit = from => { const x = MEM.items.get(from.id); if (!x) return keep(from); const y = withKit(x, from); MEM.items.set(y.id, y); return y; };
/** An answer asked for when MEM.holds was `holds`. After a hold or release since then, what it says about Kit is old. */
const newest = (item, holds) => { const x = MEM.items.get(item.id); return holds === MEM.holds || !x ? item : withKit(item, x); };
const noteRow = item => { MEM.list = MEM.list && MEM.list.map(x => x.id === item.id ? { ...x, ...factsOf(item) } : x); lookAgain(); M.refresh(); };  // the list and the rail's number
async function loadList() {
  const { holds } = MEM;
  try {
    const d = await API.list();
    if (holds !== MEM.holds) return loadList();
    MEM.list = d?.items || []; MEM.missing = d?.missing || null; MEM.listErr = null;
  } catch (e) { MEM.listErr = errText(e); }
  lookAgain(); M.refresh();
}
async function tick() { if (T().status() === "connected" && !document.hidden) { await loadList(); MEM.resync?.(); } }
// The server asks Kit again within a minute of kit.recheck. Show what it found.
let again = 0;
function lookAgain() {
  const next = Math.min(...(MEM.list || []).map(x => x.kit.recheck || Infinity));
  clearTimeout(again);
  if (next < Infinity) again = setTimeout(tick, Math.max(60e3, next - Date.now() + 70e3));
}

// The email as one kind of reader gets it. The only conditions in it ask whether the reader is a member, so {% if %} holds what members
// see and {% unless %} what free readers see, at any depth, whatever the condition says. Other Liquid is dropped, and links Kit fills in go nowhere.
function asReader(html, member) {
  const open = [];
  let out = "";
  for (const part of html.split(/(\{%[\s\S]*?%\})/)) {
    const tag = /^\{%-?\s*(\w+)/.exec(part)?.[1], last = open.at(-1);
    if (!tag) { if (open.every(x => x.on)) out += part; }
    else if (tag === "if" || tag === "unless") { const first = (tag === "if") === member; open.push({ first, on: first }); }
    else if (tag === "elsif" && last) last.on = false;
    else if (tag === "else" && last) last.on = !last.first;
    else if (tag === "endif" || tag === "endunless") open.pop();
  }
  return out.replace(/\{\{[\s\S]*?\}\}/g, "#");
}
const page = html => `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data: blob:; style-src 'unsafe-inline'"><meta name="viewport" content="width=device-width, initial-scale=1"><base target="_blank"><style>html,body{margin:0;padding:0}</style></head><body>${html}</body></html>`;

function view() {
  const el = h("div", { class: "view rd dg dy" });
  let alive = true, drawTimer = 0, drawing = 0;
  const W = { busy: "", typing: false, problem: "", blurb: null, spot: null, drawn: null, drawErr: "" };  // spot: the ad or CTA whose form is open
  const late = new Set();  // cards left alone because someone was typing in them, to draw next time
  const boxes = {}, shown = {};  // shown: what each card was last drawn from, so a field being typed in isn't replaced
  const still = id => alive && MEM.screen.id === id;
  let planner = null;  // the list's sponsors and CTAs, kept while the rows above it are redrawn
  const item = () => MEM.items.get(MEM.screen.id);
  const go = screen => { const id = MEM.screen.id; MEM.screen = screen; Object.assign(W, { problem: "", blurb: null, spot: null }); if (screen.kind === "list") { MEM.planErr = null; planner = null; } paint(); scrollTo(0, 0); if (screen.id && screen.id !== id) sync(screen.id); };

  const back = () => h("button", { type: "button", class: "plain rd-link", onclick: () => go({ kind: "list" }) }, "All days");
  const head = (title, up, ...right) => h("div", { class: "head rise" }, h("div", { class: "rd-htitle" }, up, h("h1", {}, title)), h("div", { class: "rd-head-r" }, ...right, T().chip()));
  const status = x => { const [label, c] = stateOf(x); return h("span", { class: "rd-status", style: `--c: ${c}` }, label); };
  const warn = text => h("p", { class: "rd-warn", role: "alert" }, icon("rd-alert"), h("span", {}, text));
  const btn = (label, onclick, o = {}) => h("button", { type: "button", class: "btn quiet", onclick, ...o }, label);
  const failCard = (what, msg, retry) => h("div", { class: "card empty rise" }, h("h2", {}, what), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));

  // Bring an open day up to date once this page's own saves are in, then check it against Kit itself
  async function sync(id) {
    if (!MEM.items.has(id)) return;
    const turn = MEM.chain;
    await turn;
    const { holds } = MEM, old = () => turn !== MEM.chain || holds !== MEM.holds || W.busy;
    // While someone types, the rest of the day waits, so a save from that box still meets anyone else's change
    const show = now => { noteRow(W.typing ? keepKit(now) : keep(now)); if (still(id)) { if (W.typing) paintTop(); else paint(); } };
    try {
      const { item: now } = await API.get(id);
      if (old()) return;
      show(now);
      const { item: checked } = await API.kit(id);
      if (!old()) show(checked);
    } catch (e) { if (still(id)) toast(`Couldn’t check this day: ${errText(e)}`); }
  }
  // Saves go one at a time. The page shows a change at once; a refused one is put right from the server, along with any made on top of it.
  // When someone else saved first, a change to another field goes again. Text they changed too stays in its box until someone picks.
  // patch holds fields, and for blurbs and skip only the entries that changed (fold above).
  // quiet: a text field saves as it loses focus, so the button being clicked must not be redrawn under the pointer.
  const TEXTS = { subject: "subject", preview: "preview text", note: "note", blurbs: "blurb", sponsors: "sponsor", promo: "CTA" };
  const valueOf = (x, k) => JSON.stringify((k === "status" ? x.status : x.edits[k]) ?? null);
  // Someone else changed what this patch changes, and not to the same thing
  const clashes = (k, change, base, theirs) => k === "skip" ? false
    : ENTRIES.includes(k) ? Object.entries(change).some(([id, v]) => { const [now, had, mine] = [theirs.edits[k]?.[id], base.edits[k]?.[id], v].map(x => JSON.stringify(x ?? null)); return now !== had && now !== mine; })
      : valueOf(base, k) !== valueOf(theirs, k) && valueOf(theirs, k) !== JSON.stringify(change ?? null);
  const overlaps = (mine, patch) => Object.keys(patch).some(k => k in mine && (!ENTRIES.includes(k) || Object.keys(patch[k]).some(id => id in mine[k])));
  const joined = (mine = {}, patch) => ({ ...mine, ...patch, ...Object.fromEntries(ENTRIES.filter(k => mine[k] && patch[k]).map(k => [k, { ...mine[k], ...patch[k] }])) });
  function save(patch, { quiet = false, over = false } = {}) {
    const id = MEM.screen.id, was = MEM.items.get(id), since = MEM.failed, { status: st, ...edits } = patch;
    MEM.items.set(id, { ...was, ...(st ? { status: st } : {}), edits: { ...was.edits, ...foldAll(was.edits, edits) } });
    dropUnsaved(id, patch);
    if (quiet) paintCards(true); else paint();
    const job = MEM.chain.then(async () => {
      if (since !== MEM.failed) return;
      const mine = MEM.unsaved.get(id);
      if (mine && overlaps(mine, patch)) return void MEM.unsaved.set(id, joined(mine, patch));
      let { holds } = MEM;
      const leave = (k, theirs) => { MEM.unsaved.set(id, joined(MEM.unsaved.get(id), patch)); toast(`Someone else changed the ${TEXTS[k]} too. Yours isn’t saved.`); return theirs; };
      try {
        let now;
        for (let tries = 0; !now; tries++) {
          const base = MEM.base.get(id);
          if (!over && behind(id, patch, base.edits)) { now = leave(Object.keys(patch)[0], base); break; }
          try { now = (await API.save(id, { ...foldAll(base.edits, patch), rev: base.edits.rev || 0 })).item; see(id, patch, now.edits); }
          catch (e) {
            if (e?.data?.code !== "edit_conflict" || tries > 4) throw e;
            holds = MEM.holds;
            const theirs = (await API.get(id)).item, both = Object.keys(patch).filter(k => clashes(k, patch[k], base, theirs));
            if (both.some(k => !TEXTS[k])) throw e;
            MEM.base.set(id, theirs);
            if (both.length) now = leave(both[0], theirs);
          }
        }
        MEM.base.set(id, now);
        if (job === MEM.chain) noteRow(keep(newest(now, holds)));
        else if (!MEM.unsaved.has(id)) return;
      } catch (e) {
        MEM.failed++;
        toast(e?.data?.code === "edit_conflict" ? "Someone else changed that too. This is theirs." : e?.data?.code === "already_sent" ? e.message : `Couldn’t save: ${errText(e)}`);
        ({ holds } = MEM);
        try { noteRow(keep(newest((await API.get(id)).item, holds))); } catch { MEM.items.delete(id); }
      }
      if (still(id)) paint();
    });
    MEM.chain = job;
    if (!st) scheduleDraw();
    return job;
  }
  function dropUnsaved(id, patch) {
    const left = {};
    for (const [k, v] of Object.entries(MEM.unsaved.get(id) || {})) {
      if (!ENTRIES.includes(k)) { if (!(k in patch)) left[k] = v; continue; }
      const kept = Object.entries(v).filter(([e]) => !(e in (patch[k] || {})));
      if (kept.length) left[k] = Object.fromEntries(kept);
    }
    if (Object.keys(left).length) MEM.unsaved.set(id, left); else MEM.unsaved.delete(id);
  }
  function unsavedNote(id) {
    const mine = MEM.unsaved.get(id); if (!mine) return null;
    const names = Object.keys(mine).map(k => TEXTS[k]).join(" and the ");
    return [warn(`Someone else changed the ${names} too. Yours is still in the box, but it isn’t saved.`), h("div", { class: "dy-acts" },
      btn("Save mine", () => save(MEM.unsaved.get(id), { over: true })), btn("Use theirs", () => { MEM.unsaved.delete(id); keep(withKit(MEM.base.get(id), item())); paint(); }))];
  }
  // Never shown ahead of the answer, because only Kit can say it is held. A hold goes at once; a release waits for the saves before it.
  async function hold(on) {
    const id = MEM.screen.id;
    W.busy = on ? "hold" : "release"; W.problem = ""; paint();
    if (!on) await MEM.chain;
    MEM.holds++;
    try { const { item: now } = await API.hold(id, on); noteRow(keepKit(now)); }
    catch (e) {
      // The answer may be all that was lost, so ask what was saved
      const now = await API.get(id).then(d => keepKit(d.item), () => null), x = now && factsOf(now);
      if (now) noteRow(now);
      if (!x || x.hold !== on) W.problem = on ? `The hold wasn’t saved. ${!x || x.kit.state === "scheduled" ? `This email will still go out at ${clock((x || factsOf(item())).sendAt)}. ` : ""}${errText(e)}` : `The release wasn’t saved. ${errText(e)}`;
    }
    MEM.holds++;
    W.busy = ""; if (still(id)) paint();
  }
  async function populate(from) {
    W.busy = "refresh"; paint();
    await MEM.chain;
    try {
      const d = await API.populate();
      keep(d.item); await loadList();
      if (from !== d.item.id) { W.busy = ""; if (alive && MEM.screen.id === from) go({ kind: "day", id: d.item.id }); }
      else toast(d.changed ? "Refreshed" : "Nothing new");
    } catch (e) { toast(errText(e)); }
    W.busy = ""; paint();
  }

  function paint() {
    if (!alive) return;
    const g = T().gate();
    if (g) return put(el, head("Daily"), g);
    if (MEM.screen.kind === "list") return paintList();
    const id = MEM.screen.id;
    if (MEM.items.has(id)) return paintDay();
    put(el, head("Daily", back()), h("div", { class: "skel" }));
    API.get(id).then(d => { keep(d.item); if (still(id)) { paint(); sync(id); } }, e => still(id) && put(el, head("Daily", back()), failCard("Couldn’t load the day", errText(e), paint)));
  }

  // -------------------------------------------------------------- the days
  function paintList() {
    if (!MEM.list) {
      if (MEM.listErr) return put(el, head("Daily"), failCard("Couldn’t load the days", MEM.listErr, () => { MEM.listErr = null; paint(); }));
      loadList().then(() => MEM.screen.kind === "list" && paint());
      return put(el, head("Daily"), h("div", { class: "skel", style: "height: 64px" }));
    }
    const rows = [...MEM.list].sort((a, b) => b.send.localeCompare(a.send)), next = rows.filter(x => !isOver(x)), past = rows.filter(isOver);
    const cards = list => list.length ? h("div", { class: "rd-rows rise" }, list.map(x => { const [,, why] = stateOf(x); return h("div", { class: "rd-row" },
      h("button", { type: "button", class: "rd-rbtn", "aria-label": `Open ${longDay(x.send)}`, onclick: () => go({ kind: "day", id: x.id }) }),
      h("span", { class: "rd-show", style: "--c: var(--accent)" }, longDay(x.send)),
      h("div", { class: "rd-rmain" }, h("span", { class: "rd-rtitle" }, x.essays[0] || "No essays"), h("span", { class: "rd-rmeta" }, why || [plural(x.essays.length, "essay", "essays"), x.status === "approved" ? "approved" : ""].filter(Boolean).join(", "))),
      h("div", { class: "rd-rside" }, status(x))); })) : null;
    // The planner sits above the days gone by: that list only grows, and anything under it is never seen
    put(el, head("Daily", null, next.length && !MEM.missing ? null : h("button", { type: "button", class: "btn solid", disabled: !!W.busy, onclick: () => populate() }, W.busy ? "Making it" : "Make the next one")),
      MEM.missing ? warn(`The email for ${longDay(MEM.missing)} hasn’t been made. Nothing goes out that morning unless it is.`) : null,
      cards(next), rows.length || MEM.missing ? null : h("div", { class: "card empty rise" }, h("h2", {}, "No emails yet"), h("p", { class: "lbl" }, "Each weekday’s email appears here at 3 PM the day before.")),
      planner ||= makePlanner(), past.length ? h("h2", { class: "dy-past" }, "Past days") : null, cards(past));
  }

  // Sponsors and CTAs for the days to come: a small calendar, weekdays only, with a bar for each ad. A day, a bar or Add opens the panel at the
  // side, where the ad and its days are picked. It stays shut otherwise.
  function makePlanner() {
    const days = () => MEM.plan || [], count = n => plural(n, "day", "days"), noon = d => new Date(`${d}T12:00:00Z`), weekday = d => noon(d).getUTCDay();
    const say = (d, o) => noon(d).toLocaleDateString("en-US", { timeZone: "UTC", ...o }), monthDay = d => say(d, { month: "long", day: "numeric" });
    const picked = new Set(), NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], FIVE = [1, 2, 3, 4, 5];
    const P = { spot: "sponsorTop", ad: null, dirty: false, open: false, busy: false, bad: [], month: "", title: "" }, D = { from: "", to: "", week: new Set(FIVE) };
    const chosen = () => days().filter(d => picked.has(d.date)), filled = () => chosen().filter(d => inSpot(d, P.spot));
    const alike = (d, spot) => JSON.stringify(inSpot(d, spot)), swatch = spot => h("span", { class: "sw", style: `--sw: ${SPOTS[spot].color}` });
    async function load() {
      try { MEM.plan = (await API.plan()).days; MEM.planErr = null; }
      catch (e) { MEM.planErr = errText(e); }
      for (const d of picked) if (!days().some(x => x.date === d)) picked.delete(d);
      if (alive) { draw(); if (side.shown) drawSide(); }
    }

    // ---- the calendar
    const box = h("section", { class: "card dy-plan rise", "aria-labelledby": "dy-plan-h" });
    function draw() {
      const top = h("div", { class: "dy-ptop" }, h("h2", { id: "dy-plan-h" }, "Sponsors and CTAs"),
        h("div", { class: "dy-key" }, Object.entries(SPOTS).map(([k, s]) => h("span", {}, swatch(k), s.label))),
        h("button", { type: "button", class: "btn quiet", "data-k": "add", disabled: !MEM.plan, onclick: () => open() }, "Add"));
      if (!MEM.plan) return put(box, top, MEM.planErr ? [warn(`The days to come couldn’t be read. ${MEM.planErr}`), h("div", {}, btn("Try again", () => { MEM.planErr = null; draw(); load(); }))] : h("div", { class: "skel", style: "height: 120px" }));
      const k = box.contains(document.activeElement) ? document.activeElement.dataset.k : null, weeks = new Map();
      for (const d of days()) { const w = M.emailKit.weekStart(d.date); weeks.set(w, [...(weeks.get(w) || []), d]); }
      const shown = [...weeks.values()].slice(0, MEM.weeks), later = days().slice(shown.flat().length).filter(d => Object.keys(SPOTS).some(s => inSpot(d, s))).length;
      put(box, top, MEM.planErr ? warn(`This may be out of date. ${MEM.planErr}`) : null, P.bad.map(f => warn(`${longDay(f.date)}: ${f.message}`)),
        h("div", { class: "dy-cal" }, h("div", { class: "dy-names", "aria-hidden": "true" }, NAMES.map(n => h("span", {}, n.slice(0, 3)))), shown.map((list, i) => weekRow(list, !i))),
        weeks.size > shown.length ? h("div", { class: "dy-acts" }, btn("Show more weeks", () => { MEM.weeks += 4; draw(); }, { "data-k": "more" }), later ? h("span", { class: "lbl" }, `${count(later)} after these ${later === 1 ? "has" : "have"} a sponsor or CTA`) : null) : null);
      if (k) box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
    }
    // One week: its days as columns, and under the dates one line for each place in use. Days in a row with the same ad share a bar.
    function weekRow(list, first) {
      const bars = Object.keys(SPOTS).flatMap(spot => {
        const runs = [];
        for (const d of list) {
          const last = runs.at(-1);
          if (!inSpot(d, spot)) continue;
          if (last && weekday(d.date) === weekday(last.at(-1).date) + 1 && alike(d, spot) === alike(last[0], spot)) last.push(d); else runs.push([d]);
        }
        return runs.length ? [[spot, runs]] : [];
      });
      return h("div", { class: "dy-wk", role: "group", "aria-label": `Week of ${monthDay(M.emailKit.weekStart(list[0].date))}` },
        list.map((d, i) => { const has = Object.keys(SPOTS).filter(s => inSpot(d, s)); return h("button", { type: "button", class: "dy-dayb", style: `grid-column: ${weekday(d.date)}; grid-row: 1 / ${Math.max(1, bars.length) + 2}`, "data-k": d.date,
          "aria-label": `${longDay(d.date)}. ${has.length ? has.map(s => `${SPOTS[s].label}: ${SPOTS[s].name(inSpot(d, s))}`).join(". ") : "Nothing yet"}`, onclick: () => open([d], has[0]) },
        h("span", {}, say(d.date, (first && !i) || noon(d.date).getUTCDate() <= (weekday(d.date) === 1 ? 3 : 1) ? { month: "short", day: "numeric" } : { day: "numeric" })), h("span", { class: "dy-plus", "aria-hidden": "true" }, "+")); }),
        bars.flatMap(([spot, runs], line) => runs.map(run => { const kind = SPOTS[spot], ad = inSpot(run[0], spot), no = lacks(kind, ad);
          return h("button", { type: "button", class: `dy-bar${no ? " bad" : ""}`, title: kind.name(ad), "data-k": `${spot} ${run[0].date}`, style: `--c: ${kind.color}; grid-column: ${weekday(run[0].date)} / span ${run.length}; grid-row: ${line + 2}`,
            "aria-label": `${kind.label}: ${kind.name(ad)}, ${count(run.length)} from ${longDay(run[0].date)}. ${no}`, onclick: () => open(run, spot) }, h("span", {}, no ? `Not finished: ${kind.name(ad)}` : kind.name(ad))); })));
    }

    // ---- the panel
    const scrim = h("div", { class: "dy-scrim", onclick: () => close() });
    const side = h("aside", { class: "dy dy-side", role: "dialog", "aria-modal": "true", "aria-labelledby": "dy-side-h", tabindex: "-1", onkeydown: e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
      if (e.key !== "Tab") return;
      const all = [...side.querySelectorAll("button, input, select, textarea, summary")].filter(x => !x.disabled && x.offsetParent), end = e.shiftKey ? all[0] : all.at(-1);
      if (document.activeElement === end || (e.shiftKey && document.activeElement === side)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
    } });
    const title = h("h2", { id: "dy-side-h" }), what = h("div", { class: "dy-step" }), pickBox = h("div", { class: "dy-step" }), acts = h("div", { class: "dy-foot" });
    // What every picked day has in this place, when they all have the same
    const same = () => { const all = chosen().map(d => alike(d, P.spot)); return all.length && all.every(x => x === all[0]) ? JSON.parse(all[0]) : null; };
    const changed = () => { if (!P.dirty) { P.ad = same(); drawWhat(); } drawPick(); drawActs(); };
    const flip = list => { const on = !list.every(d => picked.has(d.date)); list.forEach(d => on ? picked.add(d.date) : picked.delete(d.date)); changed(); };

    // The days between two dates that fall on the weekdays ticked. One date alone is that day.
    const between = () => {
      const { from, to } = D, last = days().at(-1)?.date;
      if (!from || !last) return;
      picked.clear();
      if (to && to < from) { toast("The last day is before the first"); return changed(); }
      days().filter(d => d.date >= from && d.date <= (to || from) && D.week.has(weekday(d.date))).forEach(d => picked.add(d.date));
      if (to > last) toast(`Days are open through ${longDay(last)}`); else if (!picked.size && D.week.size) toast("No email goes out on those dates");
      if (picked.size) P.month = chosen()[0].date.slice(0, 7);
      changed();
    };
    const date = (label, k) => h("label", {}, h("span", {}, label), h("input", { type: "date", onchange: e => { D[k] = e.target.value; between(); } }));
    const dates = [date("First day", "from"), date("Last day", "to")];
    const week = NAMES.map((name, i) => h("label", { class: "dy-wday" }, h("input", { type: "checkbox", checked: true, onchange: e => { e.target.checked ? D.week.add(i + 1) : D.week.delete(i + 1); between(); } }), name.slice(0, 3)));
    const range = h("details", { class: "dy-range" }, h("summary", {}, "Pick a range of dates"), h("div", { class: "dy-when" }, dates, h("div", { class: "dy-wdays", role: "group", "aria-label": "Weekdays" }, week)));
    const reset = () => { picked.clear(); D.from = D.to = ""; D.week = new Set(FIVE); dates.forEach(x => { x.querySelector("input").value = ""; }); week.forEach(x => { x.querySelector("input").checked = true; }); };
    put(side, h("button", { type: "button", class: "x dy-x", "aria-label": "Close", onclick: () => close() }, icon("x")), title, what, h("div", { class: "dy-step" }, h("h3", {}, "Days"), pickBox, range), acts);

    let opener = null;
    // With days, on what they have. Without, blank, or back on what was being written when the panel was shut.
    function open(list, spot) {
      if (list || !P.dirty) {
        reset(); Object.assign(P, { spot: spot || "sponsorTop", dirty: false, open: false, title: spot ? "Change a sponsor or CTA" : "Add a sponsor or CTA" }); range.open = false;
        (list || []).forEach(d => picked.add(d.date)); P.ad = same(); P.month = (list?.[0] || days()[0]).date.slice(0, 7);
      }
      opener = document.activeElement?.dataset?.k; side.shown = true; drawSide();
      if (!side.isConnected) document.body.append(scrim, side);
      side.scrollTop = 0; side.getBoundingClientRect();
      scrim.classList.add("on"); side.classList.add("on"); side.focus({ preventScroll: true });
    }
    function close(now) {
      if (!side.shown) return;
      if (now !== true && side.contains(document.activeElement)) document.activeElement.blur();  // a box saves what was typed as it loses focus
      side.shown = false; side.classList.remove("on"); scrim.classList.remove("on");
      const off = () => { if (!side.shown) { side.remove(); scrim.remove(); } };
      if (now === true) return off();
      setTimeout(off, 340);
      if (opener) box.querySelector(`[data-k="${opener}"]`)?.focus({ preventScroll: true });
    }
    box.shut = () => close(true);
    const drawSide = () => { title.textContent = P.title; drawWhat(); drawPick(); drawActs(); };
    function drawWhat() {
      const kind = SPOTS[P.spot];
      put(what, M.chipset(Object.entries(SPOTS).map(([k, s]) => [k, s.label]), P.spot, k => { const both = P.dirty && k !== "promo" && P.spot !== "promo"; P.spot = k; if (!both) { Object.assign(P, { dirty: false, open: false }); P.ad = same(); } drawSide(); }),
        h("p", { class: "lbl" }, [kind.where, kind.who].filter(Boolean).join(". ") + "."),
        editor({ ...kind, none: `Pick a ${kind.one}` }, P.ad, P.open, (x, fresh) => { P.ad = x; P.dirty = true; if (fresh !== undefined) P.open = fresh; drawActs(); }, () => drawWhat(), () => alive && side.shown, on => { P.open = on; drawWhat(); }));
    }
    // A month of weekdays. A weekday's name picks that day all month; a dot marks a day that already has something in this place.
    function drawPick() {
      const k = pickBox.contains(document.activeElement) ? document.activeElement.dataset.k : null, months = [...new Set(days().map(d => d.date.slice(0, 7)))], at = Math.max(0, months.indexOf(P.month));
      const list = days().filter(d => d.date.startsWith(months[at])), all = chosen(), n = all.length, year = Number(months[at].slice(0, 4)), mon = Number(months[at].slice(5)), cells = [];
      for (let i = 1; i <= new Date(Date.UTC(year, mon, 0)).getUTCDate(); i++) { const x = `${months[at]}-${String(i).padStart(2, "0")}`; if (FIVE.includes(weekday(x))) cells.push(x); }
      const step = (by, label) => h("button", { type: "button", class: `x dy-step${by < 0 ? "-back" : "-on"}`, "aria-label": label, "data-k": label, disabled: !months[at + by], onclick: () => { P.month = months[at + by]; drawPick(); } }, icon("back"));
      put(pickBox, h("div", { class: "dy-mhead" }, step(-1, "Month before"), h("span", { "aria-live": "polite" }, say(`${months[at]}-01`, { month: "long", year: "numeric" })), step(1, "Month after")),
        h("div", { class: "dy-month" },
          NAMES.map((name, i) => { const those = list.filter(d => weekday(d.date) === i + 1); return h("button", { type: "button", class: "dy-mname", "data-k": name, disabled: !those.length, "aria-label": `Every ${name} in ${say(`${months[at]}-01`, { month: "long" })}`, onclick: () => flip(those) }, name.slice(0, 3)); }),
          cells.map((x, i) => { const d = list.find(y => y.date === x), has = d && inSpot(d, P.spot); return h("button", { type: "button", class: `dy-mday${has ? " has" : ""}`, style: i ? "" : `grid-column: ${weekday(x)}`, "data-k": x, disabled: !d, "aria-pressed": String(picked.has(x)), "aria-label": `${longDay(x)}${has ? `, has a ${SPOTS[P.spot].one}` : ""}`, onclick: () => flip([d]) }, String(Number(x.slice(8)))); })),
        h("div", { class: "dy-picked" }, h("span", { class: "lbl" }, !n ? "No days picked" : n === 1 ? longDay(all[0].date) : `${count(n)}, ${monthDay(all[0].date)} to ${monthDay(all.at(-1).date)}`),
          n ? h("button", { type: "button", class: "plain rd-link", "data-k": "clear", onclick: () => { reset(); changed(); } }, "Clear") : null, everywhere()));
      if (k) (pickBox.querySelector(`[data-k="${k}"]:not(:disabled)`) || side).focus({ preventScroll: true });
    }
    // From one bar to the whole run: every day with this same ad in this place
    function everywhere() {
      const ad = same(), all = ad && !P.dirty ? days().filter(d => alike(d, P.spot) === JSON.stringify(ad)) : [];
      return all.length > picked.size ? h("button", { type: "button", class: "plain rd-link", "data-k": "every", onclick: () => { all.forEach(d => picked.add(d.date)); changed(); } }, `Pick all ${count(all.length)} with this ${SPOTS[P.spot].one}`) : null;
    }
    // These buttons are changed where they stand: a box saves as it loses focus, and the button being clicked must not be swapped under the pointer
    const hint = h("p", { class: "lbl" }), yes = h("button", { type: "button", class: "btn solid", onclick: () => { const { one } = SPOTS[P.spot]; return !P.ad ? toast(`Pick or write a ${one} first`) : !picked.size ? toast("Pick the days first") : place(P.ad); } });
    const no = btn("", () => place(null, filled()));
    put(acts, hint, h("div", { class: "dy-acts" }, yes, no));
    function drawActs() {
      const n = chosen().length, kind = SPOTS[P.spot], have = filled().length, stale = !P.dirty && P.ad;  // stale: the picked days already have just this
      const note = P.dirty && P.ad && have ? `${have === n ? n === 1 ? "This day already has" : "These days already have" : `${have} of these days already ${have === 1 ? "has" : "have"}`} a ${kind.one} here. Saving replaces it.` : "";
      hint.textContent = note; hint.hidden = !note;
      Object.assign(yes, { textContent: P.busy ? "Saving" : !n ? "Add" : have === n ? `Save to ${count(n)}` : `Add to ${count(n)}`, disabled: P.busy, hidden: !!stale });
      Object.assign(no, { textContent: `Remove from ${count(have)}`, disabled: P.busy, hidden: !have });
    }
    async function place(ad, list = chosen()) {
      const kind = SPOTS[P.spot], spot = P.spot;
      if (P.busy) return;
      if (ad && lacks(kind, ad)) return void toast(lacks(kind, ad));
      P.busy = true; drawActs();
      try {
        const { failed } = await API.place(list.map(d => d.date), { [spot]: ad });
        P.bad = failed || []; P.dirty = false;
        for (const d of list) if (d.id && !MEM.unsaved.has(d.id)) MEM.items.delete(d.id);  // read again when it is opened
        const done = list.length - P.bad.length;
        if (done) toast(ad ? `Added to ${count(done)}` : `Removed from ${count(done)}`);
        P.busy = false; close();
        await load();
        if (list.some(d => d.id)) loadList().then(() => alive && MEM.screen.kind === "list" && !W.typing && paint());
      } catch (e) { toast(`Couldn’t save: ${errText(e)}`); }
      P.busy = false; if (alive && side.shown) drawActs();
    }
    draw(); load(); readLibs().then(() => alive && side.shown && !P.dirty && drawWhat(), () => {});
    return box;
  }

  /**
   * One place's ad or CTA: a menu of the saved ones, and its form. set(value) keeps what was picked or typed, null for none; it
   * answers false to refuse. redraw() draws the card again. here(): whether this is still on the page.
   */
  function editor(kind, value, open, set, redraw, here, toggle) {
    const saved = savedOf(kind), now = value ? { ...value } : null, known = now && saved.find(s => s.id === now.id);
    const opt = (v, label) => h("option", { value: v, selected: v === (now ? "own" : "none") }, label);
    const menu = h("select", { "aria-label": `${kind.label}, saved ones`, onchange: e => {
      const v = e.target.value; if (v === "own") return;
      const x = saved.find(s => s.id === v);
      if (set(v === "none" ? null : v === "new" ? kind.blank() : kind.from(x), v === "new") !== false) redraw();
    } }, opt("none", kind.none || `No ${kind.one}`), now ? opt("own", known ? kind.saved(known) : kind.name(now)) : null, opt("new", `New ${kind.one}`),
      saved.length ? h("optgroup", { label: "Saved" }, [...saved].reverse().filter(s => s !== known).map(s => opt(s.id, kind.saved(s)))) : null);
    if (!now) return menu;
    const pic = h("span", { class: "dy-pic" }), showPic = () => put(pic, now.image ? M.emailKit.pic(now.image) : h("span", { class: "dg-noimg" }));
    showPic();
    const needs = h("p", { class: "lbl" }, lacks(kind, now));
    if (!open) return [menu, h("div", { class: "dg-adrow" }, pic, h("span", { class: "dg-meta" }, h("span", {}, kind.name(now)), lacks(kind, now) ? needs : null), btn("Edit", () => toggle(true), { "aria-label": `Edit the ${kind.label}` }))];
    const keep1 = (k, v) => { const was = now[k]; now[k] = v; if (set({ ...now }) === false) { now[k] = was; return false; } needs.textContent = lacks(kind, now); if (k === "image") showPic(); };
    const one = ([label, k, { web, ...o }]) => field(label, now[k], (v, input) => {
      const next = web ? address(v) : v;
      if (next === null) { toast("That isn’t a full https address"); return false; }
      if (next === now[k]) { input.value = next; return; }
      if (keep1(k, next) === false) return false;
      input.value = next;
    }, { ...o, ...(web && { inputmode: "url", placeholder: "https://" }) });
    const inputs = kind.fields.map(one), img = inputs.at(-1);
    const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/gif,image/webp", hidden: true, "aria-label": "Image file" }), up = btn("Upload an image", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files?.[0]; if (!f) return;
      up.disabled = true; up.textContent = "Uploading";
      const url = await M.emailKit.upload(f), input = img.querySelector("input");
      up.disabled = false; up.textContent = "Upload an image"; file.value = "";
      if (url && here() && input.isConnected) { input.value = url; input.dispatchEvent(new Event("change")); }
    });
    // The saved copy, for next time. Its run dates are the Weekly Digest's and stay as they are.
    const store = btn(known ? `Update the saved ${kind.one}` : `Save this ${kind.one} for later`, async () => {
      if (lacks(kind, now)) return void toast(lacks(kind, now).replace("goes in the email", "is saved"));
      const id = known ? known.id : M.emailKit.newLibId(kind.pre);
      store.disabled = true;
      try {
        await M.emailKit.commitList(kind.lib, list => known ? list.map(s => s.id === id ? { ...s, ...kind.to(now) } : s) : [...list, { id, ...kind.to(now) }]);
        if (!known && here()) { now.id = id; set({ ...now }); }
        toast(known ? "The saved copy is updated" : "Saved");
        if (here() && !W.typing) redraw();
      } catch (e) { toast(`Couldn’t save: ${errText(e)}`); }
      store.disabled = false;
    });
    const who = !("who" in now) ? null : h("div", { class: "dy-who", role: "group", "aria-label": "Who gets it" }, M.chipset([["free", "Free readers"], ["all", "Everyone"]], now.who || "free", v => { if (keep1("who", v) !== false) redraw(); }));
    return [menu, who, h("div", { class: "rd-form dg-form" }, inputs), needs, h("div", { class: "dy-acts" }, file, up, store, toggle ? btn("Done", () => toggle(false)) : null)];
  }

  // -------------------------------------------------------------- one day
  // The page is built once a day and its cards redrawn in place, so the preview keeps its scroll
  function paintDay() {
    const it = item(), label = document.activeElement?.getAttribute?.("aria-label");
    if (!el.contains(boxes.stage) || boxes.day !== it.id) {
      boxes.day = it.id; W.drawn = null; W.drawErr = "";
      for (const k of ["words", "essays", "sections", "sponsors", "promo"]) { boxes[k] = h("section", { class: "card dg-card" }); delete shown[k]; }
      delete shown.top; late.clear();
      boxes.top = h("div", { class: "dg-top" });
      boxes.fields = h("fieldset", { class: "rd-main dy-fields" }, boxes.words, boxes.essays, boxes.sections, boxes.sponsors, boxes.promo);
      makeStage();
      put(el, boxes.top, h("div", { class: "dg-grid" }, boxes.fields, boxes.stage));
      fit();
    }
    readLibs().catch(() => {});  // the cards are drawn again when they come (onLibs)
    paintTop(); paintCards();
    if (label && !el.contains(document.activeElement)) [...el.querySelectorAll("[aria-label]")].find(x => x.getAttribute("aria-label") === label)?.focus({ preventScroll: true });
    const key = drawnFrom(it);
    if (W.drawn?.key !== key) scheduleDraw();
  }
  const drawnFrom = ({ data }) => JSON.stringify([data.essays, data.liturgy, data.episodes, data.spotlight, data.reading]);
  // "liturgy: what went wrong", in words. data.kept names the parts that came from the last good read.
  function problemOf(it, text) {
    const [, part, what] = /^(\w+): (.*)$/s.exec(text) || [];
    if (!PARTS[part]) return text;
    return `${PARTS[part]}: ${what}${it.data.kept?.includes(part) ? ". The last one read is still in this email." : ""}`;
  }
  function paintTop() {
    const it = item(), x = factsOf(it), over = isOver(x), [label,, why, trouble] = stateOf(x), busy = !!W.busy, approved = it.status === "approved", sendAt = Date.parse(x.sendAt);
    boxes.fields.disabled = over;
    const held = label === "Held", retry = x.hold && !held, stuck = !x.hold && x.kit.state === "held", near = !held && !over && sendAt - Date.now() <= NEAR;
    // Left alone when nothing in it changed, so a background read can't take a button away in the middle of a press
    const key = JSON.stringify([T().status(), stateOf(x), x.hold, held, stuck, near, approved, over, W.busy, W.problem, it.data.errors, Object.keys(MEM.unsaved.get(it.id) || {})]);
    if (shown.top === key && boxes.top.firstChild) return;
    shown.top = key;
    put(boxes.top, head(longDay(x.send), back(), status(x)),
      W.problem ? warn(W.problem) : why ? trouble ? warn(why) : h("p", { class: "dy-why" }, why) : null,
      over ? null : unsavedNote(it.id),
      it.data.errors.map(e => warn(problemOf(it, e))),
      over ? null : h("div", { class: "dy-acts" },
        retry ? h("button", { type: "button", class: "btn solid", disabled: busy, onclick: () => hold(true) }, W.busy === "hold" ? "Holding" : "Hold again") : null,
        stuck ? btn(W.busy === "release" ? "Releasing" : "Release again", () => hold(false), { disabled: busy }) : null,
        x.hold ? btn(W.busy === "release" ? "Releasing" : held ? "Release" : "Cancel the hold", () => hold(false), { disabled: busy }) : btn(W.busy === "hold" ? "Holding" : "Hold", () => hold(true), { disabled: busy }),
        near ? h("span", { class: "lbl" }, `A hold after ${clock(sendAt - 300e3)} may not reach Kit in time.`) : null,
        btn(approved ? "Undo approval" : "Approve", () => save({ status: approved ? "new" : "approved" }), { disabled: busy }),
        btn(W.busy === "refresh" ? "Refreshing" : "Refresh", () => populate(it.id), { disabled: busy }),
        approved ? h("span", { class: "rd-status", style: `--c: ${OK}` }, "Approved") : null));
  }
  // Redraw the cards whose own data changed. quiet only records what they show now, because the field already shows it.
  function paintCards(quiet) {
    const { data, edits } = item();
    for (const [k, from, draw] of [
      ["words", [edits.subject, edits.preview, edits.note], paintWords], ["essays", [data.essays, edits.order, edits.skip?.essays, edits.blurbs, W.blurb], paintEssays],
      ["sections", [data.liturgy, data.episodes, data.spotlight, data.reading, edits.skip], paintSections], ["sponsors", [edits.sponsors, W.spot, savedOf(SPONSOR)], paintSponsors], ["promo", [edits.promo, W.spot, savedOf(CTA)], paintPromo],
    ]) {
      const key = JSON.stringify(from);
      if (shown[k] === key) continue;
      if (W.typing && boxes[k].contains(document.activeElement)) { late.add(k); continue; }
      if (quiet && late.has(k)) continue;
      if (!quiet) { draw(); late.delete(k); }
      shown[k] = key;
    }
  }

  // A text field that saves when it is left. set(value) returns false to put the old words back.
  function field(label, value, set, { rows, aria, ...o } = {}) {
    const input = h(rows ? "textarea" : "input", { ...(rows ? { rows } : { type: "text" }), "aria-label": aria, ...o });
    input.value = value;
    input.addEventListener("input", () => { W.typing = true; });
    input.addEventListener("blur", () => { W.typing = false; });
    input.addEventListener("change", () => { W.typing = false; if (set(input.value.trim(), input) === false) input.value = value; else value = input.value; });
    return h("label", { class: "wide" }, label ? h("span", { class: "lbl" }, label) : null, input);
  }
  function paintWords() {
    const { edits, id } = item(); see(id, { subject: "", preview: "", note: "" }, MEM.base.get(id).edits);
    const one = (label, k, o) => field(label, edits[k] || "", v => { save({ [k]: v }, { quiet: true }); }, o);
    put(boxes.words, h("h2", {}, "Subject and note"), h("div", { class: "rd-form dg-form" },
      one("Subject", "subject", { maxlength: 255, placeholder: W.drawn?.subject }), one("Preview text", "preview", { maxlength: 255, placeholder: W.drawn?.preview }), one("Note at the top", "note", { rows: 4, maxlength: 5000 })));
  }

  const check = (on, label, onchange) => h("label", { class: "dy-check" }, h("input", { type: "checkbox", checked: on, "aria-label": `Include ${label}`, onchange }));
  const flip = (kind, id) => save({ skip: { [kind]: { [id]: !skipOf(item())[kind].includes(id) } } });
  function paintEssays() {
    const it = item(), list = essaysOf(it), off = skipOf(it).essays, ids = list.map(e => e.id);
    const move = (i, to) => { ids.splice(to, 0, ids.splice(i, 1)[0]); save({ order: ids }); };
    put(boxes.essays, h("h2", {}, "Essays"), list.length ? h("ul", { class: "dg-items" }, list.map((e, i) => h("li", { class: off.includes(e.id) ? "off" : "" },
      check(!off.includes(e.id), e.title, () => flip("essays", e.id)), e.image ? M.emailKit.pic(e.image) : h("span", { class: "dg-noimg" }),
      h("span", { class: "dg-meta" }, h("a", { href: /^https:/.test(e.url) ? e.url : null, target: "_blank", rel: "noopener noreferrer" }, e.title), h("span", { class: "lbl" }, [e.byline, e.scheduled ? `publishes ${central(e.published_at, { weekday: "long", hour: "numeric", minute: "2-digit" })}` : ""].filter(Boolean).join(", "))),
      h("span", { class: "dg-move" }, h("button", { type: "button", class: "plain", disabled: i === 0, "aria-label": `Move ${e.title} up`, onclick: () => move(i, i - 1) }, icon("eb-up2")),
        h("button", { type: "button", class: "plain", disabled: i === list.length - 1, "aria-label": `Move ${e.title} down`, onclick: () => move(i, i + 1) }, icon("eb-down2"))),
      blurb(e)))) : h("p", { class: "lbl" }, "No essays since the last email."));
  }
  function blurb(e) {
    const own = item().edits.blurbs || {}, words = own[e.id] ?? e.blurb, open = on => { W.blurb = on ? e.id : null; paintCards(); };
    if (W.blurb !== e.id) return h("div", { class: "dy-blurb" }, words ? h("p", {}, words) : null, h("button", { type: "button", class: "plain rd-link", "aria-label": `Rewrite the blurb for ${e.title}`, onclick: () => { open(true); el.querySelector(".dy-blurb textarea")?.focus(); } }, words ? "Rewrite" : "Write a blurb"));
    see(item().id, { blurbs: { [e.id]: "" } }, MEM.base.get(item().id).edits);
    const original = btn("Use the original", () => { W.blurb = null; set(e.blurb); });
    const offer = v => { original.style.display = v === e.blurb ? "none" : ""; };
    const set = (v, o) => { offer(v); save({ blurbs: { [e.id]: v === e.blurb ? null : v } }, o); };
    offer(words);
    return h("div", { class: "dy-blurb" }, field("", words, v => { set(v, { quiet: true }); }, { rows: 4, maxlength: 2000, aria: `Blurb for ${e.title}` }),
      h("div", { class: "dy-acts" }, btn("Done", () => open(false)), original));
  }

  // The Daily Liturgy and The Faith Received are in every email, so one that didn't come in is a warning. Podcasts run only when one is new.
  function paintSections() {
    const it = item(), { sections, episodes: quiet } = skipOf(it), { liturgy, episodes, spotlight, reading } = it.data;
    const row = (k, ...lines) => h("li", { class: sections.includes(k) ? "off" : "" }, check(!sections.includes(k), SECTIONS[k], () => flip("sections", k)),
      h("span", { class: "dg-meta" }, h("span", {}, SECTIONS[k]), lines.map(t => typeof t === "string" ? h("span", { class: "lbl" }, t) : t)));
    const missing = k => h("li", { class: "none" }, warn(`${SECTIONS[k]} didn’t come in. It isn’t in this email.`));
    put(boxes.sections, h("h2", {}, "Sections"), h("ul", { class: "dg-items dy-sections" },
      liturgy ? row("liturgy", liturgy.title) : missing("liturgy"),
      !episodes.length ? h("li", { class: "none" }, h("span", { class: "dg-meta" }, h("span", {}, SECTIONS.podcasts), h("span", { class: "lbl" }, "No new episodes"))) : row("podcasts", ...(episodes.length === 1 ? [`${episodes[0].label}: ${episodes[0].title}`] : [])),
      episodes.length > 1 && !sections.includes("podcasts") ? episodes.map(e => h("li", { class: `dy-ep${quiet.includes(e.id) ? " off" : ""}` }, check(!quiet.includes(e.id), e.title, () => flip("episodes", e.id)), h("span", { class: "dg-meta" }, h("span", {}, e.title), h("span", { class: "lbl" }, e.label)))) : null,
      reading ? row("spotlight", [reading.author, reading.work].filter(Boolean).join(", "), h("p", { class: "dy-passage" }, reading.excerpt || reading.text)) : spotlight.length ? row("spotlight", ...spotlight.map(w => [w.title, w.author].filter(Boolean).join(", "))) : missing("spotlight")));
  }

  // One place in this day's email, saved as it changes
  function spotOf(spot) {
    const kind = SPOTS[spot], { id, edits } = item(), promo = spot === "promo", patch = v => promo ? { promo: v } : { sponsors: { [spot]: v } }, value = inSpot(edits, spot) || (W.spot?.new === spot ? W.spot.ad : null);
    see(id, patch(null), MEM.base.get(id).edits);
    const set = (x, fresh) => {
      const had = !!inSpot(item().edits, spot);
      if (!x) { W.spot = null; if (had) save(patch(null)); return; }
      if (fresh) { if (had) save(patch(null)); W.spot = { open: spot, new: spot, ad: x }; return; }
      // Held here until it has a title, which is when there is something to save
      if (!x[kind.title]) { if (had) { toast(`It needs a ${kind.title}. Pick “No ${kind.one}” to take it out.`); return false; } if (W.spot) W.spot.ad = x; return; }
      const open = W.spot?.open === spot;
      W.spot = open ? { open: spot } : null;
      save(patch(x), { quiet: open });
    };
    return editor(kind, value, W.spot?.open === spot, set, () => paintCards(), () => still(id), on => { W.spot = on ? { open: spot } : null; paintCards(); if (on) boxes[promo ? "promo" : "sponsors"].querySelector(".dg-form input")?.focus(); });
  }
  function paintSponsors() {
    put(boxes.sponsors, h("h2", {}, "Sponsors ", h("span", { class: "rd-n" }, SPONSOR.who)), ["sponsorTop", "sponsorBottom"].map(spot => h("section", { class: "dg-ad", "aria-label": SPOTS[spot].label },
      h("h3", {}, SPOTS[spot].label.replace(" sponsor", ""), " ", h("span", { class: "lbl" }, SPOTS[spot].where)), spotOf(spot))));
  }
  function paintPromo() { put(boxes.promo, h("h2", {}, "CTA ", h("span", { class: "rd-n" }, item().edits.promo?.who === "all" ? "Everyone" : "Free readers only")), spotOf("promo")); }

  // -------------------------------------------------------------- the email
  // No scripts run in the frame. It shares this page's origin only so the desktop app can hand it pictures.
  const WIDTH = { phone: 390, desktop: 700 };
  let watch;
  function makeStage() {
    boxes.frame = h("iframe", { class: "dg-frame", title: "Email preview", sandbox: "allow-same-origin allow-popups allow-popups-to-escape-sandbox" });
    boxes.bar = h("div", { class: "dg-bar" });
    boxes.wrap = h("div", { class: "dy-wrap" }, boxes.frame);
    boxes.note = h("div", { class: "dy-note" });
    boxes.stage = h("section", { class: "dg-stage", "aria-label": "Preview" }, boxes.bar, boxes.note, boxes.wrap);
    watch?.disconnect(); watch = new ResizeObserver(fit); watch.observe(boxes.wrap);
    paintBar();
  }
  function paintBar() {
    put(boxes.bar, M.chipset([["free", "Free"], ["member", "Member"]], MEM.member ? "member" : "free", k => { MEM.member = k === "member"; paintBar(); paintStage(); }),
      M.chipset([["desktop", "Desktop"], ["phone", "Phone"]], MEM.phone ? "phone" : "desktop", k => { MEM.phone = k === "phone"; paintBar(); fit(); }));
  }
  // Drawn at its real width, then shrunk to the space there is
  function fit() {
    const wide = boxes.wrap.clientWidth, high = boxes.wrap.clientHeight, w = MEM.phone ? WIDTH.phone : Math.max(WIDTH.desktop, wide), by = Math.min(1, wide / w);
    Object.assign(boxes.frame.style, { width: `${w}px`, height: `${high / by}px`, transform: `scale(${by})`, marginLeft: `${Math.max(0, (wide - w) / 2)}px` });
  }
  function scheduleDraw() { clearTimeout(drawTimer); drawTimer = setTimeout(redraw, 200); }
  async function redraw() {
    const id = MEM.screen.id, n = ++drawing;
    if (!still(id) || !item()) return;
    await MEM.chain;
    if (n !== drawing || !still(id) || !item()) return;
    const key = drawnFrom(item());
    try { const d = await API.preview(id); if (n !== drawing || !still(id)) return; W.drawn = { key, ...d }; W.drawErr = ""; }
    catch (e) { if (n !== drawing || !still(id)) return; W.drawErr = errText(e); }
    paintStage();
  }
  function paintStage() {
    const d = W.drawn;
    put(boxes.note, W.drawErr ? [warn(`The preview couldn’t be drawn. ${W.drawErr}`), btn("Try again", redraw)] : null,
      d ? [h("p", { class: "dg-subject" }, d.subject), h("p", { class: "lbl" }, d.preview)] : null);
    if (!d) return;
    for (const [i, k] of ["subject", "preview"].entries()) { const input = boxes.words.querySelectorAll("input")[i]; if (input && !item().edits[k]) input.placeholder = d[k]; }
    const frame = boxes.frame, top = frame.contentWindow?.scrollY || 0;
    frame.onload = () => { if (!frame.contentDocument) return; M.emailKit.hydrate(frame.contentDocument); frame.contentWindow.scrollTo(0, top); };
    frame.srcdoc = page(asReader(d.html, MEM.member));
  }

  const off = T().onChange(paint), resync = () => MEM.screen.id ? sync(MEM.screen.id) : W.typing ? null : paint();
  const offLibs = M.emailKit.onLibs(() => { if (alive && MEM.screen.id && item() && el.contains(boxes.stage)) paintCards(); });
  MEM.resync = resync;
  // The send time, and the minutes before it, change what the day says without anything being loaded
  const minute = setInterval(() => { if (alive && !document.hidden && MEM.items.has(MEM.screen.id) && el.contains(boxes.stage) && !T().gate()) paintTop(); }, 10e3);
  paint();
  if (MEM.screen.id) sync(MEM.screen.id);
  return { el, update() {}, leave() { alive = false; planner?.shut(); if (MEM.resync === resync) MEM.resync = null; clearTimeout(drawTimer); clearInterval(minute); watch?.disconnect(); off?.(); offLibs?.(); } };
}

document.head.append(h("style", { id: "dy-style" }, `
.dy-why { margin: 0; color: var(--muted) }
.dy-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px } .dy .btn { min-height: 44px }
.dy-fields { min-width: 0; margin: 0; padding: 0; border: 0 } .dy-fields:disabled { opacity: .7 }
.dy .dg-form { grid-template-columns: minmax(0, 1fr) } .dy .dg-form label { display: grid; gap: 6px } .dy .dg-form input, .dy-blurb textarea { width: 100% } .dy .rd-link { min-height: 44px }
.dy .dg-items li { grid-template-columns: 32px 64px minmax(0, 1fr) auto; align-items: start } .dy .dg-items.dy-sections li.none, .dy .dg-items li.none { grid-template-columns: minmax(0, 1fr) } .dy .dg-items.dy-sections li { grid-template-columns: 32px minmax(0, 1fr) } .dy .dg-items li.dy-ep { margin-left: 32px }
.dy-check { display: grid; place-items: center; width: 44px; height: 44px; margin: -8px 0 0 -13px; cursor: pointer } .dy .dy-check input { width: 20px; height: 20px }
.dy .dg-move { grid-row: 1 / span 2; grid-column: 4 } .dy .dg-move button { width: 44px; height: 44px }
.dy .dg-items li.off .dy-blurb > p { opacity: .45 }
.dy-blurb { grid-column: 3; display: grid; gap: 10px; justify-items: start } .dy-blurb > label { width: 100% } .dy-blurb > p { margin: 0; font-size: 15px; line-height: 1.5; overflow-wrap: anywhere }
.dy-passage { margin: 6px 0 0; font-size: 15px; line-height: 1.5; overflow-wrap: anywhere } .dy .dg-items li.off .dy-passage { opacity: .45 }
.dy select { width: 100%; min-width: 0; min-height: 46px } .dy .dg-adrow p { margin: 0 } .dy .dg-ad h3 .lbl { font-weight: 400 } .dy-pic img, .dy-pic .dg-noimg { display: block; width: 64px; height: 48px; border-radius: 5px; object-fit: cover }
.dy-plan { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); padding: 24px 28px } .dy-past { margin: 14px 0 0 } .dy .dy-plan h2 { margin: 0 }
.dy-ptop { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 24px } .dy-ptop .btn { margin-left: auto } .dy-key { display: flex; flex-wrap: wrap; gap: 4px 18px; color: var(--muted); font-size: 14px } .dy-key span { display: inline-flex; align-items: center; gap: 7px } .dy-key .sw { width: 10px; height: 10px; border-radius: 2px; background: var(--sw) }
.dy-cal { border: 1px solid var(--rule); border-radius: 8px; overflow: hidden } .dy-names { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); color: var(--muted); font-size: 14px } .dy-names span { padding: 8px 12px }
.dy-wk { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); grid-template-rows: 36px; grid-auto-rows: 30px; align-items: center; margin-right: -1px; padding-bottom: 8px; border-top: 1px solid var(--rule); background: linear-gradient(to right, var(--rule) 1px, transparent 1px) -1px 0 / 20% 100% }
.dy-dayb { align-self: stretch; display: flex; justify-content: space-between; align-items: flex-start; margin: 0 0 -8px; padding: 8px 12px; border: 0; background: none; font-size: 15px; text-align: left; cursor: pointer } .dy-dayb:hover { background: var(--tint) } .dy-dayb:focus-visible, .dy-bar:focus-visible { outline: 2px solid var(--ring); outline-offset: -2px }
.dy-plus { color: var(--muted); opacity: .55 } .dy-dayb:hover .dy-plus { color: var(--accent); opacity: 1 }
.dy-bar { position: relative; height: 26px; margin: 0 6px; padding: 0 9px; border: 0; border-left: 3px solid var(--c); border-radius: 3px; background: color-mix(in srgb, var(--c) 16%, var(--card)); font-size: 14px; text-align: left; cursor: pointer; min-width: 0 } .dy-bar span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis } .dy-bar:hover { background: color-mix(in srgb, var(--c) 28%, var(--card)) } .dy-bar.bad { color: var(--alert) }
.dy-scrim { position: fixed; inset: 0; z-index: 44; background: color-mix(in srgb, var(--ink) 22%, transparent); opacity: 0; transition: opacity .3s } .dy-scrim.on { opacity: 1 }
.dy-side { position: fixed; z-index: 45; top: 0; right: 0; bottom: 0; width: min(480px, 100vw); overflow-y: auto; overscroll-behavior: contain; display: grid; align-content: start; grid-template-columns: minmax(0, 1fr); gap: 24px; padding: 28px 32px 0; background: var(--card); border-left: 1px solid var(--rule); box-shadow: -18px 0 50px rgba(45, 41, 39, .14); transform: translateX(104%); transition: transform .34s cubic-bezier(.2, .7, .2, 1) } .dy-side.on { transform: none } .dy-side:focus { outline: none }
.dy-side h2 { margin: 0; padding-right: 44px; font-size: 24px } .dy-side h3 { margin: 0; font-size: 17px; font-weight: 600 } .dy-side p { margin: 0 } .dy-x { position: absolute; top: 18px; right: 18px; width: 44px; height: 44px } .dy-side .dg-adrow { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: 14px; align-items: center } .dy-side input[type="url"], .dy-side input:not([type]) { width: 100% }
.dy-step { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr) }
.dy-mhead { display: flex; justify-content: space-between; align-items: center } .dy-mhead .x { width: 44px; height: 44px } .dy-mhead .x:disabled { opacity: .3 } .dy-step-on svg { transform: rotate(180deg) }
.dy-month { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px } .dy-month button { position: relative; min-height: 44px; border: 1px solid transparent; border-radius: 4px; background: none; font-size: 15px; cursor: pointer } .dy-month .dy-mname { color: var(--muted); font-size: 14px } .dy-month button:hover { border-color: var(--rule-strong) } .dy-month button:disabled { opacity: .35; pointer-events: none }
.dy-month .dy-mday[aria-pressed="true"] { background: var(--accent); color: var(--on-accent) } .dy-mday.has::after { content: ""; position: absolute; left: 50%; bottom: 6px; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: currentColor }
.dy-picked { display: flex; flex-wrap: wrap; align-items: center; gap: 0 18px; min-height: 44px }
.dy-range summary { min-height: 44px; display: flex; align-items: center; color: var(--accent); font-size: 15px; cursor: pointer } .dy-range summary::-webkit-details-marker { display: none } .dy-when { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px } .dy-when > label { display: grid; gap: 6px; font-size: 15px } .dy-when input[type="date"] { width: 100%; min-height: 46px }
.dy-wdays { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0 16px } .dy-wday { display: flex; align-items: center; gap: 7px; min-height: 44px; font-size: 15px; cursor: pointer } .dy-wday input { width: 20px; height: 20px; accent-color: var(--accent) }
.dy-foot [hidden] { display: none } .dy-foot { position: sticky; bottom: 0; display: grid; gap: 10px; margin: 0 -32px; padding: 16px 32px max(18px, env(safe-area-inset-bottom, 0px)); background: var(--card); border-top: 1px solid var(--rule) }
.dy-note { display: grid; gap: 4px } .dy-note:empty { display: none } .dy-note p { margin: 0; overflow-wrap: anywhere } .dy-note .btn { justify-self: start } .dy .dg-subject { font-size: 18px }
.dy-wrap { height: min(72vh, 900px); overflow: hidden; border: 1px solid var(--rule); border-radius: 10px; background: var(--tint) } .dy-wrap .dg-frame { display: block; border: 0; border-radius: 0; transform-origin: 0 0 } .dy .chip { min-height: 44px }
@media (max-width: 1080px) { .dy .dg-stage { order: -1 } }
@media (max-width: 760px) { .dy .dg-items li { grid-template-columns: 32px 56px minmax(0, 1fr) 44px } .dy-blurb { grid-column: 1 / 4 }
  .dy-plan { padding: 18px 14px } .dy-key { order: 3; width: 100% } .dy-bar span { text-overflow: clip } .dy-names span { padding: 8px 6px } .dy-dayb { padding: 8px 6px; font-size: 14px } .dy-bar { margin: 0 3px; padding: 0 5px; font-size: 13px }
  .dy-side { width: 100vw; z-index: 63; padding: max(18px, env(safe-area-inset-top, 0px)) 18px 0 } .dy-foot { margin: 0 -18px; padding-left: 18px; padding-right: 18px } }
@media (prefers-reduced-motion: reduce) { .dy-side, .dy-scrim { transition: none } }
`));

(function boot() {
  if (!M.tools?.register || !M.ICONS["group-review"] || !M.emailKit) return void setTimeout(boot, 60);
  M.addView("review-daily", "Daily", view, { group: "review", icon: M.ICONS["review-daily"] });
  // the rail's number: emails still to go out that Kit doesn't have right, and a next one nobody made
  if (Array.isArray(M.hooks?.count)) M.hooks.count.push(() => ({ "review-daily": (MEM.list || []).filter(x => !isOver(x) && stateOf(x)[3]).length + (MEM.missing ? 1 : 0) }));
  T().ready.then(tick);
  T().onChange(s => { if (s === "connected") tick(); });
  setInterval(tick, 10 * 60e3);
  document.addEventListener("visibilitychange", tick);
})();
