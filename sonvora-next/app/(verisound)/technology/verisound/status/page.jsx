import Frame from '@/components/verisound/Frame';
import Status from '@/components/verisound/Status';
import { meta } from '@/components/verisound/meta';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('System status', 'What is running in VERISOUND and what is switched off, read live.', '/status');

export default function Page() {
  return (
    <Frame current="status">
      <section className="vs-page-head">
        <h1>System status</h1>
        <p>Read live from the VERISOUND gateway each time you open this page. Some parts are switched off on purpose while VERISOUND is in research and development.</p>
      </section>
      <section className="vs-section"><Status /></section>
    </Frame>
  );
}
