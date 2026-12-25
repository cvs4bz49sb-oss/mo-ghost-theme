/*
 * /submissions/ is closed until January 1, 2027 (Ian, 2026-12-17). The template
 * ships closed. From midnight Central that day this hides every
 * [data-submissions-closed] and shows every [data-submissions-open].
 */
(function () {
  if (Date.now() < Date.parse("2027-01-01T00:00:00-06:00")) return;
  document.querySelectorAll("[data-submissions-closed]").forEach((el) => { el.hidden = true; });
  document.querySelectorAll("[data-submissions-open]").forEach((el) => { el.hidden = false; });
})();
