#!/usr/bin/env node
/*
 * The websites carry their own GSAP and Lenis, so their motion cannot be
 * switched off by a CDN that is down, slow or blocked. This checks that it
 * stays that way:
 *
 *   - every site's page loads its scripts from itself, never from another host
 *   - every script it names is in template/vendor/ or template/
 *   - the vendored files are the pinned versions, with their licence headers
 *     intact (the GSAP licence forbids removing them), and each library has
 *     its licence text beside it
 *
 *   node tools/test-vendor.js      exit 1 if any of that is not true
 *
 * It renders pages in memory and writes nothing.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { render, resolveSections } = require('../build.js');

const ROOT = path.join(__dirname, '..');
const TEMPLATE = path.join(ROOT, 'template');
const VENDOR = path.join(TEMPLATE, 'vendor');
const PINNED = {
  'gsap.min.js': { banner: /GSAP 3\.13\.0/, licence: 'gsap.txt' },
  'ScrollTrigger.min.js': { banner: /ScrollTrigger 3\.13\.0/, licence: 'gsap.txt' },
  'SplitText.min.js': { banner: /SplitText 3\.13\.0/, licence: 'gsap.txt' },
  'lenis.min.js': { banner: null, licence: 'lenis.txt' }
};

let failed = 0, ran = 0;
function check(label, problems) {
  ran++;
  if (!problems.length) { console.log(`  ok    ${label}`); return; }
  failed++;
  console.log(`  FAIL  ${label}`);
  for (const p of problems) console.log(`        ${p}`);
}

console.log('\nvendor: the websites carry their own animation libraries\n');

const sites = fs.readdirSync(path.join(ROOT, 'sites'))
  .filter((n) => fs.existsSync(path.join(ROOT, 'sites', n, 'content.js')));
for (const name of sites) {
  const site = require(path.join(ROOT, 'sites', name, 'content.js'));
  const html = render(site, resolveSections(site, name));
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  check(`${name} loads every script from itself`, [
    ...srcs.filter((s) => /^(https?:)?\/\//.test(s)).map((s) => `loads ${s} from another host; vendor it in template/vendor/`),
    ...srcs.filter((s) => !/^(https?:)?\/\//.test(s))
      .filter((s) => !fs.existsSync(path.join(TEMPLATE, s)))
      .map((s) => `names ${s}, which is not in template/`),
    ...Object.keys(PINNED).filter((f) => !srcs.includes(`vendor/${f}`)).map((f) => `does not load vendor/${f}`)
  ]);
}

for (const [file, { banner, licence }] of Object.entries(PINNED)) {
  const p = path.join(VENDOR, file);
  const body = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  check(`template/vendor/${file} is the pinned version, with its licence`, body === null ? ['missing'] : [
    ...(banner && !banner.test(body.slice(0, 400)) ? [`its header is not ${banner.source}; copy the file unmodified from npm`] : []),
    ...(banner && !/@license/.test(body.slice(0, 400)) ? ['its @license header has been stripped'] : []),
    ...(!fs.existsSync(path.join(VENDOR, 'licenses', licence)) ? [`no template/vendor/licenses/${licence}`] : [])
  ]);
}

console.log(`\n${ran - failed}/${ran} checks passed.`
  + (failed ? `  ${failed} FAILED\n` : '  No site needs a CDN.\n'));
process.exit(failed ? 1 : 0);
