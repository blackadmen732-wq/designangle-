# Design Angle

A reusable kit for building animated business websites. One design system, one set of
animations, one build script. Each client site is a single content file plus photos.

The same layout and motion work for a restaurant, an HVAC company, a dentist, a gym or a
law firm. You change the words, the photos, the colours and the faces.

## Design anything: say what you want

Ask for it plainly: "I want to design a settings screen for a habit
app", "a premium landing page for a floor lamp", "the editor screen of a
video app". In this repo that request starts the **design-engine** skill
(`.claude/skills/design-engine/SKILL.md`), which runs the whole method:

1. **Brief.** It fills `brief/<name>.md` from what you said and asks at
   most five short questions, each with a suggested answer.
2. **Kind of screen.** Website, phone app, desktop app or work surface,
   and the one file to read for it.
3. **Structure from the job.** The job, the one thing, the one action;
   the closest example's structure, never its look.
4. **Content fit.** Where every picture and fact comes from: each one
   shows this product, in the phone crop too.
5. **The look and the basics.** The look from the brief (type from the
   scale in `tokens/tokens.css`, colour from `tools/palette.js` and one
   brand colour; a named preset only if the brief asks). Then contrast,
   target sizes, edges, text that fits, keyboard, motion by how often
   things happen.
6. **Build, then look.** `check.js`, `audit.js`, `motion.js` and
   screenshots from `shots.js`, fixing the worst thing each round until a
   round finds nothing.
7. **An honest rating** with the screenshots.

Worked example, run on 30 November 2026: "design a settings screen for a
habit-tracking app". One question was asked ("Calm, plain, encouraging;
like Things?"). The brief (`brief/steady.md`) made the reminder time the
one thing. Built on the phone style's plain look, it needed a switch the
system did not have, so `.toggle` and `.set-row` went into
`app-style/app-style.css`. Round 1 to 4 fixed toggles too small to hit,
inputs that made iPhones zoom, a pressed segment that showed nothing and
a 4.37:1 grey. Result, passing every check:
`app-style/examples/habit-settings`, rated 8/10 in
`docs/research/QUALITY-AUDIT.md`, with a landing page (`sites/halden`)
and the editor and its settings (`app-style/examples/editor-workspace`,
`settings`) beside it.

## What you get

- **Shared design and animation** in `template/` — change it once, every site improves.
- **Per-client content** in `sites/<name>/content.js` — one plain file, no HTML.
- **A build script** that outputs plain static files you can host anywhere.
- **Design rules** in `DESIGN.md` that keep quality consistent across clients.
- **Research** in `docs/research/` — how studios actually build and price this work.

## Quick start

Requires Node.js 20 or newer (`package.json`). The build has no dependencies and no
install step. The checks that open a browser need Playwright and a Chromium; they do
not download one (`CHROME_PATH` points at any Chromium). What each tool needs, and
what it did when last run: `tools/README.md`.

```bash
node build.js
```

That builds every site into `dist/`. To build one:

```bash
node build.js hvac
```

To look at it:

```bash
npx serve dist/hvac
```

## The two halves are separate, and that is tested

The design kit and the business side share a repository and nothing else.

```
DESIGN                              BUSINESS
build.js    template/   tools/      portal/   OFFER.md
.claude/skills/design/              Supabase, the panel, leads
```

`build.js`, `tools/audit.js`, `tools/contrast.js` and `tools/preview.js`
import nothing from `portal/`. Verified by deleting `portal/` outright and
running all four: every one still worked. The only mentions of the collector
anywhere in the design half are two comments in `template/site.js` and one
line in `DESIGN.md`, explaining why the form behaves as it does.

So you can design with this — a page, a phone screen, anything — without
touching or knowing about the business side. The design skill loads on its
own and the tools run on any HTML file, including files that have nothing to
do with a client site.

## Scale, money, and what is not built

`docs/SCALE-AND-TERMS.md` answers four things with measured numbers: whether
clients pay before or after (before — the preview is what makes that
sellable), whether one system runs 500 sites (yes, about $45 a month, but
only with event retention or the database fills in 14.5 months), what the
booking feature actually does today (it is a request form, not a booking
engine — and the $397 tier promises a booking engine), and what bundling
ReviewBoost into every plan really costs.

## The whole process, start to finish

`docs/RUNBOOK.md` is the sequence with real timings: what you need at each
stage, what the client gets, what they do not, and which things must be done
once before any real client exists. The short version is about two and a half
hours of your work per client, and everything else is waiting on their
photographs.

