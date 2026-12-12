'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase, BASE, usd, cents, day, plain, notDeployed } from './lib';

// The founders' view of VERISOUND: customers, money in and out, prices and the minimum deposit. Every
// call is a vs_admin_* database function that refuses anyone who is not a founder; customers' analysis
// results are never readable here. Profit is an estimate: money received minus costs someone recorded.

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export default function Admin() {
  const [sb, setSb] = useState(null);
  const [phase, setPhase] = useState('loading'); // loading | signin | denied | offline | ready
  const [mode, setMode] = useState('test');
  const [from, setFrom] = useState(isoDay(Date.now() - 29 * 86400000));
  const [to, setTo] = useState(isoDay(Date.now()));
  const [sum, setSum] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [prices, setPrices] = useState([]);
  const [settings, setSettings] = useState(null);
  const [drift, setDrift] = useState(null);
  const [note, setNote] = useState({ text: '', bad: false });
  const [busy, setBusy] = useState(false);
  const say = (text, bad = false) => setNote({ text, bad });

  useEffect(() => {
    supabase().then(async (c) => {
      setSb(c);
      const { data } = await c.auth.getSession();
      setPhase(data.session ? 'ready' : 'signin');
    }).catch(() => setPhase('offline'));
  }, []);

  const load = useCallback(async () => {
    if (!sb) return;
    const [s, o, p, st, d] = await Promise.all([
      sb.rpc('vs_admin_summary', { p_from: from, p_to: to, p_mode: mode }),
      sb.rpc('vs_admin_orgs', {}),
      sb.from('vs_prices').select('*').order('endpoint'),
      sb.from('vs_settings').select('*').limit(1).maybeSingle(),
      sb.rpc('vs_ledger_check', {}),
    ]);
    const err = s.error || o.error || p.error || st.error || d.error;
    if (err) {
      if (notDeployed(err)) setPhase('offline');
      else if (/founders only|insufficient_privilege|42501/i.test(err.message + ' ' + err.code)) setPhase('denied');
      else say(plain(err), true);
      return;
    }
    setSum(s.data); setOrgs(o.data); setPrices(p.data); setSettings(st.data); setDrift(d.data);
  }, [sb, from, to, mode]);
  useEffect(() => { if (phase === 'ready') load(); }, [phase, load]);

  const call = async (fn, args, ok) => {
    setBusy(true); say('');
    const { error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) { say(plain(error), true); return false; }
    say(ok); await load(); return true;
  };

  if (phase === 'loading') return <div className="vs-gate"><p className="vs-quiet" role="status">Opening…</p></div>;
  if (phase === 'signin') return <div className="vs-gate"><h1>Sign in</h1><p className="vs-quiet">This page is for SONVORA's founders.</p><div className="vs-actions"><a className="vs-btn primary" href="/start?next=verisound">Sign in with SONVORA</a></div></div>;
  if (phase === 'denied') return <div className="vs-gate"><h1>Founders only</h1><p className="vs-quiet">Your account can't open the VERISOUND admin. Your own organization is in the <a href={`${BASE}/console`}>console</a>.</p></div>;
  if (phase === 'offline') return <div className="vs-gate"><h1>Not switched on yet</h1><p className="vs-quiet">The VERISOUND service has not been installed on SONVORA's servers, so there is nothing to show.</p></div>;

  const received = sum ? Number(sum.received_cents) * 10000 : 0;
  const recorded = sum ? Number(sum.recorded_costs_micros) : 0;
  const estimated = sum ? Number(sum.estimated_compute_micros) : 0;

  return (
    <div className="vs-pane" style={{ paddingTop: 40 }}>
      <div className="vs-pane-head"><h1>VERISOUND admin</h1>
        <div className="vs-modebar" role="group" aria-label="Mode" style={{ minWidth: 200 }}>
          <button type="button" aria-pressed={mode === 'test'} onClick={() => setMode('test')}>Test</button>
          <button type="button" aria-pressed={mode === 'live'} onClick={() => setMode('live')}>Live</button>
        </div>
      </div>
      {mode === 'test' && <p className="vs-banner"><strong>Test mode.</strong> Payments here are Stripe test payments; no money moved.</p>}
      {note.text && <p className={note.bad ? 'vs-status bad' : 'vs-status good'} role="status">{note.text}</p>}
      {drift && drift.length > 0 && <p className="vs-status bad" role="alert">{drift.length} balance{drift.length > 1 ? 's do' : ' does'} not match the ledger. Stop payments and look before anything else.</p>}

      <div className="vs-form-row" style={{ maxWidth: 520 }}>
        <label className="vs-field"><span>From</span><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="vs-field"><span>To</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      </div>

      {sum && (
        <div className="vs-facts">
          <div className="vs-fact"><b>{usd(received)}</b><span>Received</span></div>
          <div className="vs-fact"><b>{usd(sum.consumed_micros)}</b><span>Credit used</span></div>
          <div className="vs-fact"><b>{usd(recorded)}</b><span>Recorded costs</span></div>
          <div className="vs-fact"><b>{usd(received - recorded)}</b><span>Estimated profit</span></div>
        </div>
      )}
      {sum && (
        <section className="vs-card">
          <h2>In this period</h2>
          <div className="vs-scroll"><table className="vs-table"><tbody>
            <tr><td>Requests</td><td className="r vs-num">{sum.requests} ({sum.failed} failed)</td></tr>
            <tr><td>Compute cost from your per-request estimates</td><td className="r vs-num">{usd(estimated)}</td></tr>
            <tr><td>Credit customers still hold ({mode})</td><td className="r vs-num">{usd(sum.outstanding_credit_micros)}</td></tr>
            <tr><td>Organizations</td><td className="r vs-num">{sum.organizations}</td></tr>
            <tr><td>Early-access requests</td><td className="r vs-num">{sum.early_access}</td></tr>
          </tbody></table></div>
          <p className="vs-faint" style={{ fontSize: 14 }}>Estimated profit is money received minus the costs recorded below. It is only as complete as those records; credit customers hold is money owed back in service, not profit.</p>
        </section>
      )}

      <section className="vs-card">
        <h2>Customers</h2>
        {orgs.length ? (
          <div className="vs-scroll"><table className="vs-table"><thead><tr><th>Organization</th><th>Owner</th><th className="r">Members</th><th className="r">Requests, 30 days</th><th className="r">Paid in (live)</th><th className="r">Live credit</th><th>Status</th><th><span className="vs-skip">Actions</span></th></tr></thead>
            <tbody>{orgs.map((o) => (
              <tr key={o.id}>
                <td>{o.name}<div className="vs-faint" style={{ fontSize: 13 }}>since {day(o.created_at)}</div></td>
                <td>{o.owner_email}</td>
                <td className="r vs-num">{o.members}</td>
                <td className="r vs-num">{o.requests_30d}</td>
                <td className="r vs-num">{cents(o.paid_cents)}</td>
                <td className="r vs-num">{usd(o.live_available)}</td>
                <td><span className={'vs-pill ' + (o.status === 'active' ? 'good' : 'bad')}>{o.status}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button type="button" className={o.status === 'active' ? 'vs-btn danger small' : 'vs-btn ghost small'} disabled={busy} onClick={() => {
                    const next = o.status === 'active' ? 'suspended' : 'active';
                    const why = prompt(`${next === 'suspended' ? 'Suspend' : 'Restore'} ${o.name}. Why? (kept in the audit log)`);
                    if (why && why.trim().length >= 3) call('vs_admin_set_status', { p_org: o.id, p_status: next, p_note: why.trim() }, next === 'suspended' ? 'Suspended.' : 'Restored.');
                  }}>{o.status === 'active' ? 'Suspend' : 'Restore'}</button>{' '}
                  <button type="button" className="vs-btn ghost small" disabled={busy} onClick={() => {
                    const amt = prompt(`Adjust ${mode} credit for ${o.name}, in US dollars. Use a minus sign to take credit away.`);
                    if (amt === null || !isFinite(Number(amt)) || Number(amt) === 0) return;
                    const why = prompt('Why? (required, kept in the ledger)');
                    if (why && why.trim().length >= 3) call('vs_admin_adjust', { p_org: o.id, p_mode: mode, p_micros: Math.round(Number(amt) * 1e6), p_note: why.trim() }, 'Credit adjusted.');
                  }}>Adjust credit</button>
                </td>
              </tr>
            ))}</tbody></table></div>
        ) : <p className="vs-empty">No organizations yet.</p>}
      </section>

      <Prices prices={prices} call={call} busy={busy} />

      {settings && (
        <form className="vs-card vs-form" onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get('min')); if (v >= 1) call('vs_admin_set_min_deposit', { p_cents: Math.round(v * 100) }, 'Minimum deposit saved.'); }}>
          <h2>Minimum deposit</h2>
          <div className="vs-form-row" style={{ maxWidth: 520 }}>
            <label className="vs-field"><span>US dollars</span><input name="min" type="number" min="1" step="1" defaultValue={settings.min_deposit_cents / 100} /></label>
          </div>
          <p className="vs-faint" style={{ fontSize: 14 }}>Switches that open live analysis and live payments are not on this page on purpose. They change only in the database, after CORE is approved.</p>
          <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={busy}>Save minimum</button></div>
        </form>
      )}

      <form className="vs-card vs-form" onSubmit={async (e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        const ok = await call('vs_admin_add_cost', { p_day: f.get('day'), p_provider: String(f.get('provider')).trim(), p_micros: Math.round(Number(f.get('amount')) * 1e6), p_note: String(f.get('note') || '').trim() || null }, 'Cost recorded.');
        if (ok) e.currentTarget.reset();
      }}>
        <h2>Record a cost</h2>
        <div className="vs-form-row">
          <label className="vs-field"><span>Day</span><input name="day" type="date" required defaultValue={isoDay(Date.now())} /></label>
          <label className="vs-field"><span>Provider</span><input name="provider" type="text" required maxLength={60} placeholder="For example, RunPod" /></label>
          <label className="vs-field"><span>Amount, USD</span><input name="amount" type="number" min="0.01" step="0.01" required /></label>
        </div>
        <label className="vs-field"><span>Note (optional)</span><input name="note" type="text" maxLength={200} /></label>
        <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={busy}>Record cost</button></div>
      </form>
    </div>
  );
}

