// MOOS module: Board Reports (Documents). Ian, Dec 3: "Put these in there as interactive reports with an Export PDF button.
// Make a dropdown selector to select which report you want. Make a New Report button that runs this analysis again and
// generates a new monthly report. When you click New Report, it should ask you what month and year you want."
//
// Finances access only (VIEW_PERM in moos.html). Store: the collection board, which only the owner reads and writes in the
// artifact (its db rule) and only Finances holders read on the site (mo-admin SECTION_COLLS). Read one document at a time,
// and only once the view opens:
//   board/index                       { reports: [{ id: "2026-11", label: "November 2026", key, html: <parts>, pdf: <parts>, at }] }
//   board/<key>-html-<n>              { d: "<part of the report's HTML>" }    key = month plus build time, e.g. 2026-11-202612031410
//   board/<key>-pdf-<n>               { d: "<part of the PDF, base64>" }
// website/tools/board-report/push.mjs makes these documents.
// Each report is a standalone page (business/board-report-<date>.html). It is drawn in a frame with scripts off; this
// module gives its charts their tooltips. Export PDF saves the PDF made with the report, or prints the frame when none.
//
// New Report writes syncq/board-request { month: "YYYY-MM", by, at }. The office Mac's task moos-board-report picks it up,
// runs the analysis (skills/board-report.md), pushes the report here and reports in syncq/board-status
// { state: "running" | "done" | "failed", month, step, at, error }.
const M = window.MOOS;
const { S, h, put, icon, toast, listen } = M;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const labelOf = id => { const [y, m] = id.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
const PICK_KEY = "moos-board-report";

M.ICONS["board-report"] = '<path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V7"/><path d="M17 16v-8"/>';
M.ICONS["board-new"] = '<path d="M12 5v14"/><path d="M5 12h14"/>';
M.ICONS["doc-download"] ||= '<path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M5 20h14"/>';

// ---------------------------------------------------------------- the store
let index = null, request = null, status = null;
const views = new Set();
const repaint = () => views.forEach(v => v.paint());
let attached = false;
function attach() {  // on the view's first opening, so nobody without Finances reads the store
  if (attached || !M.db) return;
  attached = true;
  listen(M.db.doc("board/index"), d => { index = d.data()?.reports || []; repaint(); });
  listen(M.db.doc("syncq/board-request"), d => { request = d.data() || null; repaint(); });
  listen(M.db.doc("syncq/board-status"), d => { status = d.data() || null; repaint(); });
}

// Each push writes its parts under a fresh key (month plus build time), so a new report never overwrites the one being read
async function parts(r, kind, n) {
  const docs = await Promise.all(Array.from({ length: n }, (_, i) => M.db.doc(`board/${r.key}-${kind}-${i}`).get()));
  if (docs.some(d => !d.exists)) throw new Error("missing part");
  return docs.map(d => d.data().d).join("");
}
const htmlCache = new Map();
const htmlOf = r => {
  const k = r.key || r.id;
  if (!htmlCache.has(k)) htmlCache.set(k, parts(r, "html", r.html).catch(e => { htmlCache.delete(k); throw e; }));
  return htmlCache.get(k);
};

// Where a request stands: queued until the Mac starts it, running while it works, then done or failed
const ago = iso => iso ? Date.now() - new Date(iso) : Infinity;
function phase() {
  if (status?.state === "running" && ago(status.at) < 3 * 3600e3) return "running";
  if (request && (!status?.at || request.at > status.at) && ago(request.at) < 36 * 3600e3) return "queued";
  if (status?.state === "failed" && request && status.month === request.month) return "failed";
  if (status?.state === "done" && ago(status.at) < 10 * 60e3) return "done";
  return "idle";
}

// ---------------------------------------------------------------- the report frame
// The report's own HTML, minus anything that runs: its tooltip script is replaced by the one below
function clean(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, iframe, object, embed, base, meta[http-equiv]").forEach(x => x.remove());
  doc.querySelectorAll("*").forEach(el => [...el.attributes].forEach(a => {
    if (/^on/i.test(a.name) || (/^(href|src|xlink:href|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
  }));
  // Links in a report open outside MOOS
  doc.querySelectorAll("a[href]").forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
  return "<!doctype html>" + doc.documentElement.outerHTML;
}

function wire(frame) {
  const d = frame.contentDocument, w = frame.contentWindow;
  if (!d?.body) return;
  // Height follows the report, so the page scrolls once (no scroll box inside a scroll box)
  const fit = () => {  // from the body, not scrollHeight, which never drops below the frame's own height
    const cs = w.getComputedStyle(d.body);
    frame.style.height = Math.ceil(d.body.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom)) + "px";
  };
  fit();
  new w.ResizeObserver(fit).observe(d.body);
  d.fonts?.ready.then(fit);
  // The report's tooltips: the same behavior as its own script
  const tip = d.getElementById("tip");
  if (!tip) return;
  const show = el => {
    tip.textContent = el.getAttribute("data-tip");
    tip.hidden = false;
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    const cx = r.left + r.width / 2 + w.scrollX, min = w.scrollX + 8, max = w.scrollX + d.documentElement.clientWidth - tw - 8;
    tip.style.left = Math.max(min, Math.min(cx - tw / 2, max)) + "px";
    tip.style.top = (r.top + w.scrollY - th - 10) + "px";
  };
  const hide = () => { tip.hidden = true; };
  d.querySelectorAll("[data-tip]").forEach(el => {
    el.addEventListener("pointerenter", () => show(el));
    el.addEventListener("pointerleave", hide);
    el.addEventListener("focus", () => show(el));
    el.addEventListener("blur", hide);
  });
}

// ---------------------------------------------------------------- export
const fileOf = r => `Mere Orthodoxy Board Report ${r.label || labelOf(r.id)}.pdf`;
async function exportPdf(r, frame, btn) {
  btn.disabled = true; btn.setAttribute("aria-busy", "true");
  try {
    if (r.pdf) {
      const b64 = await parts(r, "pdf", r.pdf), bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const dl = await M.use("downloads");
      if (dl?.save) await dl.save({ filename: fileOf(r), data: bytes });
      else {
        const a = h("a", { href: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), download: fileOf(r), hidden: true });
        document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      }
    } else frame.contentWindow.print();  // no PDF stored with this report: the print dialog's Save as PDF
  } catch (e) { if (e?.code !== "declined") toast("Couldn't export the PDF"); }
  finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
}

// ---------------------------------------------------------------- New Report
function lastFullMonth() { const d = new Date(); d.setDate(0); return [d.getFullYear(), d.getMonth() + 1]; }
function newReportDialog() {
  const [y0, m0] = lastFullMonth(), now = new Date();
  const month = h("select", { name: "month", required: true }, MONTHS.map((n, i) => h("option", { value: i + 1, selected: i + 1 === m0 }, n)));
  const year = h("select", { name: "year", required: true },
    [now.getFullYear() - 1, now.getFullYear()].map(y => h("option", { value: y, selected: y === y0 }, String(y))));
  const note = h("p", { class: "br-dlg-note" });
  const go = h("button", { class: "btn solid" }, "Request report");
  const close = () => { dlg.close(); dlg.remove(); };
  const pick = () => `${year.value}-${String(month.value).padStart(2, "0")}`;
  const check = () => {
    const id = pick(), have = (index || []).some(r => r.id === id), [y, m] = id.split("-").map(Number);
    const ahead = y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth() + 1);
    const current = y === now.getFullYear() && m === now.getMonth() + 1;
    go.disabled = ahead;
    note.textContent = ahead ? `${labelOf(id)} hasn't started yet.` : current ? `${labelOf(id)} isn't over yet. The report would cover it only through today.`
      : have ? `There is already a ${labelOf(id)} report. A new one replaces it.` : "";
    note.hidden = !note.textContent;
  };
  month.onchange = year.onchange = check;
  const dlg = h("dialog", { class: "moos-dlg", onclose: () => dlg.remove(), onclick: e => { if (e.target === dlg) close(); } },
    h("form", { class: "dlg-form", onsubmit: async e => {
      e.preventDefault();
      const id = pick();
      const ok = await M.save(() => M.db.doc("syncq/board-request").set({ month: id, by: S.me, at: new Date().toISOString() }), `${labelOf(id)} report requested`);
      if (ok) close();
    } },
      h("h2", {}, "New board report"),
      h("p", { class: "br-dlg-lead" }, "Which month should it cover?"),
      h("div", { class: "br-dlg-row" },
        h("label", { class: "dlg-field" }, h("span", { class: "lbl" }, "Month"), month),
        h("label", { class: "dlg-field" }, h("span", { class: "lbl" }, "Year"), year)),
      note,
      h("p", { class: "br-dlg-how" }, "The office Mac runs the analysis within the hour and the report appears here when it's done, usually an hour or two later."),
      h("div", { class: "actions" }, go, h("button", { type: "button", class: "btn quiet", onclick: close }, "Cancel"))));
  check();
  document.body.append(dlg);
  dlg.showModal();
}

// ---------------------------------------------------------------- the view
function view() {
  attach();
  const sel = h("select", { class: "br-pick", "aria-label": "Report", onchange: () => { remember(sel.value); show(sel.value); } });
  const exp = h("button", { type: "button", class: "btn solid", disabled: true }, icon("doc-download"), "Export PDF");
  const add = h("button", { type: "button", class: "btn quiet", onclick: newReportDialog }, icon("board-new"), "New Report");
  const state = h("div", { class: "br-state", role: "status" });
  const head = h("div", { class: "head doc-head rise" }, h("div", {}, h("h1", {}, "Board Reports")), h("div", { class: "actions br-actions" }, sel, exp, add));
  const body = h("div", { class: "br-body rise", style: "--i: 1" }, h("div", { class: "skel", style: "height: 72vh" }));
  const el = h("div", { class: "view brv" }, head, state, body);
  let shown = null, frame = null;
  const remember = id => { try { localStorage.setItem(PICK_KEY, id); } catch { /* storage blocked */ } };
  const recall = () => { try { return localStorage.getItem(PICK_KEY); } catch { return null; } };

  function show(id) {
    const r = (index || []).find(x => x.id === id);
    if (!r) return;
    shown = id;
    exp.disabled = true;
    put(body, h("div", { class: "skel", style: "height: 72vh" }));
    htmlOf(r).then(html => {
      if (shown !== id) return;
      frame = h("iframe", { class: "br-frame", title: `Board report, ${r.label || labelOf(r.id)}`, sandbox: "allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox", srcdoc: clean(html) });
      frame.addEventListener("load", () => wire(frame), { once: true });
      put(body, frame);
      exp.disabled = false;
      exp.onclick = () => exportPdf(r, frame, exp);
    }, () => {
      if (shown !== id) return;
      put(body, h("div", { class: "card empty" }, h("h2", {}, "Couldn't load this report"),
        h("button", { type: "button", class: "btn quiet", onclick: () => show(id) }, "Try again")));
    });
  }

  function paintState() {
    const p = phase(), who = request?.by && request.by !== S.me ? ` by ${M.nameOf(request.by)}` : "";
    const month = request?.month ? labelOf(request.month) : "";
    put(state,
      p === "queued" ? h("p", {}, `${month} report requested${who}. The office Mac starts it within the hour.`) : null,
      p === "running" ? h("p", {}, `Building the ${month} report${who}${status.step ? `: ${status.step}` : ""}.`) : null,
      p === "done" ? h("p", {}, status.month ? `The ${labelOf(status.month)} report is ready.` : "The report is ready.") : null,
      p === "failed" ? h("p", { class: "br-failed" }, `The ${month} report stopped: ${status.error || "the office Mac couldn't finish it"}. Request it again to retry.`) : null);
    state.hidden = p === "idle";
    add.disabled = p === "queued" || p === "running" || !S.canWriteBase;
    add.title = add.disabled && S.canWriteBase ? "A report is already on its way" : "";
  }

  const v = {
    paint() {
      paintState();
      if (index == null) return;
      const list = [...index].sort((a, b) => b.id.localeCompare(a.id));
      if (!list.length) { put(sel); put(body, h("div", { class: "card empty" }, h("h2", {}, "No board reports yet"))); return; }
      const sig = r => `${r.id}:${r.key || ""}`, ids = list.map(sig).join(), had = sel.dataset.ids;
      if (ids !== had) {
        put(sel, list.map(r => h("option", { value: r.id }, r.label || labelOf(r.id))));
        sel.dataset.ids = ids;
        const fresh = had && list.find(r => !had.split(",").includes(sig(r)));  // a report that just arrived (or was redone) opens itself
        const want = fresh?.id || (list.some(r => r.id === shown) ? shown : list.some(r => r.id === recall()) ? recall() : list[0].id);
        sel.value = want;
        if (want !== shown || fresh) show(want);
      }
    },
  };
  views.add(v);
  v.paint();
  return { el, update() { v.paint(); }, leave() { views.delete(v); } };
}

document.head.append(h("style", {}, `
.brv { max-width: 1132px }
.brv .head { flex-wrap: wrap; row-gap: 14px }
.brv .br-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center }
.brv .br-pick { min-width: 190px }
.brv .br-state { margin: 0 0 18px; padding: 12px 16px; background: var(--tint); border-radius: 8px; color: var(--ink); font-size: 15px }
.brv .br-state p { margin: 0 } .brv .br-failed { color: var(--alert) }
.brv .br-body { min-width: 0 }
.brv .br-frame { display: block; width: 100%; min-height: 60vh; border: 1px solid var(--rule); border-radius: 10px; background: #fff }
.br-dlg-lead { margin: 0 0 4px; color: var(--muted) }
.br-dlg-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px }
.br-dlg-note { margin: 0; padding: 10px 12px; border-radius: 6px; background: var(--tint); font-size: 14px }
.br-dlg-how { margin: 0; color: var(--muted); font-size: 14px }
@media (max-width: 760px) {
  .brv .br-actions { width: 100% } .brv .br-pick { flex: 1 1 100%; min-width: 0 } .brv .br-actions .btn { flex: 1 1 0; min-height: 44px }
  .brv .br-frame { border-radius: 0; border-left: 0; border-right: 0 }
}
`));

M.addView("doc-board-reports", "Board Reports", view, { group: "documents", icon: M.ICONS["board-report"] });
