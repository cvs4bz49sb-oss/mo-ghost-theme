/*
 * Push notifications on /dashboard/ for any signed-in reader, phones and
 * tablets: the Notifications section (partials/app-push.hbs) and the ask
 * (partials/app-push-ask.hbs), from the approved mockup's notifBlock() and
 * softAsk(). The service worker is assets/sw.js; the server is the mo-push
 * worker, reached through MOAuth.fetch so the member's token stays inside
 * admin-auth.js.
 *
 * iPhone and iPad offer push only to the Home Screen app, so their browser
 * tabs get a pointer to the install sheet. Browsers that have PushManager
 * (Android, desktop Chrome) can also turn it on in the tab.
 */
(function () {
  "use strict";

  const section = document.querySelector("[data-app-push]");
  const ask = document.querySelector("[data-app-push-ask]");
  if (!section || !ask || !window.MOApp) return;

  const API = section.getAttribute("data-push-api");
  const SCOPE = "/assets/";
  const ASK_DISMISSED = "mo_push_ask_dismissed";
  const PREFS_KEY = "mo_push_prefs";
  const SERVER_DEVICES = ["ios-safari", "ipad-safari", "android-chrome", "android-brave", "samsung"];

  const app = window.MOApp;
  const ios = /^(ios|ipad)-/.test(app.device || "");
  const device = SERVER_DEVICES.indexOf(app.device) >= 0 ? app.device : "other";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  const toggles = section.querySelector("[data-app-push-toggles]");
  const onHome = toggles.parentNode;
  const time = toggles.querySelector("[data-app-push-time]");
  const turnOn = ask.querySelector("[data-app-push-on]");
  const sectionError = section.querySelector("[data-app-push-error]");
  const askError = ask.querySelector("[data-app-push-ask-error]");

  const offState = app.standalone ? "off" : "browser";

  section.querySelectorAll("[data-app-push-os]").forEach((el) => {
    el.hidden = (el.getAttribute("data-app-push-os") === "ios") !== ios;
  });
  section.querySelector("[data-app-install-open]").hidden = !app.device;

  let prefs = readPrefs();
  let subscription = null;

  function readPrefs() {
    const defaults = {essays: true, liturgy: true, liturgy_time: "07:00", podcasts: true, announcements: true}; // every kind on to start (Ian, Dec 1)
    try {
      const stored = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
      // On for a device's first subscribe; prefs saved before the toggle existed keep it off.
      return stored ? {...defaults, announcements: false, ...stored} : defaults;
    } catch (err) {
      console.warn("mo_push_prefs unreadable", err && err.message);
      return defaults;
    }
  }

  function storeLocal(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (err) {
      console.warn(`${key} not saved`, err && err.message);
    }
  }

  function renderPrefs() {
    toggles.querySelectorAll("[data-app-push-pref]").forEach((sw) => {
      sw.setAttribute("aria-checked", String(Boolean(prefs[sw.getAttribute("data-app-push-pref")])));
    });
    time.value = prefs.liturgy_time;
    time.disabled = !prefs.liturgy;
    turnOn.disabled = !(prefs.essays || prefs.liturgy || prefs.podcasts || prefs.announcements);
  }

  // One state at a time. "browser" and "off" can carry the Turn on button.
  function show(state, canTurnOn) {
    section.querySelectorAll("[data-app-push-state]").forEach((el) => {
      el.hidden = el.getAttribute("data-app-push-state") !== state;
    });
    section.querySelector("[data-app-push-turn-on]").hidden = !canTurnOn;
    section.hidden = false;
  }

  function showError(el, text) {
    el.textContent = text;
    el.hidden = !text;
  }

  function failure(err, action) {
    console.error(`push: could not ${action}`, err && (err.message || err));
    if (err && err.status === 401) return "We could not confirm you are signed in. Reload the page, then try again.";
    if (err && err.name === "NotAllowedError") return "This device did not allow notifications. Try again from the Home Screen app.";
    return (window.MONet && window.MONet.describeShort(err, "notifications")) ||
      `Could not ${action}. Try again in a minute.`;
  }

  function openAsk() {
    showError(askError, "");
    ask.querySelector("[data-app-push-ask-slot]").appendChild(toggles);
    renderPrefs();
    ask.hidden = false;
    window.scrollTo(0, 0);
  }

  function closeAsk() {
    onHome.insertBefore(toggles, onHome.firstChild);
    ask.hidden = true;
  }

  async function call(method, path, body) {
    const res = await window.MOAuth.fetch(`${API}${path}`, {
      method,
      headers: body ? {"Content-Type": "application/json"} : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const err = new Error(`mo-push ${method} ${path.split("?")[0]} ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  function save() {
    prefs.tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return call("PUT", "/v1/subscription", {subscription: subscription.toJSON(), prefs, device}).then(() => {
      storeLocal(PREFS_KEY, JSON.stringify(prefs));
    });
  }

  function register() {
    const url = new URL(section.getAttribute("data-push-sw"), window.location.href);
    url.searchParams.set("api", API);
    url.searchParams.set("device", device);
    return navigator.serviceWorker.register(url.href, {scope: SCOPE});
  }

  // pushManager.subscribe needs an active worker, and navigator.serviceWorker
  // .ready never settles here: the worker's /assets/ scope controls no page.
  function activated(reg) {
    const worker = reg.installing || reg.waiting;
    if (reg.active || !worker) return Promise.resolve(reg);
    return new Promise((resolve, reject) => {
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated") resolve(reg);
        if (worker.state === "redundant") reject(new Error("service worker did not install"));
      });
    });
  }

  function base64UrlBytes(text) {
    const b64 = (text + "=".repeat((4 - (text.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  }

  async function enable() {
    showError(askError, "");
    turnOn.disabled = true;
    // Called first, inside the tap: iOS refuses a prompt that follows an await.
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      closeAsk();
      show(permission === "denied" ? "denied" : offState, permission !== "denied");
      return;
    }
    try {
      const reg = await activated(await register());
      const keyRes = await fetch(`${API}/v1/key`);
      if (!keyRes.ok) throw new Error(`mo-push GET /v1/key ${keyRes.status}`);
      const {publicKey} = await keyRes.json();
      subscription = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: base64UrlBytes(publicKey)});
      await save();
    } catch (err) {
      showError(askError, failure(err, "turn on notifications"));
      if (subscription) await subscription.unsubscribe();
      subscription = null;
      renderPrefs();
      return;
    }
    closeAsk();
    show("on");
    app.track("Push Enabled");
    if (window.__kitEmit) window.__kitEmit("push_enabled", {device});
    call("POST", "/v1/test", {endpoint: subscription.endpoint})
      .catch((err) => console.error("push: test notification failed", err && err.message));
  }

  async function disable() {
    const {endpoint} = subscription;
    await subscription.unsubscribe();
    subscription = null;
    show(offState, true);
    showError(sectionError, "");
    app.track("Push Disabled");
    if (window.__kitEmit) window.__kitEmit("push_disabled", {device});
    // The device no longer receives anything; the worker also drops endpoints
    // the push service reports gone.
    call("DELETE", "/v1/subscription", {endpoint})
      .catch((err) => console.error("push: delete on the server failed", err && err.message));
  }

  let saveTimer = 0;
  function prefsChanged() {
    renderPrefs();
    if (!subscription) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      save()
        .then(() => showError(sectionError, ""))
        .catch((err) => showError(sectionError, failure(err, "save that change")));
    }, 600);
  }

  // The server's prefs for this device. A 404 means it lost or never got this
  // subscription (pushsubscriptionchange without a session), so send it again.
  async function sync() {
    try {
      const res = await call("GET", `/v1/subscription?endpoint=${encodeURIComponent(subscription.endpoint)}`);
      // Off unless the server has it on: a server without the field never sends announcements.
      prefs = {...prefs, ...res.prefs, announcements: res.prefs.announcements === true};
      storeLocal(PREFS_KEY, JSON.stringify(prefs));
    } catch (err) {
      if (err.status === 404) return save();
      throw err;
    }
    return null;
  }

  toggles.addEventListener("click", (event) => {
    const sw = event.target.closest("[data-app-push-pref]");
    if (!sw) return;
    const key = sw.getAttribute("data-app-push-pref");
    prefs[key] = !prefs[key];
    prefsChanged();
  });
  time.addEventListener("change", () => {
    if (!time.value) return;
    prefs.liturgy_time = time.value;
    prefsChanged();
  });
  turnOn.addEventListener("click", enable);
  ask.querySelector("[data-app-push-later]").addEventListener("click", () => {
    storeLocal(ASK_DISMISSED, "1");
    closeAsk();
  });
  section.querySelector("[data-app-push-ask-open]").addEventListener("click", openAsk);
  section.querySelector("[data-app-push-off]").addEventListener("click", () => {
    disable().catch((err) => showError(sectionError, failure(err, "turn off notifications")));
  });

  async function start() {
    renderPrefs();
    if (!app.standalone && (ios || !supported)) {
      show("browser");
      return;
    }
    if (!supported) {
      show("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      show("denied");
      return;
    }
    const reg = await navigator.serviceWorker.getRegistration(SCOPE);
    subscription = reg && Notification.permission === "granted" ? await reg.pushManager.getSubscription() : null;
    if (subscription) {
      show("on");
      await register();
      await sync();
      renderPrefs();
      return;
    }
    show(offState, true);
    if (!app.standalone || Notification.permission !== "default") return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(ASK_DISMISSED) === "1";
    } catch (err) {
      console.warn("mo_push_ask_dismissed unreadable", err && err.message);
    }
    if (!dismissed) openAsk();
  }

  start().catch((err) => {
    section.hidden = false;
    showError(sectionError, failure(err, "load your notification settings"));
  });
})();
