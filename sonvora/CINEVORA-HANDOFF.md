# SONVORA → CINEVORA handoff

A creator who found a song on SONVORA should never have to find it again in CINEVORA. This is the
contract between the two. SONVORA's side is built (`cinevora.js`, `listen` function). CINEVORA's side is
described here for when its project-creation entrance exists.

## When SONVORA offers CINEVORA

| Moment | What the person sees | `place` |
|---|---|---|
| After a download, under the credit | "You've found your sound. Now create." with **Create with this song** (before launch: **Get early access**) and "Keep discovering music" | `download` |
| After choosing a part and hearing it to the end, or copying its times | One quiet line: **CINEVORA · Bring this moment to life** | `highlight` |
| Menu and footer of every public page | **CINEVORA** | `menu` / `page` |

Never while music plays, never before or in the way of the download, never as a pop-up.
Not built because SONVORA has none yet: sound-effect downloads and sound collections.

## The link

Before launch (`config.js` → `cinevora.url` empty) every moment links to SONVORA's own `cinevora.html`,
which shows the song and part the person brought and keeps them with the early-access sign-up.

After launch (`cinevora.url` set to an `https://` address) the same moments link straight to CINEVORA:

```
https://<cinevora>/?source=sonvora&track=SON-00421&start=48&end=78&licence=LIC-1A2B3C4D&place=download
```

| Parameter | Meaning | Present |
|---|---|---|
| `source` | always `sonvora` | always |
| `track` | the SONVORA song id | always from a song |
| `start`, `end` | the chosen part, whole seconds | when the person chose one |
| `licence` | the licence id from their download | after a download only |
| `place` | which moment they came from | always |

**Nothing in the link is trusted.** It carries no recording, no address of a recording and no claim of
permission. Anyone can edit a link.

## What CINEVORA does with it

1. **With a licence** (they downloaded): CINEVORA's server calls SONVORA:

   ```
   POST https://papqmwzbsmssmknjkcnn.supabase.co/functions/v1/listen
   { "action": "licence", "licence": "LIC-1A2B3C4D" }
   ```

   The answer, only if that licence was really issued and the song is still live:

   ```json
   { "licence": "LIC-1A2B3C4D", "issued_at": "…", "track": "SON-00421", "title": "First Light",
     "artist": "Nora Vale", "artist_page": "https://sonvora.vercel.app/artist.html?a=nora-vale",
     "bpm": 120, "duration_sec": 186, "terms": { "uses": ["online_video"], "attribution_required": true },
     "url": "<a link to the recording that expires in 10 minutes>", "expires_in": 600 }
   ```

   CINEVORA imports the recording from `url`, puts `start`–`end` on the timeline (checked against
   `duration_sec`), attaches the credit and the licence's own `terms`, and never offers a use the terms
   do not include. `404` means no such licence; `410` means the song is no longer live.

2. **Without a licence** (they came from a chosen part, before downloading): CINEVORA shows the song from
   `public_song` and asks them to download it on SONVORA first, so a licence with the artist's terms
   exists. CINEVORA never fetches a recording without a licence.

3. **Activation.** When CINEVORA reports which handoffs became projects, SONVORA will count them in
   `cinevora_funnel`. Until then the owner's view shows seen, clicks and sign-ups only, never an estimate.

## How it is counted

`cinevora_funnel` (stage `seen` or `click`, `place`, `track_id`, time) and CINEVORA sign-ups in
`waitlist` (with `source_track`, `source_place`, `source_start`, `source_end`), summed per day in the
`cinevora_funnel_daily` view for the owner.

- It is not an artist's PULSE event and is never shown to artists as their numbers.
- Nothing that orders or ranks songs reads it.
- No visitor identifier is stored. "Seen" is sent once per moment per tab.

## Still to do on CINEVORA's side

- A public entrance that accepts this link (today CINEVORA's front end replays one recorded run and
  has no project creation).
- Import from `url` into a project's audio timeline, with the credit and terms attached.
- Report activations back to SONVORA.

## Usage rights and credits (added 9 December 2026)

- **Permission is a filter.** CINEVORA makes AI-generated video, so it may only import a song whose
  artist allows *AI-generated visuals* (`allow_ai_visuals`, see `rights.js`). SONVORA only offers the
  CINEVORA moment after a download whose licence covers `ai_visuals`, and the page's carried song
  says so when it is not allowed. CINEVORA must check again itself: call `listen` with
  `{ action: "licence", licence }` and import only if `terms.uses` includes `ai_visuals`. Never
  rank around it: a perfect match without the permission is excluded, not demoted. The same rule
  applies to any future recommender (RESONANCE is not in this repository yet).
- **Credits travel with the export.** The `licence` reply now carries `credits` (Instagram,
  YouTube, TikTok lines) and `attribution_required: true`. CINEVORA writes them into every export's
  description or end card. They name the artist and SONVORA and end with the song's tag
  (`#SON00421`). They cannot be removed by the artist or the creator.
- **Never allowed:** AI model training, voice cloning, redistributing the recording on its own.
  CINEVORA must not keep the audio beyond the project it was imported into.
