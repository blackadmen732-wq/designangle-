import Frame from '@/components/verisound/Frame';
import Playground from '@/components/verisound/Playground';
import { meta } from '@/components/verisound/meta';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('Playground', 'Upload audio, see its waveform and spectrum, and try the VERISOUND API with a test key.', '/playground');

export default function Page() {
  return (
    <Frame current="playground">
      <section className="vs-page-head">
        <h1>Playground</h1>
        <p>Look at a recording's waveform and spectrum, then try the API with a test key. Live analysis is not open yet, so no file here gets an authenticity finding.</p>
      </section>
      <section className="vs-section"><Playground /></section>
    </Frame>
  );
}
