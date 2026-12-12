import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Song · SONVORA",
  "description": "Listen, then download free for the uses the artist allows, with the credit written for you.",
  "openGraph": {
    "type": "website",
    "siteName": "SONVORA",
    "title": "Song · SONVORA",
    "description": "Listen, then download free for the uses the artist allows, with the credit written for you.",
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

// Converted from sonvora/track.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/music.css", "/cinevora.css", "/art.css"]} />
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
          <a className="hide-phone" href="/#how">
            For artists
          </a>
        </nav>
      </header>
      <main className="page" id="main" aria-busy="true">
        <div className="skeleton-page" id="loading" aria-label="Loading the song">
          <span className="sk sk-cover" />
          <span className="sk sk-line" />
          <span className="sk sk-line short" />
        </div>
        <section className="missing" id="missing" hidden aria-labelledby="missing-h">
          <h1 id="missing-h">
            This song isn't here.
          </h1>
          <p className="lede">
            It may have been taken down by its artist, or the link is wrong.
          </p>
          <a className="btn" href="/#listen">
            Listen to other songs
          </a>
        </section>
        <article className="song" id="song" hidden aria-labelledby="t-h">
          <div className="song-hero">
            <div className="song-cover" id="t-cover">
              <button className="play-big" type="button" id="t-play">
                <span className="i-play" aria-hidden="true" />
                <span className="sr">
                  Play
                </span>
              </button>
            </div>
            <div className="song-head">
              <p className="eyebrow">
                {"Song · "}
                <span id="t-id" />
              </p>
              <h1 id="t-h" />
              <p className="song-artist">
                {"by "}
                <a id="t-artist" />
              </p>
              <div className="t-wave" id="t-wave" hidden>
                <p className="wave-cap">
                  Click anywhere on the waveform to play from there
                </p>
              </div>
              <dl className="song-facts" id="t-facts" />
              {/* the main thing a creator came for, on the first screen: it leads to the download box */}
              <div className="song-act">
                <a className="btn" href="#get" id="t-get-top">
                  Download free
                </a>
                {" "}
                <a className="link link-arrow" href="#hl" id="t-moment-top" hidden>
                  Pick the part for your video
                </a>
              </div>
              <div className="song-proof">
                <span className="seal" aria-hidden="true">
                  Heard by a person
                </span>
                <p id="t-proof" />
              </div>
            </div>
          </div>
          {/* HIGHLIGHTS: find the moment. The window stays still; the song slides under it, as on Instagram */}
          <section className="hl" id="hl" hidden aria-labelledby="hl-h">
            <div className="hl-top">
              <div>
                <h2 id="hl-h">
                  Find your moment
                </h2>
                <p className="hl-sub">
                  Slide the song under the window to choose the part you want for your video.
                </p>
              </div>
              <div className="hl-lens" id="hl-lens" role="group" aria-label="Length of the part" />
            </div>
            <div className="hl-map" id="hl-map">
              <span className="hl-map-sel" id="hl-map-sel" />
            </div>
            <div className="hl-strip" id="hl-strip" role="slider" tabIndex="0" aria-label="Where the part starts">
              <canvas className="hl-dim" id="hl-dim" aria-hidden="true" />
              <div className="hl-frame" id="hl-frame" aria-hidden="true">
                <canvas id="hl-lit" />
                <span className="hl-head" id="hl-head" />
              </div>
            </div>
            <p className="hl-time">
              <b id="hl-from">
                0:00
              </b>
              {" – "}
              <b id="hl-to">
                0:30
              </b>
              {" "}
              <span id="hl-len">
                30 s
              </span>
            </p>
            <div className="hl-moments" id="hl-moments" role="group" aria-labelledby="hl-moments-h" hidden>
              <p className="hl-moments-h" id="hl-moments-h">
                Suggested moments
              </p>
              <div className="hl-moments-list" id="hl-moments-list" />
              <p className="hl-moments-note" id="hl-moments-note" />
            </div>
            <div className="hl-actions">
              <button className="btn btn-play" type="button" id="hl-play">
                <span className="i-play" aria-hidden="true" />
                {" "}
                <span id="hl-play-t">
                  Preview this part
                </span>
              </button>
              {" "}
              <button className="btn btn-line" type="button" id="hl-copy">
                Copy the times
              </button>
              {" "}
              <button className="btn btn-line" type="button" id="hl-share">
                Share this part
              </button>
            </div>
            <div id="hl-cine" />
            <p className="hl-note">
              Download the full song below; these times are where to cut it in your editor.
            </p>
          </section>
          <section className="get sheet-wrap" id="get" aria-labelledby="get-h">
            <div className="sheet pad get-in">
              <div className="get-ask" id="get-ask">
                <h2 id="get-h">
                  Usage permissions
                </h2>
                <p className="hint">
                  Set by the artist for this recording. Read them before you download.
                </p>
                <ul className="rights" id="t-rights" aria-label="What the artist allows" />
                <div className="rights-never">
                  <p className="rights-h">
                    Never allowed through SONVORA
                  </p>
                  <ul className="rights-never-list" id="t-never" />
                </div>
                <p className="rights-own">
                  <b>
                    Credit required.
                  </b>
                  {" Credit "}
                  <span id="t-credit-who" />
                  {" and SONVORA wherever you publish. The artist keeps ownership."}
                </p>
                <form className="form" id="get-form" noValidate>
                  <p className="hint" id="t-uses">
                    Free. No account. Your licence covers every use marked Allowed above.
                  </p>
                  <p className="not-allowed" id="t-none" hidden>
                    The artist has not allowed any use yet, so it cannot be downloaded.
                  </p>
                  <label className="check">
                    <input type="checkbox" name="credit" required />
                    <span>
                      {"I'll credit "}
                      <b id="t-credit-name" />
                      {" and SONVORA wherever I publish it."}
                    </span>
                  </label>
                  {" "}
                  <button className="btn btn-wide" type="submit" id="get-btn">
                    Download free
                  </button>
                  <p className="form-status" role="status" id="get-status" />
                  <p className="hint">
                    {"Each download is counted for the artist, who never sees who you are. "}
                    <a href="/privacy#downloads">
                      How
                    </a>
                    {" · "}
                    <a href="/license">
                      Licence terms
                    </a>
                  </p>
                </form>
              </div>
              <div className="receipt" id="receipt" hidden tabIndex="-1" aria-labelledby="r-h">
                <p className="eyebrow">
                  {"Licence "}
                  <span id="r-id" />
                </p>
                <h2 id="r-h">
                  Your download is ready.
                </h2>
                <p className="r-song">
                  <b id="r-title" />
                  <span id="r-artist" />
                </p>
                <p className="rights-h">
                  Required credits
                </p>
                <div className="r-platforms" role="tablist" aria-label="Where you'll publish" id="r-platforms" />
                <pre className="credit-box" id="r-credit" role="tabpanel" aria-labelledby="r-credit" />
                <div className="receipt-actions">
                  <button className="btn" type="button" id="r-copy">
                    Copy credits
                  </button>
                  {" "}
                  <button className="btn btn-line" type="button" id="r-save">
                    Save licence receipt
                  </button>
                </div>
                <p className="form-status" role="status" id="r-status" />
                <p className="hint">
                  Put them in the caption or description. For a film or a game, the end credits or the credits page is the right place; no mark on the picture is needed.
                </p>
              </div>
            </div>
          </section>
          <section className="more-by" id="more" hidden aria-labelledby="more-h">
            <h2 id="more-h">
              {"More by "}
              <span id="more-name" />
            </h2>
            <ol className="songs" id="more-list" />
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
      <PageScripts srcs={["/config.js", "/catalog.js", "/rights.js", "/cinevora.js", "/public.js", "/page/track-1.js", "/menu.js"]} />
    </>
  );
}
