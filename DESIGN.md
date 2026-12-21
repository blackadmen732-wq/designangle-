---
version: alpha
name: Design Angle
description: >-
  The kit's websites for local businesses. Shared space, corner, touch and
  motion values that every site keeps, plus the default theme that each
  client's content.js replaces with its own colours and fonts.
---

# Design Angle

This file follows the [DESIGN.md format](https://github.com/google-labs-code/design.md),
so any AI coding tool (Claude, Cursor, Codex, v0, Stitch) can read it: the YAML
blocks are the exact values, and the prose says why they exist and how to use
them. Check it with `npm run design:lint`.

## Overview

These are the rules that keep every site built from this kit at the same
quality. They come from the research in `docs/research/`. Follow them unless a
client's own brand says otherwise. The client's wishes beat this file; this
file beats personal taste. An AI agent working in this repository should read
this file before changing anything in `template/` or adding a site.

**What is fixed and what is not.** The space scale, the corners, the touch
sizes and the motion below are shared by every website, app screen and the
owner panel, and are set once, in `@tokens/tokens.css`. The colours and fonts
below are the **defaults** (they are the Pomelo Kitchen example). Every client
replaces them in its own `sites/<name>/content.js`, under `theme`. They are not
a house look: choose colour and type fresh from each client's brief
(`AGENTS.md`, and `rules/BENCHMARKS.md` for why).

**Four blocks here are written by a script, never by hand**: colours, spacing,
corners and motion. To change one of those values, change `tokens/tokens.css`
(or `DEFAULT_THEME` in `build.js` for colours), then run
`node tools/tokens.js --sync`, which rewrites these blocks and the owner
panel's copy. `node tools/tokens.js` fails if anything has drifted.

### The one rule above all others

**One memorable thing, everything else quiet.**

The kit gives you one signature moment: the pinned horizontal showcase that
slides sideways as you scroll. That is the moment. Everything around it stays
calm. Adding a second big effect does not double the impression, it halves it.

Award juries score **Design 40%, Usability 30%, Creativity 20%, Content 10%**.
Most ambitious sites lose on usability, not on missing effects. A hero that
stutters costs more than the effect earns.

## Colors

```yaml
# Written by `node tools/tokens.js --sync`. Change tokens/tokens.css or build.js, not this block.
colors:
  "primary": "#db2235"
  "ground": "#ffffff"
  "surface": "#fff4f1"
  "ink": "#1e1512"
  "ink-quiet": "#6f625c"
  "line": "#eee7e2"
  "tint": "#ffe3dc"
  "tag": "#1f6b45"
  "on-primary": "#ffffff"
```

Every site uses a light ground, a near-black ink and **one** brand colour.
Set them in `content.js` under `theme`. The token names above are the shared
role names; the `content.js` keys are on the right.

| Token | `theme` key | What it is | Restaurant | HVAC |
|---|---|---|---|---|
| `primary` | `accent` | The single brand colour. Buttons, eyebrows, the dot in the wordmark. CSS: `--accent` | `#db2235` | `#0b63ce` |
| `ground` | `bg` | The page. CSS: `--ground` | `#ffffff` | `#ffffff` |
| `surface` | `soft` | The tinted section background. A very pale version of the accent. | `#fff4f1` | `#f1f6fc` |
| `tint` | `tint` | The blob behind the hero photo. Slightly stronger than `surface`. | `#ffe3dc` | `#dcebfb` |
| `ink` | `ink` | Text. Near-black, never pure `#000`. | `#1e1512` | `#101820` |
| `ink-quiet` | `muted` | Secondary text, still 4.5:1 on the ground. | `#6f625c` | `#5b6672` |
| `line` | `line` | Hairlines and borders. | `#eee7e2` | `#e4e9ef` |
| `tag` | `tag` | The small label colour (V, 24/7): the accent, or the ink. | `#1e1512` | `#0b63ce` |

**Small text in the accent is darkened automatically.** `build.js` darkens the
client's accent in its own hue until small text in it passes 4.5:1 on the
page (`--accent-text`). Large text and fills keep the accent itself.

The restaurant accent was `#e03a4b`, which is **4.31:1 on white** and fails the
4.5:1 rule this file sets, on text we were shipping. `#db2235` is the same hue
and saturation, darkened until it passes everywhere it is used:

| Use | Ratio |
|---|---|
| accent text on white (`.eyebrow`, `.msg.err`) | 4.89:1 |
| accent text on `surface` `#fff4f1` (`.btn.locate`) | 4.53:1 |
| white text on an accent button | 4.89:1 |

`#fff4f1` is the binding case at 4.53:1, so do not lighten the accent past
this. `node tools/contrast.js darken "<colour>" "<ground>" 4.5` recomputes it
for a new client's brand colour and keeps the hue.

Rules:
- **Tint the neutrals toward the accent.** A pure grey looks unconsidered. The
  restaurant's grey leans warm, the HVAC grey leans cool. That one shift is
  most of what makes it look deliberate.
- **Body text needs 4.5:1 contrast** against its background. Check it with
  `tools/contrast.js`, never by eye and never by asking a model.
- **Do not add a third brand colour.** Per-slide `tint` values give variety.
- Avoid the AI defaults: indigo-to-purple gradients, cream with terracotta,
  near-black with one acid green.

**Known and not decided:** the rule for `tag` says the accent or the ink, never
a second hue (`tools/slop.js` point 10). But the default `tag` in `build.js` is a
green, `#1f6b45`, and the barber, meditation and Ninefold examples each use a
muted second hue for it. Either the rule or those sites should change.

## Typography

```yaml
typography:
  display:
    fontFamily: Bricolage Grotesque
    fontSize: 88px
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: -0.02em
  headline:
    fontFamily: Bricolage Grotesque
    fontSize: 64px
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: -0.02em
  title:
    fontFamily: Bricolage Grotesque
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: -0.01em
  price:
    fontFamily: Bricolage Grotesque
    fontSize: 20px
    fontWeight: 700
    fontFeature: '"tnum"'
  wordmark:
    fontFamily: Bricolage Grotesque
    fontSize: 24px
    fontWeight: 800
    letterSpacing: -0.03em
  body:
    fontFamily: Instrument Sans
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: Instrument Sans
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: Instrument Sans
    fontSize: 15px
    fontWeight: 600
  eyebrow:
    fontFamily: Instrument Sans
    fontSize: 13px
    fontWeight: 600
    letterSpacing: 0.14em
```

Two typefaces: one with character for headings, one plain for text. Both from
Google Fonts, set per client as `theme.fontsUrl`, `theme.display` and
`theme.body`. The defaults are Bricolage Grotesque (display) and Instrument
Sans (text). Change them per client, but keep the pairing shape: one
characterful, one neutral. `node tools/tokens.js` checks the families above
still match the defaults in `build.js`.

**Pairings by mood.** `@tokens/fonts.json` holds thirteen tested pairings, each
with the mood it gives, who it suits and who it does not. A site picks one by
name, `theme: { fonts: 'editorial' }`, and still overrides any part of it. Pick
from the client's brief, not their trade: a quiet law firm and a quiet tea
house might both want `editorial`. `system` is the device's own font: on an
iPhone that is San Francisco, served by the phone. Never load SF Pro as a web
font; Apple's licence limits it to Apple platforms. For Apple's own text sizes
(Dynamic Type at the default setting), see `appleTextStyles` in the same file.

The large sizes are maximums. On the page they are fluid:
`display` is `clamp(42px, 6vw, 88px)` and `headline` is
`clamp(36px, 5vw, 64px)` in `@template/site.css`.

- Body text **17px**, line height **1.55**, measure **45 to 90 characters**.
  `54ch` gives that in Instrument Sans at 17px, measured at 45 to 60 per line.
  `ch` is the width of "0" in whatever font is loaded, so that number is only
  right for this face. Change the font and measure again.
- Headings: `letter-spacing: -0.02em` and `text-wrap: balance`.
- **Two weights only** per face. Use weight and colour for hierarchy before size.
- Uppercase labels (`eyebrow`) get `letter-spacing: .14em`.
- Numbers in columns get `font-variant-numeric: tabular-nums` (`price`).
- Form fields are never below 16px, or iPhones zoom in when they are tapped.
  The kit uses 17px.

## Layout

```yaml
# Written by `node tools/tokens.js --sync`. Change tokens/tokens.css or build.js, not this block.
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "7": "28px"
  "8": "32px"
  "10": "40px"
  "12": "48px"
  "16": "64px"
  "24": "96px"
  "gutter": "16px"
  "tap": "44px"
  "control": "56px"
```

Spacing token `N` is the CSS variable `--space-N`, and is N × 4px. `gutter`,
`tap` and `control` are `--gutter`, `--tap` and `--control`.

- **One scale:** 2, 4, 8, 12, 16, 24, 32, 40, 48, 64. Above 64, this kit uses
  96 on marketing pages, which is its own choice and not a cited one. 2px stays
  a literal hairline gap, and 20 and 28 are in the scale because the app
  screens measured them.

  Two corrections live in this line. It first read "multiples of 8: 8, 16, 24,
  32, 44, 64". 44 is the minimum touch target, not a spacing step, and 8 as a
  floor left no step for a hairline gap. It then claimed every value was in
  Carbon, Material 3 and Base Web, which was also wrong: Material 3 stops at
  72px so 96 is not in it, and 40 is in all three and had been dropped. The
  scale above is the true three-way intersection, checked against the packages.

  `template/site.css` does not fully keep to it: there are gaps of 22, 28, 44
  and 56 in there. That is a real inconsistency and it is not yet fixed.
- **Touch:** nothing a finger is asked to hit is smaller than `tap` (44px).
  `tools/check.js` fails below it.
- Side gutter never below 20px on a website, written as
  `max(20px, env(safe-area-inset-left, 0px))`. App screens use `gutter` (16px).
- Lay out with flex or grid and `gap`, not margins.
- Everything stacks to one column at 860px. Test at **400px wide**.
- The page must never scroll sideways.

### Layouts

A site picks one of four layouts in `content.js` (`layout:`). They differ in
structure, not only in colour, so two demos never look like the same page.

| `layout` | For | What it does |
|---|---|---|
| `studio` (default) | restaurants, trades: a visitor who is comparing | Text left, photo carousel right, thumbnails, a tint blob, a moving belt |
| `still` | meditation, therapy, anything calm | One centred column, one photograph, no carousel furniture |
| `atelier` | salons, studios: where the work is what sells | A full-bleed photograph with the name over it, an asymmetric gallery, a price ledger |
| `counter` | trades called in a hurry: heating, plumbing, electricians | The phone number as the first button, the hours and the services with prices on the first screen, a call bar on phones. Kept after a blind review (`rules/BENCHMARKS.md`) |

## Shapes

```yaml
# Written by `node tools/tokens.js --sync`. Change tokens/tokens.css or build.js, not this block.
rounded:
  "s": "4px"
  "m": "12px"
  "l": "18px"
  "xl": "24px"
  "2xl": "32px"
  "pill": "999px"
```

Corner token `name` is the CSS variable `--radius-name`.

- `s`: nearly square, for a photograph where an arch would be decoration.
- `m`: inputs, messages, small panels.
- `l` and `xl`: an app's tiles, photos and cards.
- `pill`: buttons and tabs.

The websites' template still has its own 22px (cards) and 28px (the story
photo and the form) corners from before the tokens existed. Like the spacing
gaps above, that is known and not yet moved onto the scale.

