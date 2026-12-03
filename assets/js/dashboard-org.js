/*
 * The organizational membership box on /dashboard/ (partials/dashboard-body.hbs,
 * [data-org-box]): one box per organization that has pushed something, with
 * its three most recent items and "N new" for what the member has not seen.
 *
 * Data and seen state come from window.MOOrgFeed (assets/js/org-feed.js,
 * loaded for members by the tab bar after this file, hence the wait for
 * DOMContentLoaded). Once a box's items have been on screen for a second it
 * records a view, which clears the tab bar dot now and the count on the next
 * visit; the count stays up for this visit so the member can see what was new.
 */
(function () {
  "use strict";

  const template = document.querySelector("[data-org-box]");
  if (!template) return;

  const SHOWN = 3;
  const DAY = 24 * 60 * 60 * 1000;

  function when(value) {
    const d = window.MOOrgFeed.parseTime(value);
    if (!d) return "";
    const days = Math.floor((Date.now() - d.getTime()) / DAY);
    if (days <= 0) return "Shared today";
    if (days === 1) return "Shared yesterday";
    if (days < 7) return `Shared ${days} days ago`;
    return `Shared ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  }

  const KINDS = { article: "Essay", podcast: "Podcast", tfr: "The Faith Received" };

  // Same links as /dashboard/institution/ (page/dashboard-institution.js).
  function itemUrl(item) {
    return item.content_type === "tfr"
      ? `/the-faith-received/read/?${new URLSearchParams({w: String(item.content_id || "").replace(/^tfr:/, ""), ...(item.locator ? { p: item.locator } : {})})}`
      : item.content_type === "podcast"
      ? `/podcasts/${item.show_slug || "mere-fidelity"}/#ep-${String(item.content_id || "").replace("podcast:", "")}`
      : `/${item.slug || ""}`;
  }

  function row(item, isNew) {
    const li = document.createElement("li");
    li.className = "dash-org-item";
    const a = document.createElement("a");
    a.className = "dash-org-link";
    window.MOSafeHref.set(a, itemUrl(item), "/dashboard/institution/");

    const plate = document.createElement("span");
    plate.className = "dash-org-plate";
    plate.setAttribute("aria-hidden", "true");
    if (item.feature_image && window.MOSafeHref.isSafe(item.feature_image)) {
      plate.style.backgroundImage = `url(${JSON.stringify(item.feature_image)})`;
    } else {
      plate.classList.add("dash-org-plate--empty");
      plate.textContent = "¶";
    }
    a.appendChild(plate);

    const kind = document.createElement("span");
    kind.className = "dash-org-kind";
    if (isNew) {
      const mark = document.createElement("span");
      mark.className = "dash-org-mark";
      mark.textContent = "New";
      kind.appendChild(mark);
    }
    kind.appendChild(document.createTextNode(KINDS[item.content_type] || "Essay"));
    const circle = item.discussion && item.discussion.circle;
    if (circle) {
      const name = document.createElement("span");
      name.className = "dash-org-circle";
      name.textContent = ` · ${circle.name}`;
      kind.appendChild(name);
    }
    a.appendChild(kind);

    const title = document.createElement("span");
    title.className = "dash-org-item-title";
    title.textContent = item.title || item.content_id || "";
    a.appendChild(title);

    // A work from The Faith Received names its author ahead of the date.
    const date = [item.byline, when(item.pushed_at)].filter(Boolean).join(" · ");
    if (date) {
      const meta = document.createElement("span");
      meta.className = "dash-org-when";
      meta.textContent = date;
      a.appendChild(meta);
    }
    li.appendChild(a);
    const talk = window.MOOrgFeed.discussionLink(item);
    if (talk) li.appendChild(talk);
    const note = window.MOOrgFeed.commentNote(item);
    if (note) li.appendChild(note);
    return li;
  }

  function fill(box, inst) {
    box.querySelectorAll("[data-org-name]").forEach((el) => { el.textContent = inst.name || "your organization"; });
    const items = (inst.curated || []).slice().sort((a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at)));
    const list = box.querySelector("[data-org-list]");
    list.textContent = "";
    items.slice(0, SHOWN).forEach((item, i) => list.appendChild(row(item, i < inst.unseenCount)));
    const badge = box.querySelector("[data-org-new]");
    badge.hidden = !inst.unseenCount;
    badge.textContent = inst.unseenCount ? `${inst.unseenCount} new` : "";
    box.hidden = false;
    watch(box, list, inst);
  }

  // A second with the rows at least half on screen counts as a view, logged
  // every visit (the worker keeps one row per half hour) for the MOOS
  // organization-use dashboard.
  function watch(box, list, inst) {
    if (!("IntersectionObserver" in window)) return;
    let timer = null;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        timer = timer || setTimeout(() => {
          io.disconnect();
          window.MOOrgFeed.markSeen(inst, "dashboard_box");
        }, 1000);
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: 0.5 });
    io.observe(list);
  }

  function start() {
    if (!window.MOOrgFeed || !window.MOSafeHref) return;
    window.MOOrgFeed.load()
      .then((institutions) => {
        let last = template;
        institutions.forEach((inst, i) => {
          const box = i === 0 ? template : template.cloneNode(true);
          if (i > 0) last.after(box);
          last = box;
          fill(box, inst);
        });
      })
      .catch((err) => console.warn("organization box", err && err.message));
  }

  // Deferred scripts run before DOMContentLoaded, and org-feed.js comes later
  // in the page, so it is only there by now if this file ran late.
  if (window.MOOrgFeed) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
