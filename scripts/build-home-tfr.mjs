#!/usr/bin/env node
/* The works total for the homepage's Faith Received band (2027 design, FLIP-PREP §3.1).

   The TFR home prints the whole catalogue as its headline ([data-landing-total], assets/js/page/faith-landing-counts.js):
   every entry of the seven catalogues pg, pld, po, tfr, eebo, confessions and mo, as MOFaithCatalogue.load returns them.
   Counting that in the browser means downloading all seven catalogues, which the homepage must never do, so this runs
   the same catalogue code in a vm (as scripts/build-century-counts.mjs does) and writes the figure to a small file the
   homepage reads: assets/data/flip/home-tfr.json { generated, source, total }.

   Run:  node scripts/build-home-tfr.mjs          (fetches the catalogues from mo-tfr-library)
         node scripts/build-home-tfr.mjs --check  (exit 1 if the file on disk differs, ignoring `generated`) */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/data/flip/home-tfr.json');
const ORIGIN = 'https://mereorthodoxy.com';
const IDS = ['pg', 'pld', 'po', 'tfr', 'eebo', 'confessions', 'mo'];
const SCRIPTS = ['assets/js/lib/faith-catalogue.js', 'assets/js/faith-denominations.js', 'assets/js/faith-corpora.js', 'assets/js/faith-century.js'];

// A theme asset is read from disk; anything else goes to the network, with the site's origin (the library checks it).
async function sandboxFetch(input, init) {
  const raw = typeof input === 'string' ? input : input.url;
  const url = new URL(raw, ORIGIN);
  if (url.origin === ORIGIN && url.pathname.startsWith('/assets/')) {
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!existsSync(file)) return new Response('not found', { status: 404 });
    return new Response(await readFile(file), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return fetch(url, init);
}

const noop = () => {};
const documentStub = {
  readyState: 'complete', querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  addEventListener: noop, removeEventListener: noop, createElement: () => ({ style: {}, setAttribute: noop, appendChild: noop }),
  documentElement: { classList: { add: noop, remove: noop, contains: () => false }, dataset: {} },
  head: { appendChild: noop }, body: { appendChild: noop },
};
const sandbox = {
  console, URL, URLSearchParams, Response, Headers, Promise, setTimeout, clearTimeout,
  document: documentStub,
  location: new URL(`${ORIGIN}/the-faith-received/`),
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  addEventListener: noop, removeEventListener: noop,
  moAssetUrl: (u) => u,
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.fetch = sandboxFetch;
vm.createContext(sandbox);
for (const rel of SCRIPTS) vm.runInContext(await readFile(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });

const { MOFaithCatalogue: cat, MOCentury } = sandbox;
await MOCentury.ready();
await cat.ready;
const sets = await Promise.all(IDS.map((id) => cat.load(id).catch(() => [])));
const empty = IDS.filter((id, i) => !sets[i].length);
// faith-landing-counts.js keeps its template figure when any catalogue fails; so does this.
if (empty.length) throw new Error(`No works from ${empty.join(', ')}: the catalogues did not answer.`);
const total = sets.reduce((n, works) => n + works.length, 0);
const data = { generated: new Date().toISOString().slice(0, 10), source: `Every entry of ${IDS.join(', ')} (the TFR home headline)`, total };

if (process.argv.includes('--check')) {
  const old = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : {};
  if (old.total !== data.total || old.source !== data.source) { console.error(`home-tfr.json is out of date (${old.total} on disk, ${total} now): run node scripts/build-home-tfr.mjs`); process.exit(1); }
  console.log('home-tfr.json is current');
} else {
  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`home-tfr.json: ${total.toLocaleString()} works`);
}
