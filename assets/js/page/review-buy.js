// Affiliate links for the book a review covers. Data: assets/data/review-books.json, built by MOCA website/review-amazon/build.mjs.
// Each book is [title, author, amazonHref, bookshopHref]; bookshopHref is optional (older data has three fields).
(() => {
  const box = document.querySelector('[data-review-buy]');
  if (!box) return;
  const STORES = [
    { index: 2, prefix: 'https://www.amazon.com/', label: 'Buy on Amazon' },
    { index: 3, prefix: 'https://bookshop.org/', label: 'Buy at Bookshop' },
  ];
  fetch(box.dataset.src)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`review-books ${r.status}`))))
    .then((data) => {
      const books = data[box.dataset.slug];
      if (!books || !books.length) return;
      for (const book of books) {
        const [title, author] = book;
        const links = STORES.filter((s) => typeof book[s.index] === 'string' && book[s.index].startsWith(s.prefix));
        if (!links.length) continue;
        const p = document.createElement('p');
        p.className = 'review-buy-item';
        const t = document.createElement('span');
        t.className = 'review-buy-title';
        t.textContent = title;
        p.append(t);
        if (author) {
          const a = document.createElement('span');
          a.className = 'review-buy-by';
          a.textContent = author;
          p.append(' ', a);
        }
        for (const s of links) {
          const link = document.createElement('a');
          link.className = 'review-buy-link';
          link.href = book[s.index];
          link.rel = 'sponsored noopener noreferrer';
          link.target = '_blank';
          link.textContent = s.label;
          p.append(' ', link);
        }
        box.append(p);
      }
      if (box.children.length) box.hidden = false;
    })
    .catch((e) => console.error(e));
})();
