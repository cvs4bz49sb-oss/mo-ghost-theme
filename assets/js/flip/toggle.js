/* Staff Old/New toggle for the 2027 flip. Stores the choice in localStorage
   ('mo-flip': 'old' | 'new') and reloads so every surface script starts
   from the chosen design. assets/js/flip/boot.js reads it before paint. */
(() => {
  const toggle = document.querySelector('[data-flip-toggle]');
  if (!toggle) return;
  const showingNew = document.documentElement.classList.contains('flip-2027');
  for (const button of toggle.querySelectorAll('[data-flip-choice]')) {
    const isNew = button.dataset.flipChoice === 'new';
    button.setAttribute('aria-pressed', String(isNew === showingNew));
    button.addEventListener('click', () => {
      if (isNew === showingNew) return;
      try {
        localStorage.setItem('mo-flip', isNew ? 'new' : 'old');
      } catch {
        alert('This browser blocks site storage, so the Old/New choice cannot be saved.');
        return;
      }
      location.reload();
    });
  }
  // Shown only after flip/boot.js has confirmed with Ghost that this is the
  // staff member the page was rendered for.
  const show = () => { toggle.hidden = false; };
  if (document.documentElement.dataset.flipOk === '1') show();
  else document.addEventListener('flip:verified', show, { once: true });
})();
