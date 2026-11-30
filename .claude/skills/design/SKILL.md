---
name: design
description: The method for designing or redesigning any screen - a web page, a landing page, a phone app screen, a desktop tool, a dashboard, a form. Use when building new UI, when asked to make something look better, more premium or less generic, when redesigning an existing screen, or when reviewing a design. One method for everything - the order of work, the principles that always hold (hierarchy, one primary action, type and colour from tokens, contrast, spacing, states, motion by frequency), the named optional looks, the platform constraints, and the build-then-look loop.
---

# Designing a screen

This is the method under every other skill in the repo. It has two halves,
and they are different kinds of thing:

- **Principles** are true for every screen, whatever it looks like. They
  are short, and most are measured by a tool.
- **Looks** are named, optional presets: a finished set of colours, type,
  corners and materials for one kind of brief. A look is chosen from the
  brief or not used at all. No look is the default.

Nothing here tells you what a screen should look like. On unseen briefs,
style rules and taste checks imposed on a model made its designs score
lower with blind reviewers than the model working alone
(`rules/BENCHMARKS.md`). The look comes from the product; the method keeps
it readable, usable and honest.

## 1. The order of work

1. **Brief.** `brief/TEMPLATE.md`. Fill what you were told; ask at most
   five short questions, each with a suggested answer, only for needed
   lines that are empty.
2. **The job, the one thing, the one action.** Three lines, before markup:
   - *The job:* "A person comes here to ____." If you cannot finish it, the
     screen has no job yet; go back to the brief.
   - *The one thing:* the object or number that does the job (the lamp,
     the balance, the next booking, the timeline). It leads the screen.
   - *The one action:* the single primary button, next to what it acts on.
     Some screens have none (settings that save as they change); say so.
3. **Structure from the job.** Order and group the parts by what the person
   does, most important first. Take structure from the closest example
   (order, grouping, where the action sits), never its colour, type or
   pictures.
4. **Content fit.** Every picture and every sentence shows *this* product.
   List the pictures the screen needs and where each comes from before
   building (section 3, "Content").
5. **Look.** Choose from the brief: the product's own colour and faces, a
   reference, or one of the named looks in section 4. Say which and why in
   one line.
6. **Build** from tokens and the system's parts.
7. **Look at it, then fix the worst thing.** Section 6.

Colour is decided late because it is the easiest thing to change;
structure decided late is a rebuild.

## 2. The principles

Each is a sentence, why it holds, and what checks it.

**Hierarchy: one thing leads.** A person should be able to say what the
screen is about from across the room. Size, weight, contrast and space all
make hierarchy; use whichever the product's character suits. A dense tool
leads with the work itself, not with a headline. *Checked by looking.*

**One primary action.** One control per view is styled as the primary;
others are visibly secondary. Per-row actions and filters are not
competitors. *Checked by looking; `tools/slop.js` counts as advice.*

**Type comes from the scale.** Seven roles in `tokens/tokens.css`:
display, title, heading, body, small, label, mono. The upper four are
fluid from a 400px phone to a 1440px desktop. Pick roles, not pixel
values; `tokens/roles.css` has the classes (`.type-display` ...). The
typefaces are the product's: set `--font-display` and `--font-text`.
Numbers in columns use `var(--numeric-tabular)`. A dense desktop tool may
set its body at `--type-small`; say so once, on the root. A look brings
its own sizes (section 4); do not mix a look's sizes with the scale's.

**Colour comes from one brand colour.**
`node tools/palette.js "#rrggbb"` builds the neutral ramp, the accent
ramp and every role (`--ground --surface --surface-2 --line --ink
--ink-quiet --ink-faint --accent --on-accent --accent-text --good --warn
--bad`), for light and dark, and prints the measured contrast of each.
`--site` prints a website `theme`. The neutrals are tinted toward the
brand's hue, and status colours step aside when the brand sits on them.
Use more hues when the product has them (a data chart, a brand with two
colours); the palette is the floor, not a limit.

**Contrast is measured, never judged.** Text 4.5:1 (3:1 at 24px and up,
or 18.66px bold); icons, field edges and focus rings 3:1. Over a
photograph, against the pixels behind the letters. *`tools/check.js`,
`tools/audit.js`, `tools/contrast.js`.*

