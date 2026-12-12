import Frame from '@/components/verisound/Frame';
import Signal from '@/components/verisound/Signal';
import { meta } from '@/components/verisound/meta';
import { BASE } from '@/components/verisound/lib';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('', 'VERISOUND: audio authenticity intelligence for platforms, creators and developers. A SONVORA technology, in research and development.');

const CAPS = [
  ['Audio analysis', 'Inspect acoustic signals', 'Decode a recording and look at what is in it: its spectrum over time, windows the engine can read, and the measurements each detector reports.'],
  ['Provenance', 'Examine origin evidence', 'Gather the evidence about where a recording came from and show it as evidence, never as a verdict. Every result stays marked unverified.'],
  ['Developer API', 'Integrate into your platform', 'Send audio from your own product, get a structured report back, and pay per analysis from prepaid credit.'],
];

export default function Page() {
  return (
    <Frame current="overview" wide>
      <section className="vs-hero" aria-labelledby="vs-title">
        <p className="vs-kicker">SONVORA TECHNOLOGY <b>/</b> 01</p>
        <h1 id="vs-title" className="vs-word" aria-label="VERISOUND">VERISOUND</h1>
        <div style={{ display: 'grid', gap: 16 }}>
          <p className="vs-lede">Understand the origin of sound.</p>
          <p className="vs-sub-lede">Audio authenticity intelligence for platforms, creators and developers.</p>
        </div>
        <div className="vs-actions">
          <a className="vs-btn primary" href={`${BASE}/early-access`}>Request API access</a>
          <a className="vs-btn ghost" href={`${BASE}/docs`}>Documentation</a>
        </div>
        <div className="vs-signal-wrap">
          <Signal height={300} />
          <p className="vs-caption">Illustration drawn from a synthetic signal. Not a recording and not an analysis.</p>
        </div>
      </section>

      <section className="vs-caps" aria-label="What VERISOUND does">
        {CAPS.map(([name, line, body], i) => (
          <div className="vs-cap" key={name}>
            <span className="vs-cap-n">0{i + 1}</span>
            <h3>{name}</h3>
            <p style={{ color: 'var(--ink)' }}>{line}</p>
            <p>{body}</p>
          </div>
        ))}
      </section>

      <p className="vs-rd" style={{ marginTop: 28 }}><span className="vs-dot" aria-hidden="true" />Currently in research and development · Early access</p>

      <section className="vs-section">
        <h2>Where it stands</h2>
        <dl className="vs-rows">
          <div className="vs-row"><dt>CORE, the neural engine</dt><dd>Designed and built, not yet trained. There is no accuracy figure, and none is shown anywhere on these pages. <a href={`${BASE}/research`}>Read the research status</a>.</dd></div>
          <div className="vs-row"><dt>Results</dt><dd>Every report is marked unverified. VERISOUND reports evidence; it does not decide whether a person made a song.</dd></div>
          <div className="vs-row"><dt>API</dt><dd>Built and testable with test keys, which return a sample shape and touch no engine. Live analysis stays closed until CORE is trained, independently evaluated and approved.</dd></div>
          <div className="vs-row"><dt>Payments</dt><dd>Stripe in test mode. Prices are proposed and illustrative. No real money is taken.</dd></div>
        </dl>
      </section>

      <section className="vs-section">
        <h2>Build with it</h2>
        <div className="vs-rows">
          {[
            ['Playground', 'Upload a file and see its waveform and spectrum, worked out in your browser.', '/playground'],
            ['Pricing', 'Prepaid credit, proposed rates and a calculator.', '/pricing'],
            ['Documentation', 'Requests, responses and errors, in Python, JavaScript and cURL.', '/docs'],
            ['System status', 'What is running and what is switched off, read live.', '/status'],
            ['Console', 'Organizations, credit, API keys, usage, billing and teams.', '/console'],
          ].map(([name, text, path]) => (
            <a key={name} className="vs-row" href={BASE + path} style={{ textDecoration: 'none' }}>
              <span style={{ color: 'var(--ink)' }}>{name}</span>
              <span className="vs-quiet">{text}</span>
            </a>
          ))}
        </div>
      </section>
    </Frame>
  );
}
