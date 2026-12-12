'use client';
import { useState } from 'react';
import { FUNCTIONS } from './lib';

const KINDS = [['developer', 'Developer'], ['platform', 'Platform or app'], ['label', 'Label'], ['distributor', 'Distributor'], ['research', 'Research'], ['other', 'Something else']];

// Early-access registration. Posts to the gateway, which limits requests per address and stores the
// email only with the box ticked. Nothing is sent to anyone from here.
export default function EarlyAccess() {
  const [state, setState] = useState('idle');
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { setState('bad'); setMsg('Enter a valid email address.'); return; }
    if (!f.get('consent')) { setState('bad'); setMsg('Tick the box so SONVORA may email you about early access.'); return; }
    setState('busy'); setMsg('Sending…');
    try {
      const r = await fetch(FUNCTIONS + '/verisound-api/v1/early-access', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company: f.get('company') || null, kind: f.get('kind') || null, use_case: f.get('use_case') || null, consent: true, website: f.get('website') || '' }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((j.error && j.error.message) || 'The request did not go through.');
      setState('done'); setMsg('');
    } catch (err) {
      setState('bad');
      setMsg(/Failed to fetch|NetworkError/i.test(String(err.message)) ? 'Early access is not taking requests yet. Nothing was sent.' : err.message);
    }
  };
  if (state === 'done') {
    return (
      <div className="vs-card" role="status">
        <h2>You are on the list.</h2>
        <p className="vs-quiet">SONVORA will email you when VERISOUND opens to early access. You can ask for your address to be removed at any time.</p>
      </div>
    );
  }
  return (
    <form className="vs-form vs-card" onSubmit={submit} noValidate>
      <div className="vs-form-row">
        <label className="vs-field"><span>Work email</span><input type="email" name="email" autoComplete="email" required maxLength={200} /></label>
        <label className="vs-field"><span>Company or project (optional)</span><input type="text" name="company" autoComplete="organization" maxLength={120} /></label>
      </div>
      <label className="vs-field"><span>You are a</span>
        <select name="kind" defaultValue="developer">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      <label className="vs-field"><span>What would you use VERISOUND for? (optional)</span><textarea name="use_case" rows={4} maxLength={1000} /></label>
      <label style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="vs-check"><input type="checkbox" name="consent" /> <span>SONVORA may email me about VERISOUND early access.</span></label>
      <div className="vs-actions"><button className="vs-btn primary" type="submit" disabled={state === 'busy'}>Request API access</button></div>
      <p className={state === 'bad' ? 'vs-status bad' : 'vs-status'} role="status">{msg}</p>
    </form>
  );
}
