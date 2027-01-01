/*
 * The year-end Support menu, through data-ends on this script's tag
 * (January 10, 2027 Central; Ian, 2027-01-01).
 *
 * The standard menu is what the templates print. Until the date, this swaps
 * in the year-end copies kept in <template data-eoy-menu>: the header panel
 * (partials/nav-mega.hbs) and the phone menu's list (partials/app-menu.hbs).
 * It also points the header's Support link at /year-end/. After the date it
 * does nothing, and Support goes to /membership/ again.
 *
 * Runs before nav-mega.js, which reads the panels as it loads.
 */
(function () {
  const me = document.currentScript;
  const ends = Date.parse((me && me.getAttribute("data-ends")) || "");
  if (!isFinite(ends) || Date.now() >= ends) return;

  function swap(name, standard) {
    const tpl = document.querySelector(`template[data-eoy-menu="${name}"]`);
    const now = document.querySelector(standard);
    if (tpl && now) now.replaceWith(tpl.content.cloneNode(true));
  }
  swap("panel", '[data-mm-panel="support"]');
  swap("app", "[data-app-support]");

  const link = document.querySelector('.nav [data-mm-trigger="support"]');
  if (link) {
    link.setAttribute("href", "/year-end/?eoy=menu");
    link.setAttribute("data-hm-goal", "eoy-nav");
    link.setAttribute("data-eoy-src", "menu");
  }
})();
