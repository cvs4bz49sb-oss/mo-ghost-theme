// MOOS: Review Desk, Weekly Digest (Ian, 2026-12-15). Each Wednesday morning the week's essays and the two shows' episodes
// arrive on their own. The team pastes the intro's Google Doc, reviews every link in it, picks who signs it, checks the sponsors,
// and schedules the Free and the Paid Digest in Kit. Contract: website/moos/REVIEW-DESK-DIGEST.md.
// Data: mo-admin /review/* (kind digest) through the Tools bridge; every call is in API below. The email is made, drawn and
// handed over by the Email Builder's own code (M.digestKit, parts/tools/email-builder.js), so it is the email Kit gets.
// The group and its look belong to parts/review-desk.js: this view carries its "rd" class and reuses its rd- rules.
const M = window.MOOS;
const { h, put, icon, toast, fmt } = M;
const T = () => M.tools;
const D = () => M.digestKit;

Object.assign(M.ICONS, {
  "review-digest": '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7.5h8M8 11.5h3.5M8 15h3.5"/><rect x="13.5" y="11" width="3" height="4.5" rx=".5"/>',
});

const enc = encodeURIComponent;
const API = {
  list: () => T().api("/review/items?kind=digest"),                                                                   // { items: [summary] }
  get: id => T().api(`/review/items/${enc(id)}`),                                                                      // { item }
  save: (id, body) => T().api(`/review/items/${enc(id)}`, { method: "PUT", body }),                                    // { item }; body.rev is the edits.rev last seen, 409 when behind
  populate: () => T().api("/review/digest/populate", { method: "POST", body: {}, timeout: 90000 }),                    // { item, created, changed }
  bookings: () => T().api("/sponsors/schedule"),                                                                       // { catalog: [{ slots: [{ id, bookings }] }] }, the Sponsorships board
  links: (id, paragraphs, links) => T().api(`/review/items/${enc(id)}/links`, { method: "POST", body: { paragraphs, links }, timeout: 600000 }),  // { links }
};
const errText = e => D()?.errText(e) || e?.message || "Something went wrong";
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const dayName = (ymd, o) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const longDay = ymd => dayName(ymd, { month: "long", day: "numeric" });
const shortDay = ymd => dayName(ymd, { month: "short", day: "numeric" });
const central = (iso, o) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", ...o });
const todayCentral = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());

