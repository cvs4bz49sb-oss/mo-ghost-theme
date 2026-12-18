/*
 * The admin/MOOS switch (Ian, 2026-12-18; MOCA website/moos/WEB.md, "Host
 * page and switch"). Markup and styles: partials/moos-switch.hbs.
 *
 * MOOS is the admin home. On an admin page the switch reads "Go to MOOS":
 * it stores localStorage["mo-admin-home"] = "moos" and opens MOOS. In MOOS it
 * reads "Go to admin": it stores "admin" and opens /admin/, and /admin/ then
 * keeps the old dashboard until "Go to MOOS" (assets/js/moos-redirect.js).
 *
 * On admin pages it shows for Ghost staff and for delegated admin users granted
 * the MOOS tool, the only people MOOS's web API answers; anyone else would get
 * an empty app. It reads the /my-permissions answer admin-sidebar.js already
 * fetches (the "mo:admin-perms" event) and keeps the email it allows in
 * localStorage, so later visits show the switch at once and moos-redirect.js
 * can move /admin/ before it paints. On /admin/ itself, a MOOS user with no
 * "admin" choice is moved to MOOS as soon as that answer comes. In MOOS the
 * switch always shows: it is the way back, and it must work even if MOOS
 * does not.
 */
(function () {
  "use strict";

  const btn = document.querySelector("[data-moos-switch]");
  if (!btn) return;

  const HOME_PREF = "mo-admin-home";
  const ALLOWED = "mo-moos-allowed";
  const APP = "/admin/moos/app/";
  const DASH = "/admin/";
  const inApp = btn.getAttribute("data-on") === "true";
  const email = (document.body.getAttribute("data-member-email") || "").trim().toLowerCase();

  function get(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function set(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch (_) { /* storage blocked: the switch still moves this once */ }
  }

  btn.addEventListener("click", () => {
    if (btn.hasAttribute("data-moos-going")) return;
    btn.setAttribute("data-moos-going", "");
    btn.setAttribute("data-on", inApp ? "false" : "true");
    set(HOME_PREF, inApp ? "admin" : "moos");
    // eslint-disable-next-line no-restricted-syntax -- one of two fixed same-origin paths, never data
    window.location.assign(inApp ? DASH : APP);
  });

  // Back from the other view can restore this page from the back-forward
  // cache with the switch still mid-flip. Put it back to where you are.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    btn.removeAttribute("data-moos-going");
    btn.setAttribute("data-on", inApp ? "true" : "false");
  });

  if (inApp) {
    btn.hidden = false;
    return;
  }

  function fromPerms(perms) {
    const allowed = !!perms && !!email && (perms.isStaff === true || perms.tools?.moos === true);
    const known = get(ALLOWED) === email;
    set(ALLOWED, allowed ? email : "");
    btn.hidden = !allowed;
    // First visit in this browser: moos-redirect.js could not know yet. Only
    // when storage works, or "Go to admin" could never stick.
    if (allowed && !known && get(ALLOWED) === email && window.location.pathname === DASH && get(HOME_PREF) !== "admin") {
      // eslint-disable-next-line no-restricted-syntax -- a fixed same-origin path, never data
      window.location.replace(APP);
    }
  }

  if (email && get(ALLOWED) === email) btn.hidden = false;
  if (window.__moPerms) fromPerms(window.__moPerms);
  else document.addEventListener("mo:admin-perms", (event) => fromPerms(event.detail));
})();
