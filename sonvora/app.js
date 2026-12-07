// SONVORA landing: the live credit, the song's journey, and the two sign-up forms.
(() => {
  const cfg = window.SONVORA || {};
  if (cfg.signInOpen) {
    // accounts are open: the first thing an artist does is upload, not join a list
    document.getElementById('sign-in-link').hidden = false;
    const cta = document.getElementById('primary-cta');
    cta.textContent = 'Upload your music'; cta.href = 'start.html';
    const bar = document.getElementById('bar-cta'); bar.textContent = 'Upload'; bar.href = 'start.html';
    document.getElementById('sign-in-link').hidden = true; // the bar button already leads there
  }

  // ---- the credit builds itself from whatever the artist types, in the hero or in the form
  const blank = { name: 'Your name', handle: '@yourhandle', title: 'Your song', tag: '#YourName' };
  const outs = {};
  document.querySelectorAll('[data-out]').forEach((el) => { outs[el.dataset.out] = el; el.classList.add('is-empty'); });
  const copies = document.querySelectorAll('[data-out-copy]');
  const inputs = {};
  document.querySelectorAll('[data-in]').forEach((input) => {
    (inputs[input.dataset.in] ||= []).push(input);
    input.addEventListener('input', () => {
      inputs[input.dataset.in].forEach((other) => { if (other !== input) other.value = input.value; });
      update();
    });
  });
  const val = (k) => (inputs[k] ? inputs[k][0].value.trim() : '');
  const set = (key, value) => {
    const el = outs[key];
    if (!el) return;
    el.textContent = value || blank[key];
    el.classList.toggle('is-empty', !value);
  };
  function update() {
    const name = val('name');
    let handle = val('handle').replace(/\s+/g, '');
    if (handle && !handle.startsWith('@')) handle = '@' + handle;
    set('name', name);
    set('handle', handle.length > 1 ? handle : '');
    set('title', val('title'));
    const tag = name.replace(/[^\p{L}\p{N}]+/gu, '');
    set('tag', tag ? '#' + tag : '');
    copies.forEach((c) => { c.textContent = val(c.dataset.outCopy) || blank[c.dataset.outCopy]; });
  }

  // the hero's button continues the same sign-up: the name is already in the form
  document.getElementById('hero-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const join = document.getElementById('join');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    join.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    const next = val('name') ? document.getElementById('f-email') : document.getElementById('f-name');
    next.focus({ preventScroll: true });
  });

  // ---- listen: real live songs only. With none, the section stays absent and the page recruits artists
  if (window.SVCatalog) {
    SVCatalog.rpc('public_songs', { p_limit: 12 }).then((songs) => {
      if (!songs || !songs.length) return;
      const list = document.getElementById('songs');
      songs.forEach((s) => list.append(SVCatalog.songRow(s, { list: songs })));
      document.getElementById('listen').hidden = false;
      document.getElementById('listen-link').hidden = false;
      document.getElementById('creators-state').textContent = 'The library is open: listen above, then download what you need.';
      var cb = document.getElementById('creators-btn'); if (cb) cb.textContent = 'Email me when new music arrives';
    }).catch(() => {});
  }

  // ---- the path draws itself once, the first time it is seen; the seal is pressed once after it
  const path = document.querySelector('.path'), seal = path && path.querySelector('.seal');
  const press = () => { if (seal) setTimeout(() => seal.classList.remove('is-waiting'), 120); };
  if (path && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const r = path.getBoundingClientRect();
    if (r.top > innerHeight * 0.85) {
      path.classList.add('is-waiting');
      const io = new IntersectionObserver((entries) => {
        if (entries.some((x) => x.isIntersecting)) { path.classList.remove('is-waiting'); press(); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(path);
    } else press();
  } else press();

  // ---- both forms post to the join edge function; success only once the database has the row
  const MSG = {
    email: 'Please enter a working email address.', artist_name: 'Please add your artist name.',
    original: 'Please confirm the music is yours to share.', consent: 'Please agree to the privacy notice so we can contact you.',
  };
  function wire(form, role) {
    const status = form.querySelector('.form-status');
    const fail = (text) => { status.classList.add('err'); status.textContent = text; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.classList.remove('err'); status.textContent = '';
      let bad = null;
      form.querySelectorAll('input[required]').forEach((i) => {
        const ok = i.type === 'checkbox' ? i.checked : i.checkValidity() && i.value.trim();
        i.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !bad) bad = i;
      });
      if (bad) { fail(MSG[bad.name] || 'Please check this field.'); bad.focus(); return; }
      if (navigator.onLine === false) return fail("You're offline. Your details are still here; send them when you're back online.");

      const data = {};
      new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
      data.role = role;
      data.original = !!data.original; data.consent = !!data.consent;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Sending…';
      try {
        const res = await fetch(cfg.joinEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const body = await res.json().catch(() => ({}));
        if (res.status === 429) return fail('Too many tries from here. Please wait a few minutes and try again.');
        if (res.status === 422 && body.fields) {
          const first = Object.keys(body.fields)[0];
          const input = form.querySelector(`[name="${first}"]`);
          if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
          return fail(MSG[first] || 'Please check your details.');
        }
        if (!res.ok) throw new Error(String(res.status));
        done(form, role, body.status === 'updated', data);
      } catch {
        fail('That did not send. Please check your connection and try again.');
      } finally {
        btn.disabled = false; btn.textContent = btn.dataset.label;
      }
    });
  }

  // the confirmation replaces the form, so nobody wonders whether it worked
  function done(form, role, updated, data) {
    const box = document.createElement('div');
    box.className = 'done' + (role === 'creator' ? ' done-dark' : '');
    box.setAttribute('role', 'status'); box.tabIndex = -1;
    const h = document.createElement('p'); h.className = 'done-h';
    const p = document.createElement('p');
    if (role === 'artist') {
      h.textContent = updated ? 'You were already on the list.' : `You're on the list, ${data.artist_name}.`;
      p.textContent = updated ? "We've added what was new." : `We'll write to ${data.email} when your place opens.`;
    } else {
      h.textContent = updated ? 'You were already on the list.' : "You're on the list.";
      p.textContent = document.getElementById('creators-btn') && document.getElementById('creators-btn').textContent.indexOf('new music') > -1
        ? `We'll email ${data.email} when new music arrives.` : `We'll email ${data.email} when the library opens.`;
    }
    box.append(h, p);
    form.replaceWith(box);
    box.focus();
  }
  wire(document.getElementById('join-form'), 'artist');
  wire(document.getElementById('creator-form'), 'creator');
})();
