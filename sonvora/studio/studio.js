// Artist Studio. Every number and state on this page comes from the database;
// when there is nothing recorded yet, it says so. specs/001-sonvora-launch/contracts/screens.md
(async () => {
  'use strict';
  const sb = window.sonvoraClient;
  const R = window.SVRights, LEGACY = ['online_video', 'monetized', 'commercial'];   // usage rights (../rights.js)
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = new Intl.NumberFormat('en');
  const n = (v) => fmt.format(v);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const day = (d) => new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------------- network: one place that turns failures into plain words
  const banner = $('#banner');
  function bannerSay(text, kind) { banner.textContent = ''; if (!text) { banner.hidden = true; return; } banner.className = 'banner' + (kind ? ' banner-' + kind : ''); banner.append(...[].concat(text)); banner.hidden = false; }
  addEventListener('offline', () => bannerSay("You're offline. Nothing you typed is lost; carry on when you're back.", 'warn'));
  addEventListener('online', () => bannerSay(''));
  function expired() {
    const a = el('a', null, 'Sign in again'); a.href = '../start.html?expired=1';
    bannerSay([el('span', null, 'Your sign-in has expired. What you typed is kept on this device. '), a], 'warn');
  }
  // run a database call; returns { data, error, message } where message is ready to show
  async function net(call) {
    if (navigator.onLine === false) return { error: true, message: "You're offline. Try again when you're back online." };
    let res;
    try { res = await call(); } catch { return { error: true, message: 'That did not reach SONVORA. Please check your connection and try again.' }; }
    const e = res && res.error;
    if (!e) return { data: res.data };
    const status = e.status || e.statusCode;
    if (status === 401 || /jwt|expired|not authenticated/i.test(e.message || '')) { expired(); return { error: e, message: 'Your sign-in has expired. Sign in again to carry on.' }; }
    if (status === 429) return { error: e, message: 'Too many tries just now. Please wait a minute and try again.' };
    return { error: e, message: 'That did not work. Please try again.' };
  }

  // ---------------- who is here
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.replace('../start.html' + (/error/.test(location.hash) ? location.hash : '')); return; }
  const user = session.user;
  let profile = null, tracks = [], jobs = {}, appeals = {}, events = [], collabs = null;

  // ---------------- the player (player.js): a stored recording plays from a short signed link to the
  // artist's own private file; the link is never shown or kept beyond the session
  const P = window.SVPlayer;
  P.init(async (t) => {
    if (!t.file_path) return null;
    const u = await net(() => sb.storage.from('recordings').createSignedUrl(t.file_path, 3600));
    return u.error || !u.data ? null : u.data.signedUrl;
  });
  const playable = (t) => ({ ...t, sub: [t.genre, t.duration_sec ? mmss(t.duration_sec) : null].filter(Boolean).join(' · ') });

  async function load() {
    const [p, t, j, a] = await Promise.all([
      sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      sb.from('tracks').select('*').order('created_at', { ascending: false }),
      sb.rpc('my_screening_state'),
      sb.from('appeals').select('track_id,status,created_at,decided_at').order('created_at'),
    ]);
    const bad = [p, t, j, a].find((r) => r.error);
    if (bad) throw bad.error;
    profile = p.data; tracks = t.data || [];
    // collaborations arrive with 20261208170000_collaborations.sql; until then the tab stays hidden
    const c = await sb.from('collaborations').select('*').order('created_at', { ascending: false });
    collabs = c.error ? null : (c.data || []);
    jobs = Object.fromEntries((j.data || []).map((x) => [x.track_id, x]));
    appeals = Object.fromEntries((a.data || []).map((x) => [x.track_id, x]));
    const since = new Date(Date.now() - 91 * 864e5).toISOString();
    const e = await sb.from('pulse_events').select('type,at,track_id,payload').gte('at', since).order('at').limit(20000);
    events = (e.data || []).map((x) => ({ ...x.payload, type: x.type, at: x.at, trackId: x.track_id }));
  }

  // the artist's own artwork, or a plain placeholder; never generated art
  function coverEl(t, cls) {
    const art = el('span', cls + ' art'); art.setAttribute('aria-hidden', 'true');
    paintCover(art, t.cover_url);
    return art;
  }
  function paintCover(node, url) {
    node.textContent = ''; node.classList.toggle('is-empty', !url);
    if (url) { const i = el('img'); i.alt = ''; i.src = url; i.onerror = () => { i.remove(); node.classList.add('is-empty'); }; node.append(i); }
  }

  // a picture the artist chose: cropped square on this device, re-encoded (which drops its location
  // and camera data), and kept small. Returns a Blob, or throws a message to show.
  // upload into the artist's own folder of a public bucket, then clear older files with the same prefix
  async function putImage(bucket, prefix, blob) {
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${user.id}/${prefix}-${Date.now()}.${ext}`;
    const up = await net(() => sb.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false }));
    if (up.error) return up;
    return { data: sb.storage.from(bucket).getPublicUrl(path).data.publicUrl, path };
  }
  async function clearImages(bucket, prefix, keep) {
    const l = await net(() => sb.storage.from(bucket).list(user.id, { limit: 1000, search: prefix + '-' }));
    const old = (l.data || []).map((o) => `${user.id}/${o.name}`).filter((p) => p.startsWith(`${user.id}/${prefix}-`) && p !== keep);
    if (old.length) await net(() => sb.storage.from(bucket).remove(old));
  }

  function pic(node, url, name) {
    node.textContent = '';
    if (url) { const i = el('img'); i.src = url; i.alt = ''; i.referrerPolicy = 'no-referrer'; node.append(i); }
    else node.textContent = (name || user.email || '?').trim().charAt(0).toUpperCase();
  }
  const nameOf = () => (profile && (profile.artist_name || profile.display_name)) || '';

  // ---------------- views
  let current = null;
  function show(id, heading) {
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== id; });
    $('#room').setAttribute('aria-busy', 'false');
    $('#loading').hidden = true;
    const key = id + location.hash;
    if (current !== key) {           // a background refresh must not move the page or the focus
      window.scrollTo(0, 0);
      const h = heading ? $(heading) : $(`#${id} h1`);
      if (h && current !== null) h.focus({ preventScroll: true });
      const v = $('#' + id);
      if (!reduce.matches) { v.classList.remove('is-in'); void v.offsetWidth; v.classList.add('is-in'); }
    }
    current = key;
  }
  function route() {
    const h = location.hash;
    const inSettings = h.startsWith('#settings');
    const onProfile = h === '#settings' || h === '#settings/profile';
    document.querySelectorAll('#studio-nav a').forEach((a) => {
      const which = onProfile ? 'profile' : inSettings ? 'settings' : /^#collab/.test(h) ? 'collabs' : 'music', on = a.dataset.nav === which;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (!profile.onboarded_at) return showProfile();
    if (h === '#profile') return showProfile();
    if (h === '#account') { location.replace('#settings/account'); return; }
    if (h === '#settings' || h.startsWith('#settings/')) return showSettings(h.split('/')[1] || 'profile');
    if (h === '#upload') return showUpload();
    if (h === '#collaborate') return showCollabNew();
    if (h === '#collabs') return showCollabs();
    if (h === '#recap' || h.startsWith('#recap/')) return showRecap(h.split('/')[1]);
    if (h.startsWith('#collab/')) return showCollab(decodeURIComponent(h.slice(8)));
    if (h.startsWith('#song/') || h.startsWith('#track/')) return showSong(decodeURIComponent(h.slice(h.indexOf('/') + 1)));
    showHome();
  }
  addEventListener('hashchange', route);

  // ---------------- profile (filled from the account, confirmed by the artist)
  const handle = (v) => { v = (v || '').trim().replace(/\s+/g, ''); if (!v || v === '@') return null; return v.startsWith('@') ? v : '@' + v; };
  // ---------------- age: one private question, asked once; no birth date is asked or kept.
  // Switches on once the database has it (20261208150000_artist_age.sql).
  const ageReady = () => !!profile && 'age_band' in profile;
  const canPublish = () => !ageReady() || profile.age_band === '18+' || (profile.age_band === '16-17' && !!profile.guardian_authorized_at);
  function ageField(host) {
    host.textContent = '';
    if (!ageReady() || profile.age_band) return;
    const fs = el('fieldset', 'group age-ask'); fs.append(el('legend', null, 'How old are you?'));
    fs.append(el('p', 'hint', 'Publishing music means licensing it, so artist accounts are for people 16 or older. Only SONVORA sees your answer; it is never shown on your page.'));
    for (const [v, t] of [['18+', '18 or older'], ['16-17', '16 or 17'], ['under', 'Under 16']]) {
      const l = el('label', 'radio'), i = document.createElement('input'); i.type = 'radio'; i.name = 'age_band'; i.value = v;
      l.append(i, el('span', null, t)); fs.append(l);
    }
    host.append(fs);
  }
  // what an artist who cannot publish yet is told
  function ageNote(band) {
    if (band === 'under') return 'SONVORA artist accounts are for people 16 or older, so we can\'t set one up for you. We have not saved your answer. You can still listen and download without an account, and you can delete this account under Settings, Account.';
    return "Because you're under 18, a parent or guardian needs to agree before you upload.";
  }
  async function saveAge(f, status) {
    const r = f.querySelector('input[name=age_band]:checked');
    if (!r) { status.classList.add('err'); status.textContent = 'Please tell us your age group.'; f.querySelector('input[name=age_band]').focus(); return false; }
    if (r.value === 'under') { status.classList.add('err'); status.textContent = ageNote('under'); return false; }
    const x = await sb.rpc('confirm_age', { p_band: r.value });
    if (x.error) { status.classList.add('err'); status.textContent = 'That did not save. Please try again.'; return false; }
    profile.age_band = r.value; profile.age_confirmed_at = new Date().toISOString();
    return true;
  }

  function showProfile() {
    ageField($('#p-age'));
    const f = $('#profile-form');
    f.artist_name.value = nameOf();
    f.instagram.value = profile.instagram || ''; f.tiktok.value = profile.tiktok || ''; f.spotify.value = profile.spotify || '';
    if (profile.instagram || profile.tiktok || profile.spotify) $('#pf-more').open = true;
    pic($('#me-pic'), profile.avatar_url, f.artist_name.value);
    // a username to start from, made from the artist name; the artist can change it here or later
    const suggest = (v) => (v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
    f.username.value = profile.slug || suggest(f.artist_name.value);
    $('#pf-user-preview').textContent = f.username.value || '…';
    $('#pf-agree').hidden = !termsReady() || !!profile.terms_accepted_at;
    $('#p-step').hidden = !!profile.onboarded_at;
    $('#p-h').textContent = profile.onboarded_at ? 'Your profile' : 'Is this you?';
    credit();
    show('v-profile');
    if (!f.artist_name.value) f.artist_name.focus();
  }
  function credit() {
    const f = $('#profile-form');
    const h = handle(f.instagram.value) || handle(f.tiktok.value);
    $('#pf-credit').textContent = (f.artist_name.value.trim() || 'Your name') + (h ? ' ' + h : '');
  }
  ['artist_name', 'instagram', 'tiktok'].forEach((k) => $('#profile-form')[k].addEventListener('input', credit));

  async function saveProfile(f) {
    const status = f.querySelector('.form-status');
    status.classList.remove('err'); status.textContent = '';
    const bad = (t, input) => { status.classList.add('err'); status.textContent = t; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } return null; };
    const name = f.artist_name.value.trim();
    if (!name) return bad('Please add your artist name.', f.artist_name);
    f.artist_name.setAttribute('aria-invalid', 'false');
    const spotify = f.spotify.value.trim() || null;
    if (spotify && !/^https:\/\/open\.spotify\.com\//.test(spotify)) return bad("That doesn't look like a Spotify link. Copy it from your artist page, or leave it empty.", f.spotify);
    const changes = { artist_name: name, instagram: handle(f.instagram.value), tiktok: handle(f.tiktok.value), spotify, onboarded_at: profile.onboarded_at || new Date().toISOString() };
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const r = await net(() => sb.from('profiles').update(changes).eq('id', user.id).select().single());
    btn.disabled = false;
    if (r.error) return bad(r.message);
    profile = r.data;
    pic($('#who-pic'), profile.avatar_url, nameOf());
    return status;
  }
  $('#pf-user').addEventListener('input', (e) => { $('#pf-user-preview').textContent = userClean(e.target.value) || '…'; });
  $('#profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, st = f.querySelector('.form-status'); st.classList.remove('err'); st.textContent = '';
    const no = (t, input) => { st.classList.add('err'); st.textContent = t; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } };
    const u = userClean(f.username.value);
    if (u && !okUser(u)) return no('A username uses 2 to 30 lowercase letters, numbers or single hyphens.', f.username);
    if (!$('#pf-agree').hidden && !f.agree.checked) return no('Please agree to the Terms, the Artist Agreement and the Privacy Notice to continue.', f.agree);
    if (f.querySelector('input[name=age_band]') && !(await saveAge(f, st))) return;
    if (!(await saveProfile(f))) return;
    if (!$('#pf-agree').hidden && !(await agree(st))) return;
    if (u && u !== profile.slug) {
      const m = await chooseUser(u);
      if (m) return no(m + ' Everything else is saved.', f.username);
    }
    $('#studio-nav').hidden = false; $('#bar-upload').hidden = false;
    location.hash = tracks.length ? '' : '#upload';
    if (location.hash === '' || location.hash === '#') route();
  });

  // ---------------- agreeing to the Terms, the Artist Agreement and the Privacy Notice: recorded once by
  // the database with the server's time and the version shown (20261210120000_accept_terms.sql)
  const TERMS_VERSION = '2026-12-09-draft';
  const termsReady = () => !!profile && 'terms_accepted_at' in profile;
  async function agree(st) {
    const r = await net(() => sb.rpc('accept_terms', { p_version: TERMS_VERSION }));
    if (r.error) { st.classList.add('err'); st.textContent = r.error.message || 'That did not save. Please try again.'; return false; }
    profile.terms_accepted_at = r.data || new Date().toISOString(); profile.terms_version = TERMS_VERSION;
    return true;
  }
  // a username: the database decides if it is taken or reserved; null means saved
  const userClean = (v) => (v || '').trim().toLowerCase().replace(/^@/, '');
  const okUser = (u) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(u) && u.length >= 2 && u.length <= 30;
  async function chooseUser(u) {
    const r = await net(() => sb.rpc('set_my_username', { p_username: u }));
    if (!r.error) { profile.slug = r.data || u; return null; }
    if (r.error.code === 'PGRST202') return 'Usernames switch on after the next database update.';
    if (/reserved/i.test(r.error.message || '')) return `@${u} is reserved. Try another.`;
    if (/taken/i.test(r.error.message || '')) return `@${u} is taken. Try another.`;
    return r.error.message || 'The username could not be saved.';
  }

  // ---------------- what stage a song is at, in words, with its one next step
  // steps: 0 uploaded · 1 screened · 2 reviewed · 3 live
  function stage(t) {
    const j = jobs[t.id] || {};
    const paused = j.status === 'failed' || j.waiting_on_service;
    switch (t.status) {
      case 'withdrawn': return { label: 'Withdrawn', meaning: 'You took this song back. Nothing more happens to it.', step: -1 };
      case 'declined': {
        const a = appeals[t.id];
        if (a && a.status === 'open') return { label: 'Appeal sent', meaning: 'A different person is looking at it again.', step: 2, declined: true };
        return { label: 'Not accepted', meaning: 'A reviewer could not accept it. You can see why and appeal.', step: 2, declined: true, needs: true };
      }
      case 'changes_requested': return { label: 'Needs a change', meaning: 'A reviewer asked for something. Change it, then send it back.', step: 2, needs: true };
      case 'live': return { label: 'Live for creators', meaning: 'Creators can find it and use it in the ways you allowed.', step: 3, done: true };
      case 'approved': return { label: 'Approved', meaning: 'Private until you make it live.', step: 2, done: true, needs: true, soft: true };
      case 'in_review': return { label: 'With a reviewer', meaning: 'A person is listening to it now.', step: 1, done: true };
      case 'screening': return { label: 'Being screened', meaning: 'VERISOUND is checking it privately.', step: 0, done: true };
      default:
        if (paused) return { label: 'Paused', meaning: "Screening isn't running right now. Nothing is wrong with your song, and it keeps its place.", step: 0, done: true, paused: true };
        if (j.status === 'running') return { label: 'Being screened', meaning: 'VERISOUND is checking it privately.', step: 0, done: true };
        if (j.status === 'done') return { label: 'Waiting for a reviewer', meaning: 'Screened. A person will listen next.', step: 1, done: true };
        return { label: 'Waiting for screening', meaning: 'In line to be checked privately.', step: 0, done: true };
    }
  }
  function segs(s) {
    const d = el('span', 'segs'); d.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) d.append(el('span', s.step >= 0 && (i < s.step || (i === s.step && s.done)) ? 'on' : i === s.step + (s.done ? 1 : 0) && s.step >= 0 ? 'next' : ''));
    return d;
  }
  function row(t) {
    const s = stage(t);
    const li = el('li', 'track'), a = el('a', 'track-link'); a.href = '#song/' + encodeURIComponent(t.id);
    const art = coverEl(t, 'track-art');
    const main = el('span', 'track-main');
    main.append(el('span', 'track-title', t.title), el('span', 'track-meta', [t.id, t.duration_sec ? mmss(t.duration_sec) : null, t.genre].filter(Boolean).join(' · ')));
    const st = el('span', 'track-state' + (s.needs && !s.soft ? ' is-needs' : ''));
    st.append(segs(s), el('span', 'track-label', s.label));
    const w = t.file_path && P.wave(playable(t), 'sp-wave-row', 40);
    if (w) w.setAttribute('aria-hidden', 'true');
    a.append(art, main, w || el('span', 'sp-wave-row is-none'), st); li.append(a);
    if (t.file_path) li.append(P.button(playable(t), 'sp-row-play'));
    return li;
  }

  // ---------------- home
  function showHome() {
    const name = nameOf();
    $('#h-h').textContent = name || 'Your studio';
    const needs = tracks.filter((t) => stage(t).needs);
    $('#upload-btn').hidden = !tracks.length;
    $('#first-drop').hidden = !!tracks.length;
    paintMe();
    paintSteps(needs);
    // nothing to report before a song is live: the section waits instead of explaining itself
    $('#perf-block').hidden = !events.length && !tracks.some((t) => t.status === 'live' || t.live_at);

    $('#needs').hidden = !needs.length;
    const nl = $('#needs-list'); nl.textContent = '';
    needs.forEach((t) => nl.append(row(t)));
    const list = $('#tracks'); list.textContent = '';
    tracks.filter((t) => !needs.includes(t)).forEach((t) => list.append(row(t)));
    renderPerformance();
    show('v-home');
  }

  // ---------------- you, at the top of home, in the order every profile uses: picture and numbers,
  // name, @username, about, link, then Edit profile and Share. Only numbers SONVORA really records:
  // there are no followers on SONVORA, so there is no follower count.
  const hasLive = () => tracks.some((t) => t.status === 'live');
  const pageUrl = () => profile && profile.slug ? new URL('../artist.html?a=' + encodeURIComponent(profile.slug), location.href).href : '';
  function paintMe() {
    const p = profile || {};
    pic($('#me-hero-pic'), p.avatar_url, nameOf());
    const b = $('#me-banner'); b.textContent = '';
    // your own banner, else your photo stands in (as on your public page), else the plain ground
    const src = p.banner_url || p.avatar_url || null;
    b.className = 'me-banner' + (src ? ' has-img' : '') + (!p.banner_url && p.avatar_url ? ' is-photo' : '');
    if (src) { const i = el('img'); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.src = src; i.onerror = () => { i.remove(); b.classList.remove('has-img'); }; b.append(i); }

    const s = window.Pulse && events.length ? window.Pulse.summarize(events, { from: 0, to: Date.now(), tracks: {} }) : null;
    const st = $('#me-stats'); st.textContent = '';
    [[tracks.length, tracks.length === 1 ? 'Song' : 'Songs'],
     [s ? s.using.creators : 0, (s && s.using.creators === 1) ? 'Creator' : 'Creators'],
     [s ? s.exposure.verifiedViews : 0, 'Views'],
     [s ? s.growth.profileVisits : 0, 'Page visits']].forEach(([v, k]) => {
      const d = el('div'); d.append(el('dd', null, n(v)), el('dt', null, k)); st.append(d);
    });

    $('#h-handle').hidden = !p.slug; if (p.slug) $('#h-handle').textContent = '@' + p.slug;
    const meta = [p.genre, p.location].filter(Boolean).join(' · ');
    $('#h-meta').textContent = meta; $('#h-meta').hidden = !meta;
    const bio = (p.bio || '').trim();
    $('#h-bio').textContent = bio; $('#h-bio').hidden = !bio;
    const link = p.website || (p.instagram && 'https://instagram.com/' + p.instagram.replace(/^@/, '')) || (p.tiktok && 'https://www.tiktok.com/@' + p.tiktok.replace(/^@/, '')) || null;
    const a = $('#h-link'); a.hidden = !link;
    if (link) { a.href = link; a.textContent = link.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''); }
    $('#me-share').hidden = !(p.slug && hasLive());
  }
  $('#me-share').addEventListener('click', async () => {
    const url = pageUrl(), st = $('#me-share-status'); st.textContent = '';
    if (!url) return;
    try {
      if (navigator.share) { await navigator.share({ title: nameOf() + ' on SONVORA', url }); return; }
      await navigator.clipboard.writeText(url); st.textContent = 'Link copied.';
    } catch (e) { if (e && e.name !== 'AbortError') st.textContent = url; }
  });

  // ---------------- next steps: cards that slide sideways, the same way music slides on the home page.
  // What to do now first (a song to make live, a video to make), then what the profile still misses.
  // A card leaves once it is done; the row leaves once nothing is left.
  const ICONS = {
    up: '<path d="M12 16V5M7 10l5-5 5 5M5 19h14"/>',
    photo: '<circle cx="12" cy="9" r="3.5"/><path d="M5 19c1.5-3.2 4-4.6 7-4.6s5.5 1.4 7 4.6"/>',
    banner: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 15l5-4 4 3 3-2 6 4"/>',
    bio: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    at: '<circle cx="12" cy="12" r="3.5"/><path d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.3 6.7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    rights: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    live: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  };
  let focusNext = null;   // the field a card leads to, focused once Edit profile is open
  function paintSteps(needs) {
    const p = profile || {};
    const approved = tracks.find((t) => t.status === 'approved');
    const cine = window.SVCine && tracks.find((t) => t.status === 'live' && window.SVCine.allowed(t));
    const now = [
      approved && { icon: 'live', h: `Make “${approved.title}” live`, p: 'Approved. Creators can find it once it’s live.', go: 'Open', href: '#song/' + encodeURIComponent(approved.id) },
      cine && { icon: 'video', h: `Make a video with “${cine.title}”`, p: 'Turn your song into a video on CINEVORA.', go: window.SVCine.launched() ? 'Create' : 'Get early access',
        href: (window.SVCine.launched() ? '' : '../') + window.SVCine.handoff(cine, { place: 'studio' }), ext: true },
    ].filter(Boolean);
    const profileSteps = [
      { done: tracks.length > 0, icon: 'up', h: 'Upload your first song', p: 'It stays private until you decide.', go: 'Upload', href: '#upload' },
      { done: !!p.avatar_url, icon: 'photo', h: 'Add a profile photo', p: 'So people know it’s you.', go: 'Add photo', field: 'ep-card' },
      canBanner() && { done: !!p.banner_url, icon: 'banner', h: 'Add a banner', p: 'The wide picture on your page.', go: 'Add banner', field: 'ep-card' },
      { done: !!(p.bio && p.bio.trim()), icon: 'bio', h: 'Write your bio', p: 'A line or two about your music.', go: 'Add bio', field: 'st-bio' },
      { done: !!p.slug, icon: 'at', h: 'Choose your username', p: 'Your @ and your page address.', go: 'Choose', field: 'st-user' },
      { done: !!(p.instagram || p.tiktok || p.youtube || p.spotify || p.website), icon: 'link', h: 'Add your links', p: 'Instagram, TikTok, Spotify or a website.', go: 'Add links', field: 'sl-ig' },
      rightsReady() && { done: !!(p.default_uses && p.default_uses.length), icon: 'rights', h: 'Set your usage rights', p: 'How creators may use your songs.', go: 'Set', href: '#settings/rights' },
    ].filter(Boolean);
    const left = profileSteps.filter((x) => !x.done), done = profileSteps.length - left.length;
    const cards = [...now, ...left];
    $('#steps').hidden = !cards.length;
    if (!cards.length) return;
    $('#steps-h').textContent = left.length ? 'Complete your profile' : 'Next steps';
    $('#steps-count').textContent = left.length ? `${done} of ${profileSteps.length} done` : '';
    const ol = $('#steps-list'); ol.textContent = '';
    cards.forEach((c) => {
      const li = el('li', 'ns-card');
      const ic = el('span', 'ns-icon'); ic.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[c.icon] + '</svg>';
      const a = el('a', 'btn btn-small ns-go', c.go);
      a.href = c.href || '#settings/profile';
      if (c.ext) { a.target = '_blank'; a.rel = 'noopener'; }
      if (c.field) a.addEventListener('click', () => { focusNext = c.field; });
      li.append(ic, el('h3', 'ns-h', c.h), el('p', 'ns-p', c.p), a);
      ol.append(li);
    });
  }
  // the arrows, for a mouse; fingers swipe
  document.querySelectorAll('.ns-btn').forEach((b) => b.addEventListener('click', () => {
    const ol = $('#steps-list');
    ol.scrollBy({ left: Number(b.dataset.dir) * ol.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));

  // ---------------- light or dark: the same switch and the same choice as the music pages
  {
    const rootEl = document.documentElement, sw = $('#theme-btn');
    const sun = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
    const moon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
    const paint = () => { const light = rootEl.dataset.theme === 'light'; sw.innerHTML = light ? moon : sun; sw.setAttribute('aria-label', light ? 'Switch to dark' : 'Switch to light'); sw.title = light ? 'Dark' : 'Light'; };
    sw.addEventListener('click', () => {
      if (rootEl.dataset.theme === 'light') delete rootEl.dataset.theme; else rootEl.dataset.theme = 'light';
      try { localStorage.setItem('sonvora.theme', rootEl.dataset.theme === 'light' ? 'light' : 'dark'); } catch {}
      paint();
    });
    paint();
  }

  // ---------------- performance: the three questions, from recorded events only
  let days = 30;
  document.querySelectorAll('.range button').forEach((b) => b.addEventListener('click', () => {
    days = +b.dataset.days;
    document.querySelectorAll('.range button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderPerformance();
  }));
  function stat(value, label, sub) {
    const d = el('div', 'stat');
    d.append(el('p', 'stat-value', value), el('p', 'stat-label', label));
    if (sub) d.append(el('p', 'stat-sub', sub));
    return d;
  }
  const PLATFORM = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' };
  function renderPerformance() {
    const box = $('#perf'); box.textContent = '';
    $('#recap-link').hidden = !tracks.some((t) => t.live_at);
    $('.range').hidden = !events.length;   // a period switch over nothing is noise
    if (!events.length) {
      const p = el('div', 'empty');
      const live = tracks.some((t) => t.status === 'live');
      p.append(el('p', 'empty-h', 'Nothing yet.'), el('p', null, live ? 'Videos made with your songs show up here.' : 'Shows up once a song is live.'));
      box.append(p);
      return;
    }
    const to = Date.now(), from = to - days * 864e5;
    const titles = Object.fromEntries(tracks.map((t) => [t.id, { title: t.title }]));
    const s = window.Pulse.summarize(events, { from, to, tracks: titles });
    const row3 = el('div', 'stats');
    row3.append(
      stat(n(s.using.creators), s.using.creators === 1 ? 'creator used your music' : 'creators used your music',
        `${n(s.using.videos)} ${s.using.videos === 1 ? 'video' : 'videos'} · ${n(s.using.downloads)} ${s.using.downloads === 1 ? 'download' : 'downloads'}`),
      stat(n(s.exposure.verifiedViews), 'confirmed views',
        s.exposure.reportedViews ? `plus ${n(s.exposure.reportedViews)} reported by creators, not yet confirmed` : 'every view here is confirmed'),
      stat(n(s.growth.profileVisits), s.growth.profileVisits === 1 ? 'visit to your page' : 'visits to your page',
        `${n(s.growth.clicks)} ${s.growth.clicks === 1 ? 'click' : 'clicks'} on your links · visits are not people, clicks are not followers`),
    );
    box.append(row3);
    if (s.placements.length) {
      const sec = el('div', 'perf-sec'); sec.append(el('h3', null, 'Videos made with your music'));
      const ol = el('ol', 'placements');
      for (const p of s.placements.slice(0, 12)) {
        const li = el('li'), main = el('span', 'track-main');
        const title = p.url ? Object.assign(el('a', 'track-title', p.title || 'Video'), { href: p.url, target: '_blank', rel: 'noopener' }) : el('span', 'track-title', p.title || 'Video');
        main.append(title, el('span', 'track-meta', [p.handle, PLATFORM[p.platform] || p.platform, (titles[p.trackId] || {}).title].filter(Boolean).join(' · ')));
        li.append(main, el('span', 'num', n(p.viewsTotal) + ' views'), el('span', 'evidence' + (p.verified ? ' is-verified' : ''), p.evidenceLabel));
        ol.append(li);
      }
      sec.append(ol); box.append(sec);
    }
    // what creators licensed the music for: from the uses each download covered
    if (s.licensedFor.downloads) {
      const sec = el('div', 'perf-sec'); sec.append(el('h3', null, 'What creators licensed it for'));
      for (const u of s.licensedFor.uses) {
        const r = el('div', 'bar-row bar-row-wide');
        const track = el('span', 'bar-track'), fill = el('span', 'bar-fill'); fill.style.transform = `scaleX(${u.share})`; track.append(fill);
        r.append(el('span', null, (R.byKey(u.key) || { label: u.key }).label), track, el('span', 'num', Math.round(u.share * 100) + '%'));
        sec.append(r);
      }
      sec.append(el('p', 'hint', `Of ${n(s.licensedFor.downloads)} ${s.licensedFor.downloads === 1 ? 'download' : 'downloads'} in this period. One download can cover several uses, so these don't add up to 100%. It is what creators chose, not proof of what they published.`));
      sec.lastChild.classList.add('perf-note');
      box.append(sec);
    }
    if (s.exposure.platforms.length > 1) {
      const sec = el('div', 'perf-sec'); sec.append(el('h3', null, 'Views by platform'));
      const max = Math.max(...s.exposure.platforms.map((p) => p.views), 1);
      for (const p of s.exposure.platforms) {
        const r = el('div', 'bar-row');
        const track = el('span', 'bar-track'), fill = el('span', 'bar-fill'); fill.style.transform = `scaleX(${p.views / max})`; track.append(fill);
        r.append(el('span', null, PLATFORM[p.key] || p.key), track, el('span', 'num', n(p.views)));
        sec.append(r);
      }
      box.append(sec);
    }
  }

  // ---------------- upload: the file goes up while the artist checks the details
  let pending = null;   // { info, file, path, progress, done, error }
  const DRAFT = 'sonvora.upload-draft';
  function showUpload() {
    $('#u-agree').hidden = true;
    if (termsReady() && !profile.terms_accepted_at) {
      $('#u-pick').hidden = true; $('#u-details').hidden = true; $('#u-age').hidden = true; $('#u-agree').hidden = false;
      show('v-upload', '#u-agree-h');
      return;
    }
    // not able to publish yet: ask the age once, or say plainly why uploading waits
    if (!canPublish()) {
      $('#u-pick').hidden = true; $('#u-details').hidden = true; $('#u-age').hidden = false;
      const body = $('#u-age-body'); body.textContent = '';
      if (!profile.age_band) {
        const f = el('form', 'form u-age-form'); f.noValidate = true; const host = el('div'); ageField(host); f.append(host);
        const b = el('button', 'btn btn-wide', 'Continue'); b.type = 'submit'; const st = el('p', 'form-status'); st.setAttribute('role', 'status');
        f.append(b, st); body.append(f);
        f.addEventListener('submit', async (e) => { e.preventDefault(); st.classList.remove('err'); st.textContent = ''; if (await saveAge(f, st)) showUpload(); });
      } else if (profile.age_band === '16-17') {
        // one tick: a parent or guardian agrees (20261210140000_guardian_tick.sql)
        const f = el('form', 'form u-age-form'); f.noValidate = true;
        const l = el('label', 'check agree'), i = document.createElement('input'); i.type = 'checkbox'; i.name = 'guardian';
        l.append(i, el('span', null, 'My parent or guardian knows and agrees that I upload my music and let creators use it on SONVORA.'));
        const b = el('button', 'btn btn-wide', 'Continue'); b.type = 'submit'; const st = el('p', 'form-status'); st.setAttribute('role', 'status');
        f.append(l, b, st); body.append(f);
        f.addEventListener('submit', async (e) => {
          e.preventDefault(); st.classList.remove('err'); st.textContent = '';
          if (!i.checked) { st.classList.add('err'); st.textContent = 'Please tick the box to continue.'; i.focus(); return; }
          const x = await sb.rpc('confirm_guardian');
          if (x.error) { st.classList.add('err'); st.textContent = 'That did not save. Please try again.'; return; }
          profile.guardian_authorized_at = x.data || new Date().toISOString(); showUpload();
        });
      } else body.append(el('p', 'lede-s', ageNote(profile.age_band)));
      show('v-upload', '#u-age-h');
      return;
    }
    $('#u-age').hidden = true;
    if (!pending) { $('#u-pick').hidden = false; $('#u-details').hidden = true; }
    show('v-upload', pending ? '#u-h2' : '#u-h');
  }
  $('#u-agree').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target, st = f.querySelector('.form-status'); st.classList.remove('err'); st.textContent = '';
    if (!f.agree.checked) { st.classList.add('err'); st.textContent = 'Please tick the box to continue.'; f.agree.focus(); return; }
    if (await agree(st)) showUpload();
  });
  const drop = $('#drop'), fileInput = $('#file');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
  drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) start(f); });
  fileInput.addEventListener('change', () => { const f = fileInput.files[0]; if (f) start(f); fileInput.value = ''; });

  async function start(file) {
    const status = $('#pick-status'); status.classList.remove('err'); status.textContent = 'Reading your file…';
    drop.classList.add('is-busy');
    let info;
    try { info = await window.SonvoraAudio.inspect(file); }
    catch (e) {
      drop.classList.remove('is-busy');
      status.classList.add('err');
      status.textContent = e.code === 'too_big' ? 'That file is over 50 MB. Please export a smaller copy, such as a 320 kbps MP3.' : e.code === 'not_audio' ? "That doesn't look like an audio file. Please choose a WAV, AIFF, FLAC, MP3, AAC or OGG." : 'We could not read that file. Please try another copy.';
      return;
    }
    drop.classList.remove('is-busy');
    const dup = tracks.find((t) => t.file_sha256 === info.hash);
    if (dup) {
      status.classList.add('err'); status.textContent = '';
      const a = el('a', null, `"${dup.title}"`); a.href = '#song/' + encodeURIComponent(dup.id);
      status.append(`You've already submitted this recording as `, a, '.');
      return;
    }
    status.textContent = '';
    pending = { info, file, path: `${user.id}/${info.hash}.${info.ext}`, progress: 0, done: false, error: null };
    fillDetails(info);
    $('#u-pick').hidden = true; $('#u-details').hidden = false;
    $('#d-title').focus();
    upload();
  }

  // ---------------- usage rights (../rights.js). The five newer permissions switch on by themselves
  // once the database has them (20261208140000_usage_rights.sql); until then only the first three
  // are offered, so nothing is shown that cannot be saved.
  const rightsReady = () => !!profile && 'default_uses' in profile;
  const offered = () => R.USES.filter((u) => rightsReady() || LEGACY.includes(u.key));
  function rightsPick(host) {
    host.textContent = '';
    for (const u of offered()) {
      const l = el('label', 'check check-rich'), i = document.createElement('input');
      i.type = 'checkbox'; i.name = u.col;
      const t = el('span'); t.append(el('b', null, u.label), el('span', 'hint', u.hint));
      l.append(i, t); host.append(l);
    }
  }
  const rightCols = (f) => R.USES.map((u) => u.col).filter((k) => f[k]);

  function fillDetails(info) {
    const f = $('#u-details');
    f.reset();
    rightsPick($('#u-rights'));
    // the artist's defaults fill the form; they never reach a song already uploaded
    const defs = rightsReady() ? (profile.default_uses || []) : [];
    defs.forEach((k) => { const u = R.byKey(k); if (u && f[u.col]) f[u.col].checked = true; });
    $('#u-defaults-note').hidden = !defs.length;
    $('#fb-name').textContent = info.name;
    const lis = $('#u-listen'); lis.textContent = '';
    if (!info.undecodable && pending && pending.file) {
      const lt = P.local(pending.file, info);
      lis.append(P.button(lt, 'sp-big'), P.wave(lt, 'sp-wave-big') || el('p', 'listen-sub', 'Check it is the right take before you send it.'));
    }
    lis.hidden = !lis.childNodes.length;
    f.title.value = info.title || '';
    if (info.tags && info.tags.genre) { const o = [...f.genre.options].find((x) => x.text.toLowerCase() === info.tags.genre.toLowerCase()); if (o) f.genre.value = o.value; }
    // a draft kept from a lapsed session or a reload, for this same file
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null');
      if (d && d.hash === info.hash) {
        if (d.title) f.title.value = d.title;
        if (d.genre) f.genre.value = d.genre;
        ['confirm', ...rightCols(f)].forEach((k) => { if (k in d) f[k].checked = !!d[k]; });
        if (d.ai_use) { const r = f.querySelector(`input[name=ai_use][value="${d.ai_use}"]`); if (r) r.checked = true; }
      }
    } catch {}
    const facts = $('#facts'); facts.textContent = '';
    const add = (k, v, note) => { const d = el('div'); d.append(el('dt', null, k)); const dd = el('dd', null, v); if (note) dd.append(el('span', 'opt', ' ' + note)); d.append(dd); facts.append(d); };
    if (info.duration) add('Length', mmss(info.duration));
    if (info.bpm) add('Tempo', `${info.bpm.value} BPM`, info.bpm.from === 'estimate' ? 'estimated' : 'from the file');
    if (info.key) add('Key', info.key, 'from the file');
    if (info.sampleRate) add('Sample rate', `${(info.sampleRate / 1000).toFixed(1)} kHz`);
    if (info.channels) add('Channels', info.channels === 1 ? 'Mono' : info.channels === 2 ? 'Stereo' : String(info.channels));
    add('Size', `${(info.size / 1048576).toFixed(1)} MB`);
    if (info.undecodable) add('Audio', 'Your browser could not play this file, so we will measure it on our side.');
    syncUpload();
  }
  $('#u-details').addEventListener('input', () => {
    if (!pending) return;
    const f = $('#u-details'), ai = f.querySelector('input[name=ai_use]:checked');
    const d = { hash: pending.info.hash, title: f.title.value, genre: f.genre.value, ai_use: ai && ai.value };
    ['confirm', ...rightCols(f)].forEach((k) => { d[k] = f[k].checked; });
    try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch {}
  });

  async function upload() {
    const p = pending; p.error = null; p.progress = 0; syncUpload();
    const { data: { session: s } } = await sb.auth.getSession();
    if (!s) { expired(); p.error = 'expired'; syncUpload(); return; }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${window.SONVORA.supabaseUrl}/storage/v1/object/recordings/${p.path}`);
    xhr.setRequestHeader('Authorization', 'Bearer ' + s.access_token);
    xhr.setRequestHeader('apikey', window.SONVORA.supabaseKey);
    xhr.setRequestHeader('Content-Type', p.info.mime);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && p === pending) { p.progress = e.loaded / e.total; syncUpload(); } };
    xhr.onload = () => {
      if (p !== pending) return;
      // 409: this exact file is already in the artist's private folder (an earlier, unfinished try)
      if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 409 || /already exists/i.test(xhr.responseText)) { p.done = true; p.progress = 1; }
      else p.error = xhr.status === 413 ? 'too_big' : xhr.status === 401 || xhr.status === 403 ? 'expired' : 'failed';
      if (p.error === 'expired') expired();
      syncUpload();
    };
    xhr.onerror = () => { if (p === pending) { p.error = navigator.onLine === false ? 'offline' : 'failed'; syncUpload(); } };
    xhr.send(p.file);
  }
  $('#fb-retry').addEventListener('click', () => { if (pending && pending.error === 'too_big') { pending = null; showUpload(); } else if (pending) upload(); });
  addEventListener('online', () => { if (pending && pending.error === 'offline') upload(); });

  function syncUpload() {
    const p = pending; if (!p) return;
    const state = $('#fb-state'), meter = $('#fb-meter'), retry = $('#fb-retry');
    meter.style.transform = `scaleX(${p.progress})`;
    meter.parentElement.setAttribute('aria-valuenow', String(Math.round(p.progress * 100)));
    retry.hidden = !p.error;
    state.classList.toggle('is-err', !!p.error);
    if (p.error) {
      state.textContent = { too_big: 'Too large to upload', expired: 'Paused · sign in again', offline: "Paused · you're offline" }[p.error] || 'Upload failed';
      retry.textContent = p.error === 'too_big' ? 'Choose a smaller file' : 'Try the upload again';
      return;
    }
    state.textContent = p.done ? 'Uploaded privately' : `Uploading… ${Math.round(p.progress * 100)}%`;
  }

  $('#u-details').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, status = $('#details-status'), p = pending;
    status.classList.remove('err'); status.textContent = '';
    f.querySelectorAll('[aria-invalid]').forEach((x) => x.setAttribute('aria-invalid', 'false'));
    const fail = (t, focus) => { status.classList.add('err'); status.textContent = t; if (focus) { focus.setAttribute('aria-invalid', 'true'); focus.focus(); } };
    const title = f.title.value.trim();
    if (!title) return fail('Please add the song title.', f.title);
    const ai = f.querySelector('input[name=ai_use]:checked');
    if (!ai) return fail('Please tell us whether AI was used. Any answer is fine.', f.querySelector('input[name=ai_use]'));
    if (!f.confirm.checked) return fail('Please tick the box at the bottom: we can only accept songs you have the rights to share.', f.confirm);
    if (!p) return fail('Please choose the file again.');
    if (p.error) return fail('The upload has not finished. Use "Try the upload again" above; your answers are kept.');
    const btn = $('#submit-track'); btn.disabled = true;
    if (!p.done) {
      status.textContent = 'Finishing the upload…';
      await new Promise((r) => { const t = setInterval(() => { if (p.done || p.error) { clearInterval(t); r(); } }, 250); });
      if (p.error) { btn.disabled = false; return fail('The upload has not finished. Use "Try the upload again" above; your answers are kept.'); }
    }
    status.textContent = 'Submitting…';
    const row = {
      title, file_path: p.path, file_sha256: p.info.hash, original_filename: p.info.name.slice(0, 255), mime: p.info.mime, size_bytes: p.info.size,
      duration_sec: p.info.duration || null, channels: p.info.channels || null, sample_rate: p.info.sampleRate || null,
      peaks: p.info.peaks || null, bpm: p.info.bpm ? p.info.bpm.value : null, musical_key: p.info.key || null, genre: f.genre.value || null,
      writes_composition: true, owns_recording: true, ai_use: ai.value,
      ...Object.fromEntries(rightCols(f).map((k) => [k, f[k].checked])),
      ...(rightsReady() ? { attribution_terms: R.TERMS } : {}),
    };
    const r = await net(() => sb.from('tracks').insert(row).select().single());
    btn.disabled = false;
    if (r.error) return fail(r.error.code === '23505' ? 'You have already submitted this recording.' : r.message);
    pending = null; status.textContent = '';
    try { sessionStorage.removeItem(DRAFT); } catch {}
    tracks.unshift(r.data);
    if (p.collab) { await net(() => sb.rpc('collab_link_track', { p_collab: p.collab, p_track: r.data.id })); const c = (collabs || []).find((x) => x.id === p.collab); if (c) c.track_id = r.data.id; }
    const j = await sb.rpc('my_screening_state');
    if (!j.error) jobs = Object.fromEntries((j.data || []).map((x) => [x.track_id, x]));
    location.hash = '#song/' + encodeURIComponent(r.data.id);
  });

  // ---------------- one song: where it is, honestly, and the one thing it needs
  let song = null, confirmAction = null;
  async function setCover(url, path) {
    const t = tracks.find((x) => x.id === song), st = $('#s-cover-status');
    const r = await net(() => sb.from('tracks').update({ cover_url: url }).eq('id', t.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    Object.assign(t, r.data);
    await clearImages('covers', t.id, path);
    st.textContent = url ? 'Cover saved.' : 'Cover removed.';
    showSong(t.id);
  }
  // a picture goes through the editor first: placed, zoomed and previewed before anything uploads
  async function coverFrom(file) {
    if (!file || !song) return;
    const st = $('#s-cover-status'); st.classList.remove('err'); st.textContent = '';
    let blob; try { blob = await window.SVCover.open(file, { noun: 'cover', size: 1200 }); } catch (m) { st.classList.add('err'); st.textContent = m; return; }
    if (!blob) return;
    st.textContent = 'Uploading…';
    const up = await putImage('covers', song, blob);
    if (up.error) { st.classList.add('err'); st.textContent = up.message; return; }
    setCover(up.data, up.path);
  }
  $('#s-cover-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; coverFrom(f); });
  window.SVCover.dropZone($('#s-cover-edit'), (f) => { if (!document.querySelector('#s-cover-edit .cover-actions').hidden) coverFrom(f); });
  $('#s-cover-remove').addEventListener('click', () => { const st = $('#s-cover-status'); st.classList.remove('err'); st.textContent = 'Removing…'; setCover(null, null); });

  function showSong(id) {
    const t = tracks.find((x) => x.id === id);
    if (!t) { location.hash = ''; return; }
    if (song !== t.id) { $('#s-status').textContent = ''; $('#s-form-status').textContent = ''; $('#s-confirm').hidden = true; }
    song = t.id;
    const s = stage(t), j = jobs[t.id] || {};
    $('#s-id').textContent = t.id;
    $('#s-h').textContent = t.title;
    // the seal is pressed only once a person has approved the song; it never stands for anything else
    $('#s-seal').hidden = !['approved', 'live'].includes(t.status);
    const st = $('#s-stage'); st.textContent = ''; st.className = 'song-stage' + (s.needs && !s.soft ? ' is-needs' : '');
    st.append(segs(s), el('span', null, s.label));

    // listen: the recording itself, first
    const lis = $('#s-listen'); lis.textContent = '';
    lis.hidden = !t.file_path;
    if (t.file_path) {
      const w = P.wave(playable(t), 'sp-wave-big');
      const info = el('div', 'listen-info');
      info.append(el('p', 'listen-h', 'Listen'), el('p', 'listen-sub', [t.duration_sec ? mmss(t.duration_sec) : null, t.bpm ? t.bpm + ' BPM' : null, t.genre].filter(Boolean).join(' · ') || 'Your recording'));
      lis.append(P.button(playable(t), 'sp-big'), w || info);
      if (w) { w.setAttribute('role', 'img'); w.setAttribute('aria-label', 'Waveform of ' + t.title + '. Click a point to play from there.'); }
    }

    // cover art: the artist's own, editable while the song can still be edited
    paintCover($('#s-cover'), t.cover_url);
    const editable = !['declined', 'withdrawn'].includes(t.status);
    $('#s-cover-edit').hidden = !editable && !t.cover_url;
    document.querySelector('#s-cover-edit .cover-actions').hidden = !editable;
    $('#s-cover-label').textContent = t.cover_url ? 'Change cover' : 'Add cover';
    $('#s-cover-remove').hidden = !t.cover_url;
    if (song !== t.id) $('#s-cover-status').textContent = '';

    // what happens now
    const now = $('#s-now'); now.textContent = '';
    now.className = 'now' + (s.needs && !s.soft ? ' is-needs' : '');
    now.append(el('p', 'now-meaning', s.meaning));
    if (t.reviewer_note && ['changes_requested', 'declined'].includes(t.status)) {
      const q = el('blockquote', 'note'); q.append(el('p', 'note-by', 'From your reviewer'), el('p', null, t.reviewer_note)); now.append(q);
    }
    if (t.status === 'changes_requested') {
      now.append(el('p', 'hint', 'Change the details below if needed, then send it back. You keep your place.'));
      now.append(action('Send it back for review', () => rpc('resubmit_track', { p_track: t.id }, 'Sent back. A reviewer will look again.')));
    } else if (t.status === 'declined' && !(appeals[t.id] && appeals[t.id].status === 'open')) {
      const form = el('form', 'form appeal'); form.noValidate = true;
      const fld = el('div', 'field'); const lab = el('label', null, 'Why should we look again?'); lab.htmlFor = 's-appeal';
      const ta = el('textarea'); ta.id = 's-appeal'; ta.maxLength = 2000; ta.rows = 4;
      fld.append(lab, ta);
      const btn = el('button', 'btn', 'Send appeal'); btn.type = 'submit';
      form.append(fld, el('p', 'hint', 'A different person reads every appeal. Proof helps: stems, a session file, or a link to where you released it.'), btn);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (ta.value.trim().length < 10) { ta.setAttribute('aria-invalid', 'true'); ta.focus(); return say('Please say a little more, at least a sentence.', true); }
        rpc('appeal_track', { p_track: t.id, p_message: ta.value.trim() }, "Appeal sent. We'll email you when it's decided.");
      });
      now.append(form);
    } else if (t.status === 'declined') {
      now.append(el('p', 'hint', `Appeal sent on ${day(appeals[t.id].created_at)}.`));
    } else if (t.status === 'approved') {
      const allowed = R.allowed(t).length > 0;
      if (!allowed) now.append(el('p', 'hint', 'Tick at least one use under usage rights first, so creators know what they may do.'));
      // songs uploaded before the credit terms existed accept them here, once
      const needsTerms = 'attribution_terms' in t && !t.attribution_terms;
      let ok = null;
      if (needsTerms) {
        const l = el('label', 'check'); ok = document.createElement('input'); ok.type = 'checkbox';
        const tx = el('span', null, 'I agree that every licence SONVORA issues for this song requires creators to credit me and SONVORA. ');
        const a = el('a', null, 'The terms'); a.href = '../artist-agreement.html#credit'; a.target = '_blank'; a.rel = 'noopener'; tx.append(a);
        l.append(ok, tx); now.append(l);
      }
      const b = action('Make it live', async () => {
        if (ok && !ok.checked) { ok.focus(); say('Please agree to the credit terms first.', true); return; }
        if (ok) {
          const r = await net(() => sb.from('tracks').update({ attribution_terms: R.TERMS }).eq('id', t.id).select().single());
          if (r.error) { say(r.message, true); return; }
          Object.assign(t, r.data);
        }
        return rpc('make_live', { p_track: t.id }, 'Live. Creators can find it now.');
      });
      b.disabled = !allowed;
      now.append(b);
    } else if (t.status === 'live') {
      // where creators find it: the song's public page, and the artist's
      const pub = el('p', 'public-links');
      const song = el('a', 'link link-arrow', 'Open its public page'); song.href = '../track.html?id=' + encodeURIComponent(t.id); pub.append(song);
      if (profile && profile.slug) { const me = el('a', 'link link-arrow', 'Your artist page'); me.href = '../artist.html?a=' + encodeURIComponent(profile.slug); pub.append(me); }
      now.append(pub);
      const b = el('button', 'btn btn-outline', 'Take it down'); b.type = 'button';
      b.addEventListener('click', () => rpc('unpublish', { p_track: t.id }, 'Taken down. Creators can no longer find it; licences already issued keep their terms.'));
      now.append(b);
    } else if (s.paused) {
      now.append(el('p', 'hint', 'You can leave this page. We will carry on as soon as screening is running.'));
    } else if (t.status !== 'withdrawn') {
      now.append(el('p', 'hint', 'You can leave this page. Its progress is saved here.'));
    }

    // journey with dates
    const ol = $('#s-journey'); ol.textContent = '';
    const screened = j.status === 'done' || ['in_review', 'changes_requested', 'approved', 'live', 'declined'].includes(t.status);
    const reviewed = ['changes_requested', 'approved', 'live', 'declined'].includes(t.status);
    const steps = [
      ['Uploaded privately', day(t.created_at), 'done'],
      ['Screened privately', screened ? (j.finished_at ? day(j.finished_at) : 'Done') : s.paused ? 'Paused' : j.status === 'running' ? 'In progress' : 'Not yet', screened ? 'done' : (t.status === 'withdrawn' ? '' : 'now')],
      ['Reviewed by a person', reviewed ? `${{ changes_requested: 'Change asked', approved: 'Approved', live: 'Approved', declined: 'Not accepted' }[t.status]} · ${t.reviewed_at ? day(t.reviewed_at) : ''}` : t.status === 'in_review' ? 'In progress' : 'Not yet', reviewed ? 'done' : t.status === 'in_review' ? 'now' : ''],
      ['Live for creators', t.status === 'live' ? (t.live_at ? day(t.live_at) : 'Live') : t.status === 'approved' ? 'When you choose' : 'Not yet', t.status === 'live' ? 'done' : t.status === 'approved' ? 'now' : ''],
    ];
    steps.forEach(([h, sub, cls]) => { const li = el('li', cls ? 'is-' + cls : ''); li.append(el('span', 'j-mark'), el('span', 'j-h', h), el('span', 'j-sub', sub)); ol.append(li); });

    // details and permissions
    const f = $('#s-form'); const locked = ['declined', 'withdrawn'].includes(t.status);
    f.title.value = t.title; f.genre.value = t.genre || '';
    rightsPick($('#s-rights'));
    rightCols(f).forEach((k) => { f[k].checked = !!t[k]; });
    // the artist's pick, once the database has it
    const canPick = 'highlight_start' in t;
    $('#s-pick-field').hidden = !canPick;
    f.pick.value = canPick && typeof t.highlight_start === 'number' ? mmss(t.highlight_start) : '';
    f.pick.setAttribute('aria-invalid', 'false');
    f.querySelectorAll('input, select, button').forEach((x) => { x.disabled = locked; });
    $('#s-licence-note').hidden = t.status !== 'live';
    const facts = $('#s-facts'); facts.textContent = '';
    const add = (k, v) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); facts.append(d); };
    if (t.duration_sec) add('Length', mmss(t.duration_sec));
    if (t.bpm) add('Tempo', `${t.bpm} BPM`);
    add('AI use', { none: 'None', assisted: 'Some parts', generated: 'Mostly generated' }[t.ai_use]);
    add('File', t.original_filename || '—');

    $('#s-withdraw').hidden = !['submitted', 'screening', 'in_review', 'changes_requested', 'approved'].includes(t.status);
    show('v-song');
    trace(t);
  }

  // ---------------- TRACE: the recording's history, written by the database; shown once it exists
  const utc = (d) => new Date(d).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const short = (h) => h ? h.slice(0, 8) + '…' + h.slice(-8) : '—';
  const STATUS_WORDS = { screening: 'Screening started', in_review: 'Waiting for a reviewer', changes_requested: 'A reviewer asked for changes', approved: 'Approved by a reviewer', live: 'Made live', declined: 'Declined by a reviewer', withdrawn: 'Withdrawn', submitted: 'Back to submitted' };
  function traceLine(e) {
    const d = e.data || {};
    if (e.kind === 'submitted') return [d.backfilled ? 'Uploaded (history began later)' : 'Submitted', `SHA-256 ${short(d.sha256)}`];
    if (e.kind === 'permissions') {
      const b = d.before || {}, a = d.after || {}, on = [], off = [];
      for (const u of R.USES) { if (a[u.col] && !b[u.col]) on.push(u.label); if (!a[u.col] && b[u.col]) off.push(u.label); }
      return ['Usage rights changed', [on.length ? 'Allowed: ' + on.join(', ') : '', off.length ? 'Removed: ' + off.join(', ') : ''].filter(Boolean).join(' · ')];
    }
    if (e.kind === 'credit_terms') return ['Credit terms accepted', d.accepted || ''];
    if (e.kind === 'details') return ['Details changed', d.title ? `Title: ${d.title}` : ''];
    if (e.kind === 'status') return [STATUS_WORDS[d.to] || 'Status changed', ''];
    if (e.kind === 'cover') return ['Cover changed', ''];
    return [e.kind, ''];
  }
  let traceFor = null;
  async function trace(t) {
    const box = $('#s-trace'); traceFor = t.id;
    const r = await sb.from('trace_events').select('id,kind,at,data,prev_hash,hash').eq('track_id', t.id).order('id');
    if (traceFor !== t.id) return;
    if (r.error || !(r.data || []).length) { box.hidden = true; return; }
    const ev = r.data, first = ev[0];
    const id = $('#s-trace-id'); id.textContent = '';
    for (const [k, v] of [['Recording ID', t.id], ['First received', utc(first.at)], ['SHA-256', short(first.data && first.data.sha256)], ['Copyright transfer', 'None']]) {
      const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); id.append(d);
    }
    const ol = $('#s-trace-log'); ol.textContent = '';
    for (const e of ev.slice().reverse()) {
      const [h, sub] = traceLine(e), li = el('li');
      li.append(el('span', 'trace-h', h), el('span', 'trace-t', utc(e.at)));
      if (sub) li.append(el('span', 'trace-sub', sub));
      ol.append(li);
    }
    const v = await sb.rpc('trace_verify', { p_track: t.id });
    const row = v.data && v.data[0];
    $('#s-trace-check').textContent = row ? (row.intact ? `History intact: all ${row.entries} entries check out.` : 'This history does not check out. Contact SONVORA.') : '';
    $('#s-trace-status').textContent = '';
    box.hidden = false;
  }
  $('#s-trace-get').addEventListener('click', async () => {
    const t = tracks.find((x) => x.id === song), st = $('#s-trace-status'); if (!t) return;
    st.classList.remove('err'); st.textContent = 'Preparing…';
    const { data: { session } } = await sb.auth.getSession();
    let out = null;
    try {
      const res = await fetch(`${window.SONVORA.supabaseUrl}/functions/v1/trace-receipt`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session && session.access_token), apikey: window.SONVORA.supabaseKey }, body: JSON.stringify({ track: t.id }) });
      if (res.ok) out = await res.json();
    } catch {}
    if (!out) { st.classList.add('err'); st.textContent = "The proof of submission isn't available yet. It needs SONVORA's receipt service switched on."; return; }
    const r = out.receipt;
    const text = ['SONVORA TRACE: PROOF OF SUBMISSION', '', `Recording: ${r.recording.title}`, `Recording ID: ${r.recording.id}   Reference: ${r.recording.reference}`,
      `Submitted by: ${r.submitted_by || '—'}`, `Received: ${utc(r.received_at)}`, `SHA-256: ${r.recording.sha256 || '—'}`, `Copyright transfer: ${r.copyright_transfer}`, '',
      r.notice, '', 'HISTORY', ...r.history.map((e) => `  ${utc(e.at)}  ${traceLine(e).filter(Boolean).join(' · ')}`), '',
      out.signed ? `Signed by SONVORA (${out.alg}). Public key: ${out.public_key}\nSignature: ${out.signature}\nThe signature covers the JSON below with its keys sorted.` : 'NOT SIGNED: SONVORA has not switched on receipt signing yet. The history hashes below still let anyone check the chain.',
      '', '---- machine-readable ----', JSON.stringify(out, null, 2)].join('\n');
    saveFile(`SONVORA TRACE ${t.id}.txt`, text);
    st.textContent = out.signed ? 'Downloaded, signed by SONVORA.' : 'Downloaded. Not signed yet: SONVORA has not switched signing on.';
  });
  function saveFile(name, text) {
    const url = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: 'text/plain' }));
    const a = el('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function action(label, fn) { const b = el('button', 'btn', label); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function say(text, err) { const s = $('#s-status'); s.classList.toggle('err', !!err); s.textContent = text; }
  async function rpc(name, args, ok) {
    say('');
    document.querySelectorAll('#s-now button').forEach((b) => { b.disabled = true; });
    const r = await net(() => sb.rpc(name, args));
    if (r.error) { document.querySelectorAll('#s-now button').forEach((b) => { b.disabled = false; }); return say(r.error.code === '23514' ? "That can't be done at this stage. Refresh to see the latest." : r.message, true); }
    await refresh();
    say(ok);
  }
  async function refresh() { try { await load(); } catch {} route(); }

  $('#s-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, status = $('#s-form-status');
    status.classList.remove('err'); status.textContent = '';
    const title = f.title.value.trim();
    if (!title) { f.title.setAttribute('aria-invalid', 'true'); f.title.focus(); status.classList.add('err'); status.textContent = 'Please add the song title.'; return; }
    const changes = { title, genre: f.genre.value || null, ...Object.fromEntries(rightCols(f).map((k) => [k, f[k].checked])) };
    const t0 = tracks.find((x) => x.id === song);
    if (t0 && 'highlight_start' in t0) {
      const v = f.pick.value.trim(), m = /^(\d{1,2}):([0-5]\d)$/.exec(v), sec = m ? +m[1] * 60 + +m[2] : null;
      const bad = (v && !m) || (sec != null && t0.duration_sec && sec >= t0.duration_sec);
      if (bad) { f.pick.setAttribute('aria-invalid', 'true'); f.pick.focus(); status.classList.add('err'); status.textContent = t0.duration_sec ? `Write it like 1:05, before ${mmss(t0.duration_sec)} (the end of the song).` : 'Write it like 1:05.'; return; }
      f.pick.setAttribute('aria-invalid', 'false');
      changes.highlight_start = sec;
    }
    const r = await net(() => sb.from('tracks').update(changes).eq('id', song).select().single());
    if (r.error) { status.classList.add('err'); status.textContent = r.message; return; }
    Object.assign(tracks.find((x) => x.id === song), r.data);
    route();
    $('#s-form-status').textContent = 'Saved.';
  });

  function ask(h, p, yes, fn) {
    $('#s-confirm-h').textContent = h; $('#s-confirm-p').textContent = p; $('#s-confirm-yes').textContent = yes;
    confirmAction = fn; $('#s-confirm').hidden = false; $('#s-confirm-no').focus();
  }
  $('#s-confirm-no').addEventListener('click', () => { $('#s-confirm').hidden = true; confirmAction = null; });
  $('#s-confirm-yes').addEventListener('click', async () => { $('#s-confirm').hidden = true; if (confirmAction) await confirmAction(); });
  $('#s-withdraw').addEventListener('click', () => ask('Withdraw this song?', 'It leaves review and will not go live. The recording stays private in your studio until you delete it.', 'Withdraw', () => rpc('withdraw_track', { p_track: song }, 'Withdrawn.')));
  $('#s-delete').addEventListener('click', () => ask('Delete this song?', 'The recording and everything about it are removed for good.', 'Delete song', async () => {
    const t = tracks.find((x) => x.id === song);
    const rm = await net(() => sb.storage.from('recordings').remove([t.file_path]));
    if (rm.error) return say(rm.message, true);
    if (t.cover_url) await clearImages('covers', t.id, null);
    const r = await net(() => sb.from('tracks').delete().eq('id', t.id));
    if (r.error) return say(r.message, true);
    tracks = tracks.filter((x) => x.id !== t.id);
    location.hash = '';
  }));

  // ---------------- settings: profile, links, account
  const tabs = ['profile', 'rights', 'account'];
  function showSettings(tab) {
    if (tab === 'links') focusNext = 'sl-ig';   // old address: the links are in Edit profile now
    if (!tabs.includes(tab)) tab = 'profile';
    document.querySelectorAll('.tabs a').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    tabs.forEach((t) => { $('#set-' + t).hidden = t !== tab; });
    document.querySelectorAll('#v-settings .form-status').forEach((x) => { x.textContent = ''; x.classList.remove('err'); });
    $('#set-h').textContent = tab === 'profile' ? 'My profile' : 'Settings';
    if (tab === 'profile') fillProfile();
    if (tab === 'rights') fillRights();
    if (tab === 'account') fillAccount();
    show('v-settings');
    if (focusNext && tab === 'profile') {
      const f = document.getElementById(focusNext); focusNext = null;
      if (f) requestAnimationFrame(() => { f.scrollIntoView({ block: 'center' }); if (f.matches('input, textarea')) f.focus({ preventScroll: true }); else { f.classList.add('is-flash'); setTimeout(() => f.classList.remove('is-flash'), 1400); } });
    }
  }
  // the database update for banners and pinned songs may not be applied yet: those parts switch on by themselves
  const canBanner = () => !!profile && 'banner_url' in profile, canPin = () => !!profile && 'featured_track' in profile;
  function paintBanner() {
    const box = $('#ep-banner-img'); box.textContent = '';
    const url = canBanner() && profile.banner_url;
    $('#ep-banner').classList.toggle('has-img', !!url);
    if (url) { const img = new Image(); img.alt = ''; img.src = url; box.append(img); }
    $('#set-banner-label').textContent = url ? 'Change banner' : 'Add a banner';
    $('#set-banner-remove').hidden = !url;
    $('#ep-banner-actions').hidden = !canBanner(); $('#ep-banner-off').hidden = canBanner();
  }
  // the card follows the form as you type, so the page is seen before it is saved
  function paintCard() {
    const f = $('#profile-settings');
    $('#ep-name').textContent = f.artist_name.value.trim() || 'Your artist name';
    $('#ep-meta').textContent = [f.genre.value.trim(), f.location.value.trim()].filter(Boolean).join(' · ');
    const sel = $('#st-feat'), t = sel && tracks.find((x) => x.id === sel.value);
    $('#ep-feat').hidden = !t; if (t) $('#ep-feat-name').textContent = t.title;
  }
  ['artist_name', 'genre', 'location'].forEach((n) => $('#profile-settings')[n].addEventListener('input', paintCard));
  $('#st-feat').addEventListener('change', paintCard);
  function fillProfile() {
    const f = $('#profile-settings');
    f.artist_name.value = nameOf(); f.genre.value = profile.genre || ''; f.location.value = profile.location || ''; f.bio.value = profile.bio || '';
    f.username.value = profile.slug || ''; userPreview();
    for (const k of ['instagram', 'tiktok', 'youtube', 'spotify', 'website']) f[k].value = profile[k] || '';
    bioCount();
    pic($('#set-pic'), profile.avatar_url, nameOf());
    $('#set-pic-remove').hidden = !profile.avatar_url;
    // the pinned song: only songs that are live can be pinned (a pin on anything else would never show)
    const pinnable = tracks.filter((t) => t.status === 'live'), sel = $('#st-feat');
    $('#st-feat-field').hidden = !canPin() || !pinnable.length;
    sel.textContent = ''; sel.append(new Option('None', ''));
    pinnable.forEach((t) => sel.append(new Option(t.title, t.id)));
    sel.value = (canPin() && profile.featured_track) || '';
    paintBanner(); paintCard();
    const live = tracks.some((t) => t.status === 'live');
    $('#set-public').hidden = !(live && profile.slug); $('#set-public-none').hidden = live && !!profile.slug;
    if (profile.slug) $('#set-public').href = '../artist.html?a=' + encodeURIComponent(profile.slug);
  }
  function bioCount() { const v = $('#st-bio').value.length; $('#st-bio-count').textContent = `${v} of 300`; }
  $('#st-bio').addEventListener('input', bioCount);
  // default usage rights: they fill in the upload form, never a song already uploaded
  function fillRights() {
    const f = $('#rights-settings'), ready = rightsReady();
    f.hidden = !ready; $('#set-rights-off').hidden = ready;
    if (!ready) return;
    rightsPick($('#set-rights-pick'));
    (profile.default_uses || []).forEach((k) => { const u = R.byKey(k); if (u && f[u.col]) f[u.col].checked = true; });
  }
  $('#rights-settings').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, st = f.querySelector('.form-status'); st.classList.remove('err'); st.textContent = 'Saving…';
    const uses = R.USES.filter((u) => f[u.col] && f[u.col].checked).map((u) => u.key);
    const r = await net(() => sb.from('profiles').update({ default_uses: uses }).eq('id', user.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    Object.assign(profile, r.data);
    st.textContent = uses.length ? 'Saved. New uploads start with these ticked.' : 'Saved. New uploads start with nothing ticked.';
  });

  // the username: what you type is what your page address becomes
  function userPreview() { $('#st-user-preview').textContent = userClean($('#st-user').value) || '…'; }
  $('#st-user').addEventListener('input', userPreview);
  function fillAccount() {
    $('#ac-email').textContent = user.email || 'No email on this account';
    const prov = (user.app_metadata && user.app_metadata.provider) || 'email';
    $('#ac-provider').textContent = prov === 'google' ? 'Google' : prov === 'email' ? 'A link sent to your email' : prov;
  }

  // one save for every settings form: the database checks every value too, so a refusal is shown plainly
  async function saveFields(f, changes) {
    const status = f.querySelector('.form-status');
    status.classList.remove('err'); status.textContent = '';
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const r = await net(() => sb.from('profiles').update(changes).eq('id', user.id).select().single());
    btn.disabled = false;
    if (r.error) {
      status.classList.add('err');
      status.textContent = r.error.code === '23514' ? 'One of those does not look right. Check the links and handles, then try again.' : r.message;
      return false;
    }
    profile = r.data; pic($('#who-pic'), profile.avatar_url, nameOf());
    status.textContent = 'Saved.';
    return true;
  }
  const bad = (f, t, input) => { const st = f.querySelector('.form-status'); st.classList.add('err'); st.textContent = t; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } return false; };
  const clean = (v) => { v = (v || '').trim(); return v || null; };

  $('#profile-settings').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    f.querySelectorAll('[aria-invalid]').forEach((x) => x.setAttribute('aria-invalid', 'false'));
    const name = f.artist_name.value.trim();
    if (!name) return bad(f, 'Please add your name.', f.artist_name);
    const user = userClean(f.username.value);
    if (user && !okUser(user)) return bad(f, 'A username uses 2 to 30 lowercase letters, numbers or single hyphens.', f.username);
    const h = (input, max) => {
      const v = handle(input.value);
      if (v && !new RegExp(`^@[A-Za-z0-9._${input.name === 'youtube' ? '-' : ''}]{1,${max}}$`).test(v)) throw input;
      return v;
    };
    const changes = { artist_name: name, genre: clean(f.genre.value), location: clean(f.location.value), bio: clean(f.bio.value) };
    try {
      Object.assign(changes, { instagram: h(f.instagram, 30), tiktok: h(f.tiktok, 30), youtube: h(f.youtube, 60), spotify: clean(f.spotify.value), website: clean(f.website.value) });
    } catch (input) { return bad(f, 'A handle can only have letters, numbers, dots and underscores. Leave out the full address.', input); }
    if (changes.spotify && !/^https:\/\/open\.spotify\.com\/[A-Za-z0-9/_?=&.-]+$/.test(changes.spotify)) return bad(f, "That doesn't look like a Spotify link. Copy it from your artist page, or leave it empty.", f.spotify);
    if (changes.website && !/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"]*)?$/.test(changes.website)) return bad(f, 'Use the full address, starting with https://', f.website);
    if (canPin() && !$('#st-feat-field').hidden) changes.featured_track = f.featured_track.value || null;
    if (!(await saveFields(f, changes))) return;
    // the username has its own rules in the database (taken, reserved), so it is saved on its own
    if (user && user !== profile.slug) {
      const m = await chooseUser(user);
      if (m) return bad(f, m + ' Everything else is saved.', f.username);
    }
  });

  // photo
  async function photoFrom(file) {
    if (!file) return;
    const st = $('#set-pic-status'); st.classList.remove('err'); st.textContent = '';
    let blob; try { blob = await window.SVCover.open(file, { noun: 'photo', round: true, size: 640 }); } catch (m) { st.classList.add('err'); st.textContent = m; return; }
    if (!blob) return;
    st.textContent = 'Uploading…';
    const up = await putImage('avatars', 'photo', blob);
    if (up.error) { st.classList.add('err'); st.textContent = up.message; return; }
    const r = await net(() => sb.from('profiles').update({ avatar_url: up.data }).eq('id', user.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    profile = r.data; await clearImages('avatars', 'photo', up.path);
    pic($('#set-pic'), profile.avatar_url, nameOf()); pic($('#who-pic'), profile.avatar_url, nameOf());
    $('#set-pic-remove').hidden = false; st.textContent = 'Photo saved.';
  }
  $('#set-pic-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; photoFrom(f); });

  // banner: the artist's own wide picture, separate from their photo, placed in the same editor (3 to 1)
  async function bannerFrom(file) {
    if (!file || !canBanner()) return;
    const st = $('#set-banner-status'); st.classList.remove('err'); st.textContent = '';
    let blob; try { blob = await window.SVCover.open(file, { noun: 'banner', ratio: 3, size: 1920, where: [['On a computer', 300], ['On a phone', 150]] }); } catch (m) { st.classList.add('err'); st.textContent = m; return; }
    if (!blob) return;
    st.textContent = 'Uploading…';
    const up = await putImage('avatars', 'banner', blob);
    if (up.error) { st.classList.add('err'); st.textContent = up.message; return; }
    const r = await net(() => sb.from('profiles').update({ banner_url: up.data }).eq('id', user.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    profile = r.data; await clearImages('avatars', 'banner', up.path);
    paintBanner(); st.textContent = 'Banner saved.';
  }
  $('#set-banner-file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; bannerFrom(f); });
  window.SVCover.dropZone($('#ep-banner'), bannerFrom);
  $('#set-banner-remove').addEventListener('click', async () => {
    const st = $('#set-banner-status'); st.classList.remove('err'); st.textContent = 'Removing…';
    const r = await net(() => sb.from('profiles').update({ banner_url: null }).eq('id', user.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    profile = r.data; await clearImages('avatars', 'banner', null);
    paintBanner(); st.textContent = 'Banner removed.';
  });
  window.SVCover.dropZone(document.querySelector('#set-profile .ep-pic-wrap'), photoFrom);
  $('#set-pic-remove').addEventListener('click', async () => {
    const st = $('#set-pic-status'); st.classList.remove('err'); st.textContent = 'Removing…';
    const r = await net(() => sb.from('profiles').update({ avatar_url: null }).eq('id', user.id).select().single());
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    profile = r.data; await clearImages('avatars', 'photo', null);
    pic($('#set-pic'), null, nameOf()); pic($('#who-pic'), null, nameOf());
    $('#set-pic-remove').hidden = true; st.textContent = 'Photo removed.';
  });

  // everything we hold, as one file the artist keeps
  $('#ac-export').addEventListener('click', async () => {
    const st = $('#ac-export-status'), btn = $('#ac-export'); st.classList.remove('err'); st.textContent = 'Gathering your data…'; btn.disabled = true;
    const [p, t, a, e, j] = await Promise.all([
      net(() => sb.from('profiles').select('*').eq('id', user.id).single()),
      net(() => sb.from('tracks').select('*').order('created_at')),
      net(() => sb.from('appeals').select('*').order('created_at')),
      net(() => sb.from('pulse_events').select('type,at,track_id,payload').order('at').limit(50000)),
      net(() => sb.rpc('my_screening_state')),
    ]);
    btn.disabled = false;
    const fail = [p, t, a, e, j].find((x) => x.error);
    if (fail) { st.classList.add('err'); st.textContent = fail.message; return; }
    const out = { exported_at: new Date().toISOString(), account: { id: user.id, email: user.email, signed_in_with: (user.app_metadata && user.app_metadata.provider) || 'email', created_at: user.created_at },
      profile: p.data, songs: t.data, screening: j.data, appeals: a.data, pulse_events: e.data,
      note: 'Recordings are not included in this file; each song lists its file name. Download events show licence numbers and a scrambled creator code, never who downloaded.' };
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const link = el('a'); link.href = url; link.download = `sonvora-data-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    st.textContent = 'Downloaded.';
  });

  $('#sign-out').addEventListener('click', async () => { await sb.auth.signOut(); location.replace('../'); });
  $('#delete-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, status = f.querySelector('.form-status'), input = $('#d-confirm'), btn = f.querySelector('button');
    status.classList.remove('err'); status.textContent = '';
    if (input.value.trim() !== 'DELETE') { input.setAttribute('aria-invalid', 'true'); input.focus(); status.classList.add('err'); status.textContent = 'Type DELETE in capitals to confirm.'; return; }
    btn.disabled = true;
    // the files first, so none is left behind; the account refuses to go while any remain
    for (const [bucket, words] of [['recordings', 'recordings'], ['covers', 'covers'], ['avatars', 'photo']]) {
      status.textContent = `Deleting your ${words}…`;
      const list = await net(() => sb.storage.from(bucket).list(user.id, { limit: 1000 }));
      if (list.error) { btn.disabled = false; status.classList.add('err'); status.textContent = list.message; return; }
      const paths = (list.data || []).map((o) => `${user.id}/${o.name}`);
      if (paths.length) {
        const rm = await net(() => sb.storage.from(bucket).remove(paths));
        if (rm.error) { btn.disabled = false; status.classList.add('err'); status.textContent = rm.message; return; }
      }
    }
    status.textContent = 'Deleting your account…';
    const r = await net(() => sb.rpc('delete_my_account'));
    if (r.error) { btn.disabled = false; status.classList.add('err'); status.textContent = r.message; return; }
    await sb.auth.signOut().catch(() => {});
    location.replace('../start.html?deleted=1');
  });

  // ---------------- recap: a month or a year, from the artist's own recorded numbers. Shareable as a card.
  // Launch: 1 January 2027. A song live during 2027 makes the artist a Founding Artist 2027.
  const founding = () => tracks.some((t) => t.live_at && Date.parse(t.live_at) < Date.UTC(2028, 0, 1));
  function recapPeriods() {
    const now = new Date(), y = now.getUTCFullYear(), m = now.getUTCMonth(), list = [];
    const first = tracks.reduce((a, t) => (t.live_at && (!a || t.live_at < a) ? t.live_at : a), null);
    const y0 = first ? new Date(first).getUTCFullYear() : y;
    list.push({ key: 'month', label: now.toLocaleDateString(undefined, { month: 'long' }), title: now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), from: Date.UTC(y, m, 1), to: Date.UTC(y, m + 1, 1) });
    if (m > 0 || y > y0) { const pm = new Date(Date.UTC(y, m - 1, 1)); list.push({ key: 'last-month', label: pm.toLocaleDateString(undefined, { month: 'long' }), title: pm.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), from: pm.getTime(), to: Date.UTC(y, m, 1) }); }
    for (let yy = y; yy >= y0; yy--) list.push({ key: String(yy), label: String(yy), title: `${yy}`, from: Date.UTC(yy, 0, 1), to: Date.UTC(yy + 1, 0, 1) });
    return list;
  }
  let recapData = null;
  async function showRecap(key) {
    const periods = recapPeriods(), p = periods.find((x) => x.key === key) || periods[periods.length > 2 && new Date().getUTCMonth() < 1 ? 2 : 0];
    const bar = $('#rc-periods'); bar.textContent = '';
    for (const x of periods) { const b = el('a', 'chip', x.label); b.href = '#recap/' + x.key; b.setAttribute('aria-pressed', String(x === p)); if (x === p) b.setAttribute('aria-current', 'true'); bar.append(b); }
    show('v-recap');
    const st = $('#rc-status'); st.classList.remove('err'); st.textContent = 'Counting…';
    const r = await net(() => sb.from('pulse_events').select('type,at,track_id,payload').lte('at', new Date(p.to).toISOString()).order('at').limit(50000));
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    st.textContent = '';
    const evs = (r.data || []).map((x) => ({ ...x.payload, type: x.type, at: x.at, trackId: x.track_id }));
    const titles = Object.fromEntries(tracks.map((t) => [t.id, { title: t.title }]));
    const sum = window.Pulse.summarize(evs, { from: p.from, to: Math.min(p.to, Date.now()), tracks: titles });
    const published = tracks.filter((t) => t.live_at && Date.parse(t.live_at) >= p.from && Date.parse(t.live_at) < p.to);
    const verified = sum.placements.filter((x) => x.verified && x.firstAt > p.from).length;
    const top = sum.songs.slice().sort((a, b) => b.downloads - a.downloads || b.views - a.views)[0];
    const topDl = (() => { const c = {}; evs.filter((e) => e.type === 'download' && Date.parse(e.at) > p.from && Date.parse(e.at) <= p.to).forEach((e) => { c[e.trackId] = (c[e.trackId] || 0) + 1; }); const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return k ? { title: (titles[k] || {}).title || k, n: c[k] } : null; })();
    // downloads over the period: by month for a year, by day for a month
    const dls = evs.filter((e) => e.type === 'download' && Date.parse(e.at) >= p.from && Date.parse(e.at) < p.to);
    const year = p.key.length === 4, bins = [];
    if (year) for (let m = 0; m < 12; m++) { const a = Date.UTC(new Date(p.from).getUTCFullYear(), m, 1), b = Date.UTC(new Date(p.from).getUTCFullYear(), m + 1, 1); const d = new Date(a); bins.push({ label: d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }), long: d.toLocaleDateString(undefined, { month: 'long', timeZone: 'UTC' }), a, b, value: 0 }); }
    else for (let a = p.from; a < p.to; a += 864e5) { const d = new Date(a); bins.push({ label: String(d.getUTCDate()), long: d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', timeZone: 'UTC' }), a, b: a + 864e5, value: 0 }); }
    for (const e of dls) { const t = Date.parse(e.at), x = bins.find((bn) => t >= bn.a && t < bn.b); if (x) x.value++; }
    recapData = {
      name: nameOf(), period: p.title, year,
      downloads: sum.using.downloads, bins,
      small: [[published.length === 1 ? 'song published' : 'songs published', published.length], [sum.using.downloaders === 1 ? 'creator' : 'creators', sum.using.downloaders], [verified === 1 ? 'verified video' : 'verified videos', verified]].filter(([, v]) => v > 0),
      top: topDl || (top && top.downloads ? { title: top.title, n: top.downloads } : null),
      uses: sum.licensedFor.uses.slice(0, 3).map((u) => ({ name: (R.byKey(u.key) || { label: u.key }).label, value: u.downloads })),
      founding: founding(),
    };
    drawRecap($('#rc-card'), recapData);
  }
  function drawRecap(host, d) {
    const C = window.SVCharts;
    host.textContent = '';
    const c = el('div', 'rc');
    const head = el('div', 'rc-head'); head.append(el('p', 'rc-brand', 'SONVORA · ' + (d.year ? 'Year in music' : 'Month in music')));
    if (d.founding) head.append(el('p', 'rc-badge', 'Founding Artist 2027'));
    c.append(head, el('p', 'rc-period', `${d.name || 'Your music'} · ${d.period}`));
    const hero = el('div', 'rc-hero'); hero.append(el('p', 'rc-num', C.compact(d.downloads)), el('p', 'rc-unit', d.downloads === 1 ? 'download' : 'downloads'));
    c.append(hero, C.columns(d.bins, { title: d.year ? 'By month' : 'By day' }));
    if (d.uses.length) c.append(C.bars(d.uses, { title: 'Licensed most for', of: d.downloads }));
    if (d.small.length) { const f = el('p', 'rc-small'); d.small.forEach(([k, v]) => { const x = el('span'); x.append(el('b', null, C.fmt(v)), ' ' + k); f.append(x); }); c.append(f); }
    if (d.top) c.append(el('p', 'rc-line', `Most downloaded: ${d.top.title}`));
    if (!d.downloads) c.append(el('p', 'rc-line', 'A quiet stretch. Every number here starts at your first download.'));
    host.append(c);
  }
  // the card as a picture, drawn from the same numbers: 1080 × 1350, for a feed post or a story
  function recapCanvas(d) {
    const W = 1080, H = 1350, L = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), font = getComputedStyle(document.body).fontFamily, ink = '#f5f5f5', quiet = 'rgba(245,245,245,.6)';
    const text = (t, x, y, size, weight, color) => { g.fillStyle = color || ink; g.font = `${weight} ${size}px ${font}`; g.fillText(t, x, y); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h); g.closePath(); g.fill(); };
    g.fillStyle = '#080808'; g.fillRect(0, 0, W, H);
    text('SONVORA · ' + (d.year ? 'YEAR IN MUSIC' : 'MONTH IN MUSIC'), L, 140, 30, 500, quiet);
    if (d.founding) { g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(W - L - 420, 98, 420, 60); text('FOUNDING ARTIST 2027', W - L - 392, 140, 28, 500); }
    text(`${d.name || 'Your music'} · ${d.period}`.slice(0, 40), L, 240, 44, 400);
    text(window.SVCharts.compact(d.downloads), L, 430, 190, 600);
    text(d.downloads === 1 ? 'download' : 'downloads', L, 500, 40, 400, quiet);
    // columns
    const top = 580, base = 860, n = d.bins.length, band = (W - 2 * L) / n, bw = Math.min(48, band * 0.7), max = Math.max(1, ...d.bins.map((b) => b.value));
    g.fillStyle = 'rgba(245,245,245,.25)'; g.fillRect(L, base, W - 2 * L, 2);
    g.fillStyle = ink; d.bins.forEach((b, i) => { if (!b.value) return; const h = Math.max(4, (b.value / max) * (base - top)); round(L + i * band + (band - bw) / 2, base - h, bw, h, 8); });
    text(d.bins[0].label, L, base + 44, 26, 400, quiet);
    const last = d.bins[n - 1].label; g.font = `400 26px ${font}`; text(last, W - L - g.measureText(last).width, base + 44, 26, 400, quiet);
    // uses
    let y = 990;
    if (d.uses.length) {
      text('Licensed most for', L, y, 28, 500, quiet); y += 30;
      const m = Math.max(1, d.downloads);
      for (const u of d.uses) { text(u.name, L, y + 34, 30, 400); g.fillStyle = ink; const w = Math.max(6, (u.value / m) * 380); g.beginPath(); if (g.roundRect) g.roundRect(W - L - 380, y + 12, w, 24, [0, 6, 6, 0]); else g.rect(W - L - 380, y + 12, w, 24); g.fill(); text(String(u.value), W - L - 380 + w + 14, y + 34, 28, 500); y += 60; }
    }
    text('Counted by SONVORA PULSE', L, H - 70, 26, 400, quiet);
    return cv;
  }
  const recapBlob = () => new Promise((res) => recapCanvas(recapData).toBlob(res, 'image/png'));
  $('#rc-save').addEventListener('click', async () => {
    if (!recapData) return;
    const b = await recapBlob(); saveFile(`sonvora-recap-${recapData.period.replace(/\s+/g, '-').toLowerCase()}.png`, b);
  });
  $('#rc-share').addEventListener('click', async () => {
    if (!recapData) return;
    const st = $('#rc-status'); st.classList.remove('err'); st.textContent = '';
    const b = await recapBlob(), file = new File([b], 'sonvora-recap.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: `${recapData.name} on SONVORA` }); } catch {} return; }
    saveFile('sonvora-recap.png', b); st.textContent = 'Saved as an image. Post it wherever you like.';
  });

  // ---------------- collaborations (SESSIONS). Same account, same private storage, same team.
  // Kept apart from screening and from what is public: a collaboration never makes a song public;
  // publishing goes through the usual upload form, using the recording already sent.
  const STAGES = [
    ['received', 'Music received', "We have it. Nobody else can hear it."],
    ['creative_review', 'Creative review', 'We are listening and thinking about what it could become.'],
    ['production', 'Production and feedback', 'Ideas, changes and new versions go back and forth here.'],
    ['final_approval', 'Final approval', 'The version you are both happy with. You have the final word.'],
    ['released', 'Release', 'Out in the world, on a date you agreed.'],
  ];
  const stageName = (k) => (STAGES.find((x) => x[0] === k) || [k, k === 'closed' ? 'Closed' : k])[1];
  function syncCollabNav() { $('#nav-collabs').hidden = !(collabs && collabs.length); }
  const dayOf = (d) => new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  async function putRecording(file) {
    const info = await window.SonvoraAudio.inspect(file);
    const path = `${user.id}/${info.hash}.${info.ext}`;
    const up = await net(() => sb.storage.from('recordings').upload(path, file, { contentType: info.mime, upsert: false }));
    if (up.error && !/exist|duplicate/i.test((up.error && up.error.message) || '') && up.error.statusCode !== '409') return { error: up.message };
    return { info, path };
  }
  const audioError = (e) => e && e.code === 'too_big' ? 'That file is over 50 MB. Please export a smaller copy, such as a 320 kbps MP3.' : e && e.code === 'not_audio' ? "That doesn't look like an audio file." : 'We could not read that file. Please try another copy.';

  // sending a song: two slides. 1) the song, 2) who you are. Each field says what's wrong right under it.
  let collabFile = null, collabInfo = null;
  const cnErr = (id, text) => {
    const p = $('#' + id + '-err'), input = id === 'cn-file' ? $('#cn-drop') : $('#' + id);
    p.textContent = text || ''; p.hidden = !text;
    if (id === 'cn-file') input.classList.toggle('is-err', !!text); else input.setAttribute('aria-invalid', text ? 'true' : 'false');
  };
  function cnSlide(n) {
    $('#cn-track').style.transform = n === 2 ? 'translateX(-100%)' : '';
    $('#cn-s1').inert = n === 2; $('#cn-s2').inert = n !== 2;
    $('#cn-step').textContent = `Step ${n} of 2`;
    document.querySelectorAll('.slides-dots span').forEach((d, i) => d.classList.toggle('is-on', i < n));
    (n === 2 ? $('#cn-h2') : $('#cn-h')).focus({ preventScroll: true });
  }
  function showCollabNew() {
    if (!collabs) { location.replace('#'); return; }
    const f = $('#cn-form');
    if (!f.dataset.filled) {
      f.artist_name.value = nameOf();
      f.links.value = profile.instagram ? '@' + profile.instagram.replace(/^@/, '') : '';
      f.dataset.filled = '1';
    }
    show('v-collab-new');
    cnSlide(1);
  }
  async function cnPick(file) {
    if (!file) return;
    cnErr('cn-file', ''); $('#cn-drop').classList.add('is-busy');
    try { collabInfo = await window.SonvoraAudio.inspect(file); collabFile = file; }
    catch (x) { collabFile = collabInfo = null; $('#cn-drop').classList.remove('is-busy'); $('#cn-file-name').textContent = 'Choose your recording'; cnErr('cn-file', audioError(x)); return; }
    $('#cn-drop').classList.remove('is-busy');
    $('#cn-file-name').textContent = file.name; $('#cn-file-hint').textContent = `${(file.size / 1048576).toFixed(1)} MB · tap to change`;
    const t = $('#cn-title'); if (!t.value.trim()) t.value = (collabInfo.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 120);
    cnErr('cn-title', '');
  }
  $('#cn-file').addEventListener('change', () => { cnPick($('#cn-file').files[0]); $('#cn-file').value = ''; });
  const cnDrop = $('#cn-drop');
  ['dragenter', 'dragover'].forEach((t) => cnDrop.addEventListener(t, (e) => { e.preventDefault(); cnDrop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => cnDrop.addEventListener(t, (e) => { e.preventDefault(); cnDrop.classList.remove('is-over'); }));
  cnDrop.addEventListener('drop', (e) => cnPick(e.dataTransfer.files[0]));
  $('#cn-title').addEventListener('input', () => cnErr('cn-title', ''));
  $('#cn-artist').addEventListener('input', () => cnErr('cn-artist', ''));
  $('#cn-next').addEventListener('click', () => {
    const t = $('#cn-title');
    if (!collabFile) { cnErr('cn-file', 'Choose your recording to continue.'); $('#cn-file').focus(); return; }
    if (!t.value.trim()) { cnErr('cn-title', 'Add the song title.'); t.focus(); return; }
    cnSlide(2);
  });
  $('#cn-back').addEventListener('click', () => cnSlide(1));
  $('#cn-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, st = $('#cn-status'), btn = f.querySelector('button[type=submit]');
    st.classList.remove('err'); st.textContent = '';
    if (!collabFile || !f.title.value.trim()) return cnSlide(1);
    const artist = f.artist_name.value.trim();
    if (!artist) { cnErr('cn-artist', 'Add the name you release music under.'); f.artist_name.focus(); return; }
    btn.disabled = true; st.textContent = 'Sending privately…';
    let up; try { up = await putRecording(collabFile); } catch (x) { up = { error: audioError(x) }; }
    if (up.error) { btn.disabled = false; st.classList.add('err'); st.textContent = up.error; return; }
    const row = { artist_name: artist, title: f.title.value.trim(), contact_email: user.email || null, links: f.links.value.trim() || null, about: f.about.value.trim() || null,
      file_path: up.path, file_sha256: up.info.hash, original_filename: up.info.name.slice(0, 255), mime: up.info.mime, size_bytes: up.info.size, duration_sec: up.info.duration || null };
    const r = await net(() => sb.from('collaborations').insert(row).select().single());
    btn.disabled = false;
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    collabs.unshift(r.data); syncCollabNav();
    f.reset(); delete f.dataset.filled; collabFile = collabInfo = null; st.textContent = '';
    $('#cn-file-name').textContent = 'Choose your recording'; $('#cn-file-hint').textContent = 'or drop it here · up to 50 MB';
    location.hash = '#collab/' + r.data.id;
  });

  function showCollabs() {
    if (!collabs) { location.replace('#'); return; }
    const list = $('#cl-list'); list.textContent = '';
    for (const c of collabs) {
      const li = el('li'), a = el('a', 'track'); a.href = '#collab/' + c.id;
      const txt = el('span', 'track-text'); txt.append(el('span', 'track-title', c.title), el('span', 'track-label', stageName(c.stage) + (c.release_date ? ' · release ' + dayOf(c.release_date) : '')));
      a.append(txt); li.append(a); list.append(li);
    }
    $('#cl-empty').hidden = !!collabs.length;
    show('v-collabs');
  }

  let collab = null, replyFile = null;
  async function showCollab(id) {
    const c = (collabs || []).find((x) => x.id === id);
    if (!c) { location.replace('#collabs'); return; }
    collab = c;
    $('#cv-h').textContent = c.title;
    $('#cv-sub').textContent = `Sent ${dayOf(c.created_at)} · private to you and the SONVORA team`;
    // progress: one bar of five parts, and where it is now in words
    const steps = $('#cv-steps'); steps.textContent = '';
    const at = STAGES.findIndex((x) => x[0] === c.stage);
    if (at >= 0) {
      const bar = el('div', 'prog-bar'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `Step ${at + 1} of ${STAGES.length}: ${STAGES[at][1]}`);
      STAGES.forEach((x, i) => bar.append(el('span', i < at ? 'is-done' : i === at ? 'is-now' : '')));
      steps.append(bar, el('p', 'prog-now', `Step ${at + 1} of ${STAGES.length} · ${STAGES[at][1]}`), el('p', 'hint', STAGES[at][2]));
    }
    steps.hidden = c.stage === 'closed';
    if (c.stage === 'closed') $('#cv-sub').textContent = 'This collaboration is closed. Your recording stays yours.';
    $('#cv-release').hidden = !c.release_date;
    if (c.release_date) $('#cv-release').textContent = 'Planned release: ' + dayOf(c.release_date);
    const pub = $('#cv-publish');
    pub.hidden = !(['final_approval', 'released'].includes(c.stage) && !c.track_id);
    if (c.track_id) { pub.hidden = false; pub.textContent = ''; const a = el('a', 'btn btn-line', 'Open the published song'); a.href = '#song/' + encodeURIComponent(c.track_id); pub.append(el('p', null, 'Published through your Studio.'), a); }
    $('#cv-reply').hidden = $('#cv-withdraw').hidden = ['closed', 'released'].includes(c.stage);
    show('v-collab');
    const notes = $('#cv-notes'); notes.textContent = '';
    const first = el('li', 'cv-note'); first.append(el('span', 'cv-who', 'You · ' + dayOf(c.created_at)), el('p', null, c.about || 'Sent the recording.'));
    const pl = await recordingPlayer(c.file_path, c.original_filename); if (pl) first.append(pl);
    notes.append(first);
    const r = await net(() => sb.from('collab_notes').select('*').eq('collab_id', c.id).order('created_at'));
    if (collab !== c) return;
    for (const n of r.data || []) {
      // a step change or a date is an event, not a message: one quiet line
      if (n.kind === 'stage' || n.kind === 'release_date') {
        const what = n.kind === 'stage' ? (n.body === 'closed' ? 'Closed' : 'Moved to ' + stageName(n.body)) : n.body === 'cleared' ? 'Release date cleared' : 'Release date set: ' + dayOf(n.body);
        notes.append(el('li', 'cv-event', `${what} · ${dayOf(n.created_at)}`)); continue;
      }
      const li = el('li', 'cv-note' + (n.from_team ? ' is-team' : ''));
      li.append(el('span', 'cv-who', (n.from_team ? 'SONVORA team' : 'You') + ' · ' + dayOf(n.created_at)));
      if (n.kind === 'stage') li.append(el('p', 'cv-stage', n.body === 'closed' ? 'Closed' : 'Moved to ' + stageName(n.body)));
      else if (n.kind === 'release_date') li.append(el('p', 'cv-stage', n.body === 'cleared' ? 'Release date cleared' : 'Proposed release date: ' + dayOf(n.body)));
      else if (n.body) li.append(el('p', null, n.body));
      if (n.link) { const a = el('a', 'link', 'Watch the preview'); a.href = n.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); }
      if (n.file_path) { const p2 = await recordingPlayer(n.file_path, 'Updated recording'); if (p2) li.append(p2); }
      notes.append(li);
    }
  }
  async function recordingPlayer(path, label) {
    const u = await net(() => sb.storage.from('recordings').createSignedUrl(path, 3600));
    if (u.error || !u.data) return null;
    const a = document.createElement('audio'); a.controls = true; a.preload = 'none'; a.src = u.data.signedUrl; a.setAttribute('aria-label', label || 'Recording');
    a.className = 'cv-audio'; return a;
  }
  $('#cv-file').addEventListener('change', () => { replyFile = $('#cv-file').files[0] || null; $('#cv-file-name').textContent = replyFile ? replyFile.name : '+ Add a new version'; });
  $('#cv-reply').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, st = $('#cv-status'), btn = f.querySelector('button[type=submit]');
    st.classList.remove('err'); st.textContent = '';
    const body = f.body.value.trim();
    if (!body && !replyFile) { st.classList.add('err'); st.textContent = 'Write a reply or attach a recording.'; f.body.focus(); return; }
    btn.disabled = true; st.textContent = replyFile ? 'Uploading privately…' : 'Sending…';
    let path = null;
    if (replyFile) {
      let up; try { up = await putRecording(replyFile); } catch (x) { btn.disabled = false; st.classList.add('err'); st.textContent = audioError(x); return; }
      if (up.error) { btn.disabled = false; st.classList.add('err'); st.textContent = up.error; return; }
      path = up.path;
    }
    const r = await net(() => sb.rpc('collab_note', { p_collab: collab.id, p_body: body, p_file_path: path }));
    btn.disabled = false;
    if (r.error) { st.classList.add('err'); st.textContent = r.message; return; }
    f.reset(); replyFile = null; $('#cv-file-name').textContent = '+ Add a new version'; st.textContent = 'Sent.';
    showCollab(collab.id);
  });
  $('#cv-withdraw').addEventListener('click', async () => {
    if (!confirm('Withdraw this collaboration? The team stops working on it. Your recording stays yours.')) return;
    const r = await net(() => sb.rpc('collab_withdraw', { p_collab: collab.id }));
    if (r.error) { $('#cv-status').classList.add('err'); $('#cv-status').textContent = r.message; return; }
    Object.assign(collab, r.data); showCollab(collab.id);
  });
  // publish: the usual upload form, with the recording already sent, so nothing is uploaded twice
  $('#cv-publish-btn').addEventListener('click', () => {
    const c = collab, dup = tracks.find((t) => t.file_sha256 && t.file_sha256 === c.file_sha256);
    if (dup) { location.hash = '#song/' + encodeURIComponent(dup.id); return; }
    const name = c.original_filename || c.title, ext = (c.file_path.split('.').pop() || '').toLowerCase();
    const info = { name, title: c.title, hash: c.file_sha256, mime: c.mime, size: c.size_bytes, ext, duration: c.duration_sec ? Number(c.duration_sec) : null };
    pending = { info, file: null, path: c.file_path, progress: 1, done: true, error: null, collab: c.id };
    fillDetails(info);
    $('#u-pick').hidden = true; $('#u-details').hidden = false;
    location.hash = '#upload';
  });

  // ---------------- go
  try { await load(); }
  catch (e) {
    $('#loading').hidden = true;
    const fail = $('#load-fail'); fail.hidden = false;
    fail.textContent = navigator.onLine === false ? "You're offline. Your studio will open when you're back online." : 'We could not open your studio. Please refresh the page.';
    if (navigator.onLine === false) addEventListener('online', () => location.reload(), { once: true });
    return;
  }
  if (!profile) { $('#loading').hidden = true; const f = $('#load-fail'); f.hidden = false; f.textContent = 'Your profile is still being set up. Please refresh in a moment.'; return; }
  // One step, like any app you sign into with Google: the name and photo come from the account,
  // so there is nothing to fill in. Only a sign-in with no name (an email link) asks for one.
  if (!profile.onboarded_at && nameOf()) {
    const changes = { onboarded_at: new Date().toISOString() };
    if (!profile.artist_name) changes.artist_name = nameOf().slice(0, 80);
    const r = await net(() => sb.from('profiles').update(changes).eq('id', user.id).select().single()).catch(() => ({ error: true }));
    if (!r.error && r.data) { profile = r.data; }
  }
  pic($('#who-pic'), profile.avatar_url, nameOf());
  $('#who').hidden = false; $('#studio-nav').hidden = !profile.onboarded_at; $('#bar-upload').hidden = !profile.onboarded_at;
  syncCollabNav();
  route();
  // keep a moving song's stage fresh without a reload, and without moving the page
  setInterval(async () => {
    if (document.hidden || !tracks.some((t) => ['submitted', 'screening', 'in_review'].includes(t.status))) return;
    try { await load(); const h = location.hash; if (h === '' || h === '#' || h.startsWith('#song/')) route(); } catch {}
  }, 30000);
})();
