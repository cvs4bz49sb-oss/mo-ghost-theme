#!/usr/bin/env node
// Nothing in the 2027 flip may sit above the site menu (Ian, Dec 5 2026).
// The menu (.site-header) is fixed at z-index 20. In assets/css/flip/*.css:
//   1. A rule with z-index 20 or more must say why it cannot overlap the
//      menu, with a comment on the same line: /* over-head: <reason> */
//      (e.g. a bar anchored to the bottom of the screen).
//   2. A position: sticky rule must stop below the menu: its top uses
//      var(--flip-head …), which assets/js/flip/head.js keeps current.
// Run with --self-test to prove both rules fail on a bad sample.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = new URL('../assets/css/flip/', import.meta.url).pathname;

export function problems(css, file = 'sample.css') {
  const out = [];
  const lines = css.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/z-index\s*:\s*(\d+)/g)) {
      if (Number(m[1]) >= 20 && !/\/\*\s*over-head:/.test(line)) {
        out.push(`${file}:${i + 1} z-index ${m[1]} without an /* over-head: reason */ note`);
      }
    }
  });
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const body = m[2];
    if (!/position\s*:\s*sticky/.test(body)) continue;
    const top = body.match(/(?:^|;)\s*top\s*:\s*([^;]+)/);
    if (!top || !/var\(--flip-head|var\(--t-sticky-top/.test(top[1])) {
      const line = css.slice(0, m.index + m[1].length).split('\n').length;
      out.push(`${file}:${line} sticky without top: var(--flip-head …)`);
    }
  }
  return out;
}

if (process.argv.includes('--self-test')) {
  const bad = [
    '.a { position: fixed; z-index: 30 }',
    '.b { position: sticky; top: 0 }',
    '.c { position: sticky; top: 24px; z-index: 2 }',
  ];
  const good = [
    '.a { position: fixed; z-index: 50; /* over-head: bottom-anchored */ bottom: 0 }',
    '.b { position: sticky; top: var(--flip-head, 80px) }',
    '.c { position: relative; z-index: 19 }',
  ];
  const missed = bad.filter((s) => problems(s).length === 0);
  const wrong = good.filter((s) => problems(s).length > 0);
  if (missed.length || wrong.length) {
    console.error('check-flip-layers self-test failed', { missed, wrong });
    process.exit(1);
  }
  console.log(`check-flip-layers self-test: ${bad.length} bad caught, ${good.length} good passed`);
  process.exit(0);
}

const found = readdirSync(DIR).filter((f) => f.endsWith('.css'))
  .flatMap((f) => problems(readFileSync(join(DIR, f), 'utf8'), `assets/css/flip/${f}`));
if (found.length) {
  console.error('check-flip-layers: flip CSS can sit above the site menu:\n  ' + found.join('\n  '));
  process.exit(1);
}
console.log('check-flip-layers: nothing in the flip CSS can sit above the site menu');
