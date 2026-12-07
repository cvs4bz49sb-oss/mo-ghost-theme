#!/usr/bin/env node
/* global process, console, URL */
/*
 * Checks assets/data/faith-received/featured.json (the Featured tab on /the-faith-received/resources/, 2026-12-07): every book,
 * article and podcast pick names an id that exists in its data file, no pick appears twice, and a video pick has an https url and
 * a title. Run: node scripts/check-featured.mjs (exit 1 and list the problems).
 */
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../assets/data/faith-received/${p}`, import.meta.url), "utf8"));
const f = read("featured.json");
const known = {
  book: new Set(read("editions.json").books.map((b) => b.id)),
  article: new Set(read("mo-articles.json").articles.map((a) => a.id)),
  podcast: new Set(read("mo-podcasts.json").articles.map((a) => a.id)),
};
const problems = [];
const seen = new Set();
if (!Array.isArray(f.items)) problems.push("items must be a list");
for (const [i, x] of (f.items || []).entries()) {
  const where = `item ${i + 1} (${x.type} ${x.id || x.url || ""})`;
  if (x.type === "video") {
    if (!/^https:\/\/[^\s"'<>]+$/.test(x.url || "") || !String(x.t || "").trim()) problems.push(`${where}: a video needs an https url and a title t`);
  } else if (!Object.hasOwn(known, x.type)) problems.push(`${where}: type must be book, article, podcast or video`);
  else if (!known[x.type].has(x.id)) problems.push(`${where}: no ${x.type} with that id`);
  const key = `${x.type}|${x.id || x.url}`;
  if (seen.has(key)) problems.push(`${where}: listed twice`);
  seen.add(key);
}
if (problems.length) { console.error(`check-featured: ${problems.length} problem(s)\n  ${problems.join("\n  ")}`); process.exit(1); }
console.log(`check-featured: ${f.items.length} picks resolve`);