// ---------------------------------------------------------------- the letter and its links
// The letter is stored without links, as paragraphs of the builder's markdown; each link is kept apart as { p, n, phrase, url, state }:
// the nth time `phrase` stands in paragraph p. Paragraphs are counted through the letter, the text after a picture, then the P.S.
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const newId = () => "l" + Math.random().toString(36).slice(2, 10);
// What was typed as a full address, or null
function address(raw) {
  const v = raw.trim();
  try {
    const u = new URL(/^[a-z]+:/i.test(v) ? v : `https://${v}`);
    return u.protocol === "mailto:" || (/^https?:$/.test(u.protocol) && u.hostname.includes(".")) ? u.href : null;
  } catch { return null; }
}
const textsOf = intro => [intro.letter, ...(intro.more || []).map(x => x.img ? null : x.text), intro.ps];
function paragraphsOf(intro) {
  const out = [];
  textsOf(intro).forEach((t, part) => { if (t != null) for (const text of D().paras(t)) out.push({ part, text }); });
  return out;
}
function nthAt(text, phrase, n) {
  let at = text.indexOf(phrase);
  for (let i = 0; i < n && at >= 0; i++) at = text.indexOf(phrase, at + 1);
  return at;
}
function countBefore(text, phrase, at) { let n = 0; for (let k = text.indexOf(phrase); k >= 0 && k < at; k = text.indexOf(phrase, k + 1)) n++; return n; }
const spanOf = (ps, l) => { const at = ps[l.p] ? nthAt(ps[l.p].text, l.phrase, l.n) : -1; return at < 0 ? null : [at, at + l.phrase.length]; };
const clash = (ps, l, others) => { const a = spanOf(ps, l); return !a || others.some(o => { const b = o !== l && o.p === l.p && spanOf(ps, o); return b && a[0] < b[1] && b[0] < a[1]; }); };
const inPlace = (ps, links) => [...links].sort((a, b) => a.p - b.p || (spanOf(ps, a)?.[0] ?? 0) - (spanOf(ps, b)?.[0] ?? 0));
// The intro with its approved links written in, as the email takes it
function linked(intro, links) {
  const ps = paragraphsOf(intro), parts = textsOf(intro).map(t => t == null ? null : []);
  ps.forEach((para, p) => {
    const spans = links.filter(l => l.p === p && l.state === "on").map(l => [spanOf(ps, l), l.url]).filter(x => x[0]).sort((a, b) => b[0][0] - a[0][0]);
    parts[para.part].push(spans.reduce((t, [[a, b], url]) => `${t.slice(0, a)}[${t.slice(a, b)}](${url.replace(/\)/g, "%29")})${t.slice(b)}`, para.text));
  });
  const texts = parts.map(x => x && x.join("\n\n"));
  return { ...intro, letter: texts[0], more: (intro.more || []).map((x, i) => x.img ? x : { text: texts[i + 1] }), ps: texts.at(-1) };
}
// A doc as it was read: its own links come out of the text and into the list, already approved
function takeLinks(doc) {
  const found = [], intro = { title: doc.title || "", subject: doc.subject || "", preheader: doc.preheader || "", letter: doc.letter, more: doc.more, ps: doc.ps || "" };
  let p = 0;
  const strip = text => D().paras(text).map(para => {
    let out = "", last = 0;
    const here = [];
    for (const m of para.matchAll(LINK)) { out += para.slice(last, m.index); here.push({ at: out.length, phrase: m[1], url: m[2] }); out += m[1]; last = m.index + m[0].length; }
    out += para.slice(last);
    for (const { at, phrase, url } of here) found.push({ id: newId(), p, n: countBefore(out, phrase, at), phrase, url: address(url) || "", state: address(url) ? "on" : "open", label: "", why: "", from: "doc", checked: true, alts: [] });
    p++;
    return out;
  }).join("\n\n");
  intro.letter = strip(intro.letter);
  intro.more = intro.more.map(x => x.img ? x : { text: strip(x.text) });
  intro.ps = strip(intro.ps);
  return { intro, links: found };
}
// Every place a phrase stands as whole words, as { p, n }
function placesOf(ps, phrase) {
  const out = [], letter = c => /[\p{L}\p{N}]/u.test(c || "");
  ps.forEach(({ text }, p) => { for (let at = text.indexOf(phrase), n = 0; at >= 0; at = text.indexOf(phrase, at + 1), n++) if (!letter(text[at - 1]) && !letter(text[at + phrase.length])) out.push({ p, n }); });
  return out;
}
// Links the team already decided on, found again in a newer read of the doc. One whose paragraph changed is reviewed again.
function carry(intro, links, was, before) {
  const ps = paragraphsOf(intro), old = paragraphsOf(was), out = [...links], used = new Set();
  for (const l of before) {
    if (l.from === "doc" && l.state !== "off") continue;
    const same = x => ps[x.p].text === old[l.p]?.text && x.n === l.n;
    const twin = links.filter(x => !used.has(x.id) && x.phrase === l.phrase).sort((a, b) => same(b) - same(a))[0];
    if (twin) { used.add(twin.id); if (l.state !== "open") out[out.indexOf(twin)] = { ...l, p: twin.p, n: twin.n }; continue; }
    const at = placesOf(ps, l.phrase).sort((a, b) => same(b) - same(a)).find(x => !clash(ps, { ...l, ...x }, out));
    if (at) out.push({ ...l, ...at, state: l.state === "on" && !same(at) ? "open" : l.state });
  }
  return out;
}
const bare = t => t.replace(/\*\*|__|\*/g, "").replace(/^(?:#{2,3} |> ?|- |\d{1,3}[.)] )/, "");
// The line a link sits in, cut to about 130 characters each side, with the linked words marked
function lineOf(ps, l) {
  const text = ps[l.p].text, [a, b] = spanOf(ps, l), from = text.lastIndexOf("\n", a - 1) + 1, nl = text.indexOf("\n", b), to = nl < 0 ? text.length : nl;
  let head = bare(text.slice(from, a)), tail = text.slice(b, to).replace(/\*\*|__|\*/g, "");
  if (head.length > 130) head = "…" + head.slice(-130).replace(/^\S*\s/, "");
  if (tail.length > 130) tail = tail.slice(0, 130).replace(/\s\S*$/, "") + "…";
  return [head, h("mark", {}, text.slice(a, b).replace(/\*\*|__|\*/g, "")), tail];
}

// ---------------------------------------------------------------- the week
const linksOf = item => item.edits.links || [];
const openLinks = item => linksOf(item).filter(l => l.state === "open");
const essaysOf = item => { const o = item.edits.order || [], at = p => o.indexOf(p.id); return [...item.data.essays].sort((a, b) => at(a) - at(b)); };  // one that came in later leads
const skipped = (item, kind) => item.edits.skip?.[kind] || [];
const issueOf = item => item.edits.issue ?? item.data.issue;
const introOf = item => item.edits.intro || { title: "", subject: "", preheader: "", letter: "", more: [], ps: "" };
function weekOf(item) {
  const intro = linked(introOf(item), linksOf(item)), off = skipped(item, "essays"), quiet = skipped(item, "podcasts");
  return { send: item.data.send, issue: issueOf(item), essays: essaysOf(item).filter(p => !off.includes(p.id)), podcasts: item.data.podcasts.filter(p => p.episode && !quiet.includes(p.show)), sponsors: sponsorsOf(item), bottom: item.edits.bottom, ...intro, signature: item.edits.signature };
}
// ---------------------------------------------------------------- the sponsors
// Two places in the Free Digest. The ad comes from Sponsorships & CTAs (ads with run dates) and is checked against the Sponsorships
// board (who is booked). edits.sponsors holds only what the team chose here: an ad, or null for none. A place it leaves out follows
// the schedule. An ad nobody scheduled is never put in on its own, since a saved one may be out of date.
const PLACES = [["sponsorTop", "Top", "nl_top"], ["sponsorBottom", "Bottom", "nl_bottom"]];
const AD_LIB = "mo:sponsorLibrary";
const AD_FIELDS = ["name", "label", "image", "headline", "body", "cta", "href"];
const adFields = ad => Object.fromEntries(AD_FIELDS.map(k => [k, ad?.[k] || ""]));
const ads = () => M.emailKit.libItems(AD_LIB);
const nameKey = s => (s || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim() + " ";
const sameSponsor = (a, b) => { const x = nameKey(a), y = nameKey(b); return x !== " " && y !== " " && (x.startsWith(y) || y.startsWith(x)); };  // "Crossway" is "Crossway Books"
// What the desk has for a place on the send day: who is booked, the ads scheduled, and the one to use
function deskFor(item, place) {
  const day = item.data.send, slot = PLACES.find(p => p[0] === place)[2];
  const booked = [...new Set((MEM.bookings || []).filter(b => b.slot === slot && b.start_date && b.start_date.slice(0, 10) <= day && (!b.end_date || b.end_date.slice(0, 10) >= day)).map(b => b.sponsor_name))];
  const due = M.emailKit.scheduledIn({ [AD_LIB]: ads() }, place, day), theirs = due.filter(a => booked.some(b => sameSponsor(a.name, b)));
  return { booked, due, ad: theirs.length === 1 ? theirs[0] : due.length === 1 ? due[0] : null };
}
const chosenAd = (item, place) => item.edits.sponsors?.[place];
const adFor = (item, place) => { const own = chosenAd(item, place); return own === undefined ? deskFor(item, place).ad : own; };
const sponsorsOf = item => Object.fromEntries(PLACES.map(([place]) => [place, adFor(item, place)]));
function adWarning(item, place) {
  const { booked, due } = deskFor(item, place), ad = adFor(item, place), who = booked.join(" and "), is = booked.length > 1 ? "are" : "is";
  if (!ad && chosenAd(item, place) === undefined && due.length > 1) return `${due.length} ads are scheduled for ${longDay(item.data.send)}. Pick one.`;
  if (!booked.length || (ad && booked.some(b => sameSponsor(b, ad.name)))) return "";
  return ad ? `${who} ${is} booked here, and this ad is for ${ad.name || "someone else"}.` : `${who} ${is} booked here, with no ad for ${longDay(item.data.send)}.`;
}

function stateOf(x) {
  if (x.status === "approved") return ["Approved", "var(--cat-8)"];
  if (!x.intro) return ["Needs the intro", "var(--accent)"];
  return x.links_open ? [plural(x.links_open, "link to review", "links to review"), "var(--c-lifetime)"] : ["Ready", "var(--cat-5)"];
}
const summaryOf = item => ({ status: item.status, issue: issueOf(item), intro: !!item.edits.intro?.letter, links_open: openLinks(item).length,
  essays: item.data.essays.filter(p => !skipped(item, "essays").includes(p.id)).length });
const noteRow = item => { MEM.list = MEM.list && MEM.list.map(x => x.id === item.id ? { ...x, ...summaryOf(item) } : x); M.refresh(); };  // the list and the rail's number

const MEM = { screen: { kind: "list" }, list: null, listErr: null, items: new Map(), revs: new Map(), chain: Promise.resolve(), failed: 0, finding: new Map(), paid: false, repaint: null,
  desk: null, bookings: null, bookErr: "", kit: new Map() };  // desk: the read of the ads and the bookings; kit: what Kit has for a week, { free, paid }
const keep = item => { MEM.items.set(item.id, item); MEM.revs.set(item.id, item.edits.rev || 0); return item; };
async function loadList() {
  try { MEM.list = (await API.list())?.items || []; MEM.listErr = null; } catch (e) { MEM.listErr = errText(e); }
  M.refresh();
}

// The ads must be read before a week is drawn. The bookings only check them, so a person without the Sponsorships page goes without.
function readDesk(again) {
  if (again) MEM.desk = null;
  return MEM.desk ||= Promise.all([M.emailKit.refreshLibs(), API.bookings().then(d => {
    MEM.bookings = (d?.catalog || []).flatMap(c => c.slots || []).flatMap(s => (s.bookings || []).map(b => ({ ...b, slot: s.id }))); MEM.bookErr = "";
  }, e => { MEM.bookings ||= []; MEM.bookErr = [401, 403].includes(e?.status) ? "" : `The Sponsorships board couldn't be read: ${errText(e)}`; })])
    .catch(e => { MEM.desk = null; throw new Error(`The sponsors couldn't be read: ${errText(e)}`); });
}

function view() {
  const el = h("div", { class: "view rd dg" });
  let alive = true, drawTimer = 0, drawing = 0, starting = false;
  const W = { changing: null, reading: false, readErr: "", adding: false, drawn: null, drawErr: "", handing: false, ad: null };
  const boxes = {};
  const still = (id, kind) => alive && MEM.screen.id === id && (!kind || MEM.screen.kind === kind);
  const go = screen => { const id = MEM.screen.id; MEM.screen = screen; Object.assign(W, { changing: null, readErr: "", adding: false, ad: null }); kitPanel?.close(); paint(); scrollTo(0, 0); if (screen.id && screen.id !== id) sync(screen.id).catch(() => {}); };
  const item = () => MEM.items.get(MEM.screen.id);

  const back = (label, onclick) => h("button", { type: "button", class: "plain rd-link", onclick }, label);
  const head = (title, up, ...right) => h("div", { class: "head rise" }, h("div", { class: "rd-htitle" }, up || h("p", { class: "lbl" }, "Review Desk"), h("h1", {}, title)), h("div", { class: "rd-head-r" }, ...right, T().chip()));
  const status = x => { const [label, c] = stateOf(x); return h("span", { class: "rd-status", style: `--c: ${c}` }, label); };
  const warn = text => h("p", { class: "rd-warn", role: "alert" }, icon("rd-alert"), h("span", {}, text));
  const failCard = (what, msg, retry) => h("div", { class: "card empty rise" }, h("h2", {}, what), h("p", { class: "lbl" }, msg), h("button", { type: "button", class: "btn", onclick: retry }, "Try again"));

  // Bring a week that is already open up to date, once this page's own saves are in. True when it had changed.
  async function sync(id) {
    if (!MEM.items.has(id)) return false;
    const turn = MEM.chain;
    await turn;
    const { item: now } = await API.get(id), had = MEM.items.get(id);
    if (turn !== MEM.chain) return sync(id);
    const changed = JSON.stringify([had?.data, had?.status, MEM.revs.get(id)]) !== JSON.stringify([now.data, now.status, now.edits.rev || 0]);
    keep(now); noteRow(now);
    if (changed && still(id)) paint();
    return changed;
  }
  // Saves go one at a time. The page shows a change at once; a refused one is put right from the server, along with any made on top of it.
  // quiet: a text field saves as it loses focus, so the button being clicked must not be redrawn under the pointer.
  function save(patch, { quiet = false, id = MEM.screen.id } = {}) {
    const was = MEM.items.get(id), since = MEM.failed;
    const { status: st, ...edits } = patch;
    MEM.items.set(id, { ...was, ...(st ? { status: st } : {}), edits: { ...was.edits, ...edits } });
    if (quiet) scheduleDraw(); else paint();
    const job = MEM.chain.then(async () => {
      if (since !== MEM.failed) return false;
      try {
        const { item: now } = await API.save(id, { ...patch, rev: MEM.revs.get(id) || 0 }), shown = MEM.items.get(id);
        MEM.revs.set(id, now.edits.rev);
        if (job === MEM.chain) { keep(now); if (still(id) && JSON.stringify(shown?.data) !== JSON.stringify(now.data)) paint(); }
        noteRow(MEM.items.get(id) || now);
        return true;
      } catch (e) {
        MEM.failed++;
        toast(e?.data?.code === "edit_conflict" ? e.message : `Couldn't save: ${errText(e)}`);
        try { keep((await API.get(id)).item); } catch { MEM.items.delete(id); }
        if (still(id)) paint();
        return false;
      }
    });
    MEM.chain = job;
    return job;
  }

  function paint() {
    if (!alive) return;
    const g = T().gate();
    if (g) return put(el, head("Digest"), g);
    if (MEM.screen.kind === "list") return paintList();
    const id = MEM.screen.id;
    if (!MEM.items.has(id)) {
      put(el, head("Digest", back("All weeks", () => go({ kind: "list" }))), h("div", { class: "skel" }));
      API.get(id).then(d => { keep(d.item); if (still(id)) paint(); },
        e => still(id) && put(el, head("Digest", back("All weeks", () => go({ kind: "list" }))), failCard("Couldn't load the week", errText(e), paint)));
      return;
    }
    if (MEM.screen.kind === "links") return paintLinks();
    paintWeek();
  }

  // -------------------------------------------------------------- the weeks
  async function start() {
    starting = true; paint();
    try { const d = await API.populate(); keep(d.item); await loadList(); starting = false; if (alive) go({ kind: "week", id: d.item.id }); }
    catch (e) { starting = false; toast(errText(e)); paint(); }
  }
  function paintList() {
    if (!MEM.list) {
      if (MEM.listErr) return put(el, head("Digest"), failCard("Couldn't load the weeks", MEM.listErr, () => { MEM.listErr = null; paint(); }));
      loadList().then(() => alive && MEM.screen.kind === "list" && paint());
      return put(el, head("Digest"), h("div", { class: "skel", style: "height: 64px" }));
    }
    const rows = [...MEM.list].sort((a, b) => b.send.localeCompare(a.send)), has = rows.some(x => x.send >= todayCentral());
    put(el, head("Digest", null, has ? null : h("button", { type: "button", class: "btn solid", disabled: starting, onclick: start }, starting ? "Gathering the week" : "Start this week")),
      rows.length ? h("div", { class: "rd-rows rise" }, rows.map(x => h("div", { class: "rd-row" },
        h("button", { type: "button", class: "rd-rbtn", "aria-label": `Open ${longDay(x.send)}`, onclick: () => go({ kind: "week", id: x.id }) }),
        h("span", { class: "rd-show", style: "--c: var(--accent)" }, longDay(x.send)),
        h("div", { class: "rd-rmain" }, h("span", { class: "rd-rtitle" }, x.issue ? `Issue ${x.issue}` : "Weekly Digest"), h("span", { class: "rd-rmeta" }, `${plural(x.essays, "essay", "essays")}, ${plural(x.podcasts, "episode", "episodes")}`)),
        h("div", { class: "rd-rside" }, status(x)))))
        : h("div", { class: "card empty rise" }, h("h2", {}, "No digests yet"), h("p", { class: "lbl" }, "The week's essays and episodes arrive here every Wednesday morning.")));
  }

  // -------------------------------------------------------------- one week
  // The page is built once a week and its cards redrawn in place, so the preview keeps its scroll.
  function paintWeek() {
    const it = item(), approved = it.status === "approved", label = document.activeElement?.getAttribute?.("aria-label");
    if (!el.contains(boxes.stage) || boxes.week !== it.id) {
      boxes.week = it.id; W.drawn = null;
      for (const k of ["intro", "links", "from", "sponsors", "essays", "podcasts", "bottom"]) boxes[k] = h("section", { class: "card dg-card" });
      boxes.top = h("div", { class: "dg-top" });
      makeStage();
      put(el, boxes.top, h("div", { class: "dg-grid" }, h("div", { class: "rd-main" }, boxes.intro, boxes.links, boxes.from, boxes.sponsors, boxes.essays, boxes.podcasts, boxes.bottom), boxes.stage));
      readKit(it.id);
    }
    put(boxes.top, head(longDay(it.data.send), back("All weeks", () => go({ kind: "list" })), status(summaryOf(it)),
      approved ? h("button", { type: "button", class: "btn quiet", onclick: () => save({ status: "new" }) }, "Reopen") : h("button", { type: "button", class: "btn quiet", disabled: starting, onclick: refreshWeek }, starting ? "Refreshing" : "Refresh essays and episodes")),
      it.data.errors.map(warn));
    paintIntro(); paintLinksCard(); paintFrom(); paintSponsors(); paintEssays(); paintPodcasts(); paintBottom(); paintFinish();
    if (label && !el.contains(document.activeElement)) [...el.querySelectorAll("[aria-label]")].find(x => x.getAttribute("aria-label") === label)?.focus({ preventScroll: true });
    scheduleDraw();
  }
  async function refreshWeek() {
    const id = MEM.screen.id;
    starting = true; paint();
    try {
      const [d] = await Promise.all([API.populate(), readDesk(true)]);
      if (MEM.items.has(d.item.id)) await sync(d.item.id); else keep(d.item);
      if (d.created) await loadList();
      toast(d.item.id !== id ? `${longDay(d.item.data.send)} is ready` : d.changed ? "Refreshed" : "Nothing new");
    } catch (e) { toast(errText(e)); }
    starting = false; paint();
  }

  // The intro: a doc's link, or the doc itself, pasted
  const NOT_YET = "MOOS can't open Google Docs links yet. Open the doc, select everything (Command-A), copy it, and paste it here.";
  async function readIntro(job) {
    const id = MEM.screen.id;
    W.reading = true; W.readErr = ""; paintIntro();
    let ok = false;
    try {
      const { html, doc } = await job(), read = await D().readDoc(html);
      if (!read) throw new Error("That doc is empty.");
      const it = MEM.items.get(id), { intro, links } = takeLinks(read);
      if (doc) intro.doc = doc;
      ok = await save({ intro, links: carry(intro, links, introOf(it), linksOf(it)), ...(read.signature ? { signature: read.signature } : {}) }, { id });
      if (ok && read.lost) toast(`${plural(read.lost, "picture", "pictures")} couldn't come over`);
    } catch (e) {
      const code = e?.data?.code || e?.code;
      W.readErr = code === "not_connected" || code === "not_found" ? NOT_YET : errText(e);
    }
    W.reading = false;
    if (ok) findLinks(id);
    if (still(id, "week")) { if (ok) go({ kind: "links", id }); else paintIntro(); }
  }
  const fromText = text => text.split(/\n\s*\n/).map(p => `<p>${D().esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  function paintIntro() {
    const it = item(), intro = it.edits.intro, has = !!intro;
    const box = h("textarea", { class: "dg-doc", rows: 2, spellcheck: "false", placeholder: "https://docs.google.com/document/d/...", "aria-label": "Google Docs link", disabled: W.reading });
    const link = url => readIntro(async () => { const d = await D().fetchDoc(url); return { html: d.html, doc: { title: d.title || "", url: /^https:/.test(url) ? url : "" } }; });
    const read = () => {
      const v = box.value.trim();
      if (!v) return box.focus();
      if (D().isDocLink(v)) link(v); else readIntro(async () => ({ html: fromText(v) }));
    };
    box.addEventListener("paste", e => {
      const html = e.clipboardData?.getData("text/html") || "", text = (e.clipboardData?.getData("text/plain") || "").trim();
      if (D().isDocLink(text)) { e.preventDefault(); box.value = text; return void link(text); }
      if (html || text.includes("\n")) { e.preventDefault(); readIntro(async () => ({ html: html || fromText(text) })); }
    });
    box.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); read(); } });
    const field = (label, value, set, o = {}) => {
      const input = h("input", { type: "text", value, ...o });
      input.addEventListener("change", () => { if (input.value.trim() !== String(value)) set(input.value.trim()); });
      return h("label", { class: o.class }, h("span", { class: "lbl" }, label), input);
    };
    const words = has ? paragraphsOf(intro).reduce((n, p) => n + p.text.split(/\s+/).length, 0) : 0;
    const set = k => v => save({ intro: { ...introOf(item()), [k]: v } }, { quiet: true });
    put(boxes.intro, h("h2", {}, "Intro"),
      has ? h("p", { class: "dg-docline" }, icon("eb-doc"), intro.doc?.url ? h("a", { href: intro.doc.url, target: "_blank", rel: "noopener" }, intro.doc.title || "Google Doc") : h("span", {}, "Pasted doc"), h("span", { class: "lbl" }, `${fmt(words)} words`)) : null,
      h("div", { class: "dg-paste" }, box, h("button", { type: "button", class: has ? "btn" : "btn solid", disabled: W.reading, onclick: read }, W.reading ? "Reading the doc" : has ? "Replace" : "Read")),
      W.readErr ? warn(W.readErr) : null,
      h("div", { class: "rd-form dg-form" },
        has ? field("Title", intro.title, set("title"), { class: "wide" }) : null,
        has ? field("Subject line", intro.subject, set("subject"), { class: "wide", placeholder: intro.title }) : null,
        has ? field("Preview text", intro.preheader, set("preheader"), { class: "wide" }) : null,
        field("Issue", issueOf(it) ?? "", v => { const n = Number(v); if (Number.isInteger(n) && n > 0 && n < 10000) save({ issue: n }, { quiet: true }); else { toast("The issue is a number"); paintIntro(); } }, { inputmode: "numeric" })));
  }

  // The links, in short; the review has its own screen
  async function findLinks(id) {
    if (MEM.finding.get(id) === "busy") return;
    MEM.finding.set(id, "busy"); if (still(id)) paint();
    try {
      await MEM.chain;
      const it = MEM.items.get(id) || keep((await API.get(id)).item), ps = paragraphsOf(introOf(it));
      if (!ps.length) return void MEM.finding.delete(id);
      const { links } = await API.links(id, ps.map(p => p.text), linksOf(it).filter(l => l.state === "on").map(({ p, n, phrase, url }) => ({ p, n, phrase, url })));
      const now = MEM.items.get(id) || keep((await API.get(id)).item), same = JSON.stringify(paragraphsOf(introOf(now))) === JSON.stringify(ps);
      MEM.finding.delete(id);
      if (!same) return findLinks(id);  // the doc was replaced while this one was read
      const have = linksOf(now), fresh = links.map(l => ({ ...l, id: newId(), state: "open", from: "found" })).filter(l => !clash(ps, l, have));
      if (fresh.length) await save({ links: inPlace(ps, [...have, ...fresh]) }, { id });
      MEM.repaint?.();
    } catch (e) { MEM.finding.set(id, errText(e)); MEM.repaint?.(); }
  }
  const finding = id => {
    const f = MEM.finding.get(id);
    return f === "busy" ? h("p", { class: "dg-busy", role: "status" }, "Reading the letter for anything that needs a link") : f ? h("div", { class: "dg-acts" }, warn(f), h("button", { type: "button", class: "btn quiet", onclick: () => findLinks(id) }, "Try again")) : null;
  };
  function paintLinksCard() {
    const it = item(), links = linksOf(it), open = openLinks(it).length, on = links.filter(l => l.state === "on").length;
    put(boxes.links, h("h2", {}, "Links"),
      !it.edits.intro ? h("p", { class: "lbl" }, "Paste the intro first.") : [finding(it.id),
        h("div", { class: "dg-acts" }, h("span", {}, open ? `${plural(open, "link", "links")} to review, ${on} approved` : `${on} approved`),
          h("button", { type: "button", class: open ? "btn solid" : "btn", onclick: () => go({ kind: "links", id: it.id }) }, "Review links"))]);
  }

  // -------------------------------------------------------------- the link review
  function paintLinks() {
    const it = item(), intro = introOf(it), ps = paragraphsOf(intro), links = inPlace(ps, linksOf(it).filter(l => spanOf(ps, l))), open = links.filter(l => l.state === "open");
    const busy = MEM.finding.get(it.id) === "busy", sure = open.filter(l => l.url && l.checked);
    const set = (l, patch) => {
      W.changing = null;
      save({ links: linksOf(item()).map(x => x.id === l.id ? { ...x, ...patch } : x) });
      (el.querySelector(".dg-link.open .dg-yes") || el.querySelector(".dg-link.open input") || el.querySelector(".dg-done"))?.focus();
    };
    put(el, head("Links", back(longDay(it.data.send), () => go({ kind: "week", id: it.id })),
      sure.length > 1 ? h("button", { type: "button", class: "btn", onclick: () => save({ links: linksOf(item()).map(l => sure.some(s => s.id === l.id) ? { ...l, state: "on" } : l) }) }, `Approve all ${sure.length}`) : null,
      h("button", { type: "button", class: `btn dg-done${open.length || busy ? "" : " solid"}`, onclick: () => go({ kind: "week", id: it.id }) }, "Done")),
      finding(it.id),
      links.length ? h("div", { class: "dg-links" }, links.map(l => linkCard(ps, l, set))) : busy ? null : h("div", { class: "card empty rise" }, h("h2", {}, "No links needed")),
      W.adding ? addForm(ps, links) : h("div", { class: "dg-acts" }, h("button", { type: "button", class: "btn quiet", onclick: () => { W.adding = true; paint(); el.querySelector(".dg-add input")?.focus(); } }, "Add a link"),
        busy || MEM.finding.has(it.id) ? null : h("button", { type: "button", class: "btn quiet", onclick: () => findLinks(it.id) }, "Look again")));
  }
  const shown = url => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  function linkCard(ps, l, set) {
    const changing = W.changing === l.id || (l.state === "open" && !l.url);
    const input = changing ? h("input", { type: "text", value: l.url, inputmode: "url", placeholder: "https://", "aria-label": `Link for ${bare(l.phrase)}` }) : null;
    const use = () => { const url = address(input.value); if (!url) { toast("That isn't a full address"); return input.focus(); } set(l, { url, state: "on", checked: true, ...(url === l.url ? {} : { label: "", from: "you" }) }); };
    input?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); use(); } else if (e.key === "Escape" && l.url) { W.changing = null; paint(); } });
    const btn = (label, onclick, cls = "btn quiet") => h("button", { type: "button", class: cls, onclick }, label);
    return h("article", { class: `card dg-link ${l.state}` },
      h("p", { class: "dg-line" }, lineOf(ps, l)),
      changing ? h("div", { class: "dg-edit" }, input) : l.state === "off" ? null : h("div", { class: "dg-to" }, icon("eb-link"), h("a", { href: l.url, target: "_blank", rel: "noopener noreferrer" }, l.label ? h("span", { class: "dg-label" }, l.label) : null, h("span", { class: "dg-url" }, shown(l.url)))),
      l.state === "open" && l.why ? h("p", { class: "lbl" }, l.why) : null,
      l.state === "open" && l.url && !l.checked ? warn("This page couldn't be checked. Open it before you approve it.") : null,
      h("div", { class: "dg-acts" },
        changing ? [btn("Use this link", use, "btn solid"), l.url ? btn("Cancel", () => { W.changing = null; paint(); }) : null]
          : l.state === "open" ? [btn("Approve", () => set(l, { state: "on" }), "btn solid dg-yes"), btn("Change", () => change(l), "btn")]
            : l.state === "on" ? [h("span", { class: "rd-status", style: "--c: var(--cat-8)" }, "Linked"), btn("Change", () => change(l))] : [h("span", { class: "rd-status", style: "--c: var(--c-subscriber)" }, "Not linked"), btn("Link it", () => l.url ? set(l, { state: "on" }) : change(l))],
        !changing && l.state !== "off" ? (l.alts || []).filter(a => a.url && a.url !== l.url).map(a => btn(`Use ${a.label}`, () => set(l, { url: a.url, label: a.label, state: "on", checked: true }))) : null,
        l.state === "off" ? null : btn("Don't link", () => set(l, { state: "off" }))));
  }
  const change = l => { W.changing = l.id; paint(); const i = el.querySelector(".dg-edit input"); i?.focus(); i?.select(); };
  function addForm(ps, links) {
    const words = h("input", { type: "text" }), url = h("input", { type: "text", inputmode: "url", placeholder: "https://" });
    const add = () => {
      const phrase = words.value.trim(), to = address(url.value);
      if (!phrase) return words.focus();
      if (!to) { toast("That isn't a full address"); return url.focus(); }
      const places = placesOf(ps, phrase);
      for (const at of places) {
        const l = { id: newId(), ...at, phrase, url: to, state: "on", label: "", why: "", from: "you", checked: true, alts: [] };
        if (clash(ps, l, links)) continue;
        W.adding = false;
        return void save({ links: inPlace(ps, [...linksOf(item()), l]) });
      }
      toast(places.length ? "Those words already have a link" : "Those words aren't in the letter");
      words.focus();
    };
    return h("form", { class: "card dg-add", onsubmit: e => { e.preventDefault(); add(); } },
      h("label", {}, h("span", { class: "lbl" }, "Words in the letter"), words), h("label", {}, h("span", { class: "lbl" }, "Link"), url),
      h("div", { class: "dg-acts" }, h("button", { type: "submit", class: "btn solid" }, "Add"), h("button", { type: "button", class: "btn quiet", onclick: () => { W.adding = false; paint(); } }, "Cancel")));
  }

  // -------------------------------------------------------------- who signs it, the essays, the episodes
  function paintFrom() {
    const cur = item().edits.signature;
    put(boxes.from, h("h2", {}, "From"), h("div", { class: "dg-signers", role: "group", "aria-label": "From" }, Object.entries(D().SIGNATURES).map(([key, s]) =>
      h("button", { type: "button", class: `dg-signer${cur === key ? " on" : ""}`, "aria-label": s.name, "aria-pressed": String(cur === key), onclick: () => cur === key || save({ signature: key }) },
        M.emailKit.pic(s.photo), h("span", {}, h("span", { class: "dg-name" }, s.name), h("span", { class: "lbl" }, s.title))))));
  }

  // -------------------------------------------------------------- the sponsors
  const setAd = (place, ad, o) => {
    const next = { ...(item().edits.sponsors || {}), [place]: ad };
    if (ad === undefined) delete next[place];
    return save({ sponsors: Object.keys(next).length ? next : null }, o);
  };
  let deskShown = "";
  const deskNow = () => JSON.stringify([sponsorsOf(item()), PLACES.map(([p]) => adWarning(item(), p)), MEM.bookErr, ads()]);
  function paintSponsors() {
    const title = h("h2", {}, "Sponsors ", h("span", { class: "rd-n" }, "Free only"));
    if (!MEM.bookings) {
      readDesk().then(() => MEM.repaint?.(), e => boxes.sponsors && put(boxes.sponsors, title, h("div", { class: "dg-acts" }, warn(errText(e)), h("button", { type: "button", class: "btn quiet", onclick: () => paint() }, "Try again"))));
      return put(boxes.sponsors, title, h("div", { class: "skel", style: "height: 120px" }));
    }
    deskShown = deskNow();
    put(boxes.sponsors, title, MEM.bookErr ? warn(MEM.bookErr) : null, PLACES.map(([place, name]) => adBlock(place, name)));
  }
  function adBlock(place, name) {
    const it = item(), own = chosenAd(it, place), ad = adFor(it, place), { due, booked, ad: auto } = deskFor(it, place), flag = adWarning(it, place), open = W.ad === place && ad;
    const T1 = M.emailKit.sponsorTitle, lib = ads(), dueIds = new Set(due.map(a => a.id)), theirs = lib.filter(a => !dueIds.has(a.id) && booked.some(b => sameSponsor(a.name, b))), seen = new Set([...dueIds, ...theirs.map(a => a.id)]);
    const value = own === undefined ? "auto" : own === null ? "none" : lib.some(a => a.id === own.id) ? own.id : "own";
    const opt = (v, label) => h("option", { value: v, selected: v === value }, label), some = (label, list) => list.length ? h("optgroup", { label }, [...list].reverse().map(a => opt(a.id, T1(a)))) : null;
    const pick = h("select", { "aria-label": `${name} sponsor`, onchange: e => {
      const v = e.target.value, x = lib.find(a => a.id === v);
      if (v === "own") return;
      W.ad = v === "new" ? place : null;
      setAd(place, v === "auto" ? undefined : v === "none" ? null : v === "new" ? { id: "", ...adFields({ label: "Ministry Partner" }) } : { id: x.id, ...adFields(x) });
    } }, opt("auto", auto ? `Scheduled: ${T1(auto)}` : due.length ? "Pick one" : "Nothing scheduled"), value === "own" ? opt("own", own.name || "New ad") : null,
      some(`Scheduled for ${shortDay(it.data.send)}`, due), some(booked.join(" and "), theirs), some("Saved", lib.filter(a => !seen.has(a.id))), opt("none", "No sponsor"), opt("new", "New ad"));
    return h("section", { class: "dg-ad", "aria-label": `${name} sponsor` },
      h("div", { class: "dg-adtop" }, h("h3", {}, name), pick),
      flag ? warn(flag) : null,
      open ? adForm(place, name, ad) : ad ? h("div", { class: "dg-adrow" }, ad.image ? M.emailKit.pic(ad.image) : h("span", { class: "dg-noimg" }),
        h("span", { class: "dg-meta" }, h("span", {}, ad.headline || ad.name || "New ad"), h("span", { class: "lbl" }, ad.name)),
        h("button", { type: "button", class: "btn quiet", "aria-label": `Edit the ${name.toLowerCase()} ad`, onclick: () => { W.ad = place; paintSponsors(); boxes.sponsors.querySelector(".dg-adform input")?.focus(); } }, "Edit")) : null);
  }
  function adForm(place, name, shown) {
    // Always the newest copy: fields save one by one, without a redraw
    const cur = () => adFor(item(), place) || shown, put1 = (k, v, o) => setAd(place, { id: cur().id || "", ...adFields(cur()), [k]: v }, o);
    const text = (label, k, o = {}) => {
      const input = o.rows ? M.emailKit.grow(h("textarea", { rows: o.rows })) : h("input", { type: "text", ...o });
      input.value = shown[k] || "";
      input.addEventListener("change", () => {
        let v = input.value.trim();
        if (v && (k === "href" || k === "image")) { const full = address(v); if (!full) { input.value = cur()[k] || ""; return void toast("That isn't a full address"); } v = input.value = full; }
        if (v !== (cur()[k] || "")) put1(k, v, { quiet: true });
      });
      return h("label", { class: o.rows || o.wide ? "wide" : "" }, h("span", { class: "lbl" }, label), input);
    };
    const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/gif,image/webp", hidden: true });
    const up = h("button", { type: "button", class: "btn quiet", onclick: () => file.click() }, "Upload an image");
    file.addEventListener("change", async () => {
      const id = MEM.screen.id, f = file.files?.[0]; if (!f) return;
      up.disabled = true; up.textContent = "Uploading";
      const url = await M.emailKit.upload(f);
      if (url && still(id, "week")) await put1("image", url); else if (up.isConnected) { up.disabled = false; up.textContent = "Upload an image"; }
    });
    const store = async () => {
      const id = MEM.screen.id, day = item().data.send, ad = cur(), known = ads().some(a => a.id === ad.id), libId = known ? ad.id : M.emailKit.newLibId("spon_");
      if (!ad.name && !ad.headline) return toast("Add a name or headline first");
      try {
        await M.emailKit.commitList(AD_LIB, list => known ? list.map(a => a.id === libId ? { ...a, ...adFields(ad) } : a) : [...list, { id: libId, ...adFields(ad), slot: place, runs: [{ from: day, to: day }] }]);
        if (!known && still(id, "week")) await setAd(place, { ...ad, id: libId });
        toast(known ? "The saved ad is updated" : `Saved and scheduled for ${longDay(day)}`);
      } catch (e) { toast(`Couldn't save: ${errText(e)}`); }
    };
    return h("div", { class: "dg-adform" },
      h("div", { class: "rd-form dg-form" }, text("Name", "name", { wide: true }), text("Label", "label", { wide: true }), text("Headline", "headline", { wide: true }), text("Text", "body", { rows: 3 }),
        text("Button", "cta", { wide: true }), text("Link", "href", { inputmode: "url", placeholder: "https://", wide: true }), text("Image", "image", { inputmode: "url", placeholder: "https://", wide: true })),
      h("div", { class: "dg-acts" }, file, up, h("button", { type: "button", class: "btn quiet", onclick: store }, ads().some(a => a.id === shown.id) ? "Update the saved ad" : "Save the ad"),
        h("button", { type: "button", class: "btn", onclick: () => { W.ad = null; paintSponsors(); } }, "Done")));
  }

  const toggle = (kind, id) => { const off = skipped(item(), kind), skip = { essays: skipped(item(), "essays"), podcasts: skipped(item(), "podcasts") }; save({ skip: { ...skip, [kind]: off.includes(id) ? off.filter(x => x !== id) : [...off, id] } }); };
  const pick = (kind, id, label) => h("input", { type: "checkbox", checked: !skipped(item(), kind).includes(id), "aria-label": `Include ${label}`, onchange: () => toggle(kind, id) });
  function paintEssays() {
    const list = essaysOf(item()), off = skipped(item(), "essays"), ids = list.map(p => p.id);
    const move = (i, to) => { ids.splice(to, 0, ids.splice(i, 1)[0]); save({ order: ids }); };
    const { from, to } = item().data, author = p => (p.tags || []).find(t => /^author-/.test(t.slug || ""))?.name || p.primary_author?.name || "";
    put(boxes.essays, h("h2", {}, "Essays ", h("span", { class: "rd-n" }, `${shortDay(from)} to ${shortDay(to)}`)),
      list.length ? h("ul", { class: "dg-items" }, list.map((p, i) => h("li", { class: off.includes(p.id) ? "off" : "" }, pick("essays", p.id, p.title),
        p.feature_image ? M.emailKit.pic(p.feature_image) : h("span", { class: "dg-noimg" }),
        h("span", { class: "dg-meta" }, h("a", { href: p.url, target: "_blank", rel: "noopener" }, p.title), h("span", { class: "lbl" }, [author(p), central(p.published_at, { weekday: "long" })].filter(Boolean).join(", "))),
        h("span", { class: "dg-move" }, h("button", { type: "button", class: "plain", disabled: i === 0, "aria-label": `Move ${p.title} up`, onclick: () => move(i, i - 1) }, icon("eb-up2")),
          h("button", { type: "button", class: "plain", disabled: i === list.length - 1, "aria-label": `Move ${p.title} down`, onclick: () => move(i, i + 1) }, icon("eb-down2")))))) : h("p", { class: "lbl" }, "No essays yet this week."));
  }
  function paintPodcasts() {
    const off = skipped(item(), "podcasts"), time = { weekday: "long", hour: "numeric", minute: "2-digit" };
    put(boxes.podcasts, h("h2", {}, "Podcasts"), h("ul", { class: "dg-items" }, item().data.podcasts.map(({ show, label, episode: e }) => e
      ? h("li", { class: off.includes(show) ? "off" : "" }, pick("podcasts", show, label), e.artwork ? M.emailKit.pic(e.artwork) : h("span", { class: "dg-noimg" }),
        h("span", { class: "dg-meta" }, h("span", {}, e.title), h("span", { class: "lbl" }, `${label}${e.number ? ` ${e.number}` : ""}. ${Date.parse(e.published_at) > Date.now() ? "Scheduled for" : "Out"} ${central(e.published_at, time)} Central`)))
      : h("li", { class: "none" }, warn(`${label} has no episode out or scheduled this week.`)))));
  }

  // -------------------------------------------------------------- the picture that ends both versions: edits.bottom
  function paintBottom() {
    const title = h("h2", {}, "At the bottom ", h("span", { class: "rd-n" }, "Free and Paid")), shown = item().edits.bottom;
    if (!shown) return put(boxes.bottom, title, h("div", { class: "dg-acts" }, h("button", { type: "button", class: "btn quiet", onclick: () => save({ bottom: { image: "", alt: "", cta: "", href: "" } }) }, "Add a picture")));
    // Always the newest copy: fields save one by one, without a redraw
    const put1 = (k, v, o) => save({ bottom: { ...(item().edits.bottom || shown), [k]: v } }, o);
    const text = (label, k, web) => {
      const input = h("input", { type: "text", ...(web ? { inputmode: "url", placeholder: "https://" } : {}) });
      input.value = shown[k];
      input.addEventListener("change", () => {
        const v = input.value.trim(), next = web && v ? address(v) : v, was = item().edits.bottom?.[k] || "";
        if (next === null) { input.value = was; return void toast("That isn't a full address"); }
        input.value = next;
        if (next !== was) put1(k, next, { quiet: true });
      });
      return h("label", { class: "wide" }, h("span", { class: "lbl" }, label), input);
    };
    const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/gif,image/webp", hidden: true });
    const up = h("button", { type: "button", class: "btn quiet", onclick: () => file.click() }, "Upload an image");
    file.addEventListener("change", async () => {
      const id = MEM.screen.id, f = file.files?.[0]; if (!f) return;
      up.disabled = true; up.textContent = "Uploading";
      const url = await M.emailKit.upload(f);
      if (url && still(id, "week")) await put1("image", url); else if (up.isConnected) { up.disabled = false; up.textContent = "Upload an image"; }
    });
    put(boxes.bottom, title, h("div", { class: "dg-adform" },
      h("div", { class: "rd-form dg-form" }, text("Image", "image", true), text("Link", "href", true), text("Link text", "cta"), text("Picture description", "alt")),
      h("div", { class: "dg-acts" }, file, up, h("button", { type: "button", class: "btn quiet", onclick: () => save({ bottom: null }) }, "Remove"))));
  }

  // -------------------------------------------------------------- the two versions
  function makeStage() {
    boxes.frame = h("iframe", { class: "dg-frame", title: "Digest preview", sandbox: "allow-same-origin allow-popups allow-popups-to-escape-sandbox" });
    boxes.bar = h("div", { class: "dg-bar" });
    boxes.notes = h("div", { class: "dg-notes" });
    boxes.kit = h("div", { class: "dg-kitnow" });
    boxes.send = h("button", { type: "button", class: "btn solid", onclick: openKit });
    boxes.finish = h("button", { type: "button", class: "btn", onclick: handOver });
    boxes.stage = h("section", { class: "dg-stage", "aria-label": "Preview" }, boxes.bar, boxes.frame, boxes.notes, boxes.kit, h("div", { class: "dg-acts dg-finish" }, boxes.send, boxes.finish));
  }
  function scheduleDraw() { clearTimeout(drawTimer); drawTimer = setTimeout(redraw, 200); }
  async function redraw() {
    const id = MEM.screen.id, n = ++drawing;
    if (!still(id, "week")) return;
    try {
      await readDesk();
      if (!still(id, "week")) return;
      const { content, notes } = await D().make(weekOf(item())), [free, paid] = await Promise.all([D().draw(content, false), D().draw(content, true)]);
      if (n !== drawing || !still(id, "week")) return;
      W.drawn = { id, content, notes, free, paid, key: D().key(content) }; W.drawErr = "";
    } catch (e) { if (n !== drawing || !still(id, "week")) return; W.drawErr = errText(e); }
    paintStage(); paintFinish();
  }
  function paintStage() {
    const d = W.drawn;
    if (W.drawErr) return put(boxes.notes, warn(W.drawErr), h("button", { type: "button", class: "btn quiet", onclick: redraw }, "Try again"));
    const v = MEM.paid ? d.paid : d.free, name = MEM.paid ? "Paid" : "Free";
    put(boxes.bar, M.chipset([["free", `Free, ${d.free.kb} KB`], ["paid", `Paid, ${d.paid.kb} KB`]], MEM.paid ? "paid" : "free", k => { MEM.paid = k === "paid"; paintStage(); }),
      h("button", { type: "button", class: "btn quiet", onclick: () => M.copy(v.html) }, icon("copy"), `Copy ${name} HTML`));
    const frame = boxes.frame, top = frame.contentWindow?.scrollY || 0;
    frame.onload = () => { const doc = frame.contentDocument; if (!doc) return; M.emailKit.hydrate(doc); frame.contentWindow.scrollTo(0, top); };
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base target="_blank"><style>html,body{margin:0;padding:0}body{background:#fff}</style></head><body>${v.html}</body></html>`;
    const texts = notesFor(d, v);
    put(boxes.notes, h("p", { class: "dg-subject" }, h("span", { class: "lbl" }, "Subject"), " ", D().subject(d.content)), texts.length ? h("ul", {}, texts.map(t => h("li", {}, t))) : null);
  }
  // Everything to know before a version goes out
  function notesFor(d, v) {
    const it = item(), open = openLinks(it).length;
    const foot = it.edits.bottom;
    return [!it.edits.intro ? "The intro isn't in yet." : "", foot && !(foot.image && foot.href) ? "The picture at the bottom needs an image and a link, so it isn't in the email." : "", open ? `${plural(open, "link isn't", "links aren't")} reviewed. ${open === 1 ? "It stays" : "They stay"} plain text.` : "", !it.edits.signature ? "Pick who it's from." : "", ...(v === d.free ? PLACES.map(([p, name]) => { const w = adWarning(it, p); return w && `${name} sponsor: ${w}`; }) : []), ...d.notes, ...v.checks.filter(c => c.key !== "letter" || it.edits.intro).map(c => c.text)].filter(Boolean);
  }
  function paintFinish() {
    const it = item(), not = W.handing || W.drawn?.id !== it.id || !!W.drawErr || !it.edits.intro || !it.edits.signature;
    boxes.send.disabled = boxes.finish.disabled = not;
    boxes.finish.textContent = W.handing === "builder" ? "Opening" : "Approve and open in Email Builder";
    const L = MEM.kit.get(it.id) || {}, up = VERSIONS.filter(([v]) => L[v]?.sendAt), soon = up.filter(([v]) => !gone(L[v]));
    boxes.send.textContent = soon.length === 2 ? "Update in Kit" : "Schedule in Kit";
    const same = up.length === 2 && L.free.sendAt === L.paid.sendAt, line = ([v, name]) => h("p", {}, `${name} ${gone(L[v]) ? "went out" : "is scheduled for"} ${D().send.fmtWhen(L[v].sendAt, "America/Chicago")}.`);
    const stale = soon.filter(([v]) => it.edits.kit?.[v] && W.drawn?.id === it.id && it.edits.kit[v] !== W.drawn.key).map(([, name]) => name);
    put(boxes.kit, same ? h("p", {}, `Free and Paid ${gone(L.free) ? "went out" : "are scheduled for"} ${D().send.fmtWhen(L.free.sendAt, "America/Chicago")}.`) : up.map(line),
      stale.length ? warn(`${stale.join(" and ")} changed since. Kit still has the earlier one until you update it.`) : null);
  }
  // Put a week in the Email Builder. Asks first when the Digest there has changes made there. Null when the team said no.
  async function toBuilder(content, key) {
    const there = await D().there(item().data.send);
    if (there && there !== key && there !== item().edits.kit?.builder && !(await D().ask("The Email Builder has a different version of this Digest. Replace it? The one there is kept in History.", { ok: "Replace" }))) return false;
    await D().open(content);
    return true;
  }
  async function handOver() {
    const id = MEM.screen.id;
    W.handing = "builder"; paintFinish();
    try {
      // What is approved is what was on screen: a week that changed elsewhere is shown first
      if (await sync(id)) return toast("This week changed. Check it, then approve again.");
      await MEM.chain;
      const { content } = await D().make(weekOf(item())), key = D().key(content);
      if (!(await toBuilder(content, key))) return;
      if (still(id) && await save({ status: "approved", kit: { ...(item().edits.kit || {}), builder: key } })) { toast("Free and Paid are in the Email Builder"); M.go("email-builder"); }
    } catch (e) { toast(`Couldn't open it: ${errText(e)}`); }
    finally { W.handing = false; if (still(id, "week")) paintFinish(); }
  }

  // -------------------------------------------------------------- Kit: both versions, one panel
  const VERSIONS = [["free", "Free"], ["paid", "Paid"]];
  const gone = L => !!L?.sendAt && Date.parse(L.sendAt) <= Date.now();
  const briefly = e => errText(e).replace(/ Use "Start new".*$/, "").replace(/^Kit [A-Z]+ \S+ -> (\d+): */, "Kit refused it ($1). ");
  let kitPanel = null, P = null;
  async function kitLinks(day) {
    const ids = await Promise.all(VERSIONS.map(([v]) => D().send.draft(day, v))), links = await Promise.all(ids.map(id => D().send.link(id)));
    return { ids: { free: ids[0], paid: ids[1] }, links: { free: links[0], paid: links[1] } };
  }
  const linkKey = L => JSON.stringify(VERSIONS.map(([v]) => [L[v]?.broadcastId || null, L[v]?.sendAt || null]));
  // What Kit has for the week on screen. A read that fails says nothing here; the panel says it.
  async function readKit(id) {
    const day = item().data.send;
    try { MEM.kit.set(id, (await kitLinks(day)).links); if (still(id, "week")) paintFinish(); } catch (e) { console.warn("Digest: Kit", e); }
  }
  const usual = v => new RegExp(`weekly digest\\s*\\|\\s*${v}$`, "i");  // "Newsletter: The Weekly Digest | Free"
  function openKit() {
    const it = item(), pr = D().send.prefs();
    kitPanel ||= D().drawer("dg-kit");
    P = { id: it.id, day: it.data.send, meta: null, metaErr: "", links: null, linkErr: "", on: { free: true, paid: true }, aud: { free: pr.free || null, paid: pr.paid || null }, date: it.data.send, time: pr.time, zone: pr.zone, from: pr.emailAddress, templateId: pr.templateId,
      picking: null, filter: "", busy: "", err: {}, fresh: {}, sent: {}, note: "" };
    kitPanel.onClose = () => { P = null; };
    kitPanel.open(); paintKit(); loadKitMeta(false); loadKitLinks();
  }
  async function loadKitMeta(refresh) {
    const p = P; p.metaErr = ""; p.meta = null; paintKit();
    try {
      const m = await D().send.meta(refresh), all = [...(m.segments || []).map(x => ({ type: "segment", ...x })), ...(m.tags || []).map(x => ({ type: "tag", ...x }))];
      p.meta = { ...m, all };
      for (const [v] of VERSIONS) {
        const a = p.aud[v], kept = (a?.criteria || []).map(c => all.find(x => x.type === c.type && x.id === c.id)).filter(Boolean), first = all.find(x => x.type === "segment" && usual(v).test(x.name));
        p.aud[v] = { mode: a?.mode === "all" ? "all" : "any", criteria: (kept.length ? kept : !a && first ? [first] : []).map(({ type, id, name }) => ({ type, id, name })) };
      }
      if (!(m.sendingAddresses || []).some(a => a.confirmed && a.email === p.from)) p.from = "";
    } catch (e) { p.metaErr = errText(e); }
    if (p === P) paintKit();
  }
  async function loadKitLinks() {
    const p = P; p.linkErr = ""; p.links = null; paintKit();
    try {
      p.links = (await kitLinks(p.day)).links;
      MEM.kit.set(p.id, p.links);
      for (const [v] of VERSIONS) if (gone(p.links[v])) p.on[v] = false;
      const at = VERSIONS.map(([v]) => p.links[v]?.sendAt).find(x => x && Date.parse(x) > Date.now()), s = at && D().send.splitIn(at, p.zone);
      if (s) { p.date = s.date; p.time = s.time; }
    } catch (e) { p.linkErr = errText(e); }
    if (p === P) { paintKit(); if (still(p.id, "week")) paintFinish(); }
  }
  const audience = a => !a?.criteria.length ? "" : a.criteria.map(c => c.name).join(a.mode === "any" ? " or " : " and ");
  const list = names => names.join(" and ");
  function kitReady() {
    const on = VERSIONS.filter(([v]) => P.on[v]), sendAt = P.date && P.time ? D().send.isoAt(P.date, P.time, P.zone) : null, d = W.drawn;
    const empty = on.find(([v]) => !P.aud[v]?.criteria.length), both = on.length === 2 && P.aud.free?.criteria.find(c => P.aud.paid?.criteria.some(x => x.type === c.type && x.id === c.id));
    const block = P.busy ? "" : P.linkErr || P.metaErr ? "Kit has to answer first." : !P.links || !P.meta ? "Checking Kit." : W.drawErr || d?.id !== P.id ? "The Digest isn't drawn yet."
      : VERSIONS.every(([v]) => gone(P.links[v])) ? "Both have gone out." : !on.length ? "Pick Free, Paid or both." : empty ? `Pick who gets ${empty[1]}.` : both ? `Free and Paid both go to ${both.name}.`
        : !sendAt ? "Pick a day and a time." : Date.parse(sendAt) < Date.now() + 2 * 60e3 ? "That time has passed." : "";
    return { on, sendAt, block };
  }
  async function schedule() {
    const p = P, id = p.id, { on, sendAt, block } = kitReady();
    if (block || p.busy) return;
    const S = D().send, when = S.fmtWhen(sendAt, p.zone), same = () => p === P && still(id, "week");
    p.busy = "check"; p.err = {}; p.note = ""; W.handing = "kit"; paintKit(); paintFinish();
    const stop = note => { p.note = note; };
    try {
      if (await sync(id)) return stop("This week changed. Check it, then schedule again.");
      await MEM.chain;
      const { content } = await D().make(weekOf(item())), key = D().key(content);
      if (!same()) return;
      if (key !== W.drawn?.key) { await redraw(); return stop("The Digest changed. Check the preview, then schedule again."); }
      const now = await kitLinks(p.day);
      if (linkKey(now.links) !== linkKey(p.links)) { p.links = now.links; return stop("Kit changed. Check it, then schedule again."); }
      const ours = Object.values(now.ids), dayOf = at => S.splitIn(at, "America/Chicago")?.date;
      const twin = (await S.all()).find(x => !ours.includes(x.draftId) && x.sendAt && Date.parse(x.sendAt) > Date.now() && dayOf(x.sendAt) === dayOf(sendAt) && /weekly digest/i.test(x.subject));
      const who = on.map(([v, name]) => `${name} to ${audience(p.aud[v])}`).join(", and "), open = openLinks(item()).length;
      const yes = await D().ask(`${who}. ${on.length === 2 ? "Both send" : "It sends"} ${when}.` + (twin ? ` Another Weekly Digest is already scheduled that day, so people may get two.` : "") + (open ? ` ${plural(open, "link isn't", "links aren't")} reviewed.` : ""),
        { title: `Schedule ${list(on.map(x => x[1]))}?`, ok: "Schedule", danger: !!twin });
      if (!yes || !same()) return;
      if (!(await toBuilder(content, key))) return;
      const { ids, links } = await kitLinks(p.day);
      if (linkKey(links) !== linkKey(p.links)) { p.links = links; return stop("Kit changed. Check it, then schedule again."); }
      const done = {};
      for (const [v, name] of on) {
        const from = p.from || null, sig = JSON.stringify([key, sendAt, p.aud[v], from]);
        if (p.sent[v] === sig && p.links[v]?.sendAt) { done[v] = key; continue; }  // this one is in; only the other is tried again
        p.busy = v; if (p === P) paintKit();
        try {
          const { html } = await D().draw(content, v === "paid");
          const r = await S.push({ draftId: ids[v], subject: D().subject(content), previewText: content.preheader, description: `${D().subject(content)} (${name})`, html, templateId: p.templateId || null, emailAddress: from, sendAt, audience: p.aud[v], confirmEveryone: false, forceNew: !!p.fresh[v] });
          p.links = { ...p.links, [v]: { broadcastId: r.broadcastId, sendAt: r.sendAt, state: r.state, editUrl: r.editUrl } };
          p.sent[v] = sig; p.fresh[v] = false; done[v] = key;
          if (r.warning) p.err[v] = { text: r.warning };
        } catch (e) {
          p.err[v] = { text: briefly(e), stale: !!e?.data?.stale };
          // An update Kit refuses may have been taken off the schedule, so ask what it has now
          try { p.links = { ...p.links, [v]: await S.link(ids[v]) }; } catch { p.linkErr = "Couldn't check what Kit has now."; }
        }
      }
      MEM.kit.set(id, p.links);
      const good = Object.keys(done);
      if (good.length) {
        S.keepPrefs({ time: p.time, zone: p.zone, emailAddress: p.from, templateId: p.templateId, free: p.aud.free, paid: p.aud.paid });
        toast(`${list(on.filter(([v]) => done[v]).map(x => x[1]))} scheduled in Kit`);
      }
      await save({ status: good.length ? "approved" : item().status, kit: { ...(item().edits.kit || {}), builder: key, ...done } }, { id });
    } catch (e) { stop(briefly(e)); }
    finally { p.busy = ""; W.handing = false; if (p === P) paintKit(); if (still(id, "week")) paintFinish(); }
  }
  async function unschedule(v, name) {
    const p = P;
    if (!(await D().ask(`${name} goes back to a draft in Kit and won't send.`, { title: `Unschedule ${name}?`, ok: "Unschedule" })) || p !== P) return;
    p.busy = v; delete p.err[v]; paintKit();
    try {
      await D().send.unschedule({ draftId: await D().send.draft(p.day, v) });
      p.links = { ...p.links, [v]: { ...p.links[v], sendAt: null, state: "draft" } }; p.sent[v] = null;
      MEM.kit.set(p.id, p.links); toast(`${name} is a draft in Kit`);
    } catch (e) { p.err[v] = { text: briefly(e) }; }
    p.busy = ""; if (p === P) paintKit(); if (still(p.id, "week")) paintFinish();
  }
  async function sendTest(v, name) {
    const p = P, d = W.drawn;
    p.busy = `test-${v}`; delete p.err[v]; paintKit();
    try {
      const r = await D().send.test({ subject: `${D().subject(d.content)} (${name})`, previewText: d.content.preheader, html: d[v].html, templateId: p.templateId || null, emailAddress: p.from || null });
      toast(`Test queued for ${r?.email || "you"}`);
    } catch (e) { p.err[v] = { text: briefly(e) }; }
    p.busy = ""; if (p === P) paintKit();
  }
  function paintKit() {
    const d = kitPanel; if (!P || !d?.isOpen) return;
    const it = item(), w = W.drawn?.id === P.id ? W.drawn : null, S = D().send, busy = !!P.busy, keepAt = document.activeElement?.dataset?.kf, caret = keepAt ? document.activeElement.selectionStart : 0, top = d.body.scrollTop;
    const { sendAt, block, on } = kitReady(), btn = (label, onclick, o = {}) => h("button", { type: "button", class: "btn quiet", disabled: busy, onclick, ...o }, label);
    const addrs = (P.meta?.sendingAddresses || []).filter(a => a.confirmed), def = addrs.find(a => a.isDefault)?.email;
    const part = (title, ...kids) => h("section", { class: "dg-kpart" }, title ? h("h3", {}, title) : null, kids);
    put(d.body,
      h("div", { class: "eb-dhead" }, h("div", {}, h("h2", {}, "Schedule in Kit"), h("p", { class: "lbl" }, `Issue ${issueOf(it) ?? ""}, ${longDay(P.day)}`)), h("button", { type: "button", class: "x", "aria-label": "Close", onclick: () => d.close() }, icon("x"))),
      w ? h("div", { class: "dg-ksubj" }, h("p", {}, D().subject(w.content)), w.content.preheader ? h("p", { class: "lbl" }, w.content.preheader) : null) : null,
      P.linkErr ? h("div", { class: "dg-acts" }, warn(`Couldn't check what's already in Kit. ${P.linkErr}`), btn("Try again", loadKitLinks)) : null,
      P.metaErr ? h("div", { class: "dg-acts" }, warn(`Couldn't load the audiences from Kit. ${P.metaErr}`), btn("Try again", () => loadKitMeta(false))) : null,
      VERSIONS.map(([v, name]) => kitVersion(v, name, w, btn)),
      part("When", h("div", { class: "eb-form eb-when" },
        h("input", { type: "date", value: P.date, "aria-label": "Send date", disabled: busy, onchange: e => { P.date = e.target.value; paintKit(); } }),
        h("input", { type: "time", value: P.time, "aria-label": "Send time", disabled: busy, onchange: e => { P.time = e.target.value; paintKit(); } }),
        h("select", { "aria-label": "Time zone", disabled: busy, onchange: e => { P.zone = e.target.value; paintKit(); } }, S.ZONES.map(([z, l]) => h("option", { value: z, selected: z === P.zone }, l)))),
        sendAt && P.date !== P.day ? warn(`This Digest is dated ${longDay(P.day)}.`) : null),
      part("From", h("select", { "aria-label": "From", disabled: busy || !P.meta, onchange: e => { P.from = e.target.value; } },
        h("option", { value: "" }, !P.meta ? "Loading" : def ? `Kit's default: ${def}` : "Kit's default"), addrs.map(a => h("option", { value: a.email, selected: a.email === P.from }, (a.fromNames || []).length === 1 ? `${a.fromNames[0]} <${a.email}>` : a.email)))));
    const armed = on.length && on.every(([v]) => P.links?.[v]?.sendAt);
    put(d.foot, P.note ? h("div", { class: "dg-knote" }, warn(P.note)) : null,
      h("span", { class: "eb-why" }, busy ? "" : block || `${list(on.map(x => x[1]))} send${on.length === 1 ? "s" : ""} ${S.fmtWhen(sendAt, P.zone)}.`),
      h("button", { type: "button", class: "btn solid", disabled: busy || !!block, onclick: schedule }, ["check", "free", "paid"].includes(P.busy) ? P.busy === "check" ? "Checking" : `Scheduling ${P.busy === "free" ? "Free" : "Paid"}` : `${armed ? "Update" : "Schedule"} ${on.length ? list(on.map(x => x[1])) : ""}`.trim()));
    d.body.scrollTop = top;
    if (keepAt) { const n = d.body.querySelector(`[data-kf="${keepAt}"]`); if (n) { n.focus(); n.setSelectionRange?.(caret, caret); } }
  }
  function kitVersion(v, name, w, btn) {
    const L = P.links?.[v], out = gone(L), a = P.aud[v], busy = !!P.busy, S = D().send, err = P.err[v], picking = P.picking === v, needle = P.filter.trim().toLowerCase();
    const has = x => a.criteria.some(c => c.type === x.type && c.id === x.id);
    const flip = x => { a.criteria = has(x) ? a.criteria.filter(c => !(c.type === x.type && c.id === x.id)) : [...a.criteria, { type: x.type, id: x.id, name: x.name }]; paintKit(); };
    const hits = picking ? P.meta.all.filter(x => !needle || x.name.toLowerCase().includes(needle)) : [], notes = w ? notesFor(w, w[v]) : [];
    return h("section", { class: `dg-kv${P.on[v] ? "" : " off"}`, "aria-label": name },
      h("div", { class: "dg-kvtop" }, h("label", { class: "toggle" }, h("input", { type: "checkbox", checked: P.on[v], disabled: busy || out, onchange: e => { P.on[v] = e.target.checked; paintKit(); } }), h("h3", {}, name)),
        w ? h("span", { class: "lbl" }, `${w[v].kb} KB`) : null),
      L?.broadcastId ? h("div", { class: "dg-acts" }, h("span", { class: "rd-status", style: `--c: ${out ? "var(--cat-8)" : L.sendAt ? "var(--accent)" : "var(--c-subscriber)"}` }, out ? `Sent ${S.fmtWhen(L.sendAt, P.zone)}` : L.sendAt ? `Scheduled ${S.fmtWhen(L.sendAt, P.zone)}` : "Draft in Kit"),
        h("span", { class: "dg-kacts" }, S.kitUrl(L.editUrl) ? h("a", { class: "btn quiet", href: S.kitUrl(L.editUrl), target: "_blank", rel: "noopener noreferrer" }, "Open in Kit") : null, L.sendAt && !out ? btn("Unschedule", () => unschedule(v, name)) : null)) : null,
      err ? h("div", { class: "dg-acts" }, warn(err.text), err.stale ? btn("Make a new one", () => { P.fresh[v] = true; delete P.err[v]; paintKit(); }) : null) : null,
      out || !P.on[v] ? null : [
        !P.meta ? P.metaErr ? null : h("div", { class: "skel", style: "height: 44px" }) : h("div", { class: "dg-kaud" }, a.criteria.length ? h("div", { class: "chips" }, a.criteria.map(c => h("button", { type: "button", class: "chip", "aria-pressed": "true", "aria-label": `Remove ${c.name}`, disabled: busy, onclick: () => flip(c) }, c.name, icon("x")))) : h("span", { class: "lbl" }, "No audience"),
          btn(picking ? "Done" : a.criteria.length ? "Change" : "Pick an audience", () => { P.picking = picking ? null : v; P.filter = ""; paintKit(); }, { "aria-label": picking ? "Done picking" : `Change who gets ${name}` })),
        P.meta && a.criteria.length > 1 ? M.chipset([["any", "In any of these"], ["all", "In all of these"]], a.mode, m => { a.mode = m; paintKit(); }) : null,
        picking ? h("div", { class: "dg-kpick" }, h("div", { class: "eb-form" }, h("input", { type: "search", value: P.filter, "data-kf": "filter", placeholder: "Find a segment or tag", "aria-label": "Find a segment or tag", oninput: e => { P.filter = e.target.value; paintKit(); } }), btn("Refresh", () => { P.picking = null; loadKitMeta(true); })),
          h("div", { class: "eb-aud-list" }, hits.slice(0, 12).map(x => h("button", { type: "button", class: "eb-audopt", "aria-pressed": String(has(x)), onclick: () => flip(x) }, h("span", { class: "eb-box" }, icon("check")), h("span", {}, x.name), h("span", { class: "eb-is" }, x.type === "segment" ? "Segment" : "Tag"))),
            hits.length > 12 ? h("p", { class: "lbl" }, `${hits.length - 12} more. Type to find one.`) : hits.length ? null : h("p", { class: "lbl" }, "Nothing matches."))) : null,
        notes.length ? h("ul", { class: "dg-knotes" }, notes.map(t => h("li", {}, t))) : null,
        w && P.meta ? h("div", { class: "dg-acts" }, btn(P.busy === `test-${v}` ? "Sending" : "Send a test", () => sendTest(v, name), { "aria-label": `Send a ${name} test` }), h("span", { class: "lbl" }, `Goes to everyone tagged ${P.meta.testTag || "mo-email-test"}`)) : null]);
  }

  const off = T().onChange(paint);
  // The ads changed, here or in Sponsorships & CTAs. Every draw reads them, so only a real change redraws.
  const offAds = M.emailKit.onLibs(() => { if (still(MEM.screen.id, "week") && MEM.bookings && item() && boxes.sponsors && deskNow() !== deskShown) { paintSponsors(); scheduleDraw(); } });
  MEM.repaint = paint;
  readDesk(true).then(() => MEM.repaint?.(), () => {});
  paint();
  if (MEM.screen.id) sync(MEM.screen.id).catch(() => {});
  return { el, update() {}, leave() { alive = false; if (MEM.repaint === paint) MEM.repaint = null; clearTimeout(drawTimer); kitPanel?.close(); offAds(); off?.(); } };
}

document.head.append(h("style", { id: "dg-style" }, `
.view.dg { max-width: 1440px }
.dg-top { display: grid; gap: 14px } .dg-finish { justify-self: start }
.dg-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 28px; align-items: start }
.dg-card { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr) } .rd .dg-card > h2 { margin: 0 }
.dg-docline { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; margin: 0; overflow-wrap: anywhere } .dg-docline svg { width: 18px; height: 18px; flex: none; color: var(--accent) } .dg-docline a { color: var(--accent); text-decoration: underline }
.dg-paste { display: flex; gap: 12px; align-items: stretch } .dg-paste textarea { min-height: 50px; flex: 1 1 auto } .dg-paste .btn { flex: none }
.dg-form { margin: 0 } .dg-form:empty { display: none }
.dg-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px } .dg-card .dg-acts { justify-content: space-between }
.dg-busy { margin: 0; color: var(--muted) } .dg-busy::after { content: ""; display: block; width: 180px; height: 3px; margin-top: 10px; border-radius: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent) 0 0 / 200% 100%; animation: shimmer 1.2s linear infinite }
.dg-links { display: grid; gap: 14px; max-width: 860px }
.dg-link { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) } .dg-link p { margin: 0 } .dg-link.open { border-color: var(--rule-strong) } .dg-link.off .dg-line { color: var(--muted) }
.dg-line { font-size: 18px; line-height: 1.6; overflow-wrap: anywhere } .dg-line mark { background: color-mix(in srgb, var(--accent) 20%, transparent); color: inherit; border-radius: 2px; padding: 1px 2px } .dg-link.on .dg-line mark { background: none; text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 3px } .dg-link.off .dg-line mark { background: none }
.dg-to { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; align-items: start } .dg-to svg { width: 18px; height: 18px; margin-top: 3px; color: var(--accent) } .dg-to a { display: grid; gap: 2px; overflow-wrap: anywhere } .dg-url { color: var(--accent); font-size: 15px } .dg-to a:hover .dg-url { text-decoration: underline }
.dg-edit input { width: 100% }
.dg-add { display: grid; gap: 14px; max-width: 860px } .dg-add label { display: grid; gap: 6px }
.dg-signers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px }
.dg-signer { display: grid; justify-items: start; align-content: start; gap: 10px; padding: 14px; border: 1px solid var(--rule); border-radius: 8px; background: var(--field); text-align: left; cursor: pointer } .dg-signer:hover { border-color: var(--rule-strong) } .dg-signer.on { border-color: var(--accent); background: var(--tint); box-shadow: inset 0 0 0 1px var(--accent) }
.dg-signer img { width: 48px; height: 48px; border-radius: 50%; object-fit: cover } .dg-signer > span { display: grid; gap: 2px } .dg-signer .lbl { font-size: 14px; line-height: 1.35 }
.dg-items { list-style: none; margin: 0; padding: 0; display: grid } .dg-items li { display: grid; grid-template-columns: 20px 64px minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 12px 0; border-top: 1px solid var(--rule) } .dg-items li:first-child { border-top: 0; padding-top: 0 } .dg-items li.none { grid-template-columns: minmax(0, 1fr) }
.dg-items input { width: 18px; height: 18px; accent-color: var(--accent) } .dg-items img, .dg-noimg { width: 64px; height: 48px; border-radius: 5px; object-fit: cover; background: var(--tint) }
.dg-items li.off img, .dg-items li.off .dg-meta { opacity: .45 } .dg-meta { display: grid; gap: 2px; overflow-wrap: anywhere } .dg-meta a:hover { text-decoration: underline } .dg-meta .lbl { font-size: 14px }
.dg-move { display: grid } .dg-move button { display: grid; place-items: center; width: 34px; height: 26px; color: var(--muted) } .dg-move button:hover { color: var(--ink) } .dg-move button:disabled { opacity: .25 } .dg-move svg { width: 18px; height: 18px }
.dg-ad { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); padding-top: 16px; border-top: 1px solid var(--rule) } .dg-ad h3, .dg-kv h3, .dg-kpart h3 { margin: 0; font-size: 17px; font-weight: 600 }
.dg-adtop { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 14px; align-items: center } .dg-adtop select { width: 100%; min-width: 0 }
.dg-adrow { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: 14px; align-items: center } .dg-adrow img { width: 64px; height: 48px; border-radius: 5px; object-fit: cover } .dg-adrow .dg-meta > span:first-child { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden }
.dg-adform { display: grid; gap: 16px } .dg-adform textarea { width: 100% }
.dg-kitnow { display: grid; gap: 6px } .dg-kitnow p { margin: 0 } .dg-kitnow:empty { display: none }
.dg-ksubj { display: grid; gap: 4px } .dg-ksubj p { margin: 0; overflow-wrap: anywhere } .dg-ksubj p:first-child { font-size: 18px }
.dg-kv { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); padding: 18px 20px; border: 1px solid var(--rule-strong); border-radius: 8px } .dg-kv.off { border-color: var(--rule) } .dg-kv.off h3 { color: var(--muted) }
.dg-kvtop { display: flex; justify-content: space-between; align-items: center; gap: 12px } .dg-kvtop .toggle { display: inline-flex; align-items: center; gap: 12px; cursor: pointer }
.dg-kv .dg-acts { justify-content: space-between } .dg-kacts { display: flex; flex-wrap: wrap; gap: 8px } .dg-kaud { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px } .dg-kaud .chip { text-align: left; white-space: normal } .dg-kaud .chip svg { width: 13px; height: 13px; flex: none }
.dg-kpick { display: grid; gap: 10px } .dg-knotes { margin: 0; padding-left: 20px; display: grid; gap: 4px; font-size: 15px } .dg-kpart { display: grid; gap: 12px } .dg-kpart > select { width: 100% } .dg-knote { flex: 1 1 100% }
.dg-stage { position: sticky; top: 20px; display: grid; gap: 14px; min-width: 0 } .dg-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; min-height: 44px } .dg-bar .btn svg { width: 16px; height: 16px }
.dg-frame { width: 100%; height: min(66vh, 900px); border: 1px solid var(--rule); border-radius: 10px; background: #fff }
.dg-notes { font-size: 15px } .dg-notes ul { margin: 10px 0 0; padding-left: 20px; display: grid; gap: 4px } .dg-subject { margin: 0; overflow-wrap: anywhere }
@media (max-width: 1080px) { .dg-grid { grid-template-columns: minmax(0, 1fr) } .dg-stage { position: static } }
@media (max-width: 760px) {
  .dg-paste { display: grid } .dg-form { grid-template-columns: minmax(0, 1fr) }
  .dg-signers { grid-template-columns: minmax(0, 1fr) } .dg-signer { grid-template-columns: 48px minmax(0, 1fr); align-items: center }
  .dg-items li { grid-template-columns: 20px 56px minmax(0, 1fr) auto; gap: 10px } .dg-items img, .dg-noimg { width: 56px; height: 42px } .dg-move button { width: 40px; height: 32px }
  .dg-link .dg-acts .btn { flex: 1 1 auto }
}
`));

(function boot() {
  if (!M.tools?.register || !M.ICONS["group-review"] || !M.digestKit) return void setTimeout(boot, 60);
  M.addView("review-digest", "Digest", view, { group: "review", icon: M.ICONS["review-digest"] });
  // the rail's number: this week's digest until it is approved
  if (Array.isArray(M.hooks?.count)) M.hooks.count.push(() => ({ "review-digest": (MEM.list || []).filter(x => x.status === "new" && x.send >= todayCentral()).length }));
  const tick = () => { if (T().status() === "connected" && !document.hidden) loadList(); };
  T().ready.then(tick);
  T().onChange(s => { if (s === "connected") tick(); });
  setInterval(tick, 10 * 60e3);
})();
