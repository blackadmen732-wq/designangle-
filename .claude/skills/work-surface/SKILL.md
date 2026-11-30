---
name: work-surface
description: Design a dense tool screen people work in for hours - an editor with a timeline, a canvas with tools, an inspector, a list with its detail, a settings screen, a command palette, toasts, a card for reviewing a proposed change. Covers when to use opaque panes instead of glass, density and type size, keyboard-first controls, and how much motion each action earns by how often it happens. Use when the brief is a desktop tool, a pro app, an admin or back-office screen, or anything described as "an editor", "a workspace", "a studio", "settings", "an inbox", or "for hours".
---

# Work surfaces

Guidance, not rules. The benchmarks in `rules/BENCHMARKS.md` showed that
rules imposed on a model made its designs worse; what helped was
understanding the job. So this skill explains why a work surface differs
from a home screen or a website, gives the parts and two finished
examples, and leaves the look to the brief. Read
`.claude/skills/design/SKILL.md` first: name the job, find the one thing.

## Is this a work surface?

Yes when the person **makes or processes something here for a long time**
and comes back every day: cutting video, editing a document, triaging
tickets, keying orders, tuning settings before a session. No when the
screen is visited, read or browsed: a home, a sign-in, a store front, a
landing page. Those can be expressive; a work surface is productive (the
split IBM Carbon makes for motion, `docs/research/work-surface-sources.md`).

A product usually has both: CINEVORA's home (`cinevora-home`) is lit and
glassy; its editor (`editor-workspace`) is not. Same brand, same accent,
different job.

## What changes, and why

| Choice | On a work surface | Why |
|---|---|---|
| **Surfaces** | Opaque panes split by hairlines. Glass only for what floats over the work: the command palette, a menu, a toast. | People read 13px text on these panes for hours. Blur behind small text costs contrast and frames, and depth stops meaning anything when everything floats. Apple keeps translucency for floating layers and lets people turn it off. |
| **The brightest thing** | The work itself: the picture, the document, the canvas. | Chrome that competes with the work is the commonest failure of a dark editor. No streaks, glows or sweeps behind a timeline. |
| **Type** | Content 14px, chrome 13px, small labels 12px; numbers in tabular figures; timecode in the system monospace. | macOS sets body text at 13pt (Apple HIG). Columns of numbers that change width jitter while they update. |
| **Controls** | 28px buttons, 24px fields, 36px pane heads. Targets at least 24px. | A mouse, not a thumb: WCAG 2.5.8 asks for 24px; Primer's small control is 28px. `tools/check.js` and `tools/audit.js` hold desktop screens to 24px. |
| **Edges** | Dense inside, but text keeps 20px from the window edge. | Cramped against the frame reads as unfinished; `check.js` measures it. |
| **Keyboard** | Every frequent command has a key, shown where it is used (`.kbd` on the button, in the palette). A command palette (Ctrl/Cmd K) reaches everything. Esc closes and gives focus back. | Experts stop using the mouse for what they do often. A key nobody can discover is not a feature. |
| **Accent** | One colour for selection and the active tool, quietly (`--sel` at 16%). Status keeps its own tones. | The selection is the second most important thing on screen after the work. |
| **Primary action** | One solid button, for the decision in front of the person now (Accept), not for the rare final step (Export). | The primary is what the screen is for at this moment. |

## Motion by how often it happens

| How often | Examples | Motion |
|---|---|---|
| All day (hundreds of times) | select a clip or row, scrub, move the playhead, switch a tool, toggle a track, type in a field | **None.** Instant. A 150ms fade on selection is 25 seconds of waiting a day, and it feels like lag. |
| Several times an hour | open the palette or a menu, a toast, a disclosure, a switch | **Fast and small**: 120 to 200ms, opacity and at most 8px or a 2% scale, the ease-out token. |
| Rarely | export finished, first launch, an empty project | May take 300 to 400ms, or a bit of character. Still never blocks input. |
| Never on a work surface | background light, ambient loops, arrival staggers on every load | Save them for the home and the sign-in. |

`tools/motion.js` measures it: give the page a tour of the frequent and
occasional actions (`<script type="application/json" id="motion-tour">`)
and read which ones animated. Both examples score 100.

## Structure from the job, not from these examples

| The job | Structure that fits | Example |
|---|---|---|
| Make something with tools around it | the work in the centre, as large as it can be; what you can use on one side (bin, layers, assets); what you are deciding on the other (inspector, review); where it is in time or space across the bottom (timeline, pages) | `app-style/examples/editor-workspace` |
| Go through items one by one | a narrow, scannable list; the selected item's detail wide beside it; actions on the detail; the next item one key away | `app-style/examples/tickets` (light); `.listdetail` and `.lrow` on dark glass |
| Change how it behaves | categories left; one readable column (about 760px); rows of name, one line of help, control at the far edge; changes apply at once and say "Saved"; the destructive action last, alone | `app-style/examples/settings` |
| Review a proposed change (from a person or an assistant) | what it replaces and what it becomes (`.diff`), why in one sentence, Accept and Reject with keys, the affected object marked in place (`.clip.proposed`), Undo in the toast after | the review card in `editor-workspace` |

Take the structure. Choose the look from the brief: an audio tool may be
warm grey, a CAD tool light, a spreadsheet white. The parts take any
accent (`--accent: r g b` on the body).

## Parts

On dark glass: `<body class="dg ws">` and the parts listed under "Work
surfaces" in `app-style/desktop/README.md` (`.workspace`, `.panes`,
`.pane`, `.tbtn`, `.asset`, `.monitor`, `.transport`, `.props`,
`.timeline`, `.clip`, `.playhead`, `.listdetail`, `.settings`, `.srow`,
`.switch`, `.proposal`, `.diff`, `.palette`, `.toast`, `.statusbar`). On
the light plain look: `app-style/tool.css` (a frame, a sortable `.t-table`,
`.t-stat` tiles, `.t-chart` with a tooltip and a table view, `.t-meter`,
loading, empty and error `.t-state`s, `.t-ld` list and detail), shown in
`app-style/examples/dashboard` and `app-style/examples/requests`. On
another look, copy the structure and the numbers in the table above, not
the CSS.

## Check

```bash
node tools/check.js <page>        # breakage at 1280 and 1440 (mark the page desktop)
node tools/audit.js <page>        # desktop rules on their own: 24px targets, 13px body floor
node tools/motion.js <page> --desktop
node tools/shots.js <page> --sizes 1280x900,1440x900
```

Then open the shots. Things the checks cannot see and reviewers do: a pane
that repeats another, a timeline that cannot show where the cuts are, a
primary button for the wrong moment, chrome brighter than the work.
