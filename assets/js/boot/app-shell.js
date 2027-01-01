/*
 * Mobile app shell: hides the tab bar where a page has its own bottom
 * controls, marks the current tab, runs the Add to Home Screen strip
 * (partials/app-tabbar.hbs, partials/app-install.hbs) and reports how the
 * app is used: anonymous Plausible events for counts, member events
 * through mo-kit for who.
 *
 * The page decisions are made here, before the strip and tab bar are
 * parsed, so neither one appears late and shifts the page.
 */
(function () {
  const root = document.documentElement;
  const path = `${window.location.pathname.toLowerCase().replace(/\/+$/, "")}/`;
  const under = (prefix) => path.indexOf(prefix) === 0;

  // Pages with their own bottom dock or a full-screen workspace. A path
  // covers itself and everything under it. /give/ (and /give/lifetime/) is
  // the gift ads' landing page: no tab bar, so the page is the only ask
  // (Ian, 2026-12-03).
  // The reader (read, readen, reader) keeps the tab bar, as the approved mockup shows it.
  // So does the Scripture reader: its commentary sheet starts shut on a phone (app-scripture.js) and covers the bar while it is open
  // (app-scripture.css). Its Verse Desk does not.
  const TFR_TOOLS = [
    "review", "search", "compare", "pins", "desk", "ask",
    "ask-workspace", "scripture/desk", "connections", "constellations", "web", "dictionary",
    "dtc", "commentary-decks", "fathers", "authors", "author",
  ];
  // The 2027 design shows the tab bar on Ask, the Verse Desk and Author, as
  // the mockups do (Ian, Dec 5). Only under html.flip-2027, which the theme
  // or the staff switch (assets/js/flip/boot.js) sets before this runs.
  const FLIP_TABBAR = ["ask", "ask-workspace", "scripture/desk", "author", "authors", "fathers"];
  const flip = root.classList.contains("flip-2027");
  const NO_TABBAR = ["/admin/", "/digest-gen/", "/welcome/", "/complete-membership/", "/give/"]
    .concat(TFR_TOOLS.filter((name) => !(flip && FLIP_TABBAR.includes(name))).map((name) => `/the-faith-received/${name}/`));
  // Checkout and sign-up pages carry their own ask; the strip would compete. The Scripture reader opens on the chapter's text, which the
  // strip pushed below the first screen.
  const NO_STRIP = ["/membership/", "/give/", "/year-end/", "/donate/", "/join/", "/manage/", "/success/", "/offer/", "/student/",
    "/the-faith-received/scripture/"];
  const DISMISS_KEY = "mo_app_install_dismissed";
  const DISMISS_DAYS = 30;
  const OPENED_KEY = "mo_app_opened";

  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const mode = standalone ? "Home Screen" : "Browser";

  function detectDevice() {
    const ua = window.navigator.userAgent;
    // Brave copies Safari's and Chrome's user agents; navigator.brave is how it says so.
    const brave = Boolean(window.navigator.brave);
    if (/SamsungBrowser/.test(ua)) return "samsung";
    if (/iPhone|iPod/.test(ua)) {
      if (brave) return "ios-brave";
      return /CriOS|FxiOS|EdgiOS/.test(ua) ? "ios-chrome" : "ios-safari";
    }
    // iPadOS reports a Mac user agent; touch points tell them apart.
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1)) return "ipad-safari";
    if (/Android/.test(ua) && /Chrome\//.test(ua)) return brave ? "android-brave" : "android-chrome";
    return null;
  }
  const device = detectDevice();

  function dismissedRecently() {
    try {
      const at = Number(window.localStorage.getItem(DISMISS_KEY));
      return at > 0 && Date.now() - at < DISMISS_DAYS * 864e5;
    } catch (e) {
      return false; // storage blocked: show the strip
    }
  }

  // Counts in Plausible (anonymous). The proxy script defines
  // window.plausible; when an ad blocker removed it there is nothing to report to.
  function track(name, props) {
    if (typeof window.plausible !== "function") return;
    window.plausible(name, {props: {mode, device: device || "other", ...props}});
  }
  // For the dashboard's Notifications section (app-push.js).
  window.MOApp = {device, standalone, track};

  const noTabbar = NO_TABBAR.some(under);
  if (noTabbar) root.classList.add("no-app-tabbar");
  if (standalone) root.classList.add("is-app");
  // An essay reached from a link came to be read: the strip waits for the
  // homepage, the liturgy, the library or the dashboard.
  const onEssay = document.body.classList.contains("post-template");
  if (device && !standalone && !noTabbar && !onEssay && !NO_STRIP.some(under) && !dismissedRecently()) {
    root.classList.add("show-app-install");
  }

  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    document.querySelectorAll("[data-app-install-native]").forEach((button) => { button.hidden = false; });
  });
  window.addEventListener("appinstalled", () => {
    root.classList.remove("show-app-install");
    track("App Installed");
    if (window.__kitEmit) window.__kitEmit("app_installed", {device});
  });

  function markTab() {
    const tabs = Array.prototype.slice.call(document.querySelectorAll("[data-app-tab]"));
    tabs.forEach((tab) => tab.removeAttribute("aria-current"));
    let current = window.location.hash === "#listen"
      ? document.querySelector("[data-app-tab-listen]")
      : tabs.find((tab) => tab.getAttribute("data-app-tab").split(" ").some(under));
    if (!current && (path === "/" || document.body.matches(".home-template, .post-template, .tag-template, .author-template"))) {
      current = document.querySelector("[data-app-tab-home]");
    }
    if (current) current.setAttribute("aria-current", "page");
  }

  function setupTabs() {
    markTab();
    window.addEventListener("hashchange", markTab);
    document.querySelectorAll("[data-app-tab]").forEach((tab) => {
      tab.addEventListener("click", () => track("App Tab", {tab: tab.textContent.trim()}));
    });
  }

  // Home Screen icon, Light or Dark, chosen in the sheet on iPhone and iPad
  // (partials/app-install.hbs). iOS saves the apple-touch-icon the page
  // offers when Add to Home Screen is tapped, so the link is swapped to the
  // choice, here on every page and again when the reader picks.
  const ICON_KEY = "mo-app-icon";
  const ICON_DEVICES = ["ios-safari", "ios-chrome", "ipad-safari"];
  function iconChoice() {
    try { return window.localStorage.getItem(ICON_KEY) === "dark" ? "dark" : "light"; } catch (e) { return "light"; }
  }
  function applyIcon(choice) {
    const link = document.querySelector('link[rel="apple-touch-icon"]');
    if (!link) return;
    const light = link.getAttribute("data-light") || link.getAttribute("href");
    const href = choice === "dark" ? light.replace("icon-180.png", "icon-180-dark.png") : light;
    if (link.getAttribute("href") !== href) {
      // A new element, not only a new href, so Safari reads the icon again.
      const fresh = link.cloneNode();
      fresh.setAttribute("data-light", light);
      fresh.setAttribute("href", href);
      link.replaceWith(fresh);
    }
    document.querySelectorAll("[data-app-icon-img]").forEach((img) => { img.src = href; });
  }
  function setupIconPick(sheet) {
    const pick = sheet.querySelector("[data-app-icon-pick]");
    if (!pick || ICON_DEVICES.indexOf(device) < 0) return;
    pick.hidden = false;
    const current = iconChoice();
    pick.querySelectorAll('input[name="app-icon"]').forEach((input) => {
      input.checked = input.value === current;
      input.addEventListener("change", () => {
        if (!input.checked) return;
        try { window.localStorage.setItem(ICON_KEY, input.value); } catch (e) { /* this page only */ }
        applyIcon(input.value);
        track("App Icon", {icon: input.value});
      });
    });
  }
  applyIcon(iconChoice());

  // The sheet opens from the strip and from the dashboard's Notifications
  // section, so it is set up for every known device, strip or not.
  function setupInstall() {
    const sheet = document.querySelector("[data-app-install-sheet]");
    if (!sheet || !device) return;

    let steps = null;
    sheet.querySelectorAll("[data-device]").forEach((el) => {
      const match = el.getAttribute("data-device") === device;
      el.hidden = !match;
      if (match) steps = el;
    });
    sheet.querySelector("[data-app-install-sub]").textContent = steps.getAttribute("data-sub");
    setupIconPick(sheet);

    document.querySelectorAll("[data-app-install-open]").forEach((open) => {
      open.addEventListener("click", () => {
        track("App Install Sheet");
        // <dialog> arrived in iOS 15.4; older phones get the steps inline instead.
        if (typeof sheet.showModal === "function") sheet.showModal();
        else sheet.setAttribute("open", "");
      });
    });
    const strip = document.querySelector("[data-app-install]");
    if (strip && root.classList.contains("show-app-install")) {
      strip.querySelector("[data-app-install-dismiss]").addEventListener("click", () => {
        root.classList.remove("show-app-install");
        track("App Install Not Now");
        try {
          window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch (e) {
          // storage blocked: the strip stays hidden for this page only
        }
      });
    }
    sheet.querySelector("[data-app-install-close]").addEventListener("click", () => sheet.close());
    // The dialog itself is the target for taps on its padding as well as on
    // the backdrop, so close only when the tap lands outside its box.
    sheet.addEventListener("click", (event) => {
      if (event.target !== sheet) return;
      const box = sheet.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (outside) sheet.close();
    });

    // One Install button per Chromium browser (Chrome, Brave); only the
    // reader's step list is visible.
    sheet.querySelectorAll("[data-app-install-native]").forEach((native) => {
      // Chrome may have offered the prompt before this button was parsed.
      native.hidden = !installPrompt;
      native.addEventListener("click", async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        installPrompt = null;
        native.hidden = true;
        if (choice.outcome === "accepted") sheet.close();
      });
    });
  }

  // One "opened" a day from the Home Screen: Plausible counts it for everyone,
  // mo-kit records it against a signed-in member.
  function reportOpen() {
    if (!standalone) return;
    // The reader's own day, not UTC's: an evening open in the Americas is still today.
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    try {
      if (window.localStorage.getItem(OPENED_KEY) === today) return;
      window.localStorage.setItem(OPENED_KEY, today);
    } catch (e) {
      // storage blocked: report this open; the day's dedup also runs in mo-kit
    }
    track("App Opened");
    if (window.__kitEmit) window.__kitEmit("app_opened", {device});
  }

  // A tapped push notification opens its own page (assets/sw.js leaves the
  // target in the "mo-push-open" cache and messages open windows). Checked
  // when a page loads and whenever it comes forward; a target older than two
  // minutes is stale and only cleared.
  const OPEN_CACHE = "mo-push-open";
  const OPEN_KEY = "/__mo-push-open";
  let leaving = false;
  function go(raw) {
    let u = null;
    try { u = new URL(raw, window.location.origin); } catch (e) { return; }
    if (u.origin !== window.location.origin) return;
    if (u.pathname + u.search === window.location.pathname + window.location.search) return;
    leaving = true;
    // Same origin checked above, and only the path is used, so no scheme or
    // host can come through. MOSafeRedirect is for Stripe hosts only.
    // eslint-disable-next-line no-restricted-syntax
    window.location.replace(u.pathname + u.search + u.hash);
  }
  function followPushTap() {
    if (!("caches" in window)) return Promise.resolve();
    return window.caches.has(OPEN_CACHE)
      .then((has) => has && window.caches.open(OPEN_CACHE).then((c) => c.match(OPEN_KEY).then((r) => {
        if (!r) return null;
        return c.delete(OPEN_KEY).then(() => r.json());
      })))
      .then((d) => { if (d && typeof d.url === "string" && Date.now() - Number(d.at) < 120000) go(d.url); })
      .catch((err) => { console.error("push open", err); });
  }
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.type === "mo-push-open") followPushTap();
    });
    navigator.serviceWorker.startMessages();
  }
  followPushTap();

  // The Home Screen app picks up the morning's essays (Ian, Dec 1). A phone
  // resumes the app on the page it left, with no pull-to-refresh, and a web
  // app cannot run on a timer while closed. So when the app comes forward
  // and the page was loaded before the latest 6 AM (the phone's own clock),
  // it reloads, unless audio is playing, someone is typing, or a dialog or
  // sheet is open.
  const loadedAt = Date.now();
  function lastSixAm(now) {
    const d = new Date(now);
    d.setHours(6, 0, 0, 0);
    if (d.getTime() > now) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  function busy() {
    const media = document.querySelectorAll("audio, video");
    for (let i = 0; i < media.length; i++) if (!media[i].paused) return true;
    const a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
    return !!document.querySelector("dialog[open], [aria-modal='true']:not([hidden])");
  }
  function morningRefresh() {
    // A tapped notification is already taking the reader to its page.
    if (leaving || !standalone || document.hidden) return;
    if (loadedAt >= lastSixAm(Date.now()) || busy()) return;
    window.location.reload();
  }
  // The tapped notification's page is checked first, so a reload cannot
  // swallow the target between reading it from the cache and opening it.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) followPushTap().then(morningRefresh);
  });
  // iOS can bring the app back from its page cache without a visibility change.
  window.addEventListener("pageshow", (e) => { if (e.persisted) morningRefresh(); });

  // A phone keeps the push worker at the version it registered, and only the
  // Dashboard (app-push.js) registers it again. So any page re-registers it
  // at this deploy's version, keeping its api and device settings, when the
  // registered copy is older. Nothing happens without a registration.
  function refreshPushWorker() {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return;
    const meta = document.querySelector('meta[name="mo-asset-version"]');
    let v = "";
    try { v = new URL(meta.getAttribute("content"), window.location.href).searchParams.get("v") || ""; } catch (e) { return; }
    if (!v) return;
    navigator.serviceWorker.getRegistration("/assets/").then((reg) => {
      const w = reg && (reg.active || reg.waiting || reg.installing);
      if (!w) return null;
      const u = new URL(w.scriptURL);
      if (u.origin !== window.location.origin || u.pathname !== "/assets/sw.js" || u.searchParams.get("v") === v) return null;
      u.searchParams.set("v", v);
      return navigator.serviceWorker.register(u.href, {scope: "/assets/"});
    }).catch((err) => { console.error("push worker refresh", err); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyIcon(iconChoice());
    refreshPushWorker();
    setupTabs();
    setupInstall();
    reportOpen();
  });
})();