## Motion

```yaml
# Written by `node tools/tokens.js --sync`. Change tokens/tokens.css or build.js, not this block.
motion:
  "press":
    duration: "120ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "quick":
    duration: "180ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "enter":
    duration: "280ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "button":
    duration: "100ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "tooltip":
    duration: "120ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "dropdown":
    duration: "180ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "toast":
    duration: "200ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "modal":
    duration: "250ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
  "page":
    duration: "280ms"
    timingFunction: "cubic-bezier(.23, 1, .32, 1)"
```

Each token pairs a duration with its curve, and is the CSS pair
`--t-<name>` with `--ease-out`. These are productive motion (presses, menus,
toasts, a work screen): short, on a strong ease-out.

**Springs.** Expressive motion (a product opening into its detail, a first
arrival) and anything that travels across the screen is longer, on a spring.
The springs are CSS `linear()` curves, which the DESIGN.md format cannot hold
yet, so they live only in `@tokens/tokens.css`. Use them by name:

| Motion | Duration | Curve |
|---|---|---|
| Something travelling across the screen | `--t-spring` | `--spring` |
| A sheet opening | `--t-sheet` | `--spring-sheet` |
| A product opening into its detail | `--t-expand` | `--ease-expressive` |
| A rare, first-time reveal | `--t-reveal` | `--ease-expressive` |

