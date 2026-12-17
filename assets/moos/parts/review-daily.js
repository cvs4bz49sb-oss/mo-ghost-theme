// MOOS: Review Desk, Mere O Daily (2026-12-17). The weekday morning email makes itself at 3 PM Central the day before and goes out at
// 6:15 AM unless someone holds it. Here the team reads it, changes it, or holds it. Contract: website/moos/REVIEW-DESK-DAILY.md.
// Data: mo-admin /review/* (kind daily) through the Tools bridge; every call is in API below. mo-kit draws the email and owns Kit.
// The group and its look belong to parts/review-desk.js and the cards to parts/review-digest.js: this view reuses their rd- and dg- rules.
//
// What this page says about Kit comes from data.kit, which is what mo-kit last confirmed. "Held" is only ever said when Kit confirmed it.
const M = window.MOOS;
const { h, put, icon, toast } = M;
const T = () => M.tools;

Object.assign(M.ICONS, {
  "review-daily": '<circle cx="12" cy="13" r="4"/><path d="M12 5V3M5.6 7.6L4.2 6.2M18.4 7.6l1.4-1.4M3 20h18M4 14H2.5M21.5 14H20"/>',
});

const enc = encodeURIComponent;
const SLOW = 180000;  // a save waits for Kit, and for anything already on its way there
const API = {
  list: () => T().api("/review/items?kind=daily"),                                                              // { items: [summary] }
  get: id => T().api(`/review/items/${enc(id)}`),                                                                // { item }
  save: (id, body) => T().api(`/review/items/${enc(id)}`, { method: "PUT", body, timeout: SLOW }),               // { item }; body.rev is the edits.rev last seen, 409 when behind
  hold: (id, hold) => T().api(`/review/items/${enc(id)}/hold`, { method: "POST", body: { hold }, timeout: SLOW }), // { item }
  populate: () => T().api("/review/daily/populate", { method: "POST", body: {}, timeout: SLOW }),                // { item, created, changed }
  preview: id => T().api(`/review/items/${enc(id)}/preview`, { method: "POST", body: {}, timeout: 60000 }),      // { subject, preview, html }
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
const PARTS = { essays: "Essays", ...SECTIONS };
const skipOf = item => ({ essays: [], episodes: [], sections: [], ...item.edits.skip });
// The team's order, then anything that came in after it, as mo-kit's renderer does
const essaysOf = item => { const o = item.edits.order || [], at = e => o.includes(e.id) ? o.indexOf(e.id) : o.length; return [...item.data.essays].sort((a, b) => at(a) - at(b)); };
const factsOf = item => ({ send: item.data.date, sendAt: item.data.sendAt, hold: item.edits.hold === true, kit: item.data.kit || {}, status: item.status,
  essays: essaysOf(item).filter(e => !skipOf(item).essays.includes(e.id)).map(e => e.title) });
const isOver = x => Date.now() >= Date.parse(x.sendAt);
const OK = "var(--cat-8)", GO = "var(--accent)", BAD = "var(--alert)", QUIET = "var(--c-subscriber)";
/** A day's status: [label, color, why, trouble]. `why` is shown on the day, and as a warning when there's trouble. */
function stateOf(x) {
  const { state, error } = x.kit, at = clock(x.sendAt), said = error ? ` ${error.message}` : "";
  if (isOver(x)) {
    if (state === "scheduled") return ["Sent", OK, x.hold ? "Kit didn't take the hold. This one went out." : "", x.hold];
    if (state === "held" && !error) return ["Held", QUIET, ""];
    if (error || state === "unknown") return ["Not confirmed", BAD, `Kit didn't say whether this one went out.${said}`, true];
    return ["Not sent", QUIET, ""];
  }
  if (x.hold && state !== "held") {
    return state === "scheduled" ? ["Not held", BAD, `Kit didn't take the hold. This email will still go out at ${at}.${said}`, true]
      : ["Not held", BAD, `Kit didn't confirm the hold. This email could still go out at ${at}.${said}`, true];
  }
  if (state === "held" && x.hold && error) return ["Not confirmed", BAD, `Kit took this hold but can't be reached to check it. This email could still go out at ${at}.${said}`, true];
  if (state === "held") return !error ? ["Held", QUIET, ""] : ["Held", BAD, `Kit didn't release this email. It won't go out.${said}`, true];
  if (state === "scheduled") return [`Scheduled for ${at}`, GO, error ? `Kit didn't take the latest version. The one before it goes out at ${at}.${said}` : "", !!error];
  if (state === "rehearsal") return ["Not scheduled", QUIET, "The Daily starts January 1."];
  if (error) return ["Not scheduled", BAD, `Kit didn't schedule this email.${said}`, true];
  return ["Not scheduled", BAD, state === "draft" ? "Kit has this email with no send time." : "Kit hasn't been asked yet.", true];
}

const MEM = { screen: { kind: "list" }, list: null, listErr: null, items: new Map(), revs: new Map(), chain: Promise.resolve(), failed: 0, member: false, phone: innerWidth <= 760, resync: null };
const keep = item => { MEM.items.set(item.id, item); MEM.revs.set(item.id, item.edits.rev || 0); return item; };
const noteRow = item => { MEM.list = MEM.list && MEM.list.map(x => x.id === item.id ? { ...x, ...factsOf(item) } : x); M.refresh(); };  // the list and the rail's number
async function loadList() {
  try { MEM.list = (await API.list())?.items || []; MEM.listErr = null; } catch (e) { MEM.listErr = errText(e); }
  M.refresh();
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
  let alive = true, drawTimer = 0, checkTimer = 0, drawing = 0;
  const W = { busy: "", problem: "", blurb: null, promo: false, drawn: null, drawErr: "" };
  const boxes = {}, shown = {};  // shown: what each card was last drawn from, so a field being typed in isn't replaced
  const still = id => alive && MEM.screen.id === id;
  const item = () => MEM.items.get(MEM.screen.id);
  const go = screen => { const id = MEM.screen.id; MEM.screen = screen; Object.assign(W, { problem: "", blurb: null, promo: false }); paint(); scrollTo(0, 0); if (screen.id && screen.id !== id) sync(screen.id); };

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
    try {
      const { item: now } = await API.get(id);
      if (turn !== MEM.chain || W.busy) return;
      keep(now); noteRow(now);
      if (still(id)) paint();
      const { kit, item: checked } = await API.kit(id), it = MEM.items.get(id);
      if (turn !== MEM.chain || W.busy || it !== now) return;
      // A held day was held again on the server, and what came of that is in the item
      if (checked.edits.hold && !isOver(factsOf(checked))) { noteRow(keep(checked)); if (still(id)) paint(); return; }
      // For the rest only whether it is going out is taken from this, because a hold counts as held when Kit confirmed the hold itself.
      // A day long past has no broadcast to find, which doesn't mean it wasn't sent.
      if ((kit.state === "scheduled") === (it.data.kit.state === "scheduled") || (isOver(factsOf(it)) && !kit.broadcastId)) return;
      keep({ ...it, data: { ...it.data, kit } }); noteRow(MEM.items.get(id));
      if (still(id)) paintTop();
    } catch (e) { if (still(id)) toast(`Couldn't check this day: ${errText(e)}`); }
  }
  // Saves go one at a time. The page shows a change at once; a refused one is put right from the server, along with any made on top of it.
  // quiet: a text field saves as it loses focus, so the button being clicked must not be redrawn under the pointer.
  function save(patch, { quiet = false } = {}) {
    const id = MEM.screen.id, was = MEM.items.get(id), since = MEM.failed, { status: st, ...edits } = patch;
    MEM.items.set(id, { ...was, ...(st ? { status: st } : {}), edits: { ...was.edits, ...edits } });
    if (quiet) paintCards(true); else paint();
    const job = MEM.chain.then(async () => {
      if (since !== MEM.failed) return;
      try {
        const { item: now } = await API.save(id, { ...patch, rev: MEM.revs.get(id) || 0 });
        MEM.revs.set(id, now.edits.rev);
        if (job !== MEM.chain) return;
        keep(now); noteRow(now);
      } catch (e) {
        MEM.failed++;
        toast(e?.data?.code === "edit_conflict" || e?.data?.code === "already_sent" ? e.message : `Couldn't save: ${errText(e)}`);
        try { noteRow(keep((await API.get(id)).item)); } catch { MEM.items.delete(id); }
      }
      if (still(id)) paint();
    });
    MEM.chain = job;
    if (!st) scheduleDraw();
    return job;
  }
  // Never shown ahead of the answer, because only Kit can say it is held
  async function hold(on) {
    const id = MEM.screen.id;
    W.busy = on ? "hold" : "release"; W.problem = ""; paint();
    await MEM.chain;
    try { noteRow(keep((await API.hold(id, on)).item)); }
    catch (e) {
      // The answer may be all that was lost, so ask what was saved
      const now = await API.get(id).then(d => keep(d.item), () => null), x = now && factsOf(now);
      if (now) noteRow(now);
      if (!x || x.hold !== on) W.problem = on ? `The hold wasn't saved. ${!x || x.kit.state === "scheduled" ? `This email will still go out at ${clock((x || factsOf(item())).sendAt)}. ` : ""}${errText(e)}` : `The release wasn't saved. ${errText(e)}`;
    }
    W.busy = ""; if (still(id)) paint();
    // A send already on its way to Kit can undo a hold, so the server asks again after a minute. Show what it found.
    if (on) { clearTimeout(checkTimer); checkTimer = setTimeout(() => loadList().then(() => alive && resync()), 150000); }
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
    API.get(id).then(d => { keep(d.item); if (still(id)) { paint(); sync(id); } }, e => still(id) && put(el, head("Daily", back()), failCard("Couldn't load the day", errText(e), paint)));
  }

  // -------------------------------------------------------------- the days
  function paintList() {
    if (!MEM.list) {
      if (MEM.listErr) return put(el, head("Daily"), failCard("Couldn't load the days", MEM.listErr, () => { MEM.listErr = null; paint(); }));
      loadList().then(() => MEM.screen.kind === "list" && paint());
      return put(el, head("Daily"), h("div", { class: "skel", style: "height: 64px" }));
    }
    const rows = [...MEM.list].sort((a, b) => b.send.localeCompare(a.send));
    put(el, head("Daily", null, rows.some(x => !isOver(x)) ? null : h("button", { type: "button", class: "btn solid", disabled: !!W.busy, onclick: () => populate() }, W.busy ? "Making it" : "Make the next one")),
      rows.length ? h("div", { class: "rd-rows rise" }, rows.map(x => { const [,, why] = stateOf(x); return h("div", { class: "rd-row" },
        h("button", { type: "button", class: "rd-rbtn", "aria-label": `Open ${longDay(x.send)}`, onclick: () => go({ kind: "day", id: x.id }) }),
        h("span", { class: "rd-show", style: "--c: var(--accent)" }, longDay(x.send)),
        h("div", { class: "rd-rmain" }, h("span", { class: "rd-rtitle" }, x.essays[0] || "No essays"), h("span", { class: "rd-rmeta" }, why || [plural(x.essays.length, "essay", "essays"), x.status === "approved" ? "approved" : ""].filter(Boolean).join(", "))),
        h("div", { class: "rd-rside" }, status(x))); }))
        : h("div", { class: "card empty rise" }, h("h2", {}, "No emails yet"), h("p", { class: "lbl" }, "Each weekday's email appears here at 3 PM the day before.")));
  }

  // -------------------------------------------------------------- one day
  // The page is built once a day and its cards redrawn in place, so the preview keeps its scroll
  function paintDay() {
    const it = item(), label = document.activeElement?.getAttribute?.("aria-label");
    if (!el.contains(boxes.stage) || boxes.day !== it.id) {
      boxes.day = it.id; W.drawn = null; W.drawErr = "";
      for (const k of ["words", "essays", "sections", "promo"]) { boxes[k] = h("section", { class: "card dg-card" }); delete shown[k]; }
      boxes.top = h("div", { class: "dg-top" });
      boxes.fields = h("fieldset", { class: "rd-main dy-fields" }, boxes.words, boxes.essays, boxes.sections, boxes.promo);
      makeStage();
      put(el, boxes.top, h("div", { class: "dg-grid" }, boxes.fields, boxes.stage));
      fit();
    }
    paintTop(); paintCards();
    if (label && !el.contains(document.activeElement)) [...el.querySelectorAll("[aria-label]")].find(x => x.getAttribute("aria-label") === label)?.focus({ preventScroll: true });
    const key = JSON.stringify([it.data.essays, it.data.liturgy, it.data.episodes, it.data.spotlight]);
    if (W.drawn?.key !== key) scheduleDraw();
  }
  // "liturgy: what went wrong", in words. These two keep the last good read when today's fails.
  function problemOf(it, text) {
    const [, part, what] = /^(\w+): (.*)$/s.exec(text) || [];
    if (!PARTS[part]) return text;
    const kept = part === "liturgy" ? it.data.liturgy : part === "spotlight" && it.data.spotlight.length;
    return `${PARTS[part]}: ${what}${kept ? ". The last one read is still in this email." : ""}`;
  }
  function paintTop() {
    const it = item(), x = factsOf(it), over = isOver(x), [,, why, trouble] = stateOf(x), busy = !!W.busy, approved = it.status === "approved";
    boxes.fields.disabled = over;
    const held = x.hold && x.kit.state === "held" && !x.kit.error, retry = x.hold && !held;
    put(boxes.top, head(longDay(x.send), back(), status(x)),
      W.problem ? warn(W.problem) : why ? trouble ? warn(why) : h("p", { class: "dy-why" }, why) : null,
      it.data.errors.map(e => warn(problemOf(it, e))),
      over ? null : h("div", { class: "dy-acts" },
        retry ? h("button", { type: "button", class: "btn solid", disabled: busy, onclick: () => hold(true) }, W.busy === "hold" ? "Holding" : "Hold again") : null,
        x.hold ? btn(W.busy === "release" ? "Releasing" : held ? "Release" : "Cancel the hold", () => hold(false), { disabled: busy }) : btn(W.busy === "hold" ? "Holding" : "Hold", () => hold(true), { disabled: busy }),
        btn(approved ? "Undo approval" : "Approve", () => save({ status: approved ? "new" : "approved" }), { disabled: busy }),
        btn(W.busy === "refresh" ? "Refreshing" : "Refresh", () => populate(it.id), { disabled: busy }),
        approved ? h("span", { class: "rd-status", style: `--c: ${OK}` }, "Approved") : null));
  }
  // Redraw the cards whose own data changed. quiet only records what they show now, because the field already shows it.
  function paintCards(quiet) {
    const { data, edits } = item();
    for (const [k, from, draw] of [
      ["words", [edits.subject, edits.preview, edits.note], paintWords], ["essays", [data.essays, edits.order, edits.skip?.essays, edits.blurbs, W.blurb], paintEssays],
      ["sections", [data.liturgy, data.episodes, data.spotlight, edits.skip], paintSections], ["promo", [edits.promo, W.promo], paintPromo],
    ]) {
      const key = JSON.stringify(from);
      if (!quiet && shown[k] !== key) draw();
      shown[k] = key;
    }
  }

  // A text field that saves when it is left. set(value) returns false to put the old words back.
  function field(label, value, set, { rows, aria, ...o } = {}) {
    const input = h(rows ? "textarea" : "input", { ...(rows ? { rows } : { type: "text" }), "aria-label": aria, ...o });
    input.value = value;
    input.addEventListener("change", () => { if (set(input.value.trim(), input) === false) input.value = value; else value = input.value; });
    return h("label", { class: "wide" }, label ? h("span", { class: "lbl" }, label) : null, input);
  }
  function paintWords() {
    const { edits } = item(), one = (label, k, o) => field(label, edits[k] || "", v => { save({ [k]: v }, { quiet: true }); }, o);
    put(boxes.words, h("h2", {}, "Subject and note"), h("div", { class: "rd-form dg-form" },
      one("Subject", "subject", { maxlength: 255, placeholder: W.drawn?.subject }), one("Preview text", "preview", { maxlength: 255, placeholder: W.drawn?.preview }), one("Note at the top", "note", { rows: 4, maxlength: 5000 })));
  }

  const check = (on, label, onchange) => h("label", { class: "dy-check" }, h("input", { type: "checkbox", checked: on, "aria-label": `Include ${label}`, onchange }));
  const flip = (kind, id) => { const skip = skipOf(item()), off = skip[kind]; save({ skip: { ...skip, [kind]: off.includes(id) ? off.filter(x => x !== id) : [...off, id] } }); };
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
    const original = btn("Use the original", () => { W.blurb = null; set(e.blurb); });
    const offer = v => { original.style.display = v === e.blurb ? "none" : ""; };
    const set = (v, o) => { const { [e.id]: _, ...rest } = item().edits.blurbs || {}; offer(v); save({ blurbs: v === e.blurb ? rest : { ...rest, [e.id]: v } }, o); };
    offer(words);
    return h("div", { class: "dy-blurb" }, field("", words, v => { set(v, { quiet: true }); }, { rows: 4, maxlength: 2000, aria: `Blurb for ${e.title}` }),
      h("div", { class: "dy-acts" }, btn("Done", () => open(false)), original));
  }

  // The Daily Liturgy and The Faith Received are in every email, so one that didn't come in is a warning. Podcasts run only when one is new.
  function paintSections() {
    const it = item(), { sections, episodes: quiet } = skipOf(it), { liturgy, episodes, spotlight } = it.data;
    const row = (k, ...lines) => h("li", { class: sections.includes(k) ? "off" : "" }, check(!sections.includes(k), SECTIONS[k], () => flip("sections", k)),
      h("span", { class: "dg-meta" }, h("span", {}, SECTIONS[k]), lines.map(t => h("span", { class: "lbl" }, t))));
    const missing = k => h("li", { class: "none" }, warn(`${SECTIONS[k]} didn't come in. It isn't in this email.`));
    put(boxes.sections, h("h2", {}, "Sections"), h("ul", { class: "dg-items dy-sections" },
      liturgy ? row("liturgy", liturgy.title) : missing("liturgy"),
      !episodes.length ? h("li", { class: "none" }, h("span", { class: "dg-meta" }, h("span", {}, SECTIONS.podcasts), h("span", { class: "lbl" }, "No new episodes"))) : row("podcasts", ...(episodes.length === 1 ? [`${episodes[0].label}: ${episodes[0].title}`] : [])),
      episodes.length > 1 && !sections.includes("podcasts") ? episodes.map(e => h("li", { class: `dy-ep${quiet.includes(e.id) ? " off" : ""}` }, check(!quiet.includes(e.id), e.title, () => flip("episodes", e.id)), h("span", { class: "dg-meta" }, h("span", {}, e.title), h("span", { class: "lbl" }, e.label)))) : null,
      spotlight.length ? row("spotlight", ...spotlight.map(w => [w.title, w.author].filter(Boolean).join(", "))) : missing("spotlight")));
  }

  function paintPromo() {
    const p = item().edits.promo, title = h("h2", {}, "Promo ", h("span", { class: "rd-n" }, "Free readers only"));
    if (!p && !W.promo) return put(boxes.promo, title, h("div", {}, btn("Add a promo", () => { W.promo = true; paintCards(); boxes.promo.querySelector("input")?.focus(); })));
    // Held here until it has a title, which is when there is something to save
    const now = { title: "", body: "", label: "", url: "", image: "", ...p }, needs = h("div", {});
    const tell = () => put(needs, now.title && now.url ? null : h("p", { class: "lbl" }, "It needs a title and a link before it goes in the email."));
    const one = (label, k, o = {}) => field(label, now[k], (v, input) => {
      const next = o.inputmode ? address(v) : v;
      if (next === null) { toast("That isn't a full https address"); return false; }
      if (k === "title" && !next && item().edits.promo) { toast("A promo needs a title. Remove it to leave it out."); return false; }
      input.value = now[k] = next; tell();
      if (now.title) save({ promo: { ...now } }, { quiet: true });
    }, o);
    const web = { inputmode: "url", placeholder: "https://" }, img = one("Image", "image", web);
    const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/gif,image/webp", hidden: true, "aria-label": "Image file" }), up = btn("Upload an image", () => file.click());
    file.addEventListener("change", async () => {
      const id = MEM.screen.id, f = file.files?.[0]; if (!f) return;
      up.disabled = true; up.textContent = "Uploading";
      const url = await M.emailKit.upload(f), input = img.querySelector("input");
      up.disabled = false; up.textContent = "Upload an image"; file.value = "";
      if (url && still(id) && input.isConnected) { input.value = url; input.dispatchEvent(new Event("change")); }
    });
    tell();
    put(boxes.promo, title, h("div", { class: "rd-form dg-form" }, one("Title", "title", { maxlength: 300 }), one("Text", "body", { rows: 3, maxlength: 2000 }), one("Button", "label", { maxlength: 120 }), one("Link", "url", web), img), needs,
      h("div", { class: "dy-acts" }, file, up, btn("Remove", () => { W.promo = false; if (item().edits.promo) save({ promo: null }); else paintCards(); })));
  }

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
    const { data } = item(), key = JSON.stringify([data.essays, data.liturgy, data.episodes, data.spotlight]);
    try { const d = await API.preview(id); if (n !== drawing || !still(id)) return; W.drawn = { key, ...d }; W.drawErr = ""; }
    catch (e) { if (n !== drawing || !still(id)) return; W.drawErr = errText(e); }
    paintStage();
  }
  function paintStage() {
    const d = W.drawn;
    put(boxes.note, W.drawErr ? [warn(`The preview couldn't be drawn. ${W.drawErr}`), btn("Try again", redraw)] : null,
      d ? [h("p", { class: "dg-subject" }, d.subject), h("p", { class: "lbl" }, d.preview)] : null);
    if (!d) return;
    for (const [i, k] of ["subject", "preview"].entries()) { const input = boxes.words.querySelectorAll("input")[i]; if (input && !item().edits[k]) input.placeholder = d[k]; }
    const frame = boxes.frame, top = frame.contentWindow?.scrollY || 0;
    frame.onload = () => { if (!frame.contentDocument) return; M.emailKit.hydrate(frame.contentDocument); frame.contentWindow.scrollTo(0, top); };
    frame.srcdoc = page(asReader(d.html, MEM.member));
  }

  const off = T().onChange(paint), resync = () => MEM.screen.id ? sync(MEM.screen.id) : paint();
  MEM.resync = resync;
  paint();
  if (MEM.screen.id) sync(MEM.screen.id);
  return { el, update() {}, leave() { alive = false; if (MEM.resync === resync) MEM.resync = null; clearTimeout(drawTimer); clearTimeout(checkTimer); watch?.disconnect(); off?.(); } };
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
.dy-note { display: grid; gap: 4px } .dy-note:empty { display: none } .dy-note p { margin: 0; overflow-wrap: anywhere } .dy-note .btn { justify-self: start } .dy .dg-subject { font-size: 18px }
.dy-wrap { height: min(72vh, 900px); overflow: hidden; border: 1px solid var(--rule); border-radius: 10px; background: var(--tint) } .dy-wrap .dg-frame { display: block; border: 0; border-radius: 0; transform-origin: 0 0 } .dy .chip { min-height: 44px }
@media (max-width: 1080px) { .dy .dg-stage { order: -1 } }
@media (max-width: 760px) { .dy .dg-items li { grid-template-columns: 32px 56px minmax(0, 1fr) 44px } .dy-blurb { grid-column: 1 / 4 } }
`));

(function boot() {
  if (!M.tools?.register || !M.ICONS["group-review"] || !M.emailKit) return void setTimeout(boot, 60);
  M.addView("review-daily", "Daily", view, { group: "review", icon: M.ICONS["review-daily"] });
  // the rail's number: emails still to go out that Kit doesn't have right
  if (Array.isArray(M.hooks?.count)) M.hooks.count.push(() => ({ "review-daily": (MEM.list || []).filter(x => !isOver(x) && stateOf(x)[3]).length }));
  const tick = () => { if (T().status() === "connected" && !document.hidden) loadList().then(() => MEM.resync?.()); };
  T().ready.then(tick);
  T().onChange(s => { if (s === "connected") tick(); });
  setInterval(tick, 10 * 60e3);
})();
