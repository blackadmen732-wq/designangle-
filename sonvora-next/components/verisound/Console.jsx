'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, FUNCTIONS, BASE, usd, cents, when, day, plain, notDeployed, ILLUSTRATIVE_RATE_CENTS } from './lib';
import { publicSettings, DEFAULTS } from './settings';
import { demoState } from './demo';

// The VERISOUND developer console. It reads and writes through the vs_* database functions, which check
// the signed-in person's role in the organization; the browser never writes a table directly. With
// ?demo=1, or when the service is not installed yet, it can show made-up data instead, with a banner.

const TABS = [
  ['overview', 'Overview'], ['credits', 'Credits'], ['keys', 'API keys'], ['usage', 'Usage'], ['logs', 'Logs'],
  ['billing', 'Billing'], ['playground', 'Playground'], ['teams', 'Teams'], ['settings', 'Settings'],
];
const SCOPES = [
  ['analyses:write', 'Send audio for analysis'],
  ['analyses:read', 'Read analyses'],
  ['analyses:delete', 'Delete stored results'],
  ['usage:read', 'Read balance and usage'],
];
const ROLES = [['admin', 'Admin'], ['developer', 'Developer'], ['billing', 'Billing'], ['viewer', 'Viewer']];
const can = (role, what) => ({
  keys: ['owner', 'admin', 'developer'], pay: ['owner', 'admin', 'billing'], team: ['owner', 'admin'], settings: ['owner', 'admin'], results: ['owner', 'admin', 'developer'],
}[what] || []).includes(role);

// ---------------------------------------------------------------------------------------------------
// Data: one interface, two sources (the real service, or demonstration data kept in memory).

function realSource(sb) {
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
  const sel = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
  return {
    demo: false,
    async session() { const { data } = await sb.auth.getSession(); return data.session; },
    async orgs() { return rpc('vs_my_orgs', {}); },
    async createOrg(name) { return rpc('vs_create_org', { p_name: name }); },
    async load(orgId, mode, days) {
      const [org, balances, keys, usage, logs, payments, ledger, team, invites] = await Promise.all([
        sel(sb.from('vs_orgs').select('id,name,status,monthly_limit_micros,retention_days,auto_topup,auto_topup_below_micros,auto_topup_amount_cents,auto_topup_monthly_cap_cents,created_at').eq('id', orgId).single()),
        sel(sb.from('vs_balances').select('mode,available_micros,reserved_micros').eq('org_id', orgId)),
        sel(sb.from('vs_api_keys').select('id,name,mode,prefix,scopes,monthly_limit_micros,rate_per_minute,created_at,last_used_at,expires_at,revoked_at,replaced_by').eq('org_id', orgId).order('created_at', { ascending: false })),
        rpc('vs_usage', { p_org: orgId, p_mode: mode, p_days: days }),
        sel(sb.from('vs_requests').select('id,key_id,mode,endpoint,status,http_status,audio_bytes,audio_seconds,reserved_micros,charged_micros,result_deleted_at,error,created_at,finished_at').eq('org_id', orgId).eq('mode', mode).order('created_at', { ascending: false }).limit(50)),
        sel(sb.from('vs_payments').select('id,mode,kind,amount_cents,status,refunded_cents,receipt_url,invoice_url,created_at,credited_at').eq('org_id', orgId).order('created_at', { ascending: false }).limit(50)),
        sel(sb.from('vs_ledger').select('id,kind,delta_available,delta_reserved,available_after,created_at,note').eq('org_id', orgId).eq('mode', mode).order('id', { ascending: false }).limit(30)),
        rpc('vs_team', { p_org: orgId }).catch(() => []),
        sel(sb.from('vs_invites').select('id,email,role,created_at,expires_at,accepted_at').eq('org_id', orgId).is('accepted_at', null).order('created_at', { ascending: false })).catch(() => []),
      ]);
      const b = { test: { available_micros: 0, reserved_micros: 0 }, live: { available_micros: 0, reserved_micros: 0 } };
      for (const r of balances) b[r.mode] = r;
      return { org, balances: b, keys, usage, logs, payments, ledger, team, invites };
    },
    renameOrg: (org, name) => rpc('vs_rename_org', { p_org: org, p_name: name }),
    updateSettings: (org, s) => rpc('vs_update_org_settings', { p_org: org, p_monthly_limit_micros: s.monthly_limit_micros, p_retention_days: s.retention_days,
      p_auto_topup: s.auto_topup, p_auto_below_micros: s.auto_topup_below_micros, p_auto_amount_cents: s.auto_topup_amount_cents, p_auto_cap_cents: s.auto_topup_monthly_cap_cents }),
    createKey: (org, k) => rpc('vs_create_key', { p_org: org, p_name: k.name, p_mode: k.mode, p_scopes: k.scopes, p_monthly_limit_micros: k.monthly_limit_micros, p_rate_per_minute: k.rate_per_minute }),
    updateKey: (k) => rpc('vs_update_key', { p_key: k.id, p_name: k.name, p_scopes: k.scopes, p_monthly_limit_micros: k.monthly_limit_micros, p_rate_per_minute: k.rate_per_minute }),
    rotateKey: (id, grace) => rpc('vs_rotate_key', { p_key: id, p_grace_minutes: grace }),
    revokeKey: (id) => rpc('vs_revoke_key', { p_key: id }),
    deleteResult: (id) => rpc('vs_delete_result', { p_request: id }),
    deleteAllResults: (org) => rpc('vs_delete_all_results', { p_org: org }),
    invite: (org, email, role) => rpc('vs_invite', { p_org: org, p_email: email, p_role: role }),
    cancelInvite: (id) => rpc('vs_cancel_invite', { p_invite: id }),
    acceptInvite: (token) => rpc('vs_accept_invite', { p_token: token }),
    setRole: (org, user, role) => rpc('vs_set_role', { p_org: org, p_user: user, p_role: role }),
    removeMember: (org, user) => rpc('vs_remove_member', { p_org: org, p_user: user }),
    async checkout(org, amountCents, saveCard) {
      const { data } = await sb.auth.getSession();
      const r = await fetch(FUNCTIONS + '/verisound-billing/checkout', {
        method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: org, amount_cents: amountCents, save_card: saveCard }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((j.error && j.error.message) || 'Checkout could not start.');
      return j.url;
    },
    async signOut() { await sb.auth.signOut(); },
  };
}

function demoSource() {
  let st = demoState();
  const fake = (mode) => `vs_${mode}_DEMO${Math.random().toString(36).slice(2, 10)}NOTAREALKEY`;
  return {
    demo: true,
    async session() { return { user: { email: st.email } }; },
    async orgs() { return st.orgs.map((o) => ({ id: o.id, name: o.name, role: o.role, status: o.status })); },
    async createOrg() { return st.org.id; },
    async load(_o, mode) {
      return { ...st, logs: st.logs.filter((l) => l.mode === mode), ledger: mode === 'test' ? st.ledger : [], usage: mode === 'test' ? st.usage : [] };
    },
    async renameOrg(_o, name) { st.org = { ...st.org, name }; st.orgs = [st.org]; },
    async updateSettings(_o, s) {
      if (s.auto_topup) throw new Error('Automatic replenishment is not available yet.');
      st.org = { ...st.org, ...s };
    },
    async createKey(_o, k) {
      const secret = fake(k.mode);
      st.keys = [{ id: 'k' + Date.now(), ...k, rate_per_minute: k.rate_per_minute || 60, prefix: secret.slice(0, k.mode.length + 8), created_at: new Date().toISOString() }, ...st.keys];
      return { id: st.keys[0].id, secret };
    },
    async updateKey(k) { st.keys = st.keys.map((x) => (x.id === k.id ? { ...x, ...k } : x)); },
    async rotateKey(id, grace) {
      const old = st.keys.find((k) => k.id === id); const secret = fake(old.mode);
      const nk = { ...old, id: 'k' + Date.now(), prefix: secret.slice(0, old.mode.length + 8), created_at: new Date().toISOString(), last_used_at: null };
      st.keys = [nk, ...st.keys.map((k) => (k.id === id ? { ...k, replaced_by: nk.id, expires_at: new Date(Date.now() + grace * 60000).toISOString() } : k))];
      return { id: nk.id, secret };
    },
    async revokeKey(id) { st.keys = st.keys.map((k) => (k.id === id ? { ...k, revoked_at: new Date().toISOString() } : k)); },
    async deleteResult(id) { st.logs = st.logs.map((l) => (l.id === id ? { ...l, result_deleted_at: new Date().toISOString() } : l)); },
    async deleteAllResults() { const n = st.logs.filter((l) => !l.result_deleted_at).length; st.logs = st.logs.map((l) => ({ ...l, result_deleted_at: l.result_deleted_at || new Date().toISOString() })); return n; },
    async invite(_o, email, role) { st.invites = [{ id: 'i' + Date.now(), email, role, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 7 * 86400000).toISOString() }, ...st.invites]; return 'DEMO-INVITE-NOT-REAL'; },
    async cancelInvite(id) { st.invites = st.invites.filter((i) => i.id !== id); },
    async acceptInvite() { throw new Error('Invites do not work with demonstration data.'); },
    async setRole(_o, user, role) { st.team = st.team.map((m) => (m.user_id === user ? { ...m, role } : m)); },
    async removeMember(_o, user) { st.team = st.team.filter((m) => m.user_id !== user); },
    async checkout() { throw new Error('Demonstration data: no checkout was started and nothing was charged.'); },
    async signOut() { st = demoState(); },
  };
}

