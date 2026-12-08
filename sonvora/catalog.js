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
    // the demo preview build (config demo: true, never on the live site) draws sample covers in the browser
    if (url && (COVER_HOST.test(url) || (cfg.demo === true && /^data:image\//.test(url)))) { var i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = url; i.onerror = function () { i.remove(); c.classList.add('is-empty'); }; c.appendChild(i); }
    else c.classList.add('is-empty');
    return c;
  };
  var handleUrl = function (p, h) {
    if (!h) return null; h = h.replace(/^@/, '');
    return p === 'instagram' ? 'https://instagram.com/' + encodeURIComponent(h) : p === 'tiktok' ? 'https://www.tiktok.com/@' + encodeURIComponent(h) : null;
  };

  /* ---------- the player: one audio element for the whole page, docked at the bottom */
  var audio = new Audio(), dock = null, now = null, rows = [], queue = [], part = null;
  audio.preload = 'none';
  function buildDock() {
    if (dock) return dock;
    dock = el('section', 'dock'); dock.setAttribute('aria-label', 'Player'); dock.hidden = true;
    dock.innerHTML = '<button class="dock-play" type="button" aria-label="Play"><span class="i-play" aria-hidden="true"></span></button>'
      + '<a class="dock-info"><span class="dock-title"></span><span class="dock-by"></span><canvas class="dock-viz" width="168" height="48" aria-hidden="true"></canvas></a>'
      + '<div class="dock-time"><span class="dock-at">0:00</span><input class="dock-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="dock-len">0:00</span></div>'
      + '<a class="btn btn-small dock-get">Download</a>'
      + '<p class="dock-msg" role="status"></p>';
    document.body.appendChild(dock); document.body.classList.add('has-dock');
    // the page knows how tall the player is, so scrolling, focus and messages keep clear of it
    var root = document.documentElement, measure = function () { root.style.setProperty('--dock-h', dock.hidden ? '0px' : dock.offsetHeight + 'px'); };
    if (window.ResizeObserver) new ResizeObserver(measure).observe(dock); measure();
    var seek = dock.querySelector('.dock-seek'), dragging = false;
    dock.querySelector('.dock-play').addEventListener('click', function () { toggle(); });
    seek.addEventListener('input', function () { dragging = true; if (audio.duration) dock.querySelector('.dock-at').textContent = mmss(seek.value / 1000 * audio.duration); });
    seek.addEventListener('change', function () { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; dragging = false; });
    audio.addEventListener('loadedmetadata', function () { if (seekTo != null && audio.duration) { audio.currentTime = seekTo * audio.duration; } seekTo = null; });
    audio.addEventListener('timeupdate', function () {
      progress();
      // a highlight being previewed stops at its end
      if (part && now && now.id === part.id && audio.currentTime >= part.to) { audio.pause(); part = null; document.dispatchEvent(new CustomEvent('sonvora:part', { detail: 'end' })); }
      if (part) document.dispatchEvent(new CustomEvent('sonvora:part', { detail: audio.currentTime }));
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
  /* ---------- the player's waveform: thin white bars that move with the song as it plays.
     It reads the real sound through the browser's audio analyser (the song files are served with the
     headers that allow it). If the analyser hears nothing (an old browser, a blocked file), the bars
     follow the song's stored loudness and tempo instead. Still when paused; still for anyone who asked
     for reduced motion. Nothing else on the page moves. */
  var vizFrame = 0, ctx = null, analyser = null, bins = null, quiet = 0;
  function hear() {
    // the analyser is joined only once the audio context is running, so the song can never go silent
    if (analyser || !(window.AudioContext || window.webkitAudioContext)) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      var join = function () {
        if (analyser || ctx.state !== 'running') return;
        var src = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser(); analyser.fftSize = 128; analyser.smoothingTimeConstant = 0.72;
        src.connect(analyser); analyser.connect(ctx.destination);
        bins = new Uint8Array(analyser.frequencyBinCount);
      };
      if (ctx.state === 'running') join(); else ctx.resume().then(join).catch(function () {});
    } catch (e) { analyser = null; }
  }
  var BARS = 28, level = new Array(BARS).fill(0);
  function drawViz() {
    var c = dock && dock.querySelector('.dock-viz'); if (!c) return;
    var g = c.getContext('2d'), w = c.width, h = c.height, s = now && now.song, t = audio.currentTime, heard = false;
    if (analyser && bins) {
      analyser.getByteFrequencyData(bins);
      var sum = 0; for (var k = 0; k < bins.length; k++) sum += bins[k];
      heard = sum > 0; quiet = heard ? 0 : quiet + 1;
    }
    for (var i = 0; i < BARS; i++) {
      var v;
      if (heard) {
        // low to high frequencies, mirrored from the centre so the shape stays calm
        var j = Math.min(bins.length - 1, Math.floor(Math.abs(i - BARS / 2) / (BARS / 2) * bins.length * 0.55));
        v = bins[j] / 255;
      } else {
        // the stored loudness at this moment, lifted on each beat of the song's tempo
        var p = s && s.peaks, d = audio.duration || s && s.duration_sec || 1, lv = 0.5;
        if (p && p.length) lv = (p[Math.min(p.length - 1, Math.floor(t / d * p.length))] || 50) / 100;
        var bpm = s && s.bpm >= 50 && s.bpm <= 220 ? s.bpm : 96, beat = Math.exp(-4 * ((t * bpm / 60) % 1));
        v = lv * (0.35 + 0.65 * beat) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + t * 3.1)));
      }
      level[i] += (v - level[i]) * 0.35;
    }
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    var bw = w / BARS;
    for (var b = 0; b < BARS; b++) {
      var bh = Math.max(h * 0.08, level[b] * h);
      g.globalAlpha = 0.55 + 0.45 * level[b];
      g.fillRect(b * bw + bw * 0.3, (h - bh) / 2, bw * 0.4, bh);
    }
    g.globalAlpha = 1;
    vizFrame = requestAnimationFrame(drawViz);
  }
  function vizSync(playing) {
    if (dock) dock.classList.toggle('is-live', playing);
    if (playing && !reduce.matches) { if (!vizFrame) vizFrame = requestAnimationFrame(drawViz); }
    else if (vizFrame) { cancelAnimationFrame(vizFrame); vizFrame = 0; }
  }

  function sync() {
    var playing = !audio.paused && !audio.ended;
    vizSync(playing);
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
    // browsers only start audio analysis inside a tap or click: wake it here, join it once the file loads
    try { if (!reduce.matches && (window.AudioContext || window.webkitAudioContext)) { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(function () {}); } } catch (e) {}
    buildDock(); say('');
    if (part && part.id !== song.id) part = null;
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
      if (!audio.crossOrigin) audio.crossOrigin = 'anonymous';
      audio.src = r.url; hear(); audio.play().then(function () { mine.played(song); }, function () { sync(); });
    }).catch(function () { now.loading = false; say(navigator.onLine === false ? "You're offline." : 'That song could not play. Please try again.'); sync(); });
  }
  // bring an element fully above the player (used after a control starts playback)
  function clearOfDock(node) {
    requestAnimationFrame(function () {
      if (!dock || dock.hidden || !node) return;
      // where the player rests once it has slid in (its entrance moves it, so measure its box, not its position)
      var r = node.getBoundingClientRect(), gap = parseFloat(getComputedStyle(dock).bottom) || 12, limit = innerHeight - dock.offsetHeight - gap - 16;
      if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: reduce.matches ? 'auto' : 'smooth' });
    });
  }
  // play one part of a song (a highlight preview): from and to are seconds
  function playPart(song, from, to) {
    part = { id: song.id, from: from, to: to };
    if (now && now.id === song.id && audio.src && audio.duration) { audio.currentTime = from; audio.play(); return; }
    seekTo = song.duration_sec ? from / song.duration_sec : null;
    if (now && now.id === song.id) now = null; // a song still loading starts again at the part
    play(song);
  }
  function stopPart() { if (part) { part = null; if (!audio.paused) audio.pause(); } }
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
    var w = opts.noWave ? null : wave(s, 'peaks-row');
    if (!w) li.classList.add('no-wave');
    li.append(art, main, w || el('span', 'peaks peaks-row is-none'), len);
    // a straight way to the download: the song's own page, at its download box (no account needed)
    // the tools at the end of a row: save, the download (wider screens; it is also in the menu), more
    var tools = el('span', 'song-tools');
    tools.append(saveBtn(s));
    if (opts.get) {
      var get = el('a', 'song-get'); get.href = 'track.html?id=' + encodeURIComponent(s.id) + '#get';
      get.setAttribute('aria-label', 'Download ' + s.title);
      get.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>';
      li.classList.add('has-get'); tools.append(get);
    }
    tools.append(moreBtn(s));
    li.classList.add('has-tools'); li.appendChild(tools);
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


  /* ---------- this device's own library: saved songs, followed artists, recently played.
     Kept in this browser only (no account, nothing sent), so it is never shown as a public count. */
  var KEYS = { saved: 'sonvora.saved', following: 'sonvora.following', recent: 'sonvora.recent' };
  function load(k) { try { var v = JSON.parse(localStorage.getItem(KEYS[k]) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function keep(k, v) { try { localStorage.setItem(KEYS[k], JSON.stringify(v)); } catch (e) {} document.dispatchEvent(new CustomEvent('sonvora:library', { detail: k })); }
  function slim(s) { return { id: s.id, title: s.title, artist_name: s.artist_name, artist_slug: s.artist_slug, genre: s.genre || null, bpm: s.bpm || null, duration_sec: s.duration_sec || null, cover_url: s.cover_url || null }; }
  var mine = {
    saved: function () { return load('saved'); },
    isSaved: function (id) { return load('saved').some(function (x) { return x.id === id; }); },
    save: function (s, on) {
      var l = load('saved').filter(function (x) { return x.id !== s.id; });
      if (on) l.unshift(slim(s)); keep('saved', l.slice(0, 500)); paintSaves(s.id);
    },
    following: function () { return load('following'); },
    isFollowing: function (slug) { return load('following').some(function (x) { return x.slug === slug; }); },
    follow: function (slug, name, on, photo) {
      var l = load('following').filter(function (x) { return x.slug !== slug; });
      if (on) l.unshift({ slug: slug, name: name, photo: typeof photo === 'string' && photo.length < 400000 ? photo : null }); keep('following', l.slice(0, 500));
    },
    recent: function () { return load('recent'); },
    played: function (s) { var l = load('recent').filter(function (x) { return x.id !== s.id; }); l.unshift(slim(s)); keep('recent', l.slice(0, 30)); }
  };
  function paintSaves(id) {
    var on = mine.isSaved(id);
    document.querySelectorAll('[data-save]').forEach(function (b) {
      if (b.getAttribute('data-save') !== id) return;
      b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', (on ? 'Remove from saved: ' : 'Save: ') + b.getAttribute('data-title'));
    });
  }
  var HEART = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg>';
  var DOTS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>';
  function saveBtn(s, cls) {
    var b = el('button', cls || 'song-save'); b.type = 'button'; b.innerHTML = HEART;
    b.setAttribute('data-save', s.id); b.setAttribute('data-title', s.title);
    var on = mine.isSaved(s.id); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', (on ? 'Remove from saved: ' : 'Save: ') + s.title);
    b.addEventListener('click', function () {
      var now = !mine.isSaved(s.id); mine.save(s, now);
      b.classList.remove('is-pop'); void b.offsetWidth; if (now) b.classList.add('is-pop');
      toast(now ? 'Saved on this device.' : 'Removed from saved.', now ? null : function () { mine.save(s, true); });
    });
    return b;
  }

  /* ---------- a short message at the bottom, with Undo where something was taken away */
  var toastEl = null, toastTimer = 0;
  function toast(msg, undo) {
    if (!toastEl) { toastEl = el('div', 'toast'); toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    clearTimeout(toastTimer); toastEl.textContent = ''; toastEl.append(el('span', null, msg));
    if (undo) { var u = el('button', 'toast-undo', 'Undo'); u.type = 'button'; u.addEventListener('click', function () { undo(); hideToast(); }); toastEl.append(u); }
    toastEl.classList.add('is-on'); toastTimer = setTimeout(hideToast, undo ? 5000 : 2600);
  }
  function hideToast() { if (toastEl) toastEl.classList.remove('is-on'); }

  /* ---------- the song menu: a sheet from the bottom on a phone, a small panel by the button elsewhere */
  var sheet = null, sheetFrom = null;
  function share(s) {
    var url = new URL('track.html?id=' + encodeURIComponent(s.id), location.href).href;
    if (navigator.share) return navigator.share({ title: s.title + ' by ' + s.artist_name + ' on SONVORA', url: url }).catch(function () {});
    return (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('Link copied.'); }, function () { toast(url); });
  }
  function songMenu(s, from) {
    if (!sheet) {
      sheet = el('dialog', 'opts'); sheet.setAttribute('aria-label', 'Song options'); document.body.appendChild(sheet);
      sheet.addEventListener('click', function (e) { if (e.target === sheet) closeMenu(); });
      sheet.addEventListener('close', function () { if (sheetFrom && document.contains(sheetFrom)) sheetFrom.focus(); });
    }
    sheetFrom = from; sheet.textContent = '';
    var head = el('div', 'opts-head'), art = cover(s, 'opts-art'), t = el('div', 'opts-id');
    t.append(el('p', 'opts-title', s.title), el('p', 'opts-by', s.artist_name)); head.append(art, t);
    var ul = el('ul', 'opts-list');
    function item(label, icon, act, href) {
      var li = el('li'), x = el(href ? 'a' : 'button', 'opts-item'); if (href) x.href = href; else x.type = 'button';
      x.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icon + '</svg>';
      x.append(el('span', null, label)); if (act) x.addEventListener('click', function () { closeMenu(); act(); });
      li.append(x); ul.append(li);
    }
    var saved = mine.isSaved(s.id);
    item(saved ? 'Remove from saved' : 'Save', '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>', function () { mine.save(s, !saved); toast(saved ? 'Removed from saved.' : 'Saved on this device.', saved ? function () { mine.save(s, true); } : null); });
    item('Download free', '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', null, 'track.html?id=' + encodeURIComponent(s.id) + '#get');
    item('Find similar songs', '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4M8.5 11h5M11 8.5v5"/>', null, 'discover.html?like=' + encodeURIComponent(s.id));
    item('Go to the artist', '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>', null, 'artist.html?a=' + encodeURIComponent(s.artist_slug));
    item('Song page and credit', '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', null, 'track.html?id=' + encodeURIComponent(s.id));
    item(navigator.share ? 'Share' : 'Copy link', '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v6h14v-6"/>', function () { share(s); });
    var close = el('button', 'opts-close', 'Close'); close.type = 'button'; close.addEventListener('click', closeMenu);
    sheet.append(head, ul, close);
    sheet.classList.toggle('is-pop', matchMedia('(min-width: 720px)').matches);
    sheet.style.top = sheet.style.left = '';
    sheet.showModal();
    if (sheet.classList.contains('is-pop') && from) {
      var r = from.getBoundingClientRect(), w = sheet.offsetWidth, h = sheet.offsetHeight;
      sheet.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
      sheet.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
    }
    var first = sheet.querySelector('.opts-item'); if (first) first.focus();
  }
  function closeMenu() { if (sheet && sheet.open) sheet.close(); }
  function moreBtn(s) {
    var b = el('button', 'song-more'); b.type = 'button'; b.innerHTML = DOTS;
    b.setAttribute('aria-label', 'More options: ' + s.title); b.setAttribute('aria-haspopup', 'dialog');
    b.addEventListener('click', function () { songMenu(s, b); });
    return b;
  }

  window.SVCatalog = { rpc: rpc, listen: listen, count: count, play: play, toggle: toggle, songRow: songRow, songCard: songCard, wave: wave, seekable: seekable, download: download, licenceText: licenceText, saveText: saveText, cover: cover, mmss: mmss, handleUrl: handleUrl, el: el, reduce: reduce, playPart: playPart, stopPart: stopPart, clearOfDock: clearOfDock, mine: mine, saveBtn: saveBtn, moreBtn: moreBtn, songMenu: songMenu, toast: toast, share: share };
})();
