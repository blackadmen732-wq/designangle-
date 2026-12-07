# Feature Specification: SONVORA Launch (artist recruitment and artist studio)

**Feature Branch**: `claude/intelligent-bardeen-yjzfbx`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "SONVORA launch product, redesigned: every page, state and tool an
independent artist (and an interested creator) touches, planned end to end before any redesign.
Landing, sign in, onboarding, studio home with PULSE, upload, track detail, account, privacy, and
system states everywhere. Marketplace, discover, creator downloads, licences, earnings and the admin
console are future work."

## Who this is for

- **Independent artist** (primary): makes original music, usually alone, often on a phone. Wants
  their music used in videos with credit, and wants to know whether that is helping. Afraid of
  losing control of their recordings and of being judged by a machine.
- **Creator** (secondary, launch only as interest): makes videos and needs music they can use
  without strikes. At launch they can only register interest.
- **Reviewer** (owner's team): reads screening evidence and decides. Works in the database console
  at launch; no screen is built for them in this feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - From first visit to a song in review (Priority: P1)

An artist hears about SONVORA, opens the landing page on a phone, understands within one screen
what happens to their music, signs in, confirms the profile we already filled in, uploads one song,
answers the rights and AI questions, and sees that song in their studio with its current stage.

**Why this priority**: it is the launch milestone: one real musician registers, uploads, gets
screened and sees the song in their dashboard. Everything else supports it.

**Independent Test**: a new person with a real email or Google account and one audio file completes
the journey on a 400px phone with no help, and the song appears in their studio as submitted, then
screening, then in review (or paused, if screening is unavailable).

**Acceptance Scenarios**:

1. **Given** a first-time visitor on the landing page, **When** they read the first screen,
   **Then** they can say what SONVORA does for them, that their recording stays private, and that a
   person (not a machine) decides, and they see one primary action.
2. **Given** a visitor who chose to start, **When** they pick Google or enter their email,
   **Then** they are signed in (Google) or told exactly where the link went and what to do if it does
   not arrive (email).
3. **Given** a newly signed-in artist who earlier joined the early-access list, **When** the studio
   opens, **Then** their artist name, picture and social handle are already filled in from what they gave,
   each editable, and confirming takes one action.
4. **Given** an artist with no songs, **When** they open the studio, **Then** the first-song upload
   is the only primary action and nothing pretends there is data.
5. **Given** an artist picks an audio file, **When** inspection finishes, **Then** title, artist,
   duration, sample rate, channels and an estimated tempo are filled from the file (tempo labelled as
   an estimate), all editable.
6. **Given** an artist has filled the details, **When** any rights confirmation or the AI-use answer
   is missing, **Then** submission is blocked and the missing item is named beside it.
7. **Given** a valid submission, **When** the upload runs, **Then** progress is shown in percent,
   and on success the artist lands on the song's page showing the stage "submitted" and what happens
   next.
8. **Given** the screening service is unavailable, **When** the song waits, **Then** the artist
   sees "paused: screening is not running yet, nothing is wrong with your song" and no verdict.

---

### User Story 2 - Join early access from the landing page (Priority: P1)

An artist (or creator) who is not ready to upload leaves their details so SONVORA can invite them.

**Why this priority**: recruitment is the launch; it must work even when sign-in setup is incomplete.

**Independent Test**: submit the artist form and the creator form on phone and desktop; each
replaces itself with a confirmation; the entry exists once, even after a second submission.

**Acceptance Scenarios**:

1. **Given** the artist form, **When** the visitor types their artist name, **Then** the credit-line
   preview updates live to show exactly how their credit will read in a video description.
2. **Given** the form, **When** submitted without the consent box ticked, **Then** it is refused
   with the reason next to the box; the box is never ticked in advance.
3. **Given** the same email submitted twice, **When** the second arrives, **Then** one entry exists
   and new non-empty fields fill blanks without erasing earlier answers.
4. **Given** too many submissions from one place, **When** the limit is reached, **Then** the
   visitor is told to try again later in plain words.
5. **Given** a creator, **When** they submit the creator interest form, **Then** they are told
   what to expect and that the catalog opens when reviewed music exists.

---

### User Story 3 - Know where a song stands and what to do (Priority: P2)

An artist with songs opens the studio and, for each song, sees its stage, what it means, and the
single thing they can do now, if anything.

**Why this priority**: without it the artist uploads once and never returns; uncertainty about a
private recording is the main fear.

**Independent Test**: seed one song in each stage for a test account; each shows the right label,
explanation and action; nothing shows a verdict that a person did not make.

**Acceptance Scenarios**:

1. **Given** songs in stages submitted, screening, paused, in review, changes requested, approved,
   live, declined and withdrawn, **When** the studio lists them, **Then** each shows its stage in
   words (not colour alone) and its next step.
2. **Given** a song with changes requested, **When** opened, **Then** the reviewer's note is shown
   and the artist can edit and resubmit.
3. **Given** a declined song, **When** opened, **Then** the reason is shown and an appeal can be
   started from the same screen.
4. **Given** a song's page, **When** the artist opens the journey, **Then** each step from upload to
   live is shown with its date when reached and "not yet" when not.
5. **Given** a song not yet live, **When** the artist changes creator permissions, **Then** the
   change is saved and confirmed; **Given** a live song with issued licences, **Then** the screen
   says existing licences keep their terms.
6. **Given** any song, **When** the artist deletes it and confirms, **Then** the recording and its
   record are removed and the list no longer shows it.

---

### User Story 4 - See if the music is helping (PULSE) (Priority: P2)

An artist sees, for a period they choose, who used their music, how much exposure that produced,
and whether it brought anyone back to them, with how each number was confirmed.

**Why this priority**: it is the reason to stay on SONVORA rather than a free library, but at launch
it will mostly be empty, so its empty state matters as much as its full one.

**Independent Test**: with no events the panel says nothing is recorded yet and shows no zeros
dressed as results; with test events the numbers match the counting rules exactly.

**Acceptance Scenarios**:

1. **Given** no recorded events, **When** the studio opens, **Then** the performance area explains
   what will appear once a creator uses a song, and no range picker or empty chart is shown.
2. **Given** events, **When** shown, **Then** unique creators and downloads are separate numbers.
3. **Given** two snapshots of the same video, **When** views are counted, **Then** the growth
   between them is counted, not their sum, and the video counts once.
4. **Given** mixed evidence, **When** shown, **Then** confirmed and creator-reported views are
   separated and each placement names how it was confirmed.
5. **Given** clicks to the artist's profile, **When** shown, **Then** they are labelled clicks,
   never followers or fans.

---

### User Story 5 - Manage account and leave cleanly (Priority: P3)

An artist edits their profile, signs out, or deletes their account and every recording.

**Why this priority**: required for trust and privacy law, used rarely.

**Independent Test**: edit a field and reload; sign out and confirm the studio is closed; delete an
account with one song and confirm the recording, song and profile are gone.

**Acceptance Scenarios**:

1. **Given** the account screen, **When** the artist edits artist name or social profiles and
   saves, **Then** the change persists and is confirmed.
2. **Given** a signed-in artist, **When** they sign out, **Then** they return to the landing page
   and the studio requires sign-in again.
3. **Given** the delete-account action, **When** the artist types the confirmation and confirms,
   **Then** all their recordings, songs and profile are removed and they are told so.

---

### User Story 6 - Read how data is handled (Priority: P3)

Anyone can read the privacy notice in plain language from every page footer and every consent box.

**Independent Test**: the notice is reachable in one tap from each form's consent box and states
what is collected, why, who sees it, how long it is kept and how to remove it.

**Acceptance Scenarios**:

1. **Given** any consent box, **When** its link is followed, **Then** the privacy notice opens at
   the relevant part.
2. **Given** the notice, **When** read, **Then** it names a contact for requests.

---

### Edge Cases

- Magic link opened twice, after expiry, or in a different browser: the studio explains the link
  no longer works and offers to send a new one with the email filled in.
- Already signed in and visiting the sign-in page: go straight to the studio.
- Session expires mid-upload: the file is not lost; the artist signs in again and the upload
  resumes from the start of the upload step with details kept.
- Offline: forms and uploads say "you are offline" and keep what was typed; retry works on return.
- Server error or rate limit on any action: plain message beside the action, input kept, retry.
- File over 50 MB, not audio, unreadable, or silent: refused before upload with the reason.
- File already uploaded by this artist (same content): refused, with a link to the existing song.
- File with no tags and an unhelpful name ("final_v3_MASTER(2).wav"): title cleaned to a sensible
  guess the artist can change.
- Tempo cannot be estimated: field left empty and optional, never filled with a guess shown as fact.
- Screening fails three times: song returns to "waiting for screening" for a person to look at,
  never declined.
- Artist closes the tab during upload: on return the song is either fully submitted or absent;
  never half-created.
- Reduced motion: every transition becomes an instant change or a fade under 150 ms.
- Keyboard only and screen reader: every action reachable in a logical order, stages and progress
  announced, focus moves to the new view's heading.
- 400px phone and 1280px desktop: no sideways scroll, no clipped words, tap targets at least 44px.

## Requirements *(mandatory)*

### Functional Requirements

**Landing and recruitment**

- **FR-001**: The landing page MUST state in its first screen what SONVORA does for an artist, that
  recordings stay private, and that people make review decisions, with exactly one primary action.
- **FR-002**: The landing page MUST explain the path in order: upload, private screening, a person
  reviews, creators use it with credit, PULSE shows where it went.
- **FR-003**: The landing page MUST show what stays the artist's (ownership, permissions, ability
  to remove) without claiming features that do not yet exist.
