/* SONVORA PREVIEW ONLY: demo songs so the pages can be seen full. Built in only by
   `DEMO=1 node sonvora/build.js` (into dist/sonvora-demo); the normal build never contains this file.
   Every artist and song below is made up and every page says so in a banner. Nothing is sent to the
   database: this answers the site's own calls in the browser. Sounds are generated here: a soft beat
   at each song's tempo, so the player, the waveform and the moving background can be tried. */
(function () {
  // the preview shows CINEVORA's early-access sign-up working (answered here, nothing is stored)
  if (window.SONVORA) window.SONVORA.cinevora = { waitlist: true, url: '' };
  var ARTISTS = [['Nora Vale', 'nora-vale', 'Ambient', 'Lisbon'], ['Kofi Mensah', 'kofi-mensah', 'Hip-hop', 'Accra'], ['The Paper Rooms', 'the-paper-rooms', 'Acoustic', 'Dublin'],
    ['Juno Park', 'juno-park', 'Electronic', 'Seoul'], ['Marisol Reyes', 'marisol-reyes', 'Cinematic', 'Mexico City'], ['Low Tide Club', 'low-tide-club', 'Lo-fi', 'Melbourne']];
  var TITLES = ['First Light', 'Paper Boats', 'Night Bus', 'Slow Orbit', 'Gold Hour', 'Static Bloom', 'Northbound', 'Glass Garden', 'Late Shift', 'Open Water',
    'Small Hours', 'Kite Season', 'Neon Rain', 'Morning Ferry', 'Halfway Home', 'Quiet Engines', 'Salt and Ash', 'Undertow', 'City Lights at Four in the Morning', 'Wild Air',
    'Soft Machines', 'Long Shadows', 'Afterglow', 'Field Notes'];
  var BPM = { Ambient: 72, 'Hip-hop': 88, Acoustic: 100, Electronic: 124, Cinematic: 90, 'Lo-fi': 80 };
  var day = 864e5, now = Date.now();
  var songs = TITLES.map(function (t, i) {
    var a = ARTISTS[i % ARTISTS.length], n = String(101 + i);
    return { id: 'SON-00' + n, title: t, artist_name: a[0], artist_slug: a[1], genre: a[2], bpm: BPM[a[2]] + (i % 3) * 2, duration_sec: 30,
      ai_use: 'none', allow_online_video: true, allow_monetized: i % 4 !== 3, allow_commercial: i % 3 === 0,
      allow_film: i % 2 === 0, allow_games: i % 5 !== 4, allow_ai_assisted: i % 3 !== 2, allow_ai_visuals: i % 4 === 0, allow_modifications: i % 6 === 0, instagram: a[1].replace(/-/g, ''), live_at: new Date(now - i * day).toISOString(),
      reviewed_at: new Date(now - i * day - day).toISOString(), downloads: (i * 37) % 211,
      peaks: Array.from({ length: 96 }, function (_, k) { return Math.round(28 + 62 * Math.abs(Math.sin(k * 0.17 + i) * Math.cos(k * 0.05 + i * 0.7))); }) };
  });
  // sample artwork for the preview only: abstract colour fields drawn here, so the layout can be judged
  // the way it will look once artists upload their own covers and photos. Never part of the live site.
  window.SONVORA.demo = true;
  var HUES = [[8, 70], [212, 65], [278, 55], [32, 80], [168, 50], [340, 65], [48, 85], [190, 60]];
  function art(seed, size, face) {
    var c = document.createElement('canvas'); c.width = c.height = size; var g = c.getContext('2d');
    var h = HUES[seed % HUES.length], h2 = HUES[(seed * 3 + 1) % HUES.length];
    var bg = g.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, 'hsl(' + h[0] + ' ' + h[1] + '% 18%)'); bg.addColorStop(1, 'hsl(' + h2[0] + ' ' + h2[1] + '% 42%)');
    g.fillStyle = bg; g.fillRect(0, 0, size, size);
    for (var i = 0; i < 5; i++) {
      var x = ((seed * 37 + i * 71) % 100) / 100 * size, y = ((seed * 53 + i * 29) % 100) / 100 * size, r = size * (0.18 + ((seed + i) % 5) * 0.08);
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'hsla(' + ((h[0] + i * 40) % 360) + ' 90% 65% / .55)'); rg.addColorStop(1, 'hsla(0 0% 0% / 0)');
      g.fillStyle = rg; g.fillRect(0, 0, size, size);
    }
    if (face) { // a silhouette for a sample artist photo
      g.fillStyle = 'rgba(8,8,8,.55)'; g.beginPath(); g.arc(size / 2, size * 0.42, size * 0.17, 0, 7); g.fill();
      g.beginPath(); g.ellipse(size / 2, size * 0.98, size * 0.36, size * 0.34, 0, 0, 7); g.fill();
    }
    return c.toDataURL('image/jpeg', 0.82);
  }
  songs.forEach(function (s, i) { if (i % 6 !== 5) s.cover_url = art(i + 3, 360); }); // a few stay without a cover, as in real life
  var faces = {}; ARTISTS.forEach(function (a, i) { if (i !== 2) faces[a[1]] = art(i * 5 + 11, 720, true); });
  // a made-up wide banner for the first artist only, so the preview shows a banner that is not their photo
  function banner() {
    var c = document.createElement('canvas'); c.width = 1500; c.height = 500; var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 1500, 500); bg.addColorStop(0, '#1b1b1b'); bg.addColorStop(1, '#3a3a3a'); g.fillStyle = bg; g.fillRect(0, 0, 1500, 500);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (var l = 0; l < 14; l++) { g.beginPath(); for (var x = 0; x <= 1500; x += 10) { var y = 250 + Math.sin(x / (90 + l * 9) + l) * (40 + l * 9); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    return c.toDataURL('image/jpeg', 0.82);
  }
  var bannerOne = banner();
  var artist = function (slug) {
    var a = ARTISTS.filter(function (x) { return x[1] === slug; })[0]; if (!a) return null;
    var mine = songs.filter(function (s) { return s.artist_slug === slug; });
    return { artist_name: a[0], slug: a[1], avatar_url: faces[a[1]] || null, genre: a[2], location: a[3], live_songs: mine.length,
      downloads: mine.reduce(function (n, s) { return n + s.downloads; }, 0), confirmed_videos: 0, instagram: a[1].replace(/-/g, ''), tiktok: null,
      youtube: null, spotify: null, website: null, bio: 'A made-up artist for the SONVORA preview. Real profiles show what the artist wrote here.', since: new Date(now - 60 * day).toISOString(),
      banner_url: a === ARTISTS[0] ? bannerOne : null, featured_track: a === ARTISTS[0] && mine[1] ? mine[1].id : null };
  };

  // 30 seconds of a soft kick on every beat under a quiet chord, as a WAV made in the browser
  function beat(bpm) {
    var rate = 22050, len = rate * 30, data = new Int16Array(len), spb = 60 / bpm;
    for (var i = 0; i < len; i++) {
      var t = i / rate, ph = t % spb, kick = Math.exp(-ph * 18) * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-ph * 30)) * ph);
      var pad = 0.12 * (Math.sin(2 * Math.PI * 220 * t) + 0.6 * Math.sin(2 * Math.PI * 277.2 * t) + 0.5 * Math.sin(2 * Math.PI * 329.6 * t)) * (0.6 + 0.4 * Math.sin(t * 0.7));
      data[i] = Math.max(-1, Math.min(1, 0.55 * kick + pad * 0.5)) * 32767 * 0.6;
    }
    var buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf), w = function (o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
    new Int16Array(buf, 44).set(data);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  var sounds = {};

  var real = window.fetch.bind(window), api = (window.SONVORA || {}).supabaseUrl || '';
  var reply = function (j, status) { return Promise.resolve(new Response(JSON.stringify(j), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); };
  window.fetch = function (url, opts) {
    url = String(url);
    if (!api || url.indexOf(api) !== 0) return real(url, opts);
    var body = {}; try { body = JSON.parse((opts && opts.body) || '{}'); } catch (e) {}
    if (/\/rpc\/public_songs$/.test(url)) {
      var list = body.p_artist ? songs.filter(function (s) { return s.artist_slug === body.p_artist; }) : songs.slice();
      if (body.p_sort === 'popular') list.sort(function (a, b) { return b.downloads - a.downloads; });
      var off = body.p_offset || 0; return reply(list.slice(off, off + (body.p_limit || 24)));
    }
    if (/\/rpc\/public_song$/.test(url)) return reply(songs.filter(function (s) { return s.id === body.p_id; }));
    if (/\/rpc\/public_artist$/.test(url)) { var a = artist(body.p_slug); return reply(a ? [a] : []); }
    if (/\/functions\/v1\/listen$/.test(url)) {
      if (body.action === 'play') { var s = songs.filter(function (x) { return x.id === body.track; })[0]; if (!s) return reply({}, 404); return reply({ url: sounds[s.id] || (sounds[s.id] = beat(s.bpm)), expires_in: 900 }); }
      if (body.action === 'download') return reply({ error: 'preview' }, 404);
      return reply({ ok: true });
    }
    if (/\/functions\/v1\/join$/.test(url)) return reply({ status: 'joined' }, 201);
    return reply({});
  };

  // every page says plainly that this is a preview with made-up music
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('p'); b.className = 'demo-flag';
    b.textContent = 'Preview with made-up demo songs. Nothing here is real or downloadable.';
    b.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:70;margin:0;padding:6px 12px;border-radius:999px;background:#fff;color:#080808;font:500 12px/1.3 system-ui,sans-serif;box-shadow:0 0 0 1px rgba(8,8,8,.2);pointer-events:none;max-width:calc(100% - 24px);text-align:center';
    document.body.appendChild(b);
  });
})();
