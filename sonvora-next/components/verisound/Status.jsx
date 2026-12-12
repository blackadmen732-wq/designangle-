'use client';
import { useEffect, useState } from 'react';
import { FUNCTIONS } from './lib';

// Asks the gateway what is running. If the gateway itself cannot be reached, says so rather than
// guessing: before launch that usually means it has not been installed yet.
export default function Status() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(false);
  const [at, setAt] = useState(null);
  const load = () => {
    setErr(false); setS(null);
    fetch(FUNCTIONS + '/verisound-api/v1/status').then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => { setS(j); setAt(new Date()); }).catch(() => { setErr(true); setAt(new Date()); });
  };
  useEffect(load, []);
  const row = (name, help, state, label) => (
    <div className="vs-sys-row" key={name}>
      <div><div>{name}</div><div className="vs-quiet" style={{ fontSize: 14 }}>{help}</div></div>
      <span className={'vs-state ' + state}><span className="vs-dot" aria-hidden="true" />{label}</span>
    </div>
  );
  const wait = !s && !err;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="vs-sys" aria-live="polite" aria-busy={wait}>
        {row('API gateway', 'Accepts requests, checks keys and holds credit.', wait ? 'wait' : err ? 'down' : 'ok', wait ? 'Checking' : err ? 'Not reachable' : 'Operational')}
        {row('Test-mode sandbox', 'Test keys get the response format without analysis.', wait ? 'wait' : err ? 'down' : s.sandbox === 'open' ? 'ok' : 'off', wait ? 'Checking' : err ? 'Not reachable' : s.sandbox === 'open' ? 'Open' : 'Closed')}
        {row('Analysis engine', 'The VERISOUND engine that analyzes live requests.', wait ? 'wait' : err ? 'down' : s.engine === 'reachable' ? 'ok' : s.engine === 'unreachable' ? 'down' : 'off', wait ? 'Checking' : err ? 'Unknown' : s.engine === 'reachable' ? 'Reachable' : s.engine === 'unreachable' ? 'Not reachable' : 'Not connected')}
        {row('Live analysis', 'Live keys and paid analysis. Closed until CORE is trained, independently evaluated and approved.', wait ? 'wait' : err ? 'off' : s.live_analysis === 'open' ? 'ok' : 'off', wait ? 'Checking' : err ? 'Closed' : s.live_analysis === 'open' ? 'Open' : 'Closed')}
        {row('Payments', 'Credit purchases through Stripe.', wait ? 'wait' : err ? 'off' : s.payments === 'live' ? 'ok' : 'off', wait ? 'Checking' : err ? 'Test mode' : s.payments === 'live' ? 'Live' : 'Test mode')}
      </div>
      {err && <p className="vs-banner"><strong>The gateway did not answer.</strong> Before launch this usually means it has not been installed yet. Nothing is being charged.</p>}
      <p className="vs-faint" style={{ fontSize: 14 }}>
        {at ? `Checked ${at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}. ` : ''}
        <button type="button" className="vs-link" onClick={load}>Check again</button>
      </p>
    </div>
  );
}
