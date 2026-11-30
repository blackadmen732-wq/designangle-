# Quality audit, 30 November 2026

What Design Angel actually produces, looked at the way a demanding design
director would, before and after this round of work. One reviewer (the
model that did the work), so read the scores as one opinion with reasons,
not a benchmark: `rules/BENCHMARKS.md` shows reviewers move about half a
point between rounds on the same screens. The reasons matter more than the
numbers.

**Criteria, each out of 10:** H hierarchy (one thing leads), T typography,
S spacing and rhythm, C colour and material, M motion (judged from the
`motion.js` reports and filmstrips, not a still), U usability (task,
keyboard, accessibility, the measured checks), O originality (does it look
like this product, or like the kit). The overall is a judgement, not a mean.

**How it was looked at:** `node build.js`, then `node tools/shots.js` at
1440 x 900 and 400 x 860, five screens down each site; every example at
both sizes; `check.js`, `audit.js`, `motion.js` and `slop.js` on each. The
pictures are in `docs/research/quality-audit/`.

## Before: the websites (`before-sites-1440.jpg`, `before-sites-400.jpg`)

| Site | H | T | S | C | M | U | O | Overall | What reads premium | What reads generic |
|---|---|---|---|---|---|---|---|---|---|---|
| hvac (Northwind) | 8 | 7 | 7 | 7 | 7 | 8 | 5 | 7 | a headline with one accent word; the product cut into an arch; prices as a ledger | the arch with two orbiting thumbnails and the marquee belt are the same on four of six sites |
| restaurant (Pomelo) | 8 | 7 | 7 | 8 | 7 | 8 | 5 | 7 | food photography carries it; one red | same hero machine as hvac |
| salon (Verrier, atelier) | 8 | 8 | 6 | 8 | 7 | 8 | 7 | 7 | one photograph at full bleed, words anchored low left | the staggered gallery leaves large empty areas between plates at 1440 |
| barber (Comb & Coat, atelier) | 8 | 8 | 7 | 8 | 7 | 8 | 7 | 7.5 | condensed display face that is the shop's own; dark, warm photo | |
| meditation (Vesper, still) | 7 | 7 | 6 | 7 | 7 | 8 | 6 | 6.5 | the restraint fits the brief | centred hero; empty bands between sections while reveals wait |
| ninefold (product) | 7 | 6 | 7 | 7 | 7 | 8 | 5 | 6.5 | rice paper and indigo, a serif | the hero crop is half yellow floor; headings are a faked bold (the template asks for 800, the site loads 300 and 500) |

Shared problems, in the order they cost:
1. **Every site has the same structure** (hero machine, belt, sideways
   showcase, tabs of prices). Each looks finished alone and generic beside
   another. A template limitation, stated here rather than fixed: changing
   it changes every live client.
2. **Heading weight was fixed at 800** for every face. A serif drawn for
   300 to 500 was either faked bold by the browser or set as a poster.
   Fixed: `theme.displayWeight` (default 800, so every existing site is
   pixel-identical; checked).
3. **The band under the header on a photo hero was tuned for one
   photograph.** A pale print behind "Finishes" in a new site read 4.22:1.
   Fixed in `template/site.css` (salon changes only in its top 175px; the
   other sites are pixel-identical).
4. Mid-scroll stills show empty bands while 1.4s reveals run. Real only for
   screenshots, but it fooled the reviewer; `shots.js` now waits for them.

## Before: the app examples (`before-app-examples-1440.jpg`, `before-app-examples-400.jpg`)

| Example | Overall | Why |
|---|---|---|
| tally-home (dark, desktop) | 7.5 | the number leads, its action sits beside it, a real ledger; light behind the figure slightly busy |
| cinevora-home (dark, desktop) | 6.5 | four equal tiles, two empty states and an upgrade card on a home read as a template; a streak crosses the welcome line (`audit.js`: 2.11:1 over the light) |
| cinema-login (dark, desktop) | 7.5 | matches its reference (match 79); one solid button |
| streaming-study (dark, desktop) | 8 | the photograph is the light; restrained chrome |
| tickets at 1440 | 6 | the phone list stretched to a narrow column, the detail capped near 400px, half the screen empty |
| kanboard at 1440 | 7 | clean board; a phone's floating button on a desktop |
| dokuwiki at 1440 | 6.5 | readable, but left-aligned in an empty page |
| front-desk at 1440 | 5.5 | a phone column centred in a desktop window |
| phone screens at 400 (six) | 7.5 to 8 | the strongest work in the repo: one job per screen, real objects, thumb-reach actions |

The biggest gap was not polish: **there was nothing for dense desktop
screens.** No timeline, inspector, bin, palette, toasts, settings or review
card, and no guidance on opaque versus glass, density, keyboard or which
actions earn motion. The desktop README said so ("no example yet").

## The tools themselves (before)

- `check`, `audit`, `slop`, `motion`, `compare`, `reel` could not start
  where Playwright's own browser was missing (they ignored `CHROME_PATH`).
