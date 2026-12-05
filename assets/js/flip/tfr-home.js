/* TFR home, 2027 design: set "Received" and the closing quotation to the
   full width of their line, as the mockup does. Runs only under the flip. */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('flip-2027')) return;
  const words = [...document.querySelectorAll('.tfrh [data-tfrh-fit]')];
  if (!words.length) return;

  function fit() {
    words.forEach((el) => {
      const box = el.parentElement.clientWidth;
      if (!box) return;
      el.style.fontSize = '100px';
      const w = el.getBoundingClientRect().width;
      if (w) el.style.fontSize = (100 * box / w * 0.995) + 'px';
    });
    root.classList.add('tfrh-fitted');
  }

  const ready = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  ready.then(fit);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 120); });
})();
