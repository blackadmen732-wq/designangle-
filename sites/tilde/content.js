/*
 * EXAMPLE CONTENT. Tilde is an invented product: a pour-over kettle. There is
 * no maker, no shop and no stock; every name, price, measurement and claim
 * is made up, and the page says so beside the price and in its footer. If
 * the name is ever used for something real, check it is not someone's
 * product first.
 *
 * Why the product layout: someone choosing a kettle like this wants to see
 * it from every side, pick a finish, and check it fits their hob and their
 * shelf. So the first screen is the kettle and the panel to choose it, and
 * the specification sits beside a drawing with the measurements.
 *
 * The job: decide this is the kettle, in which finish, and that it fits.
 * The one thing: the kettle, large, in the finish chosen.
 * The one action: Ask for one from the first batch.
 *
 * Pictures: original renders of the kettle, made for this page in Blender
 * (render/kettle.py; the drawing is render/drawing.js, from the same
 * numbers). No photograph of an invented product can exist. See
 * img/CREDITS.json.
 */
module.exports = {
  lang: 'en',
  kind: 'product',
  layout: 'product',
  sections: ['details', 'specs', 'faq', 'enquire'],

  name: 'Tilde',
  short: 'Tilde',

  seo: {
    title: 'Tilde, a pour-over kettle',
    description: 'A 0.9 litre gooseneck kettle in enamelled steel and walnut, for coffee made by hand. An invented product.',
    type: 'Product'
  },

  // One brand colour, the clay finish; tools/palette.js makes the rest at build time.
  theme: {
    accent: '#a9533a',
    display: '"Geist", "Helvetica Neue", Arial, system-ui, sans-serif',
    text: '"Geist", "Helvetica Neue", Arial, system-ui, sans-serif',
    displayWeight: 600,
    fontsUrl: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;600&display=swap'
  },

  product: {
    label: 'Pour-over kettle',
    name: 'Tilde',
    text: 'A 0.9 litre kettle with a spout that pours a thread of water, for coffee made by hand.',
    price: '$148',
    priceNote: 'An invented product, made to test this kit: nothing here can be bought, and the pictures are renders.',
    size: [1500, 1200],
    finishLabel: 'Finish',
    finishes: [
      { name: 'Slate', swatch: '#38424d', img: 'tilde-slate.webp', alt: 'A render of the Tilde kettle in slate blue enamel, with a walnut handle and knob and a thin steel spout' },
      { name: 'Oat', swatch: '#e2d7c3', img: 'tilde-oat.webp', alt: 'A render of the Tilde kettle in oat white enamel, with a walnut handle and knob and a thin steel spout' },
      { name: 'Clay', swatch: '#a9533a', img: 'tilde-clay.webp', alt: 'A render of the Tilde kettle in clay red enamel, with a walnut handle and knob and a thin steel spout' }
    ],
    views: [
      { img: 'tilde-side.webp', label: 'From the side, in Slate', alt: 'The kettle from the side, in slate: the spout rises from the foot of the body in an S and turns down at the tip' },
      { img: 'tilde-top.webp', label: 'From above, in Slate', alt: 'The kettle from above, in slate: the domed lid, the walnut knob and the steel rim' },
      { img: 'tilde-spout.webp', label: 'The spout, close', alt: 'Close on the steel spout where it leaves the slate body and narrows toward the tip' },
      { img: 'tilde-handle.webp', label: 'The handle, close', alt: 'Close on the walnut handle, a loop from the shoulder of the kettle to its foot' }
    ],
    facts: ['0.9 litres, 0.8 to the fill line', 'Gas, electric, ceramic and induction', 'Enamelled steel, with a walnut handle'],
    buy: { label: 'Ask for one from the first batch', short: 'Ask for one', href: '#enquire' }
  },

  details: {
    id: 'details',
    navLabel: 'Details',
    title: 'Made for a slow, steady pour',
    text: 'Pour-over coffee wants water in a thin line, placed where you choose. Each part of the kettle follows from that.',
    items: [
      { img: 'tilde-spout.webp', w: 1200, h: 1500, alt: 'Close on the steel spout: it rises from the foot of the kettle and narrows toward the tip', title: 'A spout that pours a thread', text: 'It leaves the body low and narrows to a 6 mm opening, so the stream stays thin at any tilt.' },
      { img: 'tilde-handle.webp', w: 1200, h: 1500, alt: 'The walnut handle, a loop from the shoulder of the kettle to its foot', title: 'A handle that balances it', text: 'Oiled walnut, set so a full kettle tips forward under your wrist rather than your fingers.' },
      { img: 'tilde-top.webp', w: 1200, h: 1500, alt: 'The kettle from above: the domed lid, the walnut knob and the steel rim it sits in', title: 'A lid that stays put', text: 'The lid sits inside a steel rim, so it does not slide when you pour the last of the water.' }
    ]
  },

  specs: {
    id: 'specs',
    navLabel: 'Specifications',
    title: 'Specifications',
    text: 'The drawing and the pictures come from the same model, so the measurements are the ones you see.',
    drawing: {
      svg: 'tilde-drawing.svg',
      alt: 'A side drawing of the kettle with its measurements: 150 millimetres tall, 155 across the body, 341 from the tip of the spout to the back of the handle',
      caption: 'Side elevation, in millimetres, drawn from the model the pictures were rendered from.'
    },
    groups: [
      { name: 'Size', rows: [['Capacity', '0.9 litres, 0.8 to the fill line'], ['Height', '150 mm, to the top of the knob'], ['Body', '155 mm across'], ['Length', '341 mm, spout to handle'], ['Weight', '780 g empty']] },
      { name: 'Materials', rows: [['Body and lid', 'Enamelled steel'], ['Spout and base', 'Stainless steel'], ['Handle and knob', 'Oiled walnut']] },
      { name: 'Use', rows: [['Hobs', 'Gas, electric, ceramic and induction'], ['Spout opening', '6 mm'], ['Care', 'Wash by hand; oil the walnut now and then']] }
    ]
  },

  faq: {
    id: 'questions',
    navLabel: 'Questions',
    title: 'Questions',
    items: [
      { q: 'Does it work on induction?', a: 'Yes. The steel base sits flat on any hob: gas, electric, ceramic or induction.' },
      { q: 'Can it go in the dishwasher?', a: 'No. Wash it by hand, and rub a little oil into the walnut when it looks dry.' },
      { q: 'Is there a thermometer?', a: 'No. The lid takes a clip-on thermometer if you want to use one.' },
      { q: 'When does the first batch ship?', a: 'It does not: Tilde is an invented product, made to test this kit. On a real product page, this is where the maker says when.' }
    ]
  },

  enquire: {
    id: 'enquire',
    navLabel: 'Ask for one',
    title: 'Ask for one from the first batch',
    text: 'Tell us the finish you want and how to reach you. We call you back with a date, and the cost of delivery to you.',
    form: {
      jobLegend: 'Which one',
      choiceLabel: 'Finish',
      notesLabel: 'A question, or how many you would like',
      button: 'Send request',
      fine: 'This sends a request, not an order. Nothing is charged.',
      confirm: 'Thanks, {name}. We have your request for a Tilde in {choice} and will call you back.',
      note: 'This is a demonstration site and no collector is connected, so nothing was sent.'
    }
  },

  footer: {
    left: 'Tilde, a pour-over kettle in enamelled steel and walnut.',
    right: 'An invented product, made to test this kit. The pictures are renders made for this page in Blender; nothing here can be bought.'
  }
};
