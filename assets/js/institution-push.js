(() => {
  const {body} = document;
  const status = body.getAttribute("data-member-status") || "";
  if (status !== "paid" && status !== "comped") return;

  const apiBaseMeta = document.querySelector('meta[name="mo-api-base"]');
  const apiBase = apiBaseMeta ? apiBaseMeta.content.replace(/\/$/, '') : '';
  if (!apiBase || !window.MOAuth) return;

  const PUSH_ICON =
    '<svg class="institution-push-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 2L4 10h3v6h10v-6h3L12 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
    '<rect x="4" y="18" width="16" height="2" rx="1" fill="currentColor"/>' +
    '</svg>';

  let adminInstitutions = null; // cached result from am-i-admin
  const CACHE_KEY = 'mo-inst-admin-cache';
  const CACHE_TTL = 10 * 60 * 1000;

  async function fetchJson(path) {
    const res = await window.MOAuth.fetch(apiBase + path, { credentials: 'omit' });
    return res.ok ? res.json() : null;
  }

  async function getAdminInstitutions() {
    if (adminInstitutions) return adminInstitutions;

    // Check cache
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      if (cached && Date.now() - cached.ts < CACHE_TTL) {
        adminInstitutions = cached.institutions;
        return adminInstitutions;
      }
    } catch (_) {}

    const data = await fetchJson('/api/institution/am-i-admin');
    adminInstitutions = (data && data.institutions) || [];

    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), institutions: adminInstitutions }));
    } catch (_) {}

    return adminInstitutions;
  }

  // --- Article push button ---

  async function initArticleButton() {
    const iconsBar = document.querySelector('.article-actions-icons');
    const postGate = document.querySelector('[data-post-gate]');
    if (!iconsBar || !postGate) return;

    const insts = await getAdminInstitutions();
    if (!insts.length) return;

    const postId = postGate.getAttribute('data-post-id') || '';
    if (!postId) return;

    // Create the button dynamically — never server-rendered, only
    // injected after the am-i-admin check passes.
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'institution-push';
    btn.innerHTML = `${PUSH_ICON}<span class="institution-push-label">Push</span>`;
    iconsBar.appendChild(btn);

    const statusData = await fetchJson(
      `/api/institution/curate/status?content_type=article&content_id=${encodeURIComponent(postId)}`
    );
    const actions = document.querySelector('.article-actions') || iconsBar;
    setupPushButton(btn, actions, 'article', postId, statusData);
  }

  // --- Podcast push buttons ---

  async function initPodcastButtons() {
    // Wait for podcast-feed.js to render episodes
    const episodes = document.querySelectorAll('article.pod-entry--episode[id^="ep-"]');
    if (!episodes.length) return;

    const insts = await getAdminInstitutions();
    if (!insts.length) return;

    episodes.forEach(ep => {
      const rawId = ep.id.replace(/^ep-/, '');
      if (!rawId) return;
      const contentId = `podcast:${rawId}`;

      // Don't inject twice
      if (ep.querySelector('[data-institution-push-pod]')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'institution-push institution-push--podcast';
      btn.setAttribute('data-institution-push-pod', '');
      btn.innerHTML = `${PUSH_ICON}<span class="institution-push-label">Push</span>`;

      // Insert at the end of the episode card (before the footer if it exists)
      const footer = ep.querySelector('.pod-footer');
      if (footer) {
        footer.insertAdjacentElement('beforebegin', btn);
      } else {
        ep.appendChild(btn);
      }

      fetchJson(`/api/institution/curate/status?content_type=podcast&content_id=${encodeURIComponent(contentId)}`)
        .then(data => setupPushButton(btn, btn, 'podcast', contentId, data));
    });
  }

  // --- The Faith Received: a work in the library reader ---
  //
  // The entry sits in the reader's Tools menu, the one control every reader
  // layout keeps on screen (faith-port-read-drawer.js folds the rest away on
  // phones), and the sheet opens as a dialog over the reader. A push names
  // the work; it opens at the page the administrator was on when they sent it.

  const TFR_WORK = /^[a-z0-9][a-z0-9._-]{0,160}$/i;
  let tfrPortrait = '';

  // The author's portrait for the tile, when the library has one. Loaded
  // only here, for an administrator, so ordinary readers never fetch it.
  function loadTfrPortrait() {
    const name = (document.getElementById('reader-author') || {}).textContent || '';
    if (!name.trim()) return;
    const ready = window.TFRPortrait ? Promise.resolve() : new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/assets/js/lib/tfr-portrait.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    ready
      .then(() => window.TFRPortrait.load())
      .then((manifest) => {
        const p = window.TFRPortrait.find(manifest, name.trim());
        if (p) tfrPortrait = new URL(window.TFRPortrait.url(p), window.location.origin).href;
      })
      .catch(() => {});
  }

  async function initTfrButton() {
    const menu = document.getElementById('rdToolsPop');
    const work = new URLSearchParams(window.location.search).get('w') || '';
    if (!menu || !TFR_WORK.test(work) || menu.querySelector('[data-institution-push-tfr]')) return;

    const insts = await getAdminInstitutions();
    if (!insts.length) return;

    const contentId = `tfr:${work}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rdt institution-push--tfr';
    btn.id = 'rdPush';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('data-institution-push-tfr', '');
    btn.innerHTML = `<span class="rdt-ic" aria-hidden="true">${PUSH_ICON}</span><span class="rdt-l institution-push-label">Push</span><span>Send this work to your organization</span>`;
    // Beside Bookmark, wherever faith-port-read-drawer.js has put it: a
    // toolbar button on desktop, a row in the Tools drawer on phones.
    const keep = document.getElementById('rdKeep');
    if (keep && keep.parentNode) keep.insertAdjacentElement('afterend', btn);
    else menu.appendChild(btn);

    const modal = el('div', 'institution-push-modal');
    modal.hidden = true;
    const panel = el('div', 'institution-push-modal-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Push this work');
    const close = el('button', 'institution-push-modal-close', 'Close');
    close.type = 'button';
    panel.appendChild(close);
    const mark = el('span');
    panel.appendChild(mark);
    modal.appendChild(panel);
    document.body.appendChild(modal);

    const status = await fetchJson(`/api/institution/curate/status?content_type=tfr&content_id=${encodeURIComponent(contentId)}`);
    setupPushButton(btn, mark, 'tfr', contentId, status);
    const sheet = panel.querySelector('.institution-push-sheet');
    if (!sheet) return;
    // The dialog shows whenever the sheet does. While it is open the rest of
    // the page is inert, so Tab stays inside it.
    let madeInert = [];
    const release = () => {
      madeInert.forEach((n) => { n.inert = false; });
      madeInert = [];
    };
    new MutationObserver(() => {
      modal.hidden = sheet.hidden;
      if (!sheet.hidden) {
        madeInert = Array.from(document.body.children).filter((n) => n !== modal && !n.inert);
        madeInert.forEach((n) => { n.inert = true; });
        const first = sheet.querySelector('input, button, textarea');
        if (first) first.focus();
      } else {
        release();
      }
    }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    // Focus goes back to Push when it is on screen, else to whichever Tools
    // control opened it (the toolbar's, or the phone dock's).
    const shut = () => {
      sheet.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      release(); // now, not on the observer's turn: focus can't land on an inert page
      const back = [btn, document.querySelector('.frm-dock [data-frm-open="tools"]'), document.getElementById('rdTools')]
        .find((n) => n && n.getClientRects().length); // (offsetParent is null for the phone's fixed dock)
      if (back) back.focus();
    };
    close.addEventListener('click', shut);
    modal.addEventListener('click', (e) => { if (e.target === modal) shut(); });
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      shut();
    });
    loadTfrPortrait();
  }

  // --- Push sheet ---
  //
  // Push opens a sheet under the controls: who gets the piece (everyone in
  // the organization, or one circle), and an optional comment that shows
  // under the piece on their dashboards and opens its discussion. A piece
  // goes to one audience per organization; take it down to send it elsewhere.

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;
  const HEADINGS = { article: 'Push this essay', podcast: 'Push this episode', tfr: 'Push this work' };

  function setupPushButton(btn, anchor, contentType, contentId, status) {
    if (!status || !Array.isArray(status.audiences)) {
      btn.hidden = true;
      return;
    }
    const meta = getContentMeta(contentType, contentId);
    const sheet = el('form', 'institution-push-sheet');
    sheet.hidden = true;
    sheet.id = `institution-push-sheet-${contentId.replace(/[^a-z0-9]/gi, '')}`;
    btn.setAttribute('aria-controls', sheet.id);
    btn.setAttribute('aria-expanded', 'false');
    anchor.insertAdjacentElement('afterend', sheet);

    const ui = { pushed: status.pushed || [], audiences: status.audiences, pick: '', comment: true, note: '', done: '', error: '', addingCircle: false, confirmDown: null };
    const pushedIn = (instId) => ui.pushed.find((p) => Number(p.institution_id) === Number(instId));
    const open = ui.audiences.filter((a) => !pushedIn(a.institution_id));
    if (open.length) ui.pick = `${open[0].institution_id}:`;

    function paintButton() {
      const pushed = ui.pushed.length > 0;
      btn.classList.toggle('is-pushed', pushed);
      btn.querySelector('.institution-push-label').textContent = pushed ? 'Pushed' : 'Push';
    }

    function audienceName(p) {
      return p.circle ? p.circle.name : `Everyone at ${p.name}`;
    }

    function choice(value, label, count) {
      const opt = el('label', 'institution-push-opt');
      const input = el('input');
      input.type = 'radio';
      input.name = `${sheet.id}-aud`;
      input.value = value;
      input.checked = ui.pick === value;
      input.addEventListener('change', () => {
        ui.pick = value;
        paint();
        sheet.querySelector(`input[name="${sheet.id}-aud"][value="${value}"]`).focus();
      });
      opt.appendChild(input);
      const text = el('span', null, label);
      text.appendChild(el('small', null, people(count)));
      opt.appendChild(text);
      return opt;
    }

    function paint() {
      sheet.textContent = '';
      sheet.appendChild(el('h2', null, HEADINGS[contentType] || 'Push this essay'));
      sheet.appendChild(el('p', 'institution-push-hint', 'Each push opens a private discussion for the people you choose.'));
      if (contentType === 'tfr') {
        const { locator } = getContentMeta('tfr', contentId);
        if (locator && locator !== '1') sheet.appendChild(el('p', 'institution-push-hint', `It opens at the page you're on (page ${locator}).`));
      }

      ui.audiences.forEach((org) => {
        if (ui.audiences.length > 1) sheet.appendChild(el('p', 'institution-push-org', org.name));
        const pushed = pushedIn(org.institution_id);
        if (pushed) {
          const row = el('div', 'institution-push-pushed');
          row.appendChild(el('span', null, `Pushed to ${audienceName(pushed)}.`));
          if (pushed.discussion_id) {
            const link = el('a', null, 'Open discussion');
            link.href = `/dashboard/institution/?discussion=${encodeURIComponent(pushed.discussion_id)}`;
            row.appendChild(link);
          }
          if (ui.confirmDown === org.institution_id) {
            // Taking a piece down closes its discussion for everyone in it.
            row.appendChild(el('span', 'institution-push-warn', `Take it down? Its discussion closes for ${pushed.circle ? `everyone in ${pushed.circle.name}` : 'everyone'}.`));
            const yes = el('button', 'institution-push-secondary', 'Take down');
            yes.type = 'button';
            yes.addEventListener('click', () => takeDown(org.institution_id, yes));
            row.appendChild(yes);
            const keep = el('button', 'institution-push-link', 'Keep it');
            keep.type = 'button';
            keep.addEventListener('click', () => { ui.confirmDown = null; paint(); });
            row.appendChild(keep);
          } else {
            const down = el('button', 'institution-push-link', 'Take down');
            down.type = 'button';
            down.addEventListener('click', () => {
              ui.confirmDown = org.institution_id;
              paint();
              sheet.querySelector('.institution-push-warn').nextElementSibling.focus();
            });
            row.appendChild(down);
          }
          sheet.appendChild(row);
          return;
        }
        sheet.appendChild(choice(`${org.institution_id}:`, `Everyone at ${org.name}`, org.people));
        org.circles.forEach((c) => sheet.appendChild(choice(`${org.institution_id}:${c.id}`, c.name, c.people)));
      });

      if (ui.done) {
        const done = el('p', 'institution-push-done', ui.done);
        done.setAttribute('role', 'status');
        done.tabIndex = -1;
        sheet.appendChild(done);
      }
      if (!ui.pick) return;

      const add = el('div', 'institution-push-new');
      if (ui.addingCircle) {
        const label = el('label', 'institution-push-label-text', 'Name the circle');
        label.htmlFor = `${sheet.id}-circle`;
        add.appendChild(label);
        const name = el('input', 'institution-push-field');
        name.id = `${sheet.id}-circle`;
        name.placeholder = "Tuesday men's group";
        name.maxLength = 80;
        add.appendChild(name);
        const row = el('div', 'institution-push-row');
        const save = el('button', 'institution-push-secondary', 'Add circle');
        save.type = 'button';
        save.addEventListener('click', () => addCircle(name.value, save));
        row.appendChild(save);
        const cancel = el('button', 'institution-push-link', 'Cancel');
        cancel.type = 'button';
        cancel.addEventListener('click', () => { ui.addingCircle = false; paint(); });
        row.appendChild(cancel);
        add.appendChild(row);
        add.appendChild(el('p', 'institution-push-hint', 'You add people to a circle from your organization page.'));
      } else {
        const start = el('button', 'institution-push-link', 'New circle');
        start.type = 'button';
        start.addEventListener('click', () => { ui.addingCircle = true; paint(); sheet.querySelector('.institution-push-field').focus(); });
        add.appendChild(start);
      }
      sheet.appendChild(add);

      sheet.appendChild(el('p', 'institution-push-label-text', 'Add a comment?'));
      const seg = el('div', 'institution-push-seg');
      seg.setAttribute('role', 'radiogroup');
      seg.setAttribute('aria-label', 'Comment');
      [['no', 'No comment'], ['yes', 'With comment']].forEach(([value, label]) => {
        const opt = el('label');
        const input = el('input');
        input.type = 'radio';
        input.name = `${sheet.id}-cm`;
        input.value = value;
        input.checked = (value === 'yes') === ui.comment;
        input.addEventListener('change', () => {
          ui.comment = value === 'yes';
          paint();
          if (ui.comment) sheet.querySelector('textarea').focus();
          else sheet.querySelector(`input[name="${sheet.id}-cm"][value="no"]`).focus();
        });
        opt.appendChild(input);
        opt.appendChild(el('span', null, label));
        seg.appendChild(opt);
      });
      sheet.appendChild(seg);

      if (ui.comment) {
        const label = el('label', 'institution-push-label-text', 'Your comment');
        label.htmlFor = `${sheet.id}-note`;
        sheet.appendChild(label);
        const note = el('textarea', 'institution-push-field');
        note.id = `${sheet.id}-note`;
        note.rows = 3;
        note.maxLength = 1000;
        note.placeholder = "Why you're sending it, or what to talk about";
        note.value = ui.note;
        note.addEventListener('input', () => { ui.note = note.value; });
        sheet.appendChild(note);
        sheet.appendChild(el('p', 'institution-push-hint', "It shows under the piece on everyone's dashboard and starts the discussion as your first message."));
      }

      const [instId, circleId] = ui.pick.split(':');
      const org = ui.audiences.find((a) => String(a.institution_id) === instId);
      const circle = circleId && org.circles.find((c) => String(c.id) === circleId);
      const submit = el('button', 'institution-push-submit', `Push to ${circle ? circle.name : 'Everyone'}`);
      submit.type = 'submit';
      sheet.appendChild(submit);
      if (ui.error) {
        const error = el('p', 'institution-push-error', ui.error);
        error.setAttribute('role', 'alert');
        sheet.appendChild(error);
      }
    }

    async function refresh() {
      const fresh = await fetchJson(`/api/institution/curate/status?content_type=${contentType}&content_id=${encodeURIComponent(contentId)}`);
      if (fresh && Array.isArray(fresh.audiences)) {
        ui.pushed = fresh.pushed || [];
        ui.audiences = fresh.audiences;
      }
      const left = ui.audiences.filter((a) => !pushedIn(a.institution_id));
      ui.pick = left.length ? `${left[0].institution_id}:` : '';
      paintButton();
      paint();
    }

    // POST, answering { ok, data } or { ok: false, error } instead of throwing.
    async function send(path, payload, failure) {
      try {
        const res = await window.MOAuth.fetch(`${apiBase}${path}`, {
          method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        return res.ok ? { ok: true, data } : { ok: false, error: data.error || failure };
      } catch (err) {
        return { ok: false, error: (window.MONet && window.MONet.describeShort(err, 'reach the server')) || `${failure} Check your connection and try again.` };
      }
    }

    async function addCircle(name, button) {
      const instId = Number(ui.pick.split(':')[0]);
      button.disabled = true;
      const result = await send('/api/institution/circle/create', { institution_id: instId, name }, 'The circle could not be added.');
      button.disabled = false;
      if (!result.ok) { ui.error = result.error; paint(); return; }
      const { data } = result;
      const org = ui.audiences.find((a) => Number(a.institution_id) === instId);
      org.circles.push({ id: data.circle.id, name: data.circle.name, people: 0 });
      ui.pick = `${instId}:${data.circle.id}`;
      ui.addingCircle = false;
      ui.error = '';
      paint();
    }

    async function takeDown(instId, button) {
      button.disabled = true;
      const result = await send('/api/institution/curate/remove', { institution_id: instId, content_type: contentType, content_id: contentId }, 'It could not be taken down.');
      if (!result.ok) { button.disabled = false; ui.error = result.error; paint(); return; }
      ui.done = 'Taken down. Nobody is notified.';
      ui.error = '';
      ui.confirmDown = null;
      await refresh();
      sheet.querySelector('.institution-push-done').focus();
    }

    sheet.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ui.pick) return;
      const [instId, circleId] = ui.pick.split(':');
      const submit = sheet.querySelector('.institution-push-submit');
      submit.disabled = true;
      const result = await send('/api/institution/curate/add', {
        institution_id: Number(instId), content_type: contentType, content_id: contentId,
        // A work's page and portrait can change after the sheet is built.
        ...(contentType === 'tfr' ? getContentMeta(contentType, contentId) : meta),
        circle_id: circleId ? Number(circleId) : null,
        comment: ui.comment ? ui.note : '',
      }, 'It could not be pushed.');
      if (!result.ok) { submit.disabled = false; ui.error = result.error; paint(); return; }
      ui.done = 'The discussion is open.';
      ui.note = '';
      ui.error = '';
      await refresh();
      sheet.querySelector('.institution-push-done').focus();
    });

    btn.addEventListener('click', () => {
      sheet.hidden = !sheet.hidden;
      btn.setAttribute('aria-expanded', String(!sheet.hidden));
      if (!sheet.hidden) { ui.done = ''; ui.error = ''; paint(); }
    });
    sheet.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { sheet.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });

    paintButton();
  }

  function getContentMeta(contentType, contentId) {
    if (contentType === 'article') {
      // Get article metadata from the page
      const titleEl = document.querySelector('.article-title');
      const title = titleEl ? titleEl.textContent.trim() : '';
      const slug = window.location.pathname.split('/').filter(Boolean).pop() || '';
      const imgEl = document.querySelector('.article-feature-img img');
      const feature_image = imgEl ? imgEl.src : '';
      return { title, slug, feature_image };
    }
    if (contentType === 'podcast') {
      const epId = contentId.replace('podcast:', '');
      const epEl = document.getElementById(`ep-${epId}`);
      const titleEl = epEl ? epEl.querySelector('.pod-title') : null;
      const title = titleEl ? titleEl.textContent.trim() : '';
      const show_slug = epEl ? (epEl.getAttribute('data-show') || '') : '';
      const coverMap = {
        'mere-fidelity': '/assets/images/mere-fidelity.jpg',
        'christians-reading-classics': '/assets/images/christians-reading-classics.jpg',
        'passages-nicaea': '/assets/images/passages-nicaea.jpg',
      };
      const feature_image = coverMap[show_slug] ? (window.location.origin + coverMap[show_slug]) : '';
      return { title, show_slug, feature_image };
    }
    if (contentType === 'tfr') {
      const text = (id) => ((document.getElementById(id) || {}).textContent || '').trim();
      const page = ((document.getElementById('pgJump') || {}).value || '').trim();
      return {
        title: text('h1'),
        byline: text('reader-author'),
        locator: /^[a-z0-9][a-z0-9.-]{0,23}$/i.test(page) ? page : '',
        feature_image: tfrPortrait,
      };
    }
    return {};
  }

  // --- Init ---

  // Article: run immediately
  initArticleButton();

  // The Faith Received: once the reader has loaded a work and named it,
  // or now if it got there first. Once either way.
  if (document.getElementById('rdToolsPop')) {
    let tfrInit = null;
    const initTfrOnce = () => (tfrInit ||= initTfrButton());
    window.addEventListener('fr-reader-navigation', initTfrOnce, { once: true });
    const h1 = document.getElementById('h1');
    if (h1 && h1.textContent.trim() && !/^Loading/.test(h1.textContent.trim())) initTfrOnce();
  }

  // Podcast: wait for episodes to render, then inject buttons.
  // podcast-feed.js fetches async, so we observe mutations on .listen-grid containers.
  const grids = document.querySelectorAll('.listen-grid');
  if (grids.length) {
    const observer = new MutationObserver(() => {
      initPodcastButtons();
    });
    grids.forEach(g => observer.observe(g, { childList: true }));
    // Also try immediately in case episodes already rendered
    setTimeout(() => initPodcastButtons(), 1000);
  }
})();
