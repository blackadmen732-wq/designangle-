#!/usr/bin/env node
/* Render the public pages (home with songs, song page, artist page) against stubbed catalogue and
   listen responses, at 400 and 1280 wide. Fails on a page error, sideways scroll or a missing state.
   Also plays a song through the docked player and downloads one through to its licence receipt.
     node sonvora/build.js && node sonvora/tests/public.js
     SHOTS=dir node sonvora/tests/public.js     also save a screenshot of each state
     SNAP=1 node sonvora/tests/public.js        also save each state as a still page for tools/check.js
   Every song and artist below is a test fixture that exists only in this browser. It is never
   written to the database and never published. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const root = path.resolve(__dirname, '../../dist/sonvora');
const shots = process.env.SHOTS;
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
// a made-up loudness shape for fixture songs; real ones are measured from the artist's file
const fakePeaks = (seed) => Array.from({ length: 96 }, (_, i) => Math.round(30 + 60 * Math.abs(Math.sin(i * 0.21 + seed) * Math.cos(i * 0.057 + seed * 2))));
const song = (id, title, more) => ({ peaks: fakePeaks(id.length + Number(id.slice(-1))), id, title, artist_name: 'Test Artist', artist_slug: 'test-artist', duration_sec: 187, bpm: 96, genre: 'Electronic', ai_use: 'none',
  allow_online_video: true, allow_monetized: true, allow_commercial: false, live_at: ago(3), reviewed_at: ago(4), ...more });
const songs = [song('SON-00003', 'Fixture Song Three', { allow_film: true, allow_ai_visuals: true, instagram: 'testartist' }), song('SON-00002', 'Fixture Song Two', { genre: 'Ambient', bpm: 72 }), song('SON-00001', 'A Fixture Song With A Much Longer Title Than Usual', { genre: null, bpm: null, peaks: null })];
const artist = { artist_name: 'Test Artist', slug: 'test-artist', avatar_url: null, instagram: '@testartist', tiktok: 'testartist', spotify: null, youtube: null,
  website: 'https://example.com', bio: 'A fixture artist who exists only in this test.', genre: 'Electronic', location: 'Test City', live_songs: 3, downloads: 12, confirmed_videos: 0, since: ago(30) };
// an artist with nothing optional filled in, and one with more songs than a page holds
const bare = { artist_name: 'Bare Fixture', slug: 'bare', avatar_url: null, instagram: null, tiktok: null, spotify: null, youtube: null, website: null, bio: null, genre: null, location: null, live_songs: 1, downloads: 0, confirmed_videos: 0, since: ago(2) };
const many = Array.from({ length: 120 }, (_, i) => song('SON-' + String(200 + i).padStart(5, '0'), 'Fixture Track ' + (i + 1), { artist_name: 'Prolific Fixture', artist_slug: 'prolific' }));
const prolific = { ...bare, artist_name: 'Prolific Fixture', slug: 'prolific', live_songs: 120, downloads: 3400, confirmed_videos: 7, bio: 'Fixture with a long catalogue.' };

// one second of silence, so the player has something real to play
const wav = (() => { const n = 8000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return b; })();

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  if (p === '/audio.wav') { r.writeHead(200, { 'content-type': 'audio/wav' }); return r.end(wav); }
  if (p === '/file.wav') { r.writeHead(200, { 'content-type': 'audio/wav', 'content-disposition': 'attachment; filename="Test Artist - Fixture.wav"' }); return r.end(wav); }
  fs.readFile(path.join(root, p), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
}).listen(0);

// mode: 'live' (catalogue has songs), 'empty' (nothing live), 'down' (the API fails)
async function stub(page, port, mode, extra) {
  await page.route(/fonts\.g/, (r) => r.abort());
  // a case can switch on a setting the live config has off (CINEVORA's waitlist, its launch link)
  if (extra) await page.route(/\/config\.js$/, async (r) => {
    const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + '\n' + extra });
  });
  await page.route(/supabase\.co/, async (r) => {
    const u = r.request().url(), body = JSON.parse(r.request().postData() || '{}');
    const json = (status, j) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(j) });
    if (mode === 'down') return r.abort();
    if (u.includes('/rpc/public_songs')) {
      const list = body.p_artist === 'prolific' ? many : body.p_artist === 'bare' ? songs.slice(0, 1) : songs;
      const off = body.p_offset || 0, sorted = body.p_sort === 'popular' ? [...list].reverse() : list;
      return json(200, mode === 'empty' ? [] : sorted.slice(off, off + (body.p_limit || 24)));
    }
    if (u.includes('/rpc/public_song')) return json(200, mode === 'empty' ? [] : songs.filter((s) => s.id === body.p_id));
    if (u.includes('/rpc/public_artist')) return json(200, mode === 'empty' ? [] : body.p_slug === 'test-artist' ? [artist] : body.p_slug === 'bare' ? [bare] : body.p_slug === 'prolific' ? [prolific] : []);
    if (u.includes('/functions/v1/join')) {
      if (body.role === 'cinevora' && (!body.consent || Object.keys(body).some((k) => !['role', 'email', 'consent', 'source_track', 'source_place', 'source_start', 'source_end', 'website'].includes(k)))) {
        console.error('FAIL the CINEVORA form sent more than an email, consent and where it came from: ' + JSON.stringify(body)); process.exitCode = 1;
      }
      return json(201, { status: 'joined' });
    }
    if (u.includes('/functions/v1/listen')) {
      if (body.action === 'visit' || body.action === 'out') {
        // visits and clicks must carry no browser code: the privacy notice says none is kept
        if ('creator' in body) { console.error('FAIL a ' + body.action + ' count sent a creator code'); process.exitCode = 1; }
        return json(200, { ok: true });
      }
      if (body.action === 'play') return json(200, { url: `http://localhost:${port}/audio.wav`, expires_in: 900 });
      return json(200, { url: `http://localhost:${port}/file.wav`, expires_in: 600, license: { id: 'LIC-TEST0001', issued_at: new Date().toISOString(), track: body.track, title: 'Fixture Song Three', artist: 'Test Artist',
        artist_page: 'https://sonvora.vercel.app/artist.html?a=test-artist', uses: ['use in online videos'], attribution_required: true, credit: 'Music: Fixture Song Three\nArtist: Test Artist @testartist\nVia SONVORA\n#TestArtist #SONVORA' } });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

const cases = [
  { name: 'home-with-songs', url: '', mode: 'live', expect: '#finder:not([hidden]) .picks-genre:not([hidden])' },
  { name: 'home-search', url: '', mode: 'live', expect: '#songs li:only-child', act: async (t) => { await t.waitForSelector('#finder:not([hidden])'); await t.fill('#find-q', 'ambient'); await t.waitForTimeout(300); } },
  { name: 'home-use-filter', url: '', mode: 'live', expect: '#find-empty:not([hidden])', act: async (t) => { await t.waitForSelector('#finder:not([hidden])'); await t.click('[data-use=allow_commercial]'); } },
  // the shelves: sideways rows of live songs, a card that plays, and the hero search that leads to the list
  { name: 'home-shelves', url: '', mode: 'live', expect: '#shelves .card-song' },
  { name: 'home-shelf-play', url: '', mode: 'live', expect: '.dock.is-playing', act: async (t) => { await t.waitForSelector('.cs-play'); await t.locator('.cs-play').first().click({ force: true }); } },
  { name: 'home-hero-search', url: '', mode: 'live', expect: '#songs li:only-child', act: async (t) => { await t.waitForSelector('#hero-search:not([hidden])'); await t.fill('#hero-q', 'ambient'); await t.press('#hero-q', 'Enter'); await t.waitForTimeout(400); } },
  { name: 'home-empty', url: '', mode: 'empty', expect: 'body.no-songs #doors:not([hidden]) #creator-form', act: async (t) => {
    // nothing live: no empty song list and no links to empty pages; both doors are on the first screen,
    // the creators' email form in the hero and the artists' upload button beside it
    await t.waitForSelector('body.no-songs');
    const shown = await t.evaluate(() => [document.getElementById('listen').hidden, document.getElementById('listen-link').hidden, getComputedStyle(document.querySelector('.float-nav') || document.body).display]);
    if (!shown[0] || !shown[1]) throw new Error('an empty song list or the Discover link is still shown with no songs live');
    if (!(await t.$('#door-slot #primary-cta'))) throw new Error("the artists' button is not in its door");
    if (await t.isVisible('#creators')) throw new Error('the creators form is shown twice');
  } },
  { name: 'home-down', url: '', mode: 'down', expect: '#find-empty:not([hidden])' },
  { name: 'song', url: 'track.html?id=SON-00003', mode: 'live', expect: '#t-wave:not([hidden]) .peaks-big' },
  { name: 'song-no-wave', url: 'track.html?id=SON-00001', mode: 'live', expect: '#t-facts div', act: async (t) => { if (await t.$('.peaks-big')) throw new Error('a song without peaks drew a waveform'); } },
  { name: 'song-seek', url: 'track.html?id=SON-00003', mode: 'live', expect: '.dock:not([hidden])', act: async (t) => { await t.evaluate(() => document.querySelector('.peaks-big').scrollIntoView({ block: 'center' })); await t.waitForTimeout(700); const b = await (await t.$('.peaks-big')).boundingBox(); await t.mouse.click(b.x + 40, b.y + 20); } },
  { name: 'song-missing', url: 'track.html?id=SON-09999', mode: 'empty', expect: '#missing' },
  { name: 'song-offline', url: 'track.html?id=SON-00003', mode: 'down', expect: '#missing' },
  { name: 'artist', url: 'artist.html?a=test-artist', mode: 'live', expect: '#artist' },
  { name: 'artist-bare', url: 'artist.html?a=bare', mode: 'live', expect: '#artist' },
  { name: 'artist-many', url: 'artist.html?a=prolific', mode: 'live', expect: '#a-songs li:nth-child(100)', act: async (t) => { await t.click('#a-more'); } },
  { name: 'artist-popular', url: 'artist.html?a=prolific', mode: 'live', expect: '[data-sort=popular][aria-pressed=true]', act: async (t) => { await t.click('[data-sort=popular]'); } },
  // Discover: compact rows, the filters, the song menu, and the library kept on this device
  { name: 'discover', url: 'discover.html', mode: 'live', expect: '#d-songs li' },
  { name: 'discover-empty', url: 'discover.html', mode: 'empty', expect: '#d-empty-go:not([hidden])' },
  { name: 'discover-filters', url: 'discover.html', mode: 'live', expect: '#d-filters:not([hidden])', act: async (t) => { await t.click('#d-filters-btn'); } },
  { name: 'discover-menu', url: 'discover.html', mode: 'live', expect: '.opts[open]', act: async (t) => { await t.locator('#d-songs .song-more').first().click(); } },
  { name: 'discover-saved', url: 'discover.html', mode: 'live', expect: '.toast.is-on', act: async (t) => { await t.locator('#d-songs .song-save').first().click(); } },
  { name: 'discover-library', url: 'discover.html#library', mode: 'live', expect: '#l-saved-none:not([hidden])' },
  // HIGHLIGHTS: the picker shows on a song with a waveform, and moves by keyboard
  { name: 'song-highlight', url: 'track.html?id=SON-00003', mode: 'live', expect: '#hl:not([hidden])' },
  { name: 'song-highlight-moved', url: 'track.html?id=SON-00003', mode: 'live', expect: '#hl-strip[aria-valuenow]', act: async (t) => { await t.focus('#hl-strip'); await t.keyboard.press('PageUp'); } },
  { name: 'artist-missing', url: 'artist.html?a=nobody', mode: 'empty', expect: '#missing' },
  // the flows: play a song into the dock, and download one through to its receipt
  { name: 'song-playing', url: 'track.html?id=SON-00003', mode: 'live', expect: '.dock:not([hidden])', act: async (t) => { await t.click('#t-play'); } },
  { name: 'artist-playing', url: 'artist.html?a=test-artist', mode: 'live', expect: '.dock.is-playing', act: async (t) => { await t.click('#a-play'); } },
  { name: 'song-download-refused', url: 'track.html?id=SON-00003', mode: 'live', expect: '#get-status.err', act: async (t) => { await t.click('#get-btn'); } },
  { name: 'song-downloaded', url: 'track.html?id=SON-00003', mode: 'live', expect: '#receipt', act: async (t) => {
    await t.check('input[name=credit]'); const dl = t.waitForEvent('download', { timeout: 4000 }).catch(() => null); await t.click('#get-btn'); if (!(await dl)) throw new Error('no download started');
    const c = await t.textContent('#r-credit'); if (!/^Music: Fixture Song Three — @testartist\nMusic provided by SONVORA\n#SONVORA #SON00003$/.test(c)) throw new Error('credit was: ' + JSON.stringify(c));
    await t.click('.r-platform[data-p=youtube]'); const y = await t.textContent('#r-credit'); if (!/— Test Artist\n/.test(y)) throw new Error('YouTube credit used a handle the artist never gave: ' + y); } },
  // usage rights: all eight uses said plainly, the protected three, and credit always required
  { name: 'song-rights', url: 'track.html?id=SON-00003', mode: 'live', expect: '#t-rights .right.is-ok', act: async (t) => {
    const n = await t.$$eval('#t-rights .right', (x) => x.length), ok = await t.$$eval('#t-rights .right.is-ok', (x) => x.map((e) => e.querySelector('b').textContent));
    const never = await t.$$eval('#t-never li', (x) => x.length);
    if (n !== 8 || never !== 3) throw new Error(`rows ${n}, protected ${never}`);
    if (ok.join() !== 'Social media videos,Films and animations,Monetized content,AI-generated visuals') throw new Error('allowed shown: ' + ok);
    if (await t.$('input[name=use]')) throw new Error('creators still have to tick uses'); } },
  { name: 'song-ai-not-shown-allowed', url: 'track.html?id=SON-00002', mode: 'live', extra: '', expect: '#t-rights .right', act: async (t) => {
    if (await t.$('.right.is-ok .right-v')) { const a = await t.$$eval('.right.is-ok b', (x) => x.map((e) => e.textContent)); if (a.some((x) => /AI-generated/.test(x))) throw new Error('AI visuals shown allowed'); } } },
  { name: 'song-cinevora-not-allowed', url: 'track.html?id=SON-00002', mode: 'live', expect: '#hl:not([hidden])', act: async (t) => {
    await t.click('#hl-copy'); await t.waitForTimeout(300); if (await t.$('.cine-line:not([hidden])')) throw new Error('CINEVORA offered for a song whose artist does not allow AI-generated visuals'); } },
  { name: 'cinevora-carry-not-allowed', url: 'cinevora.html?track=SON-00002', mode: 'live', extra: 'window.SONVORA.cinevora = { waitlist: true };', expect: '#cv-carry:not([hidden])', act: async (t) => {
    const h = await t.textContent('#cv-carry-h'); if (!/can't come with you/.test(h)) throw new Error('carried a song without AI-visuals permission: ' + h); } },
  // CINEVORA: only at the moments someone is about to make something, never before or during
  { name: 'song-cinevora-not-yet', url: 'track.html?id=SON-00003', mode: 'live', expect: '#t-facts div', act: async (t) => {
    if (await t.$('.cine-moment, .cine-line:not([hidden])')) throw new Error('CINEVORA showed before anyone downloaded or chose a part'); } },
  { name: 'song-cinevora-after-download', url: 'track.html?id=SON-00003', mode: 'live', expect: '#receipt .cine-moment a.btn[href*="track=SON-00003"][href*="licence=LIC-"][href*="place=download"]', act: async (t) => {
    await t.check('input[name=credit]'); const dl = t.waitForEvent('download', { timeout: 4000 }).catch(() => null); await t.click('#get-btn'); await dl; } },
  { name: 'song-cinevora-after-highlight', url: 'track.html?id=SON-00003', mode: 'live', expect: '#hl-cine .cine-line[href*="place=highlight"][href*="start="]', act: async (t) => { await t.click('#hl-copy'); } },
  { name: 'song-cinevora-launched', url: 'track.html?id=SON-00003', mode: 'live', extra: "window.SONVORA.cinevora = { url: 'https://cinevora.example' };", expect: '#hl-cine a[href^="https://cinevora.example/?source=sonvora&track=SON-00003"]', act: async (t) => { await t.click('#hl-copy'); } },
  { name: 'cinevora-closed', url: 'cinevora.html', mode: 'live', extra: 'window.SONVORA.cinevora = { waitlist: false };', expect: '#cv-closed:not([hidden])' },
  { name: 'cinevora', url: 'cinevora.html', mode: 'live', expect: '#cv-form button[type=submit]' },
  { name: 'cinevora-carry', url: 'cinevora.html?source=sonvora&track=SON-00003&start=10&end=25&place=download', mode: 'live', extra: 'window.SONVORA.cinevora = { waitlist: true };', expect: '#cv-carry:not([hidden]) #cv-carry-times' },
  { name: 'cinevora-joined', url: 'cinevora.html?track=SON-00003&place=highlight', mode: 'live', extra: 'window.SONVORA.cinevora = { waitlist: true };', expect: '#cv-early-h:focus', act: async (t) => {
    await t.fill('#cv-form input[name=email]', 'someone@example.com'); await t.check('#cv-form input[name=consent]'); await t.click('#cv-form button[type=submit]'); } },
  { name: 'cinevora-refused', url: 'cinevora.html', mode: 'live', extra: 'window.SONVORA.cinevora = { waitlist: true };', expect: '#cv-status.err', act: async (t) => { await t.click('#cv-form button[type=submit]'); } },
  { name: 'cinevora-launched', url: 'cinevora.html?track=SON-00003', mode: 'live', extra: "window.SONVORA.cinevora = { url: 'https://cinevora.example' };", expect: '#cv-go[href^="https://cinevora.example/"]' },
  // the artist's page scrolled: the tabs stick and carry the name
  { name: 'artist-scrolled', url: 'artist.html?a=prolific', mode: 'live', expect: '#a-tabs.is-named', act: async (t) => { await t.evaluate(() => scrollTo(0, 900)); await t.waitForTimeout(400); } },
  // the phone menu open, on a dark page
  { name: 'artist-menu', url: 'artist.html?a=test-artist', mode: 'live', only: 400, expect: '#menu', act: async (t) => { await t.click('.menu-btn'); } },

];

// every piece of visible text against the colour actually behind it: below 4.5:1 fails (3:1 for large
// text), so "dark text on a dark button" can never ship again. Runs in the page.
function lowContrast() {
  const rgb = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, under) => { const a = top[3] === undefined ? 1 : top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)); };
  // the solid colour behind an element: its backgrounds, layered from the page up
  const behind = (el) => {
    const stack = []; let img = false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none' && !/^url\("data:image\/svg/.test(cs.backgroundImage)) img = true;
      const c = rgb(cs.backgroundColor); if (c && (c[3] === undefined || c[3] > 0)) stack.push(c);
      if (c && (c[3] === undefined || c[3] === 1)) break;
    }
    let col = [255, 255, 255]; for (const c of stack.reverse()) col = mix(c, col);
    return img ? null : col;
  };
  const out = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let tn; (tn = walk.nextNode());) {
    if (!tn.data.trim()) continue;
    const el = tn.parentElement; if (!el || el.closest('[hidden], .sr, .trap, [aria-hidden=true]')) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
    if (el.closest('.play-btn, .song-art, .song-cover')) continue; // over the artist's own image
    let op = 1; for (let n = el; n; n = n.parentElement) op *= +getComputedStyle(n).opacity; if (op < 0.4) continue; // disabled
    const bg = behind(el); if (!bg) continue;
    const fg = mix(rgb(cs.color), bg), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) out.add(`${ratio.toFixed(2)}:1 "${tn.data.trim().slice(0, 30)}"`);
  }
  return [...out].slice(0, 6);
}

(async () => {
  const port = srv.address().port, b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let failed = 0;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  for (const c of cases) for (const w of [400, 1280]) {
    if (c.only && c.only !== w) continue;
    const ctx = await b.newContext({ viewport: { width: w, height: w === 400 ? 860 : 900 }, acceptDownloads: true }), t = await ctx.newPage();
    const errs = []; t.on('pageerror', (e) => errs.push(e.message));
    await stub(t, port, c.mode, c.extra);
    await t.goto(`http://localhost:${port}/${c.url}`);
    try {
      if (c.act) { await t.waitForSelector('main:not([aria-busy]), #listen:not([hidden])', { timeout: 4000 }); await c.act(t); }
    } catch (e) { errs.push(e.message); }
    const ok = await t.waitForSelector(`${c.expect}:not([hidden])`, { state: 'attached', timeout: 4000 }).then(() => true, () => false);
    await t.waitForTimeout(500);
    const wide = await t.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const low = await t.evaluate(lowContrast);
    const bad = [!ok && `${c.expect} never showed`, wide && 'scrolls sideways', ...low.map((l) => 'low contrast ' + l), ...errs].filter(Boolean);
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${c.name} @${w}${bad.length ? ': ' + bad.join('; ') : ''}`);
    failed += bad.length ? 1 : 0;
    if (shots) await t.screenshot({ path: path.join(shots, `${c.name}-${w}.png`), fullPage: true });
    // SNAP=1 saves each rendered state as a still page beside the build, so tools/check.js can audit it
    if (process.env.SNAP && w === 400) fs.writeFileSync(path.join(root, `_snap-${c.name}.html`), await t.evaluate(() => {
      document.querySelectorAll('script').forEach((s) => s.remove()); document.documentElement.classList.remove('js');
      document.querySelectorAll('.dock').forEach((d) => d.style.animation = 'none'); return '<!DOCTYPE html>' + document.documentElement.outerHTML; }));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(failed ? `${failed} state(s) failed` : 'every public state rendered');
  process.exit(failed || process.exitCode ? 1 : 0);
})();
