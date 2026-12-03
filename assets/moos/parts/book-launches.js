// MOOS module: Documents > Book Launches. The launch kit for each Mere O staff book (Ian, Dec 3): the schedule, every
// graphic with a download, the social posts, the emails, the Digest blurb, the podcast read, the Meta ads and the copy
// to reuse anywhere, each with a Copy button.
// Content: docs/book-launches.json (text only, drawn here as elements, never HTML from the file) and its pictures in
// docs/img/book-launches/. The kit was built in MOCA website/previews/book-launch-2027/ (launch-kit/, README.md);
// to change a book, regenerate the JSON from there.
const M = window.MOOS;
const { h, put, icon, toast } = M;

M.ICONS["book-launch"] = '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>';
M.ICONS["doc-download"] ||= '<path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M5 20h14"/>';

const HERE = new URL(import.meta.url);
const asset = name => { const u = new URL("../docs/" + name, HERE), v = HERE.searchParams.get("v"); if (v) u.searchParams.set("v", v); return u.href; };
const imgOk = src => typeof src === "string" && /^img\/book-launches\/[\w-]+\.jpg$/.test(src);
const KEY = "moos-book-launch";

let data = null, loading = null;
const load = () => loading ||= fetch(asset("book-launches.json")).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .catch(e => { loading = null; throw e; });

async function download(src, btn) {
  if (!imgOk(src)) return;
  btn.disabled = true;
  try {
    const r = await fetch(asset(src));
    if (!r.ok) throw new Error("HTTP " + r.status);
    const blob = await r.blob(), filename = src.split("/").pop();
    const dl = await M.use("downloads");
    if (dl?.save) await dl.save({ filename, data: blob });
    else {
      const a = h("a", { href: URL.createObjectURL(blob), download: filename, hidden: true });
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }
  } catch (e) { if (e?.code !== "declined") toast("Couldn't save the picture"); }
  finally { btn.disabled = false; }
}

const copyBtn = text => h("button", { type: "button", class: "btn quiet bl-copy", onclick: () => M.copy(text) }, icon("copy"), "Copy");
const block = (label, text) => h("div", { class: "bl-block" },
  h("div", { class: "bl-block-head" }, h("span", {}, label), copyBtn(text)),
  h("p", { class: "bl-text" }, text));
const thumb = src => imgOk(src) ? h("img", { class: "bl-thumb", src: asset(src), alt: "", loading: "lazy", decoding: "async" }) : null;
const section = (title, ...kids) => h("section", { class: "bl-sec" }, h("h2", {}, title), ...kids);

function render(b) {
  const emailText = e => [`Subject: ${e.subject}`, `Preview: ${e.preview}`, "", ...e.body.flatMap(p => [p, ""]), `[Button: ${e.button}]`, e.after ? `\n${e.after}` : ""].join("\n").trim();
  return h("div", { class: "bl-page" },
    h("p", { class: "bl-meta" }, `${b.author} · ${b.publisher} · on sale ${b.date} · `,
      h("a", { href: b.page, target: "_blank", rel: "noopener" }, b.page.replace("https://", "")),
      ` · sign-ups are tagged ${b.tags.join(" and ")} in Ghost and Kit`),
    section("Schedule", h("ol", { class: "bl-sched" }, b.schedule.map(s =>
      h("li", {}, h("b", {}, s.when), h("span", {}, s.what), h("span", { class: "bl-muted" }, s.assets || ""))))),
    section("Graphics", h("div", { class: "bl-grid" }, b.graphics.filter(g => imgOk(g.file)).map(g => {
      const btn = h("button", { type: "button", class: "btn quiet" }, icon("doc-download"), "Download");
      btn.onclick = () => download(g.file, btn);
      return h("figure", { class: "bl-fig" + (/(wide|email|og)\.jpg$/.test(g.file) ? " bl-wide" : "") },
        h("img", { src: asset(g.file), alt: `${b.title}: ${g.name}`, loading: "lazy", decoding: "async" }),
        h("figcaption", {}, h("b", {}, g.name), h("span", { class: "bl-muted" }, g.spec), btn));
    }))),
    section("Social posts", h("div", { class: "bl-list" }, b.posts.map(p =>
      h("article", { class: "card bl-post" }, thumb(p.graphic), h("div", { class: "bl-stack" }, h("h3", {}, p.name), p.copy.map(c => block(c.label, c.text))))))),
    section("Emails", h("div", { class: "bl-emails" }, b.emails.map(e =>
      h("article", { class: "card bl-email" },
        h("div", { class: "bl-block-head" }, h("div", {}, h("h3", {}, e.name), h("span", { class: "bl-muted" }, e.when)), copyBtn(emailText(e))),
        h("dl", { class: "bl-dl" }, h("dt", {}, "Subject"), h("dd", {}, e.subject), h("dt", {}, "Preview"), h("dd", {}, e.preview)),
        h("div", { class: "bl-mail" }, e.body.map(p => h("p", {}, p)), h("p", { class: "bl-mail-btn" }, h("span", {}, e.button)), e.after ? h("p", { class: "bl-muted" }, e.after) : null))))),
    section("Newsletter and podcast", h("div", { class: "bl-two" }, block("Mere Orthodoxy Digest blurb", b.digest), block("Host read, about 30 seconds", b.podcast))),
    section("Meta ads", h("div", { class: "bl-list" }, b.ads.map(a =>
      h("article", { class: "card bl-post" }, thumb(a.graphic), h("div", { class: "bl-stack" }, h("h3", {}, a.name),
        block("Primary text", a.primary), block("Headline", a.headline), block("Description", a.description), h("p", { class: "bl-muted" }, `Button: ${a.button}`)))))),
    section("Copy for anywhere", h("div", { class: "bl-two" }, b.anywhere.map(c => block(c.label, c.text)))));
}

