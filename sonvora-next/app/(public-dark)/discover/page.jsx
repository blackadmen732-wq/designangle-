import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Discover · SONVORA",
  "description": "Search, filter and find the right song for what you're making. Free music from independent artists, with the credit written for you.",
  "openGraph": {
    "type": "website",
    "siteName": "SONVORA",
    "url": "https://sonvoramusic.com/discover.html",
    "title": "Discover · SONVORA",
    "description": "Search, filter and find the right song for what you're making. Free music from independent artists, with the credit written for you.",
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

// Converted from sonvora/discover.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/music.css", "/discover.css", "/art.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="bar-links" aria-label="Main">
          <a className="hide-phone" href="/discover" aria-current="page">
            Discover
          </a>
          {" "}
          <a className="hide-phone" href="/discover#library">
            Library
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
          <a className="hide-phone" href="/#travel">
            For artists
          </a>
        </nav>
      </header>
      <main className="page disc" id="main">
        <header className="disc-head">
          <h1 className="disc-h">
            Discover.
          </h1>
          <p className="disc-sub">
            Search, filter and find the right sound.
          </p>
          <form className="disc-search" id="d-form" role="search" autoComplete="off">
            <label className="sr" htmlFor="d-q">
              Search songs, artists and genres
            </label>
            {" "}
            <svg className="disc-search-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </svg>
            {" "}
            <input id="d-q" type="search" name="q" placeholder="Search songs, artists, genres" list="d-suggest" enterKeyHint="search" />
            <datalist id="d-suggest" />
            <button className="disc-clear" type="button" id="d-clear" aria-label="Clear the search" hidden>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </form>
          <div className="disc-recent" id="d-recent" hidden>
            <span className="disc-recent-h">
              Recent
            </span>
            <ul id="d-recent-list" />
            <button className="link" type="button" id="d-recent-clear">
              Clear
            </button>
          </div>
          <nav className="disc-tabs" aria-label="What to show">
            <a href="#songs" data-tab="songs" aria-current="true">
              Songs
            </a>
            {" "}
            <a href="#artists" data-tab="artists">
              Artists
            </a>
            {" "}
            <a href="#library" data-tab="library">
              Library
            </a>
          </nav>
        </header>
        {/* songs: chips and filters, the count and sort, then compact rows */}
        <section className="disc-pane" id="p-songs" aria-label="Songs">
          <div className="disc-like" id="d-like" hidden>
            <p>
              {"Songs like "}
              <b id="d-like-name" />
            </p>
            <button className="chip-x" type="button" id="d-like-clear">
              Show all songs
            </button>
          </div>
          <div className="disc-chips" id="d-chips">
            <button className="pick pick-filter" type="button" id="d-filters-btn" aria-expanded="false" aria-controls="d-filters">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="10" cy="17" r="2" />
              </svg>
              {" Filters"}
              <span className="pick-n" id="d-filters-n" hidden />
            </button>
            {" "}
            <span className="disc-chips-genres" id="d-genres" />
          </div>
          <div className="disc-filters" id="d-filters" hidden>
            <fieldset>
              <legend>
                Tempo
              </legend>
              <div className="seg-row" data-f="tempo">
                <button className="pick" type="button" data-v="" aria-pressed="true">
                  Any
                </button>
                {" "}
                <button className="pick" type="button" data-v="slow" aria-pressed="false">
                  {"Slow "}
                  <span>
                    under 90 BPM
                  </span>
                </button>
                {" "}
                <button className="pick" type="button" data-v="mid" aria-pressed="false">
                  {"Medium "}
                  <span>
                    90–120
                  </span>
                </button>
                {" "}
                <button className="pick" type="button" data-v="fast" aria-pressed="false">
                  {"Fast "}
                  <span>
                    over 120
                  </span>
                </button>
              </div>
            </fieldset>
            <fieldset>
              <legend>
                Length
              </legend>
              <div className="seg-row" data-f="len">
                <button className="pick" type="button" data-v="" aria-pressed="true">
                  Any
                </button>
                {" "}
                <button className="pick" type="button" data-v="short" aria-pressed="false">
                  Under 2 min
                </button>
                {" "}
                <button className="pick" type="button" data-v="mid" aria-pressed="false">
                  2–4 min
                </button>
                {" "}
                <button className="pick" type="button" data-v="long" aria-pressed="false">
                  Over 4 min
                </button>
              </div>
            </fieldset>
            <fieldset>
              <legend>
                The artist allows
              </legend>
              <div className="seg-row" data-f="uses">
                <button className="pick" type="button" data-v="allow_online_video" aria-pressed="false">
                  Social media
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_film" aria-pressed="false">
                  Films and animation
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_games" aria-pressed="false">
                  Games
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_monetized" aria-pressed="false">
                  Monetized
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_commercial" aria-pressed="false">
                  Advertising
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_ai_assisted" aria-pressed="false">
                  AI-assisted
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_ai_visuals" aria-pressed="false">
                  AI visuals
                </button>
                {" "}
                <button className="pick" type="button" data-v="allow_modifications" aria-pressed="false">
                  Modifications
                </button>
              </div>
            </fieldset>
            <button className="link" type="button" id="d-reset">
              Clear all filters
            </button>
          </div>
          <div className="disc-bar">
            <p className="disc-count" id="d-count" role="status" aria-live="polite" />
            <div className="disc-view" role="group" aria-label="Show as">
              <button type="button" data-view="grid" aria-pressed="true" aria-label="Grid">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4" y="4" width="7" height="9" rx="2" />
                  <rect x="13" y="4" width="7" height="6" rx="2" />
                  <rect x="4" y="15" width="7" height="5" rx="2" />
                  <rect x="13" y="12" width="7" height="8" rx="2" />
                </svg>
              </button>
              {" "}
              <button type="button" data-view="list" aria-pressed="false" aria-label="List">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 7h14M5 12h14M5 17h14" />
                </svg>
              </button>
            </div>
            <label className="disc-sort">
              <span className="disc-sort-t">
                Sort
              </span>
              {" "}
              <select id="d-sort">
                <option value="match">
                  Best match
                </option>
                <option value="latest">
                  Latest
                </option>
                <option value="popular">
                  Most used
                </option>
                <option value="short">
                  Shortest first
                </option>
              </select>
            </label>
          </div>
          <ul className="songs disc-songs" id="d-songs" aria-label="Songs" />
          <div className="skel-rows" id="d-skel" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <button className="btn btn-line list-more" type="button" id="d-more" hidden />
          <div className="disc-empty" id="d-empty" hidden>
            <p className="disc-empty-h" id="d-empty-h" />
            <p id="d-empty-p" />
            <button className="btn btn-line" type="button" id="d-empty-btn" hidden>
              Clear the search and filters
            </button>
            <div className="disc-empty-go" id="d-empty-go" hidden>
              <a className="btn" href="/#creators">
                Email me when songs go live
              </a>
              <a className="btn btn-line" href="/start?next=upload">
                Upload your music
              </a>
            </div>
          </div>
        </section>
        {/* artists: everyone with a live song */}
        <section className="disc-pane" id="p-artists" aria-label="Artists" hidden>
          <ul className="disc-artists" id="d-artists" />
        </section>
        {/* library: kept on this device only */}
        <section className="disc-pane" id="p-library" aria-label="Your library" hidden>
          <p className="disc-note">
            Your library is kept in this browser only. No account needed, and nothing here is shared or counted publicly.
          </p>
          <h2 className="disc-sh">
            Saved songs
          </h2>
          <ul className="songs" id="l-saved" />
          <p className="disc-none" id="l-saved-none">
            Tap the heart on a song to keep it here.
          </p>
          <h2 className="disc-sh">
            Following
          </h2>
          <ul className="disc-artists" id="l-following" />
          <p className="disc-none" id="l-following-none">
            Follow an artist from their page to find them here.
          </p>
          <h2 className="disc-sh">
            Recently played
          </h2>
          <ul className="songs" id="l-recent" />
          <p className="disc-none" id="l-recent-none">
            Songs you play show up here.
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
      <PageScripts srcs={["/config.js", "/catalog.js", "/discover.js", "/menu.js"]} />
    </>
  );
}
