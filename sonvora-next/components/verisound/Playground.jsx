'use client';
import { useEffect, useRef, useState } from 'react';
import { FUNCTIONS, BASE } from './lib';
import { publicSettings, DEFAULTS } from './settings';

// Two things with one file. First, a look at the audio itself, worked out in this browser: duration,
// level, waveform and spectrogram. Nothing leaves the device for that, and it is not an authenticity
// analysis. Second, optionally, a request to the VERISOUND API with a test key, showing the response.

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const ramp = (v) => {
  v = Math.max(0, Math.min(1, v));
  const r = v < 0.6 ? 8 + v * 40 : 32 + (v - 0.6) * 555, g = v < 0.6 ? 10 + v * 95 : 67 + (v - 0.6) * 470, b = v < 0.6 ? 14 + v * 330 : 212 + (v - 0.6) * 107;
  return [Math.min(255, r), Math.min(255, g), Math.min(255, b)];
};
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Playground() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [file, setFile] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const [key, setKey] = useState('');
  const [api, setApi] = useState(null);
  const wave = useRef(null), spec = useRef(null), audio = useRef(null);
  useEffect(() => { publicSettings().then(setSettings); }, []);

  const take = async (f) => {
    setErr(''); setInfo(null); setApi(null);
    if (!f) return;
    if (f.size > settings.max_audio_bytes) { setErr(`This file is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${Math.round(settings.max_audio_bytes / 1048576)} MB.`); return; }
    setFile(f); setBusy('Reading the audio…');
    try {
      const bytes = await f.arrayBuffer();
      const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const buf = await ctx.decodeAudioData(bytes.slice(0));
      ctx.close();
      audio.current = buf;
      const ch = buf.getChannelData(0);
      let peak = 0, sum = 0;
      for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; sum += ch[i] * ch[i]; }
      const rms = Math.sqrt(sum / ch.length);
      setInfo({ name: f.name, size: f.size, sha, duration: buf.duration, rate: buf.sampleRate, channels: buf.numberOfChannels,
        peak: peak ? 20 * Math.log10(peak) : -Infinity, rms: rms ? 20 * Math.log10(rms) : -Infinity });
    } catch (e) {
      setErr('This browser could not decode the file. Try WAV, FLAC or MP3.');
      setFile(null);
    } finally { setBusy(''); }
  };

  // draw once the canvases exist
  useEffect(() => {
    const buf = audio.current;
    if (!info || !buf) return;
    const ch = buf.getChannelData(0);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = wave.current, S = spec.current;
    const w = W.clientWidth;
    // waveform
    W.width = w * dpr; W.height = 96 * dpr;
    const wc = W.getContext('2d'); wc.scale(dpr, dpr);
    wc.fillStyle = '#7aa2ff';
    const step = ch.length / w;
    for (let x = 0; x < w; x++) {
      let mn = 1, mx = -1;
      const a = Math.floor(x * step), b = Math.min(ch.length, Math.floor((x + 1) * step));
      for (let i = a; i < b; i += Math.max(1, Math.floor((b - a) / 256))) { const v = ch[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
      wc.fillRect(x, 48 - mx * 46, 1, Math.max(1, (mx - mn) * 46));
    }
    // spectrogram: 2048-point FFT, Hann window, log frequency axis up to 16 kHz, decibels
    const N = 2048, cols = Math.min(Math.floor(w), 900), rows = 160, H = 220;
    S.width = cols; S.height = rows;
    const sc = S.getContext('2d');
    const img = sc.createImageData(cols, rows);
    const hann = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
    const nyq = buf.sampleRate / 2, fMin = 40, fMax = Math.min(16000, nyq);
    const binOf = (r) => Math.round((fMin * Math.pow(fMax / fMin, r / (rows - 1))) / nyq * (N / 2));
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let c = 0; c < cols; c++) {
      const start = Math.floor((c / cols) * Math.max(0, ch.length - N));
      for (let i = 0; i < N; i++) { re[i] = (ch[start + i] || 0) * hann[i]; im[i] = 0; }
      fft(re, im);
      for (let r = 0; r < rows; r++) {
        const k = Math.min(N / 2 - 1, binOf(r)), k2 = Math.min(N / 2 - 1, binOf(r + 1));
        let m = 0;
        for (let q = k; q <= Math.max(k, k2 - 1); q++) m = Math.max(m, Math.hypot(re[q], im[q]));
        const db = 20 * Math.log10(m / (N / 4) + 1e-9); // about 0 dB for a full-scale sine
        const v = Math.max(0, (db + 90) / 90);
        const [R, G, B] = ramp(v);
        const o = ((rows - 1 - r) * cols + c) * 4;
        img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255;
      }
    }
    sc.putImageData(img, 0, 0);
    S.style.height = H + 'px';
  }, [info]);

  const send = async () => {
    setApi(null);
    const k = key.trim();
    if (!/^vs_(test|live)_/.test(k)) { setApi({ error: 'Paste a key that starts with vs_test_. Create one in the console.' }); return; }
    if (k.startsWith('vs_live_')) { setApi({ error: 'Live keys are refused while live analysis is closed. Use a test key here.' }); return; }
    setBusy('Sending to the API…');
    try {
      const r = await fetch(FUNCTIONS + '/verisound-api/v1/analyses', {
        method: 'POST', headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/octet-stream', 'Idempotency-Key': crypto.randomUUID() }, body: file,
      });
      setApi({ status: r.status, body: await r.json().catch(() => ({})) });
    } catch {
      setApi({ error: 'The API did not answer. Before launch this usually means the gateway is not installed yet.' });
    } finally { setBusy(''); }
  };

  return (
    <div style={{ display: 'grid', gap: 28 }}>
      <label className={'vs-drop' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
        <input type="file" accept="audio/*,.wav,.flac,.mp3,.m4a,.aac" onChange={(e) => take(e.target.files[0])} />
        <span style={{ fontSize: 20 }}>{file ? file.name : 'Choose an audio file'}</span>
        <span className="vs-quiet">or drop it here. Up to {Math.round(settings.max_audio_bytes / 1048576)} MB. It stays on this device.</span>
      </label>
      <p className={err ? 'vs-status bad' : 'vs-status'} role="status">{err || busy}</p>

      {info && (
        <section style={{ display: 'grid', gap: 20 }} aria-labelledby="pg-local">
          <div className="vs-pane-head"><h2 id="pg-local" className="vs-h2" style={{ fontSize: 24 }}>The file, measured in your browser</h2><span className="vs-tag">Not an authenticity analysis</span></div>
          <div className="vs-facts">
            <div className="vs-fact"><b className="vs-num">{fmtTime(info.duration)}</b><span>Duration</span></div>
            <div className="vs-fact"><b className="vs-num">{(info.rate / 1000).toFixed(1)} kHz</b><span>Sample rate after decoding</span></div>
            <div className="vs-fact"><b className="vs-num">{isFinite(info.peak) ? info.peak.toFixed(1) : '−∞'} dB</b><span>Peak, first channel</span></div>
            <div className="vs-fact"><b className="vs-num">{isFinite(info.rms) ? info.rms.toFixed(1) : '−∞'} dB</b><span>Average level (RMS)</span></div>
          </div>
          <div className="vs-view">
            <span className="vs-quiet" style={{ fontSize: 14 }}>Waveform</span>
            <canvas ref={wave} style={{ height: 96 }} aria-label="Waveform of the chosen file" role="img" />
          </div>
          <div className="vs-view">
            <span className="vs-quiet" style={{ fontSize: 14 }}>Spectrogram, 40 Hz to {Math.round(Math.min(16000, info.rate / 2) / 1000)} kHz on a logarithmic scale, brighter is louder</span>
            <canvas ref={spec} style={{ imageRendering: 'auto' }} aria-label="Spectrogram of the chosen file" role="img" />
          </div>
          <p className="vs-faint" style={{ fontSize: 13, overflowWrap: 'anywhere' }}>SHA-256 <span className="vs-num">{info.sha}</span> · {info.channels} channel{info.channels > 1 ? 's' : ''} · {(info.size / 1048576).toFixed(2)} MB</p>
        </section>
      )}

      {info && (
        <section className="vs-card" aria-labelledby="pg-api">
          <h2 id="pg-api">Send it to the API with a test key</h2>
          <p className="vs-quiet">This uploads the file to the VERISOUND gateway. A test key returns the real response format, marked as a sandbox result: the audio is not analyzed, and one test analysis is taken from your test credit. Create a key in the <a href={`${BASE}/console?tab=keys`}>console</a>.</p>
          <div className="vs-form-row">
            <label className="vs-field"><span>Test API key</span><input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="vs_test_…" autoComplete="off" spellCheck="false" /></label>
          </div>
          <div className="vs-actions"><button className="vs-btn primary" type="button" onClick={send} disabled={!!busy}>Send to the API</button></div>
          {api && (api.error
            ? <p className="vs-status bad" role="status">{api.error}</p>
            : <div className="vs-code vs-json"><div className="vs-code-tabs"><span className="vs-pill" style={{ margin: 6 }}>HTTP {api.status}</span></div><pre tabIndex={0}><code>{JSON.stringify(api.body, null, 2)}</code></pre></div>)}
        </section>
      )}
    </div>
  );
}
