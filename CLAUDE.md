# Design Angle

A lightweight design-engineering toolkit. It helps a capable model build,
animate and check its own design: parts, tokens, motion, accessibility and
breakage checks, and matching against a reference. It does not replace the
model's creative judgment, and it imposes no house look. Read this page,
then only what your job needs.

**One method, in one place: `.claude/skills/design/SKILL.md`.** It
separates principles that hold for every screen (hierarchy, one primary
action, type and colour from tokens, contrast, spacing, text that fits,
states, motion by frequency, content that shows this product) from
*looks*: named, optional presets (soft-pill phone, plain tool, dark
glass, work surface, the three site layouts) chosen from the brief. Every
other skill applies that method to one kind of screen. If two files
disagree, the design skill is right and the other file has a bug.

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

**Any request to design, redesign or build a screen or page starts with
`.claude/skills/design-engine/SKILL.md`:** brief, structure from the job,
content fit (every image and word shows this product), the look and the
basics, build, look-and-fix rounds, an honest rating. It routes to the
rows below.

| The job | Read first | Then, if needed |
|---|---|---|
| A client's website | `sites/CLAUDE.md` | `DESIGN.md`, the locked values |
| A web page that is not a business: a product, a portfolio, docs | `sites/CLAUDE.md`, the part on `kind` | `DESIGN.md` |
| A desktop app screen: an editor, a studio, a launcher, a dashboard, a business tool | Choose the look from the brief: the type scale and `tools/palette.js`, or the dark glass preset (`app-style/desktop/`) only for briefs that ask for dark, cinematic or glass, or give a reference like it. Benchmarks: `rules/BENCHMARKS.md` | `.claude/skills/design/SKILL.md` for the method |
| A logo in a reference picture | `.claude/skills/logo-recreate/SKILL.md` | `tools/trace-logo.py` |
| A background, or making one move | `.claude/skills/animated-backgrounds/SKILL.md` | `app-style/desktop/art.js` |
| A phone app screen | `.claude/skills/app-style/SKILL.md` (parts, motion, checks, and the soft-pill look when the brief asks for it) | `app-style/styles/` when the brief wants a tool, not a brand |
| Redesigning an existing app or screen | `.claude/skills/app-redesign/SKILL.md` | `.claude/skills/redesign-eye/SKILL.md`, to brief and present it her way |
| The owner panel, the database, the edge functions | `portal/CLAUDE.md` | the app-style skill, for the panel's screens |
| Motion | `app-style/recipes/README.md` for tested interaction recipes (expand, menu, sheet, modal, steps, cart, undo, reflow, states); `.claude/skills/animate/SKILL.md` | `.claude/skills/review-animations/SKILL.md`, to critique it |
| A work surface: an editor, a timeline, an inbox to work through, settings | `.claude/skills/work-surface/SKILL.md` | `app-style/examples/editor-workspace`, `settings` |
| Any other screen | `.claude/skills/design/SKILL.md` | |

The design skill is the method under all of them: the order of work, the
principles, the looks, the platform constraints and the build-then-look
loop. The other skills say when to open it. A copy edit does not need it.

## One design system

- `tokens/tokens.css` holds the space scale, the corners, the touch sizes,
  the motion and the type scale (seven roles: display, title, heading, body,
  small, label, mono; fluid from 400 to 1440 wide), for the websites, the app
  screens and the panel alike. Change a value there, never in a stylesheet:
  `node tools/tokens.js` fails if anything sets its own. `tokens/roles.css`
  is the opt-in stylesheet that spends the type roles; `tokens/index.html`
  shows the scale and a palette.
- `node tools/palette.js "#rrggbb"` builds the colour system from one brand
  colour: a neutral ramp, an accent ramp and every role, for light and dark,
  with the contrast of each text role measured (`--site` prints a website
  `theme`).
- `template/` draws every website; a client's look is the `theme` in its
  `content.js`.
- `app-style/` draws the app screens. Its stylesheet is the soft-pill phone
  look; `app-style/styles/` holds other looks for the same parts and markup.
- The existing websites and app examples keep their own measured sizes and
  colours. New work starts from the scale and the palette.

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
node tools/test-sections.js              # a wrong section list, kind or layout cannot reach a built page
node tools/tokens.js                     # one set of tokens; the type scale in order; the palette's contrast promise
node tools/palette.js "#8a5a1c"          # a colour system from one brand colour, light and dark, with its contrast table
node tools/check.js [page]               # 400x860 and 1280x900: contrast, tap size, sideways scroll; shots in .check/
node tools/audit.js <page> --width 400   # one page in depth: contrast against the painted ground, with the fix
node tools/slop.js <page>                # advice only: taste signals, never a reason to change a design
node tools/motion.js <page>              # every animation measured; filmstrips in .check/motion/
node tools/match.js <page> <ref.png>     # against a reference: side by side and a score out of 100
node tools/shots.js <page> --screens 4   # screens down the page at 1440 and 400, to rate by eye
```

**What blocks and what does not.** `check.js` and `motion.js` catch
breakage: words cut off, text crowding its own box, overlap, sideways
scroll, contrast, broken images, motion that ignores reduced motion. A page
marked `<meta name="platform" content="desktop">` is checked at 1280 and
1440; one marked `content="phone"` at 400 only, and `shots.js` frames it as
a phone instead of stretching it. Fix those always. `slop.js` measures
taste (type sizes, badges, spacing grid, radii); it is advice and never
blocks. On unseen briefs, repairs made to satisfy it scored lower with
blind reviewers, and it fails screens reviewers rated best
(`rules/BENCHMARKS.md`). Change a design for taste only on a blind
reviewer's notes.

What each tool needs (Playwright, a Chromium via `CHROME_PATH`, ffmpeg,
network) and what it did when last run: `tools/README.md`.

Never ask a model whether a ratio passes. Do open the screenshots, and for
anything that moves, the filmstrips: a recording once caught a tab hidden
under a floating button that every audit had passed. Where cdnjs or jsDelivr
are blocked, the checks load the same GSAP and Lenis versions from npm
(`tools/cdn.js`), so they test the page visitors get.

## Layout

```
CLAUDE.md             this map
DESIGN.md             the websites' locked values
OFFER.md              packages, and the rules that protect the business
tokens/               tokens.css: the shared scales, type roles and motion; roles.css: the type classes; index.html: specimen
build.js              sites/<name>/content.js into static files in dist/
template/             the websites' shared design, motion and tracking; template/layouts/:
                      the editorial, product and booking layouts (their own markup, CSS, JS)
sites/                one folder per site (sites/CLAUDE.md)
portal/               owner panel, schema, edge functions (portal/CLAUDE.md)
app-style/            the app style: parts, icons, styles/, recreations, examples;
                      tool.css: the plain tool parts for desktop and responsive screens
tools/                checks: check, audit, slop, motion, tokens, test-sections, launch-check, regress
                      makers: palette, preview, shots, photos.py, reel, watch.py, compare, critique.py
                      what each needs: tools/README.md
docs/research/        the research the design decisions came from
.claude/skills/       design-engine (start here), design, work-surface, app-style, app-redesign,
                      redesign-eye, animate, review-animations, logo-recreate, animated-backgrounds
```
