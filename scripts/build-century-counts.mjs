#!/usr/bin/env node
/* The library by century, for the TFR home (2027 design, FLIP-PREP §1 row 6).

   Counts every work All Works lists, by the century All Works files it under, so "Browse the fourth century" on the
   home lands on the same number /all-works/?collection=all&century=4 shows. It runs the theme's own catalogue code in
   a vm, exactly as All Works loads it (faith-room.js with ?collection=all): the six catalogues pg, pld, po, tfr, eebo
   and mo through MOFaithCatalogue.load, Migne's apparatus dropped (MOFaithCatalogue.shelved), each work dated by
   MOCentury.of after the library's century overrides have loaded.

   Writes assets/data/faith-received/century-counts.json:
     { generated, source, total, undated, centuries: [{ c, works, authors, names: [[name, slug], ...] }] }
   names are the eight authors with the most works in that century, each named only under his own main century
   (anonymous, editorial and "Various authors" groups left out).

   Run:  node scripts/build-century-counts.mjs          (fetches the catalogues from mo-tfr-library)
         node scripts/build-century-counts.mjs --check  (exit 1 if the file on disk differs, ignoring `generated`) */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/data/faith-received/century-counts.json');
const ORIGIN = 'https://mereorthodoxy.com';
const ALL = ['pg', 'pld', 'po', 'tfr', 'eebo', 'mo'];
const SCRIPTS = ['assets/js/lib/faith-catalogue.js', 'assets/js/faith-denominations.js', 'assets/js/faith-corpora.js', 'assets/js/faith-century.js'];

// A theme asset is read from disk; anything else goes to the network.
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
  location: new URL(`${ORIGIN}/the-faith-received/all-works/?collection=all`),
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
const works = (await Promise.all(ALL.map((id) => cat.load(id).catch(() => [])))).flat().filter((w) => cat.shelved(w));
if (!works.length) throw new Error('No works loaded: the catalogues did not answer.');

const slug = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byCentury = new Map();
let undated = 0;
for (const w of works) {
  const c = MOCentury.of(w);
  if (!c) { undated += 1; continue; }
  if (!byCentury.has(c)) byCentury.set(c, { works: 0, authors: new Map() });
  const row = byCentury.get(c);
  row.works += 1;
  const name = String(w.author || '').trim();
  if (!name || cat.authorGroup(name).kind !== 'author') continue;
  // Migne's sets end with the 13th (PL) and 15th (PG) centuries; a later date there is an editor's preface or note,
  // dated by the editor. It still counts as a work, but the editor is not named as one of the century's authors.
  if ((w.corpus === 'pld' && c > 13) || (w.corpus === 'pg' && c > 15)) continue;
  const key = cat.authorKey(name);
  const a = row.authors.get(key) || { name, n: 0 };
  a.n += 1;
  row.authors.set(key, a);
}
// An author is named under the century most of his works are filed in, so a stray date (a modern edition, an
// editor's note) does not put a Reformer in the twentieth century. Editors and "Various authors" are not authors.
const NOT_NAMES = /^(editors?|various authors|anonymous|the |acts of )|\((ed|eds|hrsg)\.\)|;|^maurines$/i;
const home = new Map();
for (const [c, row] of byCentury) for (const [key, a] of row.authors) {
  const h = home.get(key);
  if (!h || a.n > h.n) home.set(key, { c, n: a.n });
}
const centuries = [...byCentury.keys()].sort((a, b) => a - b).map((c) => {
  const row = byCentury.get(c);
  const ranked = [...row.authors.entries()].filter(([key, a]) => home.get(key).c === c && !NOT_NAMES.test(a.name)).map(([, a]) => a).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return { c, works: row.works, authors: row.authors.size, names: ranked.slice(0, 8).map((a) => [a.name, slug(a.name)]) };
});
const data = { generated: new Date().toISOString().slice(0, 10), source: 'All Works catalogue: pg, pld, po, tfr, eebo, mo; shelved; MOCentury.of', total: works.length, undated, centuries };

if (process.argv.includes('--check')) {
  const old = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : {};
  const strip = (d) => JSON.stringify({ ...d, generated: '' });
  if (strip(old) !== strip(data)) { console.error('century-counts.json is out of date: run node scripts/build-century-counts.mjs'); process.exit(1); }
  console.log('century-counts.json is current');
} else {
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`century-counts.json: ${data.total.toLocaleString()} works, ${centuries.length} centuries, ${undated.toLocaleString()} undated`);
}