- **FR-004**: The artist early-access form MUST show a live preview of the artist's credit line as
  they type, and MUST collect artist name, email, a rights confirmation and consent; social handle
  and a song title are optional.
- **FR-005**: The creator interest form MUST collect only an email and consent.
- **FR-006**: Both forms MUST refuse submission without consent, MUST reject automated junk
  silently, MUST deduplicate by email without erasing earlier answers, and MUST limit repeated
  submissions per person and per network.
- **FR-007**: The landing page MUST NOT show artist names, songs, counts or testimonials that are
  not real and approved.

**Sign in**

- **FR-008**: Artists MUST be able to sign in with Google or with a one-time email link.
- **FR-009**: The sign-in page MUST show distinct states for idle, sending, link sent (naming the
  address), link expired or used, error, and already signed in (redirect to studio).

**Onboarding**

- **FR-010**: On first sign-in the studio MUST present the profile (artist name, picture, social profiles) prefilled from the
  account and any early-access entry, editable, with a visible step indicator, and MUST NOT ask for anything
  already known.

**Studio home**

- **FR-011**: The studio MUST list the artist's songs with stage in words, a one-line meaning and
  the next action, for the stages: submitted, screening, paused, in review, changes requested,
  approved, live, declined, withdrawn.
- **FR-012**: With no songs, the studio MUST show the first-song upload as its only primary action.
- **FR-013**: The studio MUST refresh song stages without a manual reload while a song is moving
  through screening.