## Show a prospect a preview, without building their site

A prospect cannot picture themselves inside someone else's website. Showing
them Pomelo Kitchen and saying "yours would look like this" asks them to do
imaginative work while deciding whether to trust you, and most will not
bother. But hand-building a real site for every enquiry is hours of unpaid
work, and most enquiries do not close.

The preview is the middle. Their name, their town, their trade, in the real
template:

```bash
node tools/preview.js --name "Hartley Heating" --trade hvac --city "Dublin, OH"
```

Under a minute, and it converts like the real thing, because the only thing
most people need to see is their own name at the top of a page that looks
expensive.

It also writes `sites/<slug>/intake.md`: the list of what you need from that
client, with their name on it, worded for them rather than for you. Send it
the moment they show interest. The photographs are what you will wait days
for, so the ask should be out before the deposit clears.

**It reads as finished, and nothing on it is a claim about them.** Prices are
removed, because a price is an offer and somebody will call expecting it.
Promises and credentials are replaced with neutral trade copy any business
could stand behind. On the HVAC example that is 23 prices dropped and 8
claims neutralised. Only what the business must actually supply — phone,
email, hours — is left as a visible marker, and a banner across the top says
the words are a layout, not a quote.

The real risk was never the preview. It is the preview quietly becoming the
live site with example words still in it, so the check lives at launch:

```bash
node tools/launch-check.js <slug>      # exit 1 means do not ship
node tools/audit.js dist/<slug>/index.html --width 400
```

`launch-check` blocks placeholders, the preview banner and example names,
phone numbers and domains. It **flags** promises, credentials, prices and
review counts rather than blocking them — a client is entitled to make claims
about their own business, so it only asks that somebody confirm they said it.

## Make a site for a new client

```bash
cp -r sites/hvac sites/clientname
```

Then:

1. **Replace the photos** in `sites/clientname/img/` (WebP, quality 74, under 150KB each).
2. **Edit `sites/clientname/content.js`**: the business name, the words, and the `theme`
   colours (accent, soft, tint).
3. **Build and check it**: `node build.js clientname`.
4. **Work through the checklist** at the end of `DESIGN.md` before you hand it over.

The build fails with a clear message if a photo named in `content.js` is missing, so a
broken image cannot reach a client.

## Layouts

A site picks a layout, not just colours. Recolouring one layout produces
sites that are obviously the same page, which a prospect shown two demos
notices immediately.

```js
module.exports = { layout: 'still', /* ... */ };
```

| `layout` | For | What it does |
|---|---|---|
| `studio` *(default)* | restaurants, trades | Text left, photo carousel right: arrows, dots, two thumbnails, a tint blob, and a moving belt under the fold. Suits a business whose visitor is **comparing** — a menu, a price list, a service range. |
| `still` | meditation, therapy, anything calm | One centred column, one photograph, and none of the carousel furniture. Suits a business where nobody compares five options and picks the best value, and where the controls are noise. |
| `atelier` | salons, studios, anywhere the work is what sells | One photograph at full bleed with the name over it, then an asymmetric gallery and a price ledger. Suits a business whose visitor is **not reading a feature list** — they are deciding whether the place looks like somewhere they want to spend an hour. |

| `editorial` | a practice or workshop whose case is its knowledge | A masthead, a display headline and standfirst, numbered chapters with a contents column and margin notes, a price ledger, the form last. Example: `sites/wellmere`. |
| `product` | one product | The product large with its views and a buy panel (finishes, price, one action) on the first screen, then details, the specification beside a dimension drawing, the enquiry form. Example: `sites/tilde`. |
| `booking` | anyone people book: groomers, clinics, studios | The services with their lengths and prices in a four-step booking request on the first screen; it sends a request and never says a time is booked. Example: `sites/sudworth`. |

The difference is structural. `studio` renders a carousel, thumbnails, a blob,
an arch mask and a marquee; `still` and `atelier` render none of them. The last
three are drawn by `template/layouts/`, with their own sections, from the type
roles and one brand colour (`sites/CLAUDE.md` lists what each needs); a
misspelled `layout` stops the build.
`<body>` carries `layout-<name>` so the stylesheet can vary spacing and type
weight too.

**On `atelier`'s dark first screen.** That is one photographic panel, not a
dark theme — the body of the page stays on the client's own light ground.
Type over a photograph needs a scrim and light ink whatever the business is;
that is a legibility requirement, not a style choice, and it stops at the fold.
`tools/audit.js` grades it by reading the pixels actually painted behind the
text, so the scrim has to earn its keep rather than merely look present.

