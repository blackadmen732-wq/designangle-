import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Artist · SONVORA",
  "description": "An independent artist on SONVORA: listen, and use their music free with credit.",
  "openGraph": {
    "type": "website",
    "siteName": "SONVORA",
    "title": "Artist · SONVORA",
    "description": "An independent artist on SONVORA: listen, and use their music free with credit.",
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

export const viewport = { themeColor: "#080808" };

// Converted from sonvora/artist.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/music.css", "/art.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="bar-links" aria-label="Main">
          <a href="/discover">
            Discover
          </a>
          {" "}
          <a className="hide-phone" href="/cinevora">
            CINEVORA
          </a>
          {" "}
          <a className="hide-phone" href="/technology">
            Technology
          </a>
          {" "}
          <a className="hide-phone" href="/#how" data-cta-text="">
            For artists
          </a>
        </nav>
      </header>
      <main className="page" id="main" aria-busy="true">
        <div className="skeleton-page" id="loading" aria-label="Loading the artist">
          <span className="sk sk-avatar" />
          <span className="sk sk-title" />
          <span className="sk sk-line short" />
        </div>
        <section className="missing" id="missing" hidden aria-labelledby="missing-h">
          <h1 id="missing-h">
            This artist isn't here.
          </h1>
          <p className="lede">
            They may have no songs live right now, or the link is wrong.
          </p>
          <a className="btn" href="/#listen">
            Listen to other songs
          </a>
        </section>
        <article className="profile" id="artist" hidden aria-labelledby="a-h">
          {/* the artist's own photo, large, fading into the page; only when they uploaded one */}
          <div className="profile-banner" id="a-banner" aria-hidden="true" />
          <header className="profile-head" id="a-head">
            <span className="profile-pic" id="a-pic" aria-hidden="true" />
            <div className="profile-id">
              <p className="profile-kind">
                Artist
              </p>
              <h1 id="a-h" />
              <p className="profile-meta" id="a-meta" />
              <dl className="stats" id="a-stats" />
            </div>
          </header>
          <div className="profile-actions">
            <button className="btn btn-play" type="button" id="a-play">
              <span className="i-play" aria-hidden="true" />
              {" Play"}
            </button>
            {" "}
            <button className="btn btn-line btn-follow" type="button" id="a-follow" aria-pressed="false">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="10" cy="8" r="3.5" />
                <path d="M3.5 20c.7-3.5 3.3-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.3M18 13v6M15 16h6" />
              </svg>
              <span>
                Follow
              </span>
            </button>
            {" "}
            <button className="btn btn-line" type="button" id="a-share">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v6h14v-6" />
              </svg>
              {" Share"}
            </button>
            <ul className="links" id="a-links" aria-label="Elsewhere" />
          </div>
          <p className="form-status" id="a-share-status" role="status" />
          {/* the tabs stick under the bar; once the name has scrolled away, it rides along in them */}
          <nav className="profile-tabs" id="a-tabs" aria-label="On this page">
            <span className="tabs-name" id="a-tabs-name" aria-hidden="true" />
            {" "}
            <a href="#music" aria-current="true">
              Music
            </a>
            {" "}
            <a href="#a-about" id="a-tab-about" hidden>
              About
            </a>
          </nav>
          <section className="music" id="music" aria-labelledby="songs-h">
            <div className="list-head">
              <h2 id="songs-h">
                Music
              </h2>
              <div className="seg" role="group" aria-label="Order">
                <button type="button" data-sort="latest" aria-pressed="true">
                  Latest
                </button>
                {" "}
                <button type="button" data-sort="popular" aria-pressed="false">
                  Popular
                </button>
              </div>
            </div>
            <ol className="songs" id="a-songs" />
            <button className="btn btn-line" type="button" id="a-more" hidden>
              Show more
            </button>
            <p className="hint list-foot">
              Every song is free to download and use for what its artist allows, with credit. No account needed.
            </p>
          </section>
          {/* reserved, shown only once there is real data behind them: the artist's place in GLOBAL,
                      and their downloads over time. Never filled with sample numbers. */}
          <section className="reserved" id="a-global" hidden aria-label="GLOBAL" />
          <section className="reserved" id="a-chart" hidden aria-label="Downloads over time" />
          <section className="about" id="a-about" hidden aria-labelledby="about-h">
            <h2 id="about-h">
              About
            </h2>
            <p id="a-bio" />
            <p className="hint" id="a-since" />
          </section>
        </article>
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
      <PageScripts srcs={["/config.js", "/catalog.js", "/public.js", "/page/artist-1.js", "/menu.js"]} />
    </>
  );
}
