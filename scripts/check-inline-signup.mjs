import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/js/inline-signup.js", import.meta.url), "utf8");
const tick = () => new Promise((resolve) => setImmediate(resolve));

// Run the real delegated handlers. Network calls are recorded and answered
// locally; these checks cannot send email or create an account.
function form({ redirect, failIntegrity = false, failPost = false } = {}) {
  const listeners = {};
  const requests = [];
  const attrs = { "data-account-signup": "", "data-source": "tfr-beta" };
  if (redirect) attrs["data-signup-redirect"] = redirect;
  const status = { textContent: "", classList: { toggle() {} } };
  const email = { value: "reader@example.test", checkValidity: () => true, matches: () => true };
  const fields = {
    "[data-signup-email]": email,
    "[data-signup-first]": { value: "Test" },
    "[data-signup-last]": { value: "Reader" },
    "[data-signup-status]": status,
  };
  const root = {
    getAttribute: (key) => attrs[key] ?? null,
    hasAttribute: (key) => key in attrs,
    querySelector: (selector) => fields[selector] ?? null,
  };
  const button = { disabled: false, textContent: "Create free account", closest: () => root };
  fields["[data-signup-submit]"] = button;
  email.closest = () => root;
  const location = new URL("https://mereorthodoxy.com/the-faith-received/?token=secret&utm_campaign=tfr");
  let tokenNumber = 0;
  vm.runInNewContext(source, {
    window: { location },
    document: {
      referrer: "",
      addEventListener: (name, handler) => { listeners[name] = handler; },
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    fetch: (url, init) => {
      requests.push({ url, init });
      if (url.includes("integrity-token")) {
        tokenNumber += 1;
        return Promise.resolve({ ok: !failIntegrity, text: () => Promise.resolve(`token-${tokenNumber}`) });
      }
      if (failPost) {
        return Promise.resolve({ ok: false, json: () => Promise.resolve({ errors: [{ message: "Please try later." }] }) });
      }
      // Hold the POST open so a duplicate submission would be observable.
      return new Promise(() => {});
    },
    URL, URLSearchParams, Promise, WeakMap, setTimeout, console,
  });
  return {
    requests, button, status, email, fields,
    click: () => listeners.click({ target: { closest: () => button }, preventDefault() {} }),
    enter: () => listeners.keydown({ key: "Enter", target: email, preventDefault() {} }),
  };
}

const posts = (fixture) => fixture.requests.filter((request) => request.init?.method === "POST");

test("click and Enter share one in-flight signup", async () => {
  const fixture = form();
  fixture.click();
  fixture.enter();
  fixture.click();
  await tick();
  fixture.enter();
  assert.equal(fixture.requests.length, 2);
  assert.equal(posts(fixture).length, 1);
  assert.equal(fixture.button.disabled, true);
  const body = JSON.parse(posts(fixture)[0].init.body);
  assert.equal(body.emailType, "signup");
  assert.ok(body.labels.includes("source:tfr-beta"));
});

test("tool return preserves its location and removes credentials", async () => {
  const fixture = form({ redirect: "/the-faith-received/research/?token=secret&key=private&utm_campaign=x#compare" });
  fixture.click();
  await tick();
  const body = JSON.parse(posts(fixture)[0].init.body);
  assert.equal(body.redirect, "https://mereorthodoxy.com/the-faith-received/research/?utm_campaign=x#compare");
  assert.equal(body.urlHistory[0].path, "/the-faith-received/?utm_campaign=tfr");
  assert.equal(posts(fixture)[0].init.credentials, "same-origin");
});

for (const redirect of ["https://evil.example/tool", "//evil.example/tool", "javascript:alert(1)", "http://mereorthodoxy.com/tool"]) {
  test(`unsafe return falls back to the current page: ${redirect}`, async () => {
    const fixture = form({ redirect });
    fixture.click();
    await tick();
    assert.equal(JSON.parse(posts(fixture)[0].init.body).redirect,
      "https://mereorthodoxy.com/the-faith-received/?utm_campaign=tfr");
  });
}

test("integrity failure sends no magic-link request and permits retry", async () => {
  const fixture = form({ failIntegrity: true });
  fixture.click();
  await tick();
  assert.equal(posts(fixture).length, 0);
  assert.equal(fixture.button.disabled, false);
  assert.ok(fixture.status.textContent);
  fixture.click();
  await tick();
  assert.equal(fixture.requests.length, 2);
  assert.equal(posts(fixture).length, 0);
});

test("server refusal restores the form and retry obtains a fresh token", async () => {
  const fixture = form({ failPost: true });
  fixture.click();
  await tick();
  assert.equal(fixture.button.disabled, false);
  assert.ok(fixture.status.textContent);
  fixture.enter();
  await tick();
  const bodies = posts(fixture).map((request) => JSON.parse(request.init.body));
  assert.equal(bodies.length, 2);
  assert.notEqual(bodies[0].integrityToken, bodies[1].integrityToken);
  assert.equal(fixture.button.disabled, false);
});

test("invalid email and missing account names never reach the network", () => {
  const fixture = form();
  fixture.email.checkValidity = () => false;
  fixture.click();
  assert.equal(fixture.requests.length, 0);
  fixture.email.checkValidity = () => true;
  fixture.email.value = "not-an-email";
  fixture.click();
  assert.equal(fixture.requests.length, 0);
  fixture.email.value = "reader@example.test";
  fixture.fields["[data-signup-first]"].value = "";
  fixture.click();
  assert.equal(fixture.requests.length, 0);
});

// ---------------------------------------------------------------------
// Existing subscribers: the newsletter opt-in carried on the sign-in link
// ---------------------------------------------------------------------

function storage() {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
    data,
  };
}