Adding another is a file in `template/layouts/` (its sections, checks and
markup) with its stylesheet and script, registered in `template/layouts/index.js`.

## Sections

A layout changes how the first screen looks. **Sections change what the page
argues.** The two are separate on purpose: the kit used to vary the hero and
then give every business the same four-part case — show your work, list your
prices, tell your story, take a booking — which is right for a restaurant and
wrong for a law firm.

The list is flat, one name per line, in `content.js`:

```js
sections: [
  'belt',
  'showcase',
  'list',
  'story',
  'band',
  'contact'
],
```

Each name is also the key its content lives under, so `'story'` renders
`story:` and nothing else. No nesting, no options, no per-section config —
the order of the list is the order of the page.

| name | what it is | has a nav link |
|---|---|---|
| `belt` | scrolling marquee of short claims | no |
| `showcase` | the work: cards, or an asymmetric gallery on `atelier` | yes |
| `list` | tabbed groups of items with prices | yes |
| `story` | photo, paragraphs, counted facts | yes |
| `band` | full-bleed photo with one line over it | no |
| `contact` | hours, address, and the enquiry form | yes |

A section earns its nav link by having an `id`. Add it to the list and the
link appears; remove it and the link goes too.

**Omit `sections` entirely** and you get all six in the order above, so an
older `content.js` builds unchanged.

### It fails loudly on purpose

A wrong section list is worse than a generic page: the page still builds, and
it ships without its prices or without the form that takes the lead. So every
wrong edit stops the build and names the file, the value and the fix.

```
Build failed.
  sites/salon/content.js: `sections` lists "stroy", which is not a section.
  Valid names: belt, showcase, list, story, band, contact
  Did you mean "story"?
```

Caught: unknown names (with the nearest suggestion), duplicates, a name with
no matching block, a list that is not an array, an empty list, an entry that
is an object rather than a name, and dropping `contact` — which is refused
outright, because a site that cannot take a lead has no job.

Content that exists but is not listed is a **warning**, not an error: keeping
a price list in the file while it is switched off is a reasonable thing to do,
but it should not be silent.

```bash
node tools/test-sections.js    # 19 checks that bad edits cannot reach a page
```

## What is on the page

Every site has the same eight parts, in this order:

| Part | What it does | Restaurant | HVAC |
|---|---|---|---|
| Header | Logo, links, call-to-action that never moves | Reserve | Get a quote |
| Hero | Sliding photos with a headline that rises into place | Five dishes | Five services |
| Belt | A moving strip of small photos and claims | "Wood-fired" | "Upfront prices" |
| Showcase | **The signature moment.** Pins and slides sideways on scroll | Tonight's plates | What we fit |
| List | Tabbed list with prices | The menu | Pricing |
| Story | Photo that wipes in, text, counting numbers | Our kitchen | How we work |
| Band | Full-width photo with one line over it | Late opening | Emergency line |
| Contact | Hours, address, and a request form | Reserve a table | Book a visit |

## The content file

`content.js` is a plain JavaScript object. Nothing in it is HTML, so you cannot break the
layout by editing it.

```js
module.exports = {
  name: 'Northwind Heating & Air',
  short: 'Northwind',
  seo: { title: '...', description: '...', type: 'HVACBusiness', telephone: '...' },
  theme: { accent: '#0b63ce', soft: '#f1f6fc', tint: '#dcebfb' },
  cta: { label: 'Get a quote', href: '#book' },
  hero: { eyebrow: '...', headline: '...', headlineAccent: '...', slides: [ ... ] },
  belt: [ { img: 'thermostat.webp', text: 'Upfront prices' } ],
  showcase: { id: 'services', title: '...', cards: [ ... ] },
  list: { id: 'pricing', groups: [ { name: 'Repair', items: [ ... ] } ] },
  story: { id: 'about', img: 'desk.webp', paragraphs: [ ... ], facts: [ ... ] },
  band: { img: 'house.webp', title: '...', link: { ... } },
  contact: { id: 'book', hours: [ ... ], blocks: [ ... ], form: { ... } },
  footer: { mark: 'Northwind', left: '...', right: '...' }
};
```

Set `seo.type` to the right one for the trade: `Restaurant`, `HVACBusiness`, `Dentist`,
`Plumber`, `Electrician`, `LocalBusiness`. It becomes the structured data Google reads.

