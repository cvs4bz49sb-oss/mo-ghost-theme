/* The 2027 flip, staff preview. Runs in the head, before paint.
   Loaded only inside {{#> flip/new}}.
   Contract: website/launch/flip-2027-01-01/STAFF-SWITCH.md in MOCA.

   Safety net (Ian, Dec 5): the page names the member it was rendered for
   (data-flip-for, a Ghost member uuid). If a cache ever handed this page to
   someone else, the new design must not show. So the new design applies
   before paint only on a device that has already confirmed this exact member
   with Ghost (localStorage 'mo-flip-ok'). Every load then asks Ghost who is
   signed in (/members/api/member/, never cached). A match shows the toggle,
   and on a first visit reloads once into the new design. A mismatch strips
   every trace of the new design and keeps today's page. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('flip-staff')) return;
  const renderedFor = root.dataset.flipFor || '';
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Storage blocked: the page stays on today's design, which is safe.
    }
  };
  const wantsNew = read('mo-flip') !== 'old';
  const trusted = renderedFor !== '' && read('mo-flip-ok') === renderedFor;
  if (wantsNew && trusted) root.classList.add('flip-2027');

  function strip() {
    write('mo-flip-ok', null);
    const wasNew = root.classList.contains('flip-2027');
    root.classList.remove('flip-staff', 'flip-2027');
    delete root.dataset.flipFor;
    const clear = () => {
      document.querySelectorAll('.flip-new, [data-flip-toggle]').forEach((el) => el.remove());
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', clear);
    else clear();
    // Scripts may already have removed today's copy for the new one: reload once.
    if (wasNew) location.reload();
  }

  fetch('/members/api/member/', { credentials: 'same-origin', cache: 'no-store' })
    .then((res) => (res.ok && res.status !== 204 ? res.json() : null))
    .then((member) => {
      if (!member || !renderedFor || member.uuid !== renderedFor) {
        strip();
        return;
      }
      write('mo-flip-ok', renderedFor);
      // Reload into the new design only if the confirmation was stored, so a
      // browser that blocks storage cannot loop.
      if (wantsNew && !trusted && read('mo-flip-ok') === renderedFor) {
        location.reload();
        return;
      }
      root.dataset.flipOk = '1';
      document.dispatchEvent(new Event('flip:verified'));
    })
    // Ghost unreachable: the viewer cannot be confirmed, so today's page,
    // even on a trusted device (a cached staff page may be in front of
    // someone else). The next confirmed load reloads once into the new design.
    .catch(strip);
})();
