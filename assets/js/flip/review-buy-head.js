/* Book reviews, 2027 article header (flip): Buy on Amazon and Buy on Bookshop in a row of their own just above Listen, Save,
   Gift and PDF, styled like them, for the first book the review covers. Same data as the block under the review (js/page/review-buy.js): assets/data/review-books.json, built by
   MOCA website/review-amazon/build.mjs, each book [title, author, amazonHref, bookshopHref]. Does nothing unless
   html.flip-2027 is on (STAFF-SWITCH.md rule 3). */
(() => {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const box = document.querySelector('[data-review-buy-head]');
  if (!box) return;
  const STORES = [
    { index: 2, prefix: 'https://www.amazon.com/', store: 'Amazon', goal: 'buy-amazon' },
    { index: 3, prefix: 'https://bookshop.org/', store: 'Bookshop', goal: 'buy-bookshop' },
  ];
  // A shopping bag, drawn like the row's other icons (1.6 stroke, 24 grid).
  const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l-1 12h-11z M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  fetch(box.dataset.src)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`review-books ${r.status}`))))
    .then((data) => {
      const book = (data[box.dataset.slug] || [])[0];
      if (!book) return;
      for (const s of STORES) {
        const href = book[s.index];
        if (typeof href !== 'string' || !href.startsWith(s.prefix)) continue;
        const a = document.createElement('a');
        a.className = 'ah-act ah-buy-act';
        a.href = href;
        a.rel = 'sponsored noopener noreferrer';
        a.target = '_blank';
        a.dataset.hmGoal = s.goal;
        a.setAttribute('aria-label', `Buy ${book[0]} on ${s.store}`);
        a.innerHTML = BAG;
        const label = document.createElement('span');
        label.textContent = `Buy on ${s.store}`;
        a.append(label);
        box.append(a);
      }
      if (box.children.length) box.hidden = false;
    })
    .catch((e) => console.error(e));
})();
