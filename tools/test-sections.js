#!/usr/bin/env node
/*
 * The section list is the one part of content.js that a client or an agent is
 * most likely to edit and most likely to get wrong, and the cost of getting it
 * wrong is not one ugly page — it is a page that silently ships without its
 * prices, or without the form that takes the lead.
 *
 * So every wrong edit has to stop the build and say what to do. This file
 * checks that it does.
 *
 *   node tools/test-sections.js      exit 0 = every bad edit was caught
 *
 * It writes nothing and builds nothing; it calls the resolver directly with
 * fabricated content.
 */
'use strict';
const { resolveSections, SECTION_NAMES, DEFAULT_SECTIONS } = require('../build.js');

/* A site with every section present, so the only thing under test is the list. */
function site(sections, extra) {
  const s = {};
  for (const n of SECTION_NAMES) s[n] = { id: n };
  if (sections !== undefined) s.sections = sections;
  return Object.assign(s, extra || {});
}

let failed = 0, ran = 0;

/* The list is wrong: resolveSections must throw, and the message must contain
   each of `wants` so the person reading it knows what to change. */
function rejects(label, sections, ...wants) {
  ran++;
  let msg = null;
  const extra = wants.length && typeof wants[0] === 'object' ? wants.shift() : null;
  try { resolveSections(site(sections, extra), 'testsite'); }
  catch (e) { msg = e.message; }

  if (msg === null) {
    console.log(`  FAIL  ${label}\n        accepted a list that should have been refused`);
    failed++; return;
  }
  const missing = wants.filter((w) => !msg.includes(w));
  if (missing.length) {
    console.log(`  FAIL  ${label}\n        message did not mention: ${missing.join(' | ')}`
      + `\n        got: ${msg.split('\n')[0]}`);
    failed++; return;
  }
  console.log(`  ok    ${label}`);
}

/* The list is fine: resolveSections must return exactly `expect`. */
function accepts(label, sections, expect, extra) {
  ran++;
  try {
    const got = resolveSections(site(sections, extra), 'testsite');
    if (got.join(',') !== expect.join(',')) {
      console.log(`  FAIL  ${label}\n        got [${got}], expected [${expect}]`);
      failed++; return;
    }
    console.log(`  ok    ${label}`);
  } catch (e) {
    console.log(`  FAIL  ${label}\n        refused a valid list: ${e.message.split('\n')[0]}`);
    failed++;
  }
}

console.log('\nsection list, bad edits that must be caught\n');

rejects('a misspelled name is caught, and the right one suggested',
  ['showcase', 'stroy', 'contact'], 'not a section', 'Did you mean "story"?');

rejects('a name that is not a section at all',
  ['showcase', 'pricing', 'contact'], 'not a section', 'Valid names');

rejects('the same section listed twice',
  ['showcase', 'story', 'showcase', 'contact'], 'twice');

/* Listed but absent needs a site that is missing the block, so it is built by
   hand rather than through site(). */
(function listedButAbsent() {
  ran++;
  const s = { contact: { id: 'contact' }, sections: ['story', 'contact'] };
  let msg = null;
  try { resolveSections(s, 'testsite'); } catch (e) { msg = e.message; }
  const ok = msg && msg.includes('no `story:` block') && msg.includes('remove "story"');
  console.log(`  ${ok ? 'ok   ' : 'FAIL '} a section listed with no matching block`);
  if (!ok) { failed++; console.log(`        got: ${msg ? msg.split('\n')[0] : '(accepted)'}`); }
})();

rejects('dropping the contact form', ['showcase', 'story'],
  'must include "contact"', 'cannot take a lead');

rejects('sections written as a string instead of a list',
  'showcase, contact', 'must be an array');

rejects('an empty list', [], 'empty');

rejects('an entry that is an object rather than a name',
  ['showcase', { name: 'story' }, 'contact'], 'plain names', 'no objects');

console.log('\nlists that must be accepted\n');

accepts('no sections key at all falls back to the default set',
  undefined, DEFAULT_SECTIONS);

accepts('a short list is kept in its own order',
  ['story', 'contact'], ['story', 'contact']);

accepts('order is respected, not normalised',
  ['contact', 'story', 'showcase'], ['contact', 'story', 'showcase']);

accepts('every section at once',
  SECTION_NAMES.slice(), SECTION_NAMES.slice());

console.log('\nkinds: a business needs its form, anything else does not\n');

