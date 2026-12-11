/* Discover: search, filter and compare songs quickly; artists; and this device's library.
   Reads only the public catalogue. The library lives in this browser (catalog.js), never on a server. */
(() => {
  const C = window.SVCatalog, $ = (id) => document.getElementById(id);
  if (!C) return;
  const norm = (t) => (t || '').toLocaleLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const params = new URLSearchParams(location.search);
  const state = { q: params.get('q') || '', genre: params.get('g') || null, tempo: '', len: '', uses: new Set(), sort: 'match', like: params.get('like'), all: false };
  const data = { latest: null, popular: null };
  const PAGE = 30;

  // ---------------- tabs: Songs, Artists, Library (the hash keeps the place on reload and back)
  const tabs = [...document.querySelectorAll('.disc-tabs a')];
  function showTab(name) {
    if (!['songs', 'artists', 'library'].includes(name)) name = 'songs';
    tabs.forEach((a) => a.setAttribute('aria-current', String(a.dataset.tab === name)));
    for (const p of ['songs', 'artists', 'library']) $('p-' + p).hidden = p !== name;
    if (name === 'artists') artists();
    if (name === 'library') library();
  }
  tabs.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); showTab(a.dataset.tab); }));
  addEventListener('hashchange', () => showTab(location.hash.slice(1)));

  // ---------------- loading every live song (in pages; the catalogue is small enough to filter here)
  async function load(sort) {
    if (data[sort]) return data[sort];
    const out = [];
    for (let off = 0; off < 600; off += 100) {
      const page = await C.rpc('public_songs', { p_limit: 100, p_sort: sort, p_offset: off });
      out.push(...(page || []));
      if (!page || page.length < 100) break;
    }
    return (data[sort] = out);
  }

  // ---------------- the songs list
  const list = $('d-songs'), more = $('d-more');
  more.addEventListener('click', () => { state.all = true; render(); });
  function tempoOk(s) {
    if (!state.tempo) return true; const b = Number(s.bpm); if (!b) return false;
    return state.tempo === 'slow' ? b < 90 : state.tempo === 'mid' ? b >= 90 && b <= 120 : b > 120;
  }
  function lenOk(s) {
    if (!state.len) return true; const d = Number(s.duration_sec) || 0;
    return state.len === 'short' ? d < 120 : state.len === 'mid' ? d >= 120 && d <= 240 : d > 240;
  }
  // how well a song answers the words: the title counts most, then the artist, then the genre
  function score(s, words) {
    let n = 0; const t = norm(s.title), a = norm(s.artist_name), g = norm(s.genre);
    for (const w of words) {
      if (t.startsWith(w)) n += 6; else if (t.includes(w)) n += 4;
      if (a.startsWith(w)) n += 3; else if (a.includes(w)) n += 2;
      if (g.includes(w)) n += 1;
    }
    return n;
  }
  function filtered() {
    const base = data[state.sort === 'popular' ? 'popular' : 'latest'] || [];
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    let like = null;
    if (state.like) like = (data.latest || []).find((x) => x.id === state.like) || null;
    let hits = base.filter((s) => {
      if (like) {
        if (s.id === like.id) return false;
        // "similar": same genre, or a tempo within 12 BPM of it
        const sameG = like.genre && s.genre === like.genre, near = like.bpm && s.bpm && Math.abs(s.bpm - like.bpm) <= 12;
        if (!sameG && !near) return false;
      }
      if (state.genre && s.genre !== state.genre) return false;
      for (const u of state.uses) if (!s[u]) return false;
      if (!tempoOk(s) || !lenOk(s)) return false;
      const hay = norm([s.title, s.artist_name, s.genre].join(' '));
      return words.every((w) => hay.includes(w));
    });
    if (state.sort === 'match' && words.length) hits = hits.map((s, i) => [score(s, words), i, s]).sort((x, y) => y[0] - x[0] || x[1] - y[1]).map((x) => x[2]);
    else if (state.sort === 'match' && like) hits = hits.map((s, i) => [(s.genre === like.genre ? 2 : 0) + (like.bpm && s.bpm ? 1 - Math.min(1, Math.abs(s.bpm - like.bpm) / 12) : 0), i, s]).sort((x, y) => y[0] - x[0] || x[1] - y[1]).map((x) => x[2]);
    else if (state.sort === 'short') hits = hits.slice().sort((x, y) => (x.duration_sec || 0) - (y.duration_sec || 0));
    return { hits, total: base.length, like };
  }
  // ---- grid or list: a grid of covers of different heights by default, as on a moodboard; the
  // choice is remembered on this device
  // a phone shows the list first: a row per song with its length, so you can compare and play
  // several without scrolling past one tall picture each; the grid is one tap away, and a choice sticks
  let view = matchMedia('(max-width: 599px)').matches ? 'list' : 'grid';
  try { const v = localStorage.getItem('sonvora.view'); if (v === 'list' || v === 'grid') view = v; } catch {}
  const views = document.querySelectorAll('.disc-view [data-view]');
  const paintView = () => views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  views.forEach((b) => b.addEventListener('click', () => {
    if (view === b.dataset.view) return;
    view = b.dataset.view; paintView(); try { localStorage.setItem('sonvora.view', view); } catch {}
    render();
  }));
  paintView();
  // one cover, its height fixed by the song (so it never jumps between renders), save on the cover
  const SHAPES = ['1 / 1', '4 / 5', '3 / 4', '4 / 5', '1 / 1', '2 / 3'];
  function pin(s, hits) {
    const card = C.songCard(s, { list: hits });
    const n = Array.from(String(s.id)).reduce((a, c) => a + c.charCodeAt(0), 0);
    card.style.setProperty('--shape', SHAPES[n % SHAPES.length]);
    card.querySelector('.cs-top').append(C.saveBtn(s, 'song-save cs-save'));
    // title and artist as one link to the song, so the whole caption is easy to tap (the artist's
    // page is one tap further, on the song page and in the list view)
    const t = card.querySelector('.cs-title'), by = card.querySelector('.cs-by');
    const cap = document.createElement('a'); cap.className = 'cs-cap'; cap.href = t.href;
    const b1 = document.createElement('span'); b1.className = 'cs-title'; b1.textContent = s.title;
    const b2 = document.createElement('span'); b2.className = 'cs-by'; b2.textContent = s.artist_name;
    cap.append(b1, b2); t.replaceWith(cap); by.remove();
    card.append(C.moreBtn(s)); // download, share, songs like this: the same menu as in the list
    return card;
  }

  function render() {
    const { hits, total, like } = filtered();
    $('d-like').hidden = !like; if (like) $('d-like-name').textContent = like.title + ' by ' + like.artist_name;
    const shown = state.all ? hits : hits.slice(0, PAGE);
    // results change in place: no entrance animation is replayed while someone is filtering
    list.classList.toggle('pins', view === 'grid');
    list.replaceChildren(...shown.map((s) => view === 'grid' ? pin(s, hits) : C.songRow(s, { list: hits, get: true })));
    more.hidden = shown.length >= hits.length; more.textContent = 'Show all ' + hits.length + ' songs';
    const any = state.q || state.genre || state.tempo || state.len || state.uses.size || like;
    $('d-count').textContent = any ? hits.length + (hits.length === 1 ? ' result' : ' results') : total + (total === 1 ? ' song' : ' songs');
    const empty = !hits.length;
    $('d-empty').hidden = !empty;
    if (empty) {
      $('d-empty-h').textContent = total ? 'Nothing matches that yet.' : 'The first songs are on their way.';
      $('d-empty-p').textContent = total ? 'Try fewer words or clear a filter. Only songs artists have made live are here.' : "We're inviting our first artists now. Leave your email and we'll write the day they go live.";
      $('d-empty-btn').hidden = !total;
      // with nothing live, the page still leads somewhere: the email list, or the upload for artists
      $('d-empty-go').hidden = !!total;
    }
    // filters: how many are on, on the button
    const n = (state.tempo ? 1 : 0) + (state.len ? 1 : 0) + state.uses.size;
    $('d-filters-n').hidden = !n; $('d-filters-n').textContent = n;
    // the address keeps the search, so it can be shared or come back to
    const u = new URL(location.href);
    state.q ? u.searchParams.set('q', state.q) : u.searchParams.delete('q');
    state.genre ? u.searchParams.set('g', state.genre) : u.searchParams.delete('g');
    state.like ? u.searchParams.set('like', state.like) : u.searchParams.delete('like');
    history.replaceState(null, '', u);
  }

  // ---------------- search: suggestions from the catalogue, and recent searches on this device
  const q = $('d-q'); q.value = state.q; $('d-clear').hidden = !state.q;
  let t;
  q.addEventListener('input', () => {
    $('d-clear').hidden = !q.value;
    clearTimeout(t); t = setTimeout(() => { state.q = q.value.trim(); state.all = false; render(); }, 120);
  });
  $('d-clear').addEventListener('click', () => { q.value = ''; state.q = ''; $('d-clear').hidden = true; render(); q.focus(); });
  const RK = 'sonvora.searches';
  const recent = () => { try { return JSON.parse(localStorage.getItem(RK) || '[]').slice(0, 6); } catch { return []; } };
  function remember(v) {
    v = v.trim(); if (v.length < 2) return;
    try { localStorage.setItem(RK, JSON.stringify([v, ...recent().filter((x) => norm(x) !== norm(v))].slice(0, 6))); } catch {}
    paintRecent();
  }
  function paintRecent() {
    const r = recent(), ul = $('d-recent-list'); ul.textContent = '';
    r.forEach((v) => {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.textContent = v;
      b.addEventListener('click', () => { q.value = v; q.dispatchEvent(new Event('input')); });
      li.append(b); ul.append(li);
    });
    $('d-recent').hidden = !r.length;
  }
  $('d-recent-clear').addEventListener('click', () => { try { localStorage.removeItem(RK); } catch {} paintRecent(); });
  $('d-form').addEventListener('submit', (e) => { e.preventDefault(); remember(q.value); state.q = q.value.trim(); render(); q.blur(); });
  q.addEventListener('change', () => remember(q.value));
  paintRecent();

  // ---------------- genre chips (only the genres of live songs) and the filters panel
  function genres(songs) {
    const tally = {}; songs.forEach((s) => { if (s.genre) tally[s.genre] = (tally[s.genre] || 0) + 1; });
    const g = Object.keys(tally).sort((x, y) => tally[y] - tally[x] || x.localeCompare(y));
    const box = $('d-genres'); box.textContent = '';
    const all = document.createElement('button'); all.type = 'button'; all.className = 'pick'; all.textContent = 'All';
    const paint = () => box.querySelectorAll('.pick').forEach((x) => x.setAttribute('aria-pressed', String(x === all ? !state.genre : x.textContent === state.genre)));
    all.addEventListener('click', () => { state.genre = null; state.all = false; paint(); render(); });
    box.append(all);
    g.forEach((name) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.textContent = name;
      b.addEventListener('click', () => { state.genre = state.genre === name ? null : name; state.all = false; paint(); render(); });
      box.append(b);
    });
    paint();
    // suggestions for the search box: titles, artists and genres that exist
    const dl = $('d-suggest'); dl.textContent = '';
    [...new Set([...g, ...songs.map((s) => s.artist_name), ...songs.map((s) => s.title)])].slice(0, 200).forEach((v) => { const o = document.createElement('option'); o.value = v; dl.append(o); });
  }
  $('d-filters-btn').addEventListener('click', () => {
    const open = $('d-filters').hidden; $('d-filters').hidden = !open; $('d-filters-btn').setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('#d-filters .seg-row').forEach((row) => row.addEventListener('click', (e) => {
    const b = e.target.closest('.pick'); if (!b) return; const f = row.dataset.f, v = b.dataset.v;
    if (f === 'uses') {
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
      on ? state.uses.add(v) : state.uses.delete(v);
    } else {
      state[f] = v; row.querySelectorAll('.pick').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }
    state.all = false; render();
  }));
  function resetAll() {
    state.tempo = state.len = ''; state.uses.clear(); state.genre = null; state.like = null; state.q = ''; q.value = ''; $('d-clear').hidden = true;
    document.querySelectorAll('#d-filters .seg-row').forEach((row) => row.querySelectorAll('.pick').forEach((x, i) => x.setAttribute('aria-pressed', String(row.dataset.f !== 'uses' && i === 0))));
    $('d-genres').querySelectorAll('.pick').forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)));
    render();
  }
  $('d-reset').addEventListener('click', resetAll);
  $('d-empty-btn').addEventListener('click', resetAll);
  $('d-like-clear').addEventListener('click', () => { state.like = null; render(); });
  $('d-sort').addEventListener('change', async (e) => {
    state.sort = e.target.value; state.all = false;
    if (state.sort === 'popular') { list.setAttribute('aria-busy', 'true'); try { await load('popular'); } catch { C.toast('Could not load that order. Please try again.'); } list.removeAttribute('aria-busy'); }
    render();
  });

  // ---------------- artists: everyone with a live song, with a Follow button kept on this device
  let artistsDone = false;
  function artistRow(slug, name, meta, photo) {
    const li = document.createElement('li'); li.className = 'artist-row';
    const pic = document.createElement('span'); pic.className = 'ar-pic'; pic.setAttribute('aria-hidden', 'true');
    const demo = (window.SONVORA || {}).demo === true;
    if (photo && (/^https:\/\//.test(photo) || (demo && /^data:image\//.test(photo)))) { const img = new Image(); img.alt = ''; img.src = photo; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; pic.append(img); }
    else pic.textContent = (name.trim()[0] || '').toUpperCase();
    const a = document.createElement('a'); a.className = 'ar-main'; a.href = 'artist.html?a=' + encodeURIComponent(slug);
    const n = document.createElement('span'); n.className = 'ar-name'; n.textContent = name;
    const m = document.createElement('span'); m.className = 'ar-meta'; m.textContent = meta || '';
    a.append(n, m);
    const f = document.createElement('button'); f.type = 'button'; f.className = 'btn btn-small btn-line ar-follow';
    const paint = () => { const on = C.mine.isFollowing(slug); f.setAttribute('aria-pressed', String(on)); f.textContent = on ? 'Following' : 'Follow'; f.setAttribute('aria-label', (on ? 'Unfollow ' : 'Follow ') + name); };
    paint();
    f.addEventListener('click', () => {
      const on = !C.mine.isFollowing(slug); C.mine.follow(slug, name, on, photo); paint();
      C.toast(on ? 'Following ' + name + ' on this device.' : 'Unfollowed ' + name + '.', on ? null : () => { C.mine.follow(slug, name, true, photo); paint(); });
    });
    li.append(pic, a, f);
    return li;
  }
  async function artists() {
    if (artistsDone) return; artistsDone = true;
    const songs = await load('latest').catch(() => []);
    const by = new Map();
    songs.forEach((s) => { const x = by.get(s.artist_slug) || { name: s.artist_name, n: 0, genres: {} }; x.n++; if (s.genre) x.genres[s.genre] = (x.genres[s.genre] || 0) + 1; by.set(s.artist_slug, x); });
    const ul = $('d-artists'); ul.textContent = '';
    if (!by.size) { ul.innerHTML = '<li class="disc-none">No artists have a live song yet.</li>'; return; }
    const rows = [...by.entries()].map(([slug, x]) => {
      const top = Object.keys(x.genres).sort((a, b) => x.genres[b] - x.genres[a])[0];
      const li = artistRow(slug, x.name, [x.n + (x.n === 1 ? ' song' : ' songs'), top].filter(Boolean).join(' · '));
      ul.append(li); return [slug, li];
    });
    // photos arrive after, one small request each, only for the artists on screen
    rows.slice(0, 40).forEach(([slug, li]) => C.rpc('public_artist', { p_slug: slug }).then((r) => {
      const a = r && r[0]; if (!a || !a.avatar_url) return;
      const fresh = artistRow(slug, a.artist_name, li.querySelector('.ar-meta').textContent, a.avatar_url); li.replaceWith(fresh);
    }).catch(() => {}));
  }

  // ---------------- the library on this device
  function library() {
    const saved = C.mine.saved(), following = C.mine.following(), rec = C.mine.recent();
    $('l-saved').replaceChildren(...saved.map((s) => C.songRow(s, { list: saved, noWave: true })));
    $('l-saved-none').hidden = !!saved.length;
    $('l-following').replaceChildren(...following.map((a) => artistRow(a.slug, a.name, 'Following', a.photo)));
    $('l-following-none').hidden = !!following.length;
    $('l-recent').replaceChildren(...rec.slice(0, 12).map((s) => C.songRow(s, { list: rec, noWave: true })));
    $('l-recent-none').hidden = !!rec.length;
  }
  // a song removed with its heart leaves the saved list at once (Undo puts it back)
  document.addEventListener('sonvora:library', () => { if (!$('p-library').hidden) library(); });

  // ---------------- start
  showTab(location.hash.slice(1));
  load('latest').then((songs) => {
    $('d-skel').hidden = true;
    genres(songs);
    if (state.like && !songs.some((s) => s.id === state.like)) state.like = null;
    render();
  }).catch(() => {
    $('d-skel').hidden = true; $('d-empty').hidden = false;
    $('d-empty-h').textContent = 'Music could not load.';
    $('d-empty-p').textContent = navigator.onLine === false ? "You're offline. Reconnect and reload the page." : 'Please reload the page in a moment.';
  });
})();
