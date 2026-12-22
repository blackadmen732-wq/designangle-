# Design Angle

A lightweight design-engineering toolkit. It helps a capable model build,
animate and check its own design: parts, tokens, motion, accessibility and
breakage checks, and matching against a reference. It does not replace the
model's creative judgment, and it imposes no house look. Read this page,
then only what your job needs.

**For any AI coding agent.** This file is the one set of instructions for
every tool: Claude Code reads it through `CLAUDE.md`; Codex, Cursor, GitHub
Copilot, Gemini CLI, Jules and others read `AGENTS.md` directly. The design
values are in `DESIGN.md`, in the [DESIGN.md format](https://github.com/google-labs-code/design.md)
those tools understand. The methods under `.claude/skills/` are plain
Markdown: Claude Code loads them on its own, and any other agent opens the
`SKILL.md` the table below names for the job.

**Setup.** Node.js 20 or newer. Building needs no install: `node build.js`.
The browser checks need Playwright: `npm install`, then
`npx playwright install chromium`.

**Straight talk comes first, and it is not optional.** Read
`.claude/skills/straight-talk/SKILL.md` before any design, build or deploy. Say
problems the moment you see them; never swap the owner's assets or asks without
saying so; passing checks never means it looks good; report the bad first; visual
work is done only when the owner approves the screenshots. Hooks in
`.claude/settings.json` put these rules in front of every message and block any
deploy the owner has not approved since the last edit.

**Start from the product, not a layout.** Understand what the business
sells, who uses the screen and what they do there, then design for that.
Benchmarks on unseen briefs showed that rules, layouts and review loops
imposed on the model made its designs worse, not better
(`rules/BENCHMARKS.md`). Everything creative in this repo is optional.

**Examples teach structure, never appearance.** Take an example's
hierarchy, grouping, primary action and interactions; choose colour, type,
imagery, materials and motion fresh from each product's brief. A flower
shop does not inherit an invoicing app's black and metallic light.

**Before designing anything, get a brief.** Fill `brief/TEMPLATE.md` from
what you were told. If a line marked *needed* is empty, ask (at most five
short questions, each with a suggested answer); do not guess. Why:
`docs/WHY-AI-DESIGN-IS-GENERIC.md`.

## Start here

| The job | Read first | Then, if needed |
|---|---|---|
| A client's website | `sites/CLAUDE.md` | `DESIGN.md`, the shared values and the rules |
| An HVAC, plumbing, electrical or roofing website | `docs/web/hvac-playbook.md`: what to get from the client, and what the law asks | `sites/CLAUDE.md` |
| A video: a reel, a link, a screen recording | `.claude/skills/watch/SKILL.md` | `tools/watch-video.py` |
| A web page that is not a business: a product, a portfolio, docs | `sites/CLAUDE.md`, the part on `kind` | `DESIGN.md` |
| A desktop app screen: an editor, a studio, a launcher, a dashboard, a business tool | Choose the look from the brief. `app-style/desktop/` (dark glass) is one preset, only for briefs that ask for dark, cinematic or glass, or give a reference like it. Benchmarks: `rules/BENCHMARKS.md` | `.claude/skills/design/SKILL.md` for the method |
| A logo in a reference picture | `.claude/skills/logo-recreate/SKILL.md` | `tools/trace-logo.py` |
| A background, or making one move | `.claude/skills/animated-backgrounds/SKILL.md` | `app-style/desktop/art.js` |
| Glass: a bar, tab bar, button or menu floating over a photo or video | `app-style/materials/liquid-glass.css` (its header holds Apple's rules) | `app-style/materials/index.html`, the proof |
| Choosing fonts for a site | `tokens/fonts.json`: thirteen pairings by mood, picked with `theme.fonts` | `sites/CLAUDE.md` |
| A React app or HTML page on a component library, in a client's look | `node tools/export-theme.js shadcn\|daisyui <site>` writes the library's own theme | `DESIGN.md`, "With a component library" |
| A phone app screen | `.claude/skills/app-style/SKILL.md` | `app-style/styles/` when the brief wants a tool, not a brand |
| A business's own numbers: money, bookings, a day's schedule | `app-style/charts/index.html`, every chart and which question it answers | `app-style/examples/lake-boats/`, the charts at work |
| Redesigning an existing app or screen | `.claude/skills/app-redesign/SKILL.md` | `.claude/skills/redesign-eye/SKILL.md`, to brief and present it her way |
| The owner panel, the database, the edge functions | `portal/CLAUDE.md` | the app-style skill, for the panel's screens |
| Motion | `app-style/recipes/README.md` for tested interaction recipes (expand, menu, sheet, modal, steps, cart, undo, reflow, states); `.claude/skills/animate/SKILL.md` | `.claude/skills/review-animations/SKILL.md`, to critique it |
| Any other screen | `.claude/skills/design/SKILL.md` | |

The design skill is the method under all of them: the order of work, the type,
colour, spacing and motion systems, the phone rules, and how to fix something
that looks bad. The other skills say when to open it. A copy edit does not
need it.

## One design system

- `tokens/tokens.css` holds the space scale, the corners, the touch sizes and
  the motion, for the websites, the app screens and the panel alike. Change a
  value there, never in a stylesheet: `node tools/tokens.js` fails if anything
  sets its own.
- `DESIGN.md` carries the same values as YAML, for any AI tool, with the rules
  and the reasons. Its colour, spacing, corner and motion blocks are written
  by `node tools/tokens.js --sync`; never edit those by hand.
- `template/` draws every website; a client's look is the `theme` in its
  `content.js`.
- `app-style/` draws the app screens, in her look by default. `app-style/styles/`
  holds other looks for the same parts and markup.

## Five rules that are not style

Breaking these loses money or breaks trust. Each is enforced in code, and its
detail lives beside that code.

1. **A phone-button tap is not a phone call.** Never report one as the other. `portal/CLAUDE.md`
2. **No automated text without registration and consent.** Do not add a bypass. `portal/CLAUDE.md`, `OFFER.md` section 5
3. **Never launch a client fact they did not give you.** No guarantee, response time, price, review count or certification unless the client said it. `sites/CLAUDE.md`
4. **A lead needs a name and a phone number.** The collector refuses one without them. `portal/CLAUDE.md`
5. **Distances are estimates and say so.** `portal/CLAUDE.md`

## Checking work

Look before saying it is done. The measured checks come first: they exit
non-zero, so they can gate a build. Then open the screenshots. Then judge.

```bash
node build.js                            # every site into dist/; node build.js hvac for one
node tools/test-sections.js              # a wrong section list or kind cannot reach a built page
node tools/test-layouts.js               # every layout renders; counter invents no number, hours or service
node tools/tokens.js                     # one set of tokens: DESIGN.md and tokens/motion.json included
node tools/test-vendor.js                # no website needs a CDN for its motion
node tools/test-charts.js                # the charts draw what they are given (--browser presses them)
node tools/test-fonts.js                 # font pairings complete and picked by name (--online fetches them)
node tools/test-export.js                # shadcn/ui and daisyUI themes: every variable set, every text readable
npm run design:lint                      # DESIGN.md against the design.md format
node tools/check.js [page]               # 400x860 and 1280x900: contrast, tap size, sideways scroll; shots in .check/
node tools/audit.js <page> --width 400   # one page in depth: contrast against the painted ground, with the fix
node tools/slop.js <page>                # advice only: taste signals, never a reason to change a design
node tools/motion.js <page>              # every animation measured; filmstrips in .check/motion/
node tools/match.js <page> <ref.png>     # against a reference: side by side and a score out of 100
```

**What blocks and what does not.** `check.js` and `motion.js` catch
breakage: words cut off, overlap, sideways scroll, contrast, broken images,
motion that ignores reduced motion. Fix those always. `slop.js` measures
taste (type sizes, badges, spacing grid, radii); it is advice and never
blocks. On unseen briefs, repairs made to satisfy it scored lower with
blind reviewers, and it fails screens reviewers rated best
(`rules/BENCHMARKS.md`). Change a design for taste only on a blind
reviewer's notes.

Never ask a model whether a ratio passes. Do open the screenshots, and for
anything that moves, the filmstrips: a recording once caught a tab hidden
under a floating button that every audit had passed. The websites carry
their own GSAP and Lenis (`template/vendor/`), so they need no CDN. For any
other page that loads from cdnjs, jsDelivr or unpkg where those are blocked,
the checks serve the same version from npm (`tools/cdn.js`).

## Layout

```
AGENTS.md             this map, for every AI agent
CLAUDE.md             points Claude Code at this file
DESIGN.md             the shared values and the websites' rules, in the design.md format
OFFER.md              packages, and the rules that protect the business
tokens/tokens.css     the shared scales and motion
tokens/motion.json    the same motion as numbers, for JavaScript (Motion, GSAP)
tokens/fonts.json     font pairings by mood, and Apple's text sizes
build.js              sites/<name>/content.js into static files in dist/
template/             the websites' shared design, motion and tracking; vendor/ holds GSAP and Lenis
sites/                one folder per site (sites/CLAUDE.md)
portal/               owner panel, schema, edge functions (portal/CLAUDE.md)
app-style/            the app style: parts, icons, charts, styles/, recreations, examples
tools/                checks: check, audit, slop, motion, tokens, test-sections, launch-check
                      export-theme: a site's look as a shadcn/ui or daisyUI theme
                      makers: preview, photos.py, cutout.py, reel, watch.py, watch-video.py, compare, critique.py
docs/research/        the research the design decisions came from
.claude/skills/       design, app-style, app-redesign, redesign-eye, animate, review-animations,
                      logo-recreate, animated-backgrounds
```
