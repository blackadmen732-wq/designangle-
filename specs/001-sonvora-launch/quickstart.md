# Quickstart: proving SONVORA Launch works

Run each block from the repository root. Each one must exit 0 before deploy.

## 1. Logic tests

```bash
node sonvora/pulse/pulse.test.js
python3 sonvora/workers/test_screening_worker.py   # needs /home/user/verisound installed
```

## 2. Build and serve

```bash
node sonvora/build.js && (cd dist/sonvora && python3 -m http.server 8811)
```

## 3. Design Angle checks (both sizes, every page)

```bash
node tools/tokens.js
node tools/check.js dist/sonvora/index.html
node tools/check.js dist/sonvora/start.html
node tools/check.js dist/sonvora/privacy.html
node tools/motion.js dist/sonvora/index.html
node tools/slop.js dist/sonvora/index.html          # advice only
```

Then open `.check/` and the filmstrips in `.check/motion/` and look at every one.

## 4. Studio states without a live account

```bash
node sonvora/tests/journey.js --states
```

This renders every studio view and stage from fixture data at 400 and 1280 into
`.check/sonvora-states/`. The fixtures are clearly labelled test data, local only and never
deployed.

## 5. Real journey against the live project

```bash
node sonvora/tests/journey.js --live
```

What it does:

- signs in a throwaway test user and confirms the profile;
- uploads a generated WAV, checks the song appears as submitted, and checks the duplicate
  refusal;
- sets each review stage by SQL as a reviewer and checks the page and action;
- appeals, makes the song live, deletes it, then deletes the account.

Afterwards the counts of rows owned by the test user are all 0.

## 6. Security probes

Run `sonvora/tests/rls-probes.sql` through the Supabase SQL tool. Every probe must print `blocked`.

## Owner actions still needed for real users (not code)

1. Authentication → URL configuration:
   - Site URL `https://sonvora.vercel.app`;
   - redirect `https://sonvora.vercel.app/studio/`.
2. Google OAuth client: redirect `https://papqmwzbsmssmknjkcnn.supabase.co/auth/v1/callback`.
3. A custom SMTP sender, because the built-in mail is rate limited.
4. Run VERISOUND with its screening worker, plus `sonvora/workers/screening_worker.py`, on a
   machine you control.
5. A privacy contact address for `privacy.html#contact`.
