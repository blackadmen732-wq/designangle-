---
description: "Tasks for SONVORA Launch"
---

# Tasks: SONVORA Launch (artist recruitment and artist studio)

**Input**: `specs/001-sonvora-launch/` (plan, spec, research, data-model, contracts, quickstart)

**Tests**: requested by the constitution (Principle IX). The tests are:

- the real-browser journey;
- the RLS probes;
- Design Angle checks.

**Format**: `- [ ] Tnnn [P?] [USn?] description with file path`

## Phase 1: Setup

- [ ] T001 Commit Spec Kit scaffolding and the constitution: `.specify/`, `.claude/skills/speckit-*`, `specs/001-sonvora-launch/`
- [ ] T002 [P] Extend the brief to every screen. In `brief/sonvora.md`, record each screen's job and its one filled action, taken from `contracts/screens.md`.

## Phase 2: Foundational (blocks US1–US5)

- [ ] T003 Write the migration `sonvora/supabase/migrations/20261207010000_review_outcomes_appeals_account.sql`. It must:
  - extend `data-model.md` tracks.status with live and declined;
  - add tracks.reviewer_note and tracks.reviewed_at / tracks.live_at, with a trigger setting them;
  - widen the update policy to the stages in `contracts/database.md`;
  - create `appeals` (`data-model.md` appeals.message, appeals.status) under RLS;
  - add the functions make_live, unpublish, withdraw_track, resubmit_track, appeal_track and delete_my_account;
  - add the function my_screening_state() (`data-model.md` screening_jobs.waiting_on_service).
- [ ] T004 Apply T003 to project papqmwzbsmssmknjkcnn and run the security advisor
- [ ] T005 [P] Write `sonvora/tests/rls-probes.sql`, covering every "Must fail" line in `contracts/database.md`. Run it; every probe prints `blocked`.
- [ ] T006 [P] Add the shared `net()` error and offline helper and the focus-on-view helper to `sonvora/studio/studio.js` (research T5)
- [ ] T007 Rebuild the shared visual base in `sonvora/style.css`:
  - type scale per research D5;
  - the locked colours;
  - a black-ground section style;
  - button styles: one filled, plus outline and text.

**Checkpoint**: foundation ready.

## Phase 3: User Story 1, first visit to a song in review (P1) — MVP

**Goal**: sign in, confirm profile, upload, then see the song's stage. **Independent test**:
quickstart step 5, first half.

- [ ] T008 [US1] Redesign the sign-in page with every state from `contracts/screens.md` (sent, expired or used link with the email remembered, error, offline, already signed in) in `sonvora/start.html` and `sonvora/studio/studio.css`
- [ ] T009 [US1] Redesign the onboarding profile view `#v-profile` in `sonvora/studio/index.html` and `sonvora/studio/studio.css`
- [ ] T010 [US1] Redesign the studio home head and song rows in `sonvora/studio/index.html`, `studio.js` and `studio.css`:
  - "context is the headline" with the artist name;
  - a "Needs you" group;
  - stage in words plus the 5-segment line, using `data-model.md` tracks.status and "paused".
- [ ] T011 [US1] Redesign upload (pick, reading, refusals, details, rights, AI use, permissions, progress, retry, keep details on session expiry) in `sonvora/studio/index.html`, `studio.js` and `studio.css`
- [ ] T012 [US1] Build the song page journey with dates from `data-model.md` tracks.reviewed_at, tracks.live_at and the screening_jobs timestamps, in `sonvora/studio/studio.js`

## Phase 4: User Story 2, join early access (P1)

**Independent test**: submit both forms at 400 and 1280; the confirmation replaces each form.

- [ ] T013 [P] [US2] Redesign the landing per research D1–D3 and `contracts/screens.md`:
  - black hero with the large live credit and an inline name field;
  - the song's journey;
  - What stays yours;
  - the form continuing from the hero name;
  - Making videos? with an outline button.

  Files: `sonvora/index.html` and `sonvora/style.css`.
- [ ] T014 [US2] Wire the hero name into the credit, the journey label and the form, and add offline and error states, using the fields in `contracts/join.md`, in `sonvora/app.js`

## Phase 5: User Story 3, know where a song stands (P2)

**Independent test**: one song per stage, set by SQL; each shows its label, its meaning and its action.

- [ ] T015 [US3] Add the stage actions to the song page in `sonvora/studio/studio.js`:
  - resubmit (changes_requested), appeal form (declined), make live and unpublish (approved/live);
  - withdraw and delete with confirmation;
  - permission editing with the licence note when live.
- [ ] T016 [US3] Show `data-model.md` tracks.reviewer_note on the song page and in "Needs you", in `sonvora/studio/studio.js`

## Phase 6: User Story 4, PULSE (P2)

**Independent test**: with no events, one sentence and no controls; with fixture events, the
numbers match `pulse.test.js`.

- [ ] T017 [US4] Redesign the performance block as a row of three peer numbers, reported views beneath, placements with evidence badges, and the period switch only with data, in `sonvora/studio/studio.js` and `studio.css`

## Phase 7: User Story 5, account (P3)

- [ ] T018 [US5] Add the `#account` view (profile fields, read-only email, sign out, delete area with typed DELETE) in `sonvora/studio/index.html`, `studio.js` and `studio.css`
- [ ] T019 [US5] Delete the artist's recordings through Storage, then call delete_my_account, then sign out to the landing with a message, in `sonvora/studio/studio.js`

## Phase 8: User Story 6, privacy (P3)

- [ ] T020 [P] [US6] Add anchors #early-access, #studio and #contact (a contact slot marked for the owner) to `sonvora/privacy.html`, and point each consent link at its anchor

## Phase 9: Polish and proof

- [ ] T021 Write `sonvora/tests/journey.js`:
  - `--states` renders every studio view and stage from local fixtures into `.check/sonvora-states/`;
  - `--live` runs the real journey and cleans up.
- [ ] T022 Run quickstart steps 1–4. Open every screenshot and filmstrip and fix what is broken.
- [ ] T023 Get a design-advisor critique of the landing and the studio screenshots, apply the right points, and record the rejected ones with their reasons in `specs/001-sonvora-launch/research.md`
- [ ] T024 Run quickstart steps 5–6 against the live project and confirm the test data is gone
- [ ] T025 Commit, push, and deploy to the Vercel project sonvora; then verify the live pages load without console errors

## Dependencies

- Setup → Foundational (T003–T007) → US1 and US2 (they can run in parallel; US2 only touches
  the landing) → US3 → US4 → US5 and US6 (parallel) → Polish.
- T004 depends on T003; T005 depends on T004; T015, T018 and T019 depend on T004.

## Parallel examples

- After T007: T008–T012 (studio) alongside T013–T014 (landing).
- T005 alongside T006 and T007.
- T020 any time.

## Implementation strategy

MVP is US1 + US2: the launch milestone plus recruitment. Ship after Phase 4 if needed. US3–US6
add trust and control, and Polish proves it all.
