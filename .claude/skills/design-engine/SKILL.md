---
name: design-engine
description: The one place to start any design request - "I want to design X", "make a landing page for...", "design a settings screen", "build me a dashboard / an app screen / an editor / a website". Runs Design Angel's whole method in order - the brief (asking at most five questions, each with a suggested answer), the structure from the job, the parts, the UI/UX and accessibility basics, the build, then the checks and at least three look-and-fix rounds with screenshots - and ends with an honest rating. Use it first whenever someone asks to design, redesign or build any screen or page; it routes to the other skills.
---

# Design engine: from "I want to design X" to a checked screen

Follow the steps in order. Each step names the one file it needs; open
nothing else unless the step says so. Why this order: AI design comes out
generic when it guesses the brief, never looks at what it made, and
copies an example's look instead of its structure
(`docs/WHY-AI-DESIGN-IS-GENERIC.md`). Rules and review loops imposed on
top made results worse in this repo's benchmarks (`rules/BENCHMARKS.md`),
so everything below is a method, not a style.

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
| A website for a business, or a page selling one product | `sites/<name>/content.js` and `node build.js <name>` | `sites/CLAUDE.md` (the part on `kind`) |
| A phone app screen | `app-style/app-style.css` (or `styles/plain.css` for a tool) | `.claude/skills/app-style/SKILL.md` |
| A desktop app: home, sign-in, a dashboard on one number, browsing | the look the brief asks for; dark glass (`app-style/desktop/`) only when it asks for dark, cinematic or glass | `app-style/desktop/README.md`, "Start here" |
| A work surface: an editor, a list to work through, settings, anything used for hours | the work-surface parts | `.claude/skills/work-surface/SKILL.md` |
| A redesign of something that exists | its real data and its before | `.claude/skills/app-redesign/SKILL.md` |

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

## 4. The basics every screen gets

Not taste: these are what the checks measure, so build them in rather
than fix them after.

- Text contrast 4.5:1 (3:1 for large text); a quiet grey still passes.
- Targets 44px on a phone, 24px with a mouse; inputs 16px on a phone.
- 20px from the window edge on a website or desktop screen, 16px on an
  app screen; nothing scrolls sideways.
- One spacing scale (`tokens/tokens.css`), two typefaces at most, two
  weights per face, tabular figures for numbers in columns.
- Every control reachable by keyboard with a visible focus ring; a real
  `<button>`, `<input>` or `<a>`, never a clickable `<div>`.
- Motion only where it has a job, scaled by how often it happens (the
  table in the work-surface skill); everything complete and still under
  reduced motion; content readable if scripts never load.
- Real words: what the person recognises, buttons that say what happens,
  no invented facts about a real business.

## 5. Build, then look: at least three rounds

Mark a desktop page `<meta name="platform" content="desktop">`. Then
repeat until a round finds nothing worth fixing, at least three times:

```bash
node tools/check.js <page>                     # breakage: fix every FAIL
node tools/audit.js <page>                     # contrast against the painted pixels, with the fix
node tools/motion.js <page> --desktop          # if anything moves (add a motion tour)
node tools/shots.js <page> --sizes 1280x900,1440x900 --screens 3   # or 400x860 for a phone
```

Open every screenshot. Each round, write down the worst thing you see (a
cut word, a weak hierarchy, a pane that repeats another, light behind
text, an empty half of the screen) and fix that one first. `slop.js` is
advice only: change taste on a reviewer's note, not on its score.

## 6. Say how good it is

End with a short rating out of 10 on the criteria in
`docs/research/QUALITY-AUDIT.md` (hierarchy, typography, spacing, colour
and material, motion, usability, originality), what makes it look
premium or generic, which checks passed, the screenshot paths, and what
is left that code cannot do (a real photograph, a licensed font, a logo).

## Worked example

"I want to design a settings screen for our video editor": the brief
had everything but the mood, so one question ("Dark, exact, quiet; like
a pro editor?" accepted). Step 2: a work surface. Step 3: the job is
tuning how the editor looks before a long session; the one thing is the
background choice, previewed live; the one action is none (changes apply
at once), with Reset last and alone. Built from the work-surface parts;
four rounds fixed a class collision that doubled every row's padding,
light crossing the text, a 20px switch and a switch that moved under
reduced motion. Result: `app-style/examples/settings`.