test("a newsletter form marks its sign-in link and remembers the nonce here", async () => {
  const listeners = {};
  const requests = [];
  const attrs = { "data-newsletter": "daily-liturgy", "data-source": "nav-daily-liturgy", "data-signup-redirect": "/daily-liturgy/read/" };
  const email = { value: "reader@example.test", checkValidity: () => true, matches: () => true };
  const fields = {
    "[data-signup-email]": email,
    "[data-signup-first]": { value: "Test" },
    "[data-signup-last]": { value: "Reader" },
    "[data-signup-status]": { textContent: "", classList: { toggle() {} } },
  };
  const root = { getAttribute: (k) => attrs[k] ?? null, hasAttribute: (k) => k in attrs, querySelector: (s) => fields[s] ?? null };
  const button = { disabled: false, textContent: "Sign up free", closest: () => root };
  const localStorage = storage();
  vm.runInNewContext(source, {
    window: { location: new URL("https://mereorthodoxy.com/some-essay/"), localStorage, crypto: globalThis.crypto },
    document: { referrer: "", addEventListener: (n, h) => { listeners[n] = h; }, querySelector: () => null, querySelectorAll: () => [] },
    fetch: (url, init) => {
      requests.push({ url, init });
      if (url.includes("integrity-token")) return Promise.resolve({ ok: true, text: () => Promise.resolve("t") });
      return new Promise(() => {});
    },
    URL, URLSearchParams, Promise, WeakMap, setTimeout, console, Uint8Array,
  });
  listeners.click({ target: { closest: () => button }, preventDefault() {} });
  await tick();
  const body = JSON.parse(requests.find((r) => r.init?.method === "POST").init.body);
  const redirect = new URL(body.redirect);
  assert.equal(redirect.pathname, "/daily-liturgy/read/");
  const [newsletter, nonce] = redirect.searchParams.get("mo_optin").split(".");
  assert.equal(newsletter, "daily-liturgy");
  assert.ok(nonce.length >= 12);
  assert.equal(JSON.parse(localStorage.data["mo-optin"]).nonce, nonce);
  assert.ok(body.labels.includes("source:nav-daily-liturgy"));
});

