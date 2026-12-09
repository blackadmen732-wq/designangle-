# Implementation Plan: SONVORA Launch (artist recruitment and artist studio)

**Branch**: `claude/intelligent-bardeen-yjzfbx` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-sonvora-launch/spec.md`

## Summary

Finish and redesign the launch product: the recruitment landing page, sign-in, and the artist studio
(onboarding, home with PULSE, upload, song page, new account view), with every state the spec lists.
The working backend stays. It gains review outcomes (declined, live), reviewer notes, stage dates,
appeals and account deletion. The redesign follows Design Angle's method, which research.md
records:

- the credit line becomes the landing's hero object, typed live;
- the song's journey is the one visual idea shared by landing and studio;
- the studio uses the "context is the headline" and "facts as a row of numbers" patterns;
- one filled action per screen.

## Technical Context

**Language/Version**: HTML5, CSS (custom properties, `linear()` easing), ES2020 browser JavaScript;
PL/pgSQL (Postgres 17); TypeScript on Deno (edge function); Python 3.11 stdlib (worker)

**Primary Dependencies**: supabase-js 2.120.0 (vendored UMD); Geist and Geist Mono (Google Fonts);
no framework, no bundler

**Storage**: Supabase Postgres (project `papqmwzbsmssmknjkcnn`), private Storage bucket `recordings`

**Testing**:

- `node sonvora/pulse/pulse.test.js` and `python3 sonvora/workers/test_screening_worker.py`;
- a new `sonvora/tests/journey.js`: Playwright, real browser, the real database through a test
  account;
- new SQL probes in `sonvora/tests/rls-probes.sql`;
- Design Angle's `tools/check.js`, `tools/motion.js`, `tools/slop.js` (advice) and `tools/audit.js`.

**Target Platform**: evergreen browsers, phone first (400px), desktop (1280px); Vercel static
hosting

**Project Type**: static web app with a backend-as-a-service

**Performance Goals**: first screen readable under 2 s on 4G; on-device inspection of a 50 MB
file under 5 s; studio stages refresh within 30 s

**Constraints**:

- free tiers only;
- no privileged key in the browser;
- every table under RLS;
- recordings never public;
- one filled action per screen;
- locked brand values;
- reduced motion honoured.

**Scale/Scope**:

- launch cohort of tens of artists;
- 3 pages plus 6 studio views (profile, home, upload, song, account, sign-in states);
- 1 migration, 1 edge function, 1 worker.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan satisfies it | Status |
|---|---|---|
| I. Nothing Fabricated | The landing shows no catalog. Its journey and credit are built from the visitor's own typed name, with no invented data. PULSE empty state has no zeros-as-results. | Pass |
| II. Artist Control and Consent | All consent and permission boxes start unticked. "Live" is the artist's own action after approval. Permission changes show a note that existing licences keep their terms. | Pass |
| III. Private by Default | New tables (appeals) get RLS. State changes go through owner-checked security-definer functions. Recordings are deleted by the owner through Storage policies. Account deletion runs server-side as the user, with no service key in the browser. | Pass |
| IV. People Decide, Models Inform | Only reviewers (service role / console) set approved, changes_requested or declined. The worker can only reach in_review. Appeals are built in. | Pass |
| V. Honest Measurement | PULSE logic unchanged (11 tests). The UI labels views, creators and clicks exactly, with evidence badges. | Pass |
| VI. Design Through Design Angle | Brief updated per screen. check.js and motion.js at 400/1280 gate every page. The design-advisor agent critiques the screenshots, and slop.js is advice only. | Pass |
| VII. Don't Make People Think | Profile prefilled from the account and waitlist; upload prefilled from the file; sign-in email remembered for "send a new link". | Pass |
| VIII. Cost Discipline | No new services; Supabase and Vercel free tiers; design-advisor runs inside this session. | Pass |
| IX. Evidence Before Claims | Real-browser journey against the live database, RLS probes, and screenshots reviewed before deploy. Owner actions listed in quickstart. | Pass |

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-sonvora-launch/
├── plan.md              # This file
├── research.md          # Phase 0: design direction and technical decisions
├── data-model.md        # Phase 1: entities, stages, transitions
├── quickstart.md        # Phase 1: how to prove it works
├── contracts/
│   ├── database.md      # RPCs, grants, policies the browser relies on
│   ├── join.md          # early-access edge function
│   └── screens.md       # every screen, its job, states and one primary action
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
sonvora/
├── index.html  style.css  app.js  config.js     # landing (redesigned)
├── start.html                                   # sign-in (redesigned, all states)
├── privacy.html                                 # notice (contact slot)
├── build.js
├── brand/  vendor/
├── pulse/pulse.js  pulse/pulse.test.js
├── studio/
│   ├── index.html  studio.css  studio.js        # all views incl. new #account
│   ├── audio.js  client.js
├── supabase/
│   ├── migrations/20261207010000_review_outcomes_appeals_account.sql   # new
│   └── functions/join/index.ts
├── workers/screening_worker.py  test_screening_worker.py
└── tests/
    ├── journey.js       # new: real-browser journey, all stages
    └── rls-probes.sql   # new: attempts that must fail
brief/sonvora.md         # extended to studio screens
```

**Structure Decision**: single static web app in `sonvora/`, the existing layout; tests for it in
`sonvora/tests/`. No new top-level directories.

## Complexity Tracking

None.
