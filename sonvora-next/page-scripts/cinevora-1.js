(async () => {
  const $ = (id) => document.getElementById(id), C = window.SVCatalog, X = window.SVCine, cfg = (window.SONVORA || {}).cinevora || {};
  const q = new URLSearchParams(location.search);
  const track = /^[A-Z]{2,5}-\d{1,8}$/.test(q.get('track') || '') ? q.get('track') : null;
  const place = ['download', 'highlight', 'menu'].includes(q.get('place')) ? q.get('place') : 'page';
  const start = /^\d{1,5}$/.test(q.get('start') || '') ? +q.get('start') : null, end = /^\d{1,5}$/.test(q.get('end') || '') ? +q.get('end') : null;
  const part = start != null && end != null && end > start ? [start, end] : null;
  X.count('seen', 'page', track);

  // after launch the one action is the door, carrying whatever the person brought
  if (X.launched()) {
    $('cv-go').textContent = 'Start creating'; $('cv-go').href = X.handoff(track ? { id: track } : null, { from: part && part[0], to: part && part[1], licence: q.get('licence'), place });
    $('cv-go').rel = 'noopener'; $('cv-state').hidden = true; $('early').hidden = true;
  }
  $('cv-go').addEventListener('click', () => X.count('click', 'page', track));

  // the song they came with
  if (track) {
    try {
      const s = (await C.rpc('public_song', { p_id: track }))[0];
      // the artist must allow AI-generated visuals for their song to come into CINEVORA
      if (s && !X.allowed(s)) {
        $('cv-carry-h').textContent = "This song can't come with you";
        $('cv-carry-title').textContent = s.title; $('cv-carry-artist').textContent = '— ' + s.artist_name;
        $('cv-carry-art').append(C.cover(s));
        $('cv-carry-note').textContent = "Its artist hasn't allowed AI-generated visuals, so CINEVORA won't use it. Choose a song that allows them on Discover.";
        $('cv-carry').hidden = false;
      } else if (s) {
        $('cv-carry-title').textContent = s.title; $('cv-carry-artist').textContent = '— ' + s.artist_name;
        $('cv-carry-art').append(C.cover(s));
        if (part && part[1] <= (s.duration_sec || Infinity) + 1) { $('cv-carry-times').textContent = X.mmss(part[0]) + ' – ' + X.mmss(part[1]); $('cv-carry-part').hidden = false; }
        if (X.launched()) $('cv-carry-note').textContent = 'Start creating and it opens on your first timeline.';
        $('cv-carry').hidden = false;
      }
    } catch {}
  }

  // real footage only, named in config.js; nothing is shown until it exists
  // a video (mp4, webm) or a still (jpg, png, webp) rendered in CINEVORA
  if (cfg.reel && /^(https:\/\/|media\/)[\w./-]+\.(mp4|webm|jpe?g|png|webp)$/.test(cfg.reel)) {
    if (cfg.reelCaption) $('cv-reel-cap').textContent = cfg.reelCaption;
    if (/\.(mp4|webm)$/.test(cfg.reel)) {
      const v = $('cv-reel-v'); v.src = cfg.reel;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {}); else v.controls = true;
    } else {
      const img = document.createElement('img'); img.src = cfg.reel; img.alt = cfg.reelAlt || 'A frame made in CINEVORA'; img.className = 'cv-still';
      $('cv-reel-v').replaceWith(img);
    }
    $('cv-reel').hidden = false;
  }

  // early access: only when the database takes CINEVORA sign-ups
  if (!X.launched() && cfg.waitlist && window.SONVORA.joinEndpoint) {
    $('cv-form').hidden = false; $('cv-closed').hidden = true;
    $('cv-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target, st = $('cv-status'), btn = f.querySelector('button[type=submit]');
      const fail = (t, input) => { st.classList.add('err'); st.textContent = t; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } };
      st.classList.remove('err'); st.textContent = '';
      f.email.setAttribute('aria-invalid', 'false'); f.consent.setAttribute('aria-invalid', 'false');
      if (!f.email.checkValidity() || !f.email.value.trim()) return fail('Please enter a working email address.', f.email);
      if (!f.consent.checked) return fail('Please tick the box so we can email you.', f.consent);
      if (navigator.onLine === false) return fail("You're offline. Connect and try again.");
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const res = await fetch(window.SONVORA.joinEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'cinevora', email: f.email.value.trim(), consent: true, source_track: track, source_place: place,
            source_start: part && part[0], source_end: part && part[1], website: f.website.value }) });
        if (res.status === 429) return fail('Too many tries from here. Please wait a few minutes.');
        if (res.status === 422) return fail('Please enter a working email address.', f.email);
        if (!res.ok) throw new Error();
        f.hidden = true; $('cv-early-h').textContent = "You're on the list."; $('cv-early-h').setAttribute('tabindex', '-1'); $('cv-early-h').focus();
        $('cv-early-sub').textContent = track ? "We'll email you once when CINEVORA opens, and your song will be waiting." : "We'll email you once when CINEVORA opens.";
      } catch { fail('That did not send. Please try again.'); }
      finally { btn.disabled = false; btn.textContent = 'Get early access'; }
    });
  }
})();
