# Data Model: SONVORA Launch

Existing tables (migration `20261206161413_sonvora_core.sql`) are kept; changes are marked **new**.

## waitlist (unchanged)

One row per email (case-insensitive). Fields:

- role: artist | creator;
- email, artist_name; handle and song (optional);
- rights_confirmed, privacy_consent_at, privacy_version, submissions;
- timestamps.

Readable only by the service role, written only by the `join` edge function.

## profiles

One per auth user, created by trigger and prefilled from the account metadata and the waitlist.
Fields: artist_name, avatar_url, instagram, tiktok, spotify.

The owner can read and update their own row.

## tracks

| Field | Notes |
|---|---|
| id | `SON-` + 5 digits from a sequence |
| owner | auth user; cascade delete |
| title, genre, bpm, musical_key, duration_s, sample_rate, channels | from the file, editable while not live |
| file_path, file_sha256 | `{uid}/{sha}.{ext}`; unique per owner and sha |
| writes_composition, owns_recording | must both be true to insert |
| ai_use, ai_use_note | none, assisted or generated |
| allow_online_video, allow_monetized, allow_commercial, publish_requested | default false |
| status | **extended**: submitted, screening, in_review, changes_requested, approved, live, declined, withdrawn |
| reviewer_note | **new**: the reviewer's request or reason; artists can read it, not write it |
| reviewed_at, live_at | **new**: set by trigger on status change |
| created_at, updated_at | |

### Stage transitions

```text
submitted ──worker──> screening ──worker──> in_review
     ^                    │ (3 failures)           │
     └──── worker ────────┘                        │ reviewer
                                                   ├──> approved ──artist make_live──> live
                                                   │        ^────artist unpublish──────┘
                                                   ├──> changes_requested ──artist resubmit──> in_review
                                                   └──> declined ──artist appeal──> (appeal row; reviewer may move to in_review)
any stage except live and declined ──artist withdraw──> withdrawn
```

- The worker writes only submitted, screening and in_review.
- Reviewers (console or service role) write approved, changes_requested and declined, plus the
  reviewer_note.
- Artists write stage only through the functions in [contracts/database.md](contracts/database.md).

### What "paused" means

Paused is not a status. It is shown when the song is `submitted` and its latest screening job is
`failed`, or is `queued` with a recorded error.

## screening_jobs (unchanged)

Fields: status (queued, running, done, failed), attempts, error, report, engine_version and
timestamps.

Artists can read only id, track_id, status and the timestamps. The error is exposed through the
**new** `my_screening_state()` function as a boolean `waiting_on_service`, never as raw text.

## appeals (new)

| Field | Notes |
|---|---|
| id | bigint identity |
| track_id | references tracks, cascade |
| owner | auth user |
| message | 10–2000 chars |
| status | open, upheld or overturned |
| created_at, decided_at | |

- One open appeal per track.
- Insert only via `appeal_track`.
- The owner can select their own rows.

## pulse_events (unchanged)

Written by trusted servers only; owners read their own. Kinds:

- download, export, video_published, audio_match, click.

The rest of the fields:

- creator_id, platform, video_id, views_cumulative;
- evidence: audio_match, owner_verified, cinevora, reported;
- occurred_at.
