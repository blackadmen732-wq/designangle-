import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Founder · SONVORA",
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

// Converted from sonvora/studio/founder.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/studio/studio.css", "/system.css", "/phone.css"]} />
      <header className="bar">
        <a className="brand" href="/studio" aria-label="Artist Studio">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="studio-nav" id="fd-nav" aria-label="Founder" hidden>
          <a href="/studio">
            Studio
          </a>
          {" "}
          <a href="/studio/review">
            Review
          </a>
          {" "}
          <a href="/studio/founder" aria-current="page">
            Founder
          </a>
        </nav>
      </header>
      <main className="room" id="room" aria-busy="true">
        <div className="skeleton" id="loading" aria-label="Opening the dashboard">
          <span className="sk sk-label" />
          <span className="sk sk-h" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
        </div>
        <section className="view view-narrow" id="fd-gate" hidden aria-labelledby="fd-gate-h">
          <h1 id="fd-gate-h" tabIndex="-1" />
          <p className="lede" id="fd-gate-p" />
          <a className="btn" id="fd-gate-go" hidden />
        </section>
        <section className="view" id="fd" hidden aria-labelledby="fd-h">
          <p className="eyebrow-s" id="fd-when" />
          <h1 id="fd-h" tabIndex="-1">
            SONVORA, in numbers
          </h1>
          <p className="lede">
            Real counts, never who. Anonymous visitors are left out because they can only be estimated.
          </p>
          <div className="fd-periods" role="group" aria-label="Period">
            <button className="chip" type="button" data-p="month">
              This month
            </button>
            {" "}
            <button className="chip" type="button" data-p="year">
              This year
            </button>
            {" "}
            <button className="chip" type="button" data-p="first">
              First year (2027)
            </button>
            {" "}
            <button className="chip" type="button" data-p="all">
              Everything
            </button>
          </div>
          <p className="form-status" id="fd-status" role="status" />
          <div className="kpis" id="fd-kpis" />
          <h2 className="fd-h2">
            Month by month
          </h2>
          <div className="multiples" id="fd-months" />
          <div id="fd-table" />
          <h2 className="fd-h2">
            CINEVORA
          </h2>
          <div id="fd-cv" />
          <h2 className="fd-h2">
            Also
          </h2>
          <p className="fd-facts" id="fd-facts" />
        </section>
      </main>
      <PageScripts srcs={["/vendor/supabase.js", "/config.js", "/studio/client.js", "/studio/charts.js", "/studio/founder.js"]} />
    </>
  );
}
