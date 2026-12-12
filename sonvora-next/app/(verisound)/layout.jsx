import Shell from '@/components/Shell';
import Styles from '@/components/Styles';
import '@/components/verisound/verisound.css';

// SONVORA's technology pages. Always dark: VERISOUND's look is near-black with white type.
export default function Layout({ children }) {
  return (
    <Shell bodyClass="vs">
      <Styles hrefs={['/fonts/fonts.css', '/tokens.css']} />
      {children}
    </Shell>
  );
}
