# Contract: screens and their states

Each screen lists:

- its job in one sentence;
- its one filled action;
- every state it must draw.

"Kept input" means whatever the person typed survives the error.

## / Landing

- **Job**: an independent artist leaves their name and email for early access.
- **Filled action**: Get early access.
- **Sections, in order**:
  1. **Hero** (black): headline, one line of support, and the credit line large in mono. An
     inline artist-name field types into the credit, then Get early access.
  2. **The song's journey**: five steps, labelled with the visitor's song or "Your song".
  3. **What stays yours**: four rows.
  4. **Early-access form**: name carried over from the hero, email, optional handle and song,
     rights, consent.
  5. **Making videos?** (black): email, consent, "Tell me when it opens" as an outline button
     in white. It is the only action on its black ground and is an outline, so the page keeps one
     filled button.
  6. **Footer**: privacy and sign in.
- **States**: idle; typing (credit updates); submitting; joined (form replaced by a confirmation
  that names the email); field errors (kept input); rate limited; offline; server error.

## /start.html Sign in

- **Job**: get into the studio.
- **Filled action**: Continue with Google.
- **States**:
  - idle;
  - sending link;
  - link sent ("Check {email}", with change email and resend after 60s);
  - link expired or used (email prefilled, Send a new link);
  - error;
  - offline;
  - already signed in (redirect).

## /studio/#profile Onboarding

- **Job**: confirm who you are.
- **Filled action**: Looks right.
- **States**: prefilled; missing name error; saving; saved (go home); offline; session expired.

## /studio/ Home

- **Job**: see where my songs are and what needs me.
- **Filled action**: Upload (or Upload your first song when empty).
- **Head**: "Artist Studio" label, then the artist name as the largest text.
- **Needs you**: songs in changes_requested or declined, listed first, with their action.
- **Your music**: rows of title, ID, stage in words and a 5-segment progress line.
- **How your music is doing**:
  - empty sentence; or
  - a row of three numbers (creators, confirmed views, clicks), with reported views beneath,
    placements with evidence badges, and a period switch only when data exists.
- **States**:
  - loading (skeleton rows, no spinner text flash);
  - empty;
  - songs;
  - a song moving (refresh every 30s);
  - offline;
  - session expired.

## /studio/#upload Upload

- **Job**: submit one song with its rights.
- **Filled action**: Submit song.
- **Steps on one page**:
  1. Pick: drop zone, then on-device reading.
  2. Details: title and facts from the file (tempo marked "estimated"), genre.
  3. Rights: two boxes.
  4. AI use: three radios.
  5. Permissions: four boxes, unticked.
- **States**:
  - reading;
  - refused (too big, not audio, unreadable, duplicate with link);
  - uploading (percent);
  - upload failed (retry, kept details);
  - missing answers named;
  - submitting;
  - submitted (go to song page);
  - offline;
  - session expired (details kept).

## /studio/#song/{id} Song page

- **Job**: know where this song is and do the one thing it needs.
- **Filled action**, by stage:
  - changes_requested: Resubmit;
  - declined: Appeal;
  - approved: Make it live;
  - other stages: none.
- **Journey**: Uploaded → Screened privately → Reviewed by a person → Live for creators. Each
  step shows its date or "not yet", and a paused note where it applies.
- **Below the journey**:
  - reviewer note when present;
  - details and permissions (editable while allowed, with a licence note when live);
  - quiet text actions: withdraw and delete, each confirmed.
- **States**: each stage; saving; saved; appeal sent; deleting; offline; not found.

## /studio/#account Account

- **Job**: change my details or leave.
- **Filled action**: Save.
- **Contents**: profile fields, email (read only), sign out (text), and a separated delete area.
  The delete button is an outline in an error colour and asks the person to type DELETE.
- **States**: saved; deleting (progress through recordings); deleted (return to the landing with
  a message); error.

## /privacy.html

- **Job**: read how data is handled.
- **Filled action**: none.
- **Contents**: anchors for #early-access, #studio and #contact.

## Everywhere

- 400 and 1280 wide;
- keyboard order follows the reading order;
- focus moves to the new view's heading;
- reduced motion;
- tap targets 44px or more;
- inputs at 16px.