They are Apple's "Designing Fluid Interfaces" values (damping 1 and response
.3 for moves, .8 and .3 for sheets), written as `linear()` curves by
`app-style/tools/spring.js`. Sources: `docs/research/motion-sources.md`.
Tested interaction recipes that use them: `@app-style/recipes/README.md`.

**In JavaScript**, take every value here from `@tokens/motion.json`, written
by `node tools/tokens.js --sync`: durations, the cubic-bezier curves, and each
spring as Apple's damping and response, as the CSS curve, as a Motion
(motion.dev) spring and as a SwiftUI spring. So a React page animated with
Motion, a GSAP timeline and the CSS all move the same way. How to use it with
each library: the animate method, `.claude/skills/animate/SKILL.md`.

**What the websites run**, measured rather than intended:

| Thing | Duration | Ease |
|---|---|---|
| Interface feedback (buttons, hovers, tabs) | 180ms (`--t-quick`) | `--ease-out` |
| Text reveals | 0.9s, 0.08s stagger | GSAP `expo.out` |
| Full-screen wipes, photo slides, the showcase | 1.1 to 1.4s | GSAP `expo.inOut` |
| Every other CSS transition | as set | `cubic-bezier(.65, 0, .2, 1)`, from `--ease` |
| The one spring, on the locate button | | GSAP `back.out(1.6)` |
| Anything scroll-linked or looping | n/a | `none` (linear), as Uber ships `easeLinear` |

