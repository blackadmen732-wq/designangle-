import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Make a song with us · SONVORA",
  "description": "Send SONVORA a song you want to make something of. Private, and you keep every right in your music.",
  "icons": {
    "icon": [
      {
        "url": "/brand/mark.svg",
        "type": "image/svg+xml"
      }
    ]
  }
};

export const viewport = { themeColor: "#f5f5f5" };

// Converted from sonvora/collaborate.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/studio/studio.css", "/system.css", "/phone.css", "/art.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
      </header>
      <main className="auth">
        <section className="sheet-wrap" aria-labelledby="h-col">
          <div className="auth-panel sheet">
            <p className="eyebrow-s">
              SESSIONS
            </p>
            <h1 id="h-col">
              Make your next song with us.
            </h1>
            <p className="auth-lede">
              Send a demo. We shape it together. You release it.
            </p>
            <ol className="col-how" aria-label="How it works">
              <li>
                <b>
                  1
                </b>
                Send
              </li>
              <li>
                <b>
                  2
                </b>
                Shape it together
              </li>
              <li>
                <b>
                  3
                </b>
                Release
              </li>
            </ol>
            <div className="auth-actions">
              <a className="btn btn-wide" id="go" href="/start?next=collaborate">
                <svg hidden viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
                  <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
                  <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
                  <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
                  <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
                </svg>
                {" "}
                <span id="go-label">
                  Send a song
                </span>
              </a>
              {" "}
              <a className="link col-email" id="go-email" href="/start?next=collaborate" hidden>
                Or use your email
              </a>
            </div>
            <p className="form-status" id="status" role="status" />
          </div>
        </section>
        <p className="auth-fine">
          {"Free and private. You keep every right in your music. Read the "}
          <a href="/artist-agreement#collaborations">
            collaboration terms
          </a>
          {" and the "}
          <a href="/privacy#collaborations">
            privacy notice
          </a>
          . Both are drafts during early access.
        </p>
      </main>
      <PageScripts srcs={["/vendor/supabase.js", "/config.js", "/studio/client.js", "/page/collaborate-1.js"]} />
    </>
  );
}
