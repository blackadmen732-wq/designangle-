# Why AI design comes out generic, and what this repo does about it

Read once. Each cause names the fix and the file that carries it. None of
the fixes is a look: a look imposed on every brief is itself a cause
(number 4).

| # | Why it looks generic | The fix here |
|---|---|---|
| 1 | **It guesses the brief.** No audience, mood or reference, so it picks the average of everything it has seen. | `brief/TEMPLATE.md`: fill it first; ask at most five questions, each with a suggested answer, rather than guess. |
| 2 | **It has nothing to aim at.** "Make it premium" is not a target; a product, three mood words and a reference are. | The brief's mood and reference lines; `tools/match.js` when there is a reference picture. |
| 3 | **It never looks at what it made.** It writes code and calls it done, so cut words, wrong pictures and empty halves survive. | Build, then look: `tools/check.js` for breakage, `tools/shots.js` for the pictures, and the five questions in the design skill. |
| 4 | **It reaches for a house style.** One look (a dark glass panel, a purple gradient, three cards) applied to a yoga studio and an invoicing app alike. | Looks are named, optional presets chosen from the brief (design skill, section 4). On unseen briefs a preset the brief did not ask for cost about two points (`rules/BENCHMARKS.md`). |
| 5 | **Type and colour are re-invented per screen.** 16px everything, a grey picked by eye, an accent that fails contrast. | One type scale with seven roles (`tokens/tokens.css`, `tokens/roles.css`) and one colour system built from the brand colour with contrast measured (`tools/palette.js`). |
| 6 | **The content is not the product's.** Stock rooms on a lamp page, sample names in a real business's site, a hero that crops the product out on a phone. | The content-fit step in the design-engine skill and the critic's content question: every image and every word shows this product. |
| 7 | **It copies an example's surface.** The flower shop looks like the invoicing app with new words. | Examples teach structure (order, grouping, where the action sits); colour, type and pictures come fresh from each brief. |
| 8 | **It fakes art in CSS.** Photographs, chrome logos and 3D light drawn in code look cheap. | Say up front which pictures exist, which code can draw honestly, and which need a photograph or a render; leave a labelled slot rather than a fake. Logos are traced from the real mark (`logo-recreate` skill). |
| 9 | **Motion is decoration, or absent.** Everything fades up, or nothing answers a press. | Motion by how often a thing happens, from tokens, complete under reduced motion (`animate` skill, `tools/motion.js`). |
| 10 | **It trusts a score.** A lint for "AI tells" passes plain, timid screens and fails good ones. | Breakage blocks; taste is advice. Taste changes come from a reviewer who did not build the screen (`tools/critic.md`). |

## The loop, in order

1. Brief (`brief/`). Ask what is missing.
2. The job, the one thing, the one action; structure from the job.
3. Content fit: where each picture and fact comes from.
4. The look, from the brief: the product's own, or a named preset it asks for.
5. Build from tokens and the system's parts. A new part goes into the
   system, not the page.
6. Check, look, fix the worst thing; repeat while a round finds something.
7. Report honestly: what was checked, the screenshot paths, and what is
   left that code cannot do.

The full method is `.claude/skills/design/SKILL.md`; the place to start a
request is `.claude/skills/design-engine/SKILL.md`.

## What the evidence is

- `rules/BENCHMARKS.md`: three rounds on unseen briefs. An imposed look
  made a small model worse by about two points; taste checks driving
  repairs made it worse by almost one; reviewer-led repairs came out level
  at twice the cost. What was cut because of that is listed there.
- `docs/research/QUALITY-AUDIT.md`: what the kit's own sites and examples
  look like, rated, with pictures.
- `tools/match.js` scores a render against a reference out of 100, from
  structure, layout and tone. On the two Cinema screens (79 and 76) the
  layout was within a few pixels; what held the totals was the light
  (drawn against photographed) and the font (Inter where the reference
  used Segoe UI). A score says how close, not how good.

## Lessons that belong to one look

Reviews of the Cinema and Tally screens produced rules about dark glass
(how a rim catches light, how bright a streak is, how a nested field
sits). They are true of that look only and live with it, in
`app-style/desktop/README.md`. Lessons that held for every screen are in
the design skill: text fits its box, status is not the brand colour, a
logo is never drawn by hand, a complete brief means start.