- `audit.js` judged desktop screens by phone rules at any width (44px
  targets, iOS zoom, 15px body), read a white gradient button as its dark
  page (1.03:1 on tally's "New invoice"), and read a status dot as the
  ground behind "Paid". Six false findings on tally-home; now none.
- `recipes-test.js` failed product-expand on most runs from a race with the
  view-transition overlay, not a recipe fault.
- `reel.js` crashed in a shallow clone.

## After

| Screen | Round 1 | Final | Rounds | Checks | Pictures |
|---|---|---|---|---|---|
| editor-workspace (new) | 6.5: audio clips invisible, cuts unreadable, text 12px from the window edge | **8** (H8 T8 S8 C8 M9 U9 O7) | 4 | check pass at 1280 and 1440, audit clean, motion 100 | `editor-workspace-round1-1280.jpg`, `editor-workspace-1280.jpg`, `editor-workspace-1440.jpg`, `editor-workspace-palette-toast-1440.jpg` |
| settings (new, dark) | 5: a class collision doubled every row's padding | **8** (H8 T8 S8 C8 M9 U9 O7) | 4 | check pass, audit clean, motion 100 | `settings-round1-1280.jpg`, `settings-1280.jpg`, `settings-1440.jpg` |
| Halden, landing page (engine test) | 7: faked bold, nav 4.22:1 on the photo, an empty wall leading the gallery | **7.5** (H8 T8 S7 C8 M7 U8 O6) | 4 | check pass phone and desktop, audit clean | `engine-test-halden-round1-1440.jpg`, `engine-test-halden-1440.jpg`, `engine-test-halden-400.jpg` |
| Steady settings, phone (engine test) | 6.5: toggles 31px tall, iOS zoom, pressed segment invisible, a grey 4.37:1 | **8** (H9 T8 S8 C8 M9 U9 O7) | 4 | check pass, audit clean, motion 100 | `engine-test-habit-settings-round2-400.jpg`, `engine-test-habit-settings-400.jpg` |

What makes the new screens read premium: the work is the brightest thing
(the picture, the reminder time); the chrome is quiet and opaque; one
accent spent on selection; type sized for the device (13 to 14px on a
desktop tool, 56px for the one number on the phone); keys shown where they
are used; nothing animates that happens all day.

What still holds them back: Halden's photographs are stand-ins that cannot
show the product's light (the one thing a lamp page must show), and its
structure is the kit's; the editor's footage is still photographs; no
second reviewer has scored any of this blind.

## What is left

- The website template's sameness (problem 1) needs a decision, not a
  patch: new section types or layouts as options, tried on a held-out
  brief and kept only if a blind reviewer prefers them.
- cinevora-home's streak behind the welcome line and its template-like
  tiles; tickets, dokuwiki and front-desk at desktop width.
- `.listdetail` and `.lrow` are in the preset without a dark example.
- A blind, batched review of the four new screens (cheapest shape, per
  `rules/BENCHMARKS.md`).

## Stage 1 system fixes, 30 November 2026 (after an independent review rated the branch 6/10)

Not re-rated: the same model did the work, and the next score should come
from the blind benchmark. What changed, each verified with the checks and
with screenshots at 1440 x 900 and 400 x 860:

- **Type and colour are tokens now.** Seven type roles in
  `tokens/tokens.css`; `tools/palette.js` builds light and dark from one
  brand colour with measured contrast. `tokens/index.html` is the specimen.
- **Halden shows the lamp.** All seven pictures are original renders of the
  product (`sites/halden/render/`); the phone hero keeps the shade above
  the scrim (`focus`). Still true: they are renders at 1280 wide and soft,
  not photographs, and the page's structure is the kit's.
- **Two checks that were missing.** Text crowding its box (it found
  cinevora-home's tiles and kanboard's initials) and phone-only screens
  (front-desk, podcast and habit-settings are framed as phones).
- **cinevora-home**: tile labels on two lines, the streak off the welcome
  line. **editor-workspace**: V2 labels no longer truncate.
- **Not done:** tickets, dokuwiki, kanboard and chick-fil-a keep their
  existing wide layouts (each has one and passes at 1280); they were not
  redesigned for the desktop. The website template's sameness is stage 2.

## Stage 2, 30 November 2026: three page structures and two tool screens

Not re-rated, for the same reason as stage 1. What changed:

- **The website template is no longer one page.** `layout: 'editorial'`,
  `'product'` and `'booking'` (`template/layouts/`) share none of the
  showcase's furniture; each has its own sections, built from the type roles
  and one brand colour. Demos: `sites/wellmere`, `sites/tilde` (original
  renders), `sites/sudworth`. The seven existing sites build byte for byte as
  before. A misspelled `layout` now stops the build instead of quietly
  building the default.
- **Two app coverage holes filled** on `app-style/tool.css`: a light, dense
  dashboard (`examples/dashboard`) and a list with its detail from 1440 down
  to a phone (`examples/requests`).
- **Still true:** none of the five has been seen by a blind reviewer; the
  renders are renders; the demos are invented; the template's own sizes
  (DESIGN.md 3) are unchanged for the old layouts.
