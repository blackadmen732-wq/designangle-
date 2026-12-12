import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "SONVORA · Made to be heard.",
  "description": "Independent musicians share original music with the people making videos. Free to use for what the artist allows, with the artist's name on every use.",
  "openGraph": {
    "type": "website",
    "siteName": "SONVORA",
    "url": "https://sonvoramusic.com/",
    "title": "SONVORA · Made to be heard.",
    "description": "Independent musicians share original music with the people making videos. Free to use for what the artist allows, with the artist's name on every use.",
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

// Converted from sonvora/index.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/music.css", "/home.css", "/art.css"]} />
      <header className="bar">
        <a className="brand" href="#top" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <form className="bar-search hide-phone" id="bar-search" action="/discover" role="search" hidden>
          <label className="sr" htmlFor="bar-q">
            Search songs, artists, moods
          </label>
          {" "}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          {" "}
          <input id="bar-q" type="search" name="q" placeholder="Search songs, artists, moods" autoComplete="off" enterKeyHint="search" />
        </form>
        <nav className="bar-links" aria-label="Main">
          <a className="hide-phone" href="/discover" id="listen-link">
            Discover
          </a>
          {" "}
          <a className="hide-phone" href="#travel">
            For artists
          </a>
          {" "}
          <a className="hide-phone" href="#how">
            How it works
          </a>
          {" "}
          <a className="hide-phone" href="/technology">
            Technology
          </a>
          {" "}
          <a href="/start" id="sign-in-link" hidden>
            Sign in
          </a>
          {" "}
          <a className="btn btn-small btn-go bar-cta" href="#join" id="bar-cta">
            Get early access
          </a>
        </nav>
      </header>
      <main id="top">
        {/* The first screen: finding music. Artists have their own door just below. */}
        <section className="hero2" aria-labelledby="hero-h">
          <div className="wrap hero2-in">
            <p className="eyebrow reveal">
              Free music from independent artists
            </p>
            <h1 id="hero-h" className="hero2-h">
              <span className="ln">
                <span>
                  Find music for
                </span>
              </span>
              {" "}
              <span className="ln">
                <span>
                  what you're
                </span>
              </span>
              {" "}
              <span className="ln">
                <span>
                  creating.
                </span>
              </span>
            </h1>
            <p className="lede reveal">
              Songs written by real artists and heard by a person before they go live. Free for the uses each artist allows, with the credit already written for you.
            </p>
            <form className="hero-search reveal" id="hero-search" role="search" hidden>
              <label className="find-search">
                <span className="sr">
                  Search songs, artists or genres
                </span>
                <span className="i-search" aria-hidden="true" />
                {" "}
                <input type="search" id="hero-q" placeholder="Search songs, artists, moods" autoComplete="off" spellCheck="false" />
              </label>
              {" "}
              <button className="btn" type="submit">
                Search
              </button>
            </form>
            <div className="moods reveal" id="hero-moods" role="group" aria-label="Moods" hidden />
            <p className="hero-wait reveal" id="hero-wait">
              {"We're inviting our first artists now. "}
              <a href="#creators">
                Email me when songs go live
              </a>
            </p>
            {/* With no songs live, both visitors get their door on the first screen: creators leave an email
                          here (app.js moves the creators' form in), artists go straight to upload. */}
            <div className="doors reveal" id="doors" hidden>
              <div className="door door-make">
                <p className="door-h">
                  Making videos?
                </p>
                <p className="door-p">
                  Get the first songs by email the day they go live.
                </p>
                <div id="hero-notify" />
              </div>
              <div className="door door-music">
                <p className="door-h">
                  Making music?
                </p>
                <p className="door-p">
                  Upload privately. Nothing goes live until you say so.
                </p>
                <div className="door-slot" id="door-slot" />
              </div>
            </div>
            <div className="hero2-actions reveal" id="hero-actions">
              <a className="btn" href="#travel" id="primary-cta">
                I'm an artist
              </a>
            </div>
          </div>
        </section>
        {/* Sideways shelves of real, live songs. Hidden while nothing is live: never padded. */}
        <section className="shelves" id="shelves" hidden aria-label="Songs to play" />
        {/* Find music: real songs an artist made live, searchable. With none, an honest empty state. */}
        <section className="sec find" id="listen" aria-labelledby="listen-h" hidden>
          <div className="wrap">
            <div className="sec-head">
              <h2 id="listen-h">
                All songs
              </h2>
              <p className="section-lede">
                Making a video? Every song here was written by a real artist and heard by a person. Listen, then download it free for the uses the artist allows.
              </p>
            </div>
            <div className="finder" id="finder" hidden>
              <label className="find-search">
                <span className="sr">
                  Search songs, artists or genres
                </span>
                {" "}
                <span className="i-search" aria-hidden="true" />
                {" "}
                <input type="search" id="find-q" placeholder="Search songs, artists, genres" autoComplete="off" spellCheck="false" />
              </label>
              <div className="find-row">
                <div className="picks" id="find-uses" role="group" aria-label="Allowed for">
                  <button type="button" className="pick" data-use="allow_online_video" aria-pressed="false">
                    Social media
                  </button>
                  {" "}
                  <button type="button" className="pick" data-use="allow_monetized" aria-pressed="false">
                    Monetized
                  </button>
                  {" "}
                  <button type="button" className="pick" data-use="allow_commercial" aria-pressed="false">
                    Advertising
                  </button>
                </div>
                <div className="seg" role="group" aria-label="Order">
                  <button type="button" data-sort="latest" aria-pressed="true">
                    Latest
                  </button>
                  {" "}
                  <button type="button" data-sort="popular" aria-pressed="false">
                    Most used
                  </button>
                </div>
              </div>
              <div className="picks picks-genre" id="find-genres" role="group" aria-label="Genre" hidden />
              <p className="find-count" id="find-count" aria-live="polite" />
            </div>
            <ol className="songs" id="songs" />
            <div className="find-empty" id="find-empty" hidden>
              <p className="find-empty-h" id="find-empty-h">
                No songs are live yet.
              </p>
              <p id="find-empty-p">
                We're inviting our first artists now. Nothing is shown here until an artist makes a song live, so this list is never padded.
              </p>
              <a className="link link-arrow" href="#creators" id="find-empty-cta">
                Email me when the first songs go live
              </a>
            </div>
          </div>
        </section>
        {/* For artists: the credit they type follows their song into every video. */}
        <section className="sec travel" id="travel" aria-labelledby="travel-h">
          <div className="wrap travel-grid">
            <div className="travel-copy">
              <p className="eyebrow reveal">
                For artists
              </p>
              <h2 id="travel-h" className="travel-h">
                <span className="ln">
                  <span>
                    Let your
                  </span>
                </span>
                {" "}
                <span className="ln">
                  <span>
                    music
                  </span>
                </span>
                {" "}
                <span className="ln">
                  <span>
                    travel.
                  </span>
                </span>
              </h2>
              <p className="lede reveal">
                Share your original music with the people making videos, animation and films. Every time they use it, your name goes with it. Type your name and watch the credit build.
              </p>
            </div>
            <div className="sheet-wrap reveal">
              <form className="credit sheet" id="hero-form" action="#join" aria-labelledby="credit-cap">
                <div className="credit-head">
                  <label className="credit-input">
                    <span id="credit-cap">
                      Type your artist name
                    </span>
                    {" "}
                    <input name="artist_name" id="h-name" autoComplete="nickname" maxLength="80" data-in="name" spellCheck="false" />
                  </label>
                </div>
                <figure className="credit-card">
                  <figcaption>
                    The credit under every video that uses your music
                  </figcaption>
                  <pre className="credit-text" aria-live="polite"><span className="k">{"Music"}</span>{"   "}<b data-out="title">{"Your song"}</b>{"\n"}<span className="k">{"Artist"}</span>{"  "}<b data-out="name">{"Your name"}</b>{" "}<b data-out="handle">{"@yourhandle"}</b>{"\n"}<span className="k">{"Via"}</span>{"     SONVORA\n"}<b data-out="tag">{"#YourName"}</b>{" #SONVORA"}</pre>
                </figure>
                <button className="btn btn-wide" type="submit">
                  Continue
                </button>
              </form>
            </div>
          </div>
        </section>
        {/* One song's path: the same journey the artist later follows in their studio. */}
        <section className="sec" id="how" aria-labelledby="how-h">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="how-h">
                Where your song goes
              </h2>
              <p className="section-lede">
                {"Five stops, each one you can follow from your studio. "}
                <span className="mono" data-out-copy="title">
                  Your song
                </span>
                {" stays private until you decide it goes live."}
              </p>
            </div>
            <p className="path-hint" aria-hidden="true">
              Swipe through the five stops
            </p>
            <ol className="path">
              <li>
                <span className="stop" aria-hidden="true" />
                <h3>
                  You upload it
                </h3>
                <p>
                  Length, tempo and title are read from the file. You check them; you don't type them.
                </p>
              </li>
              <li>
                <span className="stop" aria-hidden="true" />
                <h3>
                  It's screened privately
                </h3>
                <p>
                  VERISOUND checks it is original. Only our reviewers see what it finds.
                </p>
              </li>
              <li>
                <span className="stop" aria-hidden="true" />
                <h3>
                  A person listens
                </h3>
                <p>
                  Never a score on its own. If we say no, you see why, and you can appeal.
                </p>
                <span className="seal is-waiting" aria-hidden="true">
                  Heard by a person
                </span>
              </li>
              <li>
                <span className="stop" aria-hidden="true" />
                <h3>
                  You make it live
                </h3>
                <p>
                  Creators download it only for the uses you ticked, with your credit attached.
                </p>
              </li>
              <li>
                <span className="stop" aria-hidden="true" />
                <h3>
                  You see where it went
                </h3>
                <p>
                  How many creators downloaded it, and for which uses. Counted, never guessed.
                </p>
              </li>
            </ol>
          </div>
        </section>
        <section className="sec" aria-labelledby="promise-h">
          <div className="wrap">
            <h2 id="promise-h">
              What stays yours
            </h2>
            <dl className="rows">
              <div className="row">
                <dt>
                  Your name on every use
                </dt>
                <dd>
                  Each download comes with a ready-made credit and a link back to you.
                </dd>
              </div>
              <div className="row">
                <dt>
                  Your permissions
                </dt>
                <dd>
                  Nothing is ticked for you. Change them whenever you like; downloads already made keep the terms they were given.
                </dd>
              </div>
              <div className="row">
                <dt>
                  Your recordings
                </dt>
                <dd>
                  Nothing is public until you make it live. Take a song down, or delete it and your account, at any time.
                </dd>
              </div>
              <div className="row">
                <dt>
                  A person, not a score
                </dt>
                <dd>
                  No one is turned away by an automated result, and every decision can be appealed.
                </dd>
              </div>
            </dl>
          </div>
        </section>
        <section className="sec ink" id="join" aria-labelledby="join-h">
          <div className="wrap join-grid">
            <div className="join-head">
              <h2 id="join-h">
                Get early access
              </h2>
              <p>
                We are inviting a first group of independent artists to upload privately. Leave your details and we'll write when your place opens.
              </p>
              <p className="fine">
                Nothing you send here is published.
              </p>
            </div>
            <form className="form" id="join-form" noValidate>
              <div className="field">
                <label htmlFor="f-name">
                  Artist name
                </label>
                {" "}
                <input id="f-name" name="artist_name" autoComplete="nickname" required maxLength="80" data-in="name" />
              </div>
              <div className="field">
                <label htmlFor="f-email">
                  Email
                </label>
                {" "}
                <input id="f-email" name="email" type="email" pattern={"[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}"} autoComplete="email" required maxLength="120" />
              </div>
              <div className="pair">
                <div className="field">
                  <label htmlFor="f-handle">
                    {"Instagram or TikTok "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  {" "}
                  <input id="f-handle" name="handle" autoComplete="off" maxLength="40" placeholder="@" data-in="handle" />
                </div>
                <div className="field">
                  <label htmlFor="f-title">
                    {"A song you'd share "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  {" "}
                  <input id="f-title" name="song" autoComplete="off" maxLength="80" data-in="title" />
                </div>
              </div>
              <label className="check">
                <input type="checkbox" name="original" required />
                {" "}
                <span>
                  I write or own the rights to the music I would upload.
                </span>
              </label>
              {" "}
              <label className="check">
                <input type="checkbox" name="consent" required />
                {" "}
                <span>
                  {"SONVORA may keep these details to contact me about early access. "}
                  <a href="/privacy#early-access">
                    Privacy notice
                  </a>
                </span>
              </label>
              <div className="trap" aria-hidden="true">
                <label>
                  {"Website "}
                  <input name="website" tabIndex="-1" autoComplete="off" />
                </label>
              </div>
              <button className="btn btn-wide" type="submit">
                Request early access
              </button>
              <p className="form-status" role="status" />
            </form>
          </div>
        </section>
        <section className="sec" id="creators" aria-labelledby="creators-h">
          <div className="wrap creators-box">
            <div>
              <h2 id="creators-h">
                Making videos?
              </h2>
              <p className="section-lede creators-lede">
                {"Free music from independent artists, for the uses they approved, with the credit already written for you. No account, no subscription. "}
                <span id="creators-state">
                  The library opens once our first artists make their songs live.
                </span>
              </p>
            </div>
            <form className="mini" id="creator-form" noValidate>
              <label className="sr" htmlFor="c-email">
                Email
              </label>
              {" "}
              <input id="c-email" name="email" type="email" pattern={"[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}"} autoComplete="email" required maxLength="120" placeholder="Your email" />
              {" "}
              <label className="check">
                <input type="checkbox" name="consent" required />
                {" "}
                <span>
                  {"SONVORA may email me when new music arrives. "}
                  <a href="/privacy#early-access">
                    Privacy notice
                  </a>
                </span>
              </label>
              <div className="trap" aria-hidden="true">
                <label>
                  {"Website "}
                  <input name="website" tabIndex="-1" autoComplete="off" />
                </label>
              </div>
              <button className="btn btn-line" type="submit" id="creators-btn">
                Tell me when it opens
              </button>
              <p className="form-status" role="status" />
            </form>
          </div>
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
      <script type="application/json" id="motion-tour" dangerouslySetInnerHTML={{ __html: "\n[\n  {\"click\": \".bar-links a[href='#how']\", \"desktop\": true, \"why\": \"the path draws itself and the seal is pressed, once, as they come into view\"},\n  {\"click\": \"#hero-form button\", \"why\": \"the hero's button carries the name down to the form\"}\n]\n" }} />
      <PageScripts srcs={["/config.js", "/catalog.js", "/app.js", "/menu.js"]} />
    </>
  );
}
