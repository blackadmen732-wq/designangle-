#!/usr/bin/env node
// A website enquiry must reach the owner with everything needed to ring back.
// The collector once dropped the phone, email and address the form sends.
// node tools/test-lead.js   (no network, no database)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let bad = 0, n = 0;
const ok = (what, pass) => { n++; if (!pass) bad++; console.log(`  ${pass ? 'ok   ' : 'FAIL '} ${what}`); };

(async () => {
  const { leadRow } = await import('../portal/functions/collect/lead.mjs');
  const sent = {
    siteId: 'x', kind: 'lead', name: ' Ana ', phone: '(305) 555-0123', email: 'ana@example.com',
    address: '1 Main St', city: 'Hialeah', zip: '33010', requested: 'Repair', preferred: 'Tue, 10:00',
    message: 'No cold air', distance: { miles: 12.4, minutes: 23, in_area: true, estimate: true }
  };
  const { row } = leadRow(sent, 'site-1');
  for (const k of ['phone', 'email', 'address', 'city', 'zip', 'requested', 'preferred', 'message'])
    ok(`${k} is saved`, row && row[k] === sent[k]);
  ok('name is trimmed', row.name === 'Ana');
  ok('distance is saved as whole numbers', row.road_miles === 12 && row.drive_minutes === 23 && row.in_area === true);
  ok('no name is refused', !!leadRow({ ...sent, name: '  ' }, 's').error);
  ok('no phone is refused', !!leadRow({ ...sent, phone: '' }, 's').error);
  ok('a phone with too few digits is refused', !!leadRow({ ...sent, phone: 'call me' }, 's').error);
  ok('an older site that sends the phone as contact still works', leadRow({ ...sent, phone: undefined, contact: '305 555 0123' }, 's').row?.phone === '305 555 0123');
  ok('a nonsense distance is dropped, not saved', leadRow({ ...sent, distance: { miles: 'far', minutes: -4, in_area: 'yes' } }, 's').row.road_miles === null);
  ok('no distance is fine', leadRow({ ...sent, distance: null }, 's').row.in_area === null);
  ok('long text is cut', leadRow({ ...sent, message: 'a'.repeat(9000) }, 's').row.message.length === 2000);

  // the form, the collector and the database must agree on the columns
  const table = /create table if not exists mk_leads \(([\s\S]*?)\n\);/.exec(fs.readFileSync(path.join(root, 'portal/schema.sql'), 'utf8'))[1];
  ok('every saved field is a column of mk_leads', Object.keys(row).every((k) => new RegExp(`^\\s+${k}\\s`, 'm').test(table)));
  const js = fs.readFileSync(path.join(root, 'template/site.js'), 'utf8');
  ok('the form still sends phone, email, address, city and zip', ['phone: phone', "email: val('bk-email')", 'address: addr', "city: val('bk-city')", "zip: val('bk-zip')"].every((s) => js.includes(s)));

  // a column grant only means something once the table-wide grant is gone
  const sql = fs.readFileSync(path.join(root, 'portal/schema.sql'), 'utf8');
  const revoke = sql.search(/revoke update on mk_leads from [^;]*authenticated/), grant = sql.indexOf('grant update (scheduled_at, status, owner_note)');
  ok("owners cannot rewrite the customer's own details", revoke > 0 && revoke < grant);
  console.log(`\n${n - bad}/${n} checks passed.`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAIL ', e.message); process.exit(1); });
