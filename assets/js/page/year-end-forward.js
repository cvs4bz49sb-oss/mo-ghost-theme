/*
 * /year-end/ after the campaign (custom-year-end.hbs). Once data-ends on
 * this script's tag has passed, sends the reader to the standing donation
 * form, as /donate/ does. Runs in the head, before the page draws.
 */
(function () {
  const me = document.currentScript;
  const ends = Date.parse((me && me.getAttribute("data-ends")) || "");
  if (!isFinite(ends) || Date.now() < ends) return;
  // Fixed address, as in donate-redirect.js.
  // eslint-disable-next-line no-restricted-syntax
  window.location.replace("https://secure.anedot.com/institute-for-christianity-and-common-life/donate");
})();
