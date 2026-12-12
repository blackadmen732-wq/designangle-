import { BASE } from './lib';

const SECTIONS = [
  ['overview', 'Overview', ''],
  ['playground', 'Playground', '/playground'],
  ['pricing', 'Pricing', '/pricing'],
  ['docs', 'Documentation', '/docs'],
  ['research', 'Research', '/research'],
  ['status', 'Status', '/status'],
];

// The page around every VERISOUND screen: SONVORA's own header (VERISOUND is a SONVORA technology, not a
// separate site), the VERISOUND section links, and a footer that repeats where the work stands.
export default function Frame({ current, children, wide = false }) {
  return (
    <>
      <a className="vs-skip" href="#main">Skip to content</a>
      <header className="vs-bar">
        <a className="vs-brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="132" height="22" />
        </a>
        <nav className="vs-site" aria-label="SONVORA">
          <a href="/discover">Discover</a>
          <a href="/cinevora">CINEVORA</a>
          <a href="/technology" aria-current={current === 'technology' ? 'page' : 'true'}>Technology</a>
        </nav>
        <a className="vs-console-link" href={`${BASE}/console`}>Console</a>
      </header>
      {current !== 'technology' && (
        <nav className="vs-sub" aria-label="VERISOUND">
          <a className="vs-sub-name" href={BASE}>VERISOUND</a>
          <div className="vs-sub-links">
            {SECTIONS.map(([id, label, path]) => (
              <a key={id} href={BASE + path} aria-current={current === id ? 'page' : undefined}>{label}</a>
            ))}
          </div>
        </nav>
      )}
      <main id="main" className={wide ? 'vs-main vs-wide' : 'vs-main'}>{children}</main>
      <footer className="vs-foot">
        <div>
          <p className="vs-foot-line">SONVORA is the platform. VERISOUND is the technology. CORE is the neural engine.</p>
          <p className="vs-quiet">VERISOUND is in research and development. Paid analysis and public API access are switched off until CORE is trained, independently evaluated and approved. Payments run in Stripe test mode.</p>
        </div>
        <nav aria-label="VERISOUND pages">
          <a href={`${BASE}/early-access`}>Early access</a>
          <a href={`${BASE}/research`}>Research</a>
          <a href={`${BASE}/status`}>System status</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </nav>
      </footer>
    </>
  );
}
