<!--
Sync Impact Report
- Version change: template (unversioned) → 1.0.0
- Principles defined (all new):
  I. Nothing Fabricated
  II. Artist Control and Consent
  III. Private by Default
  IV. People Decide, Models Inform
  V. Honest Measurement (PULSE)
  VI. Design Through Design Angle
  VII. Don't Make People Think
  VIII. Cost Discipline
  IX. Evidence Before Claims
- Added sections: Product Boundaries; Quality Gates and Workflow; Governance
- Removed sections: none
- Templates: plan/spec/tasks templates read this file at runtime; no edits required
- Deferred TODOs: none
-->
# SONVORA Constitution

SONVORA is a human-first marketplace for independent music. Artists share original music;
creators use it free for the uses the artist approved, with automatic credit; PULSE measures
where the music goes; VERISOUND screens submissions privately; CINEVORA is the paid creative
tool built on top. This constitution binds every specification, plan, task and line of code.

## Core Principles

### I. Nothing Fabricated

- No invented artists, tracks, statistics, social connections, screening results, earnings,
  testimonials or claims of finished functionality, in the product, its copy, its seed data
  or its demos shown as real.
- An empty state says plainly that nothing is recorded yet; it never fills the gap with
  placeholders that look like data.
- A feature that is not built is labelled as coming, or not shown.

Rationale: the marketplace sells trust between artists and creators; one fake number spends it.

### II. Artist Control and Consent

- Consent boxes, permissions and licence options are never pre-selected.
- Nothing an artist uploads becomes public until the artist explicitly approves it and a
  person has reviewed it.
- Artists can change permissions at any time; a licence already issued keeps the terms it
  was issued under.

### III. Private by Default

- Row-level security is enabled on every table; a table without policies is unreadable by
  clients by design, and that is documented.
- Original recordings live in private storage and are never served from public URLs.
- Privileged keys (service role, API tokens) exist only on servers and workers, never in a
  browser bundle or the repository.
- Connected-account tokens are encrypted at rest; listener and creator identities are never
  exposed to other users beyond what they chose to publish.
- Private artist data is never used for research or model training without separate,
  explicit consent.

### IV. People Decide, Models Inform

- VERISOUND evidence never approves or rejects a submission on its own; automatic rejection
  stays off.
- Missing, failed or uncertain screening leaves the song unverified and in a person's queue;
  the artist sees "waiting" or "paused", never a verdict that was not made.
- Every decision against an artist can be appealed, and the screen says how.

### V. Honest Measurement (PULSE)

- Downloads, exports, published videos and audio matches are distinct events and are never
  added together.
- Unique creators are counted separately from downloads.
- A video counts once, deduplicated by platform and video ID.
- Views are the difference between cumulative snapshots, never their sum.
- Views are not people and clicks are not followers; the interface never implies otherwise.
- Every placement shows how it was confirmed (audio match, owner verified, CINEVORA,
  creator reported).

### VI. Design Through Design Angle

- Every screen starts from a filled brief (`brief/sonvora.md`) and from what the person on
  that screen is trying to do.
- Locked identity: the approved SONVORA logo, black #080808, white #FFFFFF, #F5F5F5 and
  Geist (Inter as fallback). No sparkles, decorative gradients or oversized cards.
- One primary (filled) action per screen.
- Examples teach structure, never appearance.
- `tools/check.js` and `tools/motion.js` MUST pass at 400 and 1280 wide, and the screenshots
  and filmstrips MUST be looked at, before a screen is called done.
- `tools/slop.js` is advice only; a change for taste needs a reviewer's notes.

### VII. Don't Make People Think

- Never ask for information the product already has. Fill it from the account, the file's
  own metadata or earlier answers, and keep every filled value editable.
- Each screen answers what the person came to do before anything else.
- Errors say what happened and what to do next, in plain words, next to the field.

### VIII. Cost Discipline

- Free tiers only. No paid services, cloud resources, GPU time, datasets or domains without
  the owner's explicit approval for that specific spend.
- The repository stays private. Other products' infrastructure (for example PaperCinema's
  database) is never touched.

### IX. Evidence Before Claims

- Every feature ships with local tests and is exercised against the real system (real
  database, real policies, real browser) before it is reported as working.
- Security rules are proved by probes that try to break them, not by reading the policy.
- Limitations and outstanding owner actions are written down and reported, not hidden.

## Product Boundaries

- Stack: static HTML, CSS and vanilla JavaScript built by `sonvora/build.js`, served by
  Vercel; Supabase (Postgres, Auth, Storage, Edge Functions) in the dedicated `sonvora`
  project; the VERISOUND API and `sonvora/workers/screening_worker.py` run on hardware the
  owner controls.
- Launch stage is artist recruitment and the artist studio. The public marketplace stays
  closed until real, reviewed music exists to fill it; it is never seeded with fake catalog.
- Shared design values come from `tokens/tokens.css`; no stylesheet sets its own scale.

## Quality Gates and Workflow

- Spec Kit order: constitution → specify → clarify → plan → tasks → analyze → implement.
  A plan's Constitution Check lists each principle above and how the plan satisfies it.
- Before deploy: `node sonvora/pulse/pulse.test.js`, `python3 sonvora/workers/test_screening_worker.py`,
  `node tools/tokens.js`, `node tools/check.js` and `node tools/motion.js` on every changed
  page, plus a real-browser journey for any changed flow.
- Database changes ship as migrations in `sonvora/supabase/migrations/` and are followed by
  RLS probes and the Supabase security advisor.
- Deploys go to the Vercel project `sonvora` from the development branch only after the
  gates pass.

## Governance

This constitution overrides other practice in this project. Amendments are made through
`/speckit-constitution`, state their reason, and bump the version: MAJOR for removing or
redefining a principle, MINOR for a new principle or materially expanded rule, PATCH for
wording. Every spec, plan and review checks compliance; a violation is fixed or the
constitution is amended first, never ignored. Runtime design guidance lives in `CLAUDE.md`
and `.claude/skills/design/SKILL.md`.

**Version**: 1.0.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-07
