/*
 * EXAMPLE CONTENT. Settle is an invented product: a fixed-scope service that
 * takes one room from half-finished to done, planned and fitted by one
 * designer. There is no company behind it.
 *
 * Every sentence is invented. The phone number, email and prices are left
 * in [brackets] on purpose: the owner fills them in, or the launch check
 * refuses the site. The photos are Unsplash stand-ins (img/CREDITS.json);
 * they show rooms in general, not rooms Settle made.
 *
 * Brief, as decided (the person said "a product", "a request", "invent it",
 * and left the mood open):
 * - What it is: one room, finished, in six weeks, by one designer.
 * - Who: homeowners and renters who moved in months ago and still have a
 *   room that does not work. They read on a phone, in the evening.
 * - The job: understand what you get, then ask for a call. One action leads:
 *   "Ask for a call", which is the form (a name and a phone number).
 * - Mood, chosen from what is sold: warm, unhurried, lived-in. Like a good
 *   furniture shop's catalogue, not a tech launch. A limewash-plaster ground,
 *   walnut ink, and an ochre taken from the yellow chair in the first photo.
 *   Young Serif for the words, Figtree for everything you act on.
 * - Motion: the template's own, calm. Reduced motion respected.
 */
module.exports = {
  lang: 'en',

  kind: 'product',

  sections: [
    'showcase',
    'story',
    'list',
    'band',
    'contact'
  ],

  name: 'Settle',
  short: 'Settle',

  seo: {
    title: 'Settle: one room, finished in six weeks',
    description:
      'One designer plans, sources and fits a single room, from the first '
      + 'measure to the last picture hook. An invented product.',
    type: 'Product'
  },

  theme: {
    bg: '#f5f1ea',        // limewash plaster
    ink: '#221c17',       // walnut
    muted: '#5f574d',
    line: '#e3dccf',
    soft: '#ece6da',
    accent: '#8a5a12',    // ochre, from the yellow chair, deepened for text
    tag: '#55602f',       // olive
    tint: '#efe4cf',
    display: '"Young Serif", "Iowan Old Style", Georgia, serif',
    body: '"Figtree", "Helvetica Neue", Arial, system-ui, sans-serif',
    fontsUrl: 'https://fonts.googleapis.com/css2?family=Young+Serif&family=Figtree:wght@400;600&display=swap'
  },

  cta: { label: 'Ask for a call', href: '#call' },

  hero: {
    label: 'Rooms we finish',
    eyebrow: 'One room, one designer, six weeks',
    headline: 'The room you keep',
    headlineAccent: 'meaning to finish.',
    primary: { label: 'Ask for a call', href: '#call' },
    slides: [
      { img: 'plants.webp',
        alt: 'A sunny living room with a grey sofa, a wooden chair and shelves of plants',
        title: 'The reading corner',
        text: 'A chair you sink into, a lamp at the right height, and somewhere to put the cup down.',
        meta: 'Corner',
        tint: '#efe4cf' },
      { img: 'living.webp',
        alt: 'A bright living room with a leather sofa, a white armchair and a wall of framed prints',
        title: 'The living room',
        text: 'Seating that faces each other, not just the screen, and storage that hides the cables.',
        meta: 'Living',
        tint: '#e1e6ee' },
      { img: 'bedroom.webp',
        alt: 'A calm bedroom with sage walls, a green throw, orange cushions and hanging plants',
        title: 'The bedroom',
        text: 'Light you can read by, curtains that close all the way, and nothing on the chair.',
        meta: 'Bedroom',
        tint: '#ece6da' }
    ]
  },

  showcase: {
    id: 'how',
    navLabel: 'How it works',
    eyebrow: 'How it works',
    title: 'Four visits, one finished room',
    text: 'You keep living in the house. We do the measuring, the choosing, '
        + 'the ordering and the waiting for deliveries.',
    cards: [
      { img: 'empty.webp',
        alt: 'An empty room with a pale wooden floor and white walls, before anything goes in',
        title: 'We measure',
        meta: 'Week 1',
        text: 'Your designer comes round, measures the room, and asks how you '
            + 'actually use it, on a weekday and at the weekend.' },
      { img: 'sofa.webp',
        alt: 'An orange sofa with a pink cushion against a green wall',
        title: 'You choose',
        meta: 'Week 2',
        text: 'One plan, drawn to scale, with every piece named. Swap anything '
            + 'you do not like until there is nothing left to swap.' },
      { img: 'fitted.webp',
        alt: 'A long living room with low sofas, a rug and tall windows onto trees',
        title: 'We fit',
        meta: 'Week 5',
        text: 'Paint, shelves, lights and furniture, in one go. The boxes '
            + 'leave with us.' },
      { img: 'settled.webp',
        alt: 'A soft cream room with a curved sofa, round mirrors and dried grasses',
        title: 'You settle in',
        meta: 'Week 6',
        text: 'A last visit a week later, to move what is not quite right. '
            + 'Then it is just your room.' }
    ]
  },

  story: {
    id: 'why',
    navLabel: 'Why one room',
    eyebrow: 'Why one room at a time',
    title: 'Small enough to actually finish',
    img: 'warm.webp',
    alt: 'A warm living room with a rust sofa, pink chairs and a woven wall hanging',
    paragraphs: [
      'Whole-house projects stall. Somewhere around the third room the '
      + 'budget, the patience or the delivery dates give out, and you live '
      + 'with half a plan for years.',
      'One room has an edge you can see. One designer holds the whole of it '
      + 'in their head, from the plug sockets to the curtain length, and you '
      + 'know on the first day what the last day looks like.',
      'When it is done, and only then, you can ask for the next one.'
    ],
    facts: [
      { value: 1, label: 'room per project' },
      { value: 4, label: 'visits to your home' },
      { value: 6, suffix: ' wks', label: 'from measure to finish' }
    ]
  },

  list: {
    id: 'included',
    navLabel: 'What you get',
    eyebrow: 'What you get',
    title: 'Everything, or just the plan',
    text: 'Prices depend on the room and are set by the owner before launch.',
    note: 'An invented product for testing this kit: there is no company '
        + 'behind this page, and nothing on it can be bought.',
    groups: [
      { name: 'Finished room', items: [
        { title: 'Measure and brief', meta: '[price]', text: 'A visit, a scale drawing, and a page on how you use the room.' },
        { title: 'The plan', meta: 'Included', text: 'Layout, colours, lighting and every piece named, with two rounds of changes.' },
        { title: 'Ordering and deliveries', meta: 'Included', text: 'We order, chase, receive and check everything before fitting day.' },
        { title: 'Fitting day', meta: 'Included', text: 'Painting, shelves, lights and furniture, and the packaging taken away.' },
        { title: 'The settle-in visit', meta: 'Included', text: 'A week later, to move what is not quite right.' }
      ]},
      { name: 'Plan only', items: [
        { title: 'Measure and plan', meta: '[price]', text: 'The visit and the drawn plan, with a shopping list you buy yourself.' },
        { title: 'A call on fitting day', meta: 'Included', text: 'Your designer on the phone while the furniture goes in.' }
      ]}
    ]
  },

  band: {
    img: 'dining.webp',
    alt: 'A dining room with green velvet chairs around a wooden table',
    title: 'Start with the room you walk past every day.',
    link: { label: 'Ask for a call', href: '#call' }
  },

  contact: {
    id: 'call',
    navLabel: 'Ask for a call',
    eyebrow: 'Ask for a call',
    title: 'Tell us about the room.',
    hoursTitle: 'When we call',
    hours: [
      ['Monday to Friday', '[hours]'],
      ['Saturday', '[hours]'],
      ['Sunday', 'Closed']
    ],
    blocks: [
      { title: 'Talk to us', lines: ['[email]', '[phone]'], selectable: true },
      { title: 'Where we work', lines: ['[the towns you cover]'] }
    ],
    form: {
      title: 'Ask for a call',
      contactLegend: 'How we reach you',
      phoneLabel: 'Phone',
      emailLabel: 'Email',

      jobLegend: 'The room',
      choiceLabel: 'Which room?',
      choices: ['Living room', 'Bedroom', 'Study or spare room', 'Kitchen or dining', 'Not sure yet'],
      defaultChoice: 'Living room',
      dateLabel: 'A good day to call',
      timeLabel: 'A good time',
      times: ['Morning', 'Lunchtime', 'Afternoon', 'Evening'],
      defaultTime: 'Evening',
      notesLabel: 'What is wrong with it now?',
      notesPlaceholder: 'Too dark, nowhere to sit, a desk that does not fit…',

      button: 'Ask for this call',
      confirm: 'A call about the {choice} on {date}, {time}, for {name}.',
      note: 'This is a demonstration site. Your details were not sent to a design company.',
      nameError: 'Add your name so we know who to ask for.',
      phoneError: 'Add a phone number so we can call you.',
      dateError: 'Pick a day for the call.'
    }
  },

  footer: {
    mark: 'Settle',
    left: 'One room, finished in six weeks',
    right: 'An invented product, made to test this kit'
  }
};