function landing({ href, signedIn = true, stored = null, preferences = { liturgy: false, digest: true }, failPost = false, MODigest }) {
  const calls = [];
  const appended = [];
  let replaced = null;
  const localStorage = storage();
  if (stored) localStorage.setItem("mo-optin", JSON.stringify(stored));
  const bodyAttrs = { "data-kit-worker-url": "https://mo-kit.example.test/" };
  if (signedIn) bodyAttrs["data-member-email"] = "reader@example.test";
  const el = () => {
    const node = { children: [], className: "", textContent: "", attrs: {}, listeners: {},
      setAttribute(k, v) { this.attrs[k] = v; },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(n, h) { this.listeners[n] = h; },
      remove() { node.removed = true; },
      querySelector(sel) { return sel === "p" ? this.children.find((c) => c.tag === "p") : null; } };
    return node;
  };
  const document = {
    readyState: "complete",
    referrer: "",
    body: { getAttribute: (k) => bodyAttrs[k] ?? null, appendChild: (n) => { appended.push(n); return n; } },
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => Object.assign(el(), { tag }),
    createTextNode: (t) => ({ tag: "#text", textContent: t }),
  };
  const MOAuth = {
    fetch: (url, init) => {
      calls.push({ url, init });
      if (init?.method === "POST") return Promise.resolve({ ok: !failPost, json: () => Promise.resolve({}) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ preferences }) });
    },
  };
  const location = new URL(href);
  vm.runInNewContext(source, {
    window: { location, localStorage, MOAuth, MODigest, history: { state: null, replaceState: (_s, _t, u) => { replaced = u; } } },
    document,
    fetch: () => { throw new Error("no plain fetch on landing"); },
    URL, URLSearchParams, Promise, WeakMap, setTimeout, console,
  });
  return { calls, appended, localStorage, get replaced() { return replaced; } };
}

const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };

test("the same browser turns the newsletter on and clears the marker", async () => {
  const page = landing({
    href: "https://mereorthodoxy.com/daily-liturgy/read/?mo_optin=daily-liturgy.abc123def456&action=signin&success=true",
    stored: { newsletter: "daily-liturgy", nonce: "abc123def456", at: Date.now() },
  });
  await settle();
  assert.equal(page.replaced, "/daily-liturgy/read/?action=signin&success=true");
  assert.equal(page.calls.length, 2);
  assert.equal(page.calls[0].url, "https://mo-kit.example.test/preferences");
  assert.equal(page.calls[1].init.method, "POST");
  assert.deepEqual(JSON.parse(page.calls[1].init.body), { liturgy: true });
  assert.equal(page.localStorage.getItem("mo-optin"), null);
  assert.match(page.appended[0].children[0].textContent, /signed up/);
});

test("another device or a crafted link asks first and writes nothing", async () => {
  const page = landing({ href: "https://mereorthodoxy.com/?mo_optin=daily-liturgy.someoneelse" });
  await settle();
  assert.equal(page.calls.filter((c) => c.init?.method === "POST").length, 0);
  const bar = page.appended[0];
  assert.match(bar.children[0].textContent, /Daily Liturgy/);
  const yes = bar.children.find((c) => c.textContent === "Yes");
  yes.listeners.click();
  await settle();
  assert.deepEqual(JSON.parse(page.calls.find((c) => c.init?.method === "POST").init.body), { liturgy: true });
});

test("a newsletter that is already on is left alone", async () => {
  const page = landing({
    href: "https://mereorthodoxy.com/?mo_optin=weekly-digest.abc123def456",
    stored: { newsletter: "weekly-digest", nonce: "abc123def456", at: Date.now() },
  });
  await settle();
  assert.equal(page.calls.length, 1);
  assert.equal(page.appended.length, 0);
});

test("signed out, unknown newsletters and expired nonces never write", async () => {
  const out = landing({ href: "https://mereorthodoxy.com/?mo_optin=daily-liturgy.abc", signedIn: false });
  const odd = landing({ href: "https://mereorthodoxy.com/?mo_optin=mailbag.abc" });
  const old = landing({
    href: "https://mereorthodoxy.com/?mo_optin=daily-liturgy.abc123def456",
    stored: { newsletter: "daily-liturgy", nonce: "abc123def456", at: Date.now() - 10 * 24 * 60 * 60 * 1000 },
  });
  await settle();
  assert.equal(out.calls.length, 0);
  assert.equal(out.replaced, "/");
  assert.equal(odd.calls.length, 0);
  assert.equal(old.calls.filter((c) => c.init?.method === "POST").length, 0);
});