**Upload**

- **FR-014**: Artists MUST be able to drop or pick one audio file (WAV, AIFF, FLAC, MP3, M4A/AAC,
  OGG) up to 50 MB; other files MUST be refused with the reason before any upload.
- **FR-015**: The file MUST be inspected on the artist's device before upload: content fingerprint,
  embedded title/artist/tempo/key/genre, duration, sample rate, channels and an estimated tempo
  labelled as an estimate.
- **FR-016**: A file whose fingerprint matches one of the artist's existing songs MUST be refused
  with a link to that song.
- **FR-017**: The details form MUST be prefilled from the file and the profile, all editable.
- **FR-018**: Submission MUST require every rights confirmation and an AI-use answer; creator
  permissions (online video, monetised video, commercial) MUST start unselected and be optional.
- **FR-019**: Upload MUST show progress, MUST keep details on failure, and MUST offer retry.
- **FR-020**: A song record MUST exist only once its recording is stored completely.

**Screening and review**

- **FR-021**: Every submitted song MUST be queued for screening automatically.
- **FR-022**: Screening results MUST be visible only to reviewers; the artist sees stage only.
- **FR-023**: Screening MUST never approve or decline; a finished screening moves the song to
  "in review", and unavailable screening shows "paused" with a plain explanation.
- **FR-024**: Reviewers MUST be able to set a song to approved, changes requested (with a note) or
  declined (with a reason); artists MUST NOT be able to set any of these themselves.

