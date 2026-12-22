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
- `license`: a contractor's licence number, shown in the footer. HVAC,
  plumbing, electrical and roofing sites need it: Florida requires it in
  advertising, so `launch-check` blocks a Florida trades site without one.
- `booking`: real booking through the business's Mercelo account:
  `booking: { endpoint: 'https://mercelo.app', key: 'web_...' }`. The
  key comes from Mercelo, Settings, Website booking, where the owner also adds
  this website's address. The form then shows their real services and free
  times and books them; without the block, or if Mercelo is down, it stays a
  request form. `node tools/test-booking.js` checks it in a browser.
- `layout`: the default; `atelier`, one photo at full bleed, then the work,
  then a price ledger (the salon, the barber); `still` (the meditation
  centre); or `counter`, the phone number first with the hours and services
  on the first screen and a call bar on phones, for a trade people call in a
  hurry (the HVAC example). It takes the number from `seo.telephone` and the
  hours from `contact.hours`; with no number it leads with the booking
  button. A misspelt layout stops the build; `node tools/test-layouts.js`.
- `theme.fonts`: a font pairing by name from `tokens/fonts.json`, chosen by
  the client's mood rather than their trade alone: `warm-grotesk` (the
  default), `editorial`, `workshop`, `soft-serif`, `atelier-didone`,
  `clinic`, `civic`, `engineer`, `heritage-slab`, `quiet-mincho`, `playful`,
  `precision` (Geist, with Geist Mono for prices and hours: the HVAC example),
  or `system` (the device's own font, nothing to download). `display`, `body`
  and `fontsUrl` set in the theme still win. A misspelt name stops the build
  with a suggestion; `node tools/test-fonts.js` checks it.

## Never launch a client fact they did not give you

No guarantee, response time, price, review count or certification unless the
client said it. The example sites (hvac, restaurant, salon, meditation,
barber, ninefold) are invented, and each says so at the top of its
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

## Before it is done

```bash
node build.js <site>
node tools/check.js dist/<site>
node tools/audit.js dist/<site>/index.html --width 400
node tools/slop.js dist/<site>
```

Then open both screenshots in `.check/`.
