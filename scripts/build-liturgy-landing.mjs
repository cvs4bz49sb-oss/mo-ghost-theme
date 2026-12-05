#!/usr/bin/env node
// Daily Liturgy landing data. Run: node scripts/build-liturgy-landing.mjs [--check]
//
// Writes assets/data/daily-liturgy/landing.json for /daily-liturgy/ (the Jan 1 2027 design,
// assets/js/flip/daily-liturgy.js): for each calendar day from three weeks back to four months
// ahead, the day's title, the opening prayer's source, the prayer up to the end of the first sentence, the three
// readings and the benediction. devotionals.json is 1.6MB; this is a few KB gzipped.
//
//   { "built": "2026-12-05", "days": { "2026-12-05": "r2026-advent-w1-sat" },
//     "office": { "r2026-advent-w1-sat": ["Advent - Week 1, Saturday", "Psalm 139 & Isaiah 55", "O Lord...", "Jeremiah 33:1-16", "Luke 1:39-56", "Psalm 62", 0] },
//     "ben": ["And now may the grace..."] }
//
// devotionals.json is never hand-edited (verify.py keeps it matched to the podcast), so this file
// is derived, not edited: the deploy workflow rebuilds it from the devotionals it ships.
// --check exits 1 when the committed file differs from a fresh build for the same day.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "assets/data/daily-liturgy");
const OUT = path.join(DIR, "landing.json");
const BACK = 21;
const AHEAD = 120;

const calendar = JSON.parse(fs.readFileSync(path.join(DIR, "calendar.json"), "utf8"));
const devotionals = JSON.parse(fs.readFileSync(path.join(DIR, "devotionals.json"), "utf8"));

const ymd = (d) => d.toISOString().slice(0, 10);
const CHECK = process.argv.includes("--check");
const committed = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
const arg = process.argv.find((a) => /^--date=\d{4}-\d{2}-\d{2}$/.test(a));
// --check rebuilds for the day the committed file was built, so it only fails on a real data change.
const built = arg ? arg.slice(7) : CHECK && committed ? JSON.parse(committed).built : ymd(new Date());
const shift = (n) => ymd(new Date(Date.parse(`${built}T12:00:00Z`) + n * 864e5));
const first = shift(-BACK);
const last = shift(AHEAD);

// The opening prayer up to the end of its first sentence (two to four lines), so it never stops mid-thought.
function opening(text) {
  const lines = String(text || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const l of lines) {
    out.push(l);
    if ((out.length >= 2 && /[.?!]["”’]?$/.test(l)) || out.length === 4) break;
  }
  return out.join("\n");
}

const days = {};
const office = {};
const ben = [];
const missing = [];
for (const date of Object.keys(calendar).sort()) {
  if (date < first || date > last) continue;
  const key = calendar[date].key;
  const e = devotionals[key];
  if (!e) { missing.push(`${date} (${key})`); continue; }
  days[date] = key;
  if (office[key]) continue;
  const b = String(e.benediction || "").trim();
  let bi = ben.indexOf(b);
  if (b && bi < 0) { ben.push(b); bi = ben.length - 1; }
  office[key] = [e.title || "", e.openingPrayerSource || "", opening(e.openingPrayerText), e.otReading || "", e.ntReading || "", e.psalmReading || "", bi];
}
if (missing.length) {
  console.error(`build-liturgy-landing: no devotional for ${missing.join(", ")}`);
  process.exit(1);
}

const json = `${JSON.stringify({ built, days, office, ben })}\n`;
if (CHECK) {
  if (committed !== json) {
    console.error("landing.json is out of date. Run: node scripts/build-liturgy-landing.mjs");
    process.exit(1);
  }
  console.log(`landing.json is current (built ${built}, ${Object.keys(days).length} days)`);
} else {
  fs.writeFileSync(OUT, json);
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${Object.keys(days).length} days ${first} to ${last}, ${json.length} bytes)`);
}
