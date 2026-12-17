/*
 * The Mere O Digest signup, shared by every form that offers it.
 *
 * In the boot bundle because post-gate.js draws its form before site.min.js
 * loads. Forms in templates use partials/digest-toggle.hbs; toggleHtml is the
 * same markup for forms drawn by script (post-gate.js, feature-gate.js).
 * The line under the toggle is switched by CSS, so there is nothing to wire.
 */
(function () {
  "use strict";

  // Midnight Central on January 1, 2027: the day of the first daily email.
  const DAILY_START = Date.UTC(2027, 0, 1, 6);

  window.MODigest = {
    dailyStarted: () => Date.now() >= DAILY_START,

    // `id` is written into the markup as is: pass a literal, never input.
    toggleHtml: (id) => `
<fieldset class="digest-toggle" aria-labelledby="${id}-updates">
  <span class="digest-toggle-text" id="${id}-updates">I want to receive updates</span>
  <span class="digest-toggle-switch">
    <input type="radio" id="${id}-daily" name="${id}-updates" value="mere-o-daily" data-signup-newsletter checked>
    <label for="${id}-daily">Daily</label>
    <input type="radio" id="${id}-weekly" name="${id}-updates" value="weekly-digest" data-signup-newsletter>
    <label for="${id}-weekly">Weekly</label>
  </span>
  <span class="digest-toggle-note" aria-live="polite"><span data-when="daily">Only what’s published each day.</span><span data-when="weekly">A roundup of what was published this week.</span></span>
</fieldset>`,
  };
})();