accepts('a product page builds without a contact form',
  ['showcase', 'story', 'band'], ['showcase', 'story', 'band'], { kind: 'product' });

for (const kind of ['portfolio', 'docs', 'page'])
  accepts(`so does kind: '${kind}'`, ['story'], ['story'], { kind });

/* No list on a product page: the sections it has blocks for, never a demand
   for a contact block it was never meant to have. */
(function productWithoutList() {
  ran++;
  const s = { kind: 'product', showcase: { id: 'a' }, story: { id: 'b' } };
  let got = null, msg = null;
  try { got = resolveSections(s, 'testsite'); } catch (e) { msg = e.message; }
  const ok = got && got.join(',') === 'showcase,story';
  console.log(`  ${ok ? 'ok   ' : 'FAIL '} a product page with no list gets only the sections it has`);
  if (!ok) { failed++; console.log(`        got: ${got ? '[' + got + ']' : msg.split('\n')[0]}`); }
})();

rejects('a business still cannot drop its form, even when it says so',
  ['showcase', 'story'], { kind: 'business' }, 'must include "contact"', "kind: 'product'");

rejects('a misspelled kind is caught and named',
  ['story'], { kind: 'prodct' }, 'not a kind', 'Did you mean "product"');

/* ---- layouts: a wrong `layout`, or content a layout cannot draw, stops the build ---- */

const { resolveLayout, checkLayout } = require('../build.js');

/* Run the layout and section rules and the opt-in layout's own content checks,
   expect them to refuse, and the message to say each of `wants`. */
function refuses(label, siteObj, ...wants) {
  ran++;
  let msg = null;
  try { checkLayout(siteObj, 'testsite'); } catch (e) { msg = e.message; }
  if (msg === null) { console.log(`  FAIL  ${label}\n        built a page that should have been refused`); failed++; return; }
  const missing = wants.filter((w) => !msg.includes(w));
  if (missing.length) { console.log(`  FAIL  ${label}\n        message did not mention: ${missing.join(' | ')}\n        got: ${msg.split('\n')[0]}`); failed++; return; }
  console.log(`  ok    ${label}`);
}
function builds(label, siteObj, layout, sections) {
  ran++;
  try {
    const got = checkLayout(siteObj, 'testsite');
    if (got.layout !== layout || (sections && got.sections.join(',') !== sections.join(','))) {
      console.log(`  FAIL  ${label}\n        got layout ${got.layout}, [${got.sections}]`); failed++; return;
    }
    console.log(`  ok    ${label}`);
  } catch (e) { console.log(`  FAIL  ${label}\n        refused: ${e.message.split('\n')[0]}`); failed++; }
}

// Small, complete sites for each opt-in layout; each test breaks one thing.
const theme = { accent: '#2f6f5e' };
const form = { button: 'Send request' };
const editorial = (x) => Object.assign({
  name: 'Test', layout: 'editorial', theme, sections: ['chapters', 'contact'],
  hero: { headline: 'A headline.' },
  chapters: { id: 'guide', items: [{ id: 'one', title: 'One', body: ['A paragraph.'] }] },
  contact: { id: 'book', title: 'Book', form }
}, x || {});
const hours = { mon: null, tue: '09:00-17:00', wed: '09:00-17:00', thu: '09:00-17:00', fri: '09:00-17:00', sat: '09:00-12:00', sun: null };
const booking = (book, x) => Object.assign({
  name: 'Test', layout: 'booking', theme, sections: [],
  book: Object.assign({ title: 'Book', services: [{ name: 'Cut', minutes: 60, price: '$40' }], hours }, book || {})
}, x || {});
const product = (p, x) => Object.assign({
  name: 'Test', kind: 'product', layout: 'product', theme, sections: ['enquire'],
  product: Object.assign({ name: 'Thing', price: '$10', finishes: [{ name: 'Black', img: 'a.webp', alt: 'The thing, in black' }], buy: { label: 'Ask', href: '#enquire' } }, p || {}),
  enquire: { id: 'enquire', title: 'Ask', form }
}, x || {});

console.log('\nlayouts: a wrong layout name stops the build\n');

refuses('a misspelled layout is caught, and the right one suggested',
  { layout: 'editoral' }, 'not a layout', 'Did you mean "editorial"?');
refuses('a layout that does not exist lists the ones that do',
  { layout: 'magazine' }, 'not a layout', 'atelier', 'still', 'editorial', 'product', 'booking');
