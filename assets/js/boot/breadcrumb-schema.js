(function () {
  const site = "Mere Orthodoxy";
  const {origin} = window.location;
  const path = window.location.pathname;

  const crumbs = [{ name: "Home", url: `${origin}/` }];

  const routes = {
    "/about/": [{ name: "About" }],
    "/books-of-the-year-2026/": [{ name: "Books of the Year 2026" }],
    "/membership/": [{ name: "Membership" }],
    "/archive/": [{ name: "Archive" }],
    "/contributors/": [{ name: "Contributors" }],
    "/submissions/": [{ name: "Write for Us" }],
    "/writers-meetings/": [{ name: "Write for Us", url: "/submissions/" }, { name: "New Writers Meetings" }],
    "/contact/": [{ name: "Contact" }],
    "/creators/": [{ name: "Creators" }],
    "/events/": [{ name: "Events" }],
    "/ebooks/": [{ name: "Ebooks" }],
    "/journal/": [{ name: "The Journal" }],
    "/give/": [{ name: "Gift a Membership" }],
    "/give/lifetime/": [{ name: "Gift a Membership", url: "/give/" }, { name: "Lifetime" }],
    "/donate/": [{ name: "Donate" }],
    "/year-end/": [{ name: "Year-End Giving" }],
    "/books/": [{ name: "Bookstore" }],
    "/the-faith-received/": [{ name: "The Faith Received" }],
    "/podcasts/mere-fidelity/": [{ name: "Podcasts", url: "/" }, { name: "Mere Fidelity" }],
    "/podcasts/christians-reading-classics/": [{ name: "Podcasts", url: "/" }, { name: "Christians Reading Classics" }],
    "/podcasts/passages-nicaea/": [{ name: "Podcasts", url: "/" }, { name: "Passages: Nicaea" }],
    "/daily-liturgy/": [{ name: "The Daily Liturgy" }],
    "/sponsorship/": [{ name: "Sponsorship" }],
    "/kirk-offer/": [{ name: "Membership", url: "/membership/" }, { name: "July Book Offer" }]
  };

  const match = routes[path];

  if (match) {
    match.forEach((c) => {
      crumbs.push({ name: c.name, url: c.url ? origin + c.url : origin + path });
    });
  } else if (path.indexOf("/the-faith-received/") === 0 && path !== "/the-faith-received/") {
    crumbs.push({ name: "The Faith Received", url: `${origin}/the-faith-received/` });
    const h1 = document.querySelector("h1");
    if (h1) crumbs.push({ name: h1.textContent.trim() });
  } else if (path.indexOf("/archive/page/") === 0) {
    crumbs.push({ name: "Archive", url: `${origin}/archive/` });
    const pm = path.match(/\/page\/(\d+)\//);
    if (pm) crumbs.push({ name: `Page ${pm[1]}` });
  } else if (path.indexOf("/tag/") === 0) {
    const h1 = document.querySelector("h1");
    const isContrib = document.querySelector('[data-tag-slug^="author-"]');
    if (isContrib) {
      crumbs.push({ name: "Contributors", url: `${origin}/contributors/` });
    }
    if (h1) crumbs.push({ name: h1.textContent.trim() });
  } else if (path.indexOf("/ebook/") === 0) {
    crumbs.push({ name: "Ebooks", url: `${origin}/ebooks/` });
    const h1 = document.querySelector("h1");
    if (h1) crumbs.push({ name: h1.textContent.trim() });
  } else if (document.querySelector("article.post")) {
    const topic = document.querySelector("[data-topic] [data-tag-slug]:not([data-tag-slug^='author-']):not([data-tag-slug^='hash-'])");
    if (topic) {
      const slug = topic.getAttribute("data-tag-slug");
      crumbs.push({ name: topic.textContent.trim(), url: `${origin}/tag/${slug}/` });
    }
    const h1 = document.querySelector("h1");
    if (h1) crumbs.push({ name: h1.textContent.trim() });
  } else {
    return;
  }

  if (crumbs.length < 2) return;

  const items = crumbs.map((c, i) => {
    const item = {
      "@type": "ListItem",
      "position": i + 1,
      "name": c.name
    };
    if (c.url) item.item = c.url;
    return item;
  });

  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": items
  };

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
})();