The feedback row was .25s to .4s until December 2026; it now keeps to the
rule. Every hover that moves something is behind
`@media (hover: hover) and (pointer: fine)`, so a tap on a phone does not
leave it stuck on. Still slower than the rule: the thumbnail's photo zoom
(.4s), which is atmosphere rather than an answer to a press, and the
header's border as the page scrolls (.3s).

The open question, not decided here because it changes how live sites feel:
on the websites, one ease-in-out is doing entering, exiting and moving. Every
published system separates those three, as the tokens above do.
`docs/research/motion-values-from-shipped-systems.md` has the values and the
argument.

Rules:
- **Animate only `transform` and `opacity`.** Never width, height, top or left.
- **Never animate the navigation, the tabs or the main call-to-action.**
  Frequent actions must feel instant. Spend motion on the load, the hero and
  the scroll moment.
- Every animation respects `prefers-reduced-motion`. The kit handles this
  centrally: with reduced motion on, the page is complete and static. Keep
  the fade, drop the movement: until December 2026 the hero's text still rose
  and fell and the buttons still lifted, which `tools/motion.js` caught.
- **Hover is for a mouse.** A hover that moves something goes inside
  `@media (hover: hover) and (pointer: fine)`.
- **The page must be readable if the scripts never load.** All content is in
  the HTML. Never hide content behind an animation that may not run.