// ---------------------------------------------------------------------------------------------------
// Small parts

function Bars({ data, label }) {
  // requests per day, one bar each; the largest day sets the scale
  const max = Math.max(1, ...data.map((d) => d.v));
  const w = 600, h = 160, gap = 3, bw = Math.max(2, w / Math.max(data.length, 1) - gap);
  return (
    <figure style={{ margin: 0, display: 'grid', gap: 8 }}>
      <svg className="vs-chart" viewBox={`0 0 ${w} ${h + 20}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <line x1="0" x2={w} y1={h} y2={h} stroke="#232731" />
        {data.map((d, i) => {
          const bh = (d.v / max) * (h - 8);
          return <rect key={d.k} x={i * (bw + gap)} y={h - bh} width={bw} height={Math.max(bh, d.v ? 1 : 0)} rx="1.5" fill={i === data.length - 1 ? '#7aa2ff' : '#3a4250'}><title>{`${d.k}: ${d.v}`}</title></rect>;
        })}
      </svg>
      <figcaption className="vs-faint" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
        <span>{data[0] && data[0].k}</span><span>Busiest day: {max === 1 && !data.some((d) => d.v) ? 0 : max}</span><span>{data.length ? data[data.length - 1].k : ''}</span>
      </figcaption>
    </figure>
  );
}

function daysSeries(usage, days) {
  const by = {};
  for (const u of usage) by[String(u.day).slice(0, 10)] = (by[String(u.day).slice(0, 10)] || 0) + Number(u.requests);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    out.push({ k: new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), v: by[d] || 0 });
  }
  return out;
}

const keyState = (k) => (k.revoked_at ? ['Revoked', ''] : k.expires_at && new Date(k.expires_at) < new Date() ? ['Expired', ''] : k.replaced_by ? ['Rotating out', 'warn'] : ['Active', 'good']);
const reqPill = (s) => ({ succeeded: 'good', failed: 'bad', queued: 'blue', running: 'blue', reserved: 'blue' }[s] || '');
const payPill = (s) => ({ paid: 'good', failed: 'bad', refunded: '', partially_refunded: 'warn', pending: 'blue', expired: '' }[s] || '');
const payLabel = (s) => ({ paid: 'Paid', failed: 'Failed', refunded: 'Refunded', partially_refunded: 'Partly refunded', pending: 'Waiting for payment', expired: 'Not completed' }[s] || s);
const ledgerLabel = (k) => ({ purchase: 'Credit added', trial: 'Trial credit', reserve: 'Held for a request', capture: 'Charged', release: 'Hold returned', refund: 'Refund taken back', adjustment: 'Adjustment by SONVORA', auto_topup: 'Automatic top-up' }[k] || k);

function Secret({ secret, onDone }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="vs-card" style={{ boxShadow: 'inset 0 0 0 1px var(--accent)' }} role="status">
      <h2>Copy your new key now</h2>
      <p className="vs-quiet">This is the only time it is shown. SONVORA keeps only a fingerprint of it, so it cannot be shown again.</p>
      <div className="vs-secret"><code>{secret}</code>
        <button type="button" className="vs-btn small" onClick={async () => { try { await navigator.clipboard.writeText(secret); setCopied(true); } catch {} }}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <div><button type="button" className="vs-btn ghost small" onClick={onDone}>I have saved it</button></div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------
// The console

export default function Console() {
  const [src, setSrc] = useState(null);
  const [phase, setPhase] = useState('loading'); // loading | signin | offline | noorg | ready
  const [settings, setSettings] = useState(DEFAULTS);
  const [email, setEmail] = useState('');
  const [orgs, setOrgs] = useState([]);
  const [orgId, setOrgId] = useState(null);
  const [mode, setMode] = useState('test');
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [note, setNote] = useState({ text: '', bad: false });
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);

  const say = (text, bad = false) => setNote({ text, bad });
  const role = useMemo(() => (orgs.find((o) => o.id === orgId) || {}).role, [orgs, orgId]);

  // start: pick the data source, then who is signed in and which organization
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('tab'); if (TABS.some(([id]) => id === t)) setTab(t);
    publicSettings().then(setSettings);
    if (q.get('demo') === '1') { start(demoSource()); return; }
    supabase().then((sb) => start(realSource(sb))).catch(() => setPhase('offline'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async (s) => {
    setSrc(s);
    try {
      const session = await s.session();
      if (!session) { setPhase('signin'); return; }
      setEmail(session.user.email || '');
      const q = new URLSearchParams(location.search);
      const invite = q.get('invite');
      if (invite && !s.demo) {
        try { const joined = await s.acceptInvite(invite); localStorage.setItem('vs.org', joined); say('You joined the organization.'); }
        catch (e) { say(plain(e), true); }
        history.replaceState(null, '', location.pathname + '?tab=teams');
      }
      if (q.get('paid')) { say('Payment received by Stripe (test mode). Credit appears as soon as Stripe confirms it, usually within a few seconds.'); setTab('billing'); }
      if (q.get('cancelled')) say('Checkout was cancelled. Nothing was charged.');
      const list = await s.orgs();
      setOrgs(list);
      if (!list.length) { setPhase('noorg'); return; }
      const saved = localStorage.getItem('vs.org');
      setOrgId(list.some((o) => o.id === saved) ? saved : list[0].id);
      setPhase('ready');
    } catch (e) {
      setPhase(notDeployed(e) ? 'offline' : 'signin');
      if (!notDeployed(e)) say(plain(e), true);
    }
  };

  const reload = useCallback(async () => {
    if (!src || !orgId) return;
    try { setData(await src.load(orgId, mode, days)); }
    catch (e) { if (notDeployed(e)) setPhase('offline'); else say(plain(e), true); }
  }, [src, orgId, mode, days]);
  useEffect(() => { if (phase === 'ready') reload(); }, [phase, reload]);
  useEffect(() => { if (orgId) try { localStorage.setItem('vs.org', orgId); } catch {} }, [orgId]);

  const go = (id) => {
    setTab(id); say('');
    const q = new URLSearchParams(location.search); q.set('tab', id); q.delete('paid'); q.delete('cancelled'); q.delete('amount');
    history.replaceState(null, '', location.pathname + '?' + q.toString());
  };
  const act = async (fn, ok) => {
    setBusy(true); say('');
    try { const r = await fn(); if (ok) say(typeof ok === 'function' ? ok(r) : ok); await reload(); return r; }
    catch (e) { say(plain(e), true); return undefined; }
    finally { setBusy(false); }
  };

  // ---- states before the console ----
  if (phase === 'loading') return <div className="vs-gate"><p className="vs-quiet" role="status">Opening the console…</p></div>;
  if (phase === 'signin') return (
    <div className="vs-gate">
      <h1>Sign in to the VERISOUND console</h1>
      <p className="vs-quiet">Use your SONVORA account. If you are signed in to SONVORA already, you are signed in here.</p>
      <div className="vs-actions">
        <a className="vs-btn primary" href="/start?next=verisound">Sign in with SONVORA</a>
        <a className="vs-btn ghost" href={`${BASE}/console?demo=1`}>See it with demonstration data</a>
      </div>
      {note.text && <p className={note.bad ? 'vs-status bad' : 'vs-status'}>{note.text}</p>}
    </div>
  );
  if (phase === 'offline') return (
    <div className="vs-gate">
      <h1>The console is not switched on yet</h1>
      <p className="vs-quiet">The VERISOUND service has not been installed on SONVORA's servers, so there is no account data to show. You can look around with made-up data instead; nothing you do there is saved.</p>
      <div className="vs-actions"><a className="vs-btn primary" href={`${BASE}/console?demo=1`}>See it with demonstration data</a></div>
    </div>
  );
  if (phase === 'noorg') return <CreateOrg src={src} email={email} onMade={async (id) => { const list = await src.orgs(); setOrgs(list); setOrgId(id); setPhase('ready'); }} trial={settings.trial_analyses} />;

  const live = settings.public_api_enabled && settings.engine_approved;
  const bal = data ? data.balances[mode] : { available_micros: 0, reserved_micros: 0 };
  return (
    <div className="vs-console">
      <aside className="vs-side" aria-label="Console">
        <div className="vs-org">
          {orgs.length > 1 ? (
            <label className="vs-field"><span className="vs-org-label">Organization</span>
              <select value={orgId || ''} onChange={(e) => setOrgId(e.target.value)}>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            </label>
          ) : <span className="vs-org-label vs-quiet" style={{ fontSize: 14 }}>{orgs[0] && orgs[0].name}</span>}
          <div className="vs-modebar" role="group" aria-label="Mode">
            <button type="button" aria-pressed={mode === 'test'} onClick={() => setMode('test')}>Test</button>
            <button type="button" aria-pressed={mode === 'live'} onClick={() => setMode('live')}>Live</button>
          </div>
        </div>
        {TABS.map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>)}
        <hr />
        <button type="button" onClick={async () => { await src.signOut(); location.href = BASE + '/console' + (src.demo ? '?demo=1' : ''); }}>Sign out</button>
      </aside>

      <div className="vs-pane">
        {src.demo && <p className="vs-banner"><strong>Demonstration data.</strong> Every name, key and number on this screen is made up, and nothing you do here is saved or charged.</p>}
        {mode === 'live' && !live && <p className="vs-banner"><strong>Live mode is closed.</strong> Live keys are refused and no paid analysis runs until CORE is trained, independently evaluated and approved. Live credit shown here is your trial credit.</p>}
        {note.text && <p className={note.bad ? 'vs-status bad' : 'vs-status good'} role="status">{note.text}</p>}
        {!data ? <p className="vs-quiet" role="status">Loading…</p> : (
          <>
            {tab === 'overview' && <Overview data={data} bal={bal} mode={mode} go={go} />}
            {tab === 'credits' && <Credits data={data} bal={bal} mode={mode} role={role} settings={settings} src={src} orgId={orgId} say={say} busy={busy} setBusy={setBusy} />}
            {tab === 'keys' && <Keys data={data} role={role} live={live} act={act} src={src} orgId={orgId} busy={busy} secret={secret} setSecret={setSecret} />}
            {tab === 'usage' && <Usage data={data} days={days} setDays={setDays} mode={mode} />}
            {tab === 'logs' && <Logs data={data} role={role} act={act} src={src} orgId={orgId} busy={busy} />}
            {tab === 'billing' && <Billing data={data} />}
            {tab === 'playground' && <PlaygroundLink />}
            {tab === 'teams' && <Teams data={data} role={role} act={act} src={src} orgId={orgId} busy={busy} email={email} />}
            {tab === 'settings' && <Settings data={data} role={role} act={act} src={src} orgId={orgId} busy={busy} settings={settings} />}
          </>
        )}
      </div>
    </div>
  );
}

function CreateOrg({ src, onMade, trial }) {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <form className="vs-gate" onSubmit={async (e) => {
      e.preventDefault(); setMsg('');
      if (!name.trim()) { setMsg('Give your organization a name.'); return; }
      try { onMade(await src.createOrg(name.trim())); } catch (err) { setMsg(plain(err)); }
    }}>
      <h1>Create your organization</h1>
      <p className="vs-quiet">Keys, credit and usage belong to an organization, so you can add teammates later. It starts with {trial} trial analyses of test credit.</p>
      <label className="vs-field"><span>Organization name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="organization" /></label>
      <div className="vs-actions"><button className="vs-btn primary" type="submit">Create organization</button></div>
      {msg && <p className="vs-status bad">{msg}</p>}
    </form>
  );
}

function Overview({ data, bal, mode, go }) {
  const activeKeys = data.keys.filter((k) => k.mode === mode && !k.revoked_at && !(k.expires_at && new Date(k.expires_at) < new Date())).length;
  const total = data.usage.reduce((a, u) => a + Number(u.requests), 0);
  const spent = data.usage.reduce((a, u) => a + Number(u.charged_micros), 0);
  return (
    <>
      <div className="vs-pane-head">
        <div style={{ display: 'grid', gap: 6 }}><span className="vs-quiet">{mode === 'test' ? 'Test credit' : 'Live credit'}</span><h1 className="vs-num" style={{ fontSize: 56, letterSpacing: '-0.03em' }}>{usd(bal.available_micros)}</h1></div>
        <button type="button" className="vs-btn primary" onClick={() => go('credits')}>Add credits</button>
      </div>
      <div className="vs-facts">
        <div className="vs-fact"><b>{total.toLocaleString('en-US')}</b><span>Requests, last 30 days</span></div>
        <div className="vs-fact"><b>{usd(spent)}</b><span>Spent, last 30 days</span></div>
        <div className="vs-fact"><b>{activeKeys}</b><span>Active {mode} keys</span></div>
        <div className="vs-fact"><b>{usd(bal.reserved_micros)}</b><span>Held for running requests</span></div>
      </div>
      <section className="vs-card"><h2>Requests per day</h2><Bars data={daysSeries(data.usage, 30)} label="Requests per day for the last 30 days" /></section>
    </>
  );
}

function Credits({ data, bal, mode, role, settings, src, orgId, say, busy, setBusy }) {
  const min = settings.min_deposit_cents / 100, max = settings.max_deposit_cents / 100;
  const [amount, setAmount] = useState(() => { const a = Number(new URLSearchParams(location.search).get('amount')); return a >= min ? String(a) : '20'; });
  const [save, setSave] = useState(false);
  const n = Number(amount), valid = amount !== '' && isFinite(n) && n >= min && n <= max;
  const allowed = can(role, 'pay');
  const pay = async () => {
    setBusy(true); say('');
    try { location.assign(await src.checkout(orgId, Math.round(n * 100), save)); }
    catch (e) { say(plain(e), true); setBusy(false); }
  };
  return (
    <>
      <div className="vs-pane-head"><h1>Credits</h1><span className="vs-tag warn"><span className="vs-dot" aria-hidden="true" />Stripe test mode</span></div>
      <div className="vs-facts">
        <div className="vs-fact big"><b>{usd(bal.available_micros)}</b><span>Available {mode} credit</span></div>
        <div className="vs-fact"><b>{usd(bal.reserved_micros)}</b><span>Held</span></div>
        <div className="vs-fact"><b>{Math.floor(Number(bal.available_micros) / (ILLUSTRATIVE_RATE_CENTS * 10000)).toLocaleString('en-US')}</b><span>Standard analyses, about</span></div>
        <div className="vs-fact"><b>${min}</b><span>Minimum deposit</span></div>
      </div>
      <section className="vs-card">
        <h2>Add test credit</h2>
        {mode === 'live' && <p className="vs-quiet">Purchases go to test credit while payments are in test mode. Live credit can be bought once VERISOUND is ready for commercial use.</p>}
        <div className="vs-form-row">
          <label className="vs-field"><span>Amount in US dollars</span><input type="number" inputMode="decimal" min={min} max={max} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <div className="vs-field"><span>That buys about</span><b className="vs-num" style={{ fontSize: 28, fontWeight: 500, lineHeight: '48px' }}>{valid ? Math.floor(Math.round(n * 100) / ILLUSTRATIVE_RATE_CENTS).toLocaleString('en-US') : '–'} analyses</b></div>
        </div>
        <div className="vs-chips" role="group" aria-label="Common amounts">{[10, 20, 50, 100].map((p) => <button key={p} type="button" className="vs-chip" aria-pressed={n === p} onClick={() => setAmount(String(p))}>${p}</button>)}</div>
        <label className="vs-check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /><span>Save the card with Stripe for later top-ups</span></label>
        <p className="vs-faint" style={{ fontSize: 14 }}>At the illustrative ${(ILLUSTRATIVE_RATE_CENTS / 100).toFixed(2)} per standard analysis. Final rates will depend on audio duration and operating costs. In test mode Stripe only accepts its test cards, and no money moves.</p>
        <div className="vs-actions">
          <button type="button" className="vs-btn primary" disabled={!valid || !allowed || busy} onClick={pay}>Continue to Stripe checkout</button>
        </div>
        {!valid && amount !== '' && <p className="vs-status bad">Enter an amount from ${min} to ${max.toLocaleString('en-US')}.</p>}
        {!allowed && <p className="vs-status">Only owners, admins and billing members can add credit.</p>}
      </section>
      <section className="vs-card">
        <h2>Credit history</h2>
        {data.ledger.length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>When</th><th>What</th><th className="r">Change</th><th className="r">Balance after</th></tr></thead>
            <tbody>{data.ledger.map((l, i) => <tr key={l.id || i}><td>{when(l.created_at)}</td><td>{l.kind === 'capture' ? `Charged ${usd(-Number(l.delta_reserved || 0), 2)} from the hold` : ledgerLabel(l.kind)}</td><td className="r vs-num">{l.kind === 'capture' && !Number(l.delta_available) ? '–' : <>{Number(l.delta_available) > 0 ? '+' : ''}{usd(l.delta_available, 2)}</>}</td><td className="r vs-num">{usd(l.available_after)}</td></tr>)}</tbody></table></div>
        ) : <p className="vs-empty">No changes to {mode} credit yet.</p>}
      </section>
    </>
  );
}

function Keys({ data, role, live, act, src, orgId, busy, secret, setSecret }) {
  const allowed = can(role, 'keys');
  const [form, setForm] = useState({ name: '', mode: 'test', scopes: ['analyses:write', 'analyses:read'], limit: '', rate: '' });
  const [editing, setEditing] = useState(null);
  const create = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const r = await act(() => src.createKey(orgId, { name: form.name.trim(), mode: form.mode, scopes: form.scopes,
      monthly_limit_micros: form.limit === '' ? null : Math.round(Number(form.limit) * 1e6), rate_per_minute: form.rate === '' ? null : Number(form.rate) }));
    if (r && r.secret) { setSecret(r.secret); setForm({ ...form, name: '' }); }
  };
  const toggle = (s) => setForm((f) => ({ ...f, scopes: f.scopes.includes(s) ? f.scopes.filter((x) => x !== s) : [...f.scopes, s] }));
  return (
    <>
      <div className="vs-pane-head"><h1>API keys</h1></div>
      {secret && <Secret secret={secret} onDone={() => setSecret('')} />}
      <section className="vs-card">
        <h2>Keys</h2>
        {data.keys.length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>Name</th><th>Key</th><th>Status</th><th>Monthly limit</th><th>Last used</th><th><span className="vs-skip">Actions</span></th></tr></thead>
            <tbody>{data.keys.map((k) => {
              const [label, tone] = keyState(k);
              const usable = !k.revoked_at && !k.replaced_by;
              return (
                <tr key={k.id}>
                  <td>{k.name}<div className="vs-faint" style={{ fontSize: 13 }}>{k.scopes.length} permission{k.scopes.length > 1 ? 's' : ''} · {k.rate_per_minute}/min</div></td>
                  <td><code className="vs-inline">{k.prefix}…</code></td>
                  <td><span className={'vs-pill ' + tone}>{label}</span>{k.replaced_by && !k.revoked_at && k.expires_at && <div className="vs-faint" style={{ fontSize: 13 }}>until {when(k.expires_at)}</div>}</td>
                  <td className="vs-num">{k.monthly_limit_micros == null ? 'None' : usd(k.monthly_limit_micros)}</td>
                  <td>{k.last_used_at ? when(k.last_used_at) : 'Never'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {allowed && usable && <>
                      <button type="button" className="vs-btn ghost small" disabled={busy} onClick={() => setEditing({ ...k, limit: k.monthly_limit_micros == null ? '' : String(k.monthly_limit_micros / 1e6) })}>Edit</button>{' '}
                      <button type="button" className="vs-btn ghost small" disabled={busy} onClick={async () => {
                        const g = prompt('Rotate this key. How many minutes should the old key keep working? (0 to 10080)', '60');
                        if (g === null) return;
                        const r = await act(() => src.rotateKey(k.id, Math.max(0, Math.min(10080, Number(g) || 0))));
                        if (r && r.secret) setSecret(r.secret);
                      }}>Rotate</button>{' '}
                      <button type="button" className="vs-btn danger small" disabled={busy} onClick={() => { if (confirm(`Revoke "${k.name}"? Requests with it stop at once. This cannot be undone.`)) act(() => src.revokeKey(k.id), 'Key revoked.'); }}>Revoke</button>
                    </>}
                  </td>
                </tr>
              );
            })}</tbody></table></div>
        ) : <p className="vs-empty">No keys yet. Create a test key to start building.</p>}
      </section>

      {editing && (
        <form className="vs-card vs-form" onSubmit={async (e) => { e.preventDefault(); await act(() => src.updateKey({ id: editing.id, name: editing.name, scopes: editing.scopes, monthly_limit_micros: editing.limit === '' ? null : Math.round(Number(editing.limit) * 1e6), rate_per_minute: Number(editing.rate_per_minute) }), 'Key updated.'); setEditing(null); }}>
          <h2>Edit {editing.prefix}…</h2>
          <div className="vs-form-row">
            <label className="vs-field"><span>Name</span><input type="text" value={editing.name} maxLength={60} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></label>
            <label className="vs-field"><span>Monthly spending limit, USD (empty for none)</span><input type="number" min="0" step="0.01" value={editing.limit} onChange={(e) => setEditing({ ...editing, limit: e.target.value })} /></label>
            <label className="vs-field"><span>Requests per minute</span><input type="number" min="1" max="600" value={editing.rate_per_minute} onChange={(e) => setEditing({ ...editing, rate_per_minute: e.target.value })} /></label>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 2 }}><legend className="vs-quiet" style={{ fontSize: 14, marginBottom: 6 }}>Permissions</legend>
            {SCOPES.map(([s, l]) => <label key={s} className="vs-check"><input type="checkbox" checked={editing.scopes.includes(s)} onChange={() => setEditing({ ...editing, scopes: editing.scopes.includes(s) ? editing.scopes.filter((x) => x !== s) : [...editing.scopes, s] })} /><span>{l} <code className="vs-inline">{s}</code></span></label>)}
          </fieldset>
          <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={busy || !editing.scopes.length}>Save key</button><button className="vs-btn ghost" type="button" onClick={() => setEditing(null)}>Cancel</button></div>
        </form>
      )}

      {allowed ? (
        <form className="vs-card vs-form" onSubmit={create}>
          <h2>Create a key</h2>
          <div className="vs-form-row">
            <label className="vs-field"><span>Name</span><input type="text" value={form.name} maxLength={60} placeholder="For example, staging server" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="vs-field"><span>Mode</span>
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="test">Test: sample responses, test credit</option>
                <option value="live">Live: refused until live access opens</option>
              </select>
            </label>
          </div>
          <div className="vs-form-row">
            <label className="vs-field"><span>Monthly spending limit, USD (optional)</span><input type="number" min="0" step="0.01" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} /></label>
            <label className="vs-field"><span>Requests per minute (optional)</span><input type="number" min="1" max="600" value={form.rate} placeholder="60" onChange={(e) => setForm({ ...form, rate: e.target.value })} /></label>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 2 }}><legend className="vs-quiet" style={{ fontSize: 14, marginBottom: 6 }}>Permissions</legend>
            {SCOPES.map(([s, l]) => <label key={s} className="vs-check"><input type="checkbox" checked={form.scopes.includes(s)} onChange={() => toggle(s)} /><span>{l} <code className="vs-inline">{s}</code></span></label>)}
          </fieldset>
          {form.mode === 'live' && !live && <p className="vs-status">You can create a live key now so your setup is ready, but every request with it is refused until live access opens.</p>}
          <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={busy || !form.name.trim() || !form.scopes.length}>Create key</button></div>
        </form>
      ) : <p className="vs-quiet">Only owners, admins and developers can create or change keys.</p>}
    </>
  );
}

function Usage({ data, days, setDays, mode }) {
  const byKey = {};
  for (const u of data.usage) {
    const k = u.key_id || 'deleted';
    byKey[k] ||= { requests: 0, failed: 0, charged: 0, seconds: 0 };
    byKey[k].requests += Number(u.requests); byKey[k].failed += Number(u.failed); byKey[k].charged += Number(u.charged_micros); byKey[k].seconds += Number(u.audio_seconds || 0);
  }
  const name = (id) => (data.keys.find((k) => k.id === id) || {}).name || 'Deleted key';
  const total = Object.values(byKey).reduce((a, b) => ({ requests: a.requests + b.requests, failed: a.failed + b.failed, charged: a.charged + b.charged }), { requests: 0, failed: 0, charged: 0 });
  return (
    <>
      <div className="vs-pane-head"><h1>Usage</h1>
        <div className="vs-modebar" role="group" aria-label="Period" style={{ minWidth: 240 }}>{[7, 30, 90].map((d) => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>)}</div>
      </div>
      <div className="vs-facts">
        <div className="vs-fact"><b>{total.requests.toLocaleString('en-US')}</b><span>Requests</span></div>
        <div className="vs-fact"><b>{total.requests ? ((1 - total.failed / total.requests) * 100).toFixed(1) + '%' : '–'}</b><span>Finished without error</span></div>
        <div className="vs-fact"><b>{usd(total.charged)}</b><span>Charged</span></div>
        <div className="vs-fact"><b>{total.requests ? usd(total.charged / Math.max(1, total.requests - total.failed), 3) : '–'}</b><span>Average per analysis</span></div>
      </div>
      <section className="vs-card"><h2>Requests per day</h2><Bars data={daysSeries(data.usage, days)} label={`Requests per day for the last ${days} days`} /></section>
      <section className="vs-card">
        <h2>By key</h2>
        {Object.keys(byKey).length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>Key</th><th className="r">Requests</th><th className="r">Failed</th><th className="r">Audio</th><th className="r">Charged</th></tr></thead>
            <tbody>{Object.entries(byKey).map(([id, v]) => <tr key={id}><td>{name(id)}</td><td className="r vs-num">{v.requests}</td><td className="r vs-num">{v.failed}</td><td className="r vs-num">{v.seconds ? Math.round(v.seconds / 60) + ' min' : '–'}</td><td className="r vs-num">{usd(v.charged)}</td></tr>)}</tbody></table></div>
        ) : <p className="vs-empty">No {mode} requests in the last {days} days.</p>}
      </section>
    </>
  );
}

function Logs({ data, role, act, src, orgId, busy }) {
  const allowed = can(role, 'results');
  const name = (id) => (data.keys.find((k) => k.id === id) || {}).name || '–';
  return (
    <>
      <div className="vs-pane-head"><h1>Logs</h1>
        {can(role, 'settings') && <button type="button" className="vs-btn danger small" disabled={busy} onClick={() => { if (confirm('Delete every stored result in this organization? The records of charges stay. This cannot be undone.')) act(() => src.deleteAllResults(orgId), (n) => `${n || 0} stored results deleted.`); }}>Delete all stored results</button>}
      </div>
      <section className="vs-card">
        {data.logs.length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>When</th><th>Status</th><th>Key</th><th className="r">Size</th><th className="r">Charged</th><th>Result</th></tr></thead>
            <tbody>{data.logs.map((l) => (
              <tr key={l.id}>
                <td>{when(l.created_at)}<div className="vs-faint" style={{ fontSize: 12 }}><code>{String(l.id).slice(0, 8)}</code></div></td>
                <td><span className={'vs-pill ' + reqPill(l.status)}>{l.status}{l.http_status ? ' · ' + l.http_status : ''}</span>{l.error && <div className="vs-faint" style={{ fontSize: 13, maxWidth: 260 }}>{l.error}</div>}</td>
                <td>{name(l.key_id)}</td>
                <td className="r vs-num">{l.audio_bytes ? (l.audio_bytes / 1048576).toFixed(1) + ' MB' : '–'}</td>
                <td className="r vs-num">{usd(l.charged_micros)}</td>
                <td>{l.result_deleted_at ? <span className="vs-faint">Deleted</span> : l.status === 'succeeded' && allowed
                  ? <button type="button" className="vs-btn ghost small" disabled={busy} onClick={() => act(() => src.deleteResult(l.id), 'Result deleted.')}>Delete</button> : '–'}</td>
              </tr>
            ))}</tbody></table></div>
        ) : <p className="vs-empty">No requests yet. Send one with a test key from the playground or your code.</p>}
      </section>
      <p className="vs-faint" style={{ fontSize: 14 }}>The newest 50 requests. Stored results are deleted automatically after the retention period in Settings.</p>
    </>
  );
}

function Billing({ data }) {
  const paid = data.payments.filter((p) => p.status === 'paid' || p.status === 'partially_refunded').reduce((a, p) => a + p.amount_cents - p.refunded_cents, 0);
  return (
    <>
      <div className="vs-pane-head"><h1>Billing</h1><span className="vs-tag warn"><span className="vs-dot" aria-hidden="true" />Stripe test mode</span></div>
      <div className="vs-facts">
        <div className="vs-fact"><b>{cents(paid)}</b><span>Paid in, all time</span></div>
        <div className="vs-fact"><b>{data.payments.length}</b><span>Payments</span></div>
        <div className="vs-fact"><b>{data.payments.filter((p) => p.status === 'pending').length}</b><span>Waiting for payment</span></div>
        <div className="vs-fact"><b>{data.payments.filter((p) => p.refunded_cents > 0).length}</b><span>Refunded</span></div>
      </div>
      <section className="vs-card">
        <h2>Payments, receipts and invoices</h2>
        {data.payments.length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>Date</th><th>Mode</th><th className="r">Amount</th><th>Status</th><th>Documents</th></tr></thead>
            <tbody>{data.payments.map((p) => (
              <tr key={p.id}>
                <td>{day(p.created_at)}{p.kind === 'auto_topup' && <div className="vs-faint" style={{ fontSize: 13 }}>Automatic top-up</div>}</td>
                <td><span className="vs-pill">{p.mode}</span></td>
                <td className="r vs-num">{cents(p.amount_cents)}{p.refunded_cents > 0 && <div className="vs-faint" style={{ fontSize: 13 }}>−{cents(p.refunded_cents)} refunded</div>}</td>
                <td><span className={'vs-pill ' + payPill(p.status)}>{payLabel(p.status)}</span></td>
                <td>{p.receipt_url && <a href={p.receipt_url} target="_blank" rel="noopener noreferrer">Receipt</a>}{p.receipt_url && p.invoice_url && ' · '}{p.invoice_url && <a href={p.invoice_url} target="_blank" rel="noopener noreferrer">Invoice</a>}{!p.receipt_url && !p.invoice_url && <span className="vs-faint">–</span>}</td>
              </tr>
            ))}</tbody></table></div>
        ) : <p className="vs-empty">No payments yet.</p>}
      </section>
      <section className="vs-card">
        <h2>Payment methods</h2>
        <p className="vs-quiet">Cards are entered on Stripe's checkout page and never reach SONVORA. Tick "Save the card" when adding credit to keep one with Stripe for later top-ups. A page to remove a saved card is not built yet; until it is, SONVORA can remove it for you.</p>
      </section>
    </>
  );
}

function PlaygroundLink() {
  return (
    <>
      <div className="vs-pane-head"><h1>Playground</h1></div>
      <section className="vs-card">
        <p className="vs-quiet">Upload a file, see its waveform and spectrum, and send it to the API with one of your test keys.</p>
        <div><a className="vs-btn primary" href={`${BASE}/playground`}>Open the playground</a></div>
      </section>
    </>
  );
}

function Teams({ data, role, act, src, orgId, busy, email }) {
  const allowed = can(role, 'team');
  const [inv, setInv] = useState({ email: '', role: 'developer' });
  const [link, setLink] = useState('');
  return (
    <>
      <div className="vs-pane-head"><h1>Teams</h1></div>
      <section className="vs-card">
        <h2>People</h2>
        <div className="vs-scroll"><table className="vs-table"><thead><tr><th>Email</th><th>Role</th><th>Since</th><th><span className="vs-skip">Actions</span></th></tr></thead>
          <tbody>{data.team.map((m) => (
            <tr key={m.user_id}>
              <td>{m.email}{m.email === email && <span className="vs-faint"> (you)</span>}</td>
              <td>{allowed && m.role !== 'owner' ? (
                <select value={m.role} aria-label={`Role for ${m.email}`} disabled={busy} onChange={(e) => act(() => src.setRole(orgId, m.user_id, e.target.value), 'Role changed.')} style={{ minWidth: 140 }}>
                  {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>) : <span className="vs-pill">{m.role}</span>}</td>
              <td>{day(m.added_at)}</td>
              <td>{allowed && m.role !== 'owner' && <button type="button" className="vs-btn danger small" disabled={busy} onClick={() => { if (confirm(`Remove ${m.email} from this organization?`)) act(() => src.removeMember(orgId, m.user_id), 'Removed.'); }}>Remove</button>}</td>
            </tr>
          ))}</tbody></table></div>
        <p className="vs-faint" style={{ fontSize: 14 }}>Admins manage keys, people and settings. Developers manage keys and results. Billing members add credit. Viewers can look.</p>
      </section>
      {allowed && (
        <form className="vs-card vs-form" onSubmit={async (e) => {
          e.preventDefault(); setLink('');
          const token = await act(() => src.invite(orgId, inv.email.trim(), inv.role), 'Invite created. Copy the link and send it yourself.');
          if (token) { setLink(`${location.origin}${BASE}/console?invite=${encodeURIComponent(token)}`); setInv({ ...inv, email: '' }); }
        }}>
          <h2>Invite a developer</h2>
          <div className="vs-form-row">
            <label className="vs-field"><span>Their email</span><input type="email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} autoComplete="off" /></label>
            <label className="vs-field"><span>Role</span><select value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          <p className="vs-faint" style={{ fontSize: 14 }}>SONVORA does not send the email. You get a link to send; it works for 7 days, once, and only for someone signed in with that address.</p>
          <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={busy || !inv.email.trim()}>Create invite link</button></div>
          {link && <div className="vs-secret"><code>{link}</code><button type="button" className="vs-btn small" onClick={() => navigator.clipboard && navigator.clipboard.writeText(link)}>Copy</button></div>}
        </form>
      )}
      {allowed && data.invites.length > 0 && (
        <section className="vs-card">
          <h2>Open invites</h2>
          <div className="vs-scroll"><table className="vs-table"><tbody>{data.invites.map((i) => (
            <tr key={i.id}><td>{i.email}</td><td><span className="vs-pill">{i.role}</span></td><td>Expires {day(i.expires_at)}</td>
              <td><button type="button" className="vs-btn ghost small" disabled={busy} onClick={() => act(() => src.cancelInvite(i.id), 'Invite cancelled.')}>Cancel</button></td></tr>
          ))}</tbody></table></div>
        </section>
      )}
    </>
  );
}

function Settings({ data, role, act, src, orgId, busy, settings }) {
  const allowed = can(role, 'settings');
  const o = data.org;
  const [name, setName] = useState(o.name);
  const [limit, setLimit] = useState(o.monthly_limit_micros == null ? '' : String(o.monthly_limit_micros / 1e6));
  const [retention, setRetention] = useState(String(o.retention_days));
  const save = () => act(async () => {
    if (name.trim() !== o.name) await src.renameOrg(orgId, name.trim());
    await src.updateSettings(orgId, { monthly_limit_micros: limit === '' ? null : Math.round(Number(limit) * 1e6), retention_days: Number(retention),
      auto_topup: false, auto_topup_below_micros: 0, auto_topup_amount_cents: 0, auto_topup_monthly_cap_cents: 0 });
  }, 'Settings saved.');
  return (
    <>
      <div className="vs-pane-head"><h1>Settings</h1></div>
      <section className="vs-card vs-form">
        <h2>Organization</h2>
        <div className="vs-form-row">
          <label className="vs-field"><span>Name</span><input type="text" value={name} maxLength={80} disabled={!allowed} onChange={(e) => setName(e.target.value)} /></label>
        </div>
      </section>
      <section className="vs-card vs-form">
        <h2>Spending limits</h2>
        <div className="vs-form-row">
          <label className="vs-field"><span>Monthly limit for the organization, USD (empty for none)</span><input type="number" min="0" step="1" value={limit} disabled={!allowed} onChange={(e) => setLimit(e.target.value)} /></label>
        </div>
        <p className="vs-faint" style={{ fontSize: 14 }}>Requests are refused once this month's charges reach the limit. Each key can have its own limit too, under API keys.</p>
        <div style={{ display: 'grid', gap: 8 }}>
          <label className="vs-check" style={{ opacity: 0.6 }}><input type="checkbox" disabled checked={false} readOnly /><span>Top up automatically when credit runs low</span></label>
          <p className="vs-faint" style={{ fontSize: 14 }}>{settings.auto_topup_enabled ? 'Automatic top-up is available.' : 'Not available yet. When it opens it stays off unless you switch it on, and it never spends more than the monthly cap you set.'}</p>
        </div>
      </section>
      <section className="vs-card vs-form">
        <h2>Privacy</h2>
        <label className="vs-field" style={{ maxWidth: 320 }}><span>Keep stored results for</span>
          <select value={retention} disabled={!allowed} onChange={(e) => setRetention(e.target.value)}>
            {[0, 1, 7, 14, 30, 90].map((d) => <option key={d} value={d}>{d === 0 ? 'Delete within the hour' : d === 1 ? '1 day' : d + ' days'}</option>)}
          </select>
        </label>
        <p className="vs-faint" style={{ fontSize: 14 }}>After this, results are deleted; the records of charges stay for your billing history. You can delete results yourself at any time under Logs.</p>
      </section>
      <section className="vs-card">
        <h2>Security</h2>
        <ul className="vs-quiet" style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
          <li>Keys are shown once and stored only as fingerprints.</li>
          <li>Give each server its own key with only the permissions it needs, and a spending limit.</li>
          <li>Rotate a key with a grace period to replace it without downtime; revoke one you think has leaked.</li>
          <li>Your SONVORA sign-in protects this console. Change how you sign in from your SONVORA account.</li>
        </ul>
      </section>
      {allowed ? <div className="vs-actions"><button type="button" className="vs-btn primary" disabled={busy} onClick={save}>Save settings</button></div>
        : <p className="vs-quiet">Only owners and admins can change settings.</p>}
    </>
  );
}
