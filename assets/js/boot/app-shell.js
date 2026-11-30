/*
 * Mobile app shell: hides the tab bar where a page has its own bottom
 * controls, marks the current tab, and runs the Add to Home Screen strip
 * (partials/app-tabbar.hbs, partials/app-install.hbs).
 *
 * In the boot bundle for two reasons: the no-app-tabbar class has to land
 * before the tab bar paints at the foot of the page, and Chrome fires
 * beforeinstallprompt early, so the listener must already exist.
 */
(function () {
  const root = document.documentElement;
  const path = `${String(window.location.pathname || "/").toLowerCase().replace(/\/+$/, "")}/`;
  const under = (prefix) => path.indexOf(prefix) === 0;

  // Pages with their own bottom dock or a full-screen workspace. A path
  // covers itself and everything under it.
  const TFR_TOOLS = [
    "read", "readen", "review", "reader", "search", "compare", "pins", "desk", "ask",
    "ask-workspace", "scripture", "connections", "constellations", "web", "dictionary",
    "dtc", "commentary-decks", "fathers", "authors", "author",
  ];
  const NO_TABBAR = ["/admin/", "/digest-gen/", "/welcome/", "/complete-membership/"]
    .concat(TFR_TOOLS.map((name) => `/the-faith-received/${name}/`));
  // Checkout and sign-up pages carry their own ask; the strip would compete.
  const NO_STRIP = ["/membership/", "/give/", "/year-end/", "/donate/", "/join/", "/manage/", "/success/", "/offer/", "/student/"];
  const DISMISS_KEY = "mo_app_install_dismissed";

  const noTabbar = NO_TABBAR.some(under);
  if (noTabbar) root.classList.add("no-app-tabbar");
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) root.classList.add("is-app");

  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    document.querySelectorAll("[data-app-install-native]").forEach((button) => { button.hidden = false; });
  });

  function detectDevice() {
    const ua = window.navigator.userAgent;
    if (/SamsungBrowser/.test(ua)) return "samsung";
    if (/iPhone|iPod/.test(ua)) return /CriOS|FxiOS|EdgiOS/.test(ua) ? "ios-chrome" : "ios-safari";
    // iPadOS reports a Mac user agent; touch points tell them apart.
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1)) return "ipad-safari";
    if (/Android/.test(ua) && /Chrome\//.test(ua)) return "android-chrome";
    return null;
  }

  function readDismissed() {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch (e) {
      return false; // storage blocked: show the strip; "Not now" then only hides it for this page
    }
  }

  function markTab() {
    const tabs = Array.prototype.slice.call(document.querySelectorAll("[data-app-tab]"));
    let current = tabs.find((tab) => tab.getAttribute("data-app-tab").split(" ").some(under));
    if (!current && (path === "/" || document.body.matches(".home-template, .post-template, .tag-template, .author-template"))) {
      current = document.querySelector("[data-app-tab-home]");
    }
    if (current) current.setAttribute("aria-current", "page");
  }

  function setupInstall() {
    const strip = document.querySelector("[data-app-install]");
    const sheet = document.querySelector("[data-app-install-sheet]");
    const device = detectDevice();
    if (!strip || !sheet || !device || standalone || noTabbar || NO_STRIP.some(under) || readDismissed()) return;

    let steps = null;
    sheet.querySelectorAll("[data-device]").forEach((el) => {
      const match = el.getAttribute("data-device") === device;
      el.hidden = !match;
      if (match) steps = el;
    });
    sheet.querySelector("[data-app-install-sub]").textContent = steps.getAttribute("data-sub");
    strip.hidden = false;

    strip.querySelector("[data-app-install-open]").addEventListener("click", () => sheet.showModal());
    strip.querySelector("[data-app-install-dismiss]").addEventListener("click", () => {
      strip.hidden = true;
      try {
        window.localStorage.setItem(DISMISS_KEY, "1");
      } catch (e) {
        // storage blocked: the strip stays hidden for this page only
      }
    });
    sheet.querySelector("[data-app-install-close]").addEventListener("click", () => sheet.close());
    // A click on the dialog itself, not its contents, is a click on the backdrop.
    sheet.addEventListener("click", (event) => { if (event.target === sheet) sheet.close(); });

    const native = sheet.querySelector("[data-app-install-native]");
    native.addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      native.hidden = true;
      if (choice.outcome === "accepted") {
        sheet.close();
        strip.hidden = true;
      }
    });
    window.addEventListener("appinstalled", () => { strip.hidden = true; });
  }

  document.addEventListener("DOMContentLoaded", () => {
    markTab();
    setupInstall();
  });
})();
