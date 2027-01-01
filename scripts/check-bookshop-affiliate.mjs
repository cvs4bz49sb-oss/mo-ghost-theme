#!/usr/bin/env node
/* Every Bookshop.org link in the theme must credit Mere Orthodoxy: affiliate=13748 (or our own /shop/ and /a/13748/
   links). Run: node scripts/check-bookshop-affiliate.mjs  (exit 1 and list the links that do not). */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = execFileSync('git', ['grep', '-l', '-I', 'bookshop.org', '--', ':!assets/built', ':!*.min.js', ':!*.min.css',
  ':!scripts/check-bookshop-affiliate.mjs', ':!assets/js/page/bookshop-affiliate.js'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const URL_RE = /https?:\/\/(?:www\.)?bookshop\.org\/[^\s"'<>)`\\]*/g;
const bad = [];
for (const file of files) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    for (const url of line.match(URL_RE) || []) {
      if (url.replace(/^https?:\/\/(?:www\.)?bookshop\.org\//, '') === '') continue; // the bare origin, as a prefix to test links against
      if (/[?&](amp;)?affiliate=13748\b/.test(url) || url.includes('/shop/mereorthodoxy') || url.includes('/a/13748/')) continue;
      // A URL built in a template literal: the parameter sits after the interpolation, so check the line.
      if (url.includes('${') && /[?&]affiliate=13748\b/.test(line)) continue;
      if (file === 'scripts/scrape-bookshop.mjs' && url.endsWith('/lists/${slug}')) continue; // the scraper's own fetch
      bad.push(`${file}: ${url}`);
    }
  }
}
if (bad.length) {
  console.error(`check-bookshop-affiliate: ${bad.length} Bookshop link(s) without affiliate=13748:\n${bad.join('\n')}`);
  process.exit(1);
}
console.log('check-bookshop-affiliate: every Bookshop link credits Mere Orthodoxy');
