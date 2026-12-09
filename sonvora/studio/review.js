/* The review screen: the people who approve songs. Reviewers are added by the owner in the database
   (public.reviewers). Everything here goes through functions that check the person is a reviewer
   (supabase/migrations/20261208120000_review_console.sql), so this page can show nothing to anyone else. */
(async () => {
  const sb = window.sonvoraClient;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const when = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const ready = () => { $('loading').hidden = true; $('room').setAttribute('aria-busy', 'false'); };

  function gate(h, p, go) {
    ready(); $('rv-gate-h').textContent = h; $('rv-gate-p').textContent = p;
    if (go) { $('rv-gate-go').href = go[0]; $('rv-gate-go').textContent = go[1]; $('rv-gate-go').hidden = false; }
    $('rv-gate').hidden = false; $('rv-gate-h').focus();
  }

  const { data: sess } = await sb.auth.getSession();
  if (!sess || !sess.session) return gate('Sign in to review', 'This page is for the people who approve songs on SONVORA.', ['../start.html?next=review', 'Sign in']);
  const me = await sb.rpc('is_reviewer');
  if (me.error) {
    const missing = me.error.code === 'PGRST202' || me.error.code === '42883' || /not find|does not exist/i.test(me.error.message || '');
    return gate(missing ? 'The review screen is not switched on yet' : 'This did not load',
      missing ? 'It needs its database update (20261208120000_review_console.sql). Nothing can be reviewed here until it is applied.' : 'Please refresh the page to try again.');
  }
  if (me.data !== true) return gate('This page is for reviewers', "Your account isn't a reviewer. If it should be, ask the owner to add you.", ['./', 'Go to your studio']);

  let songs = [], appeals = [], matches = [];
  async function load() {
    const [q, a] = await Promise.all([sb.rpc('review_queue'), sb.rpc('review_appeals')]);
    if (q.error || a.error) throw new Error((q.error || a.error).message);
    songs = q.data || []; appeals = a.data || [];
    // TRACE: the same file already submitted by another account (20261208160000); absent until applied
    const m = await sb.rpc('review_matches');
    matches = m.error ? [] : (m.data || []);
  }
  try { await load(); } catch { return gate('This did not load', 'Please refresh the page to try again.'); }
  ready(); $('rv-nav').hidden = false;

  // listening: a signed link to the private recording, made only when the reviewer asks
  function player(path) {
    const wrap = el('div', 'rv-listen'), b = el('button', 'btn btn-outline', 'Listen'); b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Opening…';
      const { data, error } = await sb.storage.from('recordings').createSignedUrl(path, 600);
      if (error || !data) { b.disabled = false; b.textContent = 'Listen'; wrap.append(el('p', 'form-status err', 'The recording could not be opened. Try again.')); return; }
      const a = document.createElement('audio'); a.controls = true; a.preload = 'auto'; a.src = data.signedUrl; a.className = 'rv-audio';
      b.replaceWith(a); a.play().catch(() => {});
    });
    wrap.append(b); return wrap;
  }

  // the evidence, in words a person can weigh; never a score dressed as a verdict
  function evidence(s) {
    const box = el('div', 'rv-evidence'), h = el('p', 'rv-evidence-h', 'Screening evidence');
    let line;
    if (!s.screening_status) line = 'Not screened.';
    else if (s.screening_status === 'failed') line = 'Screening could not run on this song. Decide from listening and the declarations.';
    else if (s.screening_status !== 'done') line = 'Screening has not finished.';
    else if (!s.evidence_band) line = 'Screened, with no evidence summary.';
    else {
      const band = { inconclusive: 'Inconclusive' }[s.evidence_band] || s.evidence_band.replace(/_/g, ' ');
      line = `VERISOUND: ${band}${s.evidence_label ? `, leaning ${s.evidence_label}` : ''}.`;
      if (!s.evidence_label && s.evidence_reason) line += ` It made no call (${s.evidence_reason.replace(/_/g, ' ')}).`;
    }
    box.append(h, el('p', null, line), el('p', 'hint', 'Evidence only. It has not been independently checked for accuracy, and it never decides.'));
    if (s.engine_version) box.append(el('p', 'hint', `Engine ${s.engine_version}`));
    return box;
  }

  function facts(rows) {
    const dl = el('dl', 'rv-facts');
    rows.filter((r) => r[1] != null && r[1] !== '').forEach(([k, v]) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d); });
    return dl;
  }

  // the decision: a note the artist reads, required unless approving
  function decide(card, done, choices, fn) {
    const form = el('form', 'form rv-decide'); form.noValidate = true;
    const id = 'n-' + Math.random().toString(36).slice(2, 8);
    const f = el('div', 'field'), lab = el('label', null, 'Note to the artist'), ta = document.createElement('textarea');
    lab.htmlFor = id; ta.id = id; ta.name = 'note'; ta.rows = 3; ta.maxLength = 2000;
    f.append(lab, ta, el('p', 'hint', choices.hint));
    const row = el('div', 'rv-buttons'), st = el('p', 'form-status'); st.setAttribute('role', 'status');
    choices.list.forEach(([value, label, cls, needsNote]) => {
      const b = el('button', 'btn ' + (cls || ''), label); b.type = 'button';
      b.addEventListener('click', async () => {
        st.classList.remove('err'); st.textContent = ''; ta.setAttribute('aria-invalid', 'false');
        const note = ta.value.trim();
        if (needsNote && note.length < 10) { ta.setAttribute('aria-invalid', 'true'); ta.focus(); st.classList.add('err'); st.textContent = 'Tell the artist why, in at least a sentence.'; return; }
        row.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        const { error } = await fn(value, note);
        if (error) {
          row.querySelectorAll('button').forEach((x) => { x.disabled = false; });
          st.classList.add('err'); st.textContent = error.code === '23514' ? "That can't be done now; someone may have decided it already. Refresh to see the latest." : 'That did not save. Try again.'; return;
        }
        const msg = el('p', 'rv-done', done[value]); msg.tabIndex = -1;
        card.replaceChildren(card.firstChild, msg); msg.focus(); counts();
      });
      row.append(b);
    });
    form.append(f, row, st); return form;
  }

  function songCard(s) {
    const li = el('li', 'rv-card card');
    const head = el('div', 'rv-head');
    head.append(el('h2', 'rv-title', s.title), el('p', 'rv-meta', [s.artist_name, s.genre, s.duration_sec ? mmss(s.duration_sec) : null, s.bpm ? `${s.bpm} BPM` : null].filter(Boolean).join(' · ')));
    head.append(el('p', 'hint', `Sent ${when(s.created_at)}${s.resubmitted ? '. Sent again after changes were asked for.' : ''}`));
    li.append(head, player(s.file_path), evidence(s));
    for (const m of matches.filter((x) => x.track_id === s.id)) {
      const w = el('div', 'rv-match');
      w.append(el('p', 'rv-evidence-h', 'TRACE: identical file found'));
      w.append(el('p', null, `The exact same file was submitted earlier by another account: "${m.earlier_title}" by ${m.earlier_artist} (${m.earlier_track_id}), received ${when(m.earlier_received)}.`));
      w.append(el('p', 'hint', 'Uploading first is evidence, not proof of who made it. Ask both artists for their sessions, stems or registrations before deciding. Both histories are kept.'));
      li.append(w);
    }
    li.append(el('p', 'rv-evidence-h', 'What the artist declared'));
    li.append(facts([
      ['Wrote the music', s.writes_composition ? 'Yes' : 'No'],
      ['Owns the recording', s.owns_recording ? 'Yes' : 'No'],
      ['AI use', { none: 'None', assisted: 'Some parts', generated: 'Mostly generated' }[s.ai_use] || s.ai_use],
      ['About the AI use', s.ai_use_note],
      ['Creators may use it in', [s.allow_online_video && 'online videos', s.allow_monetized && 'videos that earn money', s.allow_commercial && 'adverts and client work'].filter(Boolean).join(', ') || 'nothing yet'],
    ]));
    li.append(decide(li, {
      approved: 'Approved. The artist can now make it live.',
      changes_requested: 'Sent back. The artist sees your note and can send a new version.',
      declined: 'Declined. The artist sees your note and can appeal.',
    }, {
      hint: 'Needed when you ask for changes or decline. Be specific and kind; the artist reads exactly this.',
      list: [['approved', 'Approve', ''], ['changes_requested', 'Ask for changes', 'btn-outline', true], ['declined', 'Decline', 'btn-outline rv-decline', true]],
    }, (value, note) => sb.rpc('review_decide', { p_track: s.id, p_decision: value, p_note: note || null })));
    li.dataset.id = s.id; return li;
  }

  function appealCard(a) {
    const li = el('li', 'rv-card card');
    const head = el('div', 'rv-head');
    head.append(el('h2', 'rv-title', a.title), el('p', 'rv-meta', a.artist_name), el('p', 'hint', `Appealed ${when(a.created_at)}`));
    li.append(head, player(a.file_path));
    li.append(el('p', 'rv-evidence-h', 'Why it was declined'), el('p', 'rv-quote', a.declined_note || '(no note was recorded)'));
    li.append(el('p', 'rv-evidence-h', 'The artist says'), el('p', 'rv-quote', a.message));
    li.append(decide(li, {
      overturned: 'Overturned. The song is approved; the artist chooses when it goes live.',
      upheld: 'Upheld. The artist sees your note.',
    }, {
      hint: 'Needed either way. The artist reads exactly this.',
      list: [['overturned', 'Overturn and approve', '', true], ['upheld', 'Uphold the decision', 'btn-outline', true]],
    }, (value, note) => sb.rpc('review_appeal_decide', { p_appeal: a.appeal_id, p_outcome: value, p_note: note })));
    return li;
  }

  function counts() {
    const open = (id) => $(id).querySelectorAll('.rv-card .rv-decide').length;
    const n1 = open('rv-songs-list'), n2 = open('rv-appeals-list');
    $('rv-n-songs').textContent = n1 ? String(n1) : ''; $('rv-n-appeals').textContent = n2 ? String(n2) : '';
  }

  songs.forEach((s) => $('rv-songs-list').append(songCard(s)));
  appeals.forEach((a) => $('rv-appeals-list').append(appealCard(a)));
  $('rv-songs-none').hidden = songs.length > 0; $('rv-appeals-none').hidden = appeals.length > 0;
  counts();

  function route() {
    const tab = location.hash === '#appeals' ? 'appeals' : 'songs';
    $('rv-songs').hidden = tab !== 'songs'; $('rv-appeals').hidden = tab !== 'appeals';
    document.querySelectorAll('#rv-nav a').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  addEventListener('hashchange', () => { route(); $(location.hash === '#appeals' ? 'rv-appeals-h' : 'rv-songs-h').focus(); });
  route();
})();
