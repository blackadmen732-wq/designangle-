# Contract: what the browser may do in the database

All calls use the publishable key plus the signed-in user's session. Every function is
`security definer` and has `search_path = ''`. Each checks `auth.uid()` and raises
`insufficient_privilege` or `check_violation` on a wrong owner or a wrong from-stage.

| Call | Allowed when | Effect |
|---|---|---|
| `select` profiles (own) | signed in | read own profile |
| `update` profiles (own) | signed in | artist_name, instagram, tiktok, spotify |
| `insert` tracks | owner = me, status submitted, both rights true, file in my folder | creates song; trigger queues screening |
| `update` tracks (own) | status in submitted, in_review, changes_requested, approved | title, genre, bpm, musical_key, permissions, publish_requested, ai_use_note |
| `rpc make_live(p_track)` | status approved | status → live, live_at = now() |
| `rpc unpublish(p_track)` | status live | status → approved |
| `rpc withdraw_track(p_track)` | status not in live, declined, withdrawn | status → withdrawn; open jobs removed |
| `rpc resubmit_track(p_track)` | status changes_requested | status → in_review |
| `rpc appeal_track(p_track, p_message)` | status declined, no open appeal | inserts appeal |
| `select` my_screening_state | own tracks | track_id, job status, waiting_on_service, timestamps |
| `rpc delete_my_account()` | no objects left under `recordings/{uid}/` | deletes auth user; everything cascades |
| storage `recordings/{uid}/*` | own folder | upload, read, delete own files |

## Must fail (probed in `sonvora/tests/rls-probes.sql`)

- An anonymous visitor reads any table.
- An artist reads another artist's profile, tracks, jobs or appeals.
- An artist updates `status` or `reviewer_note` directly.
- An artist inserts a track as approved or live, or points it at another folder.
- An artist reads `screening_jobs.report` or `.error`.
- An artist calls `make_live` on a song that is not approved, or on another artist's song.
- An artist writes `pulse_events`.
- An artist calls `delete_my_account` while recordings remain.
