import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "CINEVORA · SONVORA",
  "description": "CINEVORA, the creative production workspace from SONVORA. Make it exist: from the first idea to the final frame, with your sound.",
  "openGraph": {
    "type": "website",
    "siteName": "SONVORA",
    "url": "https://sonvoramusic.com/cinevora.html",
    "title": "CINEVORA · SONVORA",
    "description": "CINEVORA, the creative production workspace from SONVORA. Make it exist: from the first idea to the final frame, with your sound.",
    "images": [
      {
        "url": "https://sonvoramusic.com/brand/og.png",
        "width": 1200,
        "height": 630
      }
    ]
  },
  "twitter": {
    "card": "summary_large_image"
  },
  "icons": {
    "icon": [
      {
        "url": "/brand/mark.svg",
        "type": "image/svg+xml"
      }
    ]
  }
};

export const viewport = { themeColor: "#000000" };

// Converted from sonvora/cinevora.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/music.css", "/cinevora.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="bar-links" aria-label="Main">
          <a className="hide-phone" href="/discover">
            Discover
          </a>
          {" "}
          <a className="hide-phone" href="/cinevora" aria-current="page">
            CINEVORA
          </a>
          {" "}
          <a className="hide-phone" href="/technology">
            Technology
          </a>
          {" "}
          <a className="hide-phone" href="/#travel">
            For artists
          </a>
        </nav>
      </header>
      <main id="main">
        {/* one promise, one action */}
        <section className="cv-hero" aria-labelledby="cv-h">
          <img className="cv-mark" src="/brand/cinevora-wordmark.svg" alt="CINEVORA" width="1785" height="246" />
          <p className="cv-kicker">
            The creative production workspace
          </p>
          <h1 className="cv-h" id="cv-h">
            Make it exist.
          </h1>
          <p className="cv-lede">
            From the first idea to the final frame.
          </p>
          {/* real footage made in CINEVORA only (config.js cinevora.reel); hidden until there is some */}
          <figure className="cv-reel" id="cv-reel" hidden>
            <video id="cv-reel-v" playsInline muted loop preload="metadata" aria-label="Made in CINEVORA" />
            <figcaption className="cv-reel-cap" id="cv-reel-cap">
              Made in CINEVORA
            </figcaption>
          </figure>
          <a className="btn btn-wide cv-go" id="cv-go" href="#early">
            Get early access
          </a>
          <p className="cv-state" id="cv-state">
            CINEVORA is not open yet. It is an early, working prototype.
          </p>
        </section>
        {/* the song someone came with, so they never have to find it twice */}
        <section className="cv-carry" id="cv-carry" hidden aria-labelledby="cv-carry-h">
          <div className="cv-carry-art" id="cv-carry-art" />
          <div className="cv-carry-main">
            <p className="cv-carry-k" id="cv-carry-h">
              Your sound comes with you
            </p>
            <p className="cv-carry-t">
              <b id="cv-carry-title" />
              {" "}
              <span id="cv-carry-artist" />
            </p>
            <p className="cv-carry-part" id="cv-carry-part" hidden>
              {"Your part "}
              <b id="cv-carry-times" />
            </p>
            <p className="cv-carry-note" id="cv-carry-note">
              We keep this song with your sign-up, so you can start your first project with it.
            </p>
          </div>
        </section>
        <section className="cv-band" aria-labelledby="cv-one-h">
          <h2 className="cv-h2" id="cv-one-h">
            One creative workspace.
          </h2>
          <ul className="cv-grid">
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3z" />
                <path d="M4 7.5 12 12l8-4.5M12 12v9" />
              </svg>
              <h3>
                Scene creation
              </h3>
              <p>
                Describe a scene, or build one from a few settings: who is in it, where, and what happens.
              </p>
            </li>
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
                <circle cx="12" cy="13.5" r="3.5" />
              </svg>
              <h3>
                Cinematography
              </h3>
              <p>
                A camera that follows its subject and keeps the shot framed.
              </p>
            </li>
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3.5" />
                <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
              </svg>
              <h3>
                Lighting
              </h3>
              <p>
                Sets, materials and lights, built for the scene.
              </p>
            </li>
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />
              </svg>
              <h3>
                Sound design
              </h3>
              <p>
                Every sound placed on its moment, and checked on the finished file: no more than 5 ms early or 15 ms late.
              </p>
            </li>
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="2" />
                <path d="M8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4" />
              </svg>
              <h3>
                Animation
              </h3>
              <p>
                Bodies that walk and move, with their own checks on how they move.
              </p>
            </li>
            <li>
              <svg className="cv-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="12" rx="2" />
                <path d="M9 20h6M12 17v3" />
              </svg>
              <h3>
                Rendering
              </h3>
              <p>
                One production from scene to MP4, then watched back and checked before it counts as done.
              </p>
            </li>
          </ul>
          <p className="cv-fine">
            Each of these is built and tested in CINEVORA's engine today. They are not yet open to the public as one product.
          </p>
        </section>
        <section className="cv-band" aria-labelledby="cv-sound-h">
          <h2 className="cv-h2" id="cv-sound-h">
            Your sound. Your vision.
          </h2>
          <p className="cv-sub">
            Connected with SONVORA.
          </p>
          <ol className="cv-steps">
            <li>
              <b>
                Find your sound
              </b>
              <span>
                Search SONVORA for the right song. Free, with the credit written for you.
              </span>
            </li>
            <li>
              <b>
                Choose your moment
              </b>
              <span>
                Slide the song under the window and keep the part you want.
              </span>
            </li>
            <li>
              <b>
                Create with it
              </b>
              <span>
                The song, your part and its credit come with you into CINEVORA.
              </span>
            </li>
          </ol>
          <a className="link" href="/discover">
            Find a song on SONVORA
          </a>
        </section>
        {/* the destination of the one action: early access before launch, the door after */}
        <section className="cv-early" id="early" aria-labelledby="cv-early-h" tabIndex="-1">
          <h2 className="cv-h2" id="cv-early-h">
            Be first in.
          </h2>
          <p className="cv-sub" id="cv-early-sub">
            One email when CINEVORA opens. Nothing else.
          </p>
          <form className="cv-form" id="cv-form" noValidate hidden>
            <label className="cv-field">
              <span className="sr">
                Your email address
              </span>
              {" "}
              <input type="email" pattern={"[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}"} name="email" autoComplete="email" inputMode="email" placeholder="Your email address" required />
            </label>
            <div className="trap" aria-hidden="true">
              <label>
                {"Website "}
                <input name="website" tabIndex="-1" autoComplete="off" />
              </label>
            </div>
            <label className="check">
              <input type="checkbox" name="consent" required />
              <span>
                {"Email me about CINEVORA. Nothing else, and I can leave any time. "}
                <a href="/privacy">
                  Privacy
                </a>
              </span>
            </label>
            {" "}
            <button className="btn btn-wide" type="submit">
              Get early access
            </button>
            <p className="form-status" role="status" id="cv-status" />
          </form>
          <p className="cv-closed" id="cv-closed">
            Early access opens here soon.
          </p>
        </section>
      </main>
      <footer className="foot">
        <div className="foot-in">
          <a className="foot-brand" href="/">
            <img src="/brand/mark.svg" alt="" width="22" height="19" />
            {" SONVORA"}
          </a>
          <p className="foot-line">
            Made to be heard.
          </p>
          <nav className="foot-nav" aria-label="Site">
            <a href="/cinevora">
              CINEVORA
            </a>
            <a href="/technology">
              Technology
            </a>
            <a href="/legal">
              Terms and policies
            </a>
            <a href="/privacy">
              Privacy
            </a>
          </nav>
          <span className="maker">
            <img src="/brand/stamp.webp" alt="" width="20" height="28" />
            {" Made by SONVORA"}
          </span>
        </div>
      </footer>
      <PageScripts srcs={["/config.js", "/catalog.js", "/rights.js", "/cinevora.js", "/page/cinevora-1.js", "/menu.js"]} />
    </>
  );
}
