#!/usr/bin/env node
/* Render every Artist Studio and sign-in state against a fake client (tests/fake-client.js),
   at 400 and 1280 wide, and fail on any page error, sideways scroll or missing heading.
     node sonvora/tests/states.js            build first: node sonvora/build.js
     SHOTS=dir node sonvora/tests/states.js  also save a screenshot of each state
   The data below is a test fixture: it exists only in this browser and is never published. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const root = path.resolve(__dirname, '../../dist/sonvora');
const fake = fs.readFileSync(path.join(__dirname, 'fake-client.js'), 'utf8');
const shots = process.env.SHOTS;
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const base = { id: 'SV-1001', title: 'Night Drive', status: 'submitted', created_at: ago(0.1), duration_sec: 201, genre: 'Electronic', file_path: 'x/a.wav', allow_online_video: true, allow_monetized: false, allow_commercial: false };
const profile = { artist_name: 'Test Artist', instagram: 'testartist', onboarded_at: ago(3) };
const D = (d) => ago(d);

const scenarios = {
  'new-artist':   { hash: '#profile', profile: { artist_name: '' }, expect: '#p-h' },
  'empty-home':   { hash: '', profile, expect: '#first-drop' },
  'upload':       { hash: '#upload', profile, tracks: [base], expect: '#u-h' },
  'screening':    { hash: '', profile, tracks: [base], screening: [{ track_id: 'SV-1001', status: 'running', created_at: ago(0.1), started_at: ago(0.05) }], expect: '#h-h' },
  'many':         { hash: '', profile, expect: '#h-h', tracks: [
    { ...base, id: 'SV-1004', title: 'Paper Lanterns', status: 'changes_requested', reviewer_note: 'The last 20 seconds clip. Could you send a version with a little more headroom?', reviewed_at: ago(1) },
    { ...base, id: 'SV-1003', title: 'Low Tide', status: 'approved', reviewed_at: ago(2) },
    { ...base, id: 'SV-1002', title: 'Glass Hours', status: 'live', reviewed_at: ago(9), live_at: ago(8) },
    { ...base, id: 'SV-1001', title: 'Night Drive', status: 'in_review' }],
    events: [
      { type: 'download', at: D(6), track_id: 'SV-1002', payload: { creatorId: 'C1', licenseId: 'L1' } },
      { type: 'download', at: D(5), track_id: 'SV-1002', payload: { creatorId: 'C2', licenseId: 'L2' } },
      { type: 'placement', at: D(5), track_id: 'SV-1002', payload: { creatorId: 'C1', platform: 'tiktok', videoId: 'a', evidence: 'audio_match', category: 'Travel' } },
      { type: 'placement', at: D(4), track_id: 'SV-1002', payload: { creatorId: 'C2', platform: 'youtube', videoId: 'b', evidence: 'reported', category: 'Film' } },
      { type: 'snapshot', at: D(3), payload: { platform: 'tiktok', videoId: 'a', views: 1840 } },
      { type: 'snapshot', at: D(3), payload: { platform: 'youtube', videoId: 'b', views: 420 } },
      { type: 'referral', at: D(2), payload: { target: 'instagram', visitor: 'v1' } }] },
  'song-changes': { hash: '#song/SV-1004', profile, expect: '#s-h', tracks: [{ ...base, id: 'SV-1004', title: 'Paper Lanterns', status: 'changes_requested', reviewer_note: 'The last 20 seconds clip. Could you send a version with a little more headroom?', reviewed_at: ago(1) }], screening: [{ track_id: 'SV-1004', status: 'done', finished_at: ago(1.5) }] },
  'song-approved': { hash: '#song/SV-1003', profile, expect: '#s-h', tracks: [{ ...base, id: 'SV-1003', title: 'Low Tide', status: 'approved', reviewed_at: ago(2) }], screening: [{ track_id: 'SV-1003', status: 'done', finished_at: ago(2.5) }] },
  'song-declined': { hash: '#song/SV-1005', profile, expect: '#s-h', tracks: [{ ...base, id: 'SV-1005', title: 'Borrowed Light', status: 'declined', reviewer_note: 'Parts of this recording match a released song we could not confirm you own.', reviewed_at: ago(1) }], screening: [{ track_id: 'SV-1005', status: 'done', finished_at: ago(1.5) }] },
  'song-live':    { hash: '#song/SV-1002', profile: { ...profile, slug: 'test-artist' }, expect: '#s-h', tracks: [{ ...base, id: 'SV-1002', title: 'Glass Hours', status: 'live', reviewed_at: ago(9), live_at: ago(8) }], screening: [{ track_id: 'SV-1002', status: 'done', finished_at: ago(9.5) }] },
  'account':      { hash: '#account', profile, expect: '#set-account' },
  // after the banner and pinned-song update: both switch on
  'settings-profile-banner': { hash: '#settings/profile', profile: { ...profile, slug: 'test-artist', bio: 'Fixture bio.', genre: 'Electronic', location: 'Test City', banner_url: null, featured_track: 'SV-1001' }, tracks: [{ ...base, status: 'live' }], expect: '#ep-banner-actions:not([hidden])' },
  'settings-profile': { hash: '#settings/profile', profile: { ...profile, slug: 'test-artist', bio: 'Fixture bio.', genre: 'Electronic', location: 'Test City' }, tracks: [{ ...base, status: 'live' }], expect: '#set-profile' },
  'settings-links': { hash: '#settings/links', profile: { ...profile, youtube: '@fixture', website: 'https://example.com' }, expect: '#set-links' },
  'load-fail':    { hash: '', profile, fail: { tracks: { message: 'boom', status: 500 } }, expect: '#load-fail' },
};

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(root, p), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
}).listen(0);

(async () => {
  const port = srv.address().port, b = await chromium.launch(); let failed = 0;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const run = async (name, url, sc, expect) => {
    for (const w of [400, 1280]) {
      const ctx = await b.newContext({ viewport: { width: w, height: w === 400 ? 860 : 900 } }), t = await ctx.newPage();
      const errs = []; t.on('pageerror', (e) => errs.push(e.message));
      await t.route(/fonts\.g|supabase\.co/, (r) => r.abort());
      await t.addInitScript(`window.__SONVORA_SCENARIO = ${JSON.stringify(sc)};\n${fake}`);
      await t.goto(`http://localhost:${port}/${url}`);
      const ok = await t.waitForSelector(`${expect}:not([hidden])`, { state: 'visible', timeout: 4000 }).then(() => true, () => false);
      await t.waitForTimeout(400);
      const wide = await t.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      const bad = [!ok && `${expect} never showed`, wide && 'scrolls sideways', ...errs].filter(Boolean);
      console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name} @${w}${bad.length ? ': ' + bad.join('; ') : ''}`);
      failed += bad.length ? 1 : 0;
      if (shots) await t.screenshot({ path: path.join(shots, `${name}-${w}.png`), fullPage: true });
      await ctx.close();
    }
  };
  for (const [name, sc] of Object.entries(scenarios)) await run(name, 'studio/' + sc.hash, sc, sc.expect);
  await run('sign-in', 'start.html', { user: null }, '#h-choose');
  await run('sign-in-expired-link', 'start.html#error_code=otp_expired', { user: null }, '#note');
  await b.close(); srv.close();
  console.log(failed ? `${failed} state(s) failed` : 'every state rendered');
  process.exit(failed ? 1 : 0);
})();
