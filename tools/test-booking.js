#!/usr/bin/env node
// The booking form in a real browser, against a stand-in for Mercelo that can
// be told to misbehave. The point: the page never says "booked" when it isn't.
// node tools/test-booking.js
const fs = require('fs'), path = require('path'), http = require('http'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), slug = 'bookingtest', dir = path.join(root, 'sites', slug), dist = path.join(root, 'dist', slug);
if (fs.existsSync(dir)) { console.error(`sites/${slug} already exists; not touching it`); process.exit(1); }
let bad = 0, n = 0;
const ok = (what, pass) => { n++; if (!pass) bad++; console.log(`  ${pass ? 'ok   ' : 'FAIL '} ${what}`); };
const KEY = 'web_' + 'a'.repeat(24);
const write = (booking) => fs.writeFileSync(path.join(dir, 'content.js'),
  `const c = JSON.parse(JSON.stringify(require('../hvac/content.js')));\ndelete c.track; c.contact.form.note = '';\n${booking ? `c.booking = ${JSON.stringify(booking)};` : ''}\nmodule.exports = c;\n`);
const build = () => spawnSync('node', ['build.js', slug], { cwd: root, encoding: 'utf8' });
const listen = (fn) => new Promise((r) => { const s = http.createServer(fn).listen(0, '127.0.0.1', () => r(s)); });

let mode = 'good', posts = [], booked = new Map(), emptyDays = 1;
const iso = (d, h) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`;
const mercelo = (req, res) => {
  const u = new URL(req.url, 'http://x'), send = (s, b) => { res.writeHead(s, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }); res.end(JSON.stringify(b)); };
  if (req.method === 'OPTIONS') return send(200, {});
  if (mode === 'down') return req.socket.destroy();
  if (u.pathname.endsWith('/services')) return send(200, { timezone: 'UTC', services: [{ id: 's1', name: 'AC repair' }, { id: 's2', name: '<b>Tune-up</b>' }] });
  if (u.pathname.endsWith('/times')) {
    if (mode === 'calendar') return send(503, { reason: 'calendar' });
    const d = u.searchParams.get('date');
    if (emptyDays-- > 0) return send(200, { times: [], reason: 'closed' });
    return send(200, { times: [13, 14, 15].map((h) => iso(d, h)).filter((s) => !booked.has(s)).map((start) => ({ start })) });
  }
  let raw = ''; req.on('data', (c) => { raw += c; }).on('end', () => {
    const b = JSON.parse(raw); posts.push(b);
    if (mode === 'taken') { booked.set(b.start, 'someone else'); return send(409, { reason: 'taken' }); }
    if (mode === 'limit') return send(429, { reason: 'limit' });
    if (mode === 'odd') return send(200, { ok: true });
    if (booked.has(b.start) && booked.get(b.start) !== b.requestId) return send(409, { reason: 'taken' });
    booked.set(b.start, b.requestId);
    if (mode === 'lost') { mode = 'good'; res.writeHead(502); return res.end('Bad gateway'); }   // saved, but the answer never arrives
    send(200, { booked: true, service: 'AC repair', startsAt: b.start, ticket: b.name === 'Ann Lee' ? `http://${req.headers.host}/ticket/b.1.2.3` : 'javascript:alert(1)' });
  });
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const site = (req, res) => { const f = path.join(dist, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0])); if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); };

