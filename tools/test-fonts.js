#!/usr/bin/env node
/*
 * The font pairings in tokens/fonts.json, and the way a site picks one.
 *
 *   node tools/test-fonts.js            the list and the build, offline
 *   node tools/test-fonts.js --online   also fetch every pairing from Google
 *                                       Fonts and check each family arrives
 *
 * Checks that every pairing is complete, that the default pairing is exactly
 * the default theme in build.js, that a site naming one gets it, that its own
 * settings still win, that a misspelt name stops the build with a suggestion,
 * and that the device font downloads nothing.
 */
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const { DEFAULT_THEME, FONT_PAIRINGS, fontsFor, themeOf, render, resolveSections } = require('../build.js');

let failed = 0, ran = 0;
function check(label, problems) {
  ran++;
  if (!problems.length) { console.log(`  ok    ${label}`); return; }
  failed++;
  console.log(`  FAIL  ${label}`);
  for (const p of problems) console.log(`        ${p}`);
}

console.log('\nfonts: pairings by mood, picked by name\n');

const names = Object.keys(FONT_PAIRINGS);
for (const n of names) {
  const p = FONT_PAIRINGS[n], probs = [];
  for (const k of ['mood', 'for', 'avoid']) if (!p[k]) probs.push(`no ${k}`);
  for (const k of ['display', 'body']) {
    const f = p[k];
    if (!f || !f.family || !f.fallback) { probs.push(`${k} needs a family and a fallback`); continue; }
    if (f.query === null && f.family !== 'system-ui') probs.push(`${k} ${f.family} has no query, so nothing would load it`);
    if (f.query && !/^(opsz,)?wght@[\d.;,]+$/.test(f.query)) probs.push(`${k} query "${f.query}" is not a Google Fonts axis list`);
    if (!/(serif|sans-serif|monospace)\s*$/.test(f.fallback)) probs.push(`${k} fallback should end in a generic family (serif, sans-serif)`);
  }
  check(`${n} is complete`, probs);
}

const def = fontsFor('warm-grotesk');
check('warm-grotesk is exactly the default theme in build.js',
  ['display', 'body', 'fontsUrl'].filter((k) => def[k] !== DEFAULT_THEME[k]).map((k) => `${k} differs: ${def[k]} vs ${DEFAULT_THEME[k]}`));

const picked = themeOf({ theme: { fonts: 'editorial' } }, 'test');
check('a site naming a pairing gets it',
  picked.display.startsWith('"Newsreader"') && picked.fontsUrl.includes('family=Newsreader') ? [] : [`got ${picked.display}`]);

const own = themeOf({ theme: { fonts: 'editorial', display: '"Mine", serif' } }, 'test');
check('what a site sets itself still wins over the pairing',
  own.display === '"Mine", serif' && own.body.startsWith('"Instrument Sans"') ? [] : [`got ${own.display} / ${own.body}`]);

let msg = null;
try { themeOf({ theme: { fonts: 'editoral' } }, 'sites/x/content.js'); } catch (e) { msg = e.message; }
check('a misspelt pairing stops the build and suggests the right one',
  msg && msg.includes('sites/x/content.js') && msg.includes('Did you mean "editorial"') ? [] : [`message was: ${msg}`]);

const site = require(path.join(__dirname, '..', 'sites', 'hvac', 'content.js'));
const sys = Object.assign({}, site, { theme: Object.assign({}, site.theme, { fonts: 'system' }) });
const html = render(sys, resolveSections(sys, 'hvac'), 'hvac');
check('the device font downloads nothing',
  /fonts\.googleapis|fonts\.gstatic/.test(html) ? ['the page still links Google Fonts'] : []);

if (process.argv.includes('--online')) {
  for (const n of names) {
    const url = fontsFor(n).fontsUrl;
    if (!url) continue;
    let css = '', probs = [];
    try { css = execFileSync('curl', ['-sfL', '-A', 'Mozilla/5.0 Chrome/131', url], { encoding: 'utf8' }); }
    catch (e) { probs.push(`${url} did not load`); }
    for (const f of [FONT_PAIRINGS[n].display, FONT_PAIRINGS[n].body])
      if (css && f.query && !css.includes(`font-family: '${f.family}'`)) probs.push(`${f.family} is not in what Google Fonts sent`);
    check(`${n} loads from Google Fonts`, probs);
  }
}

console.log(`\n${ran - failed}/${ran} checks passed.` + (failed ? `  ${failed} FAILED\n` : '\n'));
process.exit(failed ? 1 : 0);
