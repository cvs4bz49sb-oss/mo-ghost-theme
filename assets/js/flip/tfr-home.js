/* TFR home, 2027 design. Runs only under the flip.
   1. Sets "Received" and the closing quotation to the full width of their line.
   2. Draws the library by century from century-counts.json (scripts/build-century-counts.mjs, the All Works count by
      century): a pinned stage that scrolls the ordinal, the authors and the ruler together, as the mockup does. With
      reduced motion the stage does not pin and the ruler picks the century. */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('flip-2027')) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) root.classList.add('tfrh-still');

  const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth',
    'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth'];
  const ERAS = [
    { name: 'The Fathers', to: 5, ground: '#1E2D47' },
    { name: 'The Middle Ages', to: 15, ground: '#56625E' },
    { name: 'The Reformation', to: 16, ground: '#A3312A' },
    { name: 'After the Reformation', to: 99, ground: '#5A3F27' },
  ];
  const eraOf = (c) => ERAS.findIndex((e) => c <= e.to);
  const fmt = (n) => n.toLocaleString('en-US');

  function fitWords() {
    document.querySelectorAll('.tfrh [data-tfrh-fit]').forEach((el) => {
      const box = el.parentElement.clientWidth;
      if (!box) return;
      el.style.fontSize = '100px';
      const w = el.getBoundingClientRect().width;
      if (w) el.style.fontSize = (100 * box / w * 0.995) + 'px';
    });
    root.classList.add('tfrh-fitted');
  }

  const sec = document.querySelector('.tfrh-cent');
  let C = null;

  function build(rows) {
    rows = rows.filter((r) => r.c >= 1 && r.c <= ORD.length);
    if (rows.length < 2) return null;
    const n = rows.length;
    sec.style.setProperty('--n', n);
    const max = Math.max(...rows.map((r) => r.works));
    const drumOl = sec.querySelector('[data-tfrh-drum]');
    const track = sec.querySelector('[data-tfrh-track]');
    const ruler = sec.querySelector('[data-tfrh-ruler]');
    let longest = 0;
    rows.forEach((r, j) => {
      const word = ORD[r.c - 1];
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = word;
      li.appendChild(span);
      drumOl.appendChild(li);
      if (word.length > ORD[rows[longest].c - 1].length) longest = j;

      const g = document.createElement('div');
      g.className = 'tfrh-grp';
      const b = document.createElement('b');
      b.textContent = word;
      g.appendChild(b);
      (r.names || []).forEach(([name, slug]) => {
        const a = document.createElement('a');
        a.href = '/the-faith-received/author/?a=' + encodeURIComponent(slug);
        a.textContent = name;
        g.appendChild(a);
      });
      track.appendChild(g);

      const t = document.createElement('button');
      t.type = 'button';
      t.setAttribute('aria-label', word + ' century, ' + fmt(r.works) + ' works');
      t.setAttribute('aria-pressed', 'false');
      const bar = document.createElement('i');
      bar.style.height = Math.round(6 + 64 * Math.sqrt(r.works / max)) + 'px';
      const num = document.createElement('span');
      num.textContent = r.c;
      t.append(bar, num);
      t.addEventListener('click', () => go(j));
      ruler.appendChild(t);
    });
    drumOl.children[longest].setAttribute('data-long', '');
    sec.hidden = false;
    return {
      rows, n, drumOl, track,
      drum: sec.querySelector('.tfrh-drum'),
      stage: sec.querySelector('.tfrh-stage'),
      grps: [...track.children], ticks: [...ruler.children], arts: [...sec.querySelectorAll('.tfrh-art')],
      era: sec.querySelector('[data-tfrh-era]'), count: sec.querySelector('[data-tfrh-n]'), link: sec.querySelector('[data-tfrh-go]'),
    };
  }

  let offs = [], lh = 0, cur = 0, shown = -1, running = false;
  function measure() {
    const probe = C.drumOl.querySelector('[data-long] span');
    C.drum.style.fontSize = '100px';
    const w = probe.getBoundingClientRect().width, box = C.drum.parentElement.clientWidth;
    if (w) C.drum.style.fontSize = (100 * box / w * 0.99) + 'px';
    lh = C.drum.getBoundingClientRect().height;
    offs = C.grps.map((g) => g.offsetLeft);
  }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  // The stage pins under the site menu (top: var(--flip-head)), so progress counts from there.
  const stuckAt = () => parseFloat(getComputedStyle(C.stage).top) || 0;
  function fromScroll() {
    const r = sec.getBoundingClientRect(), span = sec.offsetHeight - C.stage.offsetHeight;
    return Math.min(C.n - 1, Math.max(0, ((stuckAt() - r.top) / Math.max(1, span)) * (C.n - 1)));
  }
  function paint(force) {
    const i = Math.min(C.n - 2, Math.floor(cur)), f = cur - i;
    C.drumOl.style.transform = 'translate3d(0,' + (-cur * lh) + 'px,0)';
    if (offs.length > 1) C.track.style.transform = 'translate3d(' + (-(offs[i] + (offs[i + 1] - offs[i]) * f)) + 'px,0,0)';
    const ea = ERAS[eraOf(C.rows[i].c)], eb = ERAS[eraOf(C.rows[i + 1].c)];
    sec.style.background = mix(hex(ea.ground), hex(eb.ground), f);
    const k = Math.round(cur);
    if (k === shown && !force) return;
    shown = k;
    const r = C.rows[k], e = eraOf(r.c);
    C.grps.forEach((g, j) => { g.style.opacity = j === k ? 1 : 0.3; });
    C.ticks.forEach((t, j) => { t.classList.toggle('on', j === k); t.setAttribute('aria-pressed', String(j === k)); });
    C.arts.forEach((a, j) => a.classList.toggle('on', j === e));
    C.era.textContent = ERAS[e].name;
    C.count.textContent = fmt(r.works) + ' works by ' + fmt(r.authors) + ' authors';
    C.link.textContent = 'Browse the ' + ORD[r.c - 1].toLowerCase() + ' century';
    C.link.href = '/the-faith-received/all-works/?collection=all&century=' + r.c;
  }
  function tick() {
    const tgt = fromScroll(), d = tgt - cur;
    if (Math.abs(d) > 0.0006) { cur += d * 0.12; paint(); requestAnimationFrame(tick); } else { cur = tgt; paint(); running = false; }
  }
  function go(j) {
    if (still) { cur = j; paint(true); return; }
    const span = sec.offsetHeight - C.stage.offsetHeight;
    scrollTo({ top: sec.getBoundingClientRect().top + scrollY - stuckAt() + span * j / (C.n - 1) + 1, behavior: 'smooth' });
  }
  function layout() {
    if (!C) return;
    measure();
    if (still) { const four = C.rows.findIndex((r) => r.c === 4); cur = Math.max(0, four); }
    else cur = fromScroll();
    paint(true);
  }

  if (!still) addEventListener('scroll', () => { if (C && !running) { running = true; requestAnimationFrame(tick); } }, { passive: true });
  document.querySelectorAll('[data-tfrh-skip]').forEach((a) => a.addEventListener('click', (ev) => {
    const t = document.getElementById('browse');
    if (!t) return;
    ev.preventDefault();
    t.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  }));

  const fontsIn = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  const counts = sec
    ? fetch(sec.getAttribute('data-tfrh-cent'), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : Promise.resolve(null);
  Promise.all([fontsIn, counts]).then(([, d]) => {
    fitWords();
    if (d && Array.isArray(d.centuries)) C = build(d.centuries);
    layout();
    let lastW = innerWidth, t;
    addEventListener('resize', () => {
      if (innerWidth === lastW) return;
      lastW = innerWidth;
      clearTimeout(t);
      t = setTimeout(() => { fitWords(); layout(); }, 120);
    });
  });
})();
