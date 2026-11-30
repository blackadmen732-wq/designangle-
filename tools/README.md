# Tools: what each one does and what it needs

Every tool was run on 30 November 2026 in a cloud sandbox with Node 22, a
global Playwright 1.63 (no local `node_modules`), Chromium only, and no
`npx playwright install`. Results are in the last column.

## What the browser tools need

- **Playwright** (`npm i -D playwright`). A global install is found too
  (`NODE_PATH` or `npm root -g`), so a sandbox without `node_modules` works.
- **A Chromium.** `tools/browser.js` starts it, in this order:
  `CHROME_PATH` (any Chromium or Chrome), Playwright's own browser, then one
  already on the machine (`/usr/bin/chromium`, `google-chrome`, the macOS and
  Windows Chrome paths). It never downloads one. If none starts, the tool
  exits 2 and says what to set; exit 2 means "could not run", never "failed".
- **Network is optional.** The built sites load GSAP and Lenis from cdnjs and
  jsDelivr; where those are blocked, `tools/cdn.js` serves the same version
  from npm. Google Fonts falls back to the system stack if blocked (the
  shots then show the fallback font: say so).

Before 30 November, `check`, `audit`, `slop`, `motion`, `compare` and `reel`
ignored `CHROME_PATH` and failed outright where Playwright's own browser was
missing (each exited 1 with "Executable doesn't exist"). They now share
`tools/browser.js`.

## The tools

| Tool | Does | Needs | Exit | Here |
|---|---|---|---|---|
| `build.js` | every site into `dist/` | Node | 1 on a bad `content.js` | runs |
| `tools/test-sections.js` | a wrong section list cannot build | Node | 1 | 9/9 pass |
| `tools/tokens.js` | one set of tokens; the type scale's seven roles in order at 400 and 1440; the palette's contrast promise on 14 hard brand colours | Node | 1 | 13/13 pass |
| `tools/palette.js "#rrggbb"` | a colour system from one brand colour: neutral and accent ramps and every role, light and dark, with the contrast of each text role measured (`--site` a website theme, `--json`, `--out file.css`, `--auto`) | Node | 1 only if a pair it printed fails (a bug in the tool) | runs; 58/58 pairs pass for each colour tried |
| `tools/check.js [page]` | breakage at phone and desktop size: contrast, tap size, sideways scroll, overlap, cut words, text crowding its own box, script errors. A page marked `platform` `desktop` is checked at 1280 and 1440, `phone` at 400 only (`--all-sizes` overrides) | browser | 1 on breakage | every page passes |
| `tools/audit.js <page> --width N` | one page in depth, contrast against the painted pixels, with the fix | browser | 1 | runs (a desktop page at 400 wide reports phone problems; use `--width 1280` for desktop) |
| `tools/slop.js <page> [--desktop]` | taste signals; **advice, never a gate** | browser | 1 on a failed point | runs |
| `tools/motion.js <page>` | every animation measured, filmstrips | browser, a tour (`<script id="motion-tour">` or `--steps`) | 1; 2 with no tour | runs |
| `tools/match.js <page> <ref.png>` | score against a reference | browser | 0 | runs |
| `tools/compare.js <screen> <ref.png>` | phone screen beside a recording crop | browser | 0 | runs |
| `tools/sheet.js <a> <b>` | two versions side by side, for a blind reviewer | browser | 0 | runs |
| `tools/shots.js <pages> [--screens n]` | screenshots several screens down a page, for rating by eye; a page marked `platform` `phone` is photographed as a phone, never stretched to a desktop size | browser | 0 | runs |
| `tools/regress.js` | re-checks the screens once judged good | browser | 1 if one got worse | "No screen got worse" |
| `tools/recipes-test.js` | each interaction recipe, desktop and phone | browser; Firefox and WebKit for the full run | 1 | Chromium: 18/18 desktop and phone pass on most runs; Firefox and WebKit NOT RUN (not installed). `frames` flickers on a slow CPU (see below) |
| `tools/launch-check.js <site>` | blocks placeholders and example text at launch | Node | 1 = do not ship | blocks every example site, as it should |
| `tools/decide.js brief/<x>.md` | a second opinion on pattern and layout | Node | 0 | runs |
| `tools/contrast.js` | ratio, or the nearest passing colour | Node | 0 | runs |
| `tools/preview.js` | a prospect's preview site | Node | 0 | runs |
| `tools/reel.js <reel.json>` | a before/after video | browser, `ffmpeg`, git history for a `git:` shot | 1 | runs; in a shallow clone it now fetches the history it needs (it used to crash) |
| `tools/trace-logo.py` | a logo from a picture | Python, numpy, Pillow | | not run (needs a picture) |
| `tools/photos.py` | Unsplash photos with credits | Pillow, network to images.unsplash.com | | not run (network) |
| `tools/watch.py` | frames from a video | `ffmpeg` | | not run (needs a video) |
| `tools/critique.py` | a vision model's notes on a screenshot | a reachable NVIDIA endpoint and key | | not run (paid service; optional) |

**Frame times.** `recipes-test.js` fails `frames` when one frame takes
over 50ms while something moves. On this 4-core sandbox with software
rendering the same recipe measured 17ms on one run and 117 to 233ms on the
next. That is the machine, not the recipe. Run it twice; a recipe that
fails `frames` on every run on a normal laptop is a real regression. The
limit was not loosened.

**Firefox and WebKit.** The recipes are tested in all three engines by
GitHub on every pull request that touches them
(`.github/workflows/recipes.yml`). Where only Chromium exists, run
`node tools/recipes-test.js --browsers chromium` and report the other two as
not run.
