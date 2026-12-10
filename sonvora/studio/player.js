// The studio's own player: the artist hears their songs where they manage them.
// Recordings are private, so each one plays from a short-lived signed link to the artist's own file
// (storage policy "recordings: artist reads own files"); a file picked for upload plays from this
// device before anything is sent. One <audio> for the whole studio, a bar along the bottom while a
// song is loaded, and the song's measured loudness bars (tracks.peaks) as a waveform that fills as it
// plays. No waveform is drawn when none was measured: nothing here is invented.
(function (root) {
  'use strict';
  const audio = new Audio();
  audio.preload = 'none';
  let now = null, bar = null, resolve = null;
  const buttons = [], waves = [];
  const urls = new Map();
  const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const ICON = {
    play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  };

  // where a song's sound comes from: set once by the studio (a signed link for a stored recording)
  function init(fn) { resolve = fn; }
  async function urlOf(t) {
    if (t.url) return t.url;
    const hit = urls.get(t.id);
    if (hit && hit.until > Date.now()) return hit.url;
    const url = resolve ? await resolve(t) : null;
    if (url) urls.set(t.id, { url, until: Date.now() + 50 * 60 * 1000 });
    return url;
  }

  function buildBar() {
    if (bar) return bar;
    bar = el('section', 'sp-bar'); bar.setAttribute('aria-label', 'Player'); bar.hidden = true;
    bar.innerHTML = '<button class="sp-btn sp-toggle" type="button" aria-label="Play">' + ICON.play + '</button>'
      + '<span class="sp-art art is-empty" aria-hidden="true"></span>'
      + '<span class="sp-info"><span class="sp-title"></span><span class="sp-sub"></span></span>'
      + '<span class="sp-time"><span class="sp-at">0:00</span><input class="sp-seek" type="range" min="0" max="1000" value="0" aria-label="Position in the song"><span class="sp-len">0:00</span></span>'
      + '<button class="sp-close" type="button" aria-label="Close the player"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
      + '<p class="sp-msg" role="status"></p>';
    document.body.append(bar);
    const seek = bar.querySelector('.sp-seek');
    let dragging = false;
    bar.querySelector('.sp-toggle').addEventListener('click', toggle);
    bar.querySelector('.sp-close').addEventListener('click', () => { audio.pause(); now = null; bar.hidden = true; document.body.classList.remove('has-player'); sync(); });
    seek.addEventListener('input', () => { dragging = true; if (audio.duration) bar.querySelector('.sp-at').textContent = mmss(seek.value / 1000 * audio.duration); });
    seek.addEventListener('change', () => { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; dragging = false; });
    audio.addEventListener('timeupdate', () => {
      progress();
      if (!audio.duration || dragging) return;
      seek.value = Math.round(audio.currentTime / audio.duration * 1000);
      bar.querySelector('.sp-at').textContent = mmss(audio.currentTime);
      bar.querySelector('.sp-len').textContent = mmss(audio.duration);
    });
    ['play', 'pause', 'ended', 'waiting', 'playing'].forEach((ev) => audio.addEventListener(ev, sync));
    audio.addEventListener('error', () => { if (now && audio.src) { now.loading = false; now.failed = true; audio.pause(); say('This recording could not play here. Please try again.'); sync(); } });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && now && !/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); }
    });
    return bar;
  }
  const say = (t) => { if (bar) bar.querySelector('.sp-msg').textContent = t || ''; };

  function sync() {
    const playing = !!now && !now.failed && !audio.paused && !audio.ended;
    if (bar) {
      bar.classList.toggle('is-loading', !!now && now.loading);
      const b = bar.querySelector('.sp-toggle');
      b.innerHTML = playing ? ICON.pause : ICON.play; b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    for (let i = buttons.length - 1; i >= 0; i--) {
      const x = buttons[i];
      if (!x.node.isConnected) { buttons.splice(i, 1); continue; }
      const on = !!now && x.id === now.id;
      x.node.classList.toggle('is-playing', on && playing);
      x.node.classList.toggle('is-loading', on && now.loading);
      x.node.innerHTML = on && playing ? ICON.pause : ICON.play;
      x.node.setAttribute('aria-label', (on && playing ? 'Pause ' : 'Play ') + x.title);
    }
    progress();
  }
  function progress() {
    const f = now && audio.duration ? audio.currentTime / audio.duration : 0;
    for (let i = waves.length - 1; i >= 0; i--) {
      const x = waves[i];
      if (!x.node.isConnected) { waves.splice(i, 1); continue; }
      x.node.style.setProperty('--p', now && x.id === now.id ? f.toFixed(4) : '0');
    }
  }

  async function play(t, from) {
    buildBar(); say('');
    if (now && now.id === t.id && audio.src && !now.failed) { if (from != null && audio.duration) audio.currentTime = from * audio.duration; if (audio.paused) audio.play(); else if (from == null) audio.pause(); return; }
    audio.pause();
    now = { id: t.id, loading: true };
    bar.hidden = false; document.body.classList.add('has-player');
    bar.querySelector('.sp-title').textContent = t.title || 'Untitled';
    bar.querySelector('.sp-sub').textContent = t.sub || '';
    bar.querySelector('.sp-len').textContent = mmss(t.duration_sec);
    bar.querySelector('.sp-at').textContent = '0:00';
    bar.querySelector('.sp-seek').value = 0;
    const art = bar.querySelector('.sp-art'); art.textContent = ''; art.classList.toggle('is-empty', !t.cover_url);
    if (t.cover_url) { const i = el('img'); i.alt = ''; i.src = t.cover_url; art.append(i); }
    sync();
    const mine = now;
    let url = null;
    try { url = await urlOf(t); } catch { url = null; }
    if (now !== mine) return;
    if (!url) { now.loading = false; say(navigator.onLine === false ? "You're offline." : 'This recording could not load. Please try again.'); sync(); return; }
    audio.src = url;
    if (from != null) audio.addEventListener('loadedmetadata', () => { if (audio.duration) audio.currentTime = from * audio.duration; }, { once: true });
    try { await audio.play(); } catch { /* the error event says why */ }
    if (now === mine) { now.loading = false; sync(); }
  }
  function toggle() { if (!now || !audio.src) return; if (audio.paused) audio.play(); else audio.pause(); }

  // a round play button for one song
  function button(t, cls) {
    const b = el('button', 'sp-btn' + (cls ? ' ' + cls : '')); b.type = 'button';
    b.innerHTML = ICON.play; b.setAttribute('aria-label', 'Play ' + (t.title || 'this recording'));
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); play(t); });
    buttons.push({ id: t.id, title: t.title || 'this recording', node: b });
    if (now && now.id === t.id) sync();
    return b;
  }

  // the song's own loudness bars, two copies: the played one is revealed as it plays. Click to play
  // from that point. Null when the song has no measured peaks.
  function wave(t, cls, most) {
    let p = t.peaks;
    if (!Array.isArray(p) || p.length < 16) return null;
    // a small waveform keeps fewer, wider bars (each the loudest of its stretch) so it still reads as bars
    if (most && p.length > most) { const k = p.length / most; p = Array.from({ length: most }, (_, i) => Math.max(...p.slice(Math.floor(i * k), Math.max(Math.floor(i * k) + 1, Math.floor((i + 1) * k))).map(Number))); }
    let bars = '';
    p.forEach((v, i) => { const h = Math.max(2, (Number(v) || 0) * 0.36); bars += '<rect x="' + (i * 3) + '" y="' + (20 - h / 2).toFixed(1) + '" width="2" height="' + h.toFixed(1) + '" rx="1"/>'; });
    const svg = '<svg viewBox="0 0 ' + (p.length * 3 - 1) + ' 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + bars + '</svg>';
    const w = el('div', 'sp-wave' + (cls ? ' ' + cls : ''));
    w.innerHTML = '<div class="sp-wave-base">' + svg + '</div><div class="sp-wave-played">' + svg + '</div>';
    w.style.setProperty('--p', '0');
    w.addEventListener('click', (e) => {
      const r = w.getBoundingClientRect();
      play(t, Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
    });
    waves.push({ id: t.id, node: w });
    if (now && now.id === t.id) progress();
    return w;
  }

  // a file picked for upload: it plays from this device, nothing is sent
  function local(file, info) {
    const prev = urls.get('local');
    if (prev) URL.revokeObjectURL(prev.url);
    const url = URL.createObjectURL(file);
    urls.set('local', { url, until: Infinity });
    if (now && now.id === 'local') { audio.pause(); now = null; }
    return { id: 'local', url, title: (info && info.title) || file.name, sub: 'On this device · not uploaded yet', peaks: info && info.peaks, duration_sec: info && info.duration };
  }

  root.SVPlayer = { init, play, button, wave, local, mmss };
})(window);
