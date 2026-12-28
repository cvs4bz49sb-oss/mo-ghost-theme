/* The Law of the Church (the canon law guide): the six collections, the anatomy of a glossed page, how a chapter is cited and an
   opener for any address, the canonists, one chapter's web, the shelf, and what is linked. Built by
   runs/canon_guide_1218/guide/build.py from the same template as the TFR page and the stand-alone guide. */
(async () => {
  const ROOT = document.querySelector('[data-guide-root]') || document.querySelector('.tg-can');
  // the data, read once: MereO's loader puts it in the head as #tg-data (and removes it once the guide is shown); the TFR page carries #cg-data
  const DATA = JSON.parse((document.getElementById('tg-data') || document.getElementById('cg-data')).textContent);
  const D = DATA, L = DATA.lookup;
  const READ = (slug, p) => `${ROOT.dataset.base ?? 'https://mereorthodoxy.com'}/the-faith-received/read/?w=${encodeURIComponent(slug)}#b${p}-0`;
  // MereO sets html { scroll-behavior: smooth }; ScrollTrigger measures its pins by jumping the scroll position, and a smoothed jump is measured mid-glide
  document.documentElement.style.scrollBehavior = 'auto';
  // the pins start under a sticky site bar: MereO's rail, or the library's header when it sticks
  const PIN = () => { const r = document.querySelector('.tfr-rail') || document.querySelector('body > header.top'); return r && /sticky|fixed/.test(getComputedStyle(r).position) ? r.offsetHeight : 0; };
  const setPin = () => ROOT.style.setProperty('--tg-pin', `${PIN()}px`);
  setPin();
  // a scene taller than the room under the bar is pinned by its foot, so its last lines stay on the screen
  const foot = (el) => (el.offsetHeight > innerHeight - PIN() + 2 ? 'bottom bottom' : `top top+=${PIN()}`);
  // MereO's loader builds the guide under a cover (the root has tg-wait), lifts it and dispatches tg-shown; elsewhere it is shown at once
  const SHOWN = new Promise((res) => { if (ROOT.classList.contains('tg-wait')) ROOT.addEventListener('tg-shown', () => res(), { once: true }); else res(); });
  const $ = (s, r = document) => r.querySelector(s);
  const css = (n, el = ROOT) => getComputedStyle(el).getPropertyValue(n).trim();
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const ital = (s) => s.replace(/_(.+?)_/g, '<span class="cg-t">$1</span>');
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ext = (slug, p, text, cls) => `<a${cls ? ` class="${cls}"` : ''} href="${READ(slug, p)}" target="_blank" rel="noopener">${text}</a>`;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGS = !!(window.gsap && window.ScrollTrigger);
  if (hasGS) gsap.registerPlugin(ScrollTrigger);
  const canPin = hasGS && !reduce && innerWidth > 860;
  const gen = document.getElementById('cg-gen');
  if (gen) gen.textContent = D.generated;
  // a scene: pinned and scrubbed on a wide screen; played once when its figure comes into view on a narrow one; its final state when motion is reduced
  function drive(id, render, pinLen, dur, fig) {
    const el = document.getElementById(id);
    if (canPin && pinLen) { ScrollTrigger.create({ trigger: el, start: () => foot(el), end: `+=${pinLen}`, pin: true, scrub: true, onUpdate: (st) => render(st.progress) }); render(0); return true; }
    if (!hasGS || reduce) { render(1); return false; }
    const o = { p: 0 }; render(0);
    SHOWN.then(() => ScrollTrigger.create({ trigger: fig ? document.querySelector(fig) : el, start: 'top 78%', once: true, onEnter: () => gsap.to(o, { p: 1, duration: dur, ease: 'power1.inOut', onUpdate: () => render(o.p) }) }));
    return false;
  }

  // ---------- hero: real allegations fall and settle on six stacks, one per collection ----------
  const C = D.colls;
  document.getElementById('cg-facts').innerHTML = [[C.length, 'collections'], [fmt(D.num.law), 'chapters of law'], [D.shelf.length, 'works on the shelf'], ['1140–1582', 'from Gratian to Rome']]
    .map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('');
  (function rain() {
    const cv = document.getElementById('cg-rain'), ctx = cv.getContext('2d'); let W, H, dots, drops, base, narrow, maxRows, t0, done = false;
    function setup() {
      const dpr = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      narrow = W < 640; const sky = parseFloat(css('--sky', cv)) || 236; base = H - (narrow ? 38 : 46);
      const m = narrow ? 10 : Math.max(24, (W - 1184) / 2 + 16), gap = narrow ? 7 : 30, sw = (W - 2 * m - gap * 5) / 6;
      const pitch = narrow ? 2.6 : 3.2, cols = Math.max(3, Math.floor(sw / pitch)); maxRows = Math.floor((sky - (narrow ? 58 : 74)) / pitch);
      const maxN = Math.max(...C.map((c) => c.n)), k = Math.min(1, (cols * maxRows) / maxN);
      dots = []; C.forEach((c, i) => { const x0 = m + i * (sw + gap) + (sw - cols * pitch) / 2, nd = Math.max(1, Math.round(c.n * k)), rows = Math.ceil(nd / cols);
        for (let j = 0; j < nd; j++) { const r = Math.floor(j / cols), q = j % cols; dots.push({ x: x0 + q * pitch + pitch / 2, y: base - r * pitch - pitch / 2, r, d: Math.random() }); }
        c._cx = m + i * (sw + gap) + sw / 2; c._sw = sw + gap; c._top = base - rows * pitch; });
      const capN = {}; ctx.font = `${narrow ? 10.5 : 12.5}px ${css('--display', cv)}`;
      drops = D.rain.map(([t, ci, cap]) => { const c = C[ci], d = Math.random();
        if (cap) { const j = (capN[ci] = (capN[ci] || 0) + 1) - 1, w = ctx.measureText(t).width;
          return { t, cap: true, show: !narrow || w < c._sw - 4 || ci < 2, x: c._cx, y: c._top - 9 - j * (narrow ? 13 : 16), d, delay: 0.5 + ci * 0.045 + j * 0.05 }; }
        return { t, cap: false, x: c._cx + (Math.random() - 0.5) * c._sw * 0.8, y: c._top - 2, d, delay: 0.04 + d * 0.62 }; });
    }
    function frame(now) {
      const t = reduce || done ? 1 : Math.min(1, (now - t0) / 3600); ctx.clearRect(0, 0, W, H);
      const gilt = css('--gilt', cv), ink = css('--night-ink', cv), muted = css('--night-muted', cv), disp = css('--display', cv), sc = css('--sc', cv), body = css('--body', cv);
      ctx.fillStyle = gilt;
      for (const p of dots) { const delay = 0.03 + (p.r / Math.max(1, maxRows)) * 0.5 + p.d * 0.1, u = clamp((t - delay) / 0.3); if (u <= 0) continue;
        const e = 1 - (1 - u)**3; ctx.globalAlpha = 0.62; ctx.fillRect(p.x - 0.9, p.y * e - (1 - e) * (60 + 260 * p.d) - 0.9, 1.8, 1.8); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      for (const q of drops) { const u = clamp((t - q.delay) / 0.34); if (u <= 0) continue; const e = 1 - (1 - u)**2.2, y = -16 + (q.y + 16) * e;
        if (q.cap) { if (!q.show) continue; ctx.globalAlpha = 0.95; ctx.fillStyle = gilt; ctx.font = `${narrow ? 10.5 : 12.5}px ${disp}`; ctx.fillText(q.t, q.x, y); }
        else { ctx.globalAlpha = 0.85 * (1 - seg(u, 0.72, 1)); ctx.fillStyle = gilt; ctx.font = `${narrow ? 10 : 11.5}px ${disp}`; ctx.fillText(q.t, q.x, y); } }
      const la = seg(t, 0.62, 0.9);
      if (la > 0) C.forEach((c) => { ctx.globalAlpha = 0.95 * la; ctx.fillStyle = ink; ctx.font = `${narrow ? 10.5 : 13}px ${sc}`; ctx.fillText(narrow ? c.tiny : c.short, c._cx, base + (narrow ? 15 : 18));
        ctx.fillStyle = muted; ctx.font = `${narrow ? 9.5 : 11.5}px ${body}`; ctx.fillText(narrow ? fmt(c.n) : `${fmt(c.n)} · ${c.date}`, c._cx, base + (narrow ? 28 : 34)); });
      ctx.globalAlpha = 1; if (t < 1) requestAnimationFrame(frame); else done = true;
    }
    setup();
    SHOWN.then(() => { done = false; setup(); t0 = performance.now(); requestAnimationFrame(frame); });
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { done = true; setup(); requestAnimationFrame(frame); }, 200); });
    const redraw = () => { done = true; requestAnimationFrame(frame); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
    new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  })();

  function scenes() {
  // ---------- chapter one: the collections arrive on the shelf, 1140 to 1582, and the Rome edition binds them ----------
  (function collections() {
    const box = $('#cg-collbox'), axis = $('#cg-collAxis'), set = $('#cg-set'), band = $('#cg-band'), cards = $('#cg-collCards'), svg = $('#cg-leaders');
    const Y0 = 1100, Y1 = 1600, X = (y) => (y - Y0) / (Y1 - Y0) * 100;
    let o = ''; for (let y = Y0; y <= Y1; y += 50) o += `<i class="tk${y % 100 ? ' mi' : ''}" style="left:${X(y)}%">${y % 100 ? '' : `<span>${y}</span>`}</i>`;
    C.forEach((c) => { o += `<i class="mk" style="left:${X(c.y)}%"></i>`; }); o += `<i class="mk rome" style="left:${X(1582)}%"></i><span class="cur" id="cg-collCur"><b id="cg-collYear">1100</b></span>`;
    axis.innerHTML = o;
    const marks = [...axis.querySelectorAll('.mk')], maxN = Math.max(...C.map((c) => c.n)), cur = $('#cg-collCur');
    const label = (c) => (c.k === 'X' ? 'Liber Extra' : c.k === 'D' ? 'Decretum' : c.name);
    const vols = C.map((c, i) => { const a = document.createElement('a'); a.className = 'vol'; a.href = READ(c.slug, 1); a.target = '_blank'; a.rel = 'noopener';
      a.title = `${c.name}, ${c.date}: ${fmt(c.n)} chapters. Open it in the reader`; a.setAttribute('aria-label', a.title); a.dataset.w = 30 + 118 * Math.sqrt(c.n / maxN);
      a.style.background = `var(--leather-${(i % 3) + 1})`; a.innerHTML = `<span class="vt">${esc(c.short)}</span><span class="vn">${fmt(c.n)}</span>`; set.insertBefore(a, band); return a; });
    const stages = C.map((c) => `<li class="cc"><span class="cd">${esc(c.date)}</span><b class="cn">${esc(c.name)}</b><span class="cx">${esc(c.note)}</span><span class="cbig"><b>${fmt(c.n)}</b>chapters</span>${ext(c.slug, 1, `Open the ${esc(label(c))}`)}</li>`);
    stages.push(`<li class="cc"><span class="cd">1582</span><b class="cn">Corpus iuris canonici, Rome</b><span class="cx">Gregory XIII's correctores Romani printed the six collections with the Ordinary Gloss: the Editio Romana. The library holds all three of its volumes: I, the Decretum; II, the Decretals; III, the Sext, the Clementines and the Extravagantes.</span><span class="cbig"><b>${fmt(D.num.law)}</b>chapters in all</span><span style="font-size:0.86rem">Open the Gloss: ${ext(D.glossI, 1, 'vol. I')} · ${ext(D.glossII, 1, 'vol. II')} · ${ext(D.glossIII, 1, 'vol. III')}</span></li>`);
    cards.innerHTML = stages.join('');
    const lis = [...cards.children];
    $('#cg-collNote').textContent = `The thicker the volume, the more chapters. The text of the law is Friedberg's edition, Leipzig 1879 to 1881. Open any volume to read it.`;
    const PS = [0.04, 0.16, 0.28, 0.4, 0.52, 0.64, 0.78], YS = C.map((c) => c.y).concat(1582);
    function yearAt(p) { const kp = [0, ...PS], ky = [Y0, ...YS]; for (let i = 1; i < kp.length; i++) if (p <= kp[i]) return ky[i - 1] + (ky[i] - ky[i - 1]) * (p - kp[i - 1]) / (kp[i] - kp[i - 1]); return 1582; }
    function size() { const avail = Math.max(200, box.clientWidth - 24 - 12 * 5), tot = vols.reduce((s, v) => s + +v.dataset.w, 0), k = Math.min(1, avail / tot);
      vols.forEach((v) => { v.style.width = `${Math.max(24, v.dataset.w * k)}px`; }); }
    const off = (el) => { let x = 0, y = 0; for (let e = el; e && e !== box; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
    let shown = -2;
    function leaders(s, fresh) {
      svg.setAttribute('viewBox', `0 0 ${box.clientWidth} ${box.clientHeight}`);
      if (s >= 6) { svg.innerHTML = ''; return; }
      const ax = off(axis), aw = axis.clientWidth, ah = axis.clientHeight;
      svg.innerHTML = vols.map((v, i) => { if (i > s) return ''; const vo = off(v), x1 = ax.x + X(C[i].y) / 100 * aw, y1 = ax.y + ah + 4, x2 = vo.x + v.offsetWidth / 2, y2 = vo.y - 2;
        return `<path pathLength="1" class="${fresh && i === s ? 'new' : ''}" d="M${x1} ${y1} C${x1} ${y1 + 40} ${x2} ${y2 - 40} ${x2} ${y2}"/>`; }).join(''); }
    function render(p) {
      const y = yearAt(p), s = PS.reduce((a, q, i) => (p >= q ? i : a), -1);
      cur.style.left = `${X(y)}%`; cur.classList.toggle('flip', X(y) > 86); $('#cg-collYear').textContent = Math.round(y);
      vols.forEach((v, i) => v.classList.toggle('on', i <= s)); marks.forEach((m, i) => m.classList.toggle('on', i <= s));
      set.classList.toggle('bound', s >= 6);
      if (s !== shown) { const fresh = s > shown; shown = s; lis.forEach((li, i) => li.classList.toggle('now', i === Math.max(0, s))); leaders(s, fresh && !reduce); }
    }
    const grid = box.parentElement; if (canPin) { grid.classList.add('pin'); lis.forEach((li, i) => li.classList.toggle('now', i === lis.length - 1)); } // measured with the longest card
    size(); if (!drive('cg-s-coll', render, 2600, 3.2, '#cg-collbox')) grid.classList.remove('pin');
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); leaders(shown, false); }, 150); });
    SHOWN.then(() => { size(); leaders(shown, false); });
  })();

  // ---------- chapter two: the anatomy of a glossed page ----------
  (function anatomy() {
    const A = D.anat, cam = $('#cg-cam'), svg = $('#cg-hl'), list = $('#cg-steps'), anat = $('#cg-anat');
    $('#cg-pageLink').href = READ(D.glossII, 294);
    list.innerHTML = A.map((s, i) => `<li data-i="${i}"><button type="button" aria-controls="cg-page"><b>${esc(s.b)}</b></button><p>${ital(esc(s.p))}</p></li>`).join('');
    const groups = A.map((s) => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'hl'); g.style.opacity = 0; let o = '';
      (s.outline || []).forEach(([x, y, w, h]) => { o += `<rect class="ol" x="${x}" y="${y}" width="${w}" height="${h}"/>`; });
      if (s.frame) { const [a, b] = s.frame; o += `<path class="frame" d="M${a[0]} ${a[1]}H${a[2]}V${a[3]}H${a[0]}Z M${b[0]} ${b[1]}V${b[3]}H${b[2]}V${b[1]}Z"/>`; }
      s.rects.forEach(([x, y, w, h], j) => { o += `<rect class="${s.strong.includes(j) ? 'strong' : ''}" x="${x}" y="${y}" width="${w}" height="${h}"/>`; });
      s.ties.forEach(([x0, y0, x1, y1]) => { const mx = (x0 + x1) / 2; o += `<path class="tie" pathLength="1" d="M${x0} ${y0} C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}"/>`; });
      g.innerHTML = o; svg.appendChild(g); return g; });
    const lis = [...list.children];
    if (hasGS) gsap.set(cam, { transformOrigin: '0% 0%' });
    const view = (i) => { const [fx, fy, s] = i >= 0 ? A[i].view : [0.5, 0.5, 1]; return { xPercent: clamp((0.5 - s * fx) * 100, (1 - s) * 100, 0), yPercent: clamp((0.5 - s * fy) * 100, (1 - s) * 100, 0), scale: s }; };
    let cur = null;
    function stepAt(i) { // i = -1: every step at once (no zoom)
      if (i === cur) return; cur = i; const anim = hasGS && !reduce;
      lis.forEach((li, j) => li.classList.toggle('now', j === i));
      groups.forEach((g, j) => { const on = i === -1 || j === i; if (anim) gsap.to(g, { opacity: on ? 1 : 0, duration: 0.35, overwrite: true }); else g.style.opacity = on ? 1 : 0; });
      const v = view(i); if (hasGS) gsap.to(cam, { ...v, duration: anim ? 0.75 : 0, ease: 'power2.inOut', overwrite: true });
      else cam.style.transform = `translate(${v.xPercent}%, ${v.yPercent}%) scale(${v.scale})`;
      const ties = i >= 0 ? groups[i].querySelectorAll('.tie') : [];
      if (ties.length && anim) gsap.fromTo(ties, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, delay: 0.45, stagger: 0.15, overwrite: true });
    }
    lis.forEach((li, i) => li.querySelector('button').addEventListener('click', () => stepAt(cur === i && !canPin ? -1 : i)));
    if (canPin) stepAt(0);
    if (canPin) ScrollTrigger.create({ trigger: '#cg-s-page', start: () => foot($('#cg-s-page')), end: '+=3000', pin: true, scrub: true, onUpdate: (st) => stepAt(Math.min(A.length - 1, Math.floor(st.progress * A.length))) });
    else if (hasGS && !reduce && 'IntersectionObserver' in window) {
      anat.classList.add('mob'); stepAt(0);
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) stepAt(+e.target.dataset.i); }), { rootMargin: '-62% 0px -30% 0px' });
      lis.forEach((li) => io.observe(li));
    } else { anat.classList.add('static'); stepAt(-1); }
  })();

  // ---------- chapter three: reading an allegation ----------
  (function cite() {
    const c = D.cite, dec = $('#cg-decode'), wit = $('#cg-witness');
    dec.innerHTML = [
      ['<span class="k1">X</span>', 'The Liber Extra', 'the Decretals of Gregory IX, 1234'],
      ['<span class="k2">2.1</span>', `Book 2, title 1: <span class="cg-t">${esc(c.tla)}</span>`, esc(c.ten)],
      ['<span class="k3">13</span>', `Chapter 13: <span class="cg-t">${esc(c.inc)}</span>`, `Innocent III to the prelates of France. ${esc(c.en)}`]]
      .map(([k, b, s]) => `<li>${k}<span><b style="font-weight:600">${b}</b><small>${s}</small></span></li>`).join('');
    wit.innerHTML = `${c.wit.map((w) => `<li><q>${esc(w.text)}</q> · ${esc(w.who)}, ${ext(w.slug, w.page, `page ${w.page}`)}<br><span class="small">${esc(w.dir)}</span></li>`).join('') 
      }<li>The Gloss cites Gratian the same way. On the page above, <q>${esc(c.gr.text)}</q> is causa 14, question 6, the chapter that begins <span class="cg-t">${esc(c.gr.open)}</span>: ${esc(c.gr.addr)}.${c.gr.gloss && c.gr.gloss[0] ? ` The Ordinary Gloss on that chapter is in the library too, in volume I, ${ext(c.gr.gloss[0], c.gr.gloss[1], `page ${c.gr.gloss[1]}`)}.` : ''} <button type="button" id="cg-openGr">Open ${esc(c.gr.addr)}</button></li>`;
    $('#cg-openGr').addEventListener('click', () => { $('#cg-ref').value = c.gr.addr; openRef(); $('#cg-s-open').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
    const parts = [...document.querySelectorAll('#cg-spec .part small')], decs = [...dec.children], med = $('#cg-medieval'), wits = [...wit.children], spec = $('#cg-spec');
    function render(p) {
      spec.style.gap = `${(0.04 + (innerWidth < 600 ? 0.1 : 0.36) * seg(p, 0.04, 0.24)).toFixed(3)}em`;
      parts.forEach((s, i) => { s.style.opacity = seg(p, 0.08 + i * 0.04, 0.17 + i * 0.04); });
      decs.forEach((d, i) => { const q = seg(p, 0.26 + i * 0.07, 0.35 + i * 0.07); d.style.opacity = q; d.style.transform = `translateY(${((1 - q) * 12).toFixed(1)}px)`; });
      const m = seg(p, 0.5, 0.6); med.style.opacity = m; med.style.transform = `translateY(${((1 - m) * 14).toFixed(1)}px)`;
      wits.forEach((w, i) => { const q = seg(p, 0.62 + i * 0.05, 0.7 + i * 0.05); w.style.opacity = q; w.style.transform = `translateX(${((1 - q) * -14).toFixed(1)}px)`; });
    }
    drive('cg-s-cite', render, 1800, 2.6, '#cg-cite');
  })();

  // ---------- the opener: an address -> the law, the Gloss, the commentators ----------
  const KEYS = Object.keys(L.p);
  function canonKey(s) {
    let t = String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[\u00a0\u2009\u202f]/g, ' ').trim();
    t = t.replace(/^(liber\s+extra|extra|decretales(\s+gregorii(\s+ix)?)?)(?=[\s.,\d]|$)/, 'x')
      .replace(/^(liber\s+sextus|sextus|sext|in\s+vi)(?=[\s.,\d]|$)/, 'vi')
      .replace(/^clem(entinae|entines)?\.?(?=[\s.,\d]|$)/, 'clem')
      .replace(/^extrav(agantes?)?\.?\s*(jo(h)?(annis|n)?|io(h)?(annis)?)\.?\s*(xxii|22)?\.?(?=[\s.,\d]|$)/, 'extrav jo xxii')
      .replace(/^extrav(agantes?)?\.?\s*comm?(unes|un)?\.?(?=[\s.,\d]|$)/, 'extrav comm')
      .replace(/^de\s*cons(ecratione)?\.?/, 'de cons').replace(/^de\s*p(o|oe|ae|e)?n(itentia)?\.?/, 'de pen')
      .replace(/\bdist(inctio|in)?\.?(?=\s*\d)/g, 'd').replace(/\bcausa\.?(?=\s*\d)/g, 'c').replace(/\bq(uaestio|u)?\.?(?=\s*\d)/g, 'q')
      .replace(/\bcap(itulum)?\.?(?=\s*\d)/g, 'c').replace(/\bunic(um|us|o)?\b\.?|\bun\b\.?/g, 'un');
    t = t.replace(/[\s.,:;]+/g, '.').replace(/(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/g, '.').replace(/^\.+|\.+$/g, '');
    if (/^(x|vi|clem|extrav\.comm|extrav\.jo\.xxii)\./.test(t)) t = t.replace(/\.c\.(?=(\d+|un)$)/, '.');
    return t;
  }
  const CK = new Map(KEYS.map((k) => [canonKey(k), k]));
  window.canonGuide = { canonKey, keys: KEYS.length, mapped: CK.size };
  const COLLNAME = { X: 'Liber Extra', VI: 'Liber Sextus', 'Clem.': 'Clementines', 'Extrav. comm.': 'Extravagantes communes' };
  function find(input) {
    const t = canonKey(input); if (!t) return null;
    const hit = (u) => CK.get(u);
    const k = hit(t) || (/\.1$/.test(t) && hit(t.replace(/\.1$/, '.un'))) || (/\.un$/.test(t) && hit(t.replace(/\.un$/, '.1')));
    if (k) return { key: k };
    const up = t.replace(/(\.c)?\.(\d+|un)$/, ''); const tk = up !== t && hit(up);
    return tk ? { key: tk, missing: input.trim() } : null;
  }
  function titleKey(k) { const m = k.match(/^((?:X|VI|Clem\.|Extrav\. comm\.) \d+\.\d+)\./) || k.match(/^(Extrav\. Jo\. XXII \d+)\./) || k.match(/^(C\.\d+ q\.\d+) c\./) || k.match(/^((?:De (?:cons|pen)\. )?D\.\d+) c\./); return m ? m[1] : null; }
  function describe(k) {
    const tn = (t) => { const n = L.t[t]; return n ? `: <span class="cg-t">${esc(n[0])}</span>${n[1] ? ` (${esc(n[1])})` : ''}` : ''; };
    let m;
    if ((m = k.match(/^(X|VI|Clem\.|Extrav\. comm\.) (\d+)\.(\d+)(?:\.(\d+|un\.))?$/))) return [COLLNAME[m[1]], `book ${m[2]}`, `title ${m[3]}${tn(`${m[1]} ${m[2]}.${m[3]}`)}`, m[4] ? (m[4] === 'un.' ? 'its only chapter' : `chapter ${m[4]}`) : ''];
    if ((m = k.match(/^Extrav\. Jo\. XXII (\d+)(?:\.(\d+|un\.))?$/))) return ['Extravagantes of John XXII', `title ${m[1]}${tn(`Extrav. Jo. XXII ${m[1]}`)}`, m[2] ? (m[2] === 'un.' ? 'its only chapter' : `chapter ${m[2]}`) : ''];
    if ((m = k.match(/^De (pen|cons)\. D\.(\d+)(?: c\.(\d+))?$/))) return ["Gratian's Decretum", m[1] === 'pen' ? 'De penitentia' : 'De consecratione', `distinction ${m[2]}`, m[3] ? `chapter ${m[3]}` : ''];
    if ((m = k.match(/^D\.(\d+)(?: c\.(\d+))?$/))) return ["Gratian's Decretum", `distinction ${m[1]}`, m[2] ? `chapter ${m[2]}` : ''];
    if ((m = k.match(/^C\.(\d+)(?: q\.(\d+))?(?: c\.(\d+))?$/))) return ["Gratian's Decretum", `causa ${m[1]}`, m[2] ? `question ${m[2]}` : '', m[3] ? `chapter ${m[3]}` : ''];
    return [];
  }
  const out = $('#cg-refout'), refIn = $('#cg-ref');
  function openRef(ev) {
    if (ev) ev.preventDefault();
    const q = refIn.value.trim(), f = q && find(q);
    if (!f) { out.innerHTML = `<div class="res"><p class="msg">No chapter or title found for <b>${esc(q || 'an empty address')}</b>. Try forms like X 2.1.13, VI 1.1.un., Clem. 2.11.2, Extrav. comm. 1.8.1, D.50 c.1, C.2 q.6 c.1 or De pen. D.1 c.5.</p></div>`; return; }
    const k = f.key, [lw, lp, gw, gp, gl, gok, ci, open] = L.p[k], isTitle = !titleKey(k) && lw >= 0, decr = /^(D\.|C\.|De )/.test(k);
    const lvl = decr ? (/^C\./.test(k) ? 'at the causa' : 'at the distinction') : 'at the title';
    let cards = '';
    if (lw >= 0) cards += `<a class="rc c" href="${READ(L.w[lw], lp)}" target="_blank" rel="noopener"><small>The law</small><b>${esc(L.n[lw])}</b><span>${isTitle ? 'the title opens on ' : ''}page ${lp}</span></a>`;
    if (gw >= 0) cards += `<a class="rc ${gl ? 'c' : ''}" href="${READ(L.w[gw], gp)}" target="_blank" rel="noopener"><small>The Ordinary Gloss</small><b>${esc(L.n[gw])}</b><span>page ${gp} · ${gl ? 'at the chapter' : 'at the title'}</span>${gok ? '' : '<em>place not verified</em>'}</a>`;
    else cards += `<div class="rc muted"><small>The Ordinary Gloss</small><span>No Gloss link for this place.</span></div>`;
    if (ci >= 0) L.c[ci].forEach(([w, p, ok]) => { cards += `<a class="rc" href="${READ(L.w[w], p)}" target="_blank" rel="noopener"><small>Commentary · ${lvl}</small><b>${esc(L.n[w])}</b><span>page ${p}</span>${ok ? '' : '<em>place not verified</em>'}</a>`; });
    const desc = describe(k).filter(Boolean).join(' · ');
    out.innerHTML = `<div class="res">${f.missing ? `<p class="msg">No chapter <b>${esc(f.missing)}</b> in the table. Its ${isTitle ? 'title' : 'nearest place'}:</p>` : ''}<div class="res-head"><b class="addr">${esc(k)}</b><span class="where">${desc}</span></div>${open ? `<p class="open">${esc(open)} …</p>` : ''}<div class="rcards">${cards}</div></div>`;
  }
  $('#cg-opener').addEventListener('submit', openRef);
  D.examples.filter((s) => s !== 'x 2.1.13').forEach((s) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = s; b.onclick = () => { refIn.value = s; openRef(); }; $('#cg-refex').appendChild(b); });
  openRef();
  if (hasGS && 'ResizeObserver' in window) { let rh = out.offsetHeight, rt2; new ResizeObserver(() => { const h = out.offsetHeight; if (Math.abs(h - rh) < 2) return; rh = h; clearTimeout(rt2); rt2 = setTimeout(() => ScrollTrigger.refresh(), 120); }).observe(out); }

  // ---------- chapter four: the canonists on a time axis ----------
  (function canonists() {
    const box = $('#cg-lanes'), SEGS = [[1120, 1440, 0, 47], [1560, 1900, 53, 100]];
    const LX = (y) => { for (const [a, b, u, v] of SEGS) if (y <= b) return y < a ? u : u + (y - a) / (b - a) * (v - u); return 100; };
    const YX = (x) => (x <= 47 ? 1120 + x / 47 * 320 : x < 53 ? null : 1560 + (x - 53) / 47 * 340);
    const ticks = [1150, 1200, 1250, 1300, 1350, 1400, 1600, 1650, 1700, 1750, 1800, 1850, 1900];
    let o = `<div class="lrow axisrow" aria-hidden="true"><div class="who"></div><div class="ticks">${ticks.map((y) => `<i style="left:${LX(y)}%"><span class="${y % 100 ? 'odd' : ''}">${y}</span></i>`).join('')}<span class="brk" style="left:calc(47% + 2px);width:calc(6% - 4px)"></span></div></div>`;
    D.people.forEach((p) => {
      const wk = p.w.map(([label, vols]) => (vols.length === 1 && !vols[0][0] ? ext(vols[0][1], 1, esc(label)) : `<span>${esc(label)} ${vols.map(([s, slug]) => ext(slug, 1, esc(s))).join(' ')}</span>`)).join('') + (p.soon ? `<span class="soon">${esc(p.soon)}</span>` : '');
      const main = p.w.length ? p.w[0][1][0][1] : null;
      const name = main ? ext(main, 1, esc(p.n), 'nm') : `<span class="nm">${esc(p.n)}</span>`;
      const tr = p.s.map(([a, b, k]) => { if (k === 'd') return `<i class="bar d" data-l="${LX(b) - 5}" data-r="${LX(b)}" style="left:${LX(b) - 5}%"></i>`;
        if (a === b) return `<i class="pt${p.soon ? ' soon' : ''}" data-l="${LX(a)}" style="left:${LX(a)}%"></i>`;
        return `<i class="bar ${k}" data-l="${LX(a)}" data-r="${LX(b)}" style="left:${LX(a)}%"></i>`; }).join('');
      o += `<div class="lrow"><div class="who">${name}${p.sub ? ` <span class="dt">(${esc(p.sub)})</span>` : ''}<span class="dt">${esc(p.d)}</span><div class="wk">${wk}</div></div><div class="track" role="img" aria-label="${esc(p.n)}: ${esc(p.d)}">${tr}</div></div>`;
    });
    box.innerHTML = `${o}<span class="lcur" id="cg-lcur" aria-hidden="true"><b id="cg-lyear"></b></span>`;
    const rows = [...box.querySelectorAll('.lrow:not(.axisrow)')], cur = $('#cg-lcur'), yl = $('#cg-lyear');
    const first = rows.map((r) => Math.min(...[...r.querySelectorAll('[data-l]')].map((e) => +e.dataset.l)));
    let lastP = 1;
    function render(p) {
      lastP = p; const x = Math.min(100, p * 107), tr = box.querySelector('.ticks'), bx = box.getBoundingClientRect(), tb = tr.getBoundingClientRect();
      cur.style.left = `${tb.left - bx.left + x / 100 * tb.width}px`; cur.style.top = `${tb.top - bx.top}px`; cur.style.opacity = p > 0.003 && x < 99.9 ? 1 : 0; cur.classList.toggle('flip', x > 86);
      const y = YX(x); yl.textContent = y == null ? '' : Math.round(y);
      let now = -1;
      rows.forEach((r, i) => { const on = x >= first[i] - 0.01; r.classList.toggle('on', on); if (on) now = i;
        r.querySelectorAll('.bar').forEach((b) => { b.style.width = `${clamp(x - b.dataset.l, 0, b.dataset.r - b.dataset.l)}%`; if (b.classList.contains('w') && x >= +b.dataset.l) b.style.minWidth = '6px'; });
        r.querySelectorAll('.pt').forEach((t) => t.classList.toggle('on', x >= +t.dataset.l)); });
      rows.forEach((r, i) => r.classList.toggle('now', i === now && x < 99.9));
    }
    drive('cg-s-people', render, 2200, 3, '#cg-lanes');
    addEventListener('resize', () => render(lastP));
    SHOWN.then(() => render(lastP));
  })();

  // ---------- chapter five: one chapter's web ----------
  (function web() {
    const Wd = D.web, box = $('#cg-web'), svg = $('#cg-wires');
    const node = (cls, html, href) => { const a = document.createElement('a'); a.className = `node ${cls}`; a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = html; box.appendChild(a); return a; };
    const nLaw = node('c', `<small>The law · at the chapter</small><b>Liber Extra</b>, page ${Wd.law[1]}`, READ(Wd.law[0], Wd.law[1]));
    const nGl = node('c', `<small>The Ordinary Gloss · at the chapter</small><b>Rome 1582, vol. II</b>, page ${Wd.gloss[1]}`, READ(Wd.gloss[0], Wd.gloss[1]));
    const nC = Wd.comm.map(([s, p, who, what]) => node('t', `<small>${esc(who)}</small><b>${esc(what)}</b>, page ${p}`, READ(s, p)));
    const hub = document.createElement('div'); hub.className = 'hub'; hub.innerHTML = `<b>${esc(Wd.addr)}</b><span>Novit</span>`; box.appendChild(hub);
    const rlab = document.createElement('div'); rlab.className = 'ringlab'; rlab.innerHTML = `At the title ${esc(Wd.title)}, <span class="cg-t">${esc(Wd.tla)}</span>`; box.appendChild(rlab);
    const seq = [nLaw, nGl, null, ...nC]; // the law, the Gloss, then the title, then the five commentaries
    let wires = [], ringEls = [], P = 1, wide = true;
    function layout() {
      const w = box.clientWidth; wide = w >= 760; const paths = []; let Hh;
      if (wide) {
        const sec = $('#cg-s-web'), scs = getComputedStyle(sec);
        Hh = Math.round(clamp(innerHeight - PIN() - parseFloat(scs.paddingTop) - parseFloat(scs.paddingBottom) - sec.querySelector('.shead').offsetHeight - 24, 340, 500));
        const cx = Math.round(w * 0.46), cy = Hh / 2, R = Hh < 420 ? 96 : 108, nw = Math.min(280, w * 0.26);
        box.style.height = `${Hh}px`; rlab.style.display = 'none';
        Object.assign(hub.style, { left: `${cx}px`, top: `${cy}px`, width: '', height: '', margin: '' });
        [nLaw, nGl, ...nC].forEach((n) => { n.style.maxWidth = `${nw}px`; });
        const placeR = (n, xr, y) => { n.style.left = `${Math.round(xr - n.offsetWidth)}px`; n.style.top = `${Math.round(y - n.offsetHeight / 2)}px`; };
        const placeL = (n, x, y) => { n.style.left = `${Math.round(x)}px`; n.style.top = `${Math.round(y - n.offsetHeight / 2)}px`; };
        placeR(nLaw, cx - R - 90, Hh * 0.18); placeR(nGl, cx - R - 90, Hh * 0.82);
        const nx = Math.min(w - nw, cx + R + 120);
        nC.forEach((n, i) => placeL(n, nx, 46 + i * (Hh - 92) / 4));
        const toward = (x, y, r) => { const a = Math.atan2(y - cy, x - cx); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
        [nLaw, nGl].forEach((n) => { const x = n.offsetLeft + n.offsetWidth, y = n.offsetTop + n.offsetHeight / 2, [sx, sy] = toward(x, y, 52), mx = (sx + x) / 2;
          paths.push(['c', `M${sx} ${sy} C${mx} ${sy} ${mx} ${y} ${x + 2} ${y}`]); });
        paths.push(null);
        nC.forEach((n) => { const x = n.offsetLeft, y = n.offsetTop + n.offsetHeight / 2, [sx, sy] = toward(x, y, R), mx = (sx + x) / 2;
          paths.push(['t', `M${sx} ${sy} C${mx} ${sy} ${mx} ${y} ${x - 2} ${y}`]); });
        const arc = (r, a0, a1, sweep) => { const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)], [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0} A${r} ${r} 0 0 ${sweep} ${x1} ${y1}`; };
        svg.setAttribute('viewBox', `0 0 ${w} ${Hh}`);
        svg.innerHTML = `<defs><path id="cg-arcT" d="${arc(R + 8, 200, 340, 1)}"/><path id="cg-arcB" d="${arc(R + 20, 160, 20, 0)}"/>${maskDefs(paths, w, Hh)}</defs>` +
          `<g class="ring" opacity="0"><circle class="ringc" cx="${cx}" cy="${cy}" r="${R}"/><text class="ringt"><textPath href="#cg-arcT" startOffset="50%" text-anchor="middle">TITLE ${esc(Wd.title)}</textPath></text>` +
          `<text class="ringt la"><textPath href="#cg-arcB" startOffset="50%" text-anchor="middle">${esc(Wd.tla)}</textPath></text></g>${wirePaths(paths)}`;
      } else {
        let y; const cx = 34, R0 = 34, gap = 10; rlab.style.display = '';
        [nLaw, nGl, ...nC].forEach((n) => { n.style.maxWidth = `${w - 100}px`; });
        Object.assign(hub.style, { left: `${cx}px`, top: `${R0}px`, width: `${2 * R0}px`, height: `${2 * R0}px`, margin: `-${R0}px 0 0 -${R0}px` });
        y = 2 * R0 + 16;
        const put = (n, x) => { n.style.left = `${x}px`; n.style.top = `${y}px`; const m = y + n.offsetHeight / 2; y += n.offsetHeight + gap; return m; };
        const mLaw = put(nLaw, 72), mGl = put(nGl, 72);
        paths.push(['c', `M${cx} ${2 * R0} V${mLaw} H70`], ['c', `M${cx} ${2 * R0} V${mGl} H70`]);
        const mR = put(rlab, 72); paths.push(['t', `M${cx} ${2 * R0} V${mR} H70`]);
        nC.forEach((n) => { const m = put(n, 96); paths.push(['t', `M84 ${mR + 12} V${m} H94`]); });
        Hh = y; box.style.height = `${Hh}px`;
        svg.setAttribute('viewBox', `0 0 ${w} ${Hh}`);
        svg.innerHTML = `<defs>${maskDefs(paths, w, Hh)}</defs>${wirePaths(paths)}`;
      }
      wires = paths.map((pp, i) => (!pp ? null : pp[0] === 't' ? svg.querySelector(`#cg-wm${i} path`) : svg.querySelector(`.wire[data-i="${i}"]`)));
      ringEls = [...svg.querySelectorAll('g.ring')];
      render(P);
    }
    function maskDefs(paths, w, h) { return paths.map((pp, i) => (pp && pp[0] === 't' ? `<mask id="cg-wm${i}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${w + 40}" height="${h + 40}"><path d="${pp[1]}" fill="none" stroke="#fff" stroke-width="8" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></mask>` : '')).join(''); }
    function wirePaths(paths) { return paths.map((pp, i) => (!pp ? '' : `<path class="wire ${pp[0]}" data-i="${i}" d="${pp[1]}" ${pp[0] === 't' ? `mask="url(#cg-wm${i})"` : 'pathLength="1" stroke-dashoffset="1"'}/>`)).join(''); }
    function render(p) {
      P = p; const st = [0.04, 0.15, 0.26, 0.36, 0.45, 0.54, 0.63, 0.72];
      seq.forEach((n, i) => { const a = st[i], q = seg(p, a, a + 0.12), r = seg(p, a + 0.09, a + 0.16);
        const wire = wires[i]; if (wire) wire.setAttribute('stroke-dashoffset', (1 - q).toFixed(3));
        if (n) { n.style.opacity = r; n.style.transform = `translateY(${((1 - r) * 6).toFixed(1)}px)`; }
        else { ringEls.forEach((g) => g.setAttribute('opacity', r.toFixed(3))); rlab.style.opacity = r; } });
    }
    layout(); drive('cg-s-web', render, 1800, 2.8, '#cg-web');
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 150); });
    if (document.fonts) document.fonts.ready.then(layout);
    SHOWN.then(layout);
  })();

  // ---------- chapter six: the shelf ----------
  (function shelf() {
    const S = D.shelf, G = D.shelfG, box = $('#cg-groups'), maxP = Math.max(...S.map((s) => s.p || 0)), narrow = innerWidth < 760;
    $('#cg-shelfT').textContent = S.length;
    const gs = G.map(([name, note]) => { const g = document.createElement('div'); g.className = 'grp'; g.innerHTML = `<div class="gsp"></div><p class="glab"><b>${esc(name)}</b>${esc(note)}</p>`; box.appendChild(g); return g; });
    const spines = S.map((s, i) => { const a = document.createElement('a'); a.className = 'spine'; a.href = READ(s.s, s.tp); a.target = '_blank'; a.rel = 'noopener';
      a.style.height = `${(narrow ? 120 : 150) + (narrow ? 100 : 160) * Math.sqrt((s.p || maxP * 0.3) / maxP)}px`; a.style.background = s.g === 1 ? 'var(--rubric)' : `var(--leather-${(i % 3) + 1})`;
      a.title = `${s.t}, ${fmt(s.p)} pages`; a.setAttribute('aria-label', a.title); a.innerHTML = `<span class="t">${esc(s.l)}</span>`; gs[s.g].querySelector('.gsp').appendChild(a); return a; });
    const tall = Math.max(...spines.map((a) => parseFloat(a.style.height))); // one baseline for every shelf
    gs.forEach((g) => { g.querySelector('.gsp').style.height = `${Math.ceil(tall) + 4}px`; });
    function render(p) {
      const n = Math.round(clamp(p * 1.12) * spines.length); spines.forEach((s, i) => s.classList.toggle('on', i < n));
      $('#cg-shelfN').textContent = n; const last = n ? S[n - 1].g : 0;
      gs.forEach((g, i) => g.querySelector('.glab').classList.toggle('on', n > 0 && S.findIndex((s) => s.g === i) < n));
      $('#cg-phaseName').textContent = G[last][0]; $('#cg-phaseNote').textContent = `${G[last][1]}: ${G[last][2]} ${G[last][2] === 1 ? 'work' : 'works'}`;
    }
    drive('cg-s-shelf', render, 1600, 2.4, '#cg-groups');
  })();

  // ---------- chapter seven: coverage ----------
  (function coverage() {
    const N = D.num, nums = $('#cg-nums');
    nums.innerHTML = [
      [N.places, '', `chapter places: the ${fmt(N.law)} chapters of the six collections, and ${fmt(N.glossOnly)} chapter heads found only in the Gloss`, ''],
      [N.glossLinks, '', `chapters linked to the Ordinary Gloss at the chapter itself: ${fmt(N.glossOk)} checked on the page, ${fmt(N.glossUn)} marked “place not verified”`, `<div class="meter" role="img" aria-label="${fmt(N.glossOk)} checked, ${fmt(N.glossUn)} not verified"><i style="width:${(N.glossOk / N.glossLinks * 100).toFixed(2)}%"></i><i style="width:${(N.glossUn / N.glossLinks * 100).toFixed(2)}%"></i></div>`],
      [N.landingsOk, `of ${fmt(N.landings)}`, 'title landings in the Gloss and the commentators checked on the page', `<div class="meter" role="img" aria-label="${fmt(N.landingsOk)} of ${fmt(N.landings)} checked"><i style="width:${(N.landingsOk / N.landings * 100).toFixed(2)}%"></i></div>`],
    ].map(([n, sm, s, extra]) => `<div class="num"><b data-n="${n}">${fmt(n)}${sm ? `<small>${sm}</small>` : ''}</b><span>${s}</span>${extra}</div>`).join('');
    $('#cg-cov').innerHTML = `<thead><tr><th>Collection</th><th>Chapters</th><th><span class="l">Gloss at the chapter</span><span class="s">Gloss</span></th><th class="hide-s">Gloss at the title</th><th><span class="l">Commentary linked</span><span class="s">Commentary</span></th></tr></thead><tbody>${ 
      C.map((c) => `<tr><td>${ext(c.slug, 1, esc(c.short))}</td><td>${fmt(c.n)}</td><td>${fmt(c.glC)}</td><td class="hide-s">${fmt(c.glT)}</td><td>${fmt(c.comm)}</td></tr>`).join('')}</tbody>`;
    $('#cg-covNote').textContent = 'Johannes Monachus on the Sext and Johannes Andreae\'s Novella on the Sext are on the shelf, but not linked chapter by chapter.';
    const bs = [...nums.querySelectorAll('b[data-n]')];
    function render(p) { const e = 1 - (1 - p)**3; bs.forEach((b) => { b.firstChild.nodeValue = fmt(Math.round(+b.dataset.n * e)); }); }
    drive('cg-s-cov', render, 0, 1.6, '#cg-nums');
  })();

  }
  await (document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve());
  scenes();
  if (hasGS) {
    ScrollTrigger.refresh();
    // measure the pins again once the web fonts are in, and when the page around the guide changes height (its hero, a fold, the site's band)
    if (document.fonts) document.fonts.ready.then(() => setTimeout(() => ScrollTrigger.refresh(), 60));
    if ('ResizeObserver' in window) {
      let h0 = 0, rt;
      const box = ROOT.closest('main') || ROOT;
      new ResizeObserver(() => { const h = box.offsetHeight; if (Math.abs(h - h0) < 40) return; h0 = h; clearTimeout(rt); rt = setTimeout(() => { setPin(); ScrollTrigger.refresh(); }, 200); }).observe(box);
    }
    addEventListener('resize', setPin);
    SHOWN.then(() => { setPin(); ScrollTrigger.refresh(); });
  }
})();