**Spacing comes from the scale.** `--space-1` (4px) to `--space-24`
(96px) in `tokens/tokens.css`; `--space-N` is N x 4px. Lay out with flex
or grid and `gap`. Related things sit close, unrelated things far; that
does more than a border. A value off the scale carries a comment saying
why. 44px is a touch size (`--tap`), not a spacing step.

**Text fits its box.** No word cut off, wrapped into its border, split in
the middle or running under another. Design for the longest real string,
then check at both sizes. *`tools/check.js`.*

**Every control has its states.** Rest, hover (desktop), pressed, keyboard
focus (a visible ring, 3:1), disabled, and where it applies loading, empty
and error. A real `<button>`, `<a>` or `<input>`, never a clickable
`<div>`. *`tools/check.js`, `tools/slop.js` point 17, the recipes in
`app-style/recipes/states`.*

**Motion by how often it happens.** Pressed all day (tabs, typing,
keyboard shortcuts): no animation, or under 100ms. Occasional (a menu, a
sheet, a toast): 150 to 300ms on `--ease-out`. Rare (a first arrival, a
product opening): the only place for something expressive. Animate
`transform` and `opacity`; never ease-in; under reduced motion the state
still changes and the movement goes. Durations and curves are tokens
(`--t-*`, `--ease-*`, `--spring`). *`tools/motion.js`; the method is the
`animate` skill.*

