# Sites

One folder per website: `content.js` holds every word, colour, photo and
section, and `img/` the photos. `node build.js <name>` turns it into
`dist/<name>/`. The design lives in `template/` and `tokens/tokens.css`, so a
fix there improves every site; a client's own look is the `theme` in
`content.js`. The locked values are in `DESIGN.md`.

## What a content.js says

- `kind`: `business` (the default), `product`, `portfolio`, `docs` or `page`.
  A business must carry the `contact` section and its form: a business page
  that cannot take a lead has failed at its one job. The others need no form,
  and the header button follows the page's own `cta`, or is left out.
- `sections`: the page in order, one name per line, from `belt`, `showcase`,
  `list`, `story`, `band` and `contact`. A misspelled name, a duplicate, a
  section with no block, or a business without its form stops the build and
  says what to change. `node tools/test-sections.js` proves each of those is
  caught.
- `layout`: the default (leave it out; `'showcase'` means the same);
  `atelier`, one photo at full bleed, then the work, then a price ledger
  (the salon, the barber); or `still` (the meditation centre). Or one of
  three page structures of their own, drawn by `template/layouts/`, each
  with its own sections (one from another layout stops the build, by name):

  | `layout` | Its blocks | Its sections | A business must keep | Demo |
  |---|---|---|---|---|
  | `editorial` | `hero: { headline, standfirst, byline, updated, note }` | `chapters`, `ledger`, `faq`, `contact` | `contact` | `sites/wellmere` |
  | `product` | `product: { name, price, finishes, views, facts, buy }` | `details`, `specs`, `faq`, `enquire` | `enquire` | `sites/tilde` |
  | `booking` | `book: { title, services, hours, ... }` (the first screen and the form) | `how`, `policies`, `visit`, `faq` | the booking flow itself | `sites/sudworth` |

  Their colours come from `theme.accent` alone (tools/palette.js makes the
  rest when the site is built; the other theme keys are ignored, with a
  note); `theme.display`, `theme.text`, `theme.ui` and `theme.fontsUrl` set
  the faces. Each layout file's header (`template/layouts/<layout>.js`)
  lists every key. A misspelled `layout`, hours not written `'09:00-17:30'`,
  a service with no length or price, a picture with no `alt`, or booking
  words that say a time is booked all stop the build;
  `node tools/test-sections.js` proves each is caught.

## Never launch a client fact they did not give you

No guarantee, response time, price, review count or certification unless the
client said it. The example sites (hvac, restaurant, salon, meditation,
barber, ninefold, halden) are invented, and each says so at the top of its
`content.js`.

This applies at launch, not to a sales preview. A preview full of gaps looks
broken, and a broken-looking preview cannot do the only job it has.
`tools/preview.js` builds one from the public name, town and trade: every
promise it recognises becomes neutral copy, prices go, every fact it cannot
know (a phone number, an address, their story) stays in [brackets], and a
banner says the words are a layout. A restaurant or a heating company starts
from its example site. A barbershop starts from `tools/preview-bases/barber.js`,
a base written for previews, because the barber example is full of named
people and counts that no pattern can tell from prose. A new trade gets a base
there the same way.

```bash
node tools/preview.js --name "Mario's Pizza" --trade restaurant --city "Columbus, OH"
node tools/preview.js --name "Fresh Lines Barbers" --trade barber --city "Dayton, OH"
```

`tools/launch-check.js` refuses to ship a site that still holds placeholder or
example text: a [bracket], the preview banner, an example's name, its address,
or any sentence written for an example business. It reads those from the
example sites themselves, so a new example is covered the day it is added
(name it in the tool's EXAMPLES list). It flags claims rather than blocking
them, because a client is entitled to make claims about their own business;
it only asks that somebody confirm the client made them.

```bash
node tools/launch-check.js <site>    # exit 1 means do not ship
```

## Photos

By Unsplash id: a contact sheet first, then fetch with credits.

```bash
python3 tools/photos.py try <ids>
```

Credits go in `img/CREDITS.json`, with any crop that took another business's
lettering out of the frame. Stock is a stand-in: the client's own photos
replace it before launch.

**Every picture shows this business or this product** (the content-fit step
in the design-engine skill). A stand-in must at least show the same kind of
thing: rooms from the heating example are not pictures of a lamp. Where no
honest photo exists (an invented product, something not yet made), render
it and label it, as `sites/halden` does (`sites/halden/render/`), or leave
the section out. A wide hero photo keeps its subject in a phone's tall crop
with `focus` on the slide (`focus: '62% 40%'`); look at the 400-wide
screenshot before calling it done.

## Before it is done

```bash
node build.js <site>
node tools/check.js dist/<site>
node tools/audit.js dist/<site>/index.html --width 400
node tools/slop.js dist/<site>
```

Then open both screenshots in `.check/`.
