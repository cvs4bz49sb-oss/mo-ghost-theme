#!/usr/bin/env node
// Daily Liturgy day titles. Run: node scripts/build-liturgy-day-titles.mjs [--check]
//
// Writes assets/data/daily-liturgy/day-titles.json, one entry per calendar day:
//   { "2026-11-30": { "title": "Advent - Week 1, Monday", "season": "Advent" }, ... }
// The phone header on /daily-liturgy/read/ names the day for signed-out visitors
// (assets/js/app-liturgy.js). The titles otherwise live only in devotionals.json,
// which is 1.6MB. This file is about 43KB (4KB gzipped).
//
// Titles are trimmed the way daily-liturgy-reader.js trims them (" of ..." dropped).
// Rerun after editing calendar.json or devotionals.json. --check exits 1 when the
// file is out of date, so it can sit beside check-liturgy-data.mjs in CI.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "assets/data/daily-liturgy");
const OUT = path.join(DIR, "day-titles.json");

const calendar = JSON.parse(fs.readFileSync(path.join(DIR, "calendar.json"), "utf8"));
const devotionals = JSON.parse(fs.readFileSync(path.join(DIR, "devotionals.json"), "utf8"));

const titles = {};
const missing = [];
for (const date of Object.keys(calendar).sort()) {
  const dev = devotionals[calendar[date].key];
  if (!dev || !dev.title) { missing.push(`${date} (${calendar[date].key})`); continue; }
  titles[date] = { title: dev.title.replace(/\s+of\s+.*$/, ""), season: calendar[date].season };
}
if (missing.length) {
  console.error(`build-liturgy-day-titles: no devotional title for ${missing.join(", ")}`);
  process.exit(1);
}

const json = `${JSON.stringify(titles, null, 0)}\n`;
if (process.argv.includes("--check")) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (current !== json) {
    console.error("day-titles.json is out of date. Run: node scripts/build-liturgy-day-titles.mjs");
    process.exit(1);
  }
  console.log(`day-titles.json is current (${Object.keys(titles).length} days)`);
} else {
  fs.writeFileSync(OUT, json);
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${Object.keys(titles).length} days, ${json.length} bytes)`);
}
