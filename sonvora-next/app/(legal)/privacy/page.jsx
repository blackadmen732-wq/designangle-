import Styles from '@/components/Styles';
import PageScripts from '@/components/PageScripts';

export const metadata = {
  "title": "Privacy · SONVORA",
  "description": "What SONVORA keeps about artists, creators and visitors, why, for how long, and what you can do about it.",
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

// Converted from sonvora/privacy.html. The scripts at the end are the site's own, run in the same order as before.
export default function Page() {
  return (
    <>
      <Styles hrefs={["/fonts/fonts.css", "/style.css", "/system.css", "/phone.css", "/art.css"]} />
      <header className="bar">
        <a className="brand" href="/" aria-label="SONVORA home">
          <img src="/brand/lockup.svg" alt="SONVORA" width="150" height="25" />
        </a>
        <nav className="bar-links" aria-label="Main">
          <a href="/#listen">
            Listen
          </a>
          {" "}
          <a className="hide-phone" href="/legal">
            Terms and policies
          </a>
        </nav>
      </header>
      <div className="doc-wrap">
        <main className="doc" id="main">
          <div className="doc-head">
            <p className="doc-kicker">
              Draft for legal review
            </p>
            <h1>
              Privacy notice
            </h1>
            <p className="doc-date">
              Version of 9 December 2026
            </p>
            <p className="doc-draft">
              This notice describes what SONVORA's code does today. It has not yet been reviewed by a lawyer, and it must be before SONVORA opens to the public. Where something is planned but not built, it says so.
            </p>
            <p className="doc-contact">
              {"Questions or requests about your data: "}
              <span data-contact="">
                the SONVORA team
              </span>
            </p>
          </div>
          <details className="doc-toc" id="contents">
            <summary>
              On this page
            </summary>
            <ol>
              <li>
                <a href="#short">
                  The short version
                </a>
              </li>
              <li>
                <a href="#who">
                  Who is responsible
                </a>
              </li>
              <li>
                <a href="#early-access">
                  Joining early access
                </a>
              </li>
              <li>
                <a href="#studio">
                  Artist accounts
                </a>
              </li>
              <li>
                <a href="#recordings">
                  Recordings and screening
                </a>
              </li>
              <li>
                <a href="#images">
                  Photos and covers
                </a>
              </li>
              <li>
                <a href="#public">
                  What is public
                </a>
              </li>
              <li>
                <a href="#downloads">
                  Listening and downloading
                </a>
              </li>
              <li>
                <a href="#pulse">
                  PULSE, the artist's numbers
                </a>
              </li>
              <li>
                <a href="#browser">
                  What we keep in your browser
                </a>
              </li>
              <li>
                <a href="#cinevora">
                  CINEVORA on SONVORA
                </a>
              </li>
              <li>
                <a href="#others">
                  Who else handles your data
                </a>
              </li>
              <li>
                <a href="#keep">
                  How long we keep things
                </a>
              </li>
              <li>
                <a href="#backups">
                  Backups
                </a>
              </li>
              <li>
                <a href="#choices">
                  Your rights and choices
                </a>
              </li>
              <li>
                <a href="#security">
                  How we protect it
                </a>
              </li>
              <li>
                <a href="#planned">
                  Planned, not built
                </a>
              </li>
              <li>
                <a href="#trace">
                  Recording history
                </a>
              </li>
              <li>
                <a href="#collaborations">
                  Collaborations
                </a>
              </li>
              <li>
                <a href="#children">
                  Children
                </a>
              </li>
              <li>
                <a href="#changes">
                  Changes and contact
                </a>
              </li>
            </ol>
          </details>
          <div className="doc-body">
            <h2 id="short">
              The short version
            </h2>
            <ul>
              <li>
                We keep only what we need to run SONVORA. We do not sell it, and we do not use it for advertising.
              </li>
              <li>
                Recordings you upload stay private until you choose to make a song live.
              </li>
              <li>
                Listening and downloading need no account. Artists see counts, never who you are.
              </li>
              <li>
                Artists can delete their account and every file themselves, from the studio.
              </li>
            </ul>
            <h2 id="who">
              Who is responsible
            </h2>
            <p>
              SONVORA is run by the SONVORA team. The legal name and address of the organisation responsible for your data have not been published yet; they will be added here before SONVORA opens to the public.
            </p>
            <h2 id="early-access">
              Joining early access
            </h2>
            <p>
              We keep your email address and, if you are an artist, the artist name, social handle and song title you chose to give, and that you confirmed the music is yours to share. We also record when you agreed to this notice and which version you agreed to, and how many times the same email was sent.
            </p>
            <p>
              We use it only to contact you about your invitation, or about new music if you are a creator. Nothing you send through these forms is published. We do not send any email from these forms yet; when we do, it will be only about what you asked for.
            </p>
            <h2 id="studio">
              Artist accounts
            </h2>
            <p>
              You sign in with Google or with a link we email to you. With Google, we receive your name, email address and profile picture; we use the name to start your artist profile, and the picture only if it is hosted by Google. You can change or remove both. With an email link, we receive only your email address. We never receive your Google password.
            </p>
            <p>
              Your profile holds what you type into it: artist name, genre, location, a short bio and the links you add. Your email address is never shown to anyone.
            </p>
            <p>
              To keep you signed in, our sign-in provider records each session with the connection address (IP address) and browser type it came from, and logs sign-in events.
            </p>
            <h2 id="recordings">
              Recordings and screening
            </h2>
            <p>
              When you choose a file, your browser reads it first, on your own device: its length, sample rate, channels, an estimated tempo, the tags inside it and a fingerprint of the file (a SHA-256 hash), so you are warned before uploading the same song twice. The file, its original name and these details are then uploaded to private storage. Only you, and the SONVORA team for screening and review, can reach it.
            </p>
            <p>
              Every song is screened before it can go live, for signs of how the recording was made. Screening cannot tell who wrote or owns a song, and it is not used to decide that: you confirm the music is yours to share, and a person reviews it. Screening is done by VERISOUND, SONVORA's own software. It runs on computers rented from GitHub, a Microsoft company, through GitHub Actions: for each screening run GitHub starts a fresh virtual machine, your recording is copied there from our private storage, screened, and the machine is discarded when the run ends. GitHub's computers may be outside your country. Your recording is not sent to an outside artificial-intelligence service. The result is evidence for a person to weigh, never an automatic verdict. A person reviews every song, tells you the reason if changes are needed or the song is declined, and you can appeal. We keep the screening report, the reviewer's note and any appeal with the song.
            </p>
            <p>
              We do not use your recordings, or anything screening learns from them, to train models or for research unless you agree to that separately. No such agreement exists yet.
            </p>
            <h2 id="images">
              Photos and covers
            </h2>
            <p>
              {"If you upload a profile photo or a song cover, your browser crops it and saves it again before upload, which removes hidden details such as the camera and location. These images are stored as "}
              <strong>
                public files
              </strong>
              : anyone with the exact address can open them, even for a song that is not live yet. Do not upload an image you want kept private. Removing a photo or cover, or deleting the song, deletes the file.
            </p>
            <h2 id="public">
              What is public
            </h2>
            <p>
              Nothing about you is public until one of your songs is live, and only you can make a song live. Then anyone can see your artist page and song pages, which show:
            </p>
            <ul>
              <li>
                your artist name, photo, genre, location, bio and the links you added;
              </li>
              <li>
                each live song's title, details (including whether you said AI was used to make it), cover and the uses you allowed;
              </li>
              <li>
                the number of live songs, the number of downloads, and the month you joined.
              </li>
            </ul>
            <p>
              If your photo came from Google, visitors' browsers load it from Google's servers. Taking a song down removes it from these pages straight away. Licences already issued keep the terms they were given, because creators relied on them.
            </p>
            <h2 id="downloads">
              Listening and downloading
            </h2>
            <p>
              You need no account. We do not record who plays a song.
            </p>
            <p>
              {"Each download issues a licence with its own number. We record the song, the uses you asked for, the time, and a "}
              <strong>
                creator code
              </strong>
              : a random code your browser makes the first time you download, so the artist can tell how many different creators downloaded rather than how many downloads there were. We store the creator code only as a keyed hash, which cannot be turned back into the code. It does not contain your name or email, but because it stays the same across your downloads it can still count as personal data. Clearing your browser's storage makes a new one.
            </p>
            <h2 id="pulse">
              PULSE, the artist's numbers
            </h2>
            <p>
              PULSE shows each artist how their own music is doing. Today it counts:
            </p>
            <ul>
              <li>
                <strong>
                  downloads
                </strong>
                , the uses asked for, and how many different creator codes downloaded;
              </li>
              <li>
                <strong>
                  visits
                </strong>
                {" to the artist's page, sent once per browser tab;"}
              </li>
              <li>
                <strong>
                  clicks
                </strong>
                {" on the links the artist added, and which link."}
              </li>
            </ul>
            <p>
              Visits and clicks are stored as bare counts with no code, name or address of the visitor. A visit is a page view, not a person, and a click is not a follower. Each artist sees only their own numbers; the download count is also public, as above.
            </p>
            <h2 id="browser">
              What we keep in your browser
            </h2>
            <p>
              We use no cookies for advertising or tracking and no third-party analytics. We use your browser's own storage for:
            </p>
            <ul>
              <li>
                your sign-in session, if you are an artist, so you stay signed in;
              </li>
              <li>
                the creator code described above, made only when you download, kept until you clear it;
              </li>
              <li>
                a note that you have visited an artist's page, kept only until you close the tab, so a reload is not counted twice;
              </li>
              <li>
                an unfinished upload's details, kept only until you close the tab, so a reload does not lose your typing.
              </li>
            </ul>
            <p>
              Fonts and every other file are served by SONVORA itself, so loading a page does not tell a font or analytics company that you visited.
            </p>
            <h2 id="others">
              Who else handles your data
            </h2>
            <p>
              We use these service providers, each only to run SONVORA and under their own terms:
            </p>
            <ul>
              <li>
                <strong>
                  Supabase
                </strong>
                {" runs the database, the file storage, the sign-in system and the server code that issues licences and counts. It sends the sign-in emails. Our project is hosted in the United States (us-east-1)."}
              </li>
              <li>
                <strong>
                  GitHub
                </strong>
                {" (Microsoft) runs screening, as described under "}
                <a href="#recordings">
                  Recordings and screening
                </a>
                , and stores SONVORA's code.
              </li>
              <li>
                <strong>
                  Vercel
                </strong>
                {" serves the website. Like any web host, it sees your connection address when you load a page."}
              </li>
              <li>
                <strong>
                  Google
                </strong>
                , only if you choose to sign in with Google, or when a visitor loads an artist photo hosted by Google.
              </li>
            </ul>
            <p>
              Supabase, GitHub and Vercel keep their own technical logs, which include connection addresses, for their own periods. We have not changed those periods. Your data may be handled in the United States. We will share data with anyone else only if the law requires it, or to protect artists and creators from fraud or abuse.
            </p>
            <h2 id="keep">
              How long we keep things
            </h2>
            <ul>
              <li>
                <strong>
                  Early-access details:
                </strong>
                {" until you ask us to delete them, or until you delete your SONVORA account with the same email. We have not set an automatic deletion date yet."}
              </li>
              <li>
                <strong>
                  Your account, profile, songs and files:
                </strong>
                {" until you delete them. Deleting your account removes your profile, every song, recording, photo, cover, screening report and appeal, your PULSE records and your early-access entry."}
              </li>
              <li>
                <strong>
                  Download records:
                </strong>
                {" while the artist's account exists, so licences can be checked. A licence a creator already holds stays valid after that."}
              </li>
              <li>
                <strong>
                  Visit and click counts:
                </strong>
                {" while the artist's account exists. They hold no visitor identifier."}
              </li>
              <li>
                <strong>
                  Abuse protection:
                </strong>
                {" to stop the forms, plays and downloads being flooded, we keep a keyed hash of your connection address (or, for the forms, your email) for each request. A scheduled job deletes these every hour once they are 24 hours old, whether or not anyone is using the site."}
              </li>
              <li>
                <strong>
                  Sign-in sessions:
                </strong>
                {" until you sign out or delete your account."}
              </li>
            </ul>
            <h2 id="backups">
              Backups
            </h2>
            <p>
              SONVORA is on Supabase's free plan. Supabase's documentation says its automatic daily backups are for paid plans, so we have no restorable backups of the database, and we make none ourselves. When something is deleted, we cannot bring it back. Supabase may keep copies inside its own infrastructure under its own policies, which we cannot see or control. If we start keeping backups, this section will say for how long before we do.
            </p>
            <h2 id="choices">
              Your rights and choices
            </h2>
            <p>
              Artists can change their profile, take songs down, download a copy of their account data, and delete their account and every file from Settings in the studio, at any time and without asking us. Anyone can ask us to show them what we hold about them, to correct it, to delete it, to send it to them in a usable format, or to stop using it. Depending on where you live, you may also have the right to complain to your data-protection authority.
            </p>
            <h2 id="security">
              How we protect it
            </h2>
            <p>
              Every table in our database is locked so that each artist can reach only their own records. Recordings are never on a public address: a live song is played and downloaded through links that expire within 15 minutes. The keys that can see everything are kept on the server side, in Supabase and in GitHub's encrypted secrets for screening, and are never sent to browsers. During screening only SONVORA's own queue program holds the database key; the screening software and the models it runs do not. No system is perfect; if something goes wrong that affects your data, we will tell the people affected.
            </p>
            <h2 id="cinevora">
              CINEVORA on SONVORA
            </h2>
            <p>
              After you download a song, or after you choose and hear a part of one, SONVORA may show a link to CINEVORA. We count, with no identifier of you: that the link was shown (once per tab), that it was clicked, which kind of moment it was, and which song it was on. These counts are kept apart from artists' numbers and never change how songs are ordered.
            </p>
            <p>
              If you ask for early access to CINEVORA, we keep your email, your consent and its date, and, if you came from a song, that song, the moment you came from and the part you chose, so CINEVORA can open with it. We email you once when CINEVORA opens. You can ask us to delete it at any time.
            </p>
            <p>
              If you follow a link into CINEVORA after a download, the link carries the song, the part you chose and your licence number. It carries nothing about who you are.
            </p>
            <h2 id="planned">
              Planned, not built
            </h2>
            <p>
              These are ideas for SONVORA. None of them exists today, and none collects anything. Before any of them starts, this notice will say what it keeps, and anything that needs your permission will ask for it first.
            </p>
            <ul>
              <li>
                <strong>
                  Video placements:
                </strong>
                {" finding videos that use an artist's song, from a match against the audio, the artist's own confirmation, or CINEVORA. The video's public address and view counts would be shown to the artist; the person who posted it would not be identified beyond what the video itself shows publicly."}
              </li>
              <li>
                <strong>
                  GLOBAL:
                </strong>
                {" where in the world music is used, by country only, never by person."}
              </li>
              <li>
                <strong>
                  MOMENTUM:
                </strong>
                {" how an artist's numbers change week to week, from the counts above."}
              </li>
              <li>
                <strong>
                  SIGNAL:
                </strong>
                {" connecting an artist's own social accounts to see follower changes. Only with the artist's permission; access tokens would be encrypted, kept on the server, and deleted when the artist disconnects."}
              </li>
              <li>
                <strong>
                  RECAP:
                </strong>
                {" a summary an artist can choose to share publicly. Nothing would be shared without the artist choosing to."}
              </li>
              <li>
                <strong>
                  CINEVORA projects:
                </strong>
                {" if CINEVORA reports which SONVORA songs became projects, that would be covered here first."}
              </li>
            </ul>
            <h2 id="trace">
              Recording history
            </h2>
            <p>
              For each recording we keep a history: the time our server received it, the file's SHA-256 fingerprint, what the artist declared, and later changes to its permissions, credit terms, details and status. Only the artist and SONVORA's reviewers can see it. It is deleted when the recording or the account is deleted. If the exact same file is uploaded by two accounts, a reviewer sees both recordings' titles, artist names and upload times so they can look into it.
            </p>
            <h2 id="collaborations">
              Collaborations
            </h2>
            <p>
              If you send us a song to work on together, we keep what you give us: your artist name, the song title, the recording and any new versions, an email for replies, any Instagram or SoundCloud you choose to add, what you tell us about the music, and the messages between you and the team. Only you and the SONVORA team can see it. Your name and photo come from the account you signed in with; everything else is optional except the recording and its title. It is deleted when you delete your account.
            </p>
            <h2 id="children">
              Children
            </h2>
            <p>
              Artist accounts are for people aged 16 or over. Listening and downloading need no account. When an artist submits a song, they confirm that they are 16 or older and, if under 18, that a parent or guardian agrees; we record when, with the version of the terms shown. Artists who joined before 10 December 2026 may also have given one answer, "18 or older" or "16 or 17", which we keep with its time. We do not ask for or keep a birth date, and none of this is shown publicly or to other artists. If you think a child has given us their details, tell us and we will delete them.
            </p>
            <h2 id="changes">
              Changes and contact
            </h2>
            <p>
              If we change what we do with your data, we will update this notice and its date, and tell artists in the studio before the change applies.
            </p>
            <p className="doc-contact">
              {"Questions or requests about your data: "}
              <span data-contact="">
                the SONVORA team
              </span>
            </p>
          </div>
        </main>
      </div>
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
      <PageScripts srcs={["/config.js", "/legal.js", "/menu.js"]} />
    </>
  );
}
