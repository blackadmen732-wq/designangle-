(async () => {
  const C = window.SVCatalog, $ = (id) => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('id') || '';
  const done = () => { $('main').removeAttribute('aria-busy'); $('loading').hidden = true; };
  let s = null;
  try { s = /^[A-Z]{2,5}-[0-9]{1,8}$/.test(id) ? (await C.rpc('public_song', { p_id: id }))[0] : null; }
  catch { done(); $('missing').hidden = false; $('missing-h').textContent = navigator.onLine === false ? "You're offline." : 'This song did not load.'; $('missing').querySelector('.lede').textContent = 'Check your connection and reload the page.'; return; }
  done();
  if (!s) { $('missing').hidden = false; document.title = 'Not found · SONVORA'; return; }

  document.title = `${s.title} by ${s.artist_name} · SONVORA`;
  $('song').hidden = false;
  $('t-id').textContent = s.id;
  $('t-h').textContent = s.title;
  const a = $('t-artist'); a.textContent = s.artist_name; a.href = 'artist.html?a=' + encodeURIComponent(s.artist_slug);
  { const art = window.SVCatalog.cover(s, 'song-cover-art'); $('t-cover').prepend(art); }
  const facts = [['Length', C.mmss(s.duration_sec)], ['Tempo', s.bpm ? Math.round(s.bpm) + ' BPM' : null], ['Genre', s.genre],
    ['Made with AI', { none: 'No', assisted: 'In parts', generated: 'Mostly' }[s.ai_use]]].filter((f) => f[1]);
  for (const [k, v] of facts) { const d = document.createElement('div'); d.append(C.el('dt', null, k), C.el('dd', null, v)); $('t-facts').append(d); }
  const day = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  $('t-proof').textContent = `Written and owned by ${s.artist_name}, by their own declaration. Listened to by a SONVORA reviewer${s.reviewed_at ? ' on ' + day(s.reviewed_at) : ''} before it went live.`;

  // the big play button drives the same docked player as every list
  $('t-play').addEventListener('click', () => C.play(s));
  { const w = C.wave(s, 'peaks-big'); if (w) { C.seekable(w, s); $('t-wave').prepend(w); $('t-wave').hidden = false; } }

  // ---- HIGHLIGHTS: a fixed window; the song slides under it. Suggested moments come from the
  // artist's own waveform (and, once it exists, the artist's own pick), and are named for what they are.
  (() => {
    const dur = Number(s.duration_sec) || 0;
    if (dur < 20 || !s.peaks || s.peaks.length < 16) return;
    const box = $('hl'), strip = $('hl-strip'), frame = $('hl-frame'), dim = $('hl-dim'), lit = $('hl-lit'), head = $('hl-head');
    const P = s.peaks, N = P.length, at = (t) => P[Math.min(N - 1, Math.max(0, Math.floor(t / dur * N)))] || 0;
    const lens = [15, 30, 45, 60].filter((n) => n < dur);
    let len = lens.includes(30) ? 30 : lens[lens.length - 1], from = 0, playing = false, chosen = false;
    const X = window.SVCine;
    // the part the person chose, for the download moment; chosen once they hear, copy or share it
    window.SVHighlight = () => ({ from: Math.round(from), to: Math.round(from) + len, chosen });
    // CINEVORA, one quiet line, only after they have chosen and heard a part: never while it plays
    const offer = () => { chosen = true; if (X) X.afterHighlight($('hl-cine'), s, Math.round(from), Math.round(from) + len); };
    let W = 0, winW = 0, winL = 0, pps = 1; // strip width, window width and left, pixels per second
    const litCol = '#080808'; // the bars inside the white block

    // energy over a window, from the waveform: used to suggest moments, never shown as a fact about the music
    const energy = (t0) => { let e = 0, k = 0; for (let t = t0; t < t0 + len; t += dur / N) { e += at(t); k++; } return e / Math.max(1, k); };
    function moments() {
      const out = [], step = Math.max(1, dur / N), last = Math.max(0, dur - len);
      let loud = 0, loudE = -1, calm = null, calmE = Infinity, rise = null, riseD = 0;
      for (let t = 0; t <= last; t += step) {
        const e = energy(t); if (e > loudE) { loudE = e; loud = t; }
        if (t > dur * .05 && t < dur * .9 && e < calmE && e > 0) { calmE = e; calm = t; }
        if (t >= len / 2) { const d = e - energy(Math.max(0, t - len / 2)); if (d > riseD) { riseD = d; rise = t; } }
      }
      if (typeof s.highlight_start === 'number' && s.highlight_start >= 0 && s.highlight_start <= last) out.push(['Artist\'s pick', s.highlight_start]);
      out.push(['Loudest stretch', loud]);
      if (rise != null && riseD > 4) out.push(['Biggest rise', Math.max(0, rise - 2)]);
      if (calm != null && loudE - calmE > 6) out.push(['Calmest stretch', calm]);
      // drop any that land on almost the same part as one already listed
      return out.filter((m, i) => out.findIndex((x) => Math.abs(x[1] - m[1]) < len / 2) === i).map(([l, t]) => [l, Math.round(Math.min(last, t))]);
    }

    function size() {
      W = strip.clientWidth; winW = Math.max(120, Math.round(W * .36)); winL = Math.round((W - winW) / 2);
      frame.style.left = winL + 'px'; frame.style.width = winW + 'px';
      pps = winW / len;
      const total = Math.ceil(dur * pps), dpr = Math.min(2, devicePixelRatio || 1), H = strip.clientHeight;
      for (const c of [dim, lit]) { c.width = Math.min(30000, Math.round(total * dpr)); c.height = Math.round(H * dpr); c.style.width = total + 'px'; c.style.height = H + 'px'; }
      // thin bars at a fixed spacing, however long the song: 2px wide, 5px apart
      // the bars stay inside the block's height, so the block reads as one solid shape around them
      const draw = (c, col) => {
        const g = c.getContext('2d'), k = c.width / total; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, total, H); g.fillStyle = col;
        for (let x = 0; x < total; x += 5) { const v = at(x / pps), h = Math.max(3, Math.min(H * .66, v / 100 * H * .66)); g.beginPath(); g.roundRect ? g.roundRect(x, (H - h) / 2, 2, h, 1) : g.rect(x, (H - h) / 2, 2, h); g.fill(); }
      };
      // outside: dim white; inside the white block: black, as Instagram turns its bars inside the box
      draw(dim, document.documentElement.dataset.theme === 'light' ? 'rgba(8,8,8,.3)' : 'rgba(255,255,255,.34)'); draw(lit, litCol);
    }
    const clamp = () => { from = Math.max(0, Math.min(from, dur - len)); };
    function paint(snap) {
      clamp();
      const x = winL - from * pps;
      dim.style.transform = 'translateX(' + x + 'px)'; lit.style.transform = 'translateX(' + (x - winL) + 'px)';
      $('hl-map-sel').style.left = (from / dur * 100) + '%'; $('hl-map-sel').style.width = (len / dur * 100) + '%';
      const f = Math.round(from);
      $('hl-from').textContent = C.mmss(f); $('hl-to').textContent = C.mmss(f + len); $('hl-len').textContent = len + ' s';
      strip.setAttribute('aria-valuemin', '0'); strip.setAttribute('aria-valuemax', String(Math.floor(dur - len)));
      strip.setAttribute('aria-valuenow', String(f)); strip.setAttribute('aria-valuetext', C.mmss(f) + ' to ' + C.mmss(f + len));
      $('hl-lens').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.len === len)));
      $('hl-moments-list').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.t - from) < 1)));
      if (snap) from = f;
      const ln = $('hl-cine').firstChild; if (ln && X) ln.href = X.handoff(s, { from: f, to: f + len, place: 'highlight' });
    }
    function paintMoments() {
      const list = $('hl-moments-list'); list.textContent = '';
      const ms = moments();
      ms.forEach(([label, t]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'hl-moment'; b.dataset.t = t;
        b.append(C.el('span', 'hl-moment-l', label), C.el('span', 'hl-moment-t', C.mmss(t)));
        b.addEventListener('click', () => { from = t; strip.classList.add('is-gliding'); paint(true); setTimeout(() => strip.classList.remove('is-gliding'), 320); preview(); });
        list.append(b);
      });
      $('hl-moments').hidden = !ms.length;
      $('hl-moments-note').textContent = ms.some((m) => m[0] === 'Artist\'s pick') ? 'The artist chose their pick. The others are worked out from how loud the song is, so they are a starting point, not a verdict.' : 'Worked out from how loud the song is, so they are a starting point, not a verdict.';
    }

    // the block's colours come from the artist's own cover: the two strongest colours in it, left to right.
    // No cover, or a cover without colour, keeps the white block. Nothing is invented.
    function palette(img) {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 32, 32);
      let d; try { d = g.getImageData(0, 0, 32, 32).data; } catch { return null; }
      const B = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, sat = mx ? (mx - mn) / mx : 0;
        if (sat < .28 || v < .22) continue;
        let h = mx === mn ? 0 : mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; h = ((h * 60) + 360) % 360;
        const k = Math.floor(h / 30) % 12, w = sat * v; B[k].w += w; B[k].r += d[i] * w; B[k].g += d[i + 1] * w; B[k].b += d[i + 2] * w;
      }
      const order = B.map((x, k) => ({ ...x, k })).filter((x) => x.w > 4).sort((x, y) => y.w - x.w);
      if (!order.length) return null;
      const rgb = (x) => [x.r / x.w, x.g / x.w, x.b / x.w].map(Math.round);
      const a = order[0], far = order.find((x) => Math.min(Math.abs(x.k - a.k), 12 - Math.abs(x.k - a.k)) >= 2);
      const c1 = rgb(a), c2 = far ? rgb(far) : c1.map((v) => Math.round(v * .6));
      return [c1, c2];
    }
    function tint() {
      const url = s.cover_url, demo = (window.SONVORA || {}).demo === true;
      if (!url || !(/^https:\/\//.test(url) || (demo && /^data:image\//.test(url)))) return;
      const img = new Image(); img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        const p = palette(img); if (!p) return;
        const [c1, c2] = p;
        // the inside stays white with black bars; only the surrounding ring and the heard part take colour
        frame.classList.add('is-tinted'); frame.style.setProperty('--c1', 'rgb(' + c1 + ')'); frame.style.setProperty('--c2', 'rgb(' + c2 + ')');
      };
      img.src = url;
    }

    // lengths: the window stays the same size; the song zooms under it, centred on the same moment
    lens.forEach((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.dataset.len = n; b.textContent = n + 's';
      b.addEventListener('click', () => { const mid = from + len / 2; len = n; from = mid - len / 2; stop(); size(); paint(true); paintMoments(); });
      $('hl-lens').append(b);
    });

    // slide the song with a finger or the mouse; a flick keeps it gliding a little
    let drag = null, vel = 0, glide = 0;
    strip.addEventListener('pointerdown', (e) => {
      cancelAnimationFrame(glide); strip.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, from, t: performance.now(), lx: e.clientX }; vel = 0; strip.classList.add('is-moving');
    });
    strip.addEventListener('pointermove', (e) => {
      if (!drag) return; const now = performance.now();
      vel = (e.clientX - drag.lx) / Math.max(1, now - drag.t); drag.lx = e.clientX; drag.t = now;
      from = drag.from - (e.clientX - drag.x) / pps; paint();
    });
    const end = () => {
      if (!drag) return; drag = null; strip.classList.remove('is-moving');
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && Math.abs(vel) > .3) {
        let v = vel; const step = () => { v *= .92; from -= v * 16 / pps; paint(); if (Math.abs(v) > .02 && from > 0 && from < dur - len) glide = requestAnimationFrame(step); else { paint(true); if (playing) preview(); } };
        glide = requestAnimationFrame(step);
      } else { paint(true); if (playing) preview(); }
    };
    strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
    // the map above: tap anywhere to jump there
    $('hl-map').addEventListener('click', (e) => { const r = $('hl-map').getBoundingClientRect(); from = (e.clientX - r.left) / r.width * dur - len / 2; strip.classList.add('is-gliding'); paint(true); setTimeout(() => strip.classList.remove('is-gliding'), 320); if (playing) preview(); });
    strip.addEventListener('keydown', (e) => {
      const st = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
      if (st) { e.preventDefault(); from += st; paint(true); }
      else if (e.key === 'Home') { e.preventDefault(); from = 0; paint(true); }
      else if (e.key === 'End') { e.preventDefault(); from = dur; paint(true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playing ? stop() : preview(); }
    });

    // hear it: only this part plays, and a line crosses the window with the music
    function preview() { playing = true; chosen = true; C.playPart(s, from, from + len); $('hl-play-t').textContent = 'Stop'; $('hl-play').classList.add('is-playing'); box.classList.add('is-playing'); C.clearOfDock(box.querySelector('.hl-actions')); }
    function stop() { if (!playing) return; playing = false; C.stopPart(); $('hl-play-t').textContent = 'Preview this part'; $('hl-play').classList.remove('is-playing'); box.classList.remove('is-playing'); head.style.left = ''; frame.style.setProperty('--hp', '0'); }
    $('hl-play').addEventListener('click', () => (playing ? stop() : preview()));
    document.addEventListener('sonvora:part', (e) => {
      if (e.detail === 'end') { playing = true; stop(); offer(); return; }
      if (playing) { const f = Math.max(0, Math.min(1, (e.detail - from) / len)); head.style.left = (f * 100) + '%'; frame.style.setProperty('--hp', f.toFixed(4)); }
    });
    const link = () => { const u = new URL(location.href); u.searchParams.set('h', Math.round(from) + '-' + (Math.round(from) + len)); u.hash = 'hl'; return u.href; };
    $('hl-copy').addEventListener('click', () => {
      const f = Math.round(from), text = s.title + ' by ' + s.artist_name + ': ' + C.mmss(f) + ' to ' + C.mmss(f + len) + ' (' + len + ' seconds)';
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => C.toast('Times copied.'), () => C.toast(text));
      offer();
    });
    $('hl-share').addEventListener('click', () => {
      const url = link(), f = Math.round(from);
      if (navigator.share) navigator.share({ title: s.title + ' (' + C.mmss(f) + ' to ' + C.mmss(f + len) + ')', url }).catch(() => {});
      else (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => C.toast('Link to this part copied.'), () => C.toast(url));
    });

    // where to start: a shared link's part, else the artist's pick, else the loudest stretch
    const h = /^(\d+)-(\d+)$/.exec(new URLSearchParams(location.search).get('h') || '');
    box.hidden = false; size(); $('t-moment-top').hidden = false;
    if (h) { const l = lens.find((x) => x === +h[2] - +h[1]); if (l) len = l; size(); from = +h[1]; chosen = true; }
    else { const m = moments(); from = m.length ? m[0][1] : 0; }
    paint(true); paintMoments();
    tint();
    addEventListener('sonvora-theme', () => { size(); paint(true); });
    if (window.ResizeObserver) { let w0 = strip.clientWidth; new ResizeObserver(() => { if (strip.clientWidth !== w0) { w0 = strip.clientWidth; size(); paint(true); } }).observe(strip); }
  })();

  // the artist's permissions for this recording: every use, allowed or not, said plainly; the protected
  // uses are never licensed whatever the artist ticks; credit to the artist and SONVORA always required
  const R = window.SVRights;
  for (const u of R.USES) {
    const ok = !!s[u.col], li = C.el('li', 'right' + (ok ? ' is-ok' : ''));
    const t = C.el('span', 'right-t'); t.append(C.el('b', null, u.label), C.el('span', 'right-hint', u.hint));
    li.append(t, C.el('span', 'right-v', ok ? 'Allowed' : 'Not allowed')); $('t-rights').append(li);
  }
  for (const p of R.PROTECTED) { const li = C.el('li'); li.append(C.el('b', null, p.label), C.el('span', 'right-hint', p.hint)); $('t-never').append(li); }
  $('t-credit-who').textContent = s.artist_name;
  const allowed = R.allowed(s);
  if (!allowed.length) { $('t-uses').hidden = true; $('t-none').hidden = false; $('get-btn').disabled = true; }
  $('t-credit-name').textContent = s.artist_name;

  // credits for the platform they will publish on: the artist's own handle there, else their name
  let licence = null, platform = 'instagram';
  const creditFor = (p) => (licence.credits && licence.credits[p]) || R.credits({ ...s, ...licence, instagram: s.instagram, tiktok: s.tiktok, youtube: s.youtube, ...(licence.handles || {}) }, p);
  const showCredit = () => {
    $('r-credit').textContent = creditFor(platform);
    $('r-platforms').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.p === platform)));
  };
  for (const [key, name] of R.PLATFORMS) {
    const b = C.el('button', 'r-platform', name); b.type = 'button'; b.dataset.p = key; b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { platform = key; showCredit(); $('r-status').textContent = ''; });
    $('r-platforms').append(b);
  }
  $('get-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, st = $('get-status'), btn = $('get-btn');
    st.classList.remove('err'); st.textContent = '';
    // one licence for every use the artist allows: no list of boxes to tick
    const uses = allowed.map((u) => u.key);
    const fail = (t, input) => { st.classList.add('err'); st.textContent = t; if (input) input.focus(); };
    if (!uses.length) return fail('The artist has not allowed any use yet.');
    if (!f.credit.checked) { f.credit.setAttribute('aria-invalid', 'true'); return fail('Credit to the artist and SONVORA is part of the licence. Please agree to it.', f.credit); }
    f.credit.setAttribute('aria-invalid', 'false');
    if (navigator.onLine === false) return fail("You're offline. Connect and try again.");
    btn.disabled = true; btn.textContent = 'Preparing…';
    try {
      licence = await C.download(s, uses);
      licence.track = licence.track || s.id;
      licence.handles = licence.handles || { instagram: s.instagram, tiktok: s.tiktok, youtube: s.youtube };
      licence.credits = licence.credits || Object.fromEntries(R.PLATFORMS.map(([p]) => [p, creditFor(p)]));
      $('r-id').textContent = licence.id; $('r-title').textContent = s.title; $('r-artist').textContent = s.artist_name;
      showCredit();
      $('get-ask').hidden = true; $('receipt').hidden = false; $('receipt').focus();
      // CINEVORA, now that they have their music: below the credit, never before the download, and only
      // when this licence covers AI-generated visuals (the artist's permission is a filter, not a hint)
      if (window.SVCine && uses.includes('ai_visuals') && !$('receipt').querySelector('.cine-moment')) {
        const part = window.SVHighlight ? window.SVHighlight() : null;
        window.SVCine.afterDownload($('receipt'), s, part && part.chosen ? { from: part.from, to: part.to, licence: licence.id } : { licence: licence.id });
      }
    } catch (err) { fail(err.message); }
    finally { btn.disabled = !allowed.length; btn.textContent = 'Download free'; }
  });
  $('r-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(creditFor(platform)); $('r-status').textContent = 'Credits copied.'; }
    catch { const r = document.createRange(); r.selectNodeContents($('r-credit')); getSelection().removeAllRanges(); getSelection().addRange(r); $('r-status').textContent = 'Selected. Copy it with your keyboard.'; }
  });
  $('r-save').addEventListener('click', () => C.saveText(`SONVORA ${licence.id}.txt`, C.licenceText(licence)));

  // more from the same artist, real and live only
  try {
    const more = (await C.rpc('public_songs', { p_limit: 7, p_artist: s.artist_slug })).filter((x) => x.id !== s.id).slice(0, 6);
    if (more.length) { $('more-name').textContent = s.artist_name; more.forEach((m) => $('more-list').append(C.songRow(m, { noArtist: true, noWave: true, get: true, list: more }))); $('more').hidden = false; }
  } catch {}
  if (location.hash === '#get') $('get').scrollIntoView({ block: 'start' });
})();