function Prices({ prices, call, busy }) {
  return (
    <section className="vs-card">
      <h2>Prices</h2>
      <p className="vs-faint" style={{ fontSize: 14 }}>Proposed prices. A change applies to requests made after it; holds already placed keep their price.</p>
      {prices.map((p) => (
        <form key={p.endpoint} className="vs-form" style={{ borderTop: '1px solid var(--vs-line, #232731)', paddingTop: 16 }} onSubmit={(e) => {
          e.preventDefault(); const f = new FormData(e.currentTarget);
          call('vs_admin_set_price', { p_endpoint: p.endpoint, p_label: String(f.get('label')).trim(), p_base: Math.round(Number(f.get('base')) * 1e6), p_included: Number(f.get('included')),
            p_per_minute: Math.round(Number(f.get('per')) * 1e6), p_est_cost: Math.round(Number(f.get('cost')) * 1e6), p_active: f.get('active') === 'on' }, 'Price saved.');
        }}>
          <code className="vs-inline">{p.endpoint}</code>
          <div className="vs-form-row">
            <label className="vs-field"><span>Label</span><input name="label" type="text" defaultValue={p.label} maxLength={80} /></label>
            <label className="vs-field"><span>Base price, USD</span><input name="base" type="number" min="0" step="0.001" defaultValue={p.base_micros / 1e6} /></label>
            <label className="vs-field"><span>Seconds included</span><input name="included" type="number" min="0" step="1" defaultValue={p.included_seconds} /></label>
          </div>
          <div className="vs-form-row">
            <label className="vs-field"><span>Each extra started minute, USD</span><input name="per" type="number" min="0" step="0.001" defaultValue={p.per_minute_micros / 1e6} /></label>
            <label className="vs-field"><span>Your compute cost estimate per request, USD</span><input name="cost" type="number" min="0" step="0.0001" defaultValue={p.est_cost_micros / 1e6} /></label>
          </div>
          <label className="vs-check"><input name="active" type="checkbox" defaultChecked={p.active} /><span>Offered</span></label>
          <div className="vs-actions"><button className="vs-btn ghost small" type="submit" disabled={busy}>Save price</button></div>
        </form>
      ))}
    </section>
  );
}
