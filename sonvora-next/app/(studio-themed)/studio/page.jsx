import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Artist Studio · SONVORA",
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

// Converted from sonvora/studio/index.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/studio/studio.css", "/system.css", "/phone.css", "/art.css", "/studio/studio-dark.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home page">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="studio-nav" id="studio-nav" aria-label="Studio" hidden>
          <a href="#" data-nav="music">
            Music
          </a>
          {" "}
          <a href="#collabs" data-nav="collabs" id="nav-collabs" hidden>
            Collaborations
          </a>
          {" "}
          <a href="#settings/profile" data-nav="profile">
            My profile
          </a>
          {" "}
          <a href="#settings/account" data-nav="settings">
            Settings
          </a>
        </nav>
        <a className="bar-upload btn btn-small" href="#upload" id="bar-upload" hidden>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>
            Upload
          </span>
        </a>
        {" "}
        <button className="theme-btn" type="button" id="theme-btn" aria-label="Switch to light" />
        {" "}
        <a className="who" id="who" href="#settings/profile" hidden>
          <span className="who-pic" id="who-pic" aria-hidden="true" />
          {" "}
          <span className="sr">
            Your profile
          </span>
        </a>
      </header>
      {/* on a phone: the studio's places at the thumb, with posting a song in the middle, one tap from anywhere */}
      <nav className="st-dock" id="st-dock" aria-label="Studio" hidden>
        <a href="#" data-nav="music">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18V6l11-2v12" />
            <circle cx="6.5" cy="18" r="2.5" />
            <circle cx="17.5" cy="16" r="2.5" />
          </svg>
          <span>
            Music
          </span>
        </a>
        {" "}
        <a href="#upload" data-nav="upload" className="st-dock-post">
          <span className="st-dock-plus">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span>
            Upload
          </span>
        </a>
        {" "}
        <a href="#settings/profile" data-nav="profile">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.5" />
            <path d="M5 20a7 7 0 0 1 14 0" />
          </svg>
          <span>
            Profile
          </span>
        </a>
        {" "}
        <a href="#settings/account" data-nav="settings">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
          <span>
            Settings
          </span>
        </a>
      </nav>
      <p className="banner" id="banner" role="status" hidden />
      <main className="room" id="room" aria-busy="true">
        <div className="skeleton" id="loading" aria-label="Opening your studio">
          <span className="sk sk-label" />
          <span className="sk sk-h" />
          {" "}
          <span className="sk sk-row" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
        </div>
        <p className="load-fail" id="load-fail" hidden />
        {/* ============ profile: confirm what we already know */}
        <section className="view" id="v-profile" hidden aria-labelledby="p-h">
          <p className="step-of" id="p-step">
            Step 2 of 4 · Your profile
          </p>
          <h1 id="p-h" tabIndex="-1">
            Is this you?
          </h1>
          <p className="lede-s">
            We filled this in from your account. It is how creators will credit you; change anything you like.
          </p>
          <form className="form card" id="profile-form" noValidate>
            <div className="me">
              <span className="me-pic" id="me-pic" aria-hidden="true" />
              <div className="field me-name">
                <label htmlFor="pf-artist">
                  Artist name
                </label>
                {" "}
                <input id="pf-artist" name="artist_name" required maxLength="80" autoComplete="nickname" />
              </div>
            </div>
            <p className="credit-mini" aria-live="polite">
              <span>
                Credit
              </span>
              {" "}
              <b id="pf-credit" />
              {" · via SONVORA"}
            </p>
            <details className="more" id="pf-more">
              <summary>
                {"Social profiles "}
                <span className="opt">
                  optional
                </span>
              </summary>
              <p className="more-note">
                The credit links here, so people who hear you can follow you.
              </p>
              <div className="field">
                <label htmlFor="pf-ig">
                  Instagram
                </label>
                <input id="pf-ig" name="instagram" maxLength="40" placeholder="@" autoComplete="off" />
              </div>
              <div className="field">
                <label htmlFor="pf-tt">
                  TikTok
                </label>
                <input id="pf-tt" name="tiktok" maxLength="40" placeholder="@" autoComplete="off" />
              </div>
              <div className="field">
                <label htmlFor="pf-sp">
                  Spotify artist link
                </label>
                <input id="pf-sp" name="spotify" maxLength="200" inputMode="url" placeholder="https://open.spotify.com/artist/…" autoComplete="off" />
              </div>
            </details>
            <div className="field" id="pf-user-field">
              <label htmlFor="pf-user">
                Username
              </label>
              <div className="at-field">
                <span aria-hidden="true">
                  @
                </span>
                <input id="pf-user" name="username" maxLength="30" autoComplete="off" autoCapitalize="none" spellCheck="false" />
              </div>
              <p className="hint">
                Your page: sonvoramusic.com/artist.html?a=
                <b id="pf-user-preview">
                  …
                </b>
              </p>
            </div>
            <button className="btn btn-wide" type="submit">
              Looks right
            </button>
            <p className="form-status" role="status" />
          </form>
        </section>
        {/* ============ collaborations (SESSIONS): private, apart from screening and from what is public */}
        <section className="view view-narrow" id="v-collab-new" hidden aria-labelledby="cn-h">
          <a className="back" href="#collabs">
            ← Collaborations
          </a>
          <form className="slides" id="cn-form" noValidate>
            <div className="slides-top">
              <span className="slides-step" id="cn-step" aria-live="polite">
                Step 1 of 2
              </span>
              {" "}
              <span className="slides-dots" aria-hidden="true">
                <span className="is-on" />
                <span />
              </span>
            </div>
            <div className="slides-view">
              <div className="slides-track" id="cn-track">
                <div className="slide" id="cn-s1" role="group" aria-labelledby="cn-h">
                  <h1 id="cn-h" tabIndex="-1">
                    Send your song
                  </h1>
                  <p className="lede-s">
                    A demo is fine. Only you and the SONVORA team will hear it.
                  </p>
                  <label className="drop drop-s" id="cn-drop">
                    <input type="file" id="cn-file" accept="audio/*,.mp3,.wav,.flac,.aac,.m4a,.aif,.aiff,.ogg" className="sr" aria-describedby="cn-file-err" />
                    {" "}
                    <span className="drop-big" id="cn-file-name">
                      Choose your recording
                    </span>
                    {" "}
                    <span className="drop-small" id="cn-file-hint">
                      or drop it here · up to 50 MB
                    </span>
                  </label>
                  <p className="field-err" id="cn-file-err" hidden />
                  <div className="field">
                    <label htmlFor="cn-title">
                      Song title
                    </label>
                    <input id="cn-title" name="title" maxLength="120" autoComplete="off" aria-describedby="cn-title-err" />
                    <p className="field-err" id="cn-title-err" hidden />
                  </div>
                  <button className="btn btn-wide" type="button" id="cn-next">
                    Next
                  </button>
                </div>
                <div className="slide" id="cn-s2" role="group" aria-labelledby="cn-h2" inert>
                  <h2 className="slide-h" id="cn-h2" tabIndex="-1">
                    About you
                  </h2>
                  <p className="lede-s">
                    So we know who to reply to. Only your name is needed.
                  </p>
                  <div className="field">
                    <label htmlFor="cn-artist">
                      Artist name
                    </label>
                    <input id="cn-artist" name="artist_name" maxLength="80" autoComplete="nickname" aria-describedby="cn-artist-err" />
                    <p className="field-err" id="cn-artist-err" hidden />
                  </div>
                  <div className="field">
                    <label htmlFor="cn-links">
                      {"Instagram or SoundCloud "}
                      <span className="opt">
                        optional
                      </span>
                    </label>
                    <input id="cn-links" name="links" maxLength="400" placeholder="@yourname" autoComplete="off" />
                  </div>
                  <div className="field">
                    <label htmlFor="cn-about">
                      {"Anything we should know? "}
                      <span className="opt">
                        optional
                      </span>
                    </label>
                    <textarea id="cn-about" name="about" maxLength="2000" rows="3" placeholder="What you'd like the song to become" />
                  </div>
                  <button className="btn btn-wide" type="submit">
                    Send privately
                  </button>
                  {" "}
                  <button className="link slides-back" type="button" id="cn-back">
                    ← Back
                  </button>
                  <p className="form-status" id="cn-status" role="status" />
                  <p className="hint">
                    You keep every right in your music. Nothing is published unless you choose.
                  </p>
                </div>
              </div>
            </div>
          </form>
        </section>
        <section className="view view-narrow" id="v-collabs" hidden aria-labelledby="cl-h">
          <a className="back" href="#">
            ← Studio
          </a>
          <div className="home-head">
            <div>
              <h1 id="cl-h" tabIndex="-1">
                Collaborations
              </h1>
              <p className="lede-s">
                Songs you sent to make with the SONVORA team. Private until you decide to release.
              </p>
            </div>
            <a className="btn" href="#collaborate">
              Send a song
            </a>
          </div>
          <ol className="tracks" id="cl-list" />
          <div className="empty" id="cl-empty" hidden>
            <p className="empty-h">
              Nothing sent yet.
            </p>
            <p>
              Send a demo or a finished song. We listen, reply with ideas, and you decide every step.
            </p>
          </div>
        </section>
        <section className="view view-narrow" id="v-collab" hidden aria-labelledby="cv-h">
          <a className="back" href="#collabs">
            ← Collaborations
          </a>
          <h1 id="cv-h" tabIndex="-1" />
          <p className="lede-s" id="cv-sub" />
          <div className="prog" id="cv-steps" />
          <p className="cv-release" id="cv-release" hidden />
          <div className="cv-publish card" id="cv-publish" hidden>
            <p>
              <b>
                Ready to release?
              </b>
              {" Publish it on SONVORA with the recording you already sent. It goes through the usual check, with your usage rights and credits."}
            </p>
            <button className="btn" type="button" id="cv-publish-btn">
              Publish this song
            </button>
          </div>
          <h2 className="cv-h2">
            Conversation
          </h2>
          <ol className="cv-notes" id="cv-notes" />
          <form className="cv-reply" id="cv-reply" noValidate>
            <label className="sr" htmlFor="cv-msg">
              Reply
            </label>
            {" "}
            <textarea id="cv-msg" name="body" maxLength="2000" rows="2" placeholder="Write a reply" />
            <div className="cv-reply-row">
              <label className="link cv-attach">
                <input type="file" id="cv-file" className="sr" accept="audio/*,.mp3,.wav,.flac,.aac,.m4a,.aif,.aiff,.ogg" />
                <span id="cv-file-name">
                  + Add a new version
                </span>
              </label>
              {" "}
              <button className="btn" type="submit">
                Send
              </button>
            </div>
            <p className="form-status" id="cv-status" role="status" />
          </form>
          <p className="quiet-actions">
            <button className="link" type="button" id="cv-withdraw">
              Withdraw this collaboration
            </button>
          </p>
        </section>
        {/* ============ home: the context is the headline */}
        <section className="view" id="v-home" hidden aria-labelledby="h-h">
          {/* you, as people see you: banner, photo and your numbers, name, @username, about, then the buttons */}
          <div className="me-hero">
            <div className="me-banner" id="me-banner" aria-hidden="true" />
            <div className="me-row">
              <span className="me-pic" id="me-hero-pic" aria-hidden="true" />
              <dl className="me-stats" id="me-stats" />
            </div>
            <div className="me-id">
              <h1 id="h-h" tabIndex="-1" />
              <p className="me-handle" id="h-handle" hidden />
              <p className="me-meta" id="h-meta" hidden />
              <p className="me-bio" id="h-bio" hidden />
              <a className="me-link" id="h-link" target="_blank" rel="noopener" hidden />
            </div>
            <div className="me-actions">
              <a className="btn btn-line" href="#settings/profile">
                Edit profile
              </a>
              {" "}
              <button className="btn btn-line" type="button" id="me-share" hidden>
                Share profile
              </button>
              {" "}
              <a className="btn" href="#upload" id="upload-btn">
                Upload a song
              </a>
            </div>
            <p className="form-status" id="me-share-status" role="status" />
          </div>
          {/* next steps: cards that slide sideways, like the music rows on the home page; a done card leaves */}
          <section className="ns" id="steps" hidden aria-labelledby="steps-h">
            <div className="ns-head">
              <h2 id="steps-h">
                Complete your profile
              </h2>
              <p className="ns-count" id="steps-count" />
              <div className="ns-nav">
                <button className="ns-btn" type="button" data-dir="-1" aria-label="Previous steps">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                {" "}
                <button className="ns-btn" type="button" data-dir="1" aria-label="More steps">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
            <ul className="ns-list" id="steps-list" />
          </section>
          <section className="block needs" id="needs" hidden aria-labelledby="needs-h">
            <h2 id="needs-h">
              Needs you
            </h2>
            <ol className="tracks" id="needs-list" />
          </section>
          <section className="block" aria-labelledby="music-h">
            <h2 id="music-h">
              Your music
            </h2>
            <a className="drop drop-first" href="#upload" id="first-drop" hidden>
              <span className="drop-big">
                Upload your first song
              </span>
              {" "}
              <span className="drop-small">
                Private until you decide.
              </span>
            </a>
            <ol className="tracks" id="tracks" />
          </section>
          <section className="block" id="perf-block" aria-labelledby="perf-h">
            <div className="perf-head">
              <h2 id="perf-h">
                How your music is doing
              </h2>
              <div className="range" role="group" aria-label="Period" hidden>
                <button type="button" data-days="7" aria-pressed="false">
                  7 days
                </button>
                {" "}
                <button type="button" data-days="30" aria-pressed="true">
                  30 days
                </button>
                {" "}
                <button type="button" data-days="90" aria-pressed="false">
                  90 days
                </button>
              </div>
            </div>
            <div id="perf" />
            <p className="recap-link" id="recap-link" hidden>
              <a className="btn btn-line" href="#recap">
                See your recap
              </a>
            </p>
          </section>
        </section>
        {/* ============ recap: a month or a year, from the artist's own recorded numbers */}
        <section className="view view-narrow" id="v-recap" hidden aria-labelledby="rc-h">
          <a className="back" href="#">
            ← Studio
          </a>
          <h1 id="rc-h" tabIndex="-1">
            Your recap
          </h1>
          <p className="lede-s">
            Only what SONVORA recorded. Nothing estimated, nothing rounded up.
          </p>
          <div className="fd-periods" id="rc-periods" role="group" aria-label="Period" />
          <div className="recap-card" id="rc-card" />
          <div className="recap-actions">
            <button className="btn" type="button" id="rc-share">
              Share the card
            </button>
            {" "}
            <button className="btn btn-line" type="button" id="rc-save">
              Save as image
            </button>
          </div>
          <p className="form-status" id="rc-status" role="status" />
        </section>
        {/* ============ upload */}
        <section className="view view-narrow" id="v-upload" hidden aria-labelledby="u-h">
          <a className="back" href="#">
            ← Studio
          </a>
          <div className="u-step" id="u-pick">
            <h1 id="u-h" tabIndex="-1">
              Upload a song
            </h1>
            <p className="lede-s">
              A song you wrote or own. We fill in the details from the file.
            </p>
            <label className="drop" id="drop">
              <input type="file" id="file" accept="audio/*,.mp3,.wav,.flac,.aac,.m4a,.aif,.aiff,.ogg" className="sr" />
              {" "}
              <span className="drop-big">
                Choose a recording
              </span>
              {" "}
              <span className="drop-small">
                or drop it here · up to 50 MB
              </span>
            </label>
            <p className="form-status" id="pick-status" role="status" />
          </div>
          <form className="u-step form" id="u-details" noValidate hidden>
            <div className="filebar" aria-live="polite">
              <div className="filebar-top">
                <span id="fb-name" />
                <span id="fb-state">
                  Uploading…
                </span>
              </div>
              <div className="meter" role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <span id="fb-meter" />
              </div>
              <button className="link" type="button" id="fb-retry" hidden>
                Choose the file again
              </button>
            </div>
            <h1 id="u-h2" tabIndex="-1">
              Check the details
            </h1>
            <div className="field" id="d-artist-field" hidden>
              <label htmlFor="d-artist">
                Your artist name
              </label>
              <input id="d-artist" name="artist_name" maxLength="80" autoComplete="nickname" />
            </div>
            <div className="field">
              <label htmlFor="d-title">
                Song title
              </label>
              <input id="d-title" name="title" required maxLength="120" />
            </div>
            <div className="listen" id="u-listen" hidden />
            <dl className="facts" id="facts" />
            <div className="field">
              <label htmlFor="d-genre">
                {"Genre "}
                <span className="opt">
                  optional
                </span>
              </label>
              {" "}
              <select id="d-genre" name="genre">
                <option value="">
                  Choose…
                </option>
                <option>
                  Cinematic
                </option>
                <option>
                  Ambient
                </option>
                <option>
                  Electronic
                </option>
                <option>
                  Hip-hop
                </option>
                <option>
                  Pop
                </option>
                <option>
                  {"R&B"}
                </option>
                <option>
                  Rock
                </option>
                <option>
                  Folk
                </option>
                <option>
                  Jazz
                </option>
                <option>
                  Classical
                </option>
                <option>
                  Lo-fi
                </option>
                <option>
                  Other
                </option>
              </select>
            </div>
            <fieldset className="group">
              <legend>
                {"Did you use AI? "}
                <span className="opt">
                  any answer is fine
                </span>
              </legend>
              <div className="seg-pick">
                <label>
                  <input type="radio" name="ai_use" value="none" />
                  <span>
                    No
                  </span>
                </label>
                {" "}
                <label>
                  <input type="radio" name="ai_use" value="assisted" />
                  <span>
                    A little
                  </span>
                </label>
                {" "}
                <label>
                  <input type="radio" name="ai_use" value="generated" />
                  <span>
                    Mostly
                  </span>
                </label>
              </div>
            </fieldset>
            <fieldset className="group">
              <legend>
                How may creators use it?
              </legend>
              <p className="hint">
                {"Only what you tick. You can change it later. "}
                <span id="u-defaults-note" hidden>
                  {"Ticked from your "}
                  <a href="#settings/rights">
                    defaults
                  </a>
                  .
                </span>
              </p>
              <div className="rights-pick" id="u-rights" />
              <p className="hint">
                Never allowed: AI training, voice cloning, reselling the recording.
              </p>
            </fieldset>
            <button className="btn btn-wide" type="submit" id="submit-track">
              Submit song
            </button>
            <p className="form-status" id="details-status" role="status" />
            <p className="hint fine-print">
              {"By submitting, you confirm the song is yours to share, you're 16 or older (under 18 with a parent or guardian's OK), and you agree to the "}
              <a href="/terms" target="_blank" rel="noopener">
                Terms
              </a>
              {", the "}
              <a href="/artist-agreement" target="_blank" rel="noopener">
                Artist Agreement
              </a>
              {" and the "}
              <a href="/privacy#studio" target="_blank" rel="noopener">
                Privacy Notice
              </a>
              . Creators credit you and SONVORA.
            </p>
          </form>
        </section>
        {/* ============ one song */}
        <section className="view view-narrow" id="v-song" hidden aria-labelledby="s-h">
          <a className="back" href="#">
            ← Studio
          </a>
          <div className="song-top">
            <div>
              <p className="song-id" id="s-id" />
              <h1 id="s-h" tabIndex="-1" />
            </div>
            <span className="seal seal-lg" id="s-seal" hidden>
              Heard by a person
            </span>
          </div>
          <p className="song-stage" id="s-stage" />
          <div className="listen" id="s-listen" hidden />
          <div className="cover-edit" id="s-cover-edit">
            <span className="cover-box art" id="s-cover" aria-hidden="true" />
            <div className="cover-text">
              <p className="cover-h">
                Cover art
              </p>
              <p className="hint">
                Your own artwork. Drop a picture on the square, or choose one; you place and zoom it before anything uploads. JPG, PNG or WebP, ideally 1200 pixels or more.
              </p>
              <div className="cover-actions">
                <label className="btn btn-small btn-outline file-btn">
                  <span id="s-cover-label">
                    Add cover
                  </span>
                  <input type="file" id="s-cover-file" accept="image/jpeg,image/png,image/webp" />
                </label>
                {" "}
                <button className="link" type="button" id="s-cover-remove" hidden>
                  Remove
                </button>
              </div>
              <p className="form-status" id="s-cover-status" role="status" />
            </div>
          </div>
          <div className="now" id="s-now" />
          <h2 className="sub-h">
            Its journey
          </h2>
          <ol className="journey" id="s-journey" />
          <h2 className="sub-h">
            Details and permissions
          </h2>
          <form className="form card" id="s-form" noValidate>
            <div className="field">
              <label htmlFor="s-title">
                Song title
              </label>
              <input id="s-title" name="title" required maxLength="120" />
            </div>
            <div className="field">
              <label htmlFor="s-genre">
                {"Genre "}
                <span className="opt">
                  optional
                </span>
              </label>
              {" "}
              <select id="s-genre" name="genre">
                <option value="">
                  Choose…
                </option>
                <option>
                  Cinematic
                </option>
                <option>
                  Ambient
                </option>
                <option>
                  Electronic
                </option>
                <option>
                  Hip-hop
                </option>
                <option>
                  Pop
                </option>
                <option>
                  {"R&B"}
                </option>
                <option>
                  Rock
                </option>
                <option>
                  Folk
                </option>
                <option>
                  Jazz
                </option>
                <option>
                  Classical
                </option>
                <option>
                  Lo-fi
                </option>
                <option>
                  Other
                </option>
              </select>
            </div>
            <fieldset className="group">
              <legend>
                Usage rights
              </legend>
              <div className="rights-pick" id="s-rights" />
              <p className="hint">
                Credit to you and SONVORA is part of every licence. AI model training, voice cloning and redistributing the recording on its own are never allowed.
              </p>
              <p className="hint" id="s-licence-note" hidden>
                Changes apply to new downloads. Licences already issued keep the terms they were given.
              </p>
            </fieldset>
            {/* the artist's pick for HIGHLIGHTS; shown once the database has the column (20261208100000) */}
            <div className="field" id="s-pick-field" hidden>
              <label htmlFor="s-pick">
                {"Your favourite moment "}
                <span className="opt">
                  optional
                </span>
              </label>
              {" "}
              <input id="s-pick" name="pick" inputMode="numeric" placeholder="1:05" maxLength="5" pattern="[0-9]{1,2}:[0-5][0-9]" aria-describedby="s-pick-hint" />
              <p className="hint" id="s-pick-hint">
                Where the part you would pick starts, in minutes and seconds. Creators see it first as "Artist's pick" when they choose a part of your song.
              </p>
            </div>
            <button className="btn btn-outline" type="submit" id="s-save">
              Save changes
            </button>
            <p className="form-status" id="s-form-status" role="status" />
          </form>
          <dl className="facts" id="s-facts" />
          {/* TRACE: the recording's history, written by the database (20261208160000_trace_history.sql) */}
          <section className="trace" id="s-trace" hidden aria-labelledby="s-trace-h">
            <h2 className="sub-h" id="s-trace-h">
              Recording history
            </h2>
            <p className="hint">
              Every change to this recording, timed by SONVORA's server in UTC. Nobody can edit it, including you and us. It is evidence of when SONVORA received this exact file, not proof of who created it, and uploading never transfers your copyright.
            </p>
            <dl className="trace-id" id="s-trace-id" />
            <ol className="trace-log" id="s-trace-log" />
            <p className="trace-check" id="s-trace-check" />
            <button className="btn btn-outline" type="button" id="s-trace-get">
              Download proof of submission
            </button>
            <p className="form-status" role="status" id="s-trace-status" />
          </section>
          <div className="quiet-actions">
            <button className="link" type="button" id="s-withdraw">
              Withdraw this song
            </button>
            {" "}
            <button className="link link-danger" type="button" id="s-delete">
              Delete this song
            </button>
          </div>
          <div className="confirm" id="s-confirm" role="alertdialog" aria-labelledby="s-confirm-h" hidden>
            <p className="confirm-h" id="s-confirm-h" />
            <p id="s-confirm-p" />
            <div className="confirm-row">
              <button className="btn btn-small btn-danger" type="button" id="s-confirm-yes" />
              {" "}
              <button className="link" type="button" id="s-confirm-no">
                Keep it
              </button>
            </div>
          </div>
          <p className="form-status" id="s-status" role="status" />
        </section>
        {/* ============ settings: profile, links, account */}
        <section className="view view-narrow" id="v-settings" hidden aria-labelledby="set-h">
          <h1 id="set-h" tabIndex="-1">
            Settings
          </h1>
          <nav className="tabs" aria-label="Settings">
            <a href="#settings/profile" data-tab="profile">
              Edit profile
            </a>
            {" "}
            <a href="#settings/rights" data-tab="rights">
              Usage rights
            </a>
            {" "}
            <a href="#settings/account" data-tab="account">
              Account
            </a>
          </nav>
          <div className="pane" id="set-profile" hidden>
            <div className="ep-top">
              <a className="btn btn-small btn-outline" id="set-public" target="_blank" rel="noopener" hidden>
                Preview your page ↗
              </a>
              {" "}
              <span className="hint" id="set-public-none" hidden>
                Your page appears once a song is live.
              </span>
            </div>
            {/* the page itself, dark as it is in public: banner, photo, name */}
            <div className="ep-card" id="ep-card">
              <div className="ep-banner" id="ep-banner">
                <div className="ep-banner-img" id="ep-banner-img" aria-hidden="true" />
                <div className="ep-banner-actions" id="ep-banner-actions">
                  <label className="ep-btn file-btn">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                      <circle cx="12" cy="13" r="3.5" />
                    </svg>
                    <span id="set-banner-label">
                      Add a banner
                    </span>
                    <input type="file" id="set-banner-file" accept="image/jpeg,image/png,image/webp" />
                  </label>
                  {" "}
                  <button className="ep-btn" type="button" id="set-banner-remove" hidden>
                    Remove
                  </button>
                </div>
              </div>
              <div className="ep-who">
                <div className="ep-pic-wrap">
                  <span className="me-pic me-pic-lg ep-pic" id="set-pic" aria-hidden="true" />
                  {" "}
                  <label className="ep-pic-btn file-btn" title="Change photo">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                      <circle cx="12" cy="13" r="3.5" />
                    </svg>
                    <span className="sr">
                      Change photo
                    </span>
                    <input type="file" id="set-pic-file" accept="image/jpeg,image/png,image/webp" />
                  </label>
                </div>
                <div className="ep-id">
                  <p className="ep-kind">
                    Artist
                  </p>
                  <p className="ep-name" id="ep-name" />
                  <p className="ep-meta" id="ep-meta" />
                </div>
              </div>
              <div className="ep-feat" id="ep-feat" hidden>
                <span className="ep-feat-k">
                  Pinned
                </span>
                {" "}
                <span id="ep-feat-name" />
              </div>
            </div>
            <p className="form-status ep-status" id="set-banner-status" role="status" />
            <p className="form-status ep-status" id="set-pic-status" role="status" />
            <div className="ep-notes">
              <p className="hint" id="ep-banner-hint">
                Banner: wide, 1500 px or more.
              </p>
              <p className="hint">
                <button className="link" type="button" id="set-pic-remove" hidden>
                  Remove photo
                </button>
              </p>
            </div>
            <form className="form" id="profile-settings" noValidate>
              <div className="field">
                <label htmlFor="st-artist">
                  Name
                </label>
                <input id="st-artist" name="artist_name" required maxLength="80" autoComplete="nickname" />
              </div>
              <div className="field">
                <label htmlFor="st-user">
                  Username
                </label>
                <div className="at-field">
                  <span aria-hidden="true">
                    @
                  </span>
                  <input id="st-user" name="username" maxLength="30" autoComplete="off" autoCapitalize="none" spellCheck="false" aria-describedby="st-user-hint" />
                </div>
                <p className="hint" id="st-user-hint">
                  Your page: sonvoramusic.com/artist.html?a=
                  <b id="st-user-preview">
                    …
                  </b>
                </p>
              </div>
              <div className="field">
                <label htmlFor="st-bio">
                  Bio
                </label>
                <textarea id="st-bio" name="bio" maxLength="300" rows="3" />
                <p className="hint" id="st-bio-count" aria-live="polite" />
              </div>
              <div className="pair">
                <div className="field">
                  <label htmlFor="st-genre">
                    {"Genre "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="st-genre" name="genre" maxLength="40" list="genres" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="st-loc">
                    {"Location "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="st-loc" name="location" maxLength="80" placeholder="City, country" autoComplete="off" />
                </div>
              </div>
              <datalist id="genres">
                <option>
                  Cinematic
                </option>
                <option>
                  Ambient
                </option>
                <option>
                  Electronic
                </option>
                <option>
                  Hip-hop
                </option>
                <option>
                  Pop
                </option>
                <option>
                  {"R&B"}
                </option>
                <option>
                  Rock
                </option>
                <option>
                  Folk
                </option>
                <option>
                  Jazz
                </option>
                <option>
                  Classical
                </option>
                <option>
                  Lo-fi
                </option>
              </datalist>
              <fieldset className="group links-group" id="st-links">
                <legend>
                  Links
                </legend>
                <div className="field">
                  <label htmlFor="sl-ig">
                    {"Instagram "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="sl-ig" name="instagram" maxLength="31" placeholder="@" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="sl-tt">
                    {"TikTok "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="sl-tt" name="tiktok" maxLength="31" placeholder="@" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="sl-yt">
                    {"YouTube "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="sl-yt" name="youtube" maxLength="61" placeholder="@" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="sl-sp">
                    {"Spotify artist link "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="sl-sp" name="spotify" maxLength="200" inputMode="url" placeholder="https://open.spotify.com/artist/…" autoComplete="off" />
                </div>
                <div className="field">
                  <label htmlFor="sl-web">
                    {"Website "}
                    <span className="opt">
                      optional
                    </span>
                  </label>
                  <input id="sl-web" name="website" maxLength="200" inputMode="url" placeholder="https://" autoComplete="off" />
                </div>
              </fieldset>
              <div className="field" id="st-feat-field" hidden>
                <label htmlFor="st-feat">
                  {"Pinned song "}
                  <span className="opt">
                    optional
                  </span>
                </label>
                <select id="st-feat" name="featured_track" />
                <p className="hint">
                  Shown first on your page.
                </p>
              </div>
              <button className="btn" type="submit">
                Save
              </button>
              <p className="form-status" role="status" />
            </form>
          </div>
          <div className="pane" id="set-rights" hidden>
            <p className="pane-note">
              Your preferred permissions for new uploads. They fill in the form each time you upload; you can still change them per song. Changing them here never changes songs you have already uploaded, or any licence already issued.
            </p>
            <form className="form" id="rights-settings" noValidate>
              <fieldset className="group">
                <legend>
                  Default usage rights
                </legend>
                <div className="rights-pick" id="set-rights-pick" />
              </fieldset>
              <div className="rights-fixed">
                <p className="rights-fixed-h">
                  Always part of a SONVORA licence
                </p>
                <p className="hint">
                  Creators credit you and SONVORA wherever they publish. AI model training, voice cloning and redistributing your recordings on their own are never allowed. You keep ownership.
                </p>
              </div>
              <button className="btn" type="submit">
                Save defaults
              </button>
              <p className="form-status" role="status" />
            </form>
            <p className="pane-note" id="set-rights-off" hidden>
              Default usage rights switch on once SONVORA's database has the usage-rights update. Until then, choose permissions for each song as you upload it.
            </p>
          </div>
          <div className="pane" id="set-account" hidden>
            <dl className="acct">
              <div>
                <dt>
                  Email
                </dt>
                <dd id="ac-email" />
              </div>
              <div>
                <dt>
                  Signed in with
                </dt>
                <dd id="ac-provider" />
              </div>
            </dl>
            <section className="acct-block" aria-labelledby="exp-h">
              <h2 id="exp-h">
                Your data
              </h2>
              <p>
                Download everything we hold about you and your songs, as one file.
              </p>
              <button className="btn btn-small btn-outline" type="button" id="ac-export">
                Download my data
              </button>
              <p className="form-status" id="ac-export-status" role="status" />
            </section>
            <section className="acct-block">
              <button className="link" type="button" id="sign-out">
                Sign out
              </button>
            </section>
            <section className="danger" aria-labelledby="d-h">
              <h2 id="d-h">
                Delete your account
              </h2>
              <p>
                This deletes every recording you uploaded, your photo and covers, every song and your profile. Licences already given to creators keep their terms. It cannot be undone.
              </p>
              <form className="form" id="delete-form" noValidate>
                <div className="field">
                  <label htmlFor="d-confirm">
                    Type DELETE to confirm
                  </label>
                  <input id="d-confirm" autoComplete="off" spellCheck="false" />
                </div>
                <button className="btn btn-danger-outline" type="submit">
                  Delete my account
                </button>
                <p className="form-status" role="status" />
              </form>
            </section>
          </div>
        </section>
      </main>
      <PageScripts srcs={["/vendor/supabase.js", "/config.js", "/studio/client.js", "/rights.js", "/cinevora.js", "/pulse/pulse.js", "/studio/charts.js", "/studio/cover.js", "/studio/audio.js", "/studio/player.js", "/studio/studio.js"]} />
    </>
  );
}
