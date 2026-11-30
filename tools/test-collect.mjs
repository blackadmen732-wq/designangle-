#!/usr/bin/env node
// The collector's lead rules, tested without Deno or a database.
//
//   node --experimental-strip-types tools/test-collect.mjs
//
// Rule 4 (portal/CLAUDE.md): a lead needs a name and a phone number, and the collector refuses one
// without them. Every website form sends the number as `phone` (template/site.js, and the
// editorial, product and booking layouts in template/layouts/js/); until 30 Nov the collector in
// this repo stored only `contact`, so a deploy from the repo would have dropped every phone number,
// email and address, and accepted leads with no number at all.
import { leadRow } from '../portal/functions/collect/lead.ts';

const SITE = '00000000-0000-4000-8000-000000000000';
let failed = 0;
const ok = (cond, what) => { if (!cond) failed++; console.log(`  ${cond ? '✓' : '✗'} ${what}`); };

// what template/site.js sends (the classic form, with the service-area estimate)
const classic = {
  siteId: SITE, kind: 'lead', name: 'Dana', phone: '(614) 555-0100', email: 'dana@example.com',
  address: '12 Elm St', city: 'Columbus', zip: '43215', requested: 'Repair',
  preferred: 'Tue 3 Dec, morning', message: 'Heat pump rattles',
  distance: { miles: 47, minutes: 90, in_area: false, estimate: true },
};
let r = leadRow(classic, SITE);
ok(!('error' in r), 'the classic form is accepted');
ok(r.row && r.row.phone === '(614) 555-0100', 'its phone number is stored');
ok(r.row && r.row.email === 'dana@example.com' && r.row.zip === '43215' && r.row.address === '12 Elm St',
  'its email, address and ZIP are stored');
ok(r.row && r.row.road_miles === 47 && r.row.drive_minutes === 90 && r.row.in_area === false,
  'the distance estimate is stored');

// what the booking layout sends (template/layouts/js/booking.js)
r = leadRow({ name: 'Sam', phone: '07700 900123', email: '', requested: 'Full groom', preferred: 'Sat 10:00' }, SITE);
ok(!('error' in r) && r.row.phone === '07700 900123' && r.row.email === null, 'the booking layout is accepted; an empty email is stored as none');

// an older form that sent the number as `contact`
r = leadRow({ name: 'Lee', contact: '555 0199 123' }, SITE);
ok(!('error' in r) && r.row.phone === '555 0199 123', 'a number sent as `contact` still counts as the phone');

// refusals (rule 4)
ok(leadRow({ phone: '6145550100' }, SITE).error === 'Missing name', 'no name is refused');
ok(leadRow({ name: '   ', phone: '6145550100' }, SITE).error === 'Missing name', 'a blank name is refused');
ok(leadRow({ name: 'Ana' }, SITE).error === 'Missing phone', 'no phone is refused');
ok(leadRow({ name: 'Ana', phone: 'call me' }, SITE).error === 'Missing phone', 'a phone with no digits is refused');
ok(leadRow({ name: 'Ana', phone: '12345' }, SITE).error === 'Missing phone', 'a phone too short to dial is refused');

// junk is clipped or dropped, never trusted
r = leadRow({ name: 'x'.repeat(500), phone: '6145550100', distance: { miles: -3, minutes: 1e9, in_area: 'yes' } }, SITE);
ok(r.row.name.length === 120, 'a long name is clipped');
ok(r.row.road_miles === null && r.row.drive_minutes === null && r.row.in_area === null, 'an impossible distance is not stored');
r = leadRow({ name: 'Bo', phone: 6145550100 }, SITE);
ok(r.error === 'Missing phone', 'a phone that is not text is refused');

console.log(failed ? `\n${failed} check(s) failed` : '\nall lead checks pass');
process.exit(failed ? 1 : 0);
