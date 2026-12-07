#!/usr/bin/env node
/*
 * Adds new Christians Reading Classics book episodes to assets/data/crc-books.json,
 * the shelves at the foot of "Take up and read" on the CRC page (2027 design).
 *
 *   node scripts/build-crc-books.mjs           add what is new, write covers and JSON
 *   node scripts/build-crc-books.mjs --check   change nothing; exit 1 if the feed has episodes the JSON lacks
 *
 * An episode is new when its Buzzsprout id is in neither `books` nor `skipped`.
 * Book and author come from the title, in the patterns the show uses:
 * "Title by Author, with Guest", "Author - Title with Guest" (or "Title - Author"),
 * "Author's Title with Guest". Open Library must confirm the pair, and its cover is the one used.
 * Anything it cannot confirm is printed and left out, never guessed: add it to the JSON
 * by hand (a book, or a `skipped` entry with a reason) and it will not be reported again.
 * Replays, previews and trailers are added to `skipped` on their own.
 * Covers: Open Library, 240px wide webp via cwebp (Homebrew). Check every new cover by eye.
 */
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const FEED = "https://feeds.buzzsprout.com/2612793.rss";
const JSON_PATH = fileURLToPath(new URL("../assets/data/crc-books.json", import.meta.url));
const ASSETS = fileURLToPath(new URL("../assets/", import.meta.url));
const CHECK = process.argv.includes("--check");

const unescape = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
const tag = (item, name) => { const m = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)); return m ? unescape(m[1]) : ""; };
const eastern = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
const bare = (s) => fold(s).replace(/^(the|a|an) /, "");
const slug = (s) => fold(s.replace(/['’]/g, "")).replace(/ /g, "-");

const getText = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.text(); };

const rss = await getText(FEED);
const episodes = rss.split("<item>").slice(1).map((item) => ({
  id: (item.match(/<enclosure url="[^"]*\/episodes\/(\d+)/) || [])[1],
  title: tag(item, "title"),
  season: Number(tag(item, "itunes:season")) || 0,
  type: tag(item, "itunes:episodeType"),
  date: eastern(new Date(tag(item, "pubDate"))),
}));
if (!episodes.length || episodes.some((e) => !e.id)) throw new Error("Could not read episode ids from the feed.");

const data = JSON.parse(await readFile(JSON_PATH, "utf8"));
const known = new Set([...data.books, ...data.skipped].map((b) => b.id));
const fresh = episodes.filter((e) => !known.has(e.id));

if (CHECK) {
  fresh.forEach((e) => console.log(`not in crc-books.json: ${e.id} ${e.title}`));
  if (!fresh.length) console.log(`crc-books.json is up to date (${data.books.length} books, ${data.skipped.length} skipped).`);
  process.exit(fresh.length ? 1 : 0);
}

// The title's book half: drop the season tag and the guest list.
const bookPart = (t) => t.replace(/\s*\|.*$/, "").replace(/\s*\[[^\]]*\]$/, "").replace(/,?\s+with\s+.*$/i, "").replace(/\s*&\s*/g, " and ").trim();
const candidates = (head) => {
  let m = head.match(/^(.+?)\s+by\s+(.+)$/i);
  if (m) return [[m[1], m[2]]];
  m = head.match(/^(.+?)\s+-\s+(.+)$/);
  if (m) return [[m[2], m[1]], [m[1], m[2]]];
  m = head.match(/^(.+?)['’]s\s+(.+)$/);
  if (m) return [[m[2], m[1]]];
  return [];
};
// Open Library confirms the pair when one of its first five matches has the title, the author and a cover.
async function confirm(title, author) {
  const q = new URLSearchParams({ title, author, fields: "title,author_name,cover_i,edition_count", limit: "5" });
  const { docs } = JSON.parse(await getText(`https://openlibrary.org/search.json?${q}`));
  const last = fold(author).split(" ").pop();
  const name = (d) => (d.author_name || []).find((a) => fold(a).split(" ").includes(last));
  // The work with the most editions is the book itself, not a study guide or an abridgment.
  const doc = docs.filter((d) => d.cover_i && bare(d.title).startsWith(bare(title)) && name(d)).sort((x, y) => (y.edition_count || 0) - (x.edition_count || 0))[0];
  return doc ? { title, author: name(doc), coverId: doc.cover_i } : null;
}

const added = [], skipped = [], unresolved = [];
const tmp = await mkdtemp(join(tmpdir(), "crc-books-"));
try {
  for (const e of fresh) {
    if ((e.type && e.type !== "full") || /\b(replay|preview|trailer|teaser|introducing)\b/i.test(e.title)) {
      skipped.push({ id: e.id, title: e.title, reason: /replay/i.test(e.title) ? "Replay" : "Not a book episode" });
      continue;
    }
    let hit = null;
    for (const [title, author] of candidates(bookPart(e.title))) if ((hit = await confirm(title, author))) break;
    if (!hit) { unresolved.push(`${e.id} ${e.title}: no book and author Open Library confirms`); continue; }
    const same = data.books.concat(added).find((b) => bare(b.title) === bare(hit.title));
    if (same) { skipped.push({ id: e.id, title: e.title, reason: `Another episode on ${same.title}` }); continue; }
    const name = slug(hit.title), cover = `images/flip/podcasts/covers/${name}.webp`, jpg = join(tmp, `${name}.jpg`);
    const img = await fetch(`https://covers.openlibrary.org/b/id/${hit.coverId}-L.jpg`);
    if (!img.ok) { unresolved.push(`${e.id} ${e.title}: Open Library cover ${hit.coverId} returned ${img.status}`); continue; }
    await writeFile(jpg, Buffer.from(await img.arrayBuffer()));
    execFileSync("cwebp", ["-quiet", "-q", "82", "-resize", "240", "0", jpg, "-o", ASSETS + cover]);
    const [w, h] = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", ASSETS + cover], { encoding: "utf8" }).match(/\d+$/gm).map(Number);
    added.push({ id: e.id, title: hit.title, author: hit.author, season: e.season, date: e.date, cover, w, h,
      amazon: `https://www.amazon.com/s?k=${encodeURIComponent(`${hit.title} ${hit.author}`)}&i=stripbooks&tag=mereorthodo01-20`, source: `Open Library cover ${hit.coverId}` });
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}

if (added.length || skipped.length) {
  data.books = data.books.concat(added).sort((a, b) => b.date.localeCompare(a.date));
  data.skipped = data.skipped.concat(skipped);
  await writeFile(JSON_PATH, `${JSON.stringify(data, null, 1)}\n`);
}
added.forEach((b) => console.log(`added: ${b.title} by ${b.author} (${b.id}). Check the cover by eye: assets/${b.cover}`));
skipped.forEach((s) => console.log(`skipped: ${s.id} ${s.title} (${s.reason})`));
unresolved.forEach((u) => console.log(`not resolved: ${u}`));
if (!fresh.length) console.log("No new episodes.");
process.exit(unresolved.length ? 1 : 0);
