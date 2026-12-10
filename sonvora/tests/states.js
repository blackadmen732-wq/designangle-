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
  'settings-links': { hash: '#settings/links', profile: { ...profile, youtube: '@fixture', website: 'https://example.com' }, expect: '#set-profile:not([hidden]) #st-links' },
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
  // act (optional): clicks and typing done after the page opens, before looking for `expect`
  const run = async (name, url, sc, expect, act) => {
    if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
    for (const w of [400, 1280]) {
      const ctx = await b.newContext({ viewport: { width: w, height: w === 400 ? 860 : 900 } }), t = await ctx.newPage();
      const errs = []; t.on('pageerror', (e) => errs.push(e.message));
      await t.route(/fonts\.g|supabase\.co/, (r) => r.abort());
      await t.addInitScript(`window.__SONVORA_SCENARIO = ${JSON.stringify(sc)};\n${fake}`);
      await t.goto(`http://localhost:${port}/${url}`);
      if (act) { await t.waitForTimeout(300); await act(t).catch((e) => errs.push('act: ' + e.message)); }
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
  // the review screen: the queue, appeals, and the three gates
  const queue = [{ id: 'SV-2001', title: 'Night Ferry', artist_name: 'Test Artist', artist_slug: 'test-artist', genre: 'Electronic', bpm: 118, duration_sec: 214, file_path: 'u/SV-2001.wav', created_at: ago(1), status: 'in_review', writes_composition: true, owns_recording: true, ai_use: 'assisted', ai_use_note: 'A plug-in suggested the drum pattern; I rewrote it.', allow_online_video: true, allow_monetized: true, allow_commercial: false, screening_status: 'done', evidence_band: 'inconclusive', evidence_label: null, evidence_reason: 'models_disagree', engine_version: '0.4.0', resubmitted: false },
    { id: 'SV-2002', title: 'Salt Roads', artist_name: 'Another Artist', artist_slug: 'another', genre: 'Folk', bpm: null, duration_sec: 187, file_path: 'u/SV-2002.wav', created_at: ago(0.5), status: 'submitted', writes_composition: true, owns_recording: true, ai_use: 'none', ai_use_note: null, allow_online_video: true, allow_monetized: false, allow_commercial: false, screening_status: 'failed', evidence_band: null, evidence_label: null, evidence_reason: null, engine_version: null, resubmitted: true }];
  const appeal = [{ appeal_id: 7, track_id: 'SV-1005', title: 'Borrowed Light', artist_name: 'Test Artist', message: 'I own this recording; I can send the session files.', created_at: ago(0.2), declined_note: 'Parts of this recording match a released song we could not confirm you own.', declined_at: ago(1), file_path: 'u/SV-1005.wav' }];
  const reviewer = { is_reviewer: { data: true, error: null }, review_queue: { data: queue, error: null }, review_appeals: { data: appeal, error: null } };
  await run('review-queue', 'studio/review.html', { rpc: reviewer }, '#rv-songs-list .rv-card');
  await run('review-trace-match', 'studio/review.html', { rpc: { ...reviewer, review_matches: { data: [{ track_id: 'SV-2001', earlier_track_id: 'SV-0900', earlier_title: 'Night Ferry', earlier_artist: 'Someone Else', earlier_received: ago(30), received: ago(1), found_at: ago(1) }], error: null } } }, '#rv-songs-list .rv-match');
  await run('review-appeals', 'studio/review.html#appeals', { rpc: reviewer }, '#rv-appeals-list .rv-card');
  await run('review-empty', 'studio/review.html', { rpc: { ...reviewer, review_queue: { data: [], error: null } } }, '#rv-songs-none');
  await run('review-not-reviewer', 'studio/review.html', { rpc: { is_reviewer: { data: false, error: null } } }, '#rv-gate');
  await run('review-not-switched-on', 'studio/review.html', { rpc: { is_reviewer: { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } } }, '#rv-gate');
  await run('review-signed-out', 'studio/review.html', { user: null }, '#rv-gate');
  await run('song-pick', 'studio/#song/SV-1002', { profile, tracks: [{ ...base, id: 'SV-1002', title: 'Glass Hours', status: 'live', highlight_start: 62, reviewed_at: ago(9), live_at: ago(8) }], screening: [] }, '#s-pick-field');
  // usage rights: eight permissions once the database has them, three before; defaults; credit terms before live
  const ready = { ...profile, default_uses: ['film', 'ai_visuals'] };
  const full = { ...base, id: 'SV-1003', title: 'Low Tide', status: 'approved', reviewed_at: ago(2), allow_film: true, allow_games: false, allow_ai_assisted: false, allow_ai_visuals: true, allow_modifications: false, attribution_terms: null };
  await run('song-rights-ready', 'studio/#song/SV-1003', { profile: ready, tracks: [full], screening: [] }, '#s-rights input[name=allow_ai_visuals]:checked');
  await run('song-rights-legacy', 'studio/#song/SV-1003', { profile, tracks: [{ ...base, id: 'SV-1003', status: 'approved', reviewed_at: ago(2) }], screening: [] }, '#s-rights input[name=allow_commercial]');
  await run('song-accept-credit-terms', 'studio/#song/SV-1003', { profile: ready, tracks: [full], screening: [] }, '#s-now input[type=checkbox]');
  await run('settings-rights', 'studio/#settings/rights', { profile: ready }, '#set-rights-pick input[name=allow_film]:checked');
  await run('pulse-licensed-for', 'studio/', { profile: ready, tracks: [{ ...base, status: 'live' }], events: [
    { type: 'download', at: ago(2), track_id: 'SV-1001', payload: { licenseId: 'LIC-A', creatorId: 'c1', uses: ['online_video', 'ai_visuals'] } },
    { type: 'download', at: ago(1), track_id: 'SV-1001', payload: { licenseId: 'LIC-B', creatorId: 'c2', uses: ['film'] } }] }, '#perf .perf-sec .bar-row');
  // age: asked once at profile setup or before the first upload; 16-17 waits for a guardian process
  const aged = (band, extra) => ({ ...profile, age_band: band, age_confirmed_at: band ? ago(1) : null, guardian_authorized_at: null, ...extra });
  await run('new-artist-age', 'studio/#profile', { profile: { ...aged(null), artist_name: '', onboarded_at: null } }, '#p-age input[value="18+"]');
  // collaborations: list, a conversation in production, final approval offers publishing, the send form
  const col = { id: 'c1', title: 'Night Drive', artist_name: 'Test Artist', file_path: 'u/abc.wav', file_sha256: 'a'.repeat(64), original_filename: 'night-drive.wav', mime: 'audio/wav', size_bytes: 4000000, about: 'A late-night demo. I hear strings in the second half.', created_at: ago(9), stage: 'production', release_date: null, track_id: null };
  const notes = [
    { id: 1, collab_id: 'c1', from_team: true, kind: 'stage', body: 'creative_review', created_at: ago(8) },
    { id: 2, collab_id: 'c1', from_team: true, kind: 'stage', body: 'production', created_at: ago(5) },
    { id: 3, collab_id: 'c1', from_team: true, kind: 'message', body: 'Love the hook. Could the second verse breathe a little more before the drop?', created_at: ago(5) },
    { id: 4, collab_id: 'c1', from_team: false, kind: 'recording', body: 'Here is a version with more space.', file_path: 'u/v2.wav', created_at: ago(3) },
    { id: 5, collab_id: 'c1', from_team: true, kind: 'preview', link: 'https://example.test/preview', created_at: ago(1) }];
  await run('collabs-list', 'studio/#collabs', { profile, tracks: [base], collabs: [col, { ...col, id: 'c2', title: 'Glass', stage: 'received', created_at: ago(1) }] }, '#cl-list li');
  await run('collab-production', 'studio/#collab/c1', { profile, tracks: [base], collabs: [col], notes }, '#cv-notes .is-team');
  await run('collab-ready', 'studio/#collab/c1', { profile, tracks: [base], collabs: [{ ...col, stage: 'final_approval', release_date: '2027-01-15' }], notes }, '#cv-publish:not([hidden]) #cv-publish-btn');
  await run('collab-send', 'studio/#collaborate', { profile, tracks: [], collabs: [] }, '#cn-form');
  await run('review-collabs', 'studio/review.html#collabs', { rpc: reviewer, collabs: [col, { ...col, id: 'c2', title: 'Glass', stage: 'received' }, { ...col, id: 'c3', title: 'Dawn', stage: 'final_approval', release_date: '2027-01-15' }], notes }, '#rv-collab-groups .rv-card select');
  // the two-step send: an error under the field that needs it, then step 2, then the name check
  const wav = (() => { const n = 8000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 8) * 8000), 44 + i * 2); return b; })();
  const sendSc = { profile, tracks: [], collabs: [] };
  await run('collab-send-needs-file', 'studio/#collaborate', sendSc, '#cn-file-err', (t) => t.click('#cn-next'));
  await run('collab-send-step-2', 'studio/#collaborate', sendSc, '#cn-s2:not([inert]) #cn-artist', async (t) => {
    await t.setInputFiles('#cn-file', { name: 'night-drive.wav', mimeType: 'audio/wav', buffer: wav });
    await t.waitForFunction(() => document.getElementById('cn-title').value !== '', null, { timeout: 4000 });
    await t.click('#cn-next'); await t.waitForTimeout(450);
  });
  await run('collab-send-needs-name', 'studio/#collaborate', { ...sendSc, profile: { ...profile, artist_name: '' } }, '#cn-artist-err', async (t) => {
    await t.setInputFiles('#cn-file', { name: 'night-drive.wav', mimeType: 'audio/wav', buffer: wav });
    await t.waitForFunction(() => document.getElementById('cn-title').value !== '', null, { timeout: 4000 });
    await t.click('#cn-next'); await t.waitForTimeout(450); await t.click('#cn-s2 button[type=submit]');
  });
  await run('collaborate-page', 'collaborate.html', { user: null }, '#go-email');
  // Google switched off in Supabase Auth: no Google button anywhere, email carries the whole flow
  const noGoogle = { google: false, email: true };
  await run('collaborate-page-email-only', 'collaborate.html', { user: null, providers: noGoogle }, '#go', async (t) => {
    await t.waitForTimeout(200);
    if (await t.isVisible('#go-email') || await t.isVisible('#go svg')) throw new Error('Google offered while switched off');
    if ((await t.textContent('#go-label')).trim() !== 'Send a song') throw new Error('button label');
  });
  await run('collab-hidden-before-migration', 'studio/#collabs', { profile, tracks: [base] }, '#h-h');
  // recap: a year from the artist's own events, with the Founding Artist 2027 mark; the founder dashboard
  const liveSong = { ...base, id: 'SV-1002', title: 'Glass Hours', status: 'live', live_at: '2026-10-03T10:00:00Z' };
  await run('recap-year', 'studio/#recap/2026', { profile, tracks: [liveSong], events: [
    { type: 'download', at: '2026-10-11T10:00:00Z', track_id: 'SV-1002', payload: { licenseId: 'L1', creatorId: 'c1', uses: ['online_video', 'film'] } },
    { type: 'download', at: '2026-11-01T10:00:00Z', track_id: 'SV-1002', payload: { licenseId: 'L2', creatorId: 'c2', uses: ['online_video'] } },
    { type: 'download', at: '2026-11-21T10:00:00Z', track_id: 'SV-1002', payload: { licenseId: 'L3', creatorId: 'c3', uses: ['online_video', 'ai_visuals'] } },
    { type: 'download', at: '2026-12-02T10:00:00Z', track_id: 'SV-1002', payload: { licenseId: 'L4', creatorId: 'c1', uses: ['monetized'] } }] }, '#rc-card .rc-badge');
  const stats = { from: '2026-01-01', to: '2028-01-01', registrations: 42, registrations_total: 42, artists_active: 17, songs_submitted: 31, songs_published: 24, songs_live: 22, downloads: 380, placements_verified: 12, placements_reported: 5, cinevora_seen: 900, cinevora_clicks: 61, cinevora_signups: 19, collaborations: 5, founding_artists: 14,
    months: [['2026-01',0,0,0],['2026-02',0,0,0],['2026-03',1,0,0],['2026-04',1,0,0],['2026-05',2,0,0],['2026-06',2,1,0],['2026-07',3,1,4],['2026-08',4,2,9],['2026-09',5,3,22],['2026-10',7,5,61],['2026-11',8,6,118],['2026-12',9,6,166]].map(([month, registrations, published, downloads]) => ({ month, registrations, published, downloads })) };
  await run('founder', 'studio/founder.html', { rpc: { founder_stats: { data: stats, error: null } } }, '#fd-months .chart-bar');
  await run('founder-not-founder', 'studio/founder.html', { rpc: { founder_stats: { data: null, error: { code: '42501', message: 'founders only' } } } }, '#fd-gate');
  // Google sign-in: name and photo come from the account, so the first visit opens the studio itself
  await run('google-first-visit', 'studio/', { profile: { ...profile, onboarded_at: null, avatar_url: null } }, '#v-home:not([hidden]) #steps:not([hidden])');
  await run('upload-asks-age', 'studio/#upload', { profile: aged(null), tracks: [base] }, '#u-age-body input[name=age_band]');
  await run('upload-under-18', 'studio/#upload', { profile: aged('16-17'), tracks: [base] }, '#u-age-body input[name=guardian]');
  await run('upload-guardian-agreed', 'studio/#upload', { profile: aged('16-17', { guardian_authorized_at: ago(1) }), tracks: [base] }, '#u-pick:not([hidden])');
  await run('upload-18', 'studio/#upload', { profile: aged('18+'), tracks: [base] }, '#u-h');
  // the agreement to the Terms, the Artist Agreement and the Privacy Notice comes before any upload
  await run('upload-asks-agreement', 'studio/#upload', { profile: { ...aged('18+'), terms_accepted_at: null, terms_version: null }, tracks: [base] }, '#u-agree:not([hidden]) input[name=agree]');
  await run('upload-agreed', 'studio/#upload', { profile: { ...aged('18+'), terms_accepted_at: '2026-12-10T10:00:00Z', terms_version: '2026-12-09-draft' }, tracks: [base] }, '#u-pick:not([hidden])');
  // TRACE: the recording's history, once the database has it
  const trace = [{ id: 1, track_id: 'SV-1001', kind: 'submitted', at: ago(5), data: { sha256: 'a84f92c7' + '0'.repeat(48) + 'e7d351b8', title: 'Night Drive' }, prev_hash: null, hash: 'h1' },
    { id: 2, track_id: 'SV-1001', kind: 'status', at: ago(4), data: { from: 'submitted', to: 'in_review' }, prev_hash: 'h1', hash: 'h2' },
    { id: 3, track_id: 'SV-1001', kind: 'permissions', at: ago(3), data: { before: { allow_film: false }, after: { allow_film: true } }, prev_hash: 'h2', hash: 'h3' }];
  await run('song-trace', 'studio/#song/SV-1001', { profile: ready, tracks: [{ ...base, status: 'live' }], screening: [], trace, rpc: { trace_verify: { data: [{ entries: 3, intact: true }], error: null } } }, '#s-trace .trace-log li');
  await run('settings-rights-off', 'studio/#settings/rights', { profile }, '#set-rights-off');
  await run('sign-in', 'start.html', { user: null }, '#google');
  await run('sign-in-code-wrong', 'start.html', { user: null }, '#code-status.err', async (t) => {
    await t.fill('#a-email', 'artist@example.test'); await t.click('#email-form button'); await t.waitForTimeout(300);
    await t.fill('#a-code', '000000'); await t.click('#code-form button');
  });
  await run('sign-in-email-only', 'start.html', { user: null, providers: { google: false, email: true } }, '#a-email', async (t) => {
    await t.waitForTimeout(200);
    if (await t.isVisible('#google') || await t.isVisible('#or')) throw new Error('Google offered while switched off');
  });
  await run('sign-in-expired-link', 'start.html#error_code=otp_expired', { user: null }, '#note');
  await b.close(); srv.close();
  console.log(failed ? `${failed} state(s) failed` : 'every state rendered');
  process.exit(failed ? 1 : 0);
})();
