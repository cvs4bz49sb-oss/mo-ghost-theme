/*
 * /letter/#<contributor slug>[/<letter id>] (page-letter.hbs). Reads the letter from mo-membership GET /api/letter,
 * fills the envelope, the letter and where to start. Everything written by the contributor goes in as text.
 */
(function () {
  "use strict";

  const root = document.querySelector("[data-letter]");
  if (!root || !window.MO_API_BASE) return;
  const one = (name) => root.querySelector(`[data-lt-${name}]`);
  const all = (name) => root.querySelectorAll(`[data-lt-${name}]`);
  const set = (name, value) => all(name).forEach((el) => { el.textContent = value; });
  const COUNT = ["", "An essay", "Two essays", "Three essays"];

  function piece(p) {
    const a = document.createElement("a");
    a.className = "lt-piece";
    a.href = p.url;
    if (p.image) {
      const frame = document.createElement("div");
      frame.className = "lt-frame";
      const img = document.createElement("img");
      img.src = p.image; img.alt = ""; img.loading = "lazy";
      frame.append(img);
      a.append(frame);
    }
    const add = (tag, cls, value) => { if (!value) return; const el = document.createElement(tag); if (cls) el.className = cls; el.textContent = value; a.append(el); };
    add("span", "lt-eyebrow", p.kind);
    add("strong", "", p.title);
    add("span", "lt-dek", p.dek);
    add("em", "", "Read it");
    return a;
  }

  function fill(d) {
    const first = d.from.split(" ")[0];
    set("from-tag", d.from);
    set("to-tag", d.to || "You");
    set("dear", `Dear ${d.to || "friend"},`);
    set("note", d.note);
    set("list-note", d.note);
    set("from", d.from);
    set("by", `From ${d.from}`);
    set("gift", `${first}'s gift to you`);
    set("more-label", `What ${first} picked for you`);
    all("claim").forEach((a) => { a.href = d.claim; });
    one("open").setAttribute("aria-label", `Open the letter from ${d.from}`);

    if (d.start && d.start.picks.length) {
      one("start-heading").textContent = d.start.heading;
      one("picks").replaceChildren(...d.start.picks.map(piece));
      one("start").hidden = false;
    }
    if (d.essays.length) {
      one("essays-heading").textContent = `${COUNT[d.essays.length]} ${first} wants you to read`;
      one("essays").replaceChildren(...d.essays.map(piece));
      one("essays-section").hidden = false;
    }
  }

  const [slug, id] = location.hash.slice(1).split("/");
  if (!slug) {
    one("message").textContent = "Open this page from the link you were sent.";
    return;
  }
  const query = new URLSearchParams({ from: slug });
  if (id) query.set("l", id);

  fetch(`${window.MO_API_BASE}/api/letter?${query}`)
    .then(async (res) => {
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "This letter can't be found.");
      fill(d);
      one("missing").hidden = true;
      one("sealed").hidden = false;
      window.MOLetterOpen(one("sealed"), one("letter"));
      one("more").addEventListener("click", () => {
        one("letter").hidden = true;
        one("list").hidden = false;
        window.scrollTo(0, 0);
        one("list").querySelector("h1").setAttribute("tabindex", "-1");
        one("list").querySelector("h1").focus({ preventScroll: true });
      });
    })
    .catch((err) => { one("message").textContent = err instanceof TypeError ? "That didn't load. Try again in a minute." : err.message; });
})();
