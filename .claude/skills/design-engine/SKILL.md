---
name: design-engine
description: The one place to start any design request - "I want to design X", "make a landing page for...", "design a settings screen", "build me a dashboard / an app screen / an editor / a website". Runs Design Angel's whole method in order - the brief (asking at most five questions, each with a suggested answer), the structure from the job, content fit (every image and word shows this product), the look chosen from the brief, the UI/UX and accessibility basics, the build, then the checks and look-and-fix rounds with screenshots - and ends with an honest rating. Use it first whenever someone asks to design, redesign or build any screen or page; it routes to the other skills.
---

# Design engine: from "I want to design X" to a checked screen

Follow the steps in order. Each step names the one file it needs; open
nothing else unless the step says so. The method behind the steps, with
the reason for each principle, is `.claude/skills/design/SKILL.md`; this
skill is the route through it. Why this order: AI design comes out generic
when it guesses the brief, uses a house style, shows content that is not
the product's, and never looks at what it made
(`docs/WHY-AI-DESIGN-IS-GENERIC.md`). Style rules and taste checks imposed
on top made results worse in this repo's benchmarks
(`rules/BENCHMARKS.md`), so nothing below says what the screen should
look like.

## 1. Brief (2 minutes)

Copy `brief/TEMPLATE.md` to `brief/<project>.md` and fill every line you
can from what you were told. If a line marked *needed* is still empty, ask
**once**, at most five short questions, each with a suggested answer the
person can accept with one word:

> 1. Who uses it, and how often? (Suggested: "owners, at a desk, daily")
> 2. Mood in three words, and one product it should feel like? (Suggested: "calm, exact, warm; like Things")

If every needed line is filled, do not ask: start. Say what you decided
for the lines that were not needed, one line each, at the top of the file.

## 2. What kind of screen is it?

| It is | Build with | Read |
|---|---|---|
| A website for a business, or a page selling one product | `sites/<name>/content.js` and `node build.js <name>`, with the `layout` whose structure fits the job: the showcase, `atelier`, `still`, `editorial` (a case made in words), `product` (one product) or `booking` (people come to book) | `sites/CLAUDE.md` (the parts on `kind` and `layout`), `DESIGN.md` |
| A phone app screen | the type scale and a palette from the brand colour; or the soft-pill look (`app-style/app-style.css`) or the plain tool look (`styles/plain.css`) when the brief asks for one | `.claude/skills/app-style/SKILL.md` |
| A desktop app: home, sign-in, a dashboard on one number, browsing | the type scale and a palette; dark glass (`app-style/desktop/`) only when the brief asks for dark, cinematic or glass | `app-style/desktop/README.md`, "Start here" |
| A business tool: a dense dashboard, a table to sort and filter, a list with its detail, light | the type scale, a palette, and the plain tool parts in `app-style/tool.css` | `app-style/examples/dashboard` (desktop), `app-style/examples/requests` (1440 down to a phone) |
| A work surface: an editor, a list to work through, settings, anything used for hours | the work-surface parts | `.claude/skills/work-surface/SKILL.md` |
| A redesign of something that exists | its real data and its before | `.claude/skills/app-redesign/SKILL.md` |

Mark an app screen with its platform: `<meta name="platform"
content="desktop">` or `content="phone"`. The checks and the screenshots
then use the sizes it is really seen at. A website sets neither.

Optional second opinion for a desktop screen: `node tools/decide.js
brief/<project>.md` names the pattern and the closest example.

## 3. Structure from the job, then parts

Write three lines before any markup:

- **The job:** "A person comes here to ____."
- **The one thing:** the object or number that does the job. It is the
  largest, highest-contrast thing on the screen.
- **The one action:** the single solid button, placed next to what it
  acts on.

Take the closest example's **structure** (order of parts, grouping, where
the action sits), never its colour, type or imagery. Use the system's
parts; a part you need and cannot find goes into the stylesheet with a
comment, not into a `<style>` block, so the next screen has it.