// ---------------------------------------------------------------------
// source:instagram: everyone who came from Instagram, whichever form they use
// ---------------------------------------------------------------------

async function sourcesAt(href, { referrer = "", form: name = "article", sessionStorage = storage() } = {}) {
  const listeners = {};
  let sent = null;
  const attrs = { "data-source": name };
  const fields = { "[data-signup-email]": { value: "reader@example.test", checkValidity: () => true } };
  const root = { getAttribute: (k) => attrs[k] ?? null, hasAttribute: (k) => k in attrs, querySelector: (s) => fields[s] ?? null };
  const button = { disabled: false, textContent: "Subscribe", closest: () => root };
  vm.runInNewContext(source, {
    window: { location: new URL(href), sessionStorage },
    document: { referrer, addEventListener: (n, h) => { listeners[n] = h; }, querySelector: () => null, querySelectorAll: () => [] },
    fetch: (url, init) => {
      if (init?.method !== "POST") return Promise.resolve({ ok: true, text: () => Promise.resolve("t") });
      sent = JSON.parse(init.body);
      return new Promise(() => {});
    },
    URL, URLSearchParams, Promise, WeakMap, setTimeout, console,
  });
  listeners.click({ target: { closest: () => button }, preventDefault() {} });
  await settle();
  return sent.labels.filter((l) => l.startsWith("source:"));
}

test("a visitor from Instagram keeps the source:instagram label on every form", async () => {
  const site = "https://mereorthodoxy.com";
  const both = ["source:article", "source:instagram"];
  assert.deepEqual(await sourcesAt(`${site}/instagram/`, { form: "instagram" }), ["source:instagram"]);
  assert.deepEqual(await sourcesAt(`${site}/essay/?utm_source=instagram`), both);
  assert.deepEqual(await sourcesAt(`${site}/essay/`, { referrer: "https://l.instagram.com/" }), both);
  const sessionStorage = storage();
  await sourcesAt(`${site}/instagram/`, { form: "instagram", sessionStorage });
  assert.deepEqual(await sourcesAt(`${site}/essay/`, { referrer: `${site}/instagram/`, sessionStorage }), both);
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(await sourcesAt(`${site}/essay/?utm_source=instagram`, { sessionStorage: blocked }), both);
});

test("nobody else gets the source:instagram label", async () => {
  const site = "https://mereorthodoxy.com";
  for (const [href, referrer] of [
    [`${site}/essay/`, ""], [`${site}/essay/?utm_source=facebook`, "https://www.facebook.com/"],
    [`${site}/essay/`, "https://notinstagram.com/"], [`${site}/instagram-and-the-church/`, ""],
  ]) assert.deepEqual(await sourcesAt(href, { referrer }), ["source:article"]);
});

// ---------------------------------------------------------------------
// The Mere O Digest toggle: daily or weekly, never both
// ---------------------------------------------------------------------

const digestSource = readFileSync(new URL("../assets/js/lib/mo-digest.js", import.meta.url), "utf8");
const BEFORE = Date.parse("2027-01-04T05:59:59Z"); // a second before midnight Central
const AFTER = Date.parse("2027-01-04T06:00:00Z");
const PENDING = "The daily starts January 4 and the weekly comes until then.";

function digestAt(now) {
  const window = {};
  vm.runInNewContext(digestSource, { window, Date: { UTC: Date.UTC, now: () => now } });
  return window.MODigest;
}

