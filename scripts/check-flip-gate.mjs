#!/usr/bin/env node
// Fails if 2027 flip code can reach someone outside the switch.
// Contract: website/launch/flip-2027-01-01/STAFF-SWITCH.md in MOCA.
//
// 1. In every .hbs, a reference to css/flip/ or js/flip/, an element whose
//    class list has flip-new, or an include of a flip/* partial must sit
//    inside a {{#> flip/new}} … {{/flip/new}} block. Files in partials/flip/
//    are exempt from this rule only because every include of them is checked.
// 2. The staff test lives only in partials/flip/new.hbs: no other file may
//    compare @member.email, and no other file may hold three or more of the
//    staff preview addresses.
//
// Run with --self-test to prove each rule fails on a bad sample.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SWITCH = 'partials/flip/new.hbs';
const STAFF = [...['ian', 'mark', 'jake', 'nadya', 'leith'].map((n) => `${n}@mereorthodoxy.com`), 'stivenpeter@gmail.com'];
const SKIP_DIRS = new Set(['node_modules', '.git', 'built', 'audits', 'docs']);

const OPEN = /\{\{~?#>\s*"?flip\/new"?\s*~?\}\}/g;
const CLOSE = /\{\{~?\/\s*"?flip\/new"?\s*~?\}\}/g;
const GATED = [
  { name: 'css/flip/ asset', re: /css\/flip\// },
  { name: 'js/flip/ asset', re: /js\/flip\// },
  { name: 'flip-new class', re: /class\s*=\s*"[^"]*(?<![\w-])flip-new(?![\w-])/ },
  { name: 'flip/* partial include', re: /\{\{~?>\s*"?flip\/(?!new\b|old\b)[\w/-]+/ },
];
const EMAIL_COMPARE = /\{\{~?[#^]?\s*(?:else\s+)?(?:match|if|unless|eq|has)\b[^}]*@member\.email/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(join(dir, entry.name), out);
    } else if (/\.(hbs|js|mjs|cjs|css|json)$/.test(entry.name)) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

function stripComments(text) {
  return text.replace(/\{\{!--[\s\S]*?--~?\}\}/g, '').replace(/\{\{![\s\S]*?\}\}/g, '');
}

// Text of a template with every flip/new block removed. Throws on a block
// that is opened and never closed, or closed and never opened.
function outsideNewBlocks(text) {
  const marks = [];
  for (const m of text.matchAll(OPEN)) marks.push({ at: m.index, end: m.index + m[0].length, open: true });
  for (const m of text.matchAll(CLOSE)) marks.push({ at: m.index, end: m.index + m[0].length, open: false });
  marks.sort((a, b) => a.at - b.at);
  let depth = 0;
  let kept = '';
  let from = 0;
  for (const mark of marks) {
    if (mark.open) {
      if (depth === 0) kept += text.slice(from, mark.at);
      depth += 1;
    } else {
      if (depth === 0) throw new Error('{{/flip/new}} without an opening {{#> flip/new}}');
      depth -= 1;
      if (depth === 0) from = mark.end;
    }
  }
  if (depth !== 0) throw new Error('{{#> flip/new}} is never closed');
  return kept + text.slice(from);
}

export function checkFile(path, raw) {
  const problems = [];
  const isHbs = path.endsWith('.hbs');
  const text = isHbs ? stripComments(raw) : raw;
  if (isHbs && !path.startsWith('partials/flip/')) {
    let outside;
    try {
      outside = outsideNewBlocks(text);
    } catch (err) {
      return [`${path}: ${err.message}`];
    }
    for (const { name, re } of GATED) {
      const hit = outside.match(re);
      if (hit) problems.push(`${path}: ${name} outside {{#> flip/new}}: ${hit[0].slice(0, 80)}`);
    }
  }
  if (path !== SWITCH) {
    if (isHbs && (EMAIL_COMPARE.test(text) || /\(\s*match\s+@member\.email/.test(text))) {
      problems.push(`${path}: compares @member.email; the staff test lives only in ${SWITCH}`);
    }
    const held = STAFF.filter((address) => raw.includes(address));
    if (held.length >= 3) problems.push(`${path}: holds ${held.length} staff addresses; the list lives only in ${SWITCH}`);
  }
  return problems;
}

function selfTest() {
  const bad = {
    'a.hbs': '<link href="{{asset "css/flip/home.css"}}">',
    'b.hbs': '<script src="{{asset "js/flip/home.js"}}"></script>',
    'c.hbs': '<section class="hero flip-new">x</section>',
    'd.hbs': '{{> "flip/home-new"}}',
    'e.hbs': '{{#> flip/new}}<p>x</p>',
    'f.hbs': '<p>x</p>{{/flip/new}}',
    'g.hbs': '{{#match @member.email "ian@mereorthodoxy.com"}}x{{/match}}',
    'h.js': `const staff = ["${STAFF[0]}", "${STAFF[1]}", "${STAFF[2]}"];`,
    'i.hbs': '{{#> flip/new}}{{#> flip/new}}x{{/flip/new}}<p class="flip-new">y</p>',
  };
  const good = {
    'a.hbs': '{{#> flip/new}}<link href="{{asset "css/flip/home.css"}}">{{/flip/new}}',
    'c.hbs': '{{#> flip/new}}<section class="hero flip-new">x</section>{{/flip/new}}<div class="flip-new-ish flip-old">old</div>',
    'd.hbs': '{{#> flip/new}}{{> "flip/home-new"}}{{/flip/new}}{{#> flip/old}}x{{/flip/old}}',
    'j.hbs': '{{!-- see css/flip/base.css --}}<a href="mailto:ian@mereorthodoxy.com">Ian</a>',
    [SWITCH]: STAFF.map((s) => `{{#match @member.email "${s}"}}{{/match}}`).join(''),
  };
  const failures = [];
  for (const [path, text] of Object.entries(bad)) {
    if (checkFile(path, text).length === 0) failures.push(`missed a violation in ${path}`);
  }
  for (const [path, text] of Object.entries(good)) {
    const got = checkFile(path, text);
    if (got.length) failures.push(`false alarm in ${path}: ${got.join('; ')}`);
  }
  if (failures.length) {
    console.error(`check-flip-gate self-test FAILED:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`check-flip-gate self-test: ${Object.keys(bad).length} bad samples caught, ${Object.keys(good).length} good samples pass`);
}

if (process.argv.includes('--self-test')) {
  selfTest();
} else {
  const problems = [];
  for (const file of walk(ROOT)) {
    const path = relative(ROOT, file);
    if (path === 'scripts/check-flip-gate.mjs') continue;
    problems.push(...checkFile(path, readFileSync(file, 'utf8')));
  }
  if (problems.length) {
    console.error(`check-flip-gate: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('check-flip-gate: flip code is gated and the staff list is in one place');
}
