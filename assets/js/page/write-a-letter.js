/*
 * /write-a-letter/ (page-write-a-letter.hbs). A redeemed contributor writes a letter to one person. Where they are
 * now picks four places to start; "Change the picks" is optional. The cards come from mo-membership's preview
 * (GET /api/letter?from=&stage=&picks=), Seal saves it (POST /api/contributor/letter) and gives the link.
 */
(function () {
  "use strict";

  const root = document.querySelector("[data-write-letter]");
  if (!root || !window.MO_API_BASE) return;
  if (!document.body.getAttribute("data-member-email") || !window.MOAuth) return;
  const one = (name) => root.querySelector(`[data-wl-${name}]`);
  const RETRY = "That didn't work. Try again in a minute.";
  const DESC = ["Not a Christian, or not sure yet.", "In church, and has never read us.", "Has read a few pieces and wants more.",
    "Leads or serves a congregation.", "In a classroom on either side of the desk."];
  const DEFAULT_NOTE = "I write for Mere Orthodoxy. These are good places to start.";
  const LOOK = { Essay: "essay", Journal: "journal", "The Faith Received": "tfr", List: "list", Review: "list" };
  const COUNT = ["", "one", "two", "three"];
  const badge = root.querySelector(".wl-mini-in img").src;

  let me = null, names = [], stage = 1, picks = null, shown = [], editing = false, essays = 0, asked = 0, adding = null;

  async function api(path, init) {
    const res = await (init ? window.MOAuth.fetch : fetch)(`${window.MO_API_BASE}${path}`, init);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || RETRY);
    return body;
  }

  function card(p) {
    const wrap = document.createElement("div");
    wrap.className = "wl-card";
    const tile = document.createElement("div");
    tile.className = "wl-tile";
    const face = document.createElement("div");
    face.className = `wl-k-${LOOK[p.kind] || "essay"}`;
    const img = document.createElement("img");
    img.src = badge; img.alt = "";
    const title = document.createElement("strong");
    title.textContent = p.title;
    face.append(img, title);
    tile.append(face);
    const kind = document.createElement("span");
    kind.textContent = p.kind || "Your pick";
    wrap.append(tile, kind);
    if (editing && shown.length > 1) {
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "wl-remove"; remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${p.title}`);
      remove.addEventListener("click", () => { picks = shown.map((s) => s.slug).filter((s) => s !== p.slug); load().then(() => one("change").focus()); });
      wrap.append(remove);
    }
    return wrap;
  }

  function yours() {
    const wrap = document.createElement("div");
    wrap.className = "wl-card wl-yours";
    const tile = document.createElement("div");
    tile.className = "wl-tile";
    tile.textContent = `And ${COUNT[essays]} of your essays`;
    const name = document.createElement("span");
    name.textContent = me.name;
    wrap.append(tile, name);
    return wrap;
  }

  function draw() {
    one("cards").replaceChildren(...shown.map(card), ...(essays ? [yours()] : []));
  }

  async function load() {
    const n = ++asked;
    const q = new URLSearchParams({ from: me.slug, stage: String(stage) });
    if (picks) q.set("picks", picks.join(","));
    try {
      const d = await api(`/api/letter?${q}`);
      if (n !== asked) return;
      names = d.stages;
      shown = d.start.picks;
      essays = d.essays.length;
      one("heading").textContent = d.start.heading;
      drawStops();
      draw();
      if (adding && !shown.some((p) => p.slug === adding)) {
        one("add-error").textContent = "That link isn't an essay on Mere Orthodoxy we can add.";
        one("add-error").hidden = false;
      }
      adding = null;
    } catch (err) {
      if (n === asked) one("heading").textContent = err instanceof TypeError ? RETRY : err.message;
    }
  }

  function drawStops() {
    one("stage-name").textContent = names[stage];
    one("stage-desc").textContent = DESC[stage];
    one("range").value = String(stage);
    one("range").setAttribute("aria-valuetext", names[stage]);
    one("stops").replaceChildren(...names.map((name, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = name;
      b.setAttribute("aria-pressed", String(i === stage));
      b.addEventListener("click", () => setStage(i));
      return b;
    }));
  }

  function setStage(i) {
    if (i === stage) return;
    stage = i;
    picks = null;
    drawStops();
    load();
  }
  // Labels follow the slider as it moves; the picks load once it is let go.
  one("range").addEventListener("input", (e) => { const i = Number(e.target.value); one("stage-name").textContent = names[i]; one("stage-desc").textContent = DESC[i]; });
  one("range").addEventListener("change", (e) => setStage(Number(e.target.value)));

  one("change").addEventListener("click", () => {
    editing = !editing;
    one("change").setAttribute("aria-pressed", String(editing));
    one("change-label").textContent = editing ? "Done" : "Change the picks";
    one("add").hidden = !editing;
    draw();
  });

  one("add").addEventListener("submit", (e) => {
    e.preventDefault();
    const error = one("add-error");
    let slug = "";
    try {
      const url = new URL(one("add-url").value.trim());
      if (/(^|\.)mereorthodoxy\.com$/.test(url.hostname)) slug = url.pathname.split("/").filter(Boolean).pop() || "";
    } catch (_) { /* not a link: the message below says so */ }
    if (!/^[a-z0-9-]+$/.test(slug)) {
      error.textContent = "Paste the link to a piece on mereorthodoxy.com.";
      error.hidden = false;
      return;
    }
    error.hidden = true;
    const current = shown.map((s) => s.slug);
    if (current.length >= 6) {
      error.textContent = "A letter holds up to six pieces. Remove one first.";
      error.hidden = false;
      return;
    }
    picks = [...current.filter((s) => s !== slug), slug];
    adding = slug;
    one("add-url").value = "";
    load();
  });

  function preview() {
    const to = one("to").value.trim();
    one("dear").textContent = `Dear ${to || "friend"},`;
    one("note-shown").textContent = one("note").value.trim() || DEFAULT_NOTE;
    one("from-shown").textContent = me.name;
    one("count").textContent = `${one("note").value.length} of 300`;
  }
  ["to", "note"].forEach((name) => one(name).addEventListener("input", preview));
  one("chips").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { one("note").value = b.textContent; preview(); }));

  one("seal").addEventListener("click", async () => {
    const button = one("seal");
    button.disabled = true;
    one("error").hidden = true;
    try {
      const { url } = await api("/api/contributor/letter", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: one("to").value, note: one("note").value, stage, picks: picks || undefined }),
      });
      one("link").value = url;
      one("open").href = url;
      button.hidden = true;
      one("sealed").hidden = false;
    } catch (err) {
      one("error").textContent = err instanceof TypeError ? RETRY : err.message;
      one("error").hidden = false;
    }
    button.disabled = false;
  });

  one("copy").addEventListener("click", async () => {
    one("link").select();
    await navigator.clipboard.writeText(one("link").value);
    one("copy").textContent = "Copied";
    setTimeout(() => { one("copy").textContent = "Copy"; }, 1500);
  });

  one("again").addEventListener("click", () => {
    ["to", "note"].forEach((name) => { one(name).value = ""; });
    preview();
    one("sealed").hidden = true;
    one("seal").hidden = false;
    one("to").focus();
  });

  api("/api/contributor/me", {}).then((d) => {
    if (!d.contributor) throw new Error("Letters are for Mere Orthodoxy contributors.");
    if (!d.redeemed) {
      one("wait").innerHTML = "";
      const a = document.createElement("a");
      a.href = "/dashboard/"; a.textContent = "Redeem your contributor membership";
      one("wait").append(a, " first, then come back here.");
      return;
    }
    me = { slug: d.slug };
    return api(`/api/letter?from=${encodeURIComponent(d.slug)}&stage=1`).then((first) => {
      me.name = first.from;
      one("from").value = first.from;
      names = first.stages;
      shown = first.start.picks;
      essays = first.essays.length;
      one("heading").textContent = first.start.heading;
      drawStops();
      draw();
      preview();
      one("wait").hidden = true;
      one("form").hidden = false;
    });
  }).catch((err) => { one("wait").textContent = err instanceof TypeError ? RETRY : err.message; });
})();
