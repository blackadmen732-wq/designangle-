import Frame from '@/components/verisound/Frame';
import { meta } from '@/components/verisound/meta';
export { viewport } from '@/components/verisound/meta';

export const metadata = { ...meta('', 'The technology SONVORA builds for music: VERISOUND, audio authenticity intelligence, in research and development.'), title: 'Technology · SONVORA' };

// SONVORA's technology, numbered. One so far.
export default function Page() {
  return (
    <Frame current="technology">
      <section className="vs-page-head">
        <p className="vs-kicker">SONVORA TECHNOLOGY</p>
        <h1>What SONVORA builds under the music.</h1>
        <p>SONVORA is the platform. The technology below is built inside it and offered to other platforms, creators and developers when it is ready.</p>
      </section>
      <div className="vs-rows" style={{ marginTop: 40 }}>
        <a className="vs-row" href="/technology/verisound" style={{ textDecoration: 'none' }}>
          <span className="vs-num">01</span>
          <span style={{ display: 'grid', gap: 6 }}>
            <span style={{ font: '500 28px/1.1 var(--sans)', letterSpacing: '0.24em' }}>VERISOUND</span>
            <span className="vs-quiet">Audio authenticity intelligence. Currently in research and development, with early access.</span>
          </span>
        </a>
      </div>
    </Frame>
  );
}
