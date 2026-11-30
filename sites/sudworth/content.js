/*
 * EXAMPLE CONTENT. Sudworth Dog Grooming is an invented business, made to
 * test the booking layout: every name, price, hour, address and phone number
 * is made up, and the page says so on its first screen and in its footer.
 * If this is ever used for a real client, check the name is not a real local
 * business first, and take every price and duration from the client.
 *
 * Why the booking layout: people come to a groomer's site to book. The first
 * thing they need is the services with how long each takes and what it costs,
 * then a time; a photo gallery would be in the way. The flow sends a request,
 * and the groomer calls to confirm: the page never says a time is booked.
 *
 * The job: ask for a time for a groom.
 * The one thing: the services with their lengths and prices, as step one.
 * The one action: Continue, then Send request (a request, not a booking).
 *
 * Pictures: none. The page is the booking, the hours and the address.
 */
module.exports = {
  lang: 'en',
  layout: 'booking',
  sections: ['how', 'policies', 'visit', 'faq'],

  name: 'Sudworth Dog Grooming',
  short: 'Sudworth',
  tagline: 'Dog grooming',

  seo: {
    title: 'Sudworth Dog Grooming: book a groom',
    description: 'Bath and brush, full grooms, hand-stripping and nail trims, one dog at a time. Ask for a time online. An invented business.',
    type: 'LocalBusiness',
    telephone: '(555) 013-4470',
    address: { streetAddress: '18 Kiln Lane', addressLocality: 'Your Town' }
  },

  // One brand colour, a deep teal; tools/palette.js makes the rest at build time.
  theme: {
    accent: '#0f6b5c',
    display: '"Figtree", "Avenir Next", system-ui, sans-serif',
    text: '"Figtree", "Avenir Next", system-ui, sans-serif',
    displayWeight: 700,
    fontsUrl: 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&display=swap'
  },

  book: {
    title: 'Book a groom for your dog.',
    text: 'One dog at a time, in a quiet room, by a groomer who tells you what they found. Choose a service and a time that suits you, and we call to confirm.',
    note: 'Sudworth is an invented business, made to test this kit’s booking layout. Its prices, hours and phone number are examples.',
    services: [
      { name: 'Bath and brush', minutes: 60, price: '$45', text: 'Shampoo, dry and a full brush-out, with nails and ears.' },
      { name: 'Full groom', minutes: 120, price: '$75', text: 'A bath and brush, then a cut to the style you ask for.' },
      { name: 'Hand-strip', minutes: 150, price: '$90', text: 'For wire coats: the old coat taken out by hand, not clipped.' },
      { name: 'De-shedding treatment', minutes: 90, price: '$60', text: 'A bath and a long brush-out for double coats that drop hair.' },
      { name: 'Puppy’s first groom', minutes: 45, price: '$35', text: 'A short, gentle first visit for puppies under six months.' },
      { name: 'Nail trim', minutes: 15, price: '$15', text: 'Clipped and filed, with a look at the paws.' }
    ],
    servicesNote: 'Prices are for dogs up to 25 kg. Larger dogs add $15, and a matted coat can take longer: we say so before we start.',
    hours: { mon: null, tue: '09:00-17:30', wed: '09:00-17:30', thu: '09:00-19:00', fri: '09:00-17:30', sat: '08:30-14:00', sun: null },
    step: 30,
    days: 14,
    clock: '12h',
    from: 1,
    form: {
      extraLabel: 'Your dog’s name and breed',
      extraShort: 'Your dog',
      extraPlaceholder: 'Biscuit, a border terrier',
      notesLabel: 'Anything we should know',
      notesPlaceholder: 'Nervous of clippers, a sore paw, the cut you have in mind.',
      note: 'This is a demonstration site and no collector is connected, so nothing was sent.'
    }
  },

  how: {
    id: 'how',
    navLabel: 'How a visit goes',
    title: 'How a visit goes',
    items: [
      { title: 'Drop off', text: 'Bring your dog on a lead, walked beforehand. We go through what you would like and anything we should know.' },
      { title: 'The groom', text: 'One dog at a time, in a quiet room. We send you a message when your dog is nearly ready.' },
      { title: 'Collect', text: 'We tell you what we found: matting, skin, nails, ears. You pay when you collect, by card or cash.' }
    ]
  },

  policies: {
    id: 'before',
    navLabel: 'Before you come',
    title: 'Before you come',
    items: [
      { title: 'Vaccinations', text: 'Your dog should be up to date with its vaccinations. If it is not, tell us when we call.' },
      { title: 'Changing a time', text: 'Call us if you cannot make it. We ask for a day’s notice, so we can offer the time to someone else.' },
      { title: 'Matted coats', text: 'A badly matted coat is clipped short for the dog’s comfort. We call you before we do.' }
    ]
  },

  visit: {
    id: 'find',
    navLabel: 'Find us',
    title: 'Find us',
    text: 'On Kiln Lane, behind the post office, with parking at the door.',
    address: ['18 Kiln Lane', 'Your Town'],
    email: 'hello@sudworth.example'
  },

  faq: {
    id: 'questions',
    navLabel: 'Questions',
    title: 'Questions',
    items: [
      { q: 'Is the time I pick booked?', a: 'Not yet. The page sends a request; we call you to confirm it, or to offer the nearest time we have free.' },
      { q: 'How long will my dog be with you?', a: 'About as long as the service says, plus a few minutes to settle in. We send you a message when your dog is nearly ready.' },
      { q: 'Can I stay with my dog?', a: 'For a puppy’s first groom, yes. For the rest, most dogs settle better without their owner in the room.' },
      { q: 'Do you groom cats?', a: 'No, only dogs.' }
    ]
  },

  footer: {
    left: 'Dog grooming, one dog at a time. 18 Kiln Lane, Your Town.',
    right: 'An invented business, made to test this kit. Set in Figtree.'
  }
};
