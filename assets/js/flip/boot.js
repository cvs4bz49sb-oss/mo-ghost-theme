/* The 2027 flip, staff preview. Runs in the head, before paint, so the
   chosen design shows without a flash. Loaded only inside {{#> flip/new}}.
   Contract: website/launch/flip-2027-01-01/STAFF-SWITCH.md in MOCA. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('flip-staff')) return;
  let choice = null;
  try {
    choice = localStorage.getItem('mo-flip');
  } catch {
    // Storage blocked (private mode, settings): the default, New, is designed to apply.
  }
  if (choice !== 'old') root.classList.add('flip-2027');
})();
