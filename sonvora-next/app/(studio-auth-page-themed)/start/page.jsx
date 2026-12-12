import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Sign in · SONVORA",
  "description": "Sign in to your SONVORA Artist Studio. Free for independent musicians.",
  "robots": "noindex",
  "icons": {
    "icon": [
      {
        "url": "/brand/mark.svg",
        "type": "image/svg+xml"
      }
    ]
  }
};

export const viewport = { themeColor: "#080808" };

// Converted from sonvora/start.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/studio/studio.css", "/system.css", "/phone.css", "/art.css", "/studio/studio-dark.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
      </header>
      <main className="auth" aria-live="polite">
        {/* choose: the first thing anyone sees */}
        <section className="auth-step sheet-wrap" id="s-choose" aria-labelledby="h-choose">
          <div className="auth-panel sheet">
            <p className="auth-note" id="note" hidden />
            <h1 id="h-choose">
              Your music starts here.
            </h1>
            <p className="auth-lede" id="lede">
              No password. We email you a code and you're in.
            </p>
            <div className="auth-actions">
              <button className="btn btn-wide btn-provider" type="button" id="google" hidden>
                <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
                  <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
                  <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
                  <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
                  <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
                </svg>
                {" Continue with Google "}
              </button>
              <div className="auth-or" id="or" aria-hidden="true" hidden>
                <span>
                  or
                </span>
              </div>
              <form className="auth-email" id="email-form" noValidate>
                <div className="field">
                  <label htmlFor="a-email">
                    Email
                  </label>
                  {" "}
                  <input id="a-email" type="email" pattern={"[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}"} autoComplete="email" required maxLength="120" />
                </div>
                <button className="btn btn-wide" type="submit">
                  Email me a code
                </button>
              </form>
            </div>
            <p className="form-status" id="status" role="status" />
          </div>
        </section>
        {/* sent: say where it went and what to do if it does not come */}
        <section className="auth-step sheet-wrap" id="s-sent" aria-labelledby="h-sent" tabIndex="-1" hidden>
          <div className="auth-panel sheet">
            <h1 id="h-sent">
              Check your inbox.
            </h1>
            <p className="auth-lede">
              {"We sent a code to "}
              <b className="auth-email-shown" id="sent-to" />
              . Type it here, or open the link in the email on this device.
            </p>
            <form className="auth-email" id="code-form" noValidate>
              <div className="field">
                <label htmlFor="a-code">
                  Code from the email
                </label>
                {" "}
                <input id="a-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength="10" required />
              </div>
              <button className="btn btn-wide" type="submit">
                Sign in
              </button>
              <p className="form-status" id="code-status" role="status" />
            </form>
            <ul className="auth-help">
              <li>
                Nothing after a minute? Look in spam or promotions.
              </li>
              <li>
                {"Wrong address? "}
                <button className="link" type="button" id="change">
                  Use a different email
                </button>
              </li>
            </ul>
            <button className="btn btn-line" type="button" id="resend" disabled>
              Send it again
            </button>
            <p className="form-status" id="sent-status" role="status" />
          </div>
        </section>
        <p className="auth-fine">
          {"Free for independent musicians. You agree to the "}
          <a href="/terms">
            Terms
          </a>
          {", the "}
          <a href="/artist-agreement">
            Artist Agreement
          </a>
          {" and the "}
          <a href="/privacy#studio">
            Privacy Notice
          </a>
          {" in the next step. All three are drafts during early access."}
        </p>
      </main>
      <PageScripts srcs={["/vendor/supabase.js", "/config.js", "/studio/client.js", "/page/start-1.js", "/menu.js"]} />
    </>
  );
}