**Track detail**

- **FR-025**: Each song MUST have a page with its details, its journey from upload to live with
  dates, the reviewer's note or reason when present, and the actions valid for its stage.
- **FR-026**: Artists MUST be able to edit details and permissions while the stage allows, resubmit
  after changes requested, start an appeal after a decline, withdraw, and delete with confirmation.

**PULSE**

- **FR-027**: The studio MUST answer: who is using my music (unique creators, placements), how much
  exposure (views as snapshot growth, split confirmed vs reported), is it helping (clicks to the
  artist), for a chosen period.
- **FR-028**: PULSE MUST follow the constitution's counting rules (Principle V) exactly.
- **FR-029**: With nothing recorded, PULSE MUST say so and show no controls or charts for absent
  data.

**Account and privacy**

- **FR-030**: Artists MUST be able to edit their profile, sign out, and delete their account,
  which removes every recording, song and profile they own.
- **FR-031**: A privacy notice MUST be linked from every footer and consent box and MUST name a
  contact for requests.

**System states and access**

- **FR-032**: Every screen MUST have designed loading, empty, offline, expired-session,
  rate-limited and server-error states that keep the person's input.
- **FR-033**: Every screen MUST work by keyboard and screen reader, respect reduced motion, and pass
  the project's contrast, tap-size and overflow checks at 400px and 1280px.
- **FR-034**: Each screen MUST have exactly one filled primary action and use only the locked brand
  values.

### Key Entities

- **Early-access entry**: a person's interest (role artist or creator, artist name, email, optional
  social handle and song, rights confirmation, consent and the notice version agreed to). One per
  role and email.
- **Artist profile**: the signed-in artist's public-facing identity (artist name, picture,
  Instagram, TikTok, Spotify), filled from the account and early-access entry.
- **Song**: an artist's submission (catalog ID, title, genre, tempo, key, duration, file
  fingerprint, private recording location, AI-use answer, rights confirmations, creator
  permissions, stage, reviewer note, stage dates).
- **Screening job**: one attempt to screen a song (status, attempts, private report, engine
  version, error). Reports are reviewer-only.
- **Appeal**: an artist's request to reconsider a decline (song, message, status, dates).
- **Placement event** (PULSE): one recorded use of a song (kind: download, export, published video,
  audio match, click; creator; platform and video ID; cumulative views snapshot; evidence type;
  time).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least one real artist completes sign-in, profile, upload and sees the song in
  review (or paused with explanation) with no help from the team.
- **SC-002**: A first-time visitor can state what SONVORA does and that a person reviews songs
  after reading only the first screen (checked with 3 people, 3 of 3).
- **SC-003**: From signed in to song submitted takes under 3 minutes for a 5 MB file on a phone.
- **SC-004**: An artist types no information the product already had (zero repeated fields
  across early access, profile and upload).
- **SC-005**: 100% of screens pass the contrast, tap-size, overflow and motion checks at 400px
  and 1280px, and each has been looked at in screenshots.
- **SC-006**: Every security probe (visitor read, cross-artist read, self-approval, reading
  reports, writing measurement events, uploading into another artist's folder, reading another's
  recording) fails.
- **SC-007**: Zero fabricated items anywhere: every number, name and song on any screen traces to
  a real record or is an explicit empty state.
- **SC-008**: PULSE numbers on a fixed test set match hand-calculated values exactly.

## Assumptions

- Review decisions at launch are made by the owner's team directly in the database console; the
  review console is future work.
- Song stages "live", "declined" and appeals are added to the existing data model as part of this
  feature; "live" means approved and published by the artist's choice.
- PULSE events are recorded by trusted server processes only; at launch, none exist until the
  marketplace opens, so empty states are the common case.
- Screening runs on hardware the owner controls; while it is not running, songs show "paused".
- The owner supplies the privacy contact address, configures the site address and Google sign-in
  in the authentication settings, and adds an email sender for reliable sign-in links.
- Out of scope, listed as future: public marketplace and discover, public artist pages, creator
  accounts and downloads, licences, earnings and payouts, admin review console, notifications
  beyond sign-in email, CINEVORA integration.
