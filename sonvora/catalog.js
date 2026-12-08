/* SONVORA's public side: the catalogue, the player that stays at the bottom, and downloads.
   No account needed. Everything here reads the public functions (live songs only) and the listen
   edge function (short-lived signed links). Nothing private is reachable from this file. */
(function () {
  var cfg = window.SONVORA || {};
  var api = cfg.supabaseUrl;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function rpc(name, args) {
    return fetch(api + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: cfg.supabaseKey, Authorization: 'Bearer ' + cfg.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    }).then(function (r) { if (!r.ok) throw new Error('rpc ' + r.status); return r.json(); });
  }
  function listen(body) {
    return fetch(api + '/functions/v1/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  // a count for the artist's PULSE (a profile visit, a click out); it must never slow the page or the link.
  // It carries no browser code: a visit is counted once per tab session, and the server keeps no identifier.
  function count(body) {
    try {
      if (body.action === 'visit') { var k = 'sonvora.visited.' + body.artist; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); }
      fetch(api + '/functions/v1/listen', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(function () {});
    } catch (e) {}
  }
  // a creator code, made only when someone downloads: a random id this browser keeps, so an artist can
  // count distinct creators. The server stores it only as a keyed hash; it is still personal data.
  function creator() {
    try {
      var k = 'sonvora.creator', v = localStorage.getItem(k);
      if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now().toString(16)).replace(/[^a-f0-9-]/gi, ''); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return null; }
  }

  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var mmss = function (s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  // artwork only when the artist uploaded it; otherwise a plain placeholder, never generated art
  var COVER_HOST = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/covers\//;
  var cover = function (s, cls) {
    var c = el('span', (cls || 'song-art') + ' art'); c.setAttribute('aria-hidden', 'true');
    var url = s && s.cover_url;
    if (url && COVER_HOST.test(url)) { var i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = url; i.onerror = function () { i.remove(); c.classList.add('is-empty'); }; c.appendChild(i); }
    else c.classList.add('is-empty');
    return c;
  };
  var handleUrl = function (p, h) {
    if (!h) return null; h = h.replace(/^@/, '');
    return p === 'instagram' ? 'https://instagram.com/' + encodeURIComponent(h) : p === 'tiktok' ? 'https://www.tiktok.com/@' + encodeURIComponent(h) : null;
  };

  /* ---------- the player: one audio element for the whole page, docked at the bottom */
  var audio = new Audio(), dock = null, now = null, rows = [], queue = [];
  audio.preload = 'none';
  function buildDock() {
    if (dock) return dock;
    dock = el('section', 'dock'); dock.setAttribute('aria-label', 'Player'); dock.hidden = true;
    dock.innerHTML = '<button class="dock-play" type="button" aria-label="Play"><span class="i-play" aria-hidden="true"></span></button>'
      + '<a class="dock-info"><span class="dock-title"></span><span class="dock-by"></span></a>'
      + '<div class="dock-time"><span class="dock-at">0:00</span><input class="dock-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="dock-len">0:00</span></div>'
      + '<a class="btn btn-small dock-get">Download</a>'
      + '<p class="dock-msg" role="status"></p>';
    document.body.appendChild(dock); document.body.classList.add('has-dock');
    var seek = dock.querySelector('.dock-seek'), dragging = false;
    dock.querySelector('.dock-play').addEventListener('click', function () { toggle(); });
    seek.addEventListener('input', function () { dragging = true; if (audio.duration) dock.querySelector('.dock-at').textContent = mmss(seek.value / 1000 * audio.duration); });
    seek.addEventListener('change', function () { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; dragging = false; });
    audio.addEventListener('loadedmetadata', function () { if (seekTo != null && audio.duration) { audio.currentTime = seekTo * audio.duration; } seekTo = null; });
    audio.addEventListener('timeupdate', function () {
      progress();
      if (!audio.duration || dragging) return;
      seek.value = Math.round(audio.currentTime / audio.duration * 1000);
      dock.querySelector('.dock-at').textContent = mmss(audio.currentTime);
      dock.querySelector('.dock-len').textContent = mmss(audio.duration);
    });
    ['play', 'pause', 'ended', 'waiting', 'playing'].forEach(function (ev) { audio.addEventListener(ev, sync); });
    // a list keeps playing: the next song starts when one ends
    audio.addEventListener('ended', function () {
      var i = queue.findIndex(function (q) { return now && q.id === now.id; });
      if (i >= 0 && i + 1 < queue.length) play(queue[i + 1]);
    });
    audio.addEventListener('error', function () { say('That song could not play. Please try again.'); sync(); });
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && now && !/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); }
    });
    return dock;
  }
  function say(t) { if (dock) dock.querySelector('.dock-msg').textContent = t || ''; }
  /* ---------- the page moves with the song: the background art breathes on the beat while music plays.
     The beat comes from the song's own tempo (BPM) and its strength from its loudness shape (the
     same peaks the waveform draws), so nothing reads the audio stream itself. Off for anyone who
     asked for reduced motion. */
  var pulseFrame = 0, root = document.documentElement;
  function pulse() {
    var s = now && now.song, t = audio.currentTime, d = audio.duration || 0, level = 0.6;
    if (s && s.peaks && s.peaks.length > 1 && d) {
      var x = Math.min(1, t / d) * (s.peaks.length - 1), i = Math.floor(x), f = x - i;
      level = Math.min(1, ((s.peaks[i] || 0) * (1 - f) + (s.peaks[Math.min(i + 1, s.peaks.length - 1)] || 0) * f) / 100);
    }
    var bpm = s && s.bpm >= 50 && s.bpm <= 220 ? s.bpm : 0;
    // a sharp lift on each beat that falls away before the next; with no tempo, a slow breath
    var beat = bpm ? Math.exp(-5 * ((t * bpm / 60) % 1)) : 0.5 + 0.5 * Math.sin(t * Math.PI / 2);
    root.style.setProperty('--beat', (beat * (0.35 + 0.65 * level)).toFixed(3));
    root.style.setProperty('--level', level.toFixed(3));
    pulseFrame = requestAnimationFrame(pulse);
  }
  function pulseSync(playing) {
    var on = playing && !reduce.matches;
    document.body.classList.toggle('is-listening', on);
    if (on && !pulseFrame) pulseFrame = requestAnimationFrame(pulse);
    if (!on && pulseFrame) { cancelAnimationFrame(pulseFrame); pulseFrame = 0; root.style.setProperty('--beat', '0'); root.style.setProperty('--level', '0'); }
  }

  function sync() {
    var playing = !audio.paused && !audio.ended;
    pulseSync(playing);
    if (dock) {
      dock.classList.toggle('is-playing', playing);
      dock.classList.toggle('is-loading', !!now && now.loading);
      var b = dock.querySelector('.dock-play'); b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    rows.forEach(function (r) {
      var on = now && r.id === now.id;
      r.node.classList.toggle('is-current', !!on);
      r.btn.classList.toggle('is-playing', !!on && playing);
      r.btn.setAttribute('aria-label', (on && playing ? 'Pause ' : 'Play ') + r.title);
    });
  }
  function play(song, list) {
    if (list) queue = list;
    buildDock(); say('');
    if (now && now.id === song.id) return toggle();
    now = { id: song.id, loading: true, song: song }; audio.pause();
    dock.hidden = false;
    dock.querySelector('.dock-title').textContent = song.title;
    dock.querySelector('.dock-by').textContent = song.artist_name;
    dock.querySelector('.dock-info').href = 'track.html?id=' + encodeURIComponent(song.id);
    dock.querySelector('.dock-get').href = 'track.html?id=' + encodeURIComponent(song.id) + '#get';
    // on the song's own page the button jumps to its download box (phone.css shows it only on a phone,
    // where that box is far below the waveform)
    var here = /track\.html$/.test(location.pathname) && new URLSearchParams(location.search).get('id') === song.id;
    var get = dock.querySelector('.dock-get');
    get.hidden = false; get.classList.toggle('is-here', here);
    if (here) get.href = '#get';
    dock.querySelector('.dock-len').textContent = mmss(song.duration_sec);
    sync();
    listen({ track: song.id, action: 'play' }).then(function (r) {
      if (!now || now.id !== song.id) return;
      now.loading = false;
      if (!r.url) { say(r._status === 429 ? 'Too many plays from here just now. Please wait a minute.' : r._status === 404 ? 'This song is no longer available.' : 'That song could not play. Please try again.'); sync(); return; }
      audio.src = r.url; audio.play().catch(function () { sync(); });
    }).catch(function () { now.loading = false; say(navigator.onLine === false ? "You're offline." : 'That song could not play. Please try again.'); sync(); });
  }
  function toggle() { if (!now || !audio.src) return; if (audio.paused) audio.play(); else audio.pause(); }

  /* ---------- a waveform: the artist's own loudness bars, measured on their device at upload.
     Two copies of the same bars; the played one is revealed as the song plays. None when unknown. */
  var waves = [], seekTo = null;
  function wave(s, cls) {
    if (!s.peaks || s.peaks.length < 16) return null;
    var n = s.peaks.length, bars = '';
    s.peaks.forEach(function (v, i) { var h = Math.max(2, v * 0.36); bars += '<rect x="' + (i * 3) + '" y="' + (20 - h / 2).toFixed(1) + '" width="2" height="' + h.toFixed(1) + '" rx="1"/>'; });
    var svg = '<svg viewBox="0 0 ' + (n * 3 - 1) + ' 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + bars + '</svg>';
    var w = el('div', 'peaks' + (cls ? ' ' + cls : ''));
    w.innerHTML = '<div class="peaks-base">' + svg + '</div><div class="peaks-played">' + svg + '</div>';
    w.style.setProperty('--p', '0');
    waves.push({ id: s.id, node: w });
    return w;
  }
  function progress() {
    var f = now && audio.duration ? audio.currentTime / audio.duration : 0;
    waves.forEach(function (x) { x.node.style.setProperty('--p', now && x.id === now.id ? f.toFixed(4) : '0'); });
  }
  // the song page's waveform is also a way in: click a point to play from there
  function seekable(w, s) {
    w.classList.add('is-seekable');
    w.addEventListener('click', function (e) {
      var r = w.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (now && now.id === s.id && audio.duration) { audio.currentTime = f * audio.duration; if (audio.paused) audio.play(); progress(); }
      else { seekTo = f; play(s); }
    });
  }

  /* ---------- a row in a list of songs */
  function songRow(s, opts) {
    opts = opts || {};
    var li = el('li', 'song-row');
    var btn = el('button', 'play-btn'); btn.type = 'button'; btn.innerHTML = '<span class="i-play" aria-hidden="true"></span>';
    btn.setAttribute('aria-label', 'Play ' + s.title);
    btn.addEventListener('click', function () { play(s, opts.list); });
    // the cover holds the play button, so it must not be hidden from screen readers
    var art = cover(s); art.removeAttribute('aria-hidden'); art.appendChild(btn);
    var main = el('a', 'song-main'); main.href = 'track.html?id=' + encodeURIComponent(s.id);
    main.append(el('span', 'song-title', s.title), el('span', 'song-by', opts.noArtist ? [s.genre, s.bpm ? Math.round(s.bpm) + ' BPM' : null].filter(Boolean).join(' · ') || ' ' : s.artist_name));
    var len = el('span', 'song-len', mmss(s.duration_sec));
    li.append(art, main, opts.noWave ? el('span', 'peaks peaks-row is-none') : (wave(s, 'peaks-row') || el('span', 'peaks peaks-row is-none')), len);
    // a straight way to the download: the song's own page, at its download box (no account needed)
    if (opts.get) {
      var get = el('a', 'song-get'); get.href = 'track.html?id=' + encodeURIComponent(s.id) + '#get';
      get.setAttribute('aria-label', 'Download ' + s.title);
      get.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>';
      li.classList.add('has-get'); li.appendChild(get);
    }
    rows.push({ id: s.id, node: li, btn: btn, title: s.title });
    return li;
  }

  /* ---------- a card on a sideways shelf: the cover, a round play button, the title and the artist */
  function songCard(s, opts) {
    opts = opts || {};
    var li = el('li', 'card-song');
    var art = cover(s, 'cs-art');
    if (art.classList.contains('is-empty')) {
      // no cover from the artist: the song's own waveform on a plain tile (it fills as the song plays),
      // or its first letter when there is no waveform. Never a made-up picture.
      var shape = wave(s, 'cs-wave');
      if (shape) art.appendChild(shape); else art.setAttribute('data-letter', (s.title.trim()[0] || '').toUpperCase());
      art.style.setProperty('--tone', String(12 + (Array.from(s.id).reduce(function (a, c) { return a + c.charCodeAt(0); }, 0) % 5) * 3) + '%');
    }
    var btn = el('button', 'cs-play'); btn.type = 'button'; btn.innerHTML = '<span class="i-play" aria-hidden="true"></span>';
    btn.setAttribute('aria-label', 'Play ' + s.title + ' by ' + s.artist_name);
    btn.addEventListener('click', function () { play(s, opts.list); });
    var t = el('a', 'cs-title', s.title); t.href = 'track.html?id=' + encodeURIComponent(s.id);
    var by = el('a', 'cs-by', s.artist_name); by.href = 'artist.html?a=' + encodeURIComponent(s.artist_slug);
    var top = el('div', 'cs-top'); top.append(art, btn);
    li.append(top, t, by);
    rows.push({ id: s.id, node: li, btn: btn, title: s.title });
    return li;
  }

  /* ---------- downloads: the uses asked for, the file, and a licence receipt to keep */
  function download(song, uses) {
    return listen({ track: song.id, action: 'download', uses: uses, creator: creator() }).then(function (r) {
      if (!r.url) {
        var msg = r._status === 429 ? 'Too many downloads from here just now. Please wait a few minutes.'
          : r._status === 403 ? 'The artist no longer allows one of those uses. Reload the page to see what they allow now.'
          : r._status === 404 ? 'This song is no longer available.' : 'The download did not start. Please try again.';
        throw new Error(msg);
      }
      var a = document.createElement('a'); a.href = r.url; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      return r.license;
    });
  }
  function licenceText(l) {
    return ['SONVORA LICENCE RECEIPT', '', 'Licence: ' + l.id, 'Issued: ' + new Date(l.issued_at).toUTCString(), 'Song: ' + l.title + ' (' + l.track + ')', 'Artist: ' + l.artist,
      l.artist_page ? 'Artist page: ' + l.artist_page : null, '', 'The artist allows you to:', l.uses.map(function (u) { return '  - ' + u; }).join('\n'), '',
      'Credit the artist wherever the music is used. Copy this credit:', '', l.credit, '',
      'These terms were the ones the artist set when you downloaded. They stay with this licence if the artist changes them later.'].filter(function (x) { return x !== null; }).join('\n');
  }
  function saveText(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  window.SVCatalog = { rpc: rpc, listen: listen, count: count, play: play, toggle: toggle, songRow: songRow, songCard: songCard, wave: wave, seekable: seekable, download: download, licenceText: licenceText, saveText: saveText, cover: cover, mmss: mmss, handleUrl: handleUrl, el: el, reduce: reduce };
})();
