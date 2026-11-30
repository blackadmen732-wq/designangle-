/*
 * EXAMPLE CONTENT, an engine test. Halden is an invented product: a floor
 * lamp. There is no company, no shop and no stock; every name, price and
 * claim is made up. The photos are the kit's free-licence stock, copied
 * from sites/hvac/img; they show rooms with floor lamps, not this lamp.
 *
 * Why it exists: the first page built through the design-engine skill
 * (brief/halden.md), from the one-line request "I want to design a premium
 * landing page for a floor lamp". It tests that the method, not a copied
 * look, gets a product page to premium.
 *
 * Direction: a lamp is bought for how the room looks at night, so the page
 * leads with one room, large, and keeps everything else quiet: warm paper,
 * near-black ink, brass as the only colour, a soft serif for the words.
 */
module.exports = {
  lang: 'en',
  kind: 'product',
  layout: 'atelier',
  sections: ['showcase', 'story', 'list', 'band'],
  name: 'Halden',
  short: 'Halden',

  seo: {
    title: 'Halden, a floor lamp that warms with the evening',
    description: 'A floor lamp whose light moves from daylight white to candle amber through the evening. An invented product.',
    type: 'Product'
  },

  theme: {
    bg: '#f6f3ee',        // warm paper
    ink: '#1c1a17',
    muted: '#5e574e',
    line: '#e4ded4',
    soft: '#eee8de',
    accent: '#8a5a1c',    // brass, darkened until it passes 4.5:1 on the paper
    tag: '#8a5a1c',
    tint: '#ece2d2',
    // a soft serif at 800 reads as a poster; 500 is quiet and still leads
    displayWeight: 500,
    display: '"Fraunces", "Iowan Old Style", Georgia, serif',
    body: '"Instrument Sans", "Helvetica Neue", Arial, system-ui, sans-serif',
    fontsUrl: 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,500&family=Instrument+Sans:wght@400;600&display=swap'
  },

  cta: { label: 'Choose a finish', href: '#finishes' },

  hero: {
    label: 'The lamp',
    eyebrow: 'A floor lamp',
    headline: 'Daylight at five.',
    headlineAccent: 'Candlelight by eleven.',
    lead: 'Halden warms its light through the evening on its own, so the room winds down when you do.',
    primary: { label: 'Choose a finish', href: '#finishes' },
    footNote: 'Scroll',
    slides: [
      { img: 'room-chair.webp', alt: 'A quiet room with a yellow armchair beside a brass floor lamp', title: 'Halden', text: '', meta: '' }
    ]
  },

  showcase: {
    id: 'light',
    navLabel: 'The light',
    eyebrow: 'What it does through an evening',
    title: 'One lamp, four kinds of light',
    text: 'Nothing to set. It follows the time where you live, and a turn of the dial holds it where you like it.',
    cards: [
      { img: 'room-modern.webp', alt: 'A bright, open living room in afternoon light', title: 'Five o’clock', meta: '4000 K', text: 'Clear and cool while there is still daylight to match.' },
      { img: 'room-light.webp', alt: 'A living room with a sofa, a plant and a floor lamp', title: 'Seven', meta: '3200 K', text: 'Warmer as the windows go dark, bright enough to read by.' },
      { img: 'room-warm.webp', alt: 'A warm neutral living room with a sectional sofa', title: 'Nine', meta: '2700 K', text: 'The colour of an old bulb, low on the wall.' },
      { img: 'room-blue.webp', alt: 'A dim blue room at dusk', title: 'Eleven', meta: '1900 K', text: 'Candle amber, dimmed, so the room is already half asleep.' }
    ]
  },

  story: {
    id: 'made',
    navLabel: 'How it is made',
    eyebrow: 'Brass, linen and one dial',
    title: 'Made to stand in a room for twenty years',
    img: 'room-chair.webp',
    alt: 'A brass floor lamp arching over a yellow armchair',
    paragraphs: [
      'The stem is turned brass, left unlacquered so it darkens where hands touch it. The shade is linen over a diffuser, so you never see the light source, only the glow.',
      'There is one control, a dial on the stem. Turn it to dim; press it to hold the colour where it is until morning.'
    ],
    facts: [
      { value: 1, label: 'dial, and no app' },
      { value: 152, label: 'centimetres tall' },
      { value: 4, label: 'kinds of light' }
    ]
  },

  list: {
    id: 'finishes',
    navLabel: 'Finishes',
    eyebrow: 'Finishes and prices',
    title: 'Choose a finish',
    text: 'Every finish has the same light. The shade comes in natural linen, or charcoal for a darker room.',
    note: 'An invented product for testing this kit: nothing on this page can be bought, and the prices are examples.',
    groups: [
      { name: 'Lamp', items: [
        { title: 'Raw brass', meta: '$640', text: 'Darkens to a soft brown over the years.' },
        { title: 'Blackened steel', meta: '$580', text: 'Matte, nearly black, with a brass dial.' },
        { title: 'White oak and brass', meta: '$690', text: 'An oak stem, brass at the base and the dial.' }
      ]},
      { name: 'Shades', items: [
        { title: 'Natural linen', meta: 'Included', text: 'Warm white when lit.' },
        { title: 'Charcoal linen', meta: '+$40', text: 'Throws light down, not out.' }
      ]}
    ]
  },

  band: {
    img: 'room-warm.webp',
    alt: 'A living room in warm evening light',
    title: 'Let the room wind down with you.',
    link: { label: 'Choose a finish', href: '#finishes' }
  },

  footer: {
    mark: 'Halden',
    left: 'A floor lamp that warms with the evening',
    right: 'An invented product, made to test this kit'
  }
};