(async () => {
  let browser, a, b;
  try {
    fs.mkdirSync(dir); fs.cpSync(path.join(root, 'sites/hvac/img'), path.join(dir, 'img'), { recursive: true });
    for (const [v, what] of [[{ endpoint: 'https://m.example', key: 'web_short' }, 'a mistyped key'], [{ endpoint: 'http://m.example', key: KEY }, 'an insecure address']]) { write(v); ok(`${what} stops the build`, build().status !== 0); }
    write(null); build();
    ok('a site without a booking block ships none of this', !fs.existsSync(path.join(dist, 'booking.js')) && !fs.readFileSync(path.join(dist, 'index.html'), 'utf8').includes('DA_BOOK'));
    a = await listen(mercelo); b = await listen(site);
    write({ endpoint: `http://localhost:${a.address().port}`, key: KEY }); ok('with one it builds', build().status === 0);
    browser = await chromium.launch();
    const open = async (m) => {
      mode = m; posts = []; booked = new Map(); emptyDays = 1;
      const page = await browser.newPage(); await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
      await page.goto(`http://localhost:${b.address().port}/`);
      return page;
    };
    const ready = (p) => p.waitForFunction(() => document.querySelector('#bk-time option[data-id]'), null, { timeout: 8000 });
    const fill = async (p) => { await p.fill('#bk-name', 'Ann Lee'); await p.fill('#bk-phone', '3055550100'); await p.fill('#bk-address', '1 Palm Ave'); };
    const press = async (p, re) => { await p.click('#reqForm button[type=submit]'); await p.waitForFunction((s) => new RegExp(s).test(document.getElementById('bk-msg').textContent), re, { timeout: 25000 }).catch(() => {}); return p.textContent('#bk-msg'); };
    const count = (p, sel) => p.locator(sel).count();

    let p = await open('good'); await ready(p);
    ok('real services replace the list, as plain text', await count(p, '#bk-choice option') === 2 && await count(p, '#bk-choice b') === 0);
    ok('it reads as a booking, not a request', /^Date/.test(await p.textContent('label[for=bk-date]')) && /^Start time/.test((await p.textContent('label[for=bk-time]')).trim()) && (await p.textContent('#reqForm h3')) === 'Book a visit');
    const today = await p.getAttribute('#bk-date', 'min');
    ok('it opens on the first day with free times', (await p.inputValue('#bk-date')) > today && await count(p, '#bk-time option[data-id]') === 3);
    ok('no phone number: nothing is sent', (await p.fill('#bk-name', 'Ann'), /phone/i.test(await press(p, 'phone')) && posts.length === 0));
    await fill(p);
    let t = await press(p, '^Booked');
    ok('a saved booking says so, with the day and time', /^Booked: AC repair, .+ at 1:00/.test(t));
    ok('and links to their ticket', /\/ticket\/b\.1\.2\.3$/.test(await p.getAttribute('#bk-msg a', 'href')));
    ok('the phone and address went with it', posts[0].phone === '3055550100' && posts[0].address === '1 Palm Ave' && posts[0].requestId.length === 32);
    await p.waitForFunction(() => document.querySelectorAll('#bk-time option[data-id]').length === 2);
    ok('and the time is gone from the list', true); await p.close();

    p = await open('taken'); await ready(p); await fill(p); t = await press(p, 'taken');
    await p.waitForFunction(() => document.querySelectorAll('#bk-time option[data-id]').length === 2);
    ok('a time someone just took: says so, offers the rest, keeps what they typed', /just taken/.test(t) && !/Booked/.test(t) && await p.inputValue('#bk-name') === 'Ann Lee'); await p.close();

    p = await open('lost'); await ready(p); await fill(p); t = await press(p, 'could not confirm');
    ok('a lost answer never says "booked", and gives the phone number', /could not confirm/.test(t) && !/^Booked/.test(t) && await count(p, '#bk-msg a[href^="tel:"]') === 1);
    t = await press(p, '^Booked');
    ok('pressing again books once, with the same request id', /^Booked/.test(t) && posts.length === 2 && posts[0].requestId === posts[1].requestId && booked.size === 1); await p.close();

    p = await open('odd'); await ready(p); await fill(p); t = await press(p, 'not booked');
    ok('an answer that does not say "booked" is not a booking', /not booked/.test(t)); await p.close();
    p = await open('limit'); await ready(p); await fill(p); t = await press(p, 'not booked');
    ok('a refusal says so and gives the phone number', /not booked/.test(t) && await count(p, '#bk-msg a[href^="tel:"]') === 1); await p.close();

    for (const m of ['down', 'calendar']) {
      p = await open(m); await p.waitForTimeout(1200);
      ok(`Mercelo ${m === 'down' ? 'down' : "can't read the calendar"}: the request form is back as built`, await count(p, '#bk-time option') === 5 && await count(p, '#bk-choice option') === 4 && !(await p.isDisabled('#bk-time')) && (await p.textContent('#reqForm button[type=submit]')) === 'Request this visit' && (await p.textContent('#reqForm h3')) === 'Request a visit' && /Arrival window/.test(await p.textContent('label[for=bk-time]')));
      await p.close();
    }
  } catch (e) { bad++; console.error(e); } finally {
    if (browser) await browser.close(); for (const s of [a, b]) if (s) { s.closeAllConnections(); s.close(); }
    fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(dist, { recursive: true, force: true });
  }
  console.log(`\n${n - bad}/${n} checks passed.`);
  process.exit(bad ? 1 : 0);
})();
