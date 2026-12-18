/*
 * MOOS is the admin home (Ian, 2026-12-18; was opt-in "Try MOOS" since
 * 2026-11-25; MOCA website/moos/WEB.md). /admin/ opens MOOS for everyone
 * MOOS answers (Ghost staff and delegated users granted the MOOS tool),
 * unless they chose the old dashboard with the switch.
 *
 * localStorage, written by assets/js/moos-switch.js:
 *   "mo-admin-home"    "admin" after "Go to admin", "moos" after "Go to MOOS".
 *   "mo-moos-allowed"  the email /my-permissions last said MOOS answers.
 * The old opt-in key "mo-moos" is ignored, so a choice made while the
 * dashboard was the default does not hold the flip back.
 *
 * Loaded in custom-admin.hbs's head with the member's email on the tag, so
 * a known MOOS user moves before the dashboard paints. replace() keeps
 * /admin/ out of the history, so Back does not bounce. Someone not yet known
 * here is moved by moos-switch.js once /my-permissions answers.
 *
 * /admin/?moos=0 picks the dashboard from here and stays: the way out if
 * MOOS will not load.
 */
(function () {
  "use strict";
  const me = (document.currentScript?.getAttribute("data-email") || "").trim().toLowerCase();
  let go = false;
  try {
    if (/(?:^|[?&])moos=0(?:&|$)/.test(window.location.search.slice(1))) localStorage.setItem("mo-admin-home", "admin");
    go = localStorage.getItem("mo-admin-home") !== "admin" && !!me && localStorage.getItem("mo-moos-allowed") === me;
  } catch (_) {
    return; // storage blocked: moos-switch.js still moves a MOOS user
  }
  if (!go) return;
  // eslint-disable-next-line no-restricted-syntax -- a fixed same-origin path, never data
  window.location.replace("/admin/moos/app/");
})();