async function digestSignup(value, now, MODigest = digestAt(now)) {
  const listeners = {};
  let sent = null;
  const attrs = { "data-newsletter": "mere-o-daily", "data-source": "home" };
  const fields = {
    "[data-signup-email]": { value: "reader@example.test", checkValidity: () => true },
    "[data-signup-newsletter]:checked": { value },
  };
  const root = {
    getAttribute: (k) => attrs[k] ?? null,
    hasAttribute: (k) => k in attrs,
    querySelector: (s) => fields[s] ?? null,
  };
  let success = null;
  root.parentNode = { replaceChild: (node) => { success = node; } };
  const button = { disabled: false, textContent: "Subscribe", closest: () => root };
  vm.runInNewContext(source, {
    window: { location: new URL("https://mereorthodoxy.com/"), MODigest },
    document: {
      referrer: "", addEventListener: (n, h) => { listeners[n] = h; }, querySelector: () => null, querySelectorAll: () => [],
      createElement: () => ({ setAttribute() {}, focus() {}, innerHTML: "" }),
    },
    fetch: (url, init) => {
      if (init?.method === "POST") sent = JSON.parse(init.body);
      return Promise.resolve({ ok: true, text: () => Promise.resolve("t") });
    },
    URL, URLSearchParams, Promise, WeakMap, setTimeout, console,
  });
  listeners.click({ target: { closest: () => button }, preventDefault() {} });
  await settle();
  return {
    newsletters: sent.labels.filter((l) => l.startsWith("Newsletter:")),
    optin: new URL(sent.redirect).searchParams.get("mo_optin").split(".")[0],
    html: success.innerHTML,
  };
}

test("each choice sends its own label and the daily says when it starts", async () => {
  const daily = await digestSignup("mere-o-daily", BEFORE);
  assert.deepEqual(daily.newsletters, ["Newsletter:mere-o-daily"]);
  assert.equal(daily.optin, "mere-o-daily");
  assert.ok(daily.html.includes(PENDING));
  const weekly = await digestSignup("weekly-digest", BEFORE);
  assert.deepEqual(weekly.newsletters, ["Newsletter:weekly-digest"]);
  assert.equal(weekly.optin, "weekly-digest");
  assert.ok(!weekly.html.includes(PENDING));
  assert.ok(!(await digestSignup("mere-o-daily", AFTER)).html.includes(PENDING));
});

test("an existing subscriber's daily is turned on through preferences", async () => {
  const link = {
    href: "https://mereorthodoxy.com/?mo_optin=mere-o-daily.abc123def456",
    stored: { newsletter: "mere-o-daily", nonce: "abc123def456", at: Date.now() },
  };
  const before = landing({ ...link, preferences: { digest: true, daily: false }, MODigest: digestAt(BEFORE) });
  const after = landing({ ...link, preferences: { digest: true, daily: false }, MODigest: digestAt(AFTER) });
  await settle();
  assert.deepEqual(JSON.parse(before.calls[1].init.body), { daily: true, digest: false });
  assert.deepEqual(JSON.parse(after.calls[1].init.body), { daily: true, digest: false });
  assert.equal(before.appended[0].children[0].textContent, "You’re signed up. The daily starts January 4.");
  assert.equal(after.appended[0].children[0].textContent, "You’re signed up. The Mere O Digest arrives each weekday.");
});

test("a mo-kit that does not return daily yet is never written to", async () => {
  const page = landing({
    href: "https://mereorthodoxy.com/?mo_optin=mere-o-daily.abc123def456",
    stored: { newsletter: "mere-o-daily", nonce: "abc123def456", at: Date.now() },
    preferences: { digest: true }, MODigest: digestAt(BEFORE),
  });
  await settle();
  assert.equal(page.calls.length, 1);
  assert.equal(page.appended.length, 0);
});

test("choosing the weekly turns the daily off", async () => {
  const link = { href: "https://mereorthodoxy.com/?mo_optin=weekly-digest.abc123def456", MODigest: digestAt(BEFORE) };
  const stored = { newsletter: "weekly-digest", nonce: "abc123def456", at: Date.now() };
  const here = landing({ ...link, stored, preferences: { digest: true, daily: true } });
  const elsewhere = landing({ ...link, preferences: { digest: true, daily: true } });
  await settle();
  assert.equal(here.calls.length, 2);
  assert.deepEqual(JSON.parse(here.calls[1].init.body), { digest: true, daily: false });
  assert.equal(here.appended[0].children[0].textContent, "You’re signed up. The Mere O Digest arrives each week.");
  assert.equal(elsewhere.calls.length, 1);
  assert.equal(elsewhere.appended[0].children[0].textContent, "Get the Mere O Digest each week instead of each weekday?");
});

