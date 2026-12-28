#!/usr/bin/env node
/*
 * confirm-deploy: wait until the live site serves the theme a deploy just
 * uploaded, and fail if it never does.
 *
 *   node scripts/confirm-deploy.mjs --stamp <id>
 *   node scripts/confirm-deploy.mjs --stamp <id> --base https://... --seconds 600 --every 10
 *
 * Ghost takes about 70 seconds to unpack this theme and its front end often
 * stops waiting first, answering 503 to an upload that then lands. So the
 * upload's own answer can't say whether a deploy worked. Deploy Ghost Theme
 * writes a stamp unique to the run into assets/data/deploy.json before it
 * zips the theme; that stamp on the live site is the proof.
 *
 * Exit 0: the stamp is live. Exit 1: it never appeared. Exit 2: bad usage.
 */
const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const stamp = arg("--stamp", "");
const base = arg("--base", "https://mereorthodoxy.com").replace(/\/$/, "");
const seconds = Number(arg("--seconds", "600"));
const every = Number(arg("--every", "10"));
if (!stamp || !(seconds > 0) || !(every > 0)) {
  console.error("Usage: confirm-deploy.mjs --stamp <id> [--base url] [--seconds n] [--every n]");
  process.exit(2);
}

// Theme assets are cached for a year by address, and the site's cache counts
// ?v= as part of that address but ignored the ?look= this first used. So each
// look needs a v nobody has used before; without one it gets the cached copy
// from an earlier deploy (that failed two good deploys on 2026-12-28).
async function look(n) {
  const url = `${base}/assets/data/deploy.json?v=${encodeURIComponent(stamp)}-${Date.now()}-${n}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(20000),
      headers: { "user-agent": "mo-theme-deploy/1 (+https://mereorthodoxy.com)" },
    });
    const body = await res.text();
    if (!res.ok) return `HTTP ${res.status}`;
    try {
      const live = JSON.parse(body)?.stamp;
      return live === stamp ? true : `an earlier deploy (${live})`;
    } catch {
      return "a page that is not the stamp file";
    }
  } catch (e) {
    return `no answer (${e.message})`;
  }
}

const started = Date.now();
const elapsed = () => Math.round((Date.now() - started) / 1000);
let last = "";
for (let n = 1; ; n++) {
  const seen = await look(n);
  if (seen === true) {
    console.log(`${base} is serving this deploy (${stamp}), seen after ${elapsed()}s.`);
    process.exit(0);
  }
  if (seen !== last) console.log(`${elapsed()}s: not live yet. Found ${seen}.`);
  last = seen;
  if (elapsed() + every > seconds) break;
  await new Promise((r) => setTimeout(r, every * 1000));
}
console.error(`::error::This deploy is not live after ${elapsed()}s. ${base} last answered with ${last}. The "Deploy theme" step's log has Ghost's reply.`);
process.exit(1);
