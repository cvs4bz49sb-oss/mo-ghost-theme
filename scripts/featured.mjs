#!/usr/bin/env node
/* global process, console, URL */
/*
 * Edit the Featured tab's fallback picks (assets/data/faith-received/featured.json), 2026-12-07.
 * The page shows the picks set in MOOS (Tools > TFR Resources, 2026-12-15) once there are any. This file shows until then, and when MOOS's list
 * does not load.
 *
 *   node scripts/featured.mjs list
 *   node scripts/featured.mjs add <what>      a book id (pps-044), an article's or episode's mereorthodoxy.com address, or its id
 *   node scripts/featured.mjs add-video <https url> "<title>" ["<who>"] ["<YYYY-MM-DD>"] ["<image url>"]
 *   node scripts/featured.mjs remove <what>   as for add, or a video's url
 *   node scripts/featured.mjs move <what> <n> put a pick at position n (1 is first)
 * Then run node scripts/check-featured.mjs and commit.
 */
import { readFileSync, writeFileSync } from "node:fs";

const path = (p) => new URL(`../assets/data/faith-received/${p}`, import.meta.url);
const read = (p) => JSON.parse(readFileSync(path(p), "utf8"));
const f = read("featured.json");
const books = read("editions.json").books;
const articles = read("mo-articles.json").articles;
const podcasts = read("mo-podcasts.json").articles;
const norm = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");

function resolve(what) {
  const b = books.find((x) => x.id === what);
  if (b) return { type: "book", id: b.id, label: b.t };
  for (const [type, list] of [["article", articles], ["podcast", podcasts]]) {
    const hit = list.find((x) => x.id === what || norm(x.u) === norm(what));
    if (hit) return { type, id: hit.id, label: hit.t };
  }
  const v = f.items.find((x) => x.type === "video" && x.url === what);
  if (v) return { type: "video", url: v.url, label: v.t };
  return null;
}
const same = (x, r) => x.type === r.type && (r.type === "video" ? x.url === r.url : x.id === r.id);
const label = (x) => (resolve(x.id || x.url) || { label: x.t || "?" }).label;
const save = () => writeFileSync(path("featured.json"), `${JSON.stringify(f, null, 2)}\n`);

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "list") f.items.forEach((x, i) => console.log(`${i + 1}. ${x.type}  ${x.id || x.url}  ${label(x)}`));
else if (cmd === "add" || cmd === "remove" || cmd === "move") {
  const r = resolve(args[0]);
  if (!r) { console.error(`nothing found for ${args[0]}`); process.exit(1); }
  const i = f.items.findIndex((x) => same(x, r));
  if (cmd === "add") { if (i >= 0) { console.log(`already featured: ${r.label}`); process.exit(0); } f.items.push({ type: r.type, id: r.id }); }
  else if (i < 0) { console.error(`not featured: ${r.label}`); process.exit(1); }
  else if (cmd === "remove") f.items.splice(i, 1);
  else { const [x] = f.items.splice(i, 1); f.items.splice(Math.max(0, Number(args[1]) - 1), 0, x); }
  save();
  console.log(`${cmd} ${r.type}: ${r.label}`);
} else if (cmd === "add-video") {
  const [url, t, a = "", d = "", img = ""] = args;
  if (!/^https:\/\//.test(url || "") || !t) { console.error("add-video <https url> \"<title>\" [who] [date] [image]"); process.exit(1); }
  f.items.push({ type: "video", url, t, ...(a ? { a } : {}), ...(d ? { d } : {}), ...(img ? { img } : {}) });
  save();
  console.log(`added video: ${t}`);
} else { console.error("usage: featured.mjs list | add <what> | remove <what> | move <what> <n> | add-video <url> <title> [who] [date] [image]"); process.exit(1); }
