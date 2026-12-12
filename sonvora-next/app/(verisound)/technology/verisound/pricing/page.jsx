import Frame from '@/components/verisound/Frame';
import Calculator from '@/components/verisound/Calculator';
import { meta } from '@/components/verisound/meta';
import { BASE } from '@/components/verisound/lib';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('Pricing', 'Proposed, illustrative VERISOUND pricing: prepaid credit, pay per analysis. No real payments are taken yet.', '/pricing');

const TIERS = [
  ['Developer', '$0', '', ['10 trial analyses', 'Test keys and the sandbox']],
  ['Starter', '$5', 'credit', ['About 100 standard analyses', 'Every console feature']],
  ['Professional', '$25', 'credit', ['About 500 standard analyses', 'Every console feature']],
  ['Enterprise', 'Custom', '', ['Volume rates', 'Retention and data terms by agreement']],
];

export default function Page() {
  return (
    <Frame current="pricing">
      <section className="vs-page-head">
        <span className="vs-tag warn" style={{ justifySelf: 'start' }}><span className="vs-dot" aria-hidden="true" />Illustrative pricing only</span>
        <h1>Prepaid credit. Pay per analysis.</h1>
        <p>You buy credit, and each analysis draws from it. Nothing renews by itself, and you never buy the technology itself, only access to it. The figures below are proposals: no real payment is taken until VERISOUND is ready for commercial use.</p>
      </section>

      <section className="vs-section" aria-label="Proposed plans">
        <div className="vs-tiers">
          {TIERS.map(([name, price, unit, items]) => (
            <div className="vs-tier" key={name}>
              <span className="vs-tier-name">{name}</span>
              <span className="vs-tier-price">{price} {unit && <small>{unit}</small>}</span>
              <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
        </div>
        <p className="vs-faint" style={{ fontSize: 14 }}>Starter and Professional are amounts of credit, not subscriptions. The analysis counts assume the illustrative rate below.</p>
      </section>

      <section className="vs-section" aria-labelledby="calc-h">
        <h2 id="calc-h">Any amount above the minimum</h2>
        <Calculator />
      </section>

      <section className="vs-section">
        <h2>How a charge is worked out</h2>
        <dl className="vs-rows">
          <div className="vs-row"><dt>Standard analysis</dt><dd>$0.05 for a recording up to five minutes long (illustrative).</dd></div>
          <div className="vs-row"><dt>Longer recordings</dt><dd>$0.01 for each started minute after five (illustrative). Rates are set per endpoint and by audio duration.</dd></div>
          <div className="vs-row"><dt>Before it runs</dt><dd>The price of the longest allowed recording is held from your credit, so a request never runs without the money to pay for it.</dd></div>
          <div className="vs-row"><dt>After it runs</dt><dd>You pay for the measured length and the rest of the hold comes back. If an analysis fails, the whole hold comes back.</dd></div>
          <div className="vs-row"><dt>Duplicates</dt><dd>Send an Idempotency-Key with each request. Sending it again returns the first result and charges nothing more.</dd></div>
          <div className="vs-row"><dt>Limits</dt><dd>Set a monthly spending limit for your organization and for each API key. Automatic top-up is off by default, and when it opens it has a monthly cap you choose.</dd></div>
        </dl>
        <p className="vs-quiet">Questions about volume or data terms: <a href={`${BASE}/early-access`}>request early access</a> and say what you need.</p>
      </section>
    </Frame>
  );
}