test("a reader on both who picks the daily keeps only the daily, once it has started", async () => {
  const link = {
    href: "https://mereorthodoxy.com/?mo_optin=mere-o-daily.abc123def456",
    stored: { newsletter: "mere-o-daily", nonce: "abc123def456", at: Date.now() },
  };
  const both = { digest: true, daily: true };
  const before = landing({ ...link, preferences: both, MODigest: digestAt(BEFORE) });
  const after = landing({ ...link, preferences: both, MODigest: digestAt(AFTER) });
  const settled = landing({ ...link, preferences: { digest: false, daily: true }, MODigest: digestAt(AFTER) });
  await settle();
  assert.equal(before.calls.length, 1, "a new daily signup keeps the weekly until the daily starts");
  assert.deepEqual(JSON.parse(after.calls[1].init.body), { daily: true, digest: false });
  assert.equal(settled.calls.length, 1);
});

test("an older cached boot script breaks neither the signup nor the gate", async () => {
  const daily = await digestSignup("mere-o-daily", BEFORE, null);
  assert.ok(daily.html.includes("We sent a link"));

  // post-gate.js on a ten-paragraph essay old enough to gate.
  const gate = (window, broken) => {
    const el = (tagName) => ({
      tagName, children: [], attrs: {}, html: "", classList: { add() {} },
      setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute(k) { return this.attrs[k] ?? null; },
      appendChild(c) { if (broken && c.className === "mos-form") throw new Error("broken"); this.children.push(c); c.parentNode = this; return c; },
      removeChild(c) { this.children.splice(this.children.indexOf(c), 1); },
      insertAdjacentHTML(_at, html) { this.html += html; },
    });
    const root = el("DIV");
    root.attrs = { "data-gate-days": "1", "data-gate-tier": "members", "data-published-at": "2020-01-01", "data-post-visibility": "public", "data-is-member": "false" };
    for (let i = 0; i < 10; i++) root.appendChild(el("P"));
    try {
      vm.runInNewContext(readFileSync(new URL("../assets/js/post-gate.js", import.meta.url), "utf8"), {
        window: { innerWidth: 1280, location: new URL("https://mereorthodoxy.com/essay/"), ...window },
        document: { documentElement: { classList: { contains: () => false } }, querySelector: () => root, createElement: (t) => el(t.toUpperCase()), createTextNode: () => el("#text"), addEventListener() {} },
        URL, URLSearchParams,
      });
    } catch (e) { if (!broken) throw e; }
    const card = root.children.find((c) => c.className === "mos");
    return { paragraphs: root.children.filter((c) => c.tagName === "P").length, form: card?.children[0].children.find((c) => c.className === "mos-form") };
  };
  const current = gate({ MODigest: digestAt(BEFORE) });
  assert.equal(current.paragraphs, 8);
  assert.match(current.form.html, /mos-toggle/);
  assert.equal(current.form.attrs["data-newsletter"], "mere-o-daily");
  const older = gate({});
  assert.equal(older.paragraphs, 8);
  assert.equal(older.form.html, "");
  // No toggle to choose with, so the form signs up for what it always did.
  assert.equal(older.form.attrs["data-newsletter"], "weekly-digest");
  assert.equal(gate({}, true).paragraphs, 10, "a card that cannot be built leaves the essay whole");
});

test("the toggle drawn by script matches partials/digest-toggle.hbs", () => {
  const partial = readFileSync(new URL("../partials/digest-toggle.hbs", import.meta.url), "utf8");
  const markup = partial.replace(/\{\{!--[\s\S]*?--\}\}/g, "").replaceAll("{{id}}", "x").trim();
  assert.equal(digestAt(BEFORE).toggleHtml("x").trim(), markup);
});

test("a failed write points to email preferences", async () => {
  const page = landing({
    href: "https://mereorthodoxy.com/?mo_optin=daily-liturgy.abc123def456",
    stored: { newsletter: "daily-liturgy", nonce: "abc123def456", at: Date.now() },
    failPost: true,
  });
  await settle();
  const p = page.appended.at(-1).children[0];
  assert.match(p.textContent, /couldn't sign you up/);
  assert.equal(p.children[0].attrs.href ?? p.children[0].href, "/email-preferences/");
});
