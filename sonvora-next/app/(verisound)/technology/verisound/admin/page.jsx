import Frame from '@/components/verisound/Frame';
import Admin from '@/components/verisound/Admin';
import { meta } from '@/components/verisound/meta';
export { viewport } from '@/components/verisound/meta';

export const metadata = { ...meta('Admin', 'VERISOUND administration for SONVORA founders.', '/admin'), robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Frame current="admin" wide>
      <Admin />
    </Frame>
  );
}
