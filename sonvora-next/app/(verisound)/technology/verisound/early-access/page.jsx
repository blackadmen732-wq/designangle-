import Frame from '@/components/verisound/Frame';
import EarlyAccess from '@/components/verisound/EarlyAccess';
import { meta } from '@/components/verisound/meta';
import { BASE } from '@/components/verisound/lib';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('Early access', 'Request early access to the VERISOUND API.', '/early-access');

export default function Page() {
  return (
    <Frame current="early-access">
      <div className="vs-split" style={{ paddingTop: 56 }}>
        <section style={{ display: 'grid', gap: 16 }}>
          <h1 style={{ fontSize: 'clamp(34px, 5vw, 52px)', lineHeight: 1.05 }}>Request API access</h1>
          <p className="vs-quiet" style={{ fontSize: 18 }}>VERISOUND is in research and development. Leave your address and SONVORA will write when early access opens. You can build against the API with a test key now: <a href={`${BASE}/console`}>open the console</a>.</p>
          <dl className="vs-rows" style={{ marginTop: 16 }}>
            <div className="vs-row"><dt>What we keep</dt><dd>Your email, and the details you choose to give. Nothing else.</dd></div>
            <div className="vs-row"><dt>What we send</dt><dd>Only email about VERISOUND early access.</dd></div>
          </dl>
        </section>
        <EarlyAccess />
      </div>
    </Frame>
  );
}