- The websites use GSAP 3.13 (ScrollTrigger, SplitText) and Lenis for smooth
  scroll, shipped with each site from `template/vendor/` so that no CDN can
  switch the motion off (`node tools/test-vendor.js`). Check any motion with
  `node tools/motion.js <page>`.

## Photography

- **Real photos of the actual business**, always, if they exist.
- Free-licence stock (Unsplash, Pexels) is the fallback for demos and
  previews. Avoid photos with recognisable logos, artwork or faces you cannot
  clear.
- **One treatment on every photo.** The kit applies
  `saturate(1.04) contrast(1.03)`. Keep every image in one light and one
  grade, or the page looks assembled from parts.
- Export as **WebP at quality 74**, no wider than 1200px for cards and 1600px
  for the band. Aim under 150KB each.
- Write a real `alt` description for every photo.

## Speed

Google's thresholds, which the site must meet on a phone:

| Measure | Target | Means |
|---|---|---|
| LCP | under 2.5s | the biggest visible thing appears |
| INP | under 200ms | taps respond |
| CLS | under 0.1 | nothing jumps |

- The first hero photo gets `fetchpriority="high"`; everything else is
  `loading="lazy"`.
- **No long preloader.** A three-second intro screen fails LCP on its own.
- Third-party booking widgets are the main threat to speed. Link out to the
  booking page, or load the widget only when the visitor opens it.

## Voice & Content Strategy

- Write what the visitor recognises, not what the system calls it.
- Specific beats clever. "Fitted, wired and set up on your phone in one visit"
  beats "Premium smart home solutions".
- Buttons say exactly what happens: "Request this visit", not "Submit".
- Errors say what to do: "Add your name so we know who to ask for."
- Avoid em-dash asides, "not X but Y" phrasing and stock phrases.
- **Never invent facts about a client**: no guarantees, response times,
  certifications, prices or review counts that they did not give you. The
  example sites are clearly marked as invented for this reason.
  `node tools/launch-check.js <site>` refuses to ship one with example words
  still in it.

## Components

```yaml
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px 24px
    height: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  button-outline:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px 24px
    height: 44px
  tab:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px 20px
    height: 44px
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.m}"
    padding: 12px 16px
  form:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: 28px
    padding: 32px
  message:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.m}"
    padding: 12px 16px
  eyebrow:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.primary}"
    typography: "{typography.eyebrow}"
  caption:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink-quiet}"
    typography: "{typography.body-sm}"
  menu-tag:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.tag}"
    typography: "{typography.eyebrow}"
  notice-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    typography: "{typography.body-sm}"
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  hero-blob:
    backgroundColor: "{colors.tint}"
    rounded: "{rounded.pill}"
```

The parts are drawn by `@template/site.css` and animated by
`@template/site.js`; `@build.js` writes the HTML from each client's
`content.js`, which holds no HTML at all, so editing it cannot break a layout.

Every site has the same parts, in an order the client's `sections` list sets:

| Part | What it does | Restaurant | HVAC |
|---|---|---|---|
| Header | Logo, links, a call-to-action that never moves | Reserve | Get a quote |
| Hero | Sliding photos with a headline that rises into place | Five dishes | Five services |
| `belt` | A moving strip of small photos and claims | "Wood-fired" | "Upfront prices" |
| `showcase` | **The signature moment.** Pins and slides sideways on scroll | Tonight's plates | What we fit |
| `list` | Tabbed list with prices | The menu | Pricing |
| `story` | Photo that wipes in, text, counting numbers | Our kitchen | How we work |
| `band` | Full-width photo with one line over it | Late opening | Emergency line |
| `contact` | Hours, address, and a request form | Reserve a table | Book a visit |

