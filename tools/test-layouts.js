#!/usr/bin/env node
/*
 * The layouts a site can pick, and the counter layout's promises.
 *
 *   node tools/test-layouts.js      exit 1 if any check fails
 *
 * Every layout renders. A misspelt layout stops the build and suggests the
 * right one. The counter layout takes every word from content.js: its call
 * button and call bar exist only when seo.telephone does, its hours only
 * when contact.hours does, and every service in hero.slides is listed. It
 * renders pages in memory and writes nothing.
 */
'use strict';
const path = require('path');
const { render, resolveSections, LAYOUTS } = require('../build.js');

let failed = 0, ran = 0;
function check(label, problems) {
  ran++;
  if (!problems.length) { console.log(`  ok    ${label}`); return; }
  failed++;
  console.log(`  FAIL  ${label}`);
  for (const p of problems) console.log(`        ${p}`);
}
const page = (site) => render(site, resolveSections(site, 'test'), 'test');
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

console.log('\nlayouts: each one renders, and counter invents nothing\n');

const hvac = require(path.join(__dirname, '..', 'sites', 'hvac', 'content.js'));
for (const l of LAYOUTS) {
  let html = null, err = null;
  try { html = page(Object.assign({}, hvac, { layout: l })); } catch (e) { err = e.message; }
  check(`${l} renders`, err ? [err] : html.includes(`class="layout-${l}`) ? [] : [`no layout-${l} on <body>`]);
}

let msg = null;
try { page(Object.assign({}, hvac, { layout: 'cunter' })); } catch (e) { msg = e.message; }
check('a misspelt layout stops the build and suggests the right one',
  msg && msg.includes('Did you mean "counter"') ? [] : [`message was: ${msg}`]);

const counter = Object.assign({}, hvac, { layout: 'counter' });
const html = page(counter);
const tel = String(hvac.seo.telephone).replace(/[^0-9+]/g, '');
const hero = html.slice(html.indexOf('hero-counter'), html.indexOf('</nav>', html.indexOf('call-bar')) + 6);
check('counter: the first button calls the number in seo.telephone', [
  ...(hero.indexOf(`class="btn btn-call" href="tel:${tel}"`) < 0 ? ['no call button with that number in the hero'] : []),
  ...(hero.indexOf('btn-call') > hero.indexOf('btn ghost') ? ['the call button is not the first action'] : [])
]);
check('counter: a call bar for phones, with the same number',
  /<nav class="call-bar"[\s\S]*?href="tel:/.test(html) && html.includes(`href="tel:${tel}"`) ? [] : ['no call bar']);
check('counter: the hours are contact.hours, every row',
  hvac.contact.hours.filter(([d, h]) => !hero.includes(esc(d)) || !hero.includes(esc(h))).map(([d]) => `missing "${d}"`));
check('counter: every service in hero.slides is listed, with its price',
  hvac.hero.slides.filter((s) => !hero.includes(esc(s.title)) || (s.meta && !hero.includes(esc(s.meta)))).map((s) => `missing "${s.title}"`));

const noPhone = Object.assign({}, counter, { seo: Object.assign({}, hvac.seo, { telephone: undefined }) });
const np = page(noPhone);
check('counter without a phone number: no call button, no call bar, the booking button leads',
  [...(/tel:/.test(np.slice(np.indexOf('hero-counter'), np.indexOf('</section>', np.indexOf('hero-counter')))) ? ['a tel: link with no number given'] : []),
   ...(np.includes('class="call-bar"') ? ['a call bar with no number'] : []),
   ...(!/counter-actions">\s*<a class="btn" href/.test(np) ? ['the booking button is not the filled one'] : [])]);

const marker = page(Object.assign({}, counter, { seo: Object.assign({}, hvac.seo, { telephone: '[phone number]' }) }));
const mh = marker.slice(marker.indexOf('hero-counter'), marker.indexOf('</section>', marker.indexOf('hero-counter')));
check('counter in a preview: the [phone number] marker shows where the button goes, and dials nothing',
  [...(!/<span class="btn btn-call" aria-disabled="true">[\s\S]*?Call (<span class="num">)?\[phone number\]/.test(mh) ? ['no marker button'] : []),
   ...(/tel:/.test(mh) || marker.includes('class="call-bar"') ? ['a tel: link or call bar for a marker'] : [])]);

const blank = page(Object.assign({}, counter, { hero: Object.assign({}, hvac.hero, { slides: hvac.hero.slides.map((x, i) => i === 1 ? Object.assign({}, x, { title: '' }) : x) }) }));
check('counter: a service with no name (a preview drops unconfirmed claims) leaves no empty cell',
  /<li><b><\/b>/.test(blank) ? ['an empty service cell'] : []);

check('counter: the proof by the button is story.facts, and nothing when there are none',
  [...hvac.story.facts.filter((f) => !hero.includes(`<b>${esc(f.value)}${esc(f.suffix || '')}</b>${esc(f.label)}`)).map((f) => `missing "${f.label}"`),
   ...(page(Object.assign({}, counter, { story: Object.assign({}, hvac.story, { facts: [] }) })).includes('counter-proof') ? ['a proof row with no facts'] : [])]);

const noHours = Object.assign({}, counter, { contact: Object.assign({}, hvac.contact, { hours: [] }) });
check('counter without hours: no hours block',
  page(noHours).includes('counter-hours') ? ['an hours block with no hours'] : []);

console.log(`\n${ran - failed}/${ran} checks passed.` + (failed ? `  ${failed} FAILED\n` : '\n'));
process.exit(failed ? 1 : 0);
