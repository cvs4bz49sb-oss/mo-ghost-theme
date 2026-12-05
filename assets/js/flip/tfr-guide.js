/* TFR guides, 2027 design: the Key works chapter as the mockup's list instead of a shelf of spines (no fake
   bookshelves, Ian). faith-guide.js fires "tg-shown" on the guide root while the guide's data (#tg-data) is still in
   the head; on a wide screen the engine draws #works a little after that, so the list waits for it. The engine and
   its data are the corpus owner's export. This reads them and never edits them. The chapter's scroll pin is dropped, since a
   list has nothing to play. */
(() => {
  const root = document.querySelector("[data-guide-root]");
  if (!root || !document.documentElement.classList.contains("flip-2027")) return;

  function build(D) {
    const sec = root.querySelector("#works");
    const TG = window.TG;
    const K = D.keyworks.works;
    const pin = window.ScrollTrigger && window.ScrollTrigger.getAll().find((t) => t.trigger === sec);
    if (pin) pin.kill(true);
    const { esc, fmt } = TG;
    const size = (w) => (w.cols ? w.cols : `${fmt(w.p)} pages${w.vols > 1 ? ` in ${w.vols} volumes` : ""}`);
    const initials = (name) => String(name).split(/\s+/).filter((p) => /^[A-Z]/.test(p)).map((p) => p[0]).slice(0, 2).join("");
    const list = document.createElement("ol");
    list.className = "tgk";
    list.innerHTML = K.map((w) => `<li><span class="tgk-y">${esc(String(w.y || w.d))}</span><canvas class="tgk-por" aria-hidden="true"></canvas><div>` +
      `<h3><a href="${TG.work(w.s)}">${esc(w.t)}</a></h3>` +
      `<p class="tgk-m"><a class="t-link" href="${TG.author(w.af || w.a)}">${esc(w.a)}</a> &middot; ${esc(size(w))}</p>` +
      (w.note ? `<p class="tgk-note">${esc(w.note)}</p>` : "") + "</div></li>").join("");
    sec.querySelector(".wrap").appendChild(list);
    sec.classList.add("tgk-on");
    list.querySelectorAll(".tgk-por").forEach((cv, i) => TG.portrait(cv, (D.portraits || {})[K[i].a], initials(K[i].a), false));
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  root.addEventListener("tg-shown", () => {
    const data = document.getElementById("tg-data");
    if (!data || !window.TG) return;
    const D = JSON.parse(data.textContent);
    if (!D.keyworks || !(D.keyworks.works || []).length) return;
    if (root.querySelector("#works")) { build(D); return; }
    const mo = new MutationObserver(() => { if (root.querySelector("#works")) { mo.disconnect(); build(D); } });
    mo.observe(root, { childList: true, subtree: true });
  }, { once: true });
})();
