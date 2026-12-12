(async () => {
  const C = window.SVCatalog, $ = (id) => document.getElementById(id);
  const slug = new URLSearchParams(location.search).get('a') || '';
  const PAGE = 50;
  const done = () => { $('main').removeAttribute('aria-busy'); $('loading').hidden = true; };
  let a = null, songs = [], sort = 'latest';
  const fetchSongs = (offset) => C.rpc('public_songs', { p_limit: PAGE, p_artist: slug, p_sort: sort, p_offset: offset });
  try {
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      [a] = await C.rpc('public_artist', { p_slug: slug });
      if (a) songs = await fetchSongs(0);
    }
  } catch { done(); $('missing').hidden = false; $('missing-h').textContent = navigator.onLine === false ? "You're offline." : 'This page did not load.'; $('missing').querySelector('.lede').textContent = 'Check your connection and reload the page.'; return; }
  done();
  if (!a) { $('missing').hidden = false; document.title = 'Not found · SONVORA'; return; }

  C.count({ action: 'visit', artist: slug });
  document.title = `${a.artist_name} · SONVORA`;
  $('artist').hidden = false;
  $('a-h').textContent = a.artist_name;
  $('a-meta').textContent = [a.genre, a.location].filter(Boolean).join(' · ');
  $('a-meta').hidden = !$('a-meta').textContent;

  // the artist's own picture, or their initial: never a stock or generated face
  const pic = $('a-pic'), initial = () => { pic.textContent = (a.artist_name.trim()[0] || '').toUpperCase(); pic.classList.add('is-empty'); };
  const demoArt = window.SONVORA.demo === true && /^data:image\//.test(a.avatar_url || ''); // the preview build only
  if (a.avatar_url && (/^https:\/\//.test(a.avatar_url) || demoArt)) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.src = a.avatar_url; i.onerror = () => { i.remove(); initial(); };
    i.onload = () => { if (!banner) { const big = i.cloneNode(); $('a-banner').append(big); $('artist').classList.add('has-banner'); } };
    pic.append(i); }
  else initial();
  // the artist's own banner, separate from their photo, when they have set one (else the photo stands in)
  var banner = false;
  { const demoBanner = window.SONVORA.demo === true && /^data:image\//.test(a.banner_url || '');
    if (a.banner_url && (/^https:\/\//.test(a.banner_url) || demoBanner)) {
      const b = new Image(); b.alt = ''; b.referrerPolicy = 'no-referrer'; b.src = a.banner_url; banner = true;
      b.onload = () => { $('a-banner').replaceChildren(b); $('artist').classList.add('has-banner', 'own-banner'); };
      b.onerror = () => { banner = false; };
    } }

  // only numbers that exist: songs always, the rest once there is something to count
  const fmt = (n) => Number(n).toLocaleString('en');
  const stats = [[a.live_songs, a.live_songs == 1 ? 'Song' : 'Songs'],
    a.downloads > 0 ? [a.downloads, a.downloads == 1 ? 'Download' : 'Downloads'] : null,
    a.confirmed_videos > 0 ? [a.confirmed_videos, a.confirmed_videos == 1 ? 'Confirmed video' : 'Confirmed videos'] : null].filter(Boolean);
  for (const [n, label] of stats) { const d = document.createElement('div'); d.append(C.el('dt', null, label), C.el('dd', null, fmt(n))); $('a-stats').append(d); }

  // only the links the artist gave, each going where it says; a click is counted, never delayed
  const yt = a.youtube ? 'https://www.youtube.com/@' + encodeURIComponent(a.youtube.replace(/^@/, '')) : null;
  const links = [['instagram', 'Instagram', C.handleUrl('instagram', a.instagram)], ['tiktok', 'TikTok', C.handleUrl('tiktok', a.tiktok)],
    ['youtube', 'YouTube', yt],
    ['spotify', 'Spotify', a.spotify && /^https:\/\/open\.spotify\.com\//.test(a.spotify) ? a.spotify : null],
    ['website', 'Website', a.website && /^https:\/\//.test(a.website) ? a.website : null]].filter((l) => l[2]);
  for (const [key, name, href] of links) {
    const li = document.createElement('li'), link = C.el('a', 'link-out', name); link.href = href; link.rel = 'noopener me'; link.target = '_blank';
    link.addEventListener('click', () => C.count({ action: 'out', artist: slug, target: key }));
    li.append(link); $('a-links').append(li);
  }
  $('a-links').hidden = !links.length;

  // share: the phone's own sheet where there is one, otherwise copy the link
  $('a-share').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?a=' + encodeURIComponent(slug), st = $('a-share-status');
    if (navigator.share) { try { await navigator.share({ title: a.artist_name + ' on SONVORA', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); st.textContent = 'Link copied.'; } catch { st.textContent = url; }
  });

  // follow: kept on this device (no account), so it is never counted as a public follower
  const fb = $('a-follow'), paintFollow = () => {
    const on = C.mine.isFollowing(slug);
    fb.setAttribute('aria-pressed', String(on)); fb.querySelector('span').textContent = on ? 'Following' : 'Follow';
    fb.querySelector('svg').innerHTML = on ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.7-3.5 3.3-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.3M18 13v6M15 16h6"/>';
  };
  paintFollow();
  fb.addEventListener('click', () => {
    const on = !C.mine.isFollowing(slug); C.mine.follow(slug, a.artist_name, on, a.avatar_url); paintFollow();
    fb.classList.remove('is-pop'); void fb.offsetWidth; if (on) fb.classList.add('is-pop');
    C.toast(on ? 'Following on this device. Their new songs show in your Library.' : 'Unfollowed.', on ? null : () => { C.mine.follow(slug, a.artist_name, true, a.avatar_url); paintFollow(); });
  });

  if (a.bio) { $('a-about').hidden = false; $('a-tab-about').hidden = false; $('a-bio').textContent = a.bio; }
  $('a-tabs-name').textContent = a.artist_name;
  // the name joins the tabs once the heading has gone under the bar
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    $('a-tabs').classList.toggle('is-named', !e.isIntersecting && e.boundingClientRect.top < 0);
  }, { rootMargin: '-64px 0px 0px 0px' }).observe($('a-h'));
  if (a.since) $('a-since').textContent = 'On SONVORA since ' + new Date(a.since).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '.';

  // the list: latest or popular, fifty at a time
  // the song the artist pinned: shown first, their choice (never bought, never ranked)
  if (a.featured_track) C.rpc('public_song', { p_id: a.featured_track }).then((r) => {
    const f = r && r[0]; if (!f) return;
    const box = document.createElement('div'); box.className = 'pinned';
    const k = document.createElement('p'); k.className = 'pinned-k'; k.textContent = 'Pinned by ' + a.artist_name;
    const ol = document.createElement('ol'); ol.className = 'songs'; ol.append(C.songRow(f, { list: [f], noArtist: true, get: true }));
    box.append(k, ol); $('music').insertBefore(box, $('music').firstChild);
  }).catch(() => {});
  const list = $('a-songs'), more = $('a-more');
  function render(reset) {
    if (reset) list.textContent = '';
    for (const s of songs.slice(list.children.length)) list.append(C.songRow(s, { noArtist: true, noWave: true, get: true, list: songs }));
    more.hidden = songs.length >= a.live_songs || songs.length % PAGE !== 0;
  }
  render(true);
  $('a-play').disabled = !songs.length;
  $('a-play').addEventListener('click', () => songs[0] && C.play(songs[0], songs));
  more.addEventListener('click', async () => {
    more.disabled = true;
    try { songs = songs.concat(await fetchSongs(songs.length)); render(false); } catch { $('a-share-status').textContent = 'More songs did not load. Please try again.'; }
    more.disabled = false;
  });
  document.querySelectorAll('.seg [data-sort]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.sort === sort) return;
    sort = b.dataset.sort;
    document.querySelectorAll('.seg [data-sort]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    list.setAttribute('aria-busy', 'true');
    try { songs = await fetchSongs(0); render(true); } catch { $('a-share-status').textContent = 'The list did not load. Please try again.'; }
    list.removeAttribute('aria-busy');
  }));
})();
