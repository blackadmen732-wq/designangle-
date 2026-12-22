/* Larch Lake Boats. The business, the people, the prices, the bookings and
   the weather are all made up for this example; none of it is real. Phone
   numbers are from the range kept for fiction (555-01xx).
   Times are hours: 10.5 is half past ten. Every total on the screens is added
   up from here, never typed twice. */
window.LAKE = {
  date: '2026-07-18', now: 10 + 5 / 60, open: 8, close: 18,
  weather: { wind: 6, until: '3 PM' },
  boats: [
    { id: 'heron', name: 'Heron', kind: 'Row boat', photo: 'boat' },
    { id: 'otter', name: 'Otter', kind: 'Row boat', photo: 'lake' },
    { id: 'tern', name: 'Tern', kind: 'Paddle board', photo: 'board' }
  ],
  trips: [
    { id: 1, boat: 'tern', at: 8, to: 9.5, who: 'Ivo Petrov', n: 1, price: 27, paid: false, st: 'back', tel: '0118' },
    { id: 2, boat: 'heron', at: 8.5, to: 10, who: 'Sofia Marin', n: 2, price: 42, paid: true, st: 'back', tel: '0142' },
    { id: 3, boat: 'otter', at: 9, to: 11, who: 'Grace Lin', n: 5, price: 70, paid: true, st: 'out', tel: '0177' },
    { id: 4, boat: 'heron', at: 10.5, to: 12.5, who: 'Moreau family', n: 4, price: 56, paid: true, tel: '0163' },
    { id: 5, boat: 'tern', at: 11, to: 12.5, who: 'Jun Park', n: 1, price: 27, tel: '0131' },
    { id: 6, boat: 'otter', at: 12, to: 13.5, who: 'Omar Haddad', n: 2, price: 48, tel: '0155' },
    { id: 7, boat: 'tern', at: 13.5, to: 15, who: 'Nia Cole', n: 1, price: 27, tel: '0109' },
    { id: 8, boat: 'heron', at: 14, to: 16, who: 'Ben Adler', n: 3, price: 56, tel: '0186' },
    { id: 9, boat: 'otter', at: 15, to: 17, who: 'Nora Flynn', n: 4, price: 70, tel: '0124' }
  ],
  /* July 2026, day by day: money in for the days behind us, money booked for the days ahead. The 8th was a storm. */
  july: [236, 258, 402, 612, 540, 184, 172, 0, 214, 366, 588, 504, 198, 210, 254, 286, 418, null, 392, 84, 56, 0, 70, 126, 238, 112, 0, 0, 42, 0, 56],
  full: [.28, .3, .36, .4, .58, null, .47],                       // how full Monday to Sunday are; today is worked out
  year: [0, 0, 0, 860, 2940, 7480, null, 620, 140, 0, 0, 0],      // January to December; July is worked out
  before: { month: 4310, year: 10020 },                           // 1 to 17 June; January to June last year
  earns: [['Row boats', 'sailboat', .56], ['Paddle boards', 'waves', .27], ['Season passes', 'ticket', .11], ['Snacks', 'cup', .06]],
  from: [['Website', 'mine', 61], ['Phone', 'alt', 24], ['At the dock', 'come', 15]],
  busy: { rows: ['8', '10', '12', '2', '4'], cols: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], v: [[1, 1, 1, 1, 2, 5, 4], [2, 2, 2, 3, 4, 9, 8], [2, 2, 3, 3, 5, 9, 9], [1, 2, 2, 3, 5, 8, 7], [1, 1, 2, 2, 6, 6, 3]], most: 'Saturday at 10' },
  /* each photo at 64 x 80, blurred: the colour that stays behind the cards */
  tint: { boat: 'data:image/webp;base64,UklGRq4AAABXRUJQVlA4IKIAAADQBgCdASpAAFAAPuFapk2+NygiNnbcA8AcCWcGcAzuAbYcXg5NSRFnFo3ajuLIXwk5kZcGSk1O+xkfn55PK4AA/u8jXgqC7kGaArnrXnP9ekkwP+tbVHXodPQkEh7df+tHKlNIPlIqwvqaCmZ21SvrxRqqBBxqYxabM9j5Y94MBXtPrq0r+1/5FKrrlD+vi/AzspYLHrrLV5BSKwskcriAAAA=', lake: 'data:image/webp;base64,UklGRrQAAABXRUJQVlA4IKgAAACwBQCdASpAAFAAPu1srVE6JiSuqbgKS0AdiWMAwcS6AWG/ZlG6GCT99/yX1dpv124SGXrFdHAA/uKxnkvwImoll8GpPTRQMFXt0jqYxxb7U8mKir70SioAit57BvkwPaRgepXELPgwI6fEneDBbx2ru1WWEGGBu4cIO354RDH40WCSg0/kwAOGqusRDC0UyYEBLEg5GxWj7aQaN+sdF3PGB257yDDoAAA=', board: 'data:image/webp;base64,UklGRpoAAABXRUJQVlA4II4AAACwBQCdASpAAFAAPu1opU6/uqeiMBgLM/AdiWcAyNQZPmrSuTeolNFL4Nx0mWXJAVV26C1kJgAA/uhtbSULYfyNUSfm0dfr2VTingWd2oNoIfKRvum5Aj4o/kbduIYmyLQ1VtOEriXIIOozI1ch+E3G+s1fRN8P9/4D3DA7XwjxX4Y1skvnLbh9eVVAAAAA' }
};
