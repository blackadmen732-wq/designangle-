// SONVORA landing: the live credit, the song's journey, and the two sign-up forms.
(() => {
  const cfg = window.SONVORA || {};
  if (cfg.signInOpen) {
    // accounts are open: the first thing an artist does is upload, not join a list
    document.getElementById('sign-in-link').hidden = false;
    const cta = document.getElementById('primary-cta');
    cta.textContent = 'Upload your music'; cta.href = 'start.html?next=upload';
    const bar = document.getElementById('bar-cta'); bar.textContent = 'Upload'; bar.href = 'start.html?next=upload';
    document.getElementById('sign-in-link').hidden = true; // the bar button already leads there
    // one way in for artists: the early-access list only made sense before sign-in opened
    document.getElementById('join').hidden = true;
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
    if (cfg.signInOpen) { location.href = 'start.html?next=upload'; return; }
    const join = document.getElementById('join');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    join.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    const next = val('name') ? document.getElementById('f-email') : document.getElementById('f-name');
    next.focus({ preventScroll: true });
  });

  // ---- find music: real live songs only, searched and filtered on this device.
  // With none live, an honest empty state; with the API down, the same section says so.
  (function finder() {
    const list = document.getElementById('songs'), box = document.getElementById('finder');
    const empty = document.getElementById('find-empty'), count = document.getElementById('find-count');
    const q = document.getElementById('find-q'), genresBox = document.getElementById('find-genres');
    const state = { q: '', uses: new Set(), genre: null, sort: 'latest', all: false };
    const more = document.createElement('button'); more.type = 'button'; more.className = 'btn btn-line list-more'; more.hidden = true;
    more.addEventListener('click', () => { state.all = true; render(); });
    list.after(more);
    let all = { latest: null, popular: null };
    const showEmpty = (h, p, cta) => {
      document.getElementById('find-empty-h').textContent = h;
      document.getElementById('find-empty-p').textContent = p;
      document.getElementById('find-empty-cta').hidden = !cta;
      empty.hidden = false; document.getElementById('listen').hidden = false;
    };
    if (!window.SVCatalog) { showEmpty('Music could not load.', 'Please reload the page in a moment.', false); return; }
    const norm = (t) => (t || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    function render() {
      const songs = all[state.sort] || [];
      const words = norm(state.q).split(/\s+/).filter(Boolean);
      const hits = songs.filter((s) => {
        if (state.genre && s.genre !== state.genre) return false;
        for (const u of state.uses) if (!s[u]) return false;
        const hay = norm([s.title, s.artist_name, s.genre].join(' '));
        return words.every((w) => hay.includes(w));
      });
      // a dozen at a time on the home page, so the artists' part is never buried under a long list
      const shown = state.all ? hits : hits.slice(0, 12);
      list.replaceChildren(...shown.map((s) => SVCatalog.songRow(s, { list: hits })));
      more.hidden = shown.length >= hits.length;
      more.textContent = 'Show all ' + hits.length + ' songs';
      const filtered = words.length || state.genre || state.uses.size;
      count.textContent = filtered ? hits.length + ' of ' + songs.length + (songs.length === 1 ? ' song' : ' songs') : songs.length + (songs.length === 1 ? ' song is' : ' songs are') + ' live';
      if (!hits.length) showEmpty('Nothing matches that yet.', 'Try fewer words, or clear a filter. Only songs artists have made live are here.', false);
      else empty.hidden = true;
    }
    function load(sort) {
      if (all[sort]) return Promise.resolve(all[sort]);
      return SVCatalog.rpc('public_songs', { p_limit: 100, p_sort: sort }).then((songs) => (all[sort] = songs || []));
    }
    load('latest').then((songs) => {
      if (!songs.length) {
        // nothing is live yet: no empty list, and no links to empty pages. The home is the hero, the
        // artists' part and the waitlist until the first song goes live.
        document.body.classList.add('no-songs');
        const d = document.getElementById('listen-link'); if (d) d.hidden = true;
        doors();
        return;
      }
      box.hidden = false; document.getElementById('listen').hidden = false;
      document.getElementById('bar-search').hidden = false; // search from the bar, as soon as there is something to find
      // genres come only from the songs that are live, most common first
      const tally = {}; songs.forEach((s) => { if (s.genre) tally[s.genre] = (tally[s.genre] || 0) + 1; });
      const genres = Object.keys(tally).sort((x, y) => tally[y] - tally[x] || x.localeCompare(y));
      if (genres.length > 1) {
        genres.slice(0, 12).forEach((g) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.textContent = g; b.setAttribute('aria-pressed', 'false');
          b.addEventListener('click', () => {
            state.genre = state.genre === g ? null : g;
            genresBox.querySelectorAll('.pick').forEach((x) => x.setAttribute('aria-pressed', String(x.textContent === state.genre)));
            render();
          });
          genresBox.append(b);
        });
        genresBox.hidden = false;
      }
      heroOpen(songs, genres);
      document.getElementById('creators-state').textContent = 'The library is open: find music above, then download what you need.';
      const cb = document.getElementById('creators-btn'); if (cb) cb.textContent = 'Email me when new music arrives';
      render();
    }).catch(() => showEmpty('Music could not load.', navigator.onLine === false ? "You're offline. Reconnect and reload the page." : 'Please reload the page in a moment.', false));
    let t;
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value; render(); }, 120); });
    document.getElementById('find-uses').addEventListener('click', (e) => {
      const b = e.target.closest('[data-use]'); if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
      if (on) state.uses.add(b.dataset.use); else state.uses.delete(b.dataset.use);
      render();
    });
    box.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
      if (state.sort === b.dataset.sort) return;
      box.querySelectorAll('[data-sort]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      state.sort = b.dataset.sort;
      load(state.sort).then(render).catch(() => showEmpty('Music could not load.', 'Please try again in a moment.', false));
    }));
  })();

  // ---- the first screen before any song is live: both visitors see their way in without scrolling.
  // The creators' email form moves up from the foot of the page (one form, one handler), and the
  // artists' button moves into its own door. The section at the foot is hidden so the form is never shown twice.
  function doors() {
    const box = document.getElementById('doors'), form = document.getElementById('creator-form');
    const slot = document.getElementById('door-slot'), cta = document.getElementById('primary-cta');
    if (!box || !form || !slot || !cta) return;
    document.getElementById('hero-notify').append(form);
    slot.append(cta);
    document.getElementById('hero-actions').hidden = true;
    document.getElementById('hero-wait').textContent = "We're inviting our first artists now.";
    document.getElementById('creators').hidden = true;
    const btn = document.getElementById('creators-btn'); if (btn) btn.textContent = 'Email me';
    box.hidden = false; document.body.classList.add("has-doors");
    // links elsewhere ("Email me when songs go live") still point at #creators: land on the box here instead
    if (location.hash === '#creators') {
      box.scrollIntoView({ block: 'center' });
      document.getElementById('c-email').focus({ preventScroll: true });
    }
  }

  // ---- the first screen, once songs are live: a search box and mood buttons that lead into the list
  function heroOpen(songs, genres) {
    const form = document.getElementById('hero-search'), moods = document.getElementById('hero-moods');
    document.getElementById('hero-wait').hidden = true;
    form.hidden = false;
    // with songs to play, the songs lead: a shorter hero so the first shelf shows on the first screen,
    // and the artists' way in becomes a quiet link (the bar keeps its Upload button), so Search is the
    // one filled button here
    document.body.classList.add('has-songs');
    const cta = document.getElementById('primary-cta'); if (cta) cta.className = 'link link-arrow';
    const go = () => {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('listen').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('find-q'); q.value = document.getElementById('hero-q').value;
      q.dispatchEvent(new Event('input')); go(); q.focus({ preventScroll: true });
    });
    // the moods are the genres artists gave their live songs, nothing invented
    genres.slice(0, 8).forEach((g) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mood'; b.textContent = g;
      b.addEventListener('click', () => {
        const pick = [...document.querySelectorAll('#find-genres .pick')].find((x) => x.textContent === g);
        if (pick && pick.getAttribute('aria-pressed') !== 'true') pick.click();
        go();
      });
      moods.append(b);
    });
    moods.hidden = genres.length < 2;
    shelves(songs, genres);
  }

  // ---- shelves: rows of covers you swipe sideways, each a real list of live songs
  function shelves(latest, genres) {
    const box = document.getElementById('shelves'), C = window.SVCatalog;
    const make = (title, list, key, mosaic) => {
      if (list.length < 3) return;
      const sec = document.createElement('section'); sec.className = 'shelf reveal'; sec.setAttribute('aria-labelledby', 'shelf-' + key);
      const head = document.createElement('div'); head.className = 'shelf-head wrap';
      // the title leads to the full list, with an arrow, as a section of an app does
      const h = document.createElement('h2'); h.id = 'shelf-' + key;
      const hl = document.createElement('a'); hl.href = '#listen'; hl.className = 'shelf-link'; hl.textContent = title;
      hl.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>');
      h.append(hl);
      const nav = document.createElement('div'); nav.className = 'shelf-nav';
      const ol = document.createElement('ol'); ol.className = 'shelf-list';
      const step = (dir) => () => ol.scrollBy({ left: dir * ol.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      [['Back', -1, 'M15 6l-6 6 6 6'], ['More', 1, 'M9 6l6 6-6 6']].forEach(([label, dir, d]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'shelf-btn'; b.setAttribute('aria-label', label + ': ' + title);
        b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
        b.addEventListener('click', step(dir)); nav.append(b);
      });
      if (mosaic) { ol.className = 'mosaic wrap'; head.append(h); list.slice(0, 8).forEach((x) => ol.append(C.songCard(x, { list }))); }
      else { head.append(h, nav); list.slice(0, 16).forEach((x) => ol.append(C.songCard(x, { list }))); }
      sec.append(head, ol); box.append(sec); watch(sec);
    };
    make('Latest', latest, 'new', true);
    artistsRow(latest);
    C.rpc('public_songs', { p_limit: 16, p_sort: 'popular' }).then((pop) => {
      make('Most used in videos', pop || [], 'popular');
      genres.slice(0, 3).forEach((g, i) => make(g, latest.filter((x) => x.genre === g), 'g' + i));
    }).catch(() => {}).finally(() => { box.hidden = !box.children.length; });
  }

  // ---- the artists behind the live songs, as cards: their photo, their name, a door to their page
  function artistsRow(latest) {
    const C = window.SVCatalog, slugs = [...new Set(latest.map((x) => x.artist_slug))].slice(0, 10);
    if (slugs.length < 2) return;
    Promise.all(slugs.map((sl) => C.rpc('public_artist', { p_slug: sl }).then((r) => r && r[0]).catch(() => null))).then((list) => {
      list = list.filter(Boolean); if (list.length < 2) return;
      const sec = document.createElement('section'); sec.className = 'shelf reveal'; sec.setAttribute('aria-labelledby', 'shelf-artists');
      sec.innerHTML = '<div class="shelf-head wrap"><h2 id="shelf-artists">Artists on SONVORA</h2></div>';
      const ol = document.createElement('ol'); ol.className = 'shelf-list';
      const demo = (window.SONVORA || {}).demo === true;
      list.forEach((a) => {
        const li = document.createElement('li'); li.className = 'card-artist';
        const href = 'artist.html?a=' + encodeURIComponent(a.slug);
        const ok = a.avatar_url && (/^https:\/\//.test(a.avatar_url) || (demo && /^data:image\//.test(a.avatar_url)));
        const pic = document.createElement('span'); pic.className = 'ca-pic'; pic.setAttribute('aria-hidden', 'true');
        if (ok) {
          const img = new Image(); img.alt = ''; img.src = a.avatar_url; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy'; pic.append(img);
          const bg = img.cloneNode(); bg.className = 'ca-bg'; li.append(bg);
        } else pic.textContent = (a.artist_name.trim()[0] || '').toUpperCase();
        const name = document.createElement('p'); name.className = 'ca-name'; name.textContent = a.artist_name;
        const meta = document.createElement('p'); meta.className = 'ca-meta';
        meta.textContent = [a.live_songs + (a.live_songs == 1 ? ' song' : ' songs'), a.location].filter(Boolean).join(' · ');
        const go = document.createElement('a'); go.className = 'btn btn-small ca-go'; go.href = href; go.textContent = 'View artist';
        go.setAttribute('aria-label', 'View ' + a.artist_name);
        li.append(pic, name, meta, go); ol.append(li);
      });
      sec.append(ol);
      const box = document.getElementById('shelves'); box.insertBefore(sec, box.children[1] || null); watch(sec);
    });
  }

  // ---- the first screen eases in once on arrival; everything below is simply there, never held back
  // until it is scrolled to (visitors found waiting for each part to fade in annoying)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function watch(el) { el.classList.add('is-in'); }
  document.querySelectorAll('.hero2-h').forEach((el) => el.classList.add('reveal'));
  document.querySelectorAll('.reveal').forEach((el) => { if (still || !el.closest('.hero2')) el.classList.add('is-in'); });
  document.documentElement.classList.add('reveals');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.hero2 .reveal').forEach(watch)));

  // ---- the five stops are shown at once; only the seal is pressed, after the page has drawn
  const seal = document.querySelector('.path .seal');
  if (seal) setTimeout(() => seal.classList.remove('is-waiting'), 120);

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
