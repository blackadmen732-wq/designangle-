// Public settings. The publishable key is meant for browsers: every table is
// protected by row-level security, and privileged keys stay on the server.
window.SONVORA = {
  supabaseUrl: 'https://papqmwzbsmssmknjkcnn.supabase.co',
  supabaseKey: 'sb_publishable_z69cTnN07svlkbtLWwpJxA_vDmPgfzc',
  // The address people write to about their data. Empty until the owner publishes one: the legal pages
  // then say plainly that no contact address exists yet, instead of inventing one.
  privacyEmail: '',
  // accounts are open: sign in with email (and Google, once it is switched on in Supabase Auth)
  signInOpen: true,
  joinEndpoint: 'https://papqmwzbsmssmknjkcnn.supabase.co/functions/v1/join',
  // CINEVORA on each song page, below the download. waitlist: true once the database and the join
  // function accept CINEVORA sign-ups (supabase/migrations/20261207100000_cinevora_waitlist.sql).
  // url: CINEVORA's address once it launches; the waitlist is then replaced by "Open in CINEVORA".
  // reel: real footage made in CINEVORA for its page (a video or a still, in sonvora/media/ or an https
  // address), with reelCaption and, for a still, reelAlt. Empty: the frame stays hidden. Never stock art.
  cinevora: { waitlist: true, url: '', reel: '' },
  // SONVORA's own accounts, written into every credit creators copy ("Music provided by @…").
  // Only handles SONVORA actually holds; empty: the credit says "SONVORA" by name.
  handles: { instagram: '', youtube: '', tiktok: '' },
};
