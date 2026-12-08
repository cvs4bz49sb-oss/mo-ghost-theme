// Amazon links for the book a review covers. Data: assets/data/review-books.json, built by MOCA website/review-amazon/build.mjs.
(() => {
  const box = document.querySelector('[data-review-buy]');
  if (!box) return;
  fetch(box.dataset.src)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`review-books ${r.status}`))))
    .then((data) => {
      const books = data[box.dataset.slug];
      if (!books || !books.length) return;
      for (const [title, author, href] of books) {
        if (!href.startsWith('https://www.amazon.com/')) continue;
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
        const link = document.createElement('a');
        link.className = 'review-buy-link';
        link.href = href;
        link.rel = 'sponsored noopener noreferrer';
        link.target = '_blank';
        link.textContent = 'Buy on Amazon';
        p.append(' ', link);
        box.append(p);
      }
      if (box.children.length) box.hidden = false;
    })
    .catch((e) => console.error(e));
})();
