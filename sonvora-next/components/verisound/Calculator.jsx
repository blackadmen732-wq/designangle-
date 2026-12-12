'use client';
import { useEffect, useState } from 'react';
import { publicSettings, DEFAULTS } from './settings';
import { BASE, ILLUSTRATIVE_RATE_CENTS } from './lib';

const PRESETS = [10, 20, 50, 100];

// Custom deposit calculator. The rate is illustrative ($0.05 per standard analysis); the minimum comes
// from the platform settings, so the founders can change it without a code change.
export default function Calculator() {
  const [s, setS] = useState(DEFAULTS);
  const [amount, setAmount] = useState('20');
  useEffect(() => { publicSettings().then(setS); }, []);
  const min = s.min_deposit_cents / 100, max = s.max_deposit_cents / 100;
  const n = Number(amount);
  const valid = amount !== '' && isFinite(n) && n >= min && n <= max;
  const analyses = valid ? Math.floor((Math.round(n * 100)) / ILLUSTRATIVE_RATE_CENTS) : 0;
  return (
    <div className="vs-calc">
      <div className="vs-form">
        <label className="vs-field">
          <span>Deposit amount in US dollars</span>
          <input type="number" inputMode="decimal" min={min} max={max} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-describedby="calc-help" />
        </label>
        <div className="vs-chips" role="group" aria-label="Common amounts">
          {PRESETS.map((p) => (
            <button key={p} type="button" className="vs-chip" aria-pressed={Number(amount) === p} onClick={() => setAmount(String(p))}>${p}</button>
          ))}
        </div>
        <p id="calc-help" className={valid || amount === '' ? 'vs-status' : 'vs-status bad'}>
          {amount !== '' && !valid ? `Enter an amount from $${min} to $${max.toLocaleString('en-US')}.` : `Minimum deposit $${min}${s.live ? '' : ' (proposed)'}. Credit does not expire while your account is open.`}
        </p>
      </div>
      <div className="vs-calc-out" aria-live="polite">
        <span className="vs-quiet">About</span>
        <span className="vs-calc-big vs-num">{analyses.toLocaleString('en-US')}</span>
        <span className="vs-quiet">standard analyses at an illustrative ${(ILLUSTRATIVE_RATE_CENTS / 100).toFixed(2)} each.</span>
        <p className="vs-faint" style={{ fontSize: 14, marginTop: 8 }}>Final rates will depend on audio duration and operating costs.</p>
        <div style={{ marginTop: 16 }}><a className="vs-btn primary" href={`${BASE}/console?tab=credits${valid ? '&amount=' + Math.round(n) : ''}`}>Add credit in the console</a></div>
      </div>
    </div>
  );
}
