/* TFR tradition, 2027 design: a sticky jump bar over the sections that
   faith-tradition.js draws, with Fold every section, and the plate art
   for a tradition that has it. Runs only under the flip. */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('flip-2027')) return;
  const slug = new URLSearchParams(location.search).get('t') || '';
  document.querySelectorAll('[data-tfrt-art]').forEach((fig) => {
    fig.hidden = fig.getAttribute('data-tfrt-art') !== slug;
  });

  const host = document.querySelector('.tfr-trad [data-trad-root]');
  if (!host) return;
  const SHORT = { 'trad-overview': 'Overview', 'trad-docs': 'Documents', 'trad-authors': 'Authors', 'trad-related': 'Related' };

  function build() {
    const secs = [...host.querySelectorAll('details.tfr-trad-sec')].filter((d) => d.querySelector('h2[id]'));
    if (secs.length < 2 || document.querySelector('.tfrt-jump')) return !!secs.length;
    const nav = document.createElement('nav');
    nav.className = 'tfrt-jump';
    nav.setAttribute('aria-label', 'On this page');
    const row = document.createElement('div');
    secs.forEach((d) => {
      const h = d.querySelector('h2[id]');
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = SHORT[h.id] || h.textContent.trim();
      a.addEventListener('click', () => { d.open = true; });
      row.appendChild(a);
    });
    const fold = document.createElement('button');
    fold.type = 'button';
    const label = () => { fold.textContent = secs.some((d) => d.open) ? 'Fold every section' : 'Open every section'; };
    fold.addEventListener('click', () => { const open = !secs.some((d) => d.open); secs.forEach((d) => { d.open = open; }); label(); });
    secs.forEach((d) => d.addEventListener('toggle', label));
    label();
    row.appendChild(fold);
    nav.appendChild(row);
    const band = host.closest('.bband');
    band.insertBefore(nav, band.firstChild);
    const rail = document.querySelector('.tfr-rail, .faith-tfr-rail, [data-tfr-rail]');
    const setTop = () => { const r = rail && getComputedStyle(rail).position === 'sticky' ? rail.getBoundingClientRect().height : 0; nav.style.setProperty('--tfrt-top', r + 'px'); };
    setTop();
    if ('IntersectionObserver' in window) {
      const links = [...row.querySelectorAll('a')];
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((l) => l.toggleAttribute('aria-current', l.hash === '#' + e.target.id));
      }), { rootMargin: '-30% 0px -60% 0px' });
      secs.forEach((d) => io.observe(d.querySelector('h2[id]')));
    }
    return true;
  }

  if (!build()) {
    const mo = new MutationObserver(() => { if (build()) mo.disconnect(); });
    mo.observe(host, { childList: true, subtree: true });
  }
})();
