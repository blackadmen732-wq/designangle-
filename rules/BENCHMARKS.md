# Benchmarks: does Design Angel make a model design better?

Kept as they happened, negative results included. Scores are out of 10
from blind reviewers (Sonnet) who did not build the screens; tokens are
per screen, as reported by each run.

## Summary

| Round | What Haiku had | Haiku with it | Haiku alone | Opus alone | Tokens, with vs alone |
|---|---|---|---|---|---|
| 0 (same invoicing brief, all dark glass) | the repo | 6.5 | n/a | 7.5 | similar |
| 0b (new brief, still dark glass) | the repo plus a copied example | 6.5 | n/a | 6.5 (same reviewer) | similar |
| 1 (two unseen briefs) | the dark glass style and tools | 5.4 | 7.35 | 8.3 | 216k to 231k vs 210k to 227k |
| 2 (three unseen briefs) | a style-free process, all checks, self-repair | 6.65 | 7.5 | 8.3 | 211k to 251k vs 210k to 227k |
| 3 (same three) | breakage checks only, repairs from a blind reviewer | 6.45 | 6.98 | 8.27 | about 480k vs about 215k |

Rounds 0 and 0b only looked like progress because every screen was in the
house style. On unseen briefs nothing in the repo beat Haiku alone, and
Opus alone led every round by more than a point. Reviewers move about half
a point between rounds on the same screens.

What changed because of this: no house look (dark glass is a preset);
taste checks are advice, only breakage blocks; layout decisions, extra
review passes and regeneration are optional and off by default.

## Next tests: isolated components, not whole apps

A whole screen costs about 200k tokens per agent call and mixes everything
together. Test motion and interaction in isolation instead, one small part
per run: a product opening into its detail (shared element), a bottom sheet
that follows the finger, a swipe or drag gesture, moving between steps and
back, a microinteraction (add to cart, favourite, switch). Compare a model
with and without the motion skill on the same part, blind. Keep a part only
if it measurably helps.

# Round details

## Round 1, 28 November 2026: with and without Design Angel

