/* Browser chrome color (the bar behind the clock, and the toolbar in some browsers) follows the site header, so the
   white bar reads as white and dark-mode essays read as dark (Ian, Dec 8). Runs in the head after boot.js; inert
   unless html.flip-2027 is on (STAFF-SWITCH.md rule 3). Reads the header's real color once it exists. */
(() => {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const sync = () => {
    if (!root.classList.contains('flip-2027')) return;
    const header = document.querySelector('.site-header');
    const bg = header ? getComputedStyle(header).backgroundColor : '';
    const fallback = root.getAttribute('data-theme') === 'dark' ? '#161210' : '#ffffff';
    meta.setAttribute('content', bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : fallback);
  };
  sync();
  document.addEventListener('DOMContentLoaded', sync);
  new MutationObserver(() => requestAnimationFrame(sync)).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
})();
