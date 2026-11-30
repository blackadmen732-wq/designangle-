/*
 * EXAMPLE CONTENT. Wellmere Piano Workshop is an invented business, made to
 * test the editorial layout: every name, price, address and phone number is
 * made up, and the page says so on its first screen and in its footer. If
 * this is ever used for a real client, check the name is not a real local
 * business first.
 *
 * Why the editorial layout: a piano technician sells knowledge people do not
 * have. Nobody chooses a tuner from a photo of a piano; they choose the one
 * who explains what is wrong with theirs. So the page is an essay, in
 * chapters, with the prices and the form at the end of it.
 *
 * The job: a pianist decides whether to trust this workshop with their piano.
 * The one thing: the explanation (what is wrong with a piano, and what fixes it).
 * The one action: Book a visit, in the masthead and at the end.
 *
 * Pictures: none. The one figure is a chart drawn for this page as SVG
 * (img/stretch.svg, an illustrative curve, labelled as one). See
 * img/CREDITS.json.
 */
module.exports = {
  lang: 'en',
  layout: 'editorial',
  sections: ['chapters', 'ledger', 'faq', 'contact'],

  name: 'Wellmere Piano Workshop',
  short: 'Wellmere',
  tagline: 'Piano workshop',

  seo: {
    title: 'Wellmere Piano Workshop: tuning, regulation, voicing and restoration',
    description: 'What a piano tuning is, why keys stop feeling even, and when an old piano is worth restoring, from an invented piano workshop.',
    type: 'LocalBusiness',
    telephone: '(555) 014-3080',
    address: { streetAddress: '4 Lantern Yard', addressLocality: 'Your City' }
  },

  // One brand colour, mahogany; tools/palette.js makes the rest at build time.
  theme: {
    accent: '#7b3b22',
    display: '"Newsreader", "Iowan Old Style", Georgia, serif',
    // Literata for the running text: drawn for reading on screens, with a
    // larger x-height than Newsreader, which stays for the large type.
    text: '"Literata", "Iowan Old Style", Georgia, serif',
    ui: '"Inter", "Helvetica Neue", Arial, system-ui, sans-serif',
    displayWeight: 400,
    fontsUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Literata:opsz,wght@7..72,400&family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400&display=swap'
  },

  cta: { label: 'Book a visit', href: '#book' },

  hero: {
    headline: 'A piano is more than two hundred strings, pulling against a wooden frame.',
    standfirst: 'It drifts out of tune, its keys wear unevenly and its hammers harden. We tune pianos, put their actions right and bring old ones back to playing. This is what each of those means, what it costs, and how a visit goes.',
    byline: 'The workshop',
    updated: 'November 2026',
    note: 'Wellmere is an invented business, written to test this kit’s editorial layout. Its prices, address and phone number are examples.'
  },

  chapters: {
    id: 'guide',
    navLabel: 'The guide',
    label: 'Contents',
    items: [
      { id: 'tuning', title: 'Tuning', body: [
        'A piano goes out of tune because its wood and its strings move with the weather. In a damp month the soundboard swells and the pitch rises; in a dry one it shrinks and falls. Nothing is wrong with the piano. It is a wooden instrument in a room that changes.',
        { note: 'Most pianos in a home want tuning once or twice a year. One that is played for hours a day, or has just moved house, wants it more often.' },
        'A tuning sets every string to its note, one at a time, by ear, with a meter to check. It takes about an hour and a half. We tune to standard pitch, the A above middle C at 440 vibrations a second, unless you play with instruments that sit somewhere else.',
        'The octaves on a piano are tuned a little wide. A string’s overtones run slightly sharp of the pure numbers, so an octave that is mathematically exact sounds flat. The stretch grows toward both ends of the keyboard.',
        { figure: { svg: 'stretch.svg', alt: 'A chart of how far each key is tuned from mathematically even pitch: the lowest notes a little flat, the middle even, the highest notes a little sharp.', caption: 'Figure 1. The stretch, drawn to show its shape: the bass sits a few cents flat of even pitch and the treble a few cents sharp. Illustrative; every piano has its own curve.' } },
        { note: 'A cent is a hundredth of a semitone, the step between two neighbouring keys.' },
        'A piano that has not been tuned for years has usually fallen below pitch. Bringing it back takes one pass to raise it and a second to settle it, which we call a pitch raise.'
      ] },
      { id: 'regulation', title: 'Regulation', body: [
        'Under every key is a lever, a hammer and a damper, with felt and leather wherever they touch. Over years of playing the felt compresses and the leather wears, and the keys stop feeling alike: one is heavy, one repeats badly, one sits a little lower than its neighbours.',
        { quote: 'Most of what people call a bad piano is a tired one.' },
        'Regulation puts those small distances back where they belong, key by key, so that every note answers the same touch. It changes less what the piano sounds like than what you can do with it: quiet passages become possible again.',
        { note: 'We quote regulation after we have seen the piano. How far an action has drifted varies more than anything else we do.' },
        'A full regulation of an upright takes most of a day in your home. A grand’s action comes out of the case, and is often done at the workshop.'
      ] },
      { id: 'voicing', title: 'Voicing', body: [
        'Voicing changes the tone, not the pitch. Each hammer is a block of pressed wool, and as it hardens with playing the piano grows brighter, then harsh. Needling the felt softens it; filing reshapes it.',
        'We voice after tuning and regulation, because a piano out of tune or out of regulation cannot be judged for tone. We ask you to play while we work: it is your ear the piano has to suit, not ours.'
      ] },
      { id: 'restoration', title: 'Restoration', body: [
        'Restoration is the long work: new strings, new hammers, a soundboard repaired, an action rebuilt. It is worth doing for a good instrument, or for one that matters to a family, and we say so plainly when it is not.',
        { note: 'If a piano would cost more to restore than to replace, we will tell you, and tell you what we would buy instead.' },
        'Every restoration starts with a written assessment after a visit: what we found, what we would do and in what order, and what each part costs. You can have it done in stages.'
      ] },
      { id: 'visits', title: 'How a visit goes', body: [
        'We come to you. A tuning visit is about ninety minutes. Clear the top of the piano of photographs and plants, and keep the room quiet for the first half hour, while we listen.',
        'Before we leave we play it through with you, tell you anything we noticed, and write down when it will next want attention. You pay at the end, by card or bank transfer.'
      ] }
    ]
  },

  ledger: {
    id: 'prices',
    navLabel: 'Prices',
    title: 'What it costs',
    text: 'For a home visit within our area. Anything beyond tuning is quoted once we have seen the piano.',
    items: [
      { title: 'Tuning', meta: '$150', text: 'About ninety minutes, with the small things done while we are there: a sticking key, a squeaking pedal.' },
      { title: 'Pitch raise and tuning', meta: '$220', text: 'For a piano that has fallen well below pitch: two passes in one visit.' },
      { title: 'Regulation, upright', meta: 'From $480', text: 'Most of a day in your home. Quoted after a visit.' },
      { title: 'Voicing', meta: 'From $180', text: 'Done after a tuning, and quoted with it.' },
      { title: 'Restoration assessment', meta: '$90', text: 'A written report and a costed plan, taken off the price if we do the work.' }
    ],
    note: 'Invented prices, for this example only.'
  },

  faq: {
    id: 'questions',
    navLabel: 'Questions',
    title: 'Questions',
    items: [
      { q: 'How often should a piano be tuned?', a: 'Once or twice a year in a home, and after a move. A piano used for teaching or concerts, more often.' },
      { q: 'Can you tune a piano nobody has touched for years?', a: 'Usually, with a pitch raise first. If something stops us, a cracked pin block for instance, we tell you before we go any further.' },
      { q: 'Do you work on digital pianos?', a: 'No. A digital piano needs an electronics repairer, not a tuner.' },
      { q: 'Should the piano stand away from the radiator?', a: 'If you can manage it. Heat and dry air move the wood faster than anything else in a house, and the tuning goes with it.' }
    ]
  },

  contact: {
    id: 'book',
    navLabel: 'Book a visit',
    title: 'Book a visit',
    text: 'Tell us about the piano and when suits you. We call you back to fix a time.',
    hoursTitle: 'Workshop hours',
    hours: [['Monday to Friday', '08:30 – 17:30'], ['Saturday', 'By arrangement'], ['Sunday', 'Closed']],
    blocks: [
      { title: 'Workshop', lines: ['4 Lantern Yard', 'Your City'] },
      { title: 'Call or write', lines: ['(555) 014-3080', 'hello@wellmere.example'] }
    ],
    form: {
      serviceArea: true,
      whereLegend: 'Where the piano is',
      jobLegend: 'The piano',
      choiceLabel: 'What it needs',
      choices: ['A tuning', 'Tuning after a long gap', 'Keys that feel wrong', 'A change of tone', 'An assessment for restoration', 'Not sure yet'],
      dateLabel: 'A day that suits you',
      timeLabel: 'Time of day',
      times: ['Morning', 'Afternoon', 'Either'],
      notesLabel: 'About the piano',
      notesPlaceholder: 'Upright or grand, the make if you know it, when it was last tuned.',
      button: 'Send request',
      fine: 'We call you back to fix a time. Nothing is booked until we do.',
      confirm: 'Thanks, {name}. We have your request ({choice}) and will call you back to fix a time.',
      note: 'This is a demonstration site and no collector is connected, so nothing was sent.'
    }
  },

  footer: {
    left: 'Piano tuning, regulation, voicing and restoration. 4 Lantern Yard, Your City.',
    right: 'An invented business, made to test this kit. Set in Newsreader, Literata and Inter.'
  }
};
