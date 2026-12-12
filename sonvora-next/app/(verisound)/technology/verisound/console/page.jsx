import Frame from '@/components/verisound/Frame';
import Console from '@/components/verisound/Console';
import { meta } from '@/components/verisound/meta';
export { viewport } from '@/components/verisound/meta';

export const metadata = { ...meta('Console', 'Keys, credit, usage, logs, billing and team for VERISOUND developers.', '/console'), robots: { index: false } };

export default function Page() {
  return (
    <Frame current="console" wide>
      <Console />
    </Frame>
  );
}