Two briefs no part of the engine was built for (a yoga studio's week, a
music app's home), desktop, 1440 x 900. Three builds each: Haiku with the
repo (Fast mode), Haiku alone, Opus alone. One blind reviewer (Sonnet) who
did not build any of them scored the renders with tools/critic.md.

| Build | Yoga | Music | Mean | Tokens (each) | Time |
|---|---|---|---|---|---|
| Haiku + Design Angel | 5.3 | 5.5 | 5.4 | 216k, 231k | 153 s, 155 s |
| Haiku alone | 7.1 | 7.6 | 7.35 | 227k, 215k | 154 s, 130 s |
| Opus alone | 8.2 | 8.4 | 8.3 | 223k, 203k | 317 s, 183 s |

Result: the engine made Haiku worse by about two points. The reviewer's
reason for both engine builds: "a generic dark template that says little
about the business"; the yoga brief asked for calm, and the engine made
it black. Both bare builds chose their own look (light paper and sage for
the yoga studio; a waveform table for the music app).

Root cause, as far as two briefs show: the desktop style imposes one look
(dark glass, streaks, a white pill button) and a sparse layout on every
brief. It helps when the brief is that look (the Cinema screens) and hurts
when it is not. One disclosed change was made after seeing a held-out
brief and before any build: decide.js learned the words "ways in".

Two briefs and one reviewer is a small sample. It is enough to say the
engine does not beat Opus alone today, and does not even beat Haiku alone.

## Round 2: the process without the style

The same two briefs plus a third (a bike workshop's day), all unseen.
Haiku followed a short, style-free process instead: choose the look from
the brief, type and colour rules, render, run tools/check.js and
tools/slop.js, critique the screenshot, one repair pass. Haiku alone and
Opus alone were built for the new brief too. Two blind reviewers (Sonnet,
different prompts) scored all nine.

| Build | Yoga | Music | Bikes | Mean (two reviewers) | Tokens | Time |
|---|---|---|---|---|---|---|
| Haiku + process | 6.4 / 6.5 | 6.8 / 7.0 | 6.7 / 6.5 | 6.65 | 211k to 251k | 2 to 5 min |
| Haiku alone | 7.2 / 7.5 | 7.4 / 8.0 | 7.5 / 7.5 | 7.5 | 210k to 227k | 2 to 2.5 min |
| Opus alone | 8.2 / 8.0 | 8.0 / 8.5 | 8.4 / 8.5 | 8.3 | 203k to 223k | 3 to 5 min |

The two reviewers agreed within half a point on every screen.

Result: the process also made Haiku worse, by almost a point, and took
longer. What the repairs did: they followed the checks (no text under 12px,
no badges, spacing on the grid), and the reviewers marked the results
plainer ("empty pill artifacts", "a web page, not a tool"). The checks and
the reviewers disagree: Opus's yoga screen, the reviewers' best, fails
tools/check.js (10.5px labels) and scores 70 on tools/slop.js.

What this shows: today nothing in this repo makes a model design better on
an unseen brief. Opus alone is about 0.8 above Haiku alone. The automatic
checks are useful for real breakage (clipping, overlap, contrast) but
their taste rules push away from what reviewers like, so they should not
drive repairs.

## Round 3: checks for breakage only, repairs from a blind reviewer

Same three briefs. Haiku chose the look from the brief, built, and fixed
only what tools/check.js failed (cut-off words, overlap, contrast, edges).
A blind reviewer then wrote three concrete fixes per screen and Haiku made
them. Two blind reviewers re-scored all nine, Haiku alone and Opus alone
included, in a new order.

| Build | Yoga | Music | Bikes | Mean (two reviewers) | Tokens per screen |
|---|---|---|---|---|---|
| Haiku + breakage checks + reviewer repairs | 6.3 / 6.0 | 6.2 / 6.0 | 7.2 / 7.0 | 6.45 | about 480k (build, a third of the critic, repair) |
| Haiku alone | 6.6 / 5.5 | 7.8 / 8.0 | 7.0 / 7.0 | 6.98 | about 215k |
| Opus alone | 8.1 / 8.5 | 8.0 / 8.5 | 8.0 / 8.5 | 8.27 | about 215k |

Haiku alone scored 7.5 in round 2 and 6.98 here, from the same screens:
the reviewers move about half a point between rounds. So round 3 is about
level with Haiku alone, at a little over twice the tokens. Opus alone led
every round by more than a point.

## Where the tokens go (from the runs above; no new builds)

Every agent call cost 190k to 250k tokens, whatever it did: a reviewer that
worked for 11 seconds used 200k; a repair that made one edit used 203k; a
build with 48 steps used 251k. About 190k of each call is the agent's fixed
starting context in this environment (instructions and tool definitions),
not the design work. Reading Design Angel added about 10k per build. So:

- the cost of a pipeline is mostly its number of agent calls;
- a separate critic and a separate repair call each add about 200k;
- one reviewer scoring many screens at once costs the same as one screen.

Cheapest shape: build, check, look and repair in one call; review screens
in batches. Outside this environment the fixed part may be smaller; it was
not measured.

## Layouts: counter against studio, 2 December 2026

The question: does a new layout earn its place? `counter` (the phone number
as the first button, the hours and the services with prices on the first
screen, a call bar on phones) against `studio` (the carousel), on the same
HVAC content, the same theme and the same photographs. Only the layout
differed.

Two blind reviewers (Sonnet, fresh, images only: desktop and phone, first
screen and scrolled), with this repo's critic prompt and weights
(`tools/critic.md`, `tools/critic.json`) and the brief "a homeowner whose
heating has just stopped, deciding whether to call". Neither was told which
version was new. The second saw them in the opposite order, so a preference
for whichever came first would cancel out.

| Reviewer | Order | studio | counter | Would ship |
|---|---|---|---|---|
| 1 | studio first | 5.6 | 6.9 | counter |
| 2 | counter first | 5.7 | 6.2 | counter |
| Mean | | 5.65 | 6.55 | |

Usability drove it: 3 and 5 for studio, 9 and 8 for counter ("A shows no
phone number at all, only Book a visit and Get a quote"). On craft studio did
better: reviewer 1 gave studio the higher identity score (6 to 5), and both
named its arched photograph and circular details as more crafted than
counter's plain rounded photo.

Decision: keep `counter`, for trades a visitor calls in a hurry; the HVAC
example now uses it. It is not a new default. One brief, two reviewers and
one model family is a small sample, and this file has seen reviewers move
half a point between rounds. A gain of about 0.9, in the same direction in
both orders, is enough to keep a layout, but not enough to say it is better
for a restaurant or a salon. That would need its own test.

Fixed from the reviews before keeping it: a two-line service name pushed its
price out of line with the others (prices now sit at the bottom of each
cell). Noted and not fixed: both reviewers said a smart-thermostat photo
says little about repair work. That is a photography choice for each client
(`DESIGN.md`, Photography), not a layout. Reviewer 2 also saw a large empty
block in the phone screenshot of the sideways "Six ways" section, in both
versions. It is the pinned section caught part-way through its scroll, and
it needs a look of its own.

## Making counter look paid for, 2 December 2026

The owner's verdict on counter as shipped above: it works, but "nobody will
pay for that, it's just an average AI website". The reviewers had put it at
6.2 to 6.9, under the "solid professional" 7. The redesign kept every word
and the job, and changed the art direction: Geist with its mono cut (the
`precision` pairing), a cool paper ground, the brand blue spent on the call
button, a glass card on the photograph with a live "Open now" status and a
24-hour "today" bar worked out from `contact.hours`, the services as a
numbered row, and the sideways showcase replaced by a full-width catalogue.
Each round: two fresh Sonnet reviewers, images only, opposite orders, against
the same "before" (counter as shipped), with a new question: would a local
business pay a studio for it.

| Round | What changed before it | Before | After | Ship | Would pay (after) |
|---|---|---|---|---|---|
| 1 | the redesign, a living-room photo | 6.6, 6.5 | 7.2, 6.5 | split | yes, maybe |
| 2 | thermostat photo back; the client's own three numbers by the button; "Open now" by the button on phones; less mono; a full-width catalogue | 6.4, 5.9 | 7.4, 6.9 | after, after | yes, yes |

Round 1 was not a win: a mean gain of 0.3 is inside the half point reviewers
drift. Both reviewers named the same faults, and round 2 fixed those: a
living room "says interior design, not HVAC"; no proof by the call button;
the status below the fold on a phone; a catalogue with an empty column; mono
type that read "techy" to a homeowner. Round 2 gained a full point (6.15 to
7.15) in both orders, and both reviewers would ship it and said a business
would pay for it.

Not done, because only the client can: reviews, a licence number and years in
business (both reviewers asked; inventing them breaks rule 3), a photograph of
their own technician or van, and a real town in place of "Your City". Those
are content, and they are what would take it from 7 toward 8.

## Hallmark against this kit, 2 December 2026

Hallmark (github.com/nutlope/hallmark, v2.0.0, MIT) is a design skill with
the same aims as this kit: a hard floor (contrast, reduced motion, invented
facts), pages built from the visitor's job, fifty themes. Tested as the
owner asked: a fresh agent built the Northwind page with Hallmark alone, from
a neutral brief of the same facts, the same photographs and the same mood
("engineered and calm"), with no sight of this repository. It dealt the Ink
theme (white paper, black, one teal for "open"), cut copy to Hallmark's word
budget rather than reword it, and invented nothing. Against it, counter as it
stands after the rounds above. Two fresh blind reviewers, opposite orders.

| Reviewer | Order | this kit | Hallmark | Ship | Would pay |
|---|---|---|---|---|---|
| 1 | kit first | 6.9 | 5.0 | kit | kit yes, Hallmark maybe |
| 2 | Hallmark first | 7.0 | 5.0 | kit | kit yes, Hallmark maybe |

Both: Hallmark's page is "tidy but reads as a template", monochrome, with no
proof and no service and price strip on the first screen. What they credited
it with: the open/closed status pill and the phone number in the header, so
the way to call is always in view. That is worth taking.

Not a fair fight in two ways, and the result should be read with them: this
kit's page had three rounds of reviewer notes on this brief, Hallmark's was
its first build; and Hallmark could not use its photo library
(upload.wikimedia.org is blocked here) or its fresh-context review (the
building agent had no subagent tool). What it shows: Hallmark adds nothing a
tuned counter page lacks, so it is not adopted. Its photo library (755
Wikimedia photos, CC0 to CC BY-SA, credited) was not tested and still could be.

Also from Hallmark: it refuses Unsplash, Pexels and Pixabay because their
terms bar AI-driven selection. Unsplash's own pages restrict use "in
connection with machine learning and/or artificial intelligence purposes"
without saying whether an agent picking a photo counts. The example sites'
photos come from Unsplash (`tools/photos.py`), so check the terms before a
client launch; the client's own photographs avoid the question.

