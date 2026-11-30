# The website kit's locked values

What `template/` does today, for the client websites under `sites/`. The
method for designing anything is `.claude/skills/design/SKILL.md`; this
file is the facts of one implementation of it. A client's own brand beats
this file; this file beats personal taste. Read it before changing
`template/` or adding a site.

The shared values (space, corners, touch sizes, motion, the type scale)
are set once in `tokens/tokens.css`. `build.js` puts that file at the top
of every site's stylesheet. To change one, change it there, then
`node tools/tokens.js --sync` and `node tools/tokens.js`.

## 1. Layouts

A site picks one with `layout` in its `content.js`. Each is a named look
(design skill, section 4), not the only way to build a page.

| `layout` | First screen | Then | Sites |
|---|---|---|---|
| unset (showcase) | text beside a photo cut into an arch, thumbnails to browse | a marquee belt, a pinned showcase that slides sideways, tabbed prices | hvac, restaurant, ninefold |
| `atelier` | one photograph at full bleed, the headline low left | a staggered gallery, a price ledger | salon, barber, halden |
| `still` | centred, few words | slow reveals | meditation |

One signature moment per page (the pinned showcase, or the full-bleed
photograph); everything around it stays calm. Sections and `kind` are in
`sites/CLAUDE.md`.

Three more layouts are different page structures, not recolours: none has
the dot and wordmark, the pill nav, an eyebrow over every heading, the
two-tone headline, the arch, the marquee or the sideways showcase. They are
drawn by `template/layouts/` (their own markup, stylesheet and script; the
default, atelier and still layouts never load them), take every size from
the type roles in `tokens/tokens.css` and every colour from `theme.accent`
through `tools/palette.js` at build time, and use no animation library.

| `layout` | First screen | Then | Demo |
|---|---|---|---|
| `editorial` | a masthead, a display headline, a standfirst, the facts of the piece | numbered chapters with a contents column and margin notes, a price ledger, questions, the form | wellmere |
| `product` | the product large with its views, and a buy panel: name, price, finishes, one action | details, the specification beside a dimension drawing, questions, the enquiry form | tilde |
| `booking` | the services with their lengths and prices, in a four-step request (service, day and time, details, review) | how a visit goes, before you come, where and when, questions | sudworth |

The booking layout sends a request, never a booking: the times offered are
the opening hours less the service's length, the page says the business
calls to confirm, and the build refuses form words that say a time is
booked or confirmed. Its form, like every lead form, always asks for a
name and a phone number; no `content.js` can turn that off.

## 2. Colour

A site's colours are the `theme` in its `content.js`. For a new site,
`node tools/palette.js "<brand colour>" --site` prints a theme with every
text colour measured; adjust from there.

| `theme` key | CSS variable | What it is | Restaurant | HVAC |
|---|---|---|---|---|
| `bg` | `--bg` (`--ground`) | the page | `#ffffff` | `#ffffff` |
| `ink` | `--ink` | text; near-black with the brand's hue | `#1e1512` | `#101820` |
| `muted` | `--muted` (`--ink-quiet`) | secondary text | `#6f625c` | `#5b6672` |
| `line` | `--line` | hairlines and borders | `#eee7e2` | `#e4e9ef` |
| `soft` | `--soft` (`--surface`) | a tinted section background | `#fff4f1` | `#f1f6fc` |
| `tint` | `--tint` | the shape behind the hero photo | `#ffe3dc` | `#dcebfb` |
| `accent` | `--accent` | buttons, eyebrows, the dot in the wordmark | `#db2235` | `#0b63ce` |
| `tag` | `--leaf` | small labels (V, 24/7): the accent or the ink | `#1e1512` | `#0b63ce` |

- Body text needs 4.5:1 on its ground. `build.js` derives `--accent-text`
  by darkening the accent in its own hue until small text passes; large
  text uses `--accent`.
- The restaurant's `#db2235` is the binding case: 4.89:1 on white, 4.53:1
  on `--soft` `#fff4f1`, and white on it 4.89:1. Do not lighten it.
  `node tools/contrast.js darken "<colour>" "<ground>" 4.5` does the same
  for a new brand colour.
- The neutrals lean toward the accent's hue (the restaurant's warm, the
  HVAC's cool). A client with two brand colours keeps both.

## 3. Type

Two faces from Google Fonts, set as `theme.fontsUrl`, `theme.display` and
`theme.body`. Defaults: Bricolage Grotesque and Instrument Sans.

- Headings are set at 800 unless `theme.displayWeight` says otherwise. A
  soft serif (Fraunces, Newsreader) wants 500; load that weight in
  `fontsUrl` or the browser fakes the bold.
- Body 17px, line height 1.55, `54ch` wide: 45 to 60 characters in
  Instrument Sans. `ch` is the width of "0" in the loaded face, so measure
  again when the face changes.