function view() {
  const sel = h("select", { class: "bl-pick", "aria-label": "Book" });
  const head = h("div", { class: "head rise" }, h("div", {}, h("h1", {}, "Book Launches"), h("p", { class: "bl-sub" }, "Launch kits for Mere O staff books")), h("div", { class: "actions" }, sel));
  const body = h("div", { class: "bl-body rise", style: "--i: 1" }, h("div", { class: "skel", style: "height: 60vh" }));
  const el = h("div", { class: "view blv" }, head, body);
  const show = slug => {
    const b = data && data.books?.find(x => x.slug === slug);
    if (!b) return;
    try { localStorage.setItem(KEY, slug); } catch {}
    put(body, render(b));
  };
  const fail = () => put(body, h("div", { class: "card empty" }, h("h2", {}, "Couldn't load the launch kits"),
    h("button", { type: "button", class: "btn quiet", onclick: () => { put(body, h("div", { class: "skel", style: "height: 60vh" })); go(); } }, "Try again")));
  const go = () => load().then(d => {
    data = d;
    put(sel, d.books.map(b => h("option", { value: b.slug }, `${b.title} (${b.date})`)));
    let want = null; try { want = localStorage.getItem(KEY); } catch {}
    sel.value = d.books.some(b => b.slug === want) ? want : d.books[0].slug;
    show(sel.value);
  }, fail);
  sel.onchange = () => show(sel.value);
  go();
  return { el, update() {}, leave() {} };
}

document.head.append(h("style", {}, `
.blv { max-width: 1132px }
.blv .head { flex-wrap: wrap; row-gap: 14px }
.blv .bl-sub { margin: 4px 0 0; color: var(--muted) }
.blv .bl-pick { min-width: 260px }
.blv .bl-meta { margin: 0 0 8px; color: var(--muted); font-size: 15px }
.blv .bl-sec { margin-top: 36px }
.blv .bl-sec > h2 { margin: 0 0 14px; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted) }
.blv .bl-muted { color: var(--muted); font-size: 14px }
.blv .bl-sched { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--rule) }
.blv .bl-sched li { display: grid; grid-template-columns: 140px minmax(0, 1fr) minmax(0, 220px); gap: 14px; padding: 10px 0; border-bottom: 1px solid var(--rule) }
.blv .bl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 18px; align-items: start }
.blv .bl-fig { margin: 0 } .blv .bl-wide { grid-column: span 2 }
.blv .bl-fig img { display: block; width: 100%; height: auto; border: 1px solid var(--rule); border-radius: 6px }
.blv .bl-fig figcaption { display: grid; gap: 4px; margin-top: 8px; justify-items: start; font-size: 14px }
.blv .bl-list { display: grid; gap: 16px }
.blv .bl-post { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 18px; align-items: start }
.blv .bl-thumb { display: block; width: 100%; height: auto; border-radius: 6px }
.blv .bl-stack { display: grid; gap: 12px; min-width: 0 }
.blv h3 { margin: 0; font-size: 17px }
.blv .bl-block { border: 1px solid var(--rule); border-radius: 8px; overflow: hidden }
.blv .bl-block-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 12px; background: var(--tint); font-size: 13px; color: var(--muted) }
.blv .bl-email > .bl-block-head { background: none; padding: 0 0 6px; color: inherit }
.blv .bl-text { margin: 0; padding: 12px; white-space: pre-wrap }
.blv .bl-emails { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start }
.blv .bl-email { display: grid; gap: 10px }
.blv .bl-dl { display: grid; grid-template-columns: 70px minmax(0, 1fr); gap: 4px 10px; margin: 0 } .blv .bl-dl dt { color: var(--muted) } .blv .bl-dl dd { margin: 0 }
.blv .bl-mail { padding: 14px 16px; border-radius: 8px; background: var(--tint) } .blv .bl-mail p { margin: 0 0 10px }
.blv .bl-mail-btn span { display: inline-block; padding: 8px 14px; border-radius: 4px; background: var(--ink); color: var(--paper, #fff); font-size: 14px }
.blv .bl-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start }
@media (max-width: 760px) {
  .blv .bl-pick { flex: 1 1 100%; min-width: 0 }
  .blv .bl-sched li { grid-template-columns: minmax(0, 1fr); gap: 2px }
  .blv .bl-post { grid-template-columns: minmax(0, 1fr) } .blv .bl-thumb { max-width: 200px }
  .blv .bl-emails, .blv .bl-two { grid-template-columns: minmax(0, 1fr) }
  .blv .bl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px }
  .blv .btn { min-height: 44px }
}
`));

M.addView("doc-book-launches", "Book Launches", view, { group: "documents", icon: M.ICONS["book-launch"] });