**Content: this product, these words.** Every image shows the thing the
page is about, in every crop the page makes of it (a hero that hides the
product on a phone has failed). Words say what the person recognises;
buttons say what happens. Where the right picture does not exist, do not
substitute a nearby one: make an honest one (a render, a diagram, the
product's own interface), leave a labelled slot, or restructure the page
so it does not need it. Never invent facts about a real business. *The
content-fit question in `tools/critic.md`; `tools/launch-check.js`.*

**It works without the extras.** Readable with scripts off, complete under
reduced motion, usable by keyboard, no sideways scroll. *`tools/check.js`.*

## 3. Platform constraints

| | Phone app screen | Desktop app screen | Website |
|---|---|---|---|
| Mark it | `<meta name="platform" content="phone">` | `<meta name="platform" content="desktop">` | nothing: it must work at both |
| Checked at | 400 x 860 | 1280 and 1440 wide | 400 and 1280 |
| Targets | 44px | 24px | 44px on a phone |
| Side gutter | 16px | 20px | 20px |
| Body text | 16px; inputs 16px or iOS zooms | 13 to 14px in a dense tool, 16px elsewhere | 16 to 17px, 45 to 75 characters a line |
| Primary action | low, at the thumb | next to what it acts on | in the header and the hero |
| Also | safe areas (`env(safe-area-inset-*)`); a bar that summarises is anchored, a bar that navigates may float | every action reachable by keyboard; shortcuts shown where they are used | LCP under 2.5s; the first photo `fetchpriority="high"` |

A phone screen with no desktop layout is marked `phone` and is never shown
stretched across a desktop window: `tools/shots.js` frames it as a phone,
and `tools/check.js` checks it at 400 only. If it should work on a
desktop, design that layout; do not let a 400px column float in 1440.

Work surfaces (an editor, a list to work through, settings): the
`work-surface` skill.

## 4. Looks: named, optional presets

A look is a decision somebody already made for one kind of brief. Use one
only when the brief asks for it or gives a reference like it; otherwise
build the product's own from the scale and the palette. Each look keeps
every principle above.

| Look | What it is | Use when the brief says | Where |
|---|---|---|---|
| **soft-pill phone** | large regular-weight type, two-tone headings, one pill with circles the same height, photos fading into a dark or near-white ground, a floating dock | a consumer app that should feel like a current iOS redesign; media, food, travel, rewards | `app-style/app-style.css`; the `app-style` skill |
| **plain tool** (phone) | semibold one-tone headings, 12px corners, solid surfaces | an app people work in rather than browse | `app-style/styles/plain.css` |
| **dark glass** (desktop) | near-black ground, light streaks, translucent panels, one white button | dark, cinematic, glass, "like a pro creative tool" | `app-style/desktop/`; its README |
| **work surface** (desktop) | opaque dense panes, 13px type, quiet chrome, the work brightest | an editor, an inbox, settings used for hours | `work-surface` skill |
| **showcase site** | a text-and-photo hero, a marquee belt, a pinned sideways showcase, tabbed prices | a local business comparing services | `template/`, `layout` unset; `DESIGN.md` |
| **atelier site** | one photograph at full bleed, a staggered gallery, a price ledger | the picture sells better than the paragraph | `layout: 'atelier'` |
| **still site** | centred, slow, few words | calm is the brief | `layout: 'still'` |
| **editorial site** | a masthead, a display headline, numbered chapters with contents and margin notes, a price ledger, the form last | the business sells what it knows, and the case is made in words | `layout: 'editorial'`; `sites/wellmere` |
| **product site** | the product large with its views, a buy panel (finishes, price, one action), specs beside a drawing | one product, chosen by looking and checking | `layout: 'product'`; `sites/tilde` |
| **booking site** | the services with lengths and prices, a four-step booking request on the first screen | people come to book a service | `layout: 'booking'`; `sites/sudworth` |
| **plain tool** (desktop, responsive) | the plain look's semibold one-tone headings and hairlines, on desktop parts: a frame, a sortable table, stat tiles, charts, states, a list with its detail | a business tool, a back office, an inbox, light | `app-style/tool.css`; `examples/dashboard`, `examples/requests` |

Dark glass on briefs that did not ask for it scored about two points lower
than no preset (`rules/BENCHMARKS.md`, round 1). That is what "optional"
means here.

## 5. Redesigning something that exists

1. Keep the brand: their logo, colour and name. Structure changes; the
   brand does not.
2. Write the job, the one thing and the one action for the screen as it is.
3. Use its real data and its real "before" screenshot.
4. Fix in this order: what is broken (`tools/check.js`), then structure
   (order, grouping, what leads), then type and spacing onto the scales,
   then colour through the palette from their brand colour, then motion.

The `app-redesign` and `redesign-eye` skills carry the detail.

## 6. Build, then look

The measured checks first; they exit non-zero and do not argue.

```bash
node tools/check.js <page>                 # breakage at the page's sizes; screenshots in .check/
node tools/audit.js <page> --width 400     # one page in depth: contrast against the painted pixels, with the fix
node tools/motion.js <page>                # if anything moves
node tools/shots.js <page> --screens 3     # 1440x900 and 400x860, several screens down
```

Then open every screenshot and ask, in this order:

1. Is anything broken that the checks cannot see (a picture of the wrong
   thing, an empty half of the screen, a crop that hides the subject)?
2. **Does every image and every word show this product?**
3. With the words covered, would you know what business this is?
4. What leads, and is it the one thing?
5. Does it look like the brief's mood words?

Fix the worst thing; look again. Stop when a round finds nothing. One
round is the minimum; more rounds are worth it only while they find
breakage or a mismatch with the brief.

What does not drive changes: `tools/slop.js`. It measures taste signals
(type sizes, badges, grid share, radii). Read it; change a design for
taste only on the notes of a reviewer who did not build it
(`tools/critic.md`). Repairs made to satisfy it scored lower, and it
fails screens reviewers rated best.

Never ask a model whether a ratio passes; `tools/contrast.js` divides.

## 7. Before calling it done

Only things that are true or false:

- [ ] The job, the one thing and the one action are written at the top of the file
- [ ] `node tools/check.js <page>` passes, and the screenshots were opened
- [ ] Every image shows this product, in the phone crop too; nothing is a stand-in passed off as the product
- [ ] Type sizes are roles from the scale (or the chosen look's own); colours are roles from the palette
- [ ] Keyboard reaches every control and the focus ring is visible
- [ ] Reduced motion: complete and still; scripts off: readable
- [ ] No invented fact about a real business; invented examples say they are invented
- [ ] The report says which look was used (or none), what is left that code cannot do, and gives the screenshot paths