## 4. Content fit: does every image and every word show THIS product?

Before building, list what the screen shows and where each thing comes
from. One line each:

| Slot | Must show | Source |
|---|---|---|
| hero photo | the lamp, lit, in a room | an original render (no photo exists) |

Rules:

- A picture of something near the product is not a picture of the
  product. Rooms from a heating company's site do not show a lamp.
- Where the right picture does not exist: make an honest one (a render or
  a diagram, labelled as one), use the product's own interface, leave a
  labelled slot, or drop the section. Do not pass a stand-in off as the
  product.
- Check every crop the page makes: the subject must stay visible on a
  phone, above any scrim and clear of the headline.
- Words: names, numbers and claims belong to this product. An invented
  example says it is invented, on the page as well as in the file. A real
  business gets no fact it did not give you.

Use only images you have the right to use; credit them in the site's
`img/CREDITS.json`.

## 5. The look, and the basics every screen gets

**The look** comes from the brief's mood words, brand and references. Say
in one line what it is and why. Type sizes are the seven roles in
`tokens/tokens.css` (`tokens/roles.css` has the classes); colours are
`node tools/palette.js "<brand colour>"` (light and dark, contrast
measured; `--site` for a website theme). A named look
(`.claude/skills/design/SKILL.md`, section 4) only when the brief asks.

**The basics** are not taste: they are what the checks measure, so build
them in rather than fix them after.

- Text contrast 4.5:1 (3:1 for large text); a quiet grey still passes.
- Targets 44px on a phone, 24px with a mouse; inputs 16px on a phone.
- 20px from the window edge on a website or desktop screen, 16px on a
  phone app screen; nothing scrolls sideways.
- Text fits its box at both sizes, with the longest real string: nothing
  cut off, nothing wrapped into its own border.
- Spacing from the scale; numbers in columns in tabular figures.
- Every control reachable by keyboard with a visible focus ring; a real
  `<button>`, `<input>` or `<a>`, never a clickable `<div>`.
- Motion only where it has a job, scaled by how often it happens;
  everything complete and still under reduced motion; content readable if
  scripts never load.

## 6. Build, then look

Repeat until a round finds nothing worth fixing:

```bash
node tools/check.js <page>                     # breakage: fix every FAIL
node tools/audit.js <page>                     # contrast against the painted pixels, with the fix
node tools/motion.js <page> --desktop          # if anything moves (add a motion tour)
node tools/shots.js <page> --screens 3         # 1440x900 and 400x860; a phone screen is framed as a phone
```

Open every screenshot. Each round, ask the five questions in the design
skill (section 6); the second is the content-fit question again, now
against the pixels: does every image and every word show this product, in
this crop? Write down the worst thing you see (a cut word, a weak
hierarchy, a picture of the wrong thing, an empty half of the screen) and
fix that one first. Fix breakage and mismatches with the brief;
`slop.js` is advice only, and a taste change waits for a reviewer's note.
One round is the minimum. Each further round is worth it only while it
finds something.

## 7. Say how good it is

End with a short rating out of 10 on the criteria in
`docs/research/QUALITY-AUDIT.md` (hierarchy, typography, spacing, colour
and material, motion, usability, originality), what makes it look
premium or generic, which checks passed, the screenshot paths, the
content-fit table with any slot that is still a stand-in, and what is
left that code cannot do (a real photograph, a licensed font, a logo).

## Worked example

"I want to design a settings screen for our video editor": the brief
had everything but the mood, so one question ("Dark, exact, quiet; like
a pro editor?" accepted). Step 2: a work surface. Step 3: the job is
tuning how the editor looks before a long session; the one thing is the
background choice, previewed live; the one action is none (changes apply
at once), with Reset last and alone. Content fit: the previews are the
editor's own backgrounds, so no outside picture is needed. Built from the
work-surface parts; four rounds fixed a class collision that doubled every row's padding,
light crossing the text, a 20px switch and a switch that moved under
reduced motion. Result: `app-style/examples/settings`.