`contact` cannot be dropped: a site that cannot take a lead has no job, and
the build refuses one. `node tools/test-sections.js` proves a wrong section
list cannot reach a page.

### With a component library

The websites need none: `template/` draws them. When the job is something
else in the client's look, an app or a booking screen built on a component
library, export the site's theme into that library's own format instead of
restyling its components by hand:

```bash
node tools/export-theme.js shadcn <site>     # shadcn/ui: React, Tailwind v4
node tools/export-theme.js daisyui <site>    # daisyUI 5: any HTML, Tailwind v4
```

It maps the site's colours and fonts and the shared corners and touch size
onto the library's variables, darkens any colour that has to carry small
text, and refuses to write a theme with a text colour under 4.5:1
(`node tools/test-export.js`).

- **React: shadcn/ui.** Its components sit on Radix, so keyboard and screen
  reader behaviour is already right, and they are copied into the project, so
  they can be changed. Its buttons and inputs are 36px tall by default, under
  the 44px `tap` this file sets: give them `className="h-11"`. A colour theme
  cannot change a height.
- **Plain HTML: daisyUI.** Class names only, no JavaScript. Its buttons and
  inputs come out 44px from the theme. It wants the page on `bg-base-200`
  and cards on `bg-base-100`: its plain button is base-200, so it vanishes on
  a base-200 card.
- **One library per project.** MUI, Ant Design, Mantine, Chakra, Fluent and
  HeroUI each bring their own styling system, and two of them in one project
  fight. Choose one from the brief; they are not themed from here. Meta's
  Astryx is under a year old: wait.

### What a request form must ask for

A lead the owner cannot act on is worth nothing, so every form asks for these
and names the first one missing when it is not filled in:

| Field | Why |
|---|---|
| Name | who to ask for |
| **Phone** | how they get called back. A lead with no phone number is not a lead |
| Email | optional, for the confirmation |
| **Street address** | service businesses only. A ZIP alone cannot be driven to |
| ZIP | checks the service area and gives the distance |
| What they need | sets how long the job takes |
| Date and window | **a window, never an exact time**. No trade can promise 2:00pm |
| Describe the problem | optional, and worth more than it looks: the make and model means the right part is on the van |

Group them under three short headings rather than listing a dozen fields: it
reads as less work. Mark optional fields as optional; everything else is
assumed required.

The collector refuses a lead with no name or no phone number, so a form that
is wired up wrong fails loudly instead of quietly filling the owner's list
with enquiries nobody can answer.

## Do's and Don'ts

- **Do** take every shared value from `tokens/tokens.css`. **Don't** set a
  spacing, corner or timing value in a stylesheet: `node tools/tokens.js` fails.
- **Do** choose colour and type from the client's brief. **Don't** copy an
  example site's look onto a different business.
- **Do** keep one signature moment. **Don't** add a second big effect.
- **Do** check contrast with `tools/contrast.js`. **Don't** lighten an accent
  that was darkened to pass.
- **Don't** ship a site with invented facts, a placeholder, or a form that
  posts nowhere.

### Before you ship

- [ ] Real content, no placeholder text left anywhere
      (`node tools/launch-check.js <site>`)
- [ ] Real photos, one grade
- [ ] The call-to-action is in the header on every screen size
- [ ] Phone width 400px: no sideways scroll, nothing clipped
      (`node tools/audit.js dist/<site>/index.html --width 400`)
- [ ] Reduced motion on: page is complete and readable
- [ ] Keyboard: every control reachable, focus ring visible
- [ ] LCP under 2.5s on a phone connection
- [ ] `seo` block filled in with the real type, address and phone
- [ ] The form posts somewhere real, or is replaced by a link to the real
      booking system
- [ ] The form asks for a phone number, and an address if anyone has to drive
      there
- [ ] No invented claims
