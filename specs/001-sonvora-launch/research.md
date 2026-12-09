# Research: SONVORA Launch

## 1. What is wrong with the current design (looked at, 400 and 1280)

The screenshots from before the redesign are in the session scratchpad; the diagnosis follows
Design Angle's redesign order (`.claude/skills/design/SKILL.md` section 4).

1. **The signature object is buried.** The brief names the credit line as the signature, yet it
   sits at 13px in a grey box inside the form, the third thing down. It is the most memorable idea
   on the page and it reads as a footnote.
2. **At 1280 the hero is half empty.** The headline sits left and the right half is blank
   white. The page reads like a template waiting for an image.
3. **One volume throughout.** Every section is a heading, a grey paragraph and a hairline, so
   nothing after the headline wins.
4. **Two actions in the hero** ("Join as an artist" filled plus "I make videos"), and a third
   "Join" in the bar.
5. **"Four screens, then you're done"** is the numbered four-column pattern from the
   generated-design list. It also describes our forms, not the artist's song.
6. **Nothing says music.** No sense of a song moving through the system. The product's real
   promise (your song goes somewhere and you can see where) is not visible.
7. **Studio**: the stage text is fine, but the home has no headline context and the performance
   area uses a generic card grid. The song page journey is a plain list, and there is no account
   view.

## 2. Design decisions

### D1. The credit line is the hero

- **Decision**: the first screen is black (#080808). It holds the headline and, beside it at
  1280 and below it at 400, the credit line set large in Geist Mono, with an inline "Your artist
  name" field. Typing updates the credit live. The early-access form continues from that name,
  so the hero starts the sign-up.
- **Rationale**: steps 2–3 of the method say the one thing should be bigger than feels
  comfortable. The credit is the promise ("your name goes with it") and the action at once. The
  black ground uses the locked black and fills the empty half.
- **Alternatives**: a photo of a musician (we have no licensed real photo; stock would be fake); a
  waveform (decorative and suggests a player we do not have); keeping the white hero (the
  diagnosed problem).

### D2. One idea shared by landing and studio: the song's journey

- **Decision**: "How it works" becomes one horizontal (1280) or vertical (400) journey:
  Uploaded → Screened privately → Reviewed by a person → Creators use it, credited → PULSE shows
  where. It is labelled with the visitor's typed song name or "Your song". The studio's song page
  uses the same component with real dates.
- **Rationale**: it shows the actual product instead of describing the forms. Visitors see the
  very screen they will later use, which is honest, and nothing is invented.
- **Alternatives**: numbered columns (generated-design list); an illustration (invented UI).

### D3. One filled action per screen

| Screen | Filled action | Demoted to text or outline |
|---|---|---|
| Landing | Get early access (hero) | "Making videos?" as text link in bar; bar "Sign in" as text |
| Sign-in | Continue with Google | Email link as outline form |
| Profile | Looks right | Socials in a disclosure |
| Studio home, empty | Upload your first song | — |
| Studio home, with songs | Upload | Song rows are links |
| Upload | Submit song | Back link |
| Song page | The stage's own action (resubmit / appeal / make live) or none | Edit permissions, withdraw and delete as text |
| Account | Save | Sign out text; delete in a separated danger zone, outline red |

### D4. Studio patterns (from `docs/phone/light-dense-patterns.html` and section 2b)

- **Context is the headline**: the artist's name is the largest text on the home, with a small
  grey label above ("Artist Studio").
- **Facts as a row of numbers**: PULSE shows creators, confirmed views and clicks as three peer
  numbers with hairlines between them, small grey labels underneath, and evidence below. The
  empty state replaces the whole row with one sentence and the next step.
- **Light, dense**: white ground, #F5F5F5 surfaces, hairlines and no shadows; the navigation is
  anchored (it summarises nothing, but the studio has few places to go, so a top bar holds them).
- **Stage pill**: words plus a 5-segment progress line. Colour alone never carries state.
  "Needs you" uses black fill; every other stage uses quiet grey.

### D5. Type and space

- Geist 400/500 only, with Geist Mono for the credit and catalog IDs.
- Sizes: 15 small, 17 body, 20 lead, 32/48 headings on 400; 48/80 on 1280 (`clamp`).
- Spacing from `tokens/tokens.css` only. Sections 64 (phone) or 96 (desktop) apart.

### D6. Motion

- Only on rare moments:
  - the credit line types its characters as the visitor types (that is the input itself, not an
    animation);
  - the journey steps reveal once on scroll (opacity and transform, `--ease-reveal`);
  - view changes in the studio fade over 180ms.
- No scroll-in on every block. Reduced motion: none of it.
- Checked with `tools/motion.js`.

## 3. Technical decisions

### T1. Stage changes through owner-checked functions

- **Decision**: artists change stage only through security-definer RPCs:
  - `make_live(track)`: approved → live, and `unpublish(track)`: live → approved;
  - `withdraw_track(track)`: any stage except live and declined → withdrawn;
  - `resubmit_track(track)`: changes_requested → in_review;
  - `appeal_track(track, message)`: declined → an appeal row.
  Each function checks `owner = auth.uid()` and the from-stage.
- **Rationale**: column grants already forbid artists writing `status`. Functions keep each
  allowed transition explicit and testable.
- **Alternatives**: an RLS update policy with a CHECK on status (cannot express from→to pairs).

### T2. Account deletion

- **Decision**:
  1. The browser lists and deletes the artist's own objects in `recordings/{uid}/` (the existing
     owner delete policy).
  2. It then calls `delete_my_account()`, a security-definer function that deletes the
     `auth.users` row for `auth.uid()`. Profiles, tracks, jobs and appeals cascade.
  3. The function refuses if recordings remain, so no orphaned files are left.
- **Rationale**: Storage files must be deleted through the Storage API, not SQL; the service key
  never reaches the browser.
- **Alternatives**: an edge function with the service role (more moving parts; not needed).

### T3. Stage dates

- **Decision**: add `reviewed_at` and `live_at` to tracks, set by a trigger when status changes.
  Upload and screening dates already exist (`created_at`, `screening_jobs.started_at/finished_at`).

### T4. Sign-in states

- **Decision**:
  - read `error_code` / `error_description` from the URL hash and query that Supabase returns for
    expired or used links (`otp_expired`), and show the "link no longer works" state with the
    email prefilled from localStorage;
  - redirect to `studio/` when a session exists.

### T5. Offline and errors

- **Decision**: one `net()` helper in studio.js wraps every call. It maps
  `navigator.onLine === false` to the offline message, 401/JWT expiry to a sign-in-again state that
  keeps form data in sessionStorage, 429 to "too many tries, wait a minute", and anything else to
  "that did not work, try again", all beside the action.

### T6. Tests

- **Decision**:
  - `sonvora/tests/journey.js` drives a real browser against the live project with a test user
    created through the admin API from the Supabase MCP (SQL), then removes everything;
  - stages are set by SQL as a reviewer would;
  - RLS probes run as SQL under `set local role authenticated` with a JWT claim.

All NEEDS CLARIFICATION: none were open.
