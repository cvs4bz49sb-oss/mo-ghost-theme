/*
 * Push notifications for the dashboard's Notifications section
 * (assets/js/app-push.js). No fetch handler and no cache: the site's network
 * behaviour is unchanged. Ghost serves theme files only under /assets/, so
 * this worker's scope is /assets/ and it controls no page; push and
 * notification clicks do not need it to.
 *
 * app-push.js registers it with ?api=<mo-push base>&device=<device> so a
 * changed subscription can be re-sent without the page.
 */
const params = new URL(self.location.href).searchParams;
const API = params.get("api") || "";
const DEVICE = params.get("device") || "other";
const ICON = new URL("images/app/icon-192.png", self.location.href).href;
const OPEN_CACHE = "mo-push-open"; // read by boot/app-shell.js
const OPEN_KEY = "/__mo-push-open";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  let note = null;
  try {
    note = event.data ? event.data.json() : null;
  } catch (err) {
    console.error("push payload is not JSON", err && err.message);
  }
  const title = (note && note.title) || "Mere Orthodoxy";
  const nid = note && typeof note.nid === "string" ? note.nid : undefined;
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body: (note && note.body) || "",
      tag: (note && note.tag) || undefined,
      icon: (note && note.icon) || ICON,
      badge: (note && note.icon) || ICON,
      data: {url: (note && note.url) || "/", nid},
    }),
    report(nid, "delivered"),
  ]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const raw = data.url || "/";
  const target = new URL(raw, self.location.origin);
  // A payload may only open this site.
  const url = target.origin === self.location.origin ? target.href : `${self.location.origin}/`;
  // A tap must land on the notification's page (Ian, Dec 1). This worker
  // controls no page, so it cannot move an open window itself, and an
  // installed app on iOS comes to the front on whatever page it was on.
  // So the target is left in a cache entry every page checks when it opens
  // or comes forward (boot/app-shell.js), and open windows are told at once.
  const pending = caches.open(OPEN_CACHE)
    .then((c) => c.put(OPEN_KEY, new Response(JSON.stringify({url, at: Date.now()}))))
    .catch(() => {});
  event.waitUntil(Promise.all([
    pending.then(() => self.clients.matchAll({type: "window", includeUncontrolled: true})).then((windows) => {
      const same = windows.find((w) => w.url === url);
      if (same) {
        // The page clears the waiting target (boot/app-shell.js), so it cannot
        // pull the reader back here from the next page they open.
        same.postMessage({type: "mo-push-open", url});
        return same.focus();
      }
      if (!windows.length) return self.clients.openWindow(url);
      const w = windows.find((x) => x.focused) || windows[0];
      w.postMessage({type: "mo-push-open", url});
      return w.focus().catch(() => self.clients.openWindow(url));
    }),
    report(data.nid, "opened"),
  ]));
});

// Delivered and opened counts for a send that carries an nid. A failure here
// must never hold up or fail the notification, so it resolves either way.
function report(nid, kind) {
  if (typeof nid !== "string" || !trustedApi()) return Promise.resolve();
  return self.registration.pushManager.getSubscription()
    .then((sub) => sub && fetch(`${API}/v1/event`, {
      method: "POST",
      keepalive: true,
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({endpoint: sub.endpoint, nid, kind}),
    }))
    .then((res) => {
      if (res && !res.ok) console.warn(`push ${kind} event not recorded: mo-push ${res.status}`);
    })
    .catch((err) => console.warn(`push ${kind} event not recorded`, err && err.message));
}

// The member's JWT goes only to an https worker on Mere Orthodoxy's own
// workers.dev account, whatever the registration URL says.
function trustedApi() {
  try {
    const u = new URL(API);
    return u.protocol === "https:" && u.hostname.endsWith(".mo-podcast-feed.workers.dev");
  } catch {
    return false; // no api param: nothing to send to
  }
}

// The browser replaced the subscription. Re-send it with the prefs the server
// had for the old one; without the old one or a session there is nothing to
// copy, and the dashboard re-syncs on its next open.
self.addEventListener("pushsubscriptionchange", (event) => {
  const old = event.oldSubscription;
  if (!old || !trustedApi()) return;
  event.waitUntil((async () => {
    const session = await fetch("/members/api/session/", {credentials: "same-origin"});
    const token = session.ok ? (await session.text()).trim() : "";
    if (!token) return;
    const auth = {Authorization: `Bearer ${token}`};
    const res = await fetch(`${API}/v1/subscription?endpoint=${encodeURIComponent(old.endpoint)}`, {headers: auth});
    if (!res.ok) return;
    const {prefs} = await res.json();
    const sub = event.newSubscription || await self.registration.pushManager.subscribe(old.options);
    const put = await fetch(`${API}/v1/subscription`, {
      method: "PUT",
      headers: {...auth, "Content-Type": "application/json"},
      body: JSON.stringify({subscription: sub.toJSON(), prefs, device: DEVICE}),
    });
    if (!put.ok) throw new Error(`mo-push PUT ${put.status}`);
  })());
});
