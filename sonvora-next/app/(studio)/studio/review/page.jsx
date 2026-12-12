import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Review · SONVORA",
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

// Converted from sonvora/studio/review.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/studio/studio.css", "/system.css", "/phone.css"]} />
      <header className="bar">
        <a className="brand" href="/studio" aria-label="Artist Studio">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="studio-nav" id="rv-nav" aria-label="Review" hidden>
          <a href="#songs" data-tab="songs">
            {"Songs "}
            <span className="rv-n" id="rv-n-songs" />
          </a>
          {" "}
          <a href="#appeals" data-tab="appeals">
            {"Appeals "}
            <span className="rv-n" id="rv-n-appeals" />
          </a>
          {" "}
          <a href="#collabs" data-tab="collabs" id="rv-tab-collabs" hidden>
            {"Collaborations "}
            <span className="rv-n" id="rv-n-collabs" />
          </a>
        </nav>
      </header>
      <main className="room" id="room" aria-busy="true">
        <div className="skeleton" id="loading" aria-label="Opening the review queue">
          <span className="sk sk-label" />
          <span className="sk sk-h" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
        </div>
        {/* not signed in, not a reviewer, or the database update is missing: said plainly */}
        <section className="view view-narrow" id="rv-gate" hidden aria-labelledby="rv-gate-h">
          <h1 id="rv-gate-h" tabIndex="-1" />
          <p className="lede" id="rv-gate-p" />
          <a className="btn" id="rv-gate-go" hidden />
        </section>
        <section className="view" id="rv-songs" hidden aria-labelledby="rv-songs-h">
          <h1 id="rv-songs-h" tabIndex="-1">
            Songs waiting for you
          </h1>
          <p className="lede">
            Listen, read what the artist declared, look at the screening evidence, then decide. VERISOUND's evidence informs you; it never decides. Every decision is recorded with your name, and the artist reads your note.
          </p>
          <p className="rv-empty" id="rv-songs-none" hidden>
            Nothing is waiting. New songs appear here once they are screened, or straight away if screening could not run.
          </p>
          <ul className="rv-list" id="rv-songs-list" />
        </section>
        <section className="view" id="rv-appeals" hidden aria-labelledby="rv-appeals-h">
          <h1 id="rv-appeals-h" tabIndex="-1">
            Appeals
          </h1>
          <p className="lede">
            An artist asked for a declined song to be looked at again. Listen again, read their message, and answer. Overturning approves the song; the artist chooses when it goes live.
          </p>
          <p className="rv-empty" id="rv-appeals-none" hidden>
            No open appeals.
          </p>
          <ul className="rv-list" id="rv-appeals-list" />
        </section>
        {/* collaborations (SESSIONS): their own progress, apart from screening and from what is public */}
        <section className="view" id="rv-collabs" hidden aria-labelledby="rv-collabs-h">
          <h1 id="rv-collabs-h" tabIndex="-1">
            Collaborations
          </h1>
          <p className="lede">
            Songs artists sent to make with SONVORA. Private to them and to you. Moving a collaboration along never publishes anything: the artist publishes from their Studio, through the usual check.
          </p>
          <div className="rv-groups" id="rv-collab-groups" />
        </section>
      </main>
      <PageScripts srcs={["/vendor/supabase.js", "/config.js", "/studio/client.js", "/studio/review.js"]} />
    </>
  );
}
