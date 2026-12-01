/*
 * What a member's organization has pushed to them, and how much of it they
 * have not seen. Loaded on every page for signed-in members by
 * partials/app-tabbar.hbs.
 *
 *   - Marks the tab bar's Dashboard tab with a dot when anything is unseen.
 *     Off the dashboard it reuses a count cached for 15 minutes (a day for
 *     members of no organization), so most pages make no request.
 *   - On /dashboard/institution/ it records a view of every organization.
 *     Unread messages in discussions the member joined light it too.
 *   - window.MOOrgFeed is what assets/js/dashboard-org.js builds the
 *     dashboard box from, and it builds each piece's Discussion link and the
 *     pushing admin's comment for that box and for /dashboard/institution/.
 *
 * Seen state lives in mo-membership: GET /api/institution/curated-for-me
 * returns last_seen and unseen per organization, and POST
 * /api/institution/seen records a view. Until that worker change is
 * deployed (curated-for-me without `unseen`), this falls back to a
 * last-seen time kept in this browser, so the count is per device.
 */
(function () {
  "use strict";

  const {body} = document;
  const email = (body && body.getAttribute("data-member-email")) || "";
  const apiMeta = document.querySelector('meta[name="mo-api-base"]');
  const apiBase = ((apiMeta && apiMeta.getAttribute("content")) || "").replace(/\/$/, "");
  if (!email || !apiBase || !window.MOAuth) return;

  const CACHE_KEY = "mo_org_unseen";
  const LOCAL_SEEN_KEY = "mo_org_seen";
  const CACHE_MS = 15 * 60 * 1000;
  // Most members belong to no organization; ask them once a day.
  const NONE_CACHE_MS = 24 * 60 * 60 * 1000;

  // Not the address itself: just enough to tell one signed-in member's
  // cache from the next on a shared browser.
  function who() {
    let h = 0;
    for (let i = 0; i < email.length; i++) h = (h * 31 + email.charCodeAt(i)) | 0;
    return String(h);
  }

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (err) { return null; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* storage full or blocked: the count just is not cached */ }
  }

  // pushed_at and last_seen are SQLite CURRENT_TIMESTAMP, UTC with a space.
  function parseTime(value) {
    if (typeof value !== "string") return null;
    const m = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
    const d = new Date(m ? `${m[1]}T${m[2]}Z` : value);
    return isNaN(d.getTime()) ? null : d;
  }

  function localSeen(id) {
    const all = readJson(LOCAL_SEEN_KEY) || {};
    return all[`${who()}:${id}`] || null;
  }

  // Unseen = pushed after the later of the server's last_seen and this
  // browser's, so a view recorded either way clears it.
  function countUnseen(inst) {
    const items = inst.curated || [];
    const marks = [parseTime(inst.last_seen), parseTime(localSeen(inst.institution_id))].filter(Boolean);
    if (!marks.length) return typeof inst.unseen === "number" ? inst.unseen : items.length;
    const since = Math.max(...marks.map((d) => d.getTime()));
    return items.filter((c) => {
      const t = parseTime(c.pushed_at);
      return t && t.getTime() > since;
    }).length;
  }

  // Unread messages in discussions the member joined.
  function unreadFollowing(inst) {
    return (inst.curated || []).reduce((sum, c) => sum + (c.discussion && c.discussion.following ? c.discussion.unread : 0), 0);
  }

  function load() {
    return window.MOAuth.fetch(`${apiBase}/api/institution/curated-for-me`, { credentials: "omit" })
      .then((r) => {
        if (!r.ok) throw new Error(`curated-for-me ${r.status}`);
        return r.json();
      })
      .then((data) => {
        const institutions = ((data && data.institutions) || [])
          .filter((inst) => (inst.curated || []).length)
          .map((inst) => ({ ...inst, unseenCount: countUnseen(inst), unreadCount: unreadFollowing(inst) }));
        remember(institutions);
        return institutions;
      });
  }

  function remember(institutions) {
    const total = institutions.reduce((sum, inst) => sum + inst.unseenCount + inst.unreadCount, 0);
    const names = institutions.filter((inst) => inst.unseenCount || inst.unreadCount).map((inst) => inst.name).filter(Boolean);
    writeJson(CACHE_KEY, { who: who(), at: Date.now(), total, names, none: !institutions.length });
    paintTab(total, names);
  }

  // Records a view: on the server, and in this browser as the newest push
  // seen, so the count clears even before the worker route exists.
  function markSeen(inst, where) {
    const newest = (inst.curated || []).map((c) => c.pushed_at).filter(Boolean).sort().pop();
    if (newest) {
      const all = readJson(LOCAL_SEEN_KEY) || {};
      all[`${who()}:${inst.institution_id}`] = newest;
      writeJson(LOCAL_SEEN_KEY, all);
    }
    const cached = readJson(CACHE_KEY);
    if (cached && cached.who === who()) {
      const left = Math.max(0, (cached.total || 0) - (inst.unseenCount || 0));
      const names = (cached.names || []).filter((n) => n !== inst.name);
      writeJson(CACHE_KEY, { ...cached, total: left, names });
      paintTab(left, names);
    }
    return window.MOAuth.fetch(`${apiBase}/api/institution/seen`, {
      method: "POST",
      credentials: "omit",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ institution_id: inst.institution_id, where }),
    }).then((r) => {
      // 404: the worker route is not deployed yet; the local mark stands.
      if (!r.ok && r.status !== 404) console.warn("institution seen", r.status);
    }).catch((err) => { console.warn("institution seen failed", err && err.message); });
  }

  function paintTab(total, names) {
    const dot = document.querySelector("[data-app-tab-dot]");
    const label = document.querySelector("[data-app-tab-dot-label]");
    if (!dot || !label) return;
    dot.hidden = !(total > 0);
    const from = names && names.length === 1 ? ` from ${names[0]}` : " from your organization";
    label.textContent = total > 0 ? `, ${total} new${from}` : "";
  }

  const BUBBLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';

  // The piece's Discussion link with its message count, and a dot when the
  // member joined and has unread messages. null when it has no discussion.
  function discussionLink(item) {
    const d = item.discussion;
    if (!d) return null;
    const unread = d.following && d.unread > 0;
    const a = document.createElement("a");
    a.className = unread ? "org-disc is-unread" : "org-disc";
    a.href = `/dashboard/institution/?discussion=${encodeURIComponent(d.id)}`;
    a.setAttribute("aria-label", d.count
      ? `Discussion, ${d.count} message${d.count === 1 ? "" : "s"}${unread ? `, ${d.unread} new` : ""}`
      : "Discussion, no messages yet");
    a.innerHTML = BUBBLE;
    a.appendChild(document.createTextNode("Discussion"));
    if (d.count) {
      const n = document.createElement("span");
      n.className = "org-disc-n";
      n.textContent = String(d.count);
      a.appendChild(n);
    }
    if (unread) {
      const dot = document.createElement("span");
      dot.className = "org-disc-dot";
      a.appendChild(dot);
    }
    return a;
  }

  // The pushing admin's comment, shown under the piece. null when there is none.
  function commentNote(item) {
    const d = item.discussion;
    if (!d || !d.comment) return null;
    const p = document.createElement("p");
    p.className = "org-note";
    const who = document.createElement("strong");
    who.textContent = d.comment_by || "";
    p.appendChild(who);
    p.appendChild(document.createTextNode(d.comment));
    return p;
  }

  window.MOOrgFeed = { load, markSeen, parseTime, discussionLink, commentNote };

  const path = location.pathname;
  if (path.indexOf("/dashboard/institution") === 0) {
    load()
      .then((institutions) => institutions.forEach((inst) => markSeen(inst, "institution_page")))
      .catch((err) => console.warn("organization feed", err && err.message));
    return;
  }
  // The dashboard loads fresh through dashboard-org.js.
  if (path === "/dashboard/" || path === "/dashboard") return;

  const cached = readJson(CACHE_KEY);
  if (cached && cached.who === who()) paintTab(cached.total, cached.names);
  const fresh = cached && cached.who === who() && Date.now() - cached.at < (cached.none ? NONE_CACHE_MS : CACHE_MS);
  if (!fresh) {
    load().catch((err) => console.warn("organization feed", err && err.message));
  }
})();
