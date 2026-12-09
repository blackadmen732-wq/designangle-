/* The founder's PULSE: platform-wide counts from public.founder_stats (20261208180000_founder_pulse.sql).
   Founders are added by the owner in the database; the function refuses anyone else. Nothing here is
   estimated or invented: a count the platform did not record is shown as a dash, never a guess. */
(async () => {
  const sb = window.sonvoraClient;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const LAUNCH = Date.UTC(2027, 0, 1), ANNIVERSARY = Date.UTC(2028, 0, 1);
  const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString());
  const ready = () => { $('loading').hidden = true; $('room').setAttribute('aria-busy', 'false'); };
  function gate(h, p, go) {
    ready(); $('fd-gate-h').textContent = h; $('fd-gate-p').textContent = p;
    if (go) { $('fd-gate-go').href = go[0]; $('fd-gate-go').textContent = go[1]; $('fd-gate-go').hidden = false; }
    $('fd-gate').hidden = false; $('fd-gate-h').focus();
  }

  const { data: sess } = await sb.auth.getSession();
  if (!sess || !sess.session) return gate('Sign in', 'This page is for the people who run SONVORA.', ['../start.html', 'Sign in']);

  function period(p) {
    const now = new Date(), y = now.getUTCFullYear(), m = now.getUTCMonth();
    if (p === 'month') return [new Date(Date.UTC(y, m, 1)), new Date(Date.UTC(y, m + 1, 1)), now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })];
    if (p === 'year') return [new Date(Date.UTC(y, 0, 1)), new Date(Date.UTC(y + 1, 0, 1)), String(y)];
    if (p === 'first') return [new Date(LAUNCH), new Date(ANNIVERSARY), 'The first year: 1 January 2027 to 1 January 2028'];
    return [new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(y + 1, 0, 1)), 'Since the beginning'];
  }
  function tiles(host, rows) {
    host.textContent = '';
    for (const [k, v, note] of rows) { const d = el('div', 'fd-tile'); d.append(el('dt', null, k), el('dd', null, fmt(v))); if (note) d.append(el('p', 'hint', note)); host.append(d); }
  }
  function months(list) {
    const host = $('fd-months'); host.textContent = '';
    const max = Math.max(1, ...list.map((m) => m.registrations), ...list.map((m) => m.published), ...list.map((m) => m.downloads));
    const table = el('table', 'fd-table'); const head = el('tr');
    ['Month', 'Sign-ups', 'Songs published', 'Downloads'].forEach((h) => { const th = el('th', null, h); th.scope = 'col'; head.append(th); });
    const thead = el('thead'); thead.append(head); table.append(thead);
    const body = el('tbody');
    for (const m of list) {
      const tr = el('tr'), th = el('th', null, new Date(m.month + '-15').toLocaleDateString(undefined, { month: 'short', year: 'numeric' })); th.scope = 'row'; tr.append(th);
      for (const k of ['registrations', 'published', 'downloads']) {
        const td = el('td'); const bar = el('span', 'fd-bar'); bar.style.width = m[k] ? `${Math.max(3, Math.round((m[k] / max) * 60))}px` : "0"; td.append(bar, el('span', 'num', fmt(m[k]))); tr.append(td);
      }
      body.append(tr);
    }
    table.append(body); host.append(table);
  }

  let first = true;
  async function show(p) {
    document.querySelectorAll('.fd-periods .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === p)));
    const [from, to, label] = period(p);
    $('fd-status').classList.remove('err'); $('fd-status').textContent = first ? '' : 'Loading…';
    const r = await sb.rpc('founder_stats', { p_from: from.toISOString(), p_to: to.toISOString() });
    if (r.error) {
      if (!first) { $('fd-status').classList.add('err'); $('fd-status').textContent = 'That did not load. Try again.'; return; }
      const missing = r.error.code === 'PGRST202' || r.error.code === '42883';
      return gate(missing ? 'The founder dashboard is not switched on yet' : r.error.code === '42501' ? 'This page is for founders' : 'This did not load',
        missing ? 'It needs its database update (20261208180000_founder_pulse.sql).' : r.error.code === '42501' ? "Your account isn't listed as a founder. The owner adds founders in the database." : 'Please refresh the page to try again.', ['./', 'Go to your studio']);
    }
    const s = r.data; first = false; $('fd-status').textContent = '';
    const now = Date.now(), days = (t) => Math.ceil((t - now) / 864e5);
    $('fd-when').textContent = `${label} · ${now < LAUNCH ? `launch in ${days(LAUNCH)} days` : now < ANNIVERSARY ? `first anniversary in ${days(ANNIVERSARY)} days` : 'past the first anniversary'}`;
    tiles($('fd-music'), [
      ['New accounts', s.registrations, `${fmt(s.registrations_total)} in total`],
      ['Active artists', s.artists_active, 'Uploaded in the period, or had a song live'],
      ['Songs submitted', s.songs_submitted],
      ['Songs published', s.songs_published, `${fmt(s.songs_live)} live now`],
      ['Collaborations received', s.collaborations],
      ['Founding Artists 2027', s.founding_artists, 'Artists with a song live in the first year'],
    ]);
    tiles($('fd-use'), [
      ['Downloads', s.downloads, 'Each one with its own licence'],
      ['Verified placements', s.placements_verified],
      ['Reported, not yet confirmed', s.placements_reported],
    ]);
    tiles($('fd-cv'), [
      ['CINEVORA moments seen', s.cinevora_seen],
      ['Clicks to CINEVORA', s.cinevora_clicks],
      ['Early-access sign-ups', s.cinevora_signups],
    ]);
    months(s.months || []);
    ready(); $('fd').hidden = false; $('fd-nav').hidden = false;
  }
  document.querySelectorAll('.fd-periods .chip').forEach((b) => b.addEventListener('click', () => show(b.dataset.p)));
  await show(Date.now() < LAUNCH ? 'all' : 'year');
  $('fd-h').focus();
})();