- Headings `letter-spacing: -0.02em` and `text-wrap: balance`; uppercase
  labels `.14em`; numbers in columns `tabular-nums`.
- The template's sizes predate the shared type scale and are its own
  (hero `clamp(40px, 6.6vw, 92px)`, section titles, 20px card heads, 17px
  body, 13px eyebrows). They sit close to the roles display, title,
  heading, body and label; a new section type uses the roles
  (`var(--type-title)` and so on) directly.

## 4. Spacing and layout

- The scale is `--space-1` (4px) to `--space-24` (96px); `--space-N` is
  N x 4px. 2px is a literal hairline gap.
- `template/site.css` has gaps of 22, 28, 44 and 56 that are off the
  scale. Known; changing them moves every live site.
- Side gutter never under 20px: `max(20px, env(safe-area-inset-left, 0px))`.
- Flex or grid with `gap`. Everything stacks to one column at 860px. Test
  at 400 wide. The page never scrolls sideways.

## 5. Motion

What the kit runs:

| Thing | Duration | Ease |
|---|---|---|
| Every CSS transition | .25s to .4s on `.top`, `.nav a::after`, `.btn`, `.round`, `.thumb`, `.tabs button` | `cubic-bezier(.65, 0, .2, 1)` (`--ease`, which is `--ease-reveal`) |
| Text reveals | 0.9s, 0.08s stagger | GSAP `expo.out` |
| Hero, showcase, wipes, photo slides | 1.1 to 1.4s | GSAP `expo.inOut` |
| The locate button | | `back.out(1.6)`, the one spring |
| Scroll-linked or looping | | linear |

The hovers are slower than the 200ms the tokens give interface feedback
(`--t-quick`), and one ease-in-out does entering, exiting and moving.
Both are known; changing them changes how live sites feel, so it is a
decision for a client-by-client pass
(`docs/research/motion-values-from-shipped-systems.md`).

Rules for anything new:
- Animate `transform` and `opacity` only.
- Navigation, tabs and the main call to action do not animate.
- Reduced motion: the page is complete and static (the kit does this
  centrally).
- All content is in the HTML; nothing is hidden behind an animation that
  may not run.

## 6. Photography

- Real photos of the actual business or product, in every slot. A stock
  room is not a picture of a lamp.
- For a demo with no real photos: free-licence stock that shows the same
  kind of thing, credited in `img/CREDITS.json`; or an original render,
  labelled as one. No recognisable logos, artwork or faces you cannot
  clear.
- A hero photo is checked in the phone crop: the subject stays visible
  above the scrim. `hero.slides[0].focus` (for example `'62% 40%'`) sets
  where the crop holds.
- One treatment on every photo: the kit applies
  `saturate(1.04) contrast(1.03)`.
- WebP at quality 74, at most 1200px wide for cards and 1600px for the
  band, under 150KB each. A real `alt` for every photo.

## 7. Speed

| Measure | Target | Means |
|---|---|---|
| LCP | under 2.5s | the biggest visible thing appears |
| INP | under 200ms | taps respond |
| CLS | under 0.1 | nothing jumps |

- The first hero photo gets `fetchpriority="high"`; the rest are
  `loading="lazy"`.
- No long preloader.
- Third-party booking widgets: link out, or load on open.

## 8. Content

- Write what the visitor recognises, not what the system calls it.
- Specific beats clever: "Fitted, wired and set up on your phone in one
  visit", not "Premium smart home solutions".
- Buttons say what happens ("Request this visit"); errors say what to do
  ("Add your name so we know who to ask for.").
- **Never invent facts about a client**: no guarantee, response time,
  certification, price or review count they did not give you. The example
  sites say at the top of their `content.js` that they are invented.

## 9. What a request form must ask for

A lead the owner cannot act on is worth nothing. Every form asks for
these and names the first one missing:

| Field | Why |
|---|---|
| Name | who to ask for |
| **Phone** | how they get called back; a lead with no phone number is not a lead |
| Email | optional, for the confirmation |
| **Street address** | service businesses only; a ZIP alone cannot be driven to |
| ZIP | checks the service area and gives the distance |
| What they need | sets how long the job takes |
| Date and window | a window, never an exact time |
| Describe the problem | optional; the make and model means the right part is on the van |

Three short headings rather than a dozen fields in a row. Optional fields
say so. The collector refuses a lead with no name or no phone number.

## 10. Before you ship

- [ ] Real content; no placeholder text (`node tools/launch-check.js <site>`)
- [ ] Real photos of this business, one grade, the subject visible in the phone crop
- [ ] The call to action is in the header at every size
- [ ] `node tools/check.js dist/<site>` passes; both screenshots opened
- [ ] Reduced motion: complete and readable. Keyboard: every control, focus ring visible
- [ ] LCP under 2.5s on a phone connection
- [ ] `seo` filled in with the real type, address and phone
- [ ] The form posts somewhere real and asks for a phone number (and an address if anyone drives there)
- [ ] No invented claims
