// Artist Studio. Every number and state on this page comes from the database;
// when there is nothing recorded yet, it says so.
(async () => {
  'use strict';
  const sb = window.sonvoraClient;
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = new Intl.NumberFormat('en');
  const n = (v) => fmt.format(v);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  // ---------------- who is here
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.replace('../start.html'); return; }
  const user = session.user;
  let profile = null, tracks = [], jobs = {}, events = [];

  async function load() {
    const [p, t] = await Promise.all([
      sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      sb.from('tracks').select('*').order('created_at', { ascending: false }),
    ]);
    if (p.error || t.error) throw p.error || t.error;
    profile = p.data; tracks = t.data || [];
    if (tracks.length) {
      const j = await sb.from('screening_jobs').select('track_id,status,created_at,started_at,finished_at').in('track_id', tracks.map((x) => x.id));
      jobs = Object.fromEntries((j.data || []).map((x) => [x.track_id, x]));
    }
    const since = new Date(Date.now() - 181 * 864e5).toISOString();
    const e = await sb.from('pulse_events').select('type,at,track_id,payload').gte('at', since).order('at').limit(20000);
    events = (e.data || []).map((x) => ({ ...x.payload, type: x.type, at: x.at, trackId: x.track_id }));
  }

  // ---------------- account menu
  function pic(node, url, name) {
    node.textContent = '';
    if (url) { const i = el('img'); i.src = url; i.alt = ''; i.referrerPolicy = 'no-referrer'; node.append(i); }
    else node.textContent = (name || user.email || '?').trim().charAt(0).toUpperCase();
  }
  const who = $('#who'), menu = $('#who-menu');
  who.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; who.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && !who.contains(e.target)) { menu.hidden = true; who.setAttribute('aria-expanded', 'false'); } });
  menu.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { menu.hidden = true; location.hash = b.dataset.go; }));
  $('#sign-out').addEventListener('click', async () => { await sb.auth.signOut(); location.replace('../'); });

  // ---------------- views
  let current = null;
  function show(id) {
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== id; });
    $('#room').setAttribute('aria-busy', 'false');
    $('#loading').hidden = true;
    if (current !== id + location.hash) window.scrollTo(0, 0);   // a background refresh must not jump the page
    current = id + location.hash;
  }
  function route() {
    const h = location.hash;
    if (!profile.onboarded_at || h === '#profile') return showProfile();
    if (h === '#upload') return showUpload();
    if (h.startsWith('#track/')) return showTrack(decodeURIComponent(h.slice(7)));
    showHome();
  }
  window.addEventListener('hashchange', route);

  // ---------------- profile (filled from the account, confirmed by the artist)
  function showProfile() {
    const f = $('#profile-form');
    f.artist_name.value = profile.artist_name || profile.display_name || '';
    f.instagram.value = profile.instagram || ''; f.tiktok.value = profile.tiktok || ''; f.spotify.value = profile.spotify || '';
    if (profile.instagram || profile.tiktok || profile.spotify) $('#pf-more').open = true;
    pic($('#me-pic'), profile.avatar_url, f.artist_name.value);
    $('#v-profile .step-of').hidden = !!profile.onboarded_at;
    $('#p-h').textContent = profile.onboarded_at ? 'Your profile' : 'Is this you?';
    show('v-profile');
    if (!f.artist_name.value) f.artist_name.focus();
  }
  const handle = (v) => { v = (v || '').trim().replace(/\s+/g, ''); if (!v) return null; return v.startsWith('@') ? v : '@' + v; };
  $('#profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, status = f.querySelector('.form-status');
    status.classList.remove('err'); status.textContent = '';
    const name = f.artist_name.value.trim();
    if (!name) { f.artist_name.setAttribute('aria-invalid', 'true'); status.classList.add('err'); status.textContent = 'Please add your artist name.'; f.artist_name.focus(); return; }
    let spotify = f.spotify.value.trim() || null;
    if (spotify && !/^https:\/\/open\.spotify\.com\//.test(spotify)) { status.classList.add('err'); status.textContent = 'That doesn\'t look like a Spotify link. Copy it from your artist page, or leave it empty.'; f.spotify.focus(); return; }
    const changes = { artist_name: name, instagram: handle(f.instagram.value), tiktok: handle(f.tiktok.value), spotify, onboarded_at: profile.onboarded_at || new Date().toISOString() };
    const { data, error } = await sb.from('profiles').update(changes).eq('id', user.id).select().single();
    if (error) { status.classList.add('err'); status.textContent = 'That did not save. Please try again.'; return; }
    profile = data;
    location.hash = tracks.length ? '' : '#upload';
    if (location.hash === '' || location.hash === '#') route();
  });

  // ---------------- home
  const STEPS = [
    { key: 'submitted', label: 'Uploaded' },
    { key: 'screening', label: 'Screening' },
    { key: 'in_review', label: 'Review' },
    { key: 'approved', label: 'Approved' },
  ];
  function stage(t) {
    if (t.status === 'approved') return { at: 3, text: t.publish_requested ? 'Approved · creators can find it' : 'Approved · private' };
    if (t.status === 'changes_requested') return { at: 2, text: 'We need something from you', attention: true };
    if (t.status === 'withdrawn') return { at: 0, text: 'Withdrawn' };
    if (t.status === 'in_review') return { at: 2, text: 'With a reviewer' };
    const j = jobs[t.id];
    if (j && j.status === 'running') return { at: 1, text: 'Being screened' };
    if (j && j.status === 'done') return { at: 2, text: 'Waiting for review' };
    if (j && j.status === 'failed') return { at: 1, text: 'Screening paused · we are looking at it' };
    return { at: 1, text: 'Waiting for screening' };
  }

  function showHome() {
    const first = (profile.artist_name || profile.display_name || '').split(' ')[0];
    $('#h-h').textContent = tracks.length ? `Welcome back${first ? ', ' + first : ''}.` : `Welcome${first ? ', ' + first : ''}.`;
    $('#h-sub').textContent = tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'} in your studio.` : 'Start by uploading a song. It stays private until you choose otherwise.';
    $('#upload-btn').hidden = !tracks.length;
    $('#first-drop').hidden = !!tracks.length;

    const list = $('#tracks'); list.textContent = '';
    for (const t of tracks) {
      const s = stage(t);
      const li = el('li', 'track'), a = el('a', 'track-link'); a.href = '#track/' + encodeURIComponent(t.id);
      const main = el('span', 'track-main');
      main.append(el('span', 'track-title', t.title), el('span', 'track-meta', [t.id, t.duration_sec ? mmss(t.duration_sec) : null, t.genre].filter(Boolean).join(' · ')));
      const st = el('span', 'track-state' + (s.attention ? ' is-attention' : ''));
      const dots = el('span', 'dots'); dots.setAttribute('aria-hidden', 'true');
      STEPS.forEach((_, i) => dots.append(el('span', i <= s.at ? 'on' : '')));
      st.append(dots, el('span', null, s.text));
      a.append(main, st); li.append(a); list.append(li);
    }
    renderPerformance();
    show('v-home');
  }

  // ---------------- performance: the three questions, from recorded events only
  let days = 30;
  document.querySelectorAll('.range button').forEach((b) => b.addEventListener('click', () => {
    days = +b.dataset.days;
    document.querySelectorAll('.range button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderPerformance();
  }));

  function q(label, value, sub) {
    const d = el('div', 'q');
    d.append(el('p', 'q-label', label), el('p', 'q-value', value), el('p', 'q-sub', sub));
    return d;
  }
  function renderPerformance() {
    const box = $('#qs'), detail = $('#perf-detail');
    box.textContent = ''; detail.textContent = '';
    const to = Date.now(), from = to - days * 864e5;
    const titles = Object.fromEntries(tracks.map((t) => [t.id, { title: t.title }]));
    const s = window.Pulse.summarize(events, { from, to, tracks: titles });
    const nothing = !events.length;
    document.querySelector('.range').hidden = nothing;   // a period switch over nothing is noise

    box.append(
      q('Who is using your music?', nothing ? '—' : n(s.using.creators),
        nothing ? 'Creators who download your songs and register their videos will appear here.'
          : `${s.using.creators === 1 ? 'creator' : 'creators'} made something · ${n(s.using.videos)} ${s.using.videos === 1 ? 'video' : 'videos'} · ${n(s.using.downloads)} downloads by ${n(s.using.downloaders)} ${s.using.downloaders === 1 ? 'creator' : 'creators'}`),
      q('How much exposure?', nothing ? '—' : n(s.exposure.views),
        nothing ? 'Views of registered videos, added up across TikTok, Instagram and YouTube.'
          : `video views · ${n(s.exposure.verifiedViews)} confirmed, ${n(s.exposure.reportedViews)} from links creators reported`),
      q('Is it helping you grow?', nothing ? '—' : n(s.growth.clicks),
        nothing ? 'Clicks from SONVORA to your profiles, and follower changes on accounts you connect.'
          : `clicks to your profiles · ${n(s.growth.profileVisitors)} ${s.growth.profileVisitors === 1 ? 'person' : 'people'} visited your SONVORA page`),
    );
    if (nothing) {
      const p = el('p', 'empty-note');
      p.textContent = tracks.some((t) => t.status === 'approved' && t.publish_requested)
        ? 'Nothing has been recorded yet. Numbers start when creators download your music.'
        : 'Nothing has been recorded yet. Numbers start once a song is approved and you let creators find it.';
      detail.append(p);
      return;
    }
    // where the views came from, and which creators brought them
    if (s.exposure.platforms.length) {
      const sec = el('div', 'split');
      const plat = el('div'); plat.append(el('h3', null, 'By platform'));
      const max = Math.max(...s.exposure.platforms.map((p) => p.views), 1);
      for (const p of s.exposure.platforms) {
        const row = el('div', 'bar-row');
        const name = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' }[p.key] || p.key;
        const track = el('span', 'bar-track'); const fill = el('span', 'bar-fill'); fill.style.transform = `scaleX(${p.views / max})`; track.append(fill);
        row.append(el('span', 'bar-name', name), track, el('span', 'bar-num', n(p.views)));
        plat.append(row);
      }
      const cr = el('div'); cr.append(el('h3', null, 'Creators who brought the most views'));
      const ol = el('ol', 'top-creators');
      s.creators.slice(0, 5).forEach((c) => { const li = el('li'); li.append(el('span', null, c.handle || 'A creator'), el('span', 'bar-num', n(c.views))); ol.append(li); });
      cr.append(ol);
      sec.append(plat, cr); detail.append(sec);
    }
    if (s.placements.length) {
      const sec = el('div'); sec.append(el('h3', null, 'Videos made with your music'));
      const ol = el('ol', 'placements');
      for (const p of s.placements.slice(0, 12)) {
        const li = el('li'), main = el('span', 'track-main');
        const title = p.url ? Object.assign(el('a', 'track-title', p.title || 'Video'), { href: p.url, target: '_blank', rel: 'noopener' }) : el('span', 'track-title', p.title || 'Video');
        main.append(title, el('span', 'track-meta', [p.handle, ({ tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' })[p.platform], (titles[p.trackId] || {}).title].filter(Boolean).join(' · ')));
        const badge = el('span', 'evidence' + (p.verified ? ' is-verified' : ''), p.evidenceLabel);
        li.append(main, el('span', 'bar-num', n(p.viewsTotal) + ' views'), badge); ol.append(li);
      }
      sec.append(ol); detail.append(sec);
    }
  }

  // ---------------- upload: the file goes up while the artist checks the details
  let pending = null;   // { info, path, progress, done, error }
  function showUpload() {
    if (!pending) { $('#u-pick').hidden = false; $('#u-details').hidden = true; }
    show('v-upload');
  }
  const drop = $('#drop'), fileInput = $('#file');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
  drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) start(f); });
  fileInput.addEventListener('change', () => { const f = fileInput.files[0]; if (f) start(f); fileInput.value = ''; });

  async function start(file) {
    const status = $('#pick-status'); status.classList.remove('err'); status.textContent = 'Reading your file…';
    let info;
    try { info = await window.SonvoraAudio.inspect(file); }
    catch (e) {
      status.classList.add('err');
      status.textContent = e.code === 'too_big' ? 'That file is over 50 MB. Please export a smaller copy, such as a high-quality MP3.' : e.code === 'not_audio' ? 'That doesn\'t look like an audio file. Please choose an MP3, WAV, FLAC, AAC or AIFF.' : 'We could not read that file. Please try another copy.';
      return;
    }
    const dup = tracks.find((t) => t.file_sha256 === info.hash);
    if (dup) { status.classList.add('err'); status.textContent = `You've already submitted this recording as "${dup.title}".`; return; }
    status.textContent = '';
    pending = { info, path: `${user.id}/${info.hash}.${info.ext}`, progress: 0, done: false, error: null };
    fillDetails(info);
    $('#u-pick').hidden = true; $('#u-details').hidden = false;
    $('#d-title').focus();
    upload(file);
  }

  function fillDetails(info) {
    const f = $('#u-details');
    f.reset();
    $('#fb-name').textContent = info.name;
    f.title.value = info.title || '';
    if (info.tags.genre) { const o = [...f.genre.options].find((x) => x.text.toLowerCase() === info.tags.genre.toLowerCase()); if (o) f.genre.value = o.value; }
    const facts = $('#facts'); facts.textContent = '';
    const add = (k, v, note) => { const d = el('div'); d.append(el('dt', null, k)); const dd = el('dd', null, v); if (note) dd.append(el('span', 'opt', ' ' + note)); d.append(dd); facts.append(d); };
    if (info.duration) add('Length', mmss(info.duration));
    if (info.bpm) add('Tempo', `${info.bpm.value} BPM`, info.bpm.from === 'estimate' ? 'estimated' : 'from the file');
    if (info.key) add('Key', info.key, 'from the file');
    if (info.sampleRate) add('Sample rate', `${(info.sampleRate / 1000).toFixed(1)} kHz`);
    if (info.channels) add('Channels', info.channels === 1 ? 'Mono' : info.channels === 2 ? 'Stereo' : String(info.channels));
    add('Size', `${(info.size / 1048576).toFixed(1)} MB`);
    if (info.undecodable) add('Audio', 'Your browser could not play this file, so we will measure it on our side.');
    syncSubmit();
  }

  function upload(file) {
    const p = pending;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${window.SONVORA.supabaseUrl}/storage/v1/object/recordings/${p.path}`);
    xhr.setRequestHeader('Authorization', 'Bearer ' + session.access_token);
    xhr.setRequestHeader('apikey', window.SONVORA.supabaseKey);
    xhr.setRequestHeader('Content-Type', p.info.mime);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=3600');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && p === pending) { p.progress = e.loaded / e.total; syncSubmit(); } };
    xhr.onload = () => {
      if (p !== pending) return;
      // 409: this exact file is already stored in the artist's private folder (an earlier, unfinished try)
      if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 409 || /already exists/i.test(xhr.responseText)) { p.done = true; p.progress = 1; }
      else p.error = xhr.status === 413 ? 'too_big' : 'failed';
      syncSubmit();
    };
    xhr.onerror = () => { if (p === pending) { p.error = 'network'; syncSubmit(); } };
    xhr.send(file);
  }

  function syncSubmit() {
    const p = pending; if (!p) return;
    const btn = $('#submit-track'), state = $('#fb-state'), meter = $('#fb-meter');
    meter.style.transform = `scaleX(${p.progress})`;
    if (p.error) { state.textContent = p.error === 'too_big' ? 'Too large to upload' : 'Upload failed · choose the file again'; state.classList.add('is-err'); btn.disabled = true; return; }
    state.classList.remove('is-err');
    state.textContent = p.done ? 'Uploaded privately' : `Uploading… ${Math.round(p.progress * 100)}%`;
    btn.disabled = false;
  }

  $('#u-details').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, status = $('#details-status'), p = pending;
    status.classList.remove('err'); status.textContent = '';
    const fail = (t, focus) => { status.classList.add('err'); status.textContent = t; if (focus) { focus.setAttribute('aria-invalid', 'true'); focus.focus(); } };
    const title = f.title.value.trim();
    if (!title) return fail('Please add the song title.', f.title);
    if (!f.writes_composition.checked || !f.owns_recording.checked) return fail('We can only accept songs you have the rights to share. Please confirm both, or ask the rights holders first.', !f.writes_composition.checked ? f.writes_composition : f.owns_recording);
    const ai = f.querySelector('input[name=ai_use]:checked');
    if (!ai) return fail('Please tell us whether AI was used. Any answer is fine; we ask so creators know.', f.querySelector('input[name=ai_use]'));
    if (!p || p.error) return fail('The upload did not finish. Please choose the file again.');
    const btn = $('#submit-track'); btn.disabled = true;
    if (!p.done) {
      status.textContent = 'Finishing the upload…';
      await new Promise((r) => { const t = setInterval(() => { if (p.done || p.error) { clearInterval(t); r(); } }, 250); });
      if (p.error) { btn.disabled = false; return fail('The upload did not finish. Please choose the file again.'); }
    }
    const row = {
      title, file_path: p.path, file_sha256: p.info.hash, original_filename: p.info.name.slice(0, 255), mime: p.info.mime, size_bytes: p.info.size,
      duration_sec: p.info.duration || null, channels: p.info.channels || null, sample_rate: p.info.sampleRate || null,
      bpm: p.info.bpm ? p.info.bpm.value : null, musical_key: p.info.key || null, genre: f.genre.value || null,
      writes_composition: true, owns_recording: true, ai_use: ai.value,
      allow_online_video: f.allow_online_video.checked, allow_monetized: f.allow_monetized.checked, allow_commercial: f.allow_commercial.checked,
      publish_requested: f.publish_requested.checked,
    };
    const { data, error } = await sb.from('tracks').insert(row).select().single();
    btn.disabled = false;
    if (error) return fail(error.code === '23505' ? 'You have already submitted this recording.' : 'That did not save. Please try again.');
    pending = null; status.textContent = '';
    tracks.unshift(data);
    const j = await sb.from('screening_jobs').select('track_id,status,created_at,started_at,finished_at').eq('track_id', data.id).maybeSingle();
    if (j.data) jobs[data.id] = j.data;
    location.hash = '#track/' + encodeURIComponent(data.id);
  });

  // ---------------- one song: where it is, honestly
  function showTrack(id) {
    const t = tracks.find((x) => x.id === id);
    if (!t) { location.hash = ''; return; }
    const s = stage(t), j = jobs[t.id];
    $('#t-id').textContent = t.id;
    $('#t-h').textContent = t.title;
    const ol = $('#t-journey'); ol.textContent = '';
    const rows = [
      ['Uploaded privately', 'Only you can reach the file.'],
      ['Information read', [t.duration_sec && mmss(t.duration_sec), t.bpm && `${t.bpm} BPM`].filter(Boolean).join(' · ') || 'Read from your file'],
      ['Authenticity screening', j && j.status === 'done' ? 'Finished' : j && j.status === 'running' ? 'In progress' : j && j.status === 'failed' ? 'Paused · we are looking at it' : 'Waiting in line'],
      ['Review by a person', t.status === 'approved' ? 'Approved' : t.status === 'changes_requested' ? 'We need something from you; check your email' : t.status === 'in_review' ? 'In progress' : 'After screening'],
    ];
    const at = s.at + 1; // steps 0 and 1 are done once the row exists
    rows.forEach(([h, sub], i) => {
      const li = el('li', i < at ? 'is-done' : i === at ? 'is-now' : '');
      li.append(el('span', 'j-mark'), el('span', 'j-h', h), el('span', 'j-sub', sub));
      ol.append(li);
    });
    $('#t-note').textContent = t.status === 'approved' ? '' : 'You can leave this page. Your song\'s progress is saved here in your studio.';
    const facts = $('#t-facts'); facts.textContent = '';
    const add = (k, v) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); facts.append(d); };
    const allowed = [t.allow_online_video && 'online videos', t.allow_monetized && 'monetised videos', t.allow_commercial && 'adverts and client work'].filter(Boolean);
    add('Creators may use it in', allowed.length ? allowed.join(', ') : 'nothing yet');
    add('Creators can find it', t.publish_requested ? 'Yes, once approved' : 'No');
    add('AI use', { none: 'None', assisted: 'For some parts', generated: 'Mostly generated' }[t.ai_use]);
    add('Submitted', new Date(t.created_at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }));
    show('v-track');
  }

  // ---------------- go
  try { await load(); }
  catch { $('#loading').textContent = 'We could not open your studio. Please refresh the page.'; return; }
  pic($('#who-pic'), profile && profile.avatar_url, profile && (profile.artist_name || profile.display_name));
  $('#who-email').textContent = user.email || '';
  who.hidden = false;
  if (!profile) { $('#loading').textContent = 'Your profile is still being set up. Please refresh in a moment.'; return; }
  route();
  // keep a submitted song's state fresh without a reload
  setInterval(async () => {
    if (!tracks.some((t) => ['submitted', 'screening', 'in_review'].includes(t.status))) return;
    try { await load(); const h = location.hash; if (h === '' || h === '#' || h.startsWith('#track/')) route(); } catch {}
  }, 30000);
})();
