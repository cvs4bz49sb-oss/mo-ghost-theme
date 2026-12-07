#!/usr/bin/env node
/* global process, Buffer, console, fetch, setTimeout */
/*
 * Fetches a cover for every book in scripts/tfr-editions-input.json that has none (2026-12-07): the publisher's image when the row
 * names one (cover_src, an https image address), else Open Library by ISBN-13. Each is written as a
 * 240px-wide webp in assets/images/flip/tfr-editions/covers/<id>.webp, and records cover, cw and ch on the row. Then run
 * scripts/build-tfr-editions.mjs. macOS only (cwebp from Homebrew, sips). Look at every new cover by eye: Open Library sometimes
 * holds another edition's cover or a placeholder. A book Open Library has no cover for is listed and left without one.
 *
 *   node scripts/fetch-tfr-edition-covers.mjs            fetch what is missing
 *   node scripts/fetch-tfr-edition-covers.mjs pps-044    refetch these ids (replaces their covers)
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IN = path.join(root, "scripts/tfr-editions-input.json");
const DIR = path.join(root, "assets/images/flip/tfr-editions/covers");
const only = new Set(process.argv.slice(2));
const input = JSON.parse(readFileSync(IN, "utf8"));
mkdirSync(DIR, { recursive: true });
const tmp = mkdtempSync(path.join(tmpdir(), "tfr-covers-"));
const missing = [];
let got = 0;

for (const b of input.books) {
  if (only.size ? !only.has(b.id) : b.cover) continue;
  const pub = /^https:\/\/[^\s"'<>]+$/.test(b.cover_src || "") ? b.cover_src : "";
  if (!pub && !b.isbn13) { missing.push(`${b.id}: no ISBN`); continue; }
  const ol = b.isbn13 ? `https://covers.openlibrary.org/b/isbn/${b.isbn13}-L.jpg?default=false` : "";
  let r = await fetch(pub || ol);
  // A publisher that refuses the download: try Open Library by ISBN before giving up.
  if (!r.ok && pub && ol) r = await fetch(ol);
  if (!r.ok) { missing.push(`${b.id}: no cover from the publisher or Open Library (${r.status})`); continue; }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 4000) { missing.push(`${b.id}: cover for ${b.isbn13} is ${buf.length} bytes, likely a placeholder`); continue; }
  const jpg = path.join(tmp, `${b.id}.jpg`);
  const out = path.join(DIR, `${b.id}.webp`);
  writeFileSync(jpg, buf);
  try {
    execFileSync("cwebp", ["-quiet", "-q", "82", "-resize", "240", "0", jpg, "-o", out]);
  } catch {
    // A CMYK or otherwise unusual JPEG: let sips (macOS) rewrite it as an sRGB PNG, then convert that.
    const png = path.join(tmp, `${b.id}.png`);
    try {
      execFileSync("sips", ["-s", "format", "png", "-m", "/System/Library/ColorSync/Profiles/sRGB Profile.icc", jpg, "--out", png], { stdio: "ignore" });
      execFileSync("cwebp", ["-quiet", "-q", "82", "-resize", "240", "0", png, "-o", out]);
    } catch { missing.push(`${b.id}: could not convert the cover image`); continue; }
  }
  const [w, h] = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", out], { encoding: "utf8" }).match(/\d+$/gm).map(Number);
  if (h < w) { missing.push(`${b.id}: cover is wider than tall (${w}x${h}); check it`); }
  Object.assign(b, { cover: `${b.id}.webp`, cw: w, ch: h });
  got++;
  writeFileSync(IN, `${JSON.stringify(input, null, 2)}\n`); // progress survives a failure later in the run
  await new Promise((res) => setTimeout(res, 400)); // Open Library asks for a light touch on ISBN lookups
}
rmSync(tmp, { recursive: true, force: true });
writeFileSync(IN, `${JSON.stringify(input, null, 2)}\n`);
console.log(`${got} cover(s) written to ${path.relative(root, DIR)}`);
if (missing.length) console.log(`no cover:\n  ${missing.join("\n  ")}`);