refuses('a layout given as a list',
  { layout: ['editorial'] }, 'must be one name');
// Before this check, a misspelled layout built the default page without a word.
refuses('a near miss of an existing layout is not quietly the default',
  { layout: 'ateleir' }, 'Did you mean "atelier"?');

ran++;
{
  const ok = resolveLayout({}, 't') === undefined && resolveLayout({ layout: 'showcase' }, 't') === undefined
    && resolveLayout({ layout: 'studio' }, 't') === undefined && resolveLayout({ layout: 'atelier' }, 't') === 'atelier';
  console.log(`  ${ok ? 'ok   ' : 'FAIL '} no layout, 'showcase' and 'studio' all mean the default; 'atelier' is itself`);
  if (!ok) failed++;
}

console.log('\nlayouts: each opt-in layout has its own sections\n');

builds('an editorial page with chapters and its form builds', editorial(), 'editorial', ['chapters', 'contact']);
refuses('a showcase section on an editorial page is named as not its own',
  editorial({ sections: ['belt', 'chapters', 'contact'], belt: [] }), '"belt", which is not a section of the editorial layout', 'chapters, ledger, faq, contact');
refuses('an editorial business without its form', editorial({ sections: ['chapters'] }),
  'must include "contact"', 'cannot take a lead');
refuses('an editorial page with no headline', editorial({ hero: {} }), 'headline');
refuses('a chapter with no paragraph', editorial({ chapters: { id: 'g', items: [{ id: 'one', title: 'One', body: [{ note: 'x' }] }] } }),
  'at least one paragraph');
refuses('a chapter block that is not a paragraph, a note, a quote or a figure',
  editorial({ chapters: { id: 'g', items: [{ id: 'one', title: 'One', body: ['P.', { aside: 'x' }] }] } }), 'not a paragraph or one of');
refuses('an opt-in layout with no brand colour', editorial({ theme: {} }), 'theme.accent');

builds('a booking page with only its booking flow builds', booking(), 'booking', []);
refuses('a booking page with no `book` block', booking(null, { book: undefined }), 'needs a `book` block');
refuses('opening hours written another way', booking({ hours: Object.assign({}, hours, { tue: '9am-5pm' }) }), 'book.hours.tue', 'HH:MM-HH:MM');
refuses('a day left out of the hours', booking({ hours: { mon: null, tue: '09:00-17:00' } }), 'book.hours.wed', 'null');
refuses('a day that closes before it opens', booking({ hours: Object.assign({}, hours, { wed: '17:00-09:00' }) }), 'closes', 'before it opens');
refuses('a service with no length', booking({ services: [{ name: 'Cut', price: '$40' }] }), '"Cut"', 'minutes');
refuses('a service with no price', booking({ services: [{ name: 'Cut', minutes: 30 }] }), 'price');
refuses('a service longer than any day is open', booking({ services: [{ name: 'Marathon', minutes: 600, price: '$1' }] }),
  'longer than any day is open');
refuses('a booking page that would say a time is booked',
  booking({ form: { thanks: 'You are booked for {date}!' } }), 'book.form.thanks', 'nothing on the page may say a time is booked');
refuses('a booking page that would say a time is confirmed',
  booking({ form: { note: 'Your booking is confirmed.' } }), 'confirmed');

builds('a product page with its enquiry form builds', product(), 'product', ['enquire']);
refuses('a buy button that points at a section the page does not have',
  product(null, { sections: [] }), '"#enquire"', 'no "enquire"');
refuses('a product picture with no words for people who cannot see it',
  product({ finishes: [{ name: 'Black', img: 'a.webp' }] }), 'has no `alt`');
refuses('two finishes and one with no swatch colour',
  product({ finishes: [{ name: 'Black', img: 'a.webp', alt: 'a', swatch: '#000000' }, { name: 'Red', img: 'b.webp', alt: 'b' }] }), '"Red"', 'swatch');
refuses('a product sold as a business has to keep its form',
  product(null, { kind: 'business', sections: [], product: { name: 'T', price: '$1', finishes: [{ name: 'B', img: 'a.webp', alt: 'a' }], buy: { label: 'Buy', href: 'https://shop.example/t' } } }),
  'must include "enquire"');

console.log(`\n${ran - failed}/${ran} checks passed.`
  + (failed ? `  ${failed} FAILED\n` : '  A wrong section list or layout cannot reach a built page.\n'));
process.exit(failed ? 1 : 0);
