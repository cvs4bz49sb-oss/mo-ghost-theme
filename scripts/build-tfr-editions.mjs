#!/usr/bin/env node
/* global process, Buffer, console, fetch */
/*
 * Builds assets/data/faith-received/editions.json: published modern translations of the library's works, and which works each
 * one translates (2026-12-07). Read by the Translations tab on /the-faith-received/resources/ (faith-resources.js) and by the
 * "Resources on this work" section on a work's page and in the reader's Research rail (mo-articles-placements.js).
 *
 *   node scripts/build-tfr-editions.mjs          write the file and print the report
 *   node scripts/build-tfr-editions.mjs --check  exit 1 if the file is stale or any row is bad
 *   node scripts/build-tfr-editions.mjs --live   also check every work slug against the live works index
 *
 * Input: scripts/tfr-editions-input.json. One row per book (a published volume), each with the works it translates and how much
 * of each: whole (the entire work), part (some books or homilies, named in r), selection (excerpts). Rows are matched by hand
 * from the publisher's contents and reviewed before they go in; this script only checks and packs them.
 *
 * Links: every book links to Amazon by ISBN-10, which for a printed book is its Amazon id (derived here from the ISBN-13).
 * AMAZON_TAG is MO's Amazon Associates Store ID (Ian, 2026-12-07); changing it re-tags every link on the next build.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash } from "node:crypto";

const AMAZON_TAG = "mereorthodo01-20";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.join(root, p);
const IN = "scripts/tfr-editions-input.json";
const OUT = "assets/data/faith-received/editions.json";
const COVERS = "assets/images/flip/tfr-editions/covers/";
const COVERAGE = new Set(["whole", "part", "selection", "about"]);
// What the Books tab filters on (2026-12-07). Kind: a translation, a modern edition of an English work, or a contemporary study.
const KIND = { translation: "t", edition: "e", study: "s" };
const SUBS = new Set(["biography", "study", "retelling"]);
const CREDIT = new Set(["Translated and edited by", "Edited by", "Adapted by", "Abridged by", "Compiled by", "Illustrated by", "Annotated by"]);
const ERAS = new Set(["patristic", "medieval", "reformation", "post-reformation", "modern"]);
// A guard against a runaway build, not a page budget: the file is fetched gzipped (about 104 KB at 992 books with Scripture and
// topics, Dec 7). Past about 1,500 books, split it (Books tab list vs. the work, Scripture and topic indexes) rather than raise this.

const input = JSON.parse(readFileSync(rel(IN), "utf8"));
const problems = [];
const report = [];

function isbn13ok(s) {
  if (!/^97[89]\d{10}$/.test(s)) return false;
  const sum = [...s.slice(0, 12)].reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(s[12]);
}
// 978 ISBN-13 -> ISBN-10 (mod-11 check digit). A 979 ISBN has no ISBN-10.
function isbn10of(s) {
  if (!s.startsWith("978")) return "";
  const core = s.slice(3, 12);
  const sum = [...core].reduce((a, d, i) => a + Number(d) * (10 - i), 0);
  const c = (11 - (sum % 11)) % 11;
  return core + (c === 10 ? "X" : String(c));
}
const amazon = (i10) => `https://www.amazon.com/dp/${i10}${AMAZON_TAG ? `?tag=${encodeURIComponent(AMAZON_TAG)}` : ""}`;
// A 979 ISBN has no ISBN-10, so no /dp/ id we can derive: link Amazon's search for the exact ISBN, which lands on the book.
const amazonSearch = (i13) => `https://www.amazon.com/s?k=${i13}&i=stripbooks${AMAZON_TAG ? `&tag=${encodeURIComponent(AMAZON_TAG)}` : ""}`;
const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();

const series = {};
for (const [k, s] of Object.entries(input.series || {})) {
  if (!/^[a-z][a-z0-9]*$/.test(k) || !clean(s.t) || !clean(s.short) || !clean(s.p)) problems.push(`series ${k}: needs t, short and p`);
  // num false: the series has no volume numbers; n is then only its order (first publication), and the number is not shown.
  // bucket: a shelf that gathers one author's books (Jen Wilkin), not a publisher's series; it is not offered as a series.
  // series: a publisher's line that is offered as a series even though it shares the publisher's name (Catechesis Books, Lithos Kids).
  series[k] = { t: clean(s.t), short: clean(s.short), p: clean(s.p), ...(s.num === false ? { num: false } : {}), ...(s.bucket ? { bucket: true } : {}), ...(s.series ? { series: true } : {}) };
  if (s.kind !== undefined && !KIND[s.kind]) problems.push(`series ${k}: kind must be translation, edition or study`);
}

// Scripture and topics (Ian, 2026-12-07): a book's sc refs ("genesis", "genesis.3", "genesis.1-11") use the reader's book slugs and
// chapter counts (scripture-dev-core.js); its tp ids are loci.json topics. Both put the book on Scripture and topic pages.
const BIBLE = (() => {
  const src = readFileSync(rel("assets/js/page/scripture-dev-core.js"), "utf8");
  const m = new Map();
  for (const [, slug, name, ch] of src.matchAll(/\["([a-z0-9-]+)", "([^"]+)", (\d+)(?:, "[^"]*")?\]/g)) if (!m.has(slug)) m.set(slug, { name, ch: Number(ch), i: m.size });
  return m;
})();
const LOCI = new Map(JSON.parse(readFileSync(rel("assets/data/faith-received/loci.json"), "utf8")).parts.flatMap((p) => p.loci.map((l) => [l.id, [l.label, p.label]])));
const SC = /^([a-z0-9-]+)(?:\.(\d+)(?:-(\d+))?)?$/;
const usedBooks = new Set();
const usedTopics = new Set();

const books = [];
const byWork = {};
const seenId = new Set();
const seenNum = new Set();
let links = 0;
const cov = { whole: 0, part: 0, selection: 0 };
const noWorks = [];
const noCover = [];

for (const b of input.books || []) {
  const where = `book ${b.id || "(no id)"}`;
  if (!/^[a-z][a-z0-9]*-\d{3,4}[a-z]?$/.test(b.id || "")) problems.push(`${where}: id must look like pps-001`);
  if (seenId.has(b.id)) problems.push(`${where}: duplicate id`);
  seenId.add(b.id);
  if (!series[b.s]) problems.push(`${where}: unknown series ${b.s}`);
  const numKey = `${b.s}|${b.n}`;
  if (!Number.isInteger(b.n) || b.n < 1) problems.push(`${where}: n must be the volume number`);
  if (seenNum.has(numKey)) problems.push(`${where}: volume ${b.n} appears twice`);
  seenNum.add(numKey);
  if (!clean(b.t)) problems.push(`${where}: no title`);
  for (const f of ["t", "st"]) if (/—/.test(b[f] || "")) problems.push(`${where}: em dash in ${f}`);
  // An anthology of many documents may have no author line, only its editor (cr) or translators (tr); a children's book (a coloring book) may have neither.
  if (!Array.isArray(b.by) || (!b.by.length && !(b.cr || []).length && !(b.tr || []).length && !b.family)) problems.push(`${where}: no author or editor`);
  // cr: other credits, [["Edited by", [names]], ...].
  for (const c of b.cr || []) if (!Array.isArray(c) || !CREDIT.has(c[0]) || !Array.isArray(c[1]) || !c[1].length) problems.push(`${where}: a credit is [one of CREDIT, [names]]`);
  // 0 = the year is not verified; the year is then left off the card.
  if (!Number.isInteger(b.y) || (b.y !== 0 && (b.y < 1900 || b.y > 2100))) problems.push(`${where}: year`);
  const i13 = String(b.isbn13 || "");
  let u = "";
  const buy = /^https:\/\/[^\s"'<>]+$/.test(b.buy || "");
  if (i13 && !isbn13ok(i13)) problems.push(`${where}: ISBN-13 ${i13} fails its checksum`);
  // A buy page wins: a book sold only by its publisher, or a forthcoming one no retailer lists yet.
  if (buy) u = b.buy;
  else if (!isbn13ok(i13)) problems.push(`${where}: ISBN-13 ${i13 || "(none)"} fails its checksum`);
  else {
    const i10 = isbn10of(i13);
    u = i10 ? amazon(i10) : amazonSearch(i13);
  }
  let c = "";
  if (b.cover) {
    if (!/^[a-z0-9-]+\.webp$/.test(b.cover)) problems.push(`${where}: cover must be a .webp file name`);
    else if (!existsSync(rel(COVERS + b.cover))) problems.push(`${where}: cover ${b.cover} is not in ${COVERS}`);
    else if (!(b.cw > 0 && b.ch > 0)) problems.push(`${where}: cover needs cw and ch`);
    else c = `images/flip/tfr-editions/covers/${b.cover}`;
  } else noCover.push(b.id);

  const w = [];
  const seenW = new Set();
  for (const x of b.works || []) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(x.w || "")) { problems.push(`${where}: bad work slug ${x.w}`); continue; }
    if (seenW.has(x.w)) { problems.push(`${where}: work ${x.w} listed twice`); continue; }
    seenW.add(x.w);
    if (!COVERAGE.has(x.c)) problems.push(`${where}: ${x.w} coverage must be whole, part or selection`);
    if (x.c === "part" && !clean(x.r)) problems.push(`${where}: ${x.w} is part of the work; name which part in r`);
    if (!clean(x.l)) problems.push(`${where}: ${x.w} needs a link label in l`);
    cov[x.c] = (cov[x.c] || 0) + 1;
    links++;
    // p: the reader page where the piece begins, for a piece inside a larger work (its #b<page>-0 anchor).
    if (x.p !== undefined && x.p !== "" && !/^[0-9A-Za-z.-]{1,12}$/.test(String(x.p))) problems.push(`${where}: ${x.w} page ${x.p} is not a page id`);
    w.push(x.p ? [x.w, x.c, clean(x.r), clean(x.l), String(x.p)] : [x.w, x.c, clean(x.r), clean(x.l)]);
  }
  if (!w.length) noWorks.push(b.id);
  const k = KIND[b.kind || "translation"];
  if (!k) problems.push(`${where}: kind must be translation, edition or study`);
  // of is the set's size; null for a set still being published.
  if (b.set && !(clean(b.set.name) && Number.isInteger(b.set.vol) && b.set.vol >= 1 && (b.set.of == null || (Number.isInteger(b.set.of) && b.set.vol <= b.set.of)))) problems.push(`${where}: set needs name and vol (and of, unless the set is still being published)`);
  for (const e of b.era || []) if (!ERAS.has(e)) problems.push(`${where}: unknown era ${e}`);
  if (k === "s" && b.sub && !SUBS.has(b.sub)) problems.push(`${where}: a contemporary book's type must be biography, study or retelling`);
  if (k !== "s" && b.sub && !(k === "t" && b.sub === "anthology")) problems.push(`${where}: only a translation can be an anthology`);
  if (b.family !== undefined && typeof b.family !== "boolean") problems.push(`${where}: family must be true or false`);
  const sc = [];
  for (const ref of b.sc || []) {
    const m = SC.exec(ref), bk = m && BIBLE.get(m[1]);
    const c1 = m && m[2] ? Number(m[2]) : 0, c2 = m && m[3] ? Number(m[3]) : c1;
    if (!bk || c1 > bk.ch || c2 > bk.ch || c2 < c1 || (m[2] && c1 < 1)) { problems.push(`${where}: bad Scripture ref ${ref}`); continue; }
    usedBooks.add(m[1]);
    sc.push(ref);
  }
  const tp = [];
  for (const id of b.tp || []) { if (!LOCI.has(id)) problems.push(`${where}: unknown topic ${id}`); else { usedTopics.add(id); tp.push(id); } }
  books.push({
    id: b.id, s: b.s, n: b.n, t: clean(b.t), st: clean(b.st), by: b.by.map(clean), tr: (b.tr || []).map(clean), ...((b.cr || []).length ? { cr: b.cr.map(([v, n]) => [v, n.map(clean)]) } : {}), y: b.y,
    i13, u, c, cw: c ? b.cw : 0, ch: c ? b.ch : 0, w, k,
    ...(b.set ? { set: [clean(b.set.name), b.set.vol, b.set.of || 0] } : {}),
    ...(b.pub ? { pub: clean(b.pub) } : {}),
    // sb: a contemporary book's type, or "anthology" for a translation that only gathers excerpts (Ian, 2026-12-14).
    ...(k === "s" ? { sb: b.sub || "study" } : b.sub === "anthology" ? { sb: "anthology" } : {}),
    // fm: for children and families (the Children & Families filter).
    ...(b.family ? { fm: 1 } : {}),
    td: (b.trad || []).map(clean), er: b.era || [],
    ...(sc.length ? { sc } : {}), ...(tp.length ? { tp } : {}),
    // au: the library authors the book serves, for their author pages (merge-series.mjs).
    ...((b.au || []).length ? { au: b.au.map(clean) } : {}),
  });
}
books.sort((x, y) => (x.s < y.s ? -1 : x.s > y.s ? 1 : x.n - y.n));
books.forEach((b, i) => b.w.forEach(([slug]) => (byWork[slug] ||= []).push(i)));

const out = {
  v: 1,
  note: `Built by scripts/build-tfr-editions.mjs from ${IN}. Do not edit by hand. Published translations of the library's works. Book keys: k kind (t translation, e edition of an English work, s contemporary), sb a contemporary book's type (biography, study, retelling) or anthology on a translation of excerpts, set [name, vol, of], pub publisher when not the series', td traditions, er eras, s series, n volume, t title, st subtitle, by authors, tr translators, y year, i13 ISBN-13, u Amazon link, c cover, w [work slug, coverage, which part, link label, reader page where the part begins (when it is inside a larger work)], sc Scripture ("book", "book.chapter" or "book.first-last"), tp topics (loci ids), au library authors the book serves (their author pages). byWork: work slug -> book indexes. bible: [slug, name, ot|nt|ap] for the books of the Bible the books treat, in canonical order. topics: [id, label, part] in loci order.`,
  series,
  bible: [...usedBooks].map((k) => [k, BIBLE.get(k)]).sort((a, b) => a[1].i - b[1].i).map(([k, v]) => [k, v.name, v.i < 39 ? "ot" : v.i < 66 ? "nt" : "ap"]),
  topics: [...LOCI].filter(([id]) => usedTopics.has(id)).map(([id, [label, part]]) => [id, label, part]),
  books,
  byWork,
};
const json = `${JSON.stringify(out)}\n`;

if (process.argv.includes("--live")) {
  const r = await fetch("https://mo-tfr-library.mo-podcast-feed.workers.dev/v1/works-index.json", { headers: { "User-Agent": "curl/8.7.1" } });
  if (!r.ok) problems.push(`live works index: HTTP ${r.status}`);
  else {
    const idx = await r.json();
    const slugs = new Set((idx.works || []).map((x) => x.slug));
    // Creeds and confessions read in the library's own reader are not in the works index: the confession documents (the creeds
    // section's index and the reader's forwards) and the four ancient creeds the reader holds under their own names.
    const docs = JSON.parse(readFileSync(rel("assets/data/faith-received/confession-proofs/index.json"), "utf8")).docs.map((d) => d.s);
    const fwd = readFileSync(rel("assets/js/lib/faith-work-forwards.js"), "utf8").match(/"to":"([a-z0-9-]+)"/g) || [];
    for (const s of [...docs, ...fwd.map((x) => x.slice(6, -1)), "apostles-creed", "nicene-creed", "athanasian", "chalcedonian"]) slugs.add(s);
    for (const s of Object.keys(byWork)) if (!slugs.has(s)) problems.push(`work ${s} is not in the live works index`);
    report.push(`  live works index: ${slugs.size} works, ${Object.keys(byWork).length} used`);
  }
}

report.unshift(
  `${books.length} books, ${Object.keys(byWork).length} works, ${links} links (whole ${cov.whole}, part ${cov.part}, selection ${cov.selection})`,
  `  Scripture on ${books.filter((b) => b.sc).length} books (${usedBooks.size} books of the Bible), topics on ${books.filter((b) => b.tp).length} (${usedTopics.size} topics)`,
  `  no library work yet: ${noWorks.length ? noWorks.join(", ") : "none"}`,
  `  no cover: ${noCover.length ? noCover.join(", ") : "none"}`,
  `  ${Buffer.byteLength(json).toLocaleString("en-US")} bytes`,
);

// Pages fetch editions.json?v=<fingerprint of the file>, so a new shelf is a new address for browsers and the CDN (both key it on ?v=).
const FP = createHash("sha256").update(json).digest("hex").slice(0, 16);
const STAMPS = [
  ["assets/js/page/faith-resources.js", /(const ED_V = ")[0-9a-f]{16}(";)/],
  ["assets/js/page/mo-articles-placements.js", /(const ED_V = ")[0-9a-f]{16}(";)/],
  ["partials/flip/bookshelf.hbs", /(data\/faith-received\/editions\.json\?v=)[0-9a-f]{16}(")/],
];
if (process.argv.includes("--check")) {
  const now = existsSync(rel(OUT)) ? readFileSync(rel(OUT), "utf8") : "";
  if (now !== json) problems.push(`${OUT} is stale: run node scripts/build-tfr-editions.mjs`);
  for (const [f, re] of STAMPS) {
    const m = re.exec(readFileSync(rel(f), "utf8"));
    if (!m) problems.push(`${f}: no editions.json fingerprint to stamp`);
    else if (!readFileSync(rel(f), "utf8").includes(`${m[1]}${FP}${m[2]}`)) problems.push(`${f}: editions.json fingerprint is stale: run node scripts/build-tfr-editions.mjs`);
  }
} else if (!problems.length) {
  writeFileSync(rel(OUT), json);
  for (const [f, re] of STAMPS) {
    const src = readFileSync(rel(f), "utf8");
    if (!re.test(src)) { problems.push(`${f}: no editions.json fingerprint to stamp`); continue; }
    writeFileSync(rel(f), src.replace(re, `$1${FP}$2`));
  }
  report.push(`  fingerprint ${FP}`);
}
console.log(report.join("\n"));
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(process.argv.includes("--check") ? "ok  editions" : `wrote ${OUT}`);