## Built on

GSAP 3.13 and ScrollTrigger (free for commercial use since April 2025), SplitText, and
Lenis for smooth scroll. All loaded from a CDN, so there is nothing to install.

## Before you sell a site

The example sites are **demonstrations**. Pomelo Kitchen and Northwind Heating & Air do
not exist, and every name, price, guarantee and phone number in them is invented. Replace
all of it with the client's real facts. Never ship an invented guarantee or response time.

Two things the kit does not do, which a paying client will need:

1. **The form only shows a message.** Connect it to a real service (Formspree, Resend, a
   serverless function) or replace it with a link to the client's booking system.
2. **Booking and ordering platforms are the client's.** The research found that no
   award-winning restaurant site builds its own reservations; they all embed OpenTable,
   Resy or Zenchef. Do the same.

## The design method

`.claude/skills/design/SKILL.md` holds the method itself: the order of work,
the type, colour, spacing and motion systems, the phone-screen rules, and how
to take something that looks bad and make it look made. It loads automatically
in this repo, so any session starts knowing it, and it applies to app screens
as much as web pages.

`tools/check.js` looks at every screen at phone and desktop size and fails on
the rules that can be measured: contrast, tap-target size, form fields that
make an iPhone zoom, sideways scrolling, text that vanishes without scripts.
It saves the screenshots in `.check/`, including the owner panel filled with
invented sample data, so the panel can be seen without a login:

```bash
node build.js && node tools/check.js
```

### Two halves of review

`tools/audit.js` does the half that is arithmetic. It opens the page in a real
browser, reads the computed styles, and reports exactly what is wrong:

```bash
node tools/audit.js dist/hvac/index.html --width 400
node tools/audit.js dist/hvac/index.html --width 1280
```

It checks contrast against the colour actually painted behind the text
(including through translucent layers), tap-target boxes including ones grown
by a pseudo-element, input font sizes that make iOS zoom, transitions on
properties that re-run layout, and sideways overflow. Every finding comes with
the fix, and contrast findings come with the exact replacement colour. It exits
non-zero, so it can gate a build.

`tools/contrast.js` is the maths on its own:

```bash
node tools/contrast.js check "#db2235" "#ffffff"
node tools/contrast.js darken "#e03a4b" "#ffffff" 4.5
```

`darken` keeps hue and saturation and walks lightness until it passes, so a
client's brand colour stays their brand colour.

`tools/critique.py` reviews a screenshot on your own NVIDIA credit, not
Claude's:

```bash
python3 tools/critique.py shot.png --kind app --fix
```

It handles the mechanical half of review — hierarchy, spacing, contrast, touch
targets — so the expensive model is spent on judgement. About one point in
three is wrong, because it sees one still image with no hover, scroll or
motion. Argue with it.

## The owner panel

Each client gets a dashboard showing what their website did: how many
enquiries came in (the largest number on the page), visits, taps on their phone
number, each enquiry with a button to call them back, and a box to request
changes. Every number is compared with the 30 days before.
The database and collector are live; see `portal/README.md` to add a client.

What the panel will not do is overstate results. A tap on a phone button is
counted as a tap, never as a completed call, and the page says so.

## Repository layout

```
build.js                 the build script
DESIGN.md                the rules that keep quality consistent
template/
  site.css               shared design
  site.js                shared behaviour and animation
sites/
  restaurant/            example: Pomelo Kitchen (invented)
  hvac/                  example: Northwind Heating & Air (invented)
.claude/skills/design/  the design method, loaded automatically
tools/check.js           measured design checks and screenshots, both sizes
tools/slop.js            the unslop audit: 18 points, a score, the bottleneck
tools/motion.js          the motion audit, with frame-exact filmstrips
tools/reel.js            a redesign told as a vertical video
tools/watch.py           a redesign video read: words, storyboard, camera
tools/preview.js       a named preview for a prospect, polished, no invented facts
tools/launch-check.js  refuses to ship a site with somebody else's words in it
tools/audit.js         the design rules, measured in a real browser
tools/contrast.js      WCAG contrast maths and brand-safe darkening
tools/critique.py      screenshot review on your NVIDIA credit
portal/
  schema.sql             the portal database
  functions/collect/     the endpoint websites report to
  app/index.html         the owner dashboard
  README.md              how to add a client
OFFER.md                 packages, and the rules that protect the business
docs/research/           two research reports behind the design decisions
dist/                    build output, not committed
```
