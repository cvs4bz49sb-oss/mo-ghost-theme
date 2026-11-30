(function () {
  "use strict";

  const sidebar = document.querySelector("[data-ws-sidebar]");
  if (!sidebar) return;

  const path = window.location.pathname.replace(/\/+$/, "") || "/admin";
  const links = sidebar.querySelectorAll("[data-ws-page]");
  if (!sidebar.querySelector(".ws-sidebar-link.is-active")) {
    const map = {
      "/admin": "overview",
      "/admin/members": "members", "/admin/members/addresses": "members",
      "/admin/members/gifts": "members", "/admin/members/groups": "members",
      "/admin/members/institutions": "members",
      "/admin/members/institutions/manage": "members",
      "/admin/members/drift": "members",
      "/admin/members/referrals": "referrals",
      "/admin/traffic": "traffic", "/admin/content": "content",
      "/admin/agenda": "agenda", "/admin/settings": "settings",
      "/admin/coverage": "coverage", "/admin/editorial": "editorial",
      "/admin/contact": "contact",
      "/admin/inbox": "inbox",
      "/digest-gen": "digest", "/admin/social": "social",
      "/admin/assets": "assets", "/admin/quote": "quote",
      "/admin/copy": "copy", "/admin/extract": "extract",
      "/admin/slide-ins": "slide-ins",
      "/admin/engagement": "engagement",
      "/admin/heatmap": "heatmap",
      "/admin/podcasts": "podcasts",
    };
    const page = map[path];
    if (page) links.forEach((a) => {
      if (a.getAttribute("data-ws-page") === page) a.classList.add("is-active");
    });
  }

  // -----------------------------------------------------------------------
  // Collapsible sections — persisted in localStorage
  // -----------------------------------------------------------------------
  const COLLAPSE_KEY = "mo_admin_sidebar_collapsed";
  let collapsed = {};
  try { collapsed = JSON.parse(localStorage.getItem(COLLAPSE_KEY)) || {}; } catch (_) { /* ignore */ }

  sidebar.querySelectorAll("[data-ws-section]").forEach((section) => {
    const key = section.dataset.wsSection;
    if (collapsed[key]) section.classList.add("is-collapsed");
  });

  sidebar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ws-section-toggle]");
    if (!btn) return;
    const key = btn.dataset.wsSectionToggle;
    const section = sidebar.querySelector(`[data-ws-section="${key}"]`);
    if (!section) return;
    section.classList.toggle("is-collapsed");
    collapsed[key] = section.classList.contains("is-collapsed");
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
  });

  const activeLink = sidebar.querySelector(".ws-sidebar-link.is-active");
  if (activeLink) {
    const parentSection = activeLink.closest("[data-ws-section]");
    if (parentSection && parentSection.classList.contains("is-collapsed")) {
      parentSection.classList.remove("is-collapsed");
      delete collapsed[parentSection.dataset.wsSection];
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
    }
  }

  const toggle = document.querySelector("[data-ws-toggle]");
  const backdrop = document.querySelector("[data-ws-backdrop]");
  if (toggle) toggle.addEventListener("click", () => { sidebar.classList.toggle("is-open"); });
  if (backdrop) backdrop.addEventListener("click", () => { sidebar.classList.remove("is-open"); });

  // -----------------------------------------------------------------------
  // Permissions enforcement — hide unauthorized tools, block pages
  // -----------------------------------------------------------------------
  const workerUrl = (document.body.getAttribute("data-admin-worker-url") || "").replace(/\/+$/, "");
  if (!workerUrl || !window.MOAuth) return;

  // Page → grant comes from the shared registry (admin-tools.js, loaded
  // in boot.min.js), the same list the permission checkboxes and the
  // workers read. It used to be a second hand-kept map here, which is
  // how /admin/orders/, /admin/events/, /admin/liturgy/, /admin/tfr/ and
  // the rest ended up visible to every delegated user: a page absent
  // from the map was treated as ungated.
  const registry = window.MOAdminTools;
  const OPEN_PAGES = (registry && registry.openPages) || [];

  window.MOAuth.fetch(`${workerUrl}/my-permissions`)
    .then((r) => r.json())
    .then((perms) => {
      if (!perms.authorized && perms.authorized !== undefined) {
        blockPage();
        return;
      }

      window.__moPerms = perms;
      // moos-switch.js shows "Try MOOS" to staff and to the MOOS tool's grantees.
      document.dispatchEvent(new CustomEvent("mo:admin-perms", { detail: perms }));

      if (perms.isStaff || perms.tools === null) return;
      // No registry means the boot bundle is stale. The worker still
      // enforces every route, so leave the nav alone rather than hiding
      // the whole sidebar on a build error.
      if (!registry) return;

      const tools = perms.tools || {};
      // A page with no entry in the registry is hidden rather than shown.
      // The old map failed open, so every dashboard nobody had added to
      // it stayed in the sidebar for people who had not been granted it.
      const allowed = (page) => {
        if (!page || OPEN_PAGES.indexOf(page) >= 0) return true;
        const tool = registry.toolForPage(page);
        return tool ? !!tools[tool] : false;
      };

      links.forEach((link) => {
        if (!allowed(link.getAttribute("data-ws-page"))) {
          const li = link.closest("li");
          if (li) li.style.display = "none";
          else link.style.display = "none";
        }
      });

      hideSectionsIfEmpty();

      const activePg = sidebar.querySelector(".ws-sidebar-link.is-active");
      if (activePg && !allowed(activePg.getAttribute("data-ws-page"))) blockPage();
    })
    .catch(() => { /* fail open for staff on network errors — worker still enforces */ });

  function hideSectionsIfEmpty() {
    sidebar.querySelectorAll("[data-ws-section]").forEach((section) => {
      const visibleLinks = section.querySelectorAll(".ws-sidebar-list li");
      let anyVisible = false;
      visibleLinks.forEach((li) => {
        if (li.style.display !== "none") anyVisible = true;
      });
      if (!anyVisible) section.style.display = "none";
    });
  }

  function blockPage() {
    const main = document.querySelector(".admin-main");
    if (!main) return;
    main.innerHTML = `<div class="admin-denied-wrap">` +
      `<h2 class="admin-denied-title">Access Denied</h2>` +
      `<p class="admin-denied-text">You don't have permission to view this page. Contact a site administrator to request access.</p>` +
      `<a href="/admin/" class="btn">Back to Dashboard</a>` +
    `</div>`;
  }

  // -----------------------------------------------------------------------
  // Inbox unread badge
  // -----------------------------------------------------------------------
  function refreshInboxBadge() {
    const badge = sidebar.querySelector("[data-inbox-badge]");
    if (!badge || !workerUrl || !window.MOAuth) return;
    window.MOAuth.fetch(`${workerUrl}/inbox/notifications`, { credentials: "omit" })
      .then((r) => r.ok ? r.json() : { notifications: [] })
      .then((data) => {
        const unread = (data.notifications || []).filter((n) => !n.read).length;
        badge.textContent = unread || "";
        badge.classList.toggle("has-count", unread > 0);
      })
      .catch(() => {});
  }

  refreshInboxBadge();
})();
