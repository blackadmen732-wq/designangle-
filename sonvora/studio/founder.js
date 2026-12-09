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
  const C = window.SVCharts;
  const mon = (m, style) => new Date(m + '-15').toLocaleDateString(undefined, style);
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
    const ms = s.months || [], series = (k) => ms.map((m) => m[k]);
    // four headline numbers, each with its month-by-month trend
    const k = $('fd-kpis'); k.textContent = '';
    k.append(C.tile('New accounts', s.registrations, { trend: series('registrations'), note: `${C.fmt(s.registrations_total)} in total` }),
      C.tile('Songs published', s.songs_published, { trend: series('published'), note: `${C.fmt(s.songs_live)} live now` }),
      C.tile('Downloads', s.downloads, { trend: series('downloads'), note: 'Each with its own licence' }),
      C.tile('Verified videos', s.placements_verified, { note: s.placements_reported ? `${C.fmt(s.placements_reported)} more reported, not yet confirmed` : 'Confirmed by audio, account or export' }));
    // three measures of different size: three small charts, never one chart with two scales
    const mh = $('fd-months'); mh.textContent = '';
    const pts = (key) => ms.map((m) => ({ label: mon(m.month, { month: 'short' }), long: mon(m.month, { month: 'long', year: 'numeric' }), value: m[key] }));
    mh.append(C.columns(pts('registrations'), { title: 'Sign-ups', total: s.registrations }),
      C.columns(pts('published'), { title: 'Songs published', total: s.songs_published }),
      C.columns(pts('downloads'), { title: 'Downloads', total: s.downloads }));
    $('fd-table').replaceChildren(C.table(['Month', 'Sign-ups', 'Songs published', 'Downloads'], ms.map((m) => [mon(m.month, { month: 'short', year: 'numeric' }), m.registrations, m.published, m.downloads])));
    // CINEVORA: from a moment seen, to a click, to an early-access sign-up
    const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}% of those who saw it` : null);
    $('fd-cv').replaceChildren(C.bars([
      { name: 'Saw a CINEVORA moment', value: s.cinevora_seen },
      { name: 'Clicked through', value: s.cinevora_clicks, note: pct(s.cinevora_clicks, s.cinevora_seen) },
      { name: 'Joined early access', value: s.cinevora_signups, note: pct(s.cinevora_signups, s.cinevora_seen) },
    ], { of: Math.max(1, s.cinevora_seen, s.cinevora_clicks, s.cinevora_signups) }));
    const facts = $('fd-facts'); facts.textContent = '';
    [[s.artists_active, 'active artists'], [s.songs_submitted, 'songs submitted'], [s.collaborations, 'collaborations'], [s.founding_artists, 'Founding Artists 2027']]
      .forEach(([v, t]) => { const x = el('span'); x.append(el('b', null, C.fmt(v)), t); facts.append(x); });
    ready(); $('fd').hidden = false; $('fd-nav').hidden = false;
  }
  document.querySelectorAll('.fd-periods .chip').forEach((b) => b.addEventListener('click', () => show(b.dataset.p)));
  await show(Date.now() < LAUNCH ? 'all' : 'year');
  $('fd-h').focus();
})();
